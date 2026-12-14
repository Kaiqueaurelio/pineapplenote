import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowUp, Loader2, Mic } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { listenOnce, speechRecognitionSupported } from "@/lib/study-tools";
import { LoadingTips } from "@/components/loading-tips";

import { MascotLoading } from "@/components/mascot-loading";
import { supabase } from "@/integrations/supabase/client";
import { noteEmoji } from "@/lib/note-emoji";

type Source = { id: string; title: string; sourceType: string };
type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};

type NoteContext = Source & { summary: string; transcript: string; topicsText: string };

export const Route = createFileRoute("/_authenticated/ask")({
  head: () => ({ meta: [{ title: "Perguntar às suas notas — Pineapple Note" }] }),
  validateSearch: (search: Record<string, unknown>): { pergunta?: string | undefined } => ({
    pergunta:
      typeof search.pergunta === "string" && search.pergunta.trim()
        ? search.pergunta.slice(0, 2000)
        : undefined,
  }),
  component: AskPage,
});

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Relevância simples por termos da pergunta em título/resumo/tópicos/transcrição. */
function rankNotes(notes: NoteContext[], question: string): NoteContext[] {
  const terms = normalize(question)
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length > 3);
  const scored = notes.map((note) => {
    const haystack = normalize(`${note.title} ${note.summary} ${note.topicsText}`);
    const transcript = normalize(note.transcript);
    let score = 0;
    for (const term of terms) {
      if (normalize(note.title).includes(term)) score += 5;
      if (haystack.includes(term)) score += 2;
      if (transcript.includes(term)) score += 1;
    }
    return { note, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const relevant = scored.filter((item) => item.score > 0).map((item) => item.note);
  return (relevant.length ? relevant : notes).slice(0, 5);
}

function AskPage() {
  const { user } = Route.useRouteContext();
  const { pergunta } = Route.useSearch();
  const navigate = useNavigate();
  const [notes, setNotes] = useState<NoteContext[]>([]);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [scope, setScope] = useState<"todas" | "recentes">("todas");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void (async () => {
      const [{ data: materials }, { data: outputs }] = await Promise.all([
        supabase
          .from("study_materials")
          .select("id,title,source_type,status")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("material_outputs")
          .select("material_id,summary,transcript,topics")
          .eq("user_id", user.id)
          .limit(200),
      ]);
      const outputByMaterial = new Map((outputs ?? []).map((row) => [row.material_id, row]));
      const ready = (materials ?? [])
        .filter((material) => outputByMaterial.has(material.id))
        .map((material) => {
          const output = outputByMaterial.get(material.id);
          const topics = Array.isArray(output?.topics) ? output.topics : [];
          return {
            id: material.id,
            title: material.title,
            sourceType: material.source_type,
            summary: output?.summary ?? "",
            transcript: output?.transcript ?? "",
            topicsText: topics
              .map((topic) =>
                typeof topic === "object" && topic !== null
                  ? `${String((topic as Record<string, unknown>)["title"] ?? "")} ${String((topic as Record<string, unknown>)["explanation"] ?? "")}`
                  : "",
              )
              .join(" "),
          } satisfies NoteContext;
        });
      setNotes(ready);
      setLoading(false);
    })();
  }, [user.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function send(prefilled?: string) {
    const text = (prefilled ?? question).trim();
    if (!text || sending) return;
    if (!notes.length) {
      toast.info("Crie e organize uma nota primeiro para perguntar sobre ela.");
      return;
    }
    setQuestion("");
    setMessages((current) => [...current, { role: "user", content: text }]);
    setSending(true);

    const scopedNotes = scope === "recentes" ? notes.slice(0, 5) : notes;
    const relevant = rankNotes(scopedNotes, text);
    const sources: Source[] = relevant.map(({ id, title, sourceType }) => ({
      id,
      title,
      sourceType,
    }));

    // 1) Ação global no servidor (Edge Function atualizada).
    const global = await supabase.functions.invoke("ai-tools", {
      body: { action: "global-chat", question: text },
    });
    if (!global.error && !global.data?.error && global.data?.answer) {
      const cited = Array.isArray(global.data.sources)
        ? (global.data.sources as Source[]).filter((source) => source?.id && source?.title)
        : sources;
      setMessages((current) => [
        ...current,
        { role: "assistant", content: String(global.data.answer), sources: cited },
      ]);
      setSending(false);
      return;
    }

    // 2) Fallback que já funciona com a função publicada hoje: o contexto das
    // notas relevantes vai dentro da pergunta para a ação de chat da nota
    // mais relevante. A chave continua só no servidor.
    const context = relevant
      .map(
        (note) =>
          `[Nota: ${note.title}]\nResumo: ${note.summary.slice(0, 900)}\nTrecho: ${note.transcript.slice(0, 500)}`,
      )
      .join("\n\n")
      .slice(0, 2900);
    const composed =
      `Responda usando SOMENTE as notas abaixo e cite as notas usadas no formato [Nota: título]. Se a resposta não estiver nas notas, diga isso.\n\n${context}\n\nPERGUNTA: ${text}`.slice(
        0,
        3950,
      );
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: { action: "chat", materialId: relevant[0].id, question: composed },
    });
    setSending(false);
    if (error || data?.error || !data?.answer) {
      toast.error(data?.error ?? "Não foi possível responder agora. Tente novamente.");
      return;
    }
    setMessages((current) => [
      ...current,
      { role: "assistant", content: String(data.answer), sources },
    ]);
  }

  const autoSentRef = useRef(false);
  useEffect(() => {
    if (!pergunta || loading || autoSentRef.current) return;
    autoSentRef.current = true;
    void send(pergunta);
    // Envio único da pergunta que veio da barra da home.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pergunta, loading]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") navigate({ to: "/dashboard", replace: true });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] text-[#111827]">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-[74px] w-full max-w-3xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <button
            type="button"
            onClick={() => navigate({ to: "/dashboard", replace: true })}
            aria-label="Voltar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE]"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#7C3AED]">Pineapple IA</p>
            <h1 className="truncate text-base font-bold">Perguntar às suas notas</h1>
          </div>
          <span className="shrink-0 text-3xl" aria-hidden="true">
            🍍
          </span>
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100dvh-4.5rem)] w-full max-w-3xl flex-col px-3 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-4">
        <div
          className="mb-4 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Escopo da busca"
        >
          <span className="text-xs font-bold uppercase tracking-wide text-[#9CA3AF]">Escopo</span>
          {(
            [
              ["todas", "Todas as notas"],
              ["recentes", "Recentes"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={scope === value}
              onClick={() => setScope(value)}
              className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition ${
                scope === value
                  ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                  : "border-[#E5E7EB] bg-white text-[#374151] hover:border-[#DDD6FE]"
              }`}
            >
              {label}
            </button>
          ))}
          <span className="text-xs text-[#6B7280]">
            {scope === "todas"
              ? `Buscando em ${notes.length} ${notes.length === 1 ? "nota" : "notas"}`
              : `Buscando nas ${Math.min(5, notes.length)} notas mais recentes`}
          </span>
        </div>
        {loading ? (
          <LoadingTips text="Carregando suas notas…" />
        ) : notes.length === 0 ? (
          <section className="my-auto min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-5 text-center sm:p-8">
            <p className="text-6xl" aria-hidden="true">
              🍍
            </p>
            <h2 className="mt-4 text-xl font-bold">Nenhuma nota organizada ainda</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6B7280]">
              Crie uma nota a partir de uma gravação, arquivo ou link. Depois que ela for
              organizada, você pode perguntar sobre todas as suas notas aqui.
            </p>
            <button
              type="button"
              onClick={() => navigate({ to: "/dashboard", search: { novo: true } })}
              className="mt-5 inline-flex h-11 items-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Criar nota
            </button>
          </section>
        ) : messages.length === 0 ? (
          <section className="my-auto min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-5 text-center sm:p-10">
            <p className="text-6xl" aria-hidden="true">
              🍍
            </p>
            <h2 className="mt-4 text-2xl font-bold">Pergunte sobre todas as suas notas</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6B7280]">
              Eu busco nas suas {notes.length}{" "}
              {notes.length === 1 ? "nota organizada" : "notas organizadas"} e respondo citando de
              onde veio cada informação.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {[
                "Resuma o que estudei recentemente",
                "Quais temas se repetem nas minhas notas?",
                "O que devo revisar primeiro?",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void send(suggestion)}
                  className="min-h-11 max-w-full break-words rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-left text-sm font-medium transition hover:border-[#DDD6FE] sm:text-center"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </section>
        ) : (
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
                  className={`min-w-0 max-w-[calc(100%-3rem)] rounded-3xl px-4 py-3 text-sm leading-6 sm:max-w-[86%] ${
                    message.role === "user"
                      ? "rounded-br-md bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white"
                      : "rounded-bl-md border border-[#E5E7EB] bg-white"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {message.content}
                  </p>
                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-3 border-t border-[#E5E7EB] pt-2.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#9CA3AF]">
                        Notas consultadas
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {message.sources.map((source) => (
                          <button
                            key={source.id}
                            type="button"
                            onClick={() =>
                              navigate({
                                to: "/material/$materialId",
                                params: { materialId: source.id },
                              })
                            }
                            className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full bg-[#F3F4F8] px-3 py-1.5 text-xs font-medium text-[#374151] transition hover:bg-[#EDE9FE] hover:text-[#7C3AED]"
                          >
                            <span aria-hidden="true">
                              {noteEmoji(source.title, source.sourceType)}
                            </span>
                            <span className="min-w-0 truncate">{source.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-3 text-sm text-[#6B7280]">
                <span className="flex h-9 w-9 animate-bounce items-center justify-center rounded-full bg-[#EDE9FE] text-lg">
                  🍍
                </span>
                Buscando nas suas notas…
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E7EB] bg-[#F3F4F8] pb-[max(.75rem,env(safe-area-inset-bottom))] pl-[max(.75rem,env(safe-area-inset-left))] pr-[max(.75rem,env(safe-area-inset-right))] pt-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
          className="mx-auto flex w-full min-w-0 max-w-3xl items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white p-1.5 shadow-[0_8px_30px_rgb(17_24_39/0.12)] sm:gap-2"
        >
          <span className="shrink-0 pl-2 text-xl" aria-hidden="true">
            🍍
          </span>
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Pergunte qualquer coisa sobre suas notas..."
            aria-label="Pergunte qualquer coisa sobre suas notas"
            disabled={sending || loading}
            className="h-11 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-[#9CA3AF] sm:text-[15px]"
          />
          <button
            type="button"
            aria-label="Perguntar por voz"
            disabled={!speechRecognitionSupported()}
            onClick={() => {
              const stop = listenOnce(
                (transcript) => void send(transcript),
                () => toast.error("Não consegui ouvir. Confira a permissão do microfone."),
              );
              if (!stop) toast.error("Entrada por voz não é suportada neste navegador.");
              else toast.info("Ouvindo… fale sua pergunta.");
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED] transition hover:bg-[#DDD6FE] disabled:opacity-40"
          >
            <Mic size={19} />
          </button>
          <button
            type="submit"
            disabled={sending || !question.trim()}
            aria-label="Enviar pergunta"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {sending ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <ArrowUp size={19} strokeWidth={2.4} />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
