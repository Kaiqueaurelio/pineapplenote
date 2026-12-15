import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Limite simples por usuário nesta instância (proteção contra loop/abuso).
const rateBuckets = new Map<string, number[]>();
function rateLimited(userId: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const hits = (rateBuckets.get(userId) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) return true;
  hits.push(now);
  rateBuckets.set(userId, hits);
  return false;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Provedor de IA de texto: NVIDIA (API compatível com OpenAI).
const NVIDIA_CHAT_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const NVIDIA_DEFAULT_MODEL = "z-ai/glm-5.3-flash";

async function callNvidia(
  apiKey: string,
  system: string,
  prompt: string,
  schema?: unknown,
  maxTokens = 4096,
): Promise<string> {
  const model = Deno.env.get("NVIDIA_MODEL")?.trim() || NVIDIA_DEFAULT_MODEL;
  const userPrompt = schema
    ? `${prompt}\n\nResponda SOMENTE com um objeto JSON válido, sem markdown, seguindo exatamente este esquema JSON:\n${JSON.stringify(schema)}`
    : prompt;
  let response: Response;
  try {
    response = await fetch(NVIDIA_CHAT_URL, {
      method: "POST",
      signal: AbortSignal.timeout(90_000),
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: maxTokens,
        reasoning_effort: "low",
      }),
    });
  } catch (error) {
    const mensagem = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`[nvidia] timeout/erro de rede model=${model} mensagem=${mensagem}`);
    throw error;
  }
  const raw = await response.text().catch(() => "");
  let data: { choices?: Array<{ message?: { content?: unknown } }> } | null = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  if (!response.ok) {
    // Log seguro p/ diagnóstico: status + trecho curto do corpo, sem a chave.
    console.error(
      `[nvidia] chat HTTP ${response.status} model=${model} body=${raw.replace(/nvapi-[A-Za-z0-9_-]+/g, "[redacted]").slice(0, 300)}`,
    );
    throw new Error("O serviço de IA (NVIDIA) não respondeu agora. Tente novamente em instantes.");
  }
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) {
    console.error(
      `[nvidia] chat sem conteúdo HTTP ${response.status} model=${model} body=${raw.replace(/nvapi-[A-Za-z0-9_-]+/g, "[redacted]").slice(0, 300)}`,
    );
    throw new Error("O serviço de IA (NVIDIA) não retornou conteúdo.");
  }
  return text;
}

async function askNvidia(apiKey: string, prompt: string) {
  const text = await callNvidia(
    apiKey,
    "Você é o assistente do Pineapple Note. Responda somente usando o material fornecido. Se a resposta não estiver no material, diga isso claramente. Responda em português brasileiro, de forma didática e concisa.",
    prompt,
    undefined,
    1200,
  );
  return text.trim().slice(0, 8000);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Não autenticado." }, 401);
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
      JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return json({ error: "Sessão inválida." }, 401);
  if (rateLimited(user.id, 30))
    return json(
      { error: "Muitas solicitações seguidas. Aguarde um minuto e tente novamente." },
      429,
    );
  const apiKey = Deno.env.get("NVIDIA_API_KEY") ?? Deno.env.get("NVIDIA");
  if (!apiKey) return json({ error: "NVIDIA_API_KEY não configurada no servidor." }, 503);
  try {
    const { materialId, message } = await req.json();
    if (typeof materialId !== "string" || typeof message !== "string" || !message.trim())
      return json({ error: "Material e pergunta são obrigatórios." }, 400);
    if (message.trim().length > 4000) return json({ error: "A pergunta é grande demais." }, 413);
    const [{ data: material }, { data: output }] = await Promise.all([
      supabase
        .from("study_materials")
        .select("id,title")
        .eq("id", materialId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("material_outputs")
        .select("summary,topics,flashcards,quiz,transcript")
        .eq("material_id", materialId)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    if (!material || !output)
      return json({ error: "Processe este material antes de conversar com ele." }, 400);
    const context = JSON.stringify(
      {
        title: material.title,
        summary: output.summary,
        topics: output.topics,
        transcript: output.transcript,
      },
      null,
      2,
    ).slice(0, 100000);
    const { error: questionError } = await supabase.from("material_chat_messages").insert({
      material_id: materialId,
      user_id: user.id,
      role: "user",
      content: message.trim().slice(0, 8000),
    });
    if (questionError) throw new Error("Não foi possível salvar sua pergunta.");
    const answer = await askNvidia(
      apiKey,
      `MATERIAL:\n${context}\n\nPERGUNTA DO ESTUDANTE:\n${message.trim()}`,
    );
    const { error: answerError } = await supabase
      .from("material_chat_messages")
      .insert({ material_id: materialId, user_id: user.id, role: "assistant", content: answer });
    if (answerError) throw new Error("Não foi possível salvar a resposta.");
    return json({ answer });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Falha no chat." }, 500);
  }
});
