import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowUp, Bot, Loader2, Mic, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Message = { id?: string; role: "user" | "assistant"; content: string; created_at?: string };

export const Route = createFileRoute("/_authenticated/chat/$materialId")({
  head: () => ({ meta: [{ title: "Conversar com esta nota — Pineapple Note" }] }),
  validateSearch: (search: Record<string, unknown>): { pergunta?: string | undefined } => ({
    pergunta:
      typeof search.pergunta === "string" && search.pergunta.trim()
        ? search.pergunta.slice(0, 8000)
        : undefined,
  }),
  component: ChatPage,
});

function ChatPage() {
  const { user } = Route.useRouteContext();
  const { materialId } = Route.useParams();
  const { pergunta } = Route.useSearch();
  const navigate = useNavigate();
  const [title, setTitle] = useState("Conversar com esta nota");
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);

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
        .from("material_chat_messages")
        .select("id,role,content,created_at")
        .eq("material_id", materialId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
    ]).then(([materialResult, messagesResult]) => {
      if (!active) return;
      if (materialResult.data?.title) setTitle(materialResult.data.title);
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
  }

  const autoSentRef = useRef(false);
  useEffect(() => {
    if (!pergunta || autoSentRef.current) return;
    autoSentRef.current = true;
    void sendQuestion(pergunta);
    // sendQuestion é estável o bastante para o envio único inicial.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pergunta]);

  return (
    <div className="min-h-[100dvh] bg-[#F3F4F8] text-[#111827]">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-[74px] max-w-3xl items-center gap-3 px-4">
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
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-sm">
            <Bot size={20} />
          </span>
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-3xl flex-col px-4 pb-28 pt-5">
        {messages.length === 0 && (
          <section className="my-auto rounded-3xl border border-[#E5E7EB] bg-white p-7 text-center sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED]">
              <Bot size={28} />
            </div>
            <h2 className="mt-5 text-2xl font-black">Converse com seu material</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Pergunte sobre conceitos, peça exemplos, compare ideias ou peça uma explicação mais
              simples.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {[
                "Explique o assunto principal",
                "Quais pontos devo revisar?",
                "Dê um exemplo prático",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void sendQuestion(suggestion)}
                  className="rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium hover:border-[#DDD6FE]"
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
                <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED]">
                  <Bot size={18} />
                </span>
              )}
              <div
                className={`max-w-[86%] whitespace-pre-wrap rounded-3xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "rounded-br-md bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white" : "rounded-bl-md border border-[#E5E7EB] bg-white"}`}
              >
                {message.content}
              </div>
              {message.role === "user" && (
                <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-soft text-brand-violet">
                  <UserRound size={18} />
                </span>
              )}
            </div>
          ))}
          {sending && (
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED]">
                <Bot size={18} />
              </span>
              Pineapple está pensando…
            </div>
          )}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E7EB] bg-[#F3F4F8] px-3 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendQuestion();
          }}
          className="mx-auto flex max-w-3xl items-center gap-2 rounded-full border border-[#E5E7EB] bg-white p-1.5 shadow-[0_8px_30px_rgb(17_24_39/0.12)]"
        >
          <button
            type="button"
            className="pastel-circle pastel-blue h-11 w-11"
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
          <Input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Pergunte qualquer coisa sobre esta nota..."
            className="h-11 rounded-full border-0 bg-transparent px-3 shadow-none focus-visible:ring-0"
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
  );
}
