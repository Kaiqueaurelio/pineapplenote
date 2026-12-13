import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/editor/$materialId")({
  head: () => ({ meta: [{ title: "Editar nota — Pineapple Note" }] }),
  component: EditorPage,
});

function EditorPage() {
  const { user } = Route.useRouteContext();
  const { materialId } = Route.useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [transcript, setTranscript] = useState("");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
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
    ])
      .then(([materialResult, outputResult]) => {
        if (materialResult.error || !materialResult.data) {
          toast.error("Não foi possível carregar esta nota.");
          return;
        }
        setTitle(materialResult.data.title ?? "");
        setSummary(outputResult.data?.summary ?? "");
        setTranscript(outputResult.data?.transcript ?? "");
        setLoaded(true);
      })
      .catch(() => toast.error("Não foi possível carregar esta nota."));
  }, [materialId, user.id]);

  async function save() {
    if (!loaded || saving) return;
    setSaving(true);
    try {
      const [materialResult, outputResult] = await Promise.all([
        supabase
          .from("study_materials")
          .update({ title: title.trim() || "Nota sem título" })
          .eq("id", materialId)
          .eq("user_id", user.id)
          .select("id"),
        supabase
          .from("material_outputs")
          .update({ summary, transcript })
          .eq("material_id", materialId)
          .eq("user_id", user.id)
          .select("material_id"),
      ]);
      if (
        materialResult.error ||
        outputResult.error ||
        !materialResult.data?.length ||
        !outputResult.data?.length
      ) {
        toast.error("Não foi possível salvar. Recarregue a nota e tente de novo.");
        return;
      }
      toast.success("Nota atualizada.");
    } catch {
      toast.error("Não foi possível salvar. Verifique sua conexão.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0"
            onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
            aria-label="Voltar"
          >
            <ArrowLeft size={21} />
          </Button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-black">Editar nota</h1>
          <Button
            className="min-h-11 shrink-0 px-3 sm:px-4"
            onClick={() => void save()}
            disabled={saving || !loaded}
          >
            <Save size={17} />
            {saving ? "Salvando…" : loaded ? "Salvar" : "Carregando…"}
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl space-y-4 px-3 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:space-y-6 sm:px-4">
        <section className="min-w-0 rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <label htmlFor="editor-title" className="text-sm font-bold">
            Título
          </label>
          <input
            id="editor-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="mt-2 h-12 w-full max-w-full rounded-2xl border border-border bg-background px-4 text-base font-bold outline-none focus:border-primary"
          />
        </section>
        <section className="min-w-0 rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <label htmlFor="editor-summary" className="text-sm font-bold">
            Resumo
          </label>
          <Textarea
            id="editor-summary"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            className="mt-2 min-h-48 w-full max-w-full rounded-2xl text-base sm:min-h-56 md:text-sm"
          />
        </section>
        <section className="min-w-0 rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <label htmlFor="editor-transcript" className="text-sm font-bold">
            Transcrição
          </label>
          <Textarea
            id="editor-transcript"
            value={transcript}
            onChange={(event) => setTranscript(event.target.value)}
            className="mt-2 min-h-[320px] w-full max-w-full rounded-2xl text-base sm:min-h-[420px] md:text-sm"
          />
        </section>
        <Button
          className="min-h-12 w-full rounded-2xl"
          onClick={() => void save()}
          disabled={saving || !loaded}
        >
          <Save size={17} />
          {saving ? "Salvando…" : loaded ? "Salvar alterações" : "Carregando…"}
        </Button>
      </main>
    </div>
  );
}
