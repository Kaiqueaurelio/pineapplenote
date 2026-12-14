import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, Loader2, Save } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LoadingTips } from "@/components/loading-tips";
import { RichTextEditor } from "@/components/rich-text-editor";
import { supabase } from "@/integrations/supabase/client";
import {
  loadRichSummary,
  plainToRichHtml,
  richHtmlToPlain,
  saveRichSummary,
} from "@/lib/rich-text";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/editor/$materialId")({
  head: () => ({ meta: [{ title: "Editar nota — Pineapple Note" }] }),
  component: EditorPage,
});

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

function EditorPage() {
  const { user } = Route.useRouteContext();
  const { materialId } = Route.useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [summaryHtml, setSummaryHtml] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [richWhere, setRichWhere] = useState<"server" | "local" | null>(null);
  const stateRef = useRef({ title, summaryHtml, transcript });
  stateRef.current = { title, summaryHtml, transcript };
  const saveTimer = useRef<number | null>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      supabase
        .from("study_materials")
        .select("title")
        .eq("id", materialId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("material_outputs")
        .select("summary,transcript")
        .eq("material_id", materialId)
        .eq("user_id", user.id)
        .maybeSingle(),
      loadRichSummary(user.id, materialId),
    ])
      .then(([materialResult, outputResult, richHtml]) => {
        if (cancelled) return;
        if (materialResult.error || !materialResult.data) {
          toast.error("Não foi possível carregar esta nota.");
          return;
        }
        setTitle(materialResult.data.title ?? "");
        setSummaryHtml(richHtml ?? plainToRichHtml(outputResult.data?.summary ?? ""));
        setTranscript(outputResult.data?.transcript ?? "");
        setLoaded(true);
      })
      .catch(() => toast.error("Não foi possível carregar esta nota."));
    return () => {
      cancelled = true;
    };
  }, [materialId, user.id]);

  const save = useCallback(
    async (announce = false) => {
      const current = stateRef.current;
      if (!loaded || current.summaryHtml === null || savingRef.current) return;
      savingRef.current = true;
      setSaveState("saving");
      try {
        const [materialResult, richResult] = await Promise.all([
          supabase
            .from("study_materials")
            .update({ title: current.title.trim() || "Nota sem título" })
            .eq("id", materialId)
            .eq("user_id", user.id)
            .select("id"),
          saveRichSummary(
            user.id,
            materialId,
            richHtmlToPlain(current.summaryHtml),
            current.summaryHtml,
            current.transcript,
          ),
        ]);
        if (materialResult.error || !materialResult.data?.length || richResult === null) {
          setSaveState("error");
          if (announce) toast.error("Não foi possível salvar. Recarregue a nota e tente de novo.");
          return;
        }
        setRichWhere(richResult);
        setSaveState("saved");
        setSavedAt(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
        if (announce) toast.success("Nota atualizada.");
      } catch {
        setSaveState("error");
        if (announce) toast.error("Não foi possível salvar. Verifique sua conexão.");
      } finally {
        savingRef.current = false;
      }
    },
    [loaded, materialId, user.id],
  );

  // Autosave: salva sozinho 1,5s depois da última alteração.
  const scheduleSave = useCallback(() => {
    setSaveState("dirty");
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void save(), 1500);
  }, [save]);

  useEffect(
    () => () => {
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    },
    [],
  );

  const back = useCallback(() => {
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    void save().finally(() => navigate({ to: "/material/$materialId", params: { materialId } }));
  }, [save, navigate, materialId]);

  // Esc volta para a nota (salvando antes), fora de campos de texto simples.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back]);

  const statusLabel =
    saveState === "saving"
      ? "Salvando…"
      : saveState === "dirty"
        ? "Alterações não salvas"
        : saveState === "error"
          ? "Erro ao salvar — toque em Salvar"
          : saveState === "saved"
            ? `Salvo${savedAt ? ` às ${savedAt}` : ""}${richWhere === "local" ? " · formatação neste aparelho" : ""}`
            : "Autosave ligado";

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F6F5F1] text-[#111827]">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F6F5F1]">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0"
            onClick={back}
            aria-label="Voltar para a nota"
          >
            <ArrowLeft size={21} />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold">Editar nota</h1>
            <p
              className={`flex items-center gap-1 truncate text-xs ${
                saveState === "error" ? "font-semibold text-[#DC2626]" : "text-[#6B7280]"
              }`}
              aria-live="polite"
            >
              {saveState === "saving" ? (
                <Loader2 className="animate-spin" size={12} />
              ) : saveState === "saved" ? (
                <Check size={12} className="text-[#059669]" />
              ) : null}
              {loaded ? statusLabel : "Carregando…"}
            </p>
          </div>
          <Button
            className="min-h-11 shrink-0 px-3 sm:px-4"
            onClick={() => void save(true)}
            disabled={!loaded || saveState === "saving"}
          >
            <Save size={17} />
            {saveState === "saving" ? "Salvando…" : loaded ? "Salvar" : "Carregando…"}
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-4 px-3 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:space-y-6 sm:px-4">
        {!loaded ? (
          <>
            <LoadingTips text="Carregando sua nota…" />
            <div className="space-y-4" aria-hidden="true">
              <div className="skeleton-shimmer h-24 rounded-3xl" />
              <div className="skeleton-shimmer h-64 rounded-3xl" />
              <div className="skeleton-shimmer h-48 rounded-3xl" />
            </div>
          </>
        ) : (
          <>
            <section className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
              <label htmlFor="editor-title" className="text-sm font-bold">
                Título
              </label>
              <input
                id="editor-title"
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  scheduleSave();
                }}
                className="mt-2 h-12 w-full max-w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 text-base font-bold outline-none focus:border-[#6B6395]"
              />
            </section>
            <section className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
              <span className="text-sm font-bold">Resumo</span>
              <p className="mb-2 mt-0.5 text-[13px] text-[#6B7280]">
                Formate com a barra de ferramentas — salva sozinho enquanto você digita.
              </p>
              {summaryHtml !== null && (
                <RichTextEditor
                  initialHtml={summaryHtml}
                  onChange={(html) => {
                    setSummaryHtml(html);
                    scheduleSave();
                  }}
                />
              )}
            </section>
            <section className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
              <label htmlFor="editor-transcript" className="text-sm font-bold">
                Transcrição
              </label>
              <Textarea
                id="editor-transcript"
                value={transcript}
                onChange={(event) => {
                  setTranscript(event.target.value);
                  scheduleSave();
                }}
                className="mt-2 min-h-[320px] w-full max-w-full rounded-2xl text-base sm:min-h-[420px] md:text-sm"
              />
            </section>
            <Button
              className="min-h-12 w-full rounded-2xl"
              onClick={() => void save(true)}
              disabled={saveState === "saving"}
            >
              <Save size={17} />
              {saveState === "saving" ? "Salvando…" : "Salvar alterações"}
            </Button>
          </>
        )}
      </main>
    </div>
  );
}
