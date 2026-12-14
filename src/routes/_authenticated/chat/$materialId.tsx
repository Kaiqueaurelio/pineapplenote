import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  UserRound,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { listenOnce, speakText, speechRecognitionSupported } from "@/lib/study-tools";
import { LoadingTips } from "@/components/loading-tips";

type Message = { id?: string; role: "user" | "assistant"; content: string; created_at?: string };

export const Route = createFileRoute("/_authenticated/chat/$materialId")({
  head: () => ({ meta: [{ title: "Conversar com esta nota — Pineapple Note" }] }),
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    pergunta?: string | undefined;
    rascunho?: string | undefined;
    modo?: string | undefined;
  } => ({
    pergunta:
      typeof search.pergunta === "string" && search.pergunta.trim()
        ? search.pergunta.slice(0, 8000)
        : undefined,
    rascunho:
      typeof search.rascunho === "string" && search.rascunho
        ? search.rascunho.slice(0, 500)
        : undefined,
    modo: search.modo === "reescrever" ? "reescrever" : undefined,
  }),
  component: ChatPage,
});

function ChatPage() {
  const { user } = Route.useRouteContext();
  const { materialId } = Route.useParams();
  const { pergunta, rascunho, modo } = Route.useSearch();
  const navigate = useNavigate();
  const [title, setTitle] = useState("Conversar com esta nota");
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState(rascunho ?? "");
  const [topics, setTopics] = useState<string[]>([]);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [voiceChat, setVoiceChat] = useState(false);
  const [listening, setListening] = useState(false);
  const voiceChatRef = useRef(false);
  const stopListenRef = useRef<(() => void) | null>(null);
  // Painel lateral de 480px no desktop; expandir ocupa a tela toda.
  const panelClass = expanded ? "max-w-4xl" : "max-w-[480px]";

  useEffect(() => {
    let active = true;
    void Promise.all([
      supabase
        .from("study_materials")
        .select("title")
        .eq("id", materialId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("material_outputs")
        .select("topics")
        .eq("material_id", materialId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("material_chat_messages")
        .select("id,role,content,created_at")
        .eq("material_id", materialId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
    ]).then(([materialResult, outputResult, messagesResult]) => {
      if (!active) return;
      if (materialResult.data?.title) setTitle(materialResult.data.title);
      const rawTopics = outputResult.data?.topics;
      if (Array.isArray(rawTopics)) {
        setTopics(
          rawTopics
            .map((topic) =>
              typeof topic === "object" && topic !== null
                ? String((topic as Record<string, unknown>)["title"] ?? "")
                : "",
            )
            .filter(Boolean)
            .slice(0, 4),
        );
      }
      if (messagesResult.error) {
        toast.error("Não foi possível carregar o histórico desta conversa.");
        return;
      }
      setMessages((messagesResult.data ?? []) as Message[]);
    });
    return () => {
      active = false;
    };
  }, [materialId, user.id]);

  async function sendQuestion(prefilled?: string) {
    const text = (prefilled ?? question).trim();
    if (!text || sending) return;
    setQuestion("");
    setSending(true);
    const { data: userMessage, error: userMessageError } = await supabase
      .from("material_chat_messages")
      .insert({ material_id: materialId, user_id: user.id, role: "user", content: text })
      .select("id,role,content,created_at")
      .single();
    if (userMessageError) {
      setSending(false);
      setQuestion(text);
      toast.error("Não foi possível salvar sua pergunta.");
      return;
    }
    setMessages((current) => [...current, userMessage as Message]);

    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: { action: "chat", materialId, question: text },
    });
    if (error || data?.error) {
      setSending(false);
      toast.error(data?.error ?? "Não foi possível responder agora.");
      return;
    }

    const answer = String(data.answer ?? "").trim();
    if (!answer) {
      setSending(false);
      toast.error("O tutor não retornou uma resposta.");
      return;
    }

    const { data: assistantMessage, error: assistantError } = await supabase
      .from("material_chat_messages")
      .insert({ material_id: materialId, user_id: user.id, role: "assistant", content: answer })
      .select("id,role,content,created_at")
      .single();
    setSending(false);
    if (assistantError) {
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          material_id: materialId,
          user_id: user.id,
          role: "assistant",
          content: answer,
          created_at: new Date().toISOString(),
        } as Message,
      ]);
      toast.warning("Resposta exibida, mas o histórico não foi salvo.");
      return;
    }
    setMessages((current) => [...current, assistantMessage as Message]);
    if (voiceChatRef.current) speakText(answer);
  }

  async function applyToSummary(message: Message) {
    const key = message.id ?? message.content.slice(0, 40);
    if (applyingId || appliedIds.has(key)) return;
    if (
      !window.confirm(
        "Substituir o resumo da nota por esta resposta? A transcrição e os tópicos continuam os mesmos.",
      )
    )
      return;
    setApplyingId(key);
    const { error } = await supabase
      .from("material_outputs")
      .update({ summary: message.content })
      .eq("material_id", materialId)
      .eq("user_id", user.id);
    setApplyingId(null);
    if (error) {
      toast.error("Não foi possível aplicar ao resumo.");
      return;
    }
    setAppliedIds((current) => new Set(current).add(key));
    toast.success("Resumo da nota atualizado.");
  }

  const autoSentRef = useRef(false);
  useEffect(() => {
    if (!pergunta || autoSentRef.current) return;
    autoSentRef.current = true;
    void sendQuestion(pergunta);
    // sendQuestion é estável o bastante para o envio único inicial.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pergunta]);

  function startVoiceChat() {
    if (!speechRecognitionSupported()) {
      toast.error("Conversa por voz não é suportada neste navegador.");
      return;
    }
    voiceChatRef.current = true;
    setVoiceChat(true);
    const stop = listenOnce(
      (transcript) => {
        setListening(false);
        void sendQuestion(transcript);
      },
      () => {
        setListening(false);
        toast.error("Não consegui ouvir. Confira a permissão do microfone.");
      },
      () => setListening(false),
    );
    if (!stop) {
      voiceChatRef.current = false;
      setVoiceChat(false);
      toast.error("Conversa por voz não é suportada neste navegador.");
      return;
    }
    stopListenRef.current = stop;
    setListening(true);
  }

  function stopVoiceChat() {
    voiceChatRef.current = false;
    setVoiceChat(false);
    setListening(false);
    stopListenRef.current?.();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (voiceChatRef.current) stopVoiceChat();
      else if (expanded) setExpanded(false);
      else navigate({ to: "/material/$materialId", params: { materialId } });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, navigate, materialId]);

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#EEF0F6] text-[#111827] lg:flex lg:justify-end">
      <div
        className={`flex min-h-[100dvh] w-full flex-col bg-[#F3F4F8] lg:border-l lg:border-[#E5E7EB] lg:shadow-[-12px_0_40px_rgb(17_24_39/0.08)] ${panelClass}`}
      >
        <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
          <div className="mx-auto flex h-[74px] w-full items-center gap-2 px-3 sm:gap-3 sm:px-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
              aria-label="Voltar"
            >
              <ArrowLeft size={21} />
            </Button>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-brand-violet">Pineapple Tutor</p>
              <h1 className="truncate text-base font-black">{title}</h1>
            </div>
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? "Recolher painel do chat" : "Expandir chat para tela cheia"}
              className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE] lg:flex"
            >
              {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-2xl"
              aria-hidden="true"
            >
              🍍
            </span>
          </div>
        </header>

        <main className="mx-auto flex w-full flex-1 flex-col px-3 pb-6 pt-5 sm:px-4">
          {messages.length === 0 && (
            <section className="my-auto min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-5 text-center sm:p-10">
              <div
                className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#EDE9FE] text-5xl"
                aria-hidden="true"
              >
                🍍
              </div>
              <h2 className="mt-5 break-words text-2xl font-bold">
                {modo === "reescrever" ? "Reescrever suas notas" : "Converse com esta nota"}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6B7280]">
                {modo === "reescrever"
                  ? "Complete o pedido abaixo ou toque numa sugestão. Depois, aplique o resultado ao resumo com um toque."
                  : "Pergunte sobre conceitos, peça exemplos, compare ideias ou peça uma explicação mais simples."}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {(modo === "reescrever"
                  ? [
                      "Reescreva minhas notas de forma mais clara e organizada",
                      "Reescreva minhas notas gerando uma tabela com os pontos principais",
                      "Reescreva minhas notas mais longas, com mais detalhes e exemplos",
                      "Reescreva minhas notas mais curtas, só com o essencial",
                    ]
                  : [
                      "Explique o assunto principal",
                      ...topics.map((topic) => `Explique: ${topic}`),
                      "Quais pontos devo revisar?",
                      "Dê um exemplo prático",
                    ].slice(0, 6)
                ).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendQuestion(suggestion)}
                    className="min-h-11 max-w-full break-words rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-left text-sm font-medium hover:border-[#DDD6FE] sm:text-center"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="space-y-4">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {message.role === "assistant" && (
                  <span
                    className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-lg"
                    aria-hidden="true"
                  >
                    🍍
                  </span>
                )}
                <div
                  className={`min-w-0 max-w-[calc(100%-3rem)] rounded-3xl px-4 py-3 text-sm leading-6 sm:max-w-[86%] ${message.role === "user" ? "rounded-br-md bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white" : "rounded-bl-md border border-[#E5E7EB] bg-white"}`}
                >
                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {message.content}
                  </p>
                  {message.role === "assistant" && (
                    <button
                      type="button"
                      disabled={
                        applyingId !== null ||
                        appliedIds.has(message.id ?? message.content.slice(0, 40))
                      }
                      onClick={() => void applyToSummary(message)}
                      className="mt-3 inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3.5 py-2 text-left text-xs font-semibold text-[#7C3AED] transition hover:bg-[#DDD6FE] disabled:opacity-60"
                    >
                      <Check size={14} />
                      {appliedIds.has(message.id ?? message.content.slice(0, 40))
                        ? "Aplicado ao resumo"
                        : applyingId === (message.id ?? message.content.slice(0, 40))
                          ? "Aplicando…"
                          : "Aplicar ao resumo da nota"}
                    </button>
                  )}
                </div>
                {message.role === "user" && (
                  <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-soft text-brand-violet">
                    <UserRound size={18} />
                  </span>
                )}
              </div>
            ))}
            {sending && <LoadingTips text="Pineapple está pensando…" />}
          </div>
        </main>

        {messages.length > 0 && (
          <div
            className="flex gap-2 overflow-x-auto px-3 pb-2 sm:px-4"
            aria-label="Sugestões rápidas"
          >
            {[
              "Explique de forma mais simples",
              "Dê um exemplo prático",
              "Quais pontos devo revisar?",
              "Crie uma pergunta de teste",
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={sending}
                onClick={() => void sendQuestion(chip)}
                className="min-h-10 shrink-0 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold transition hover:border-[#DDD6FE] disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
        {voiceChat && (
          <div
            className="mx-3 mb-2 flex items-center gap-3 rounded-3xl bg-[#111827] p-4 text-white sm:mx-4"
            role="status"
          >
            <span
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#A855F7,#EC4899)] text-2xl ${listening ? "animate-pulse" : ""}`}
              aria-hidden="true"
            >
              🍍
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {listening ? "Ouvindo você…" : sending ? "Pensando…" : "Conversa por voz ativa"}
              </p>
              <p className="text-xs opacity-80">
                Fale sua pergunta; a resposta é falada em voz alta.
              </p>
            </div>
            {!listening && !sending && (
              <button
                type="button"
                onClick={startVoiceChat}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-[#111827]"
              >
                <Mic size={16} /> Falar
              </button>
            )}
            <button
              type="button"
              onClick={stopVoiceChat}
              aria-label="Encerrar conversa por voz"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="sticky bottom-0 z-30 border-t border-[#E5E7EB] bg-[#F3F4F8] pb-[max(.75rem,env(safe-area-inset-bottom))] pl-[max(.75rem,env(safe-area-inset-left))] pr-[max(.75rem,env(safe-area-inset-right))] pt-3">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendQuestion();
            }}
            className="mx-auto flex w-full min-w-0 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white p-1.5 shadow-[0_8px_30px_rgb(17_24_39/0.12)] sm:gap-2"
          >
            <button
              type="button"
              className="pastel-circle pastel-blue h-11 w-11 shrink-0"
              aria-label="Entrada por voz"
              onClick={() => {
                const Recognition =
                  (
                    window as unknown as {
                      SpeechRecognition?: unknown;
                      webkitSpeechRecognition?: unknown;
                    }
                  ).SpeechRecognition ??
                  (window as unknown as { webkitSpeechRecognition?: unknown })
                    .webkitSpeechRecognition;
                if (!Recognition) {
                  toast.error("Entrada por voz não é suportada neste navegador.");
                  return;
                }
                const recognition = new (
                  Recognition as new () => {
                    lang: string;
                    interimResults: boolean;
                    onresult:
                      | ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
                      | null;
                    onerror: (() => void) | null;
                    start: () => void;
                  }
                )();
                recognition.lang = "pt-BR";
                recognition.interimResults = false;
                recognition.onresult = (event) => {
                  const transcript = event.results[0]?.[0]?.transcript?.trim();
                  if (transcript)
                    setQuestion((current) => (current ? `${current} ${transcript}` : transcript));
                };
                recognition.onerror = () =>
                  toast.error("Não consegui ouvir. Confira a permissão do microfone.");
                recognition.start();
                toast.info("Ouvindo… fale sua pergunta.");
              }}
            >
              <Mic size={19} />
            </button>
            <button
              type="button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED] transition hover:bg-[#DDD6FE]"
              aria-label="Conversa por voz"
              onClick={startVoiceChat}
            >
              <Volume2 size={19} />
            </button>
            <Input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Pergunte qualquer coisa sobre esta nota..."
              className="h-11 min-w-0 flex-1 rounded-full border-0 bg-transparent px-2 text-base shadow-none focus-visible:ring-0 sm:px-3 md:text-sm"
              disabled={sending}
            />
            <Button
              type="submit"
              size="icon"
              className="h-11 w-11 shrink-0 rounded-full"
              disabled={sending || !question.trim()}
              aria-label="Enviar"
            >
              {sending ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <ArrowUp size={19} strokeWidth={2.4} />
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
