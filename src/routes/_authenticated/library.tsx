import { effectiveSourceType, sourceLabel } from "@/lib/note-emoji";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  FileText,
  Headphones,
  Home,
  Library,
  Loader2,
  Plus,
  Search,
  Settings,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { AppBottomNav } from "@/components/app-bottom-nav";
import { MaterialListSkeleton } from "@/components/study-skeletons";
import { ensureDemoMaterial } from "@/lib/demo-material";

export const Route = createFileRoute("/_authenticated/library")({
  head: () => ({
    meta: [
      { title: "Biblioteca — Pineapple Note" },
      { name: "description", content: "Seus materiais salvos no Pineapple Note." },
    ],
  }),
  component: LibraryPage,
});

function LibraryPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const [materials, setMaterials] = useState<Tables<"study_materials">[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [progressByMaterial, setProgressByMaterial] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<"todos" | "audio" | "video" | "documento" | "pendentes">(
    "todos",
  );
  const [deleteTarget, setDeleteTarget] = useState<Tables<"study_materials"> | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [sort, setSort] = useState<"recent" | "name">("recent");

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("study_materials")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500);

    setLoading(false);
    if (error) {
      toast.error("Não foi possível carregar sua biblioteca.");
      return;
    }
    setMaterials(data ?? []);
    if (data?.length) {
      const { data: progressRows } = await supabase
        .from("study_progress")
        .select("material_id, progress")
        .eq("user_id", user.id)
        .in(
          "material_id",
          data.map((item) => item.id),
        );

      setProgressByMaterial(
        Object.fromEntries((progressRows ?? []).map((row) => [row.material_id, row.progress])),
      );
    } else {
      setProgressByMaterial({});
    }
  }, [user.id]);

  useEffect(() => {
    void loadMaterials();
  }, [loadMaterials]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return materials.filter((item) => {
      const matchesSearch = item.title.toLowerCase().includes(query);
      const matchesFilter =
        filter === "todos" ||
        (filter === "audio" && effectiveSourceType(item.source_type, item.title) === "audio") ||
        (filter === "video" && effectiveSourceType(item.source_type, item.title) === "video") ||
        (filter === "documento" &&
          ["document", "url"].includes(effectiveSourceType(item.source_type, item.title))) ||
        (filter === "pendentes" &&
          (item.status === "processing" || item.status === "failed" || item.status === "uploaded"));

      return matchesSearch && matchesFilter;
    });
  }, [materials, search, filter]);

  const sortedMaterials = useMemo(() => {
    const result = [...filtered];
    if (sort === "name") result.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    return result;
  }, [filtered, sort]);

  function openMaterial(material: Tables<"study_materials">) {
    setOpeningId(material.id);
    navigate({ to: "/material/$materialId", params: { materialId: material.id } });
  }

  async function deleteMaterial(material: Tables<"study_materials">) {
    if (deleting) return;
    setDeleting(true);

    const { error: rowError } = await supabase
      .from("study_materials")
      .delete()
      .eq("id", material.id)
      .eq("user_id", user.id);

    if (rowError) {
      setDeleting(false);
      toast.error("Não foi possível remover o material.");
      return;
    }

    let storageError: { message: string } | null = null;
    if (material.source_type !== "url") {
      const result = await supabase.storage.from("study-materials").remove([material.storage_path]);
      storageError = result.error;
    }

    setMaterials((current) => current.filter((item) => item.id !== material.id));
    setDeleteTarget(null);
    setDeleting(false);
    if (storageError) {
      toast.warning("Material removido da biblioteca. O arquivo temporário não pôde ser limpo.");
      return;
    }
    toast.success("Material removido.");
  }

  function requestDelete(material: Tables<"study_materials">) {
    if (!deleting) setDeleteTarget(material);
  }

  const iconFor = (type: Tables<"study_materials">["source_type"]) => {
    if (type === "audio") return Headphones;
    if (type === "video") return Video;
    return FileText;
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] pb-[calc(11rem+env(safe-area-inset-bottom))] text-[#111827] lg:pb-8">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-[74px] w-full max-w-3xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Voltar"
            onClick={() => navigate({ to: "/dashboard" })}
          >
            <ArrowLeft size={20} />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold">Pineapple Note</p>
            <p className="truncate text-xs text-muted-foreground">Sua central de estudos</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto h-11 w-11 shrink-0 rounded-full border border-[#E5E7EB] bg-white"
            onClick={() => navigate({ to: "/settings" })}
            aria-label="Abrir configurações"
          >
            <Settings size={20} />
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-3 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[15px] font-semibold text-[#7C3AED]">Sua biblioteca</p>
            <h1 className="mt-1 break-words text-[32px] font-bold leading-tight tracking-[-1.2px] sm:text-5xl">
              Minhas notas
            </h1>
          </div>
          <span className="hidden rounded-full bg-[#EDE9FE] px-3 py-1.5 text-xs font-bold text-[#7C3AED] sm:block">
            {materials.length} {materials.length === 1 ? "nota" : "notas"}
          </span>
        </div>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-3 text-muted-foreground"
            size={18}
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar materiais"
            aria-label="Buscar materiais"
            className="h-12 min-w-0 rounded-full border border-[#E5E7EB] bg-white pl-10 pr-12 text-[17px] shadow-none"
          />
          {search && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => setSearch("")}
              className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {!loading && materials.length > 0 && (
          <button
            type="button"
            onClick={() => navigate({ to: "/dashboard", search: { novo: true } })}
            className="mt-5 flex w-full min-w-0 items-center gap-3 rounded-3xl border border-[#E5E7EB] bg-white p-4 text-left transition hover:-translate-y-0.5 sm:gap-4 sm:p-5"
          >
            <img
              src="/pineapple-note-app-icon.png"
              alt=""
              className="h-12 w-12 shrink-0 rounded-2xl object-cover"
            />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-lg font-black text-[#7C3AED]">
                Pronto para uma nova aula?
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                Transforme áudio, vídeo, PDF ou link em material de estudo.
              </span>
            </span>
            <Plus className="shrink-0 text-[#7C3AED]" size={22} />
          </button>
        )}

        <div
          className="-mx-3 mt-5 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0"
          aria-label="Filtrar biblioteca"
        >
          {[
            ["todos", "Todos"],
            ["audio", "Áudios"],
            ["video", "Vídeos"],
            ["documento", "Documentos"],
            ["pendentes", "Pendentes"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value as typeof filter)}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-xs font-bold transition ${
                filter === value
                  ? "border-transparent bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white"
                  : "border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#DDD6FE] hover:bg-[#EDE9FE]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {!loading && filtered.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {sortedMaterials.length}{" "}
              {sortedMaterials.length === 1 ? "material encontrado" : "materiais encontrados"}
            </p>
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span className="sr-only">Ordenar biblioteca</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as typeof sort)}
                className="h-11 max-w-full rounded-full border border-[#E5E7EB] bg-white px-2 text-base font-semibold text-foreground outline-none focus:border-primary/50 sm:h-9 sm:text-xs"
              >
                <option value="recent">Mais recentes</option>
                <option value="name">Nome A–Z</option>
              </select>
            </label>
          </div>
        )}

        {loading ? (
          <div className="mt-5">
            <MaterialListSkeleton />
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-dashed border-[#DDD6FE] bg-white px-4 py-12 text-center sm:px-5 sm:py-16">
            <FileText className="mx-auto text-muted-foreground" size={28} />
            <h2 className="mt-4 font-bold">
              {materials.length ? "Nenhum material encontrado" : "Sua biblioteca está vazia"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              {materials.length
                ? "Tente buscar por outro nome."
                : "Salve um áudio, vídeo ou documento na página inicial para encontrá-lo aqui."}
            </p>
            {!materials.length && (
              <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
                <Button
                  className="min-h-11 w-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white hover:opacity-90 sm:w-auto"
                  onClick={() => navigate({ to: "/dashboard", search: { novo: true } })}
                >
                  Criar primeira nota
                </Button>
                <Button
                  variant="outline"
                  className="min-h-11 w-full rounded-full sm:w-auto"
                  onClick={async () => {
                    try {
                      const materialId = await ensureDemoMaterial(user.id);
                      navigate({ to: "/material/$materialId", params: { materialId } });
                    } catch {
                      toast.error("Não foi possível carregar a aula exemplo.");
                    }
                  }}
                >
                  Ver aula exemplo
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 grid min-w-0 gap-3 sm:grid-cols-2">
            {sortedMaterials.map((material) => {
              const Icon = iconFor(
                effectiveSourceType(
                  material.source_type,
                  material.title,
                ) as typeof material.source_type,
              );
              return (
                <article
                  key={material.id}
                  className="group min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 transition hover:-translate-y-0.5 sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED]">
                      <Icon size={21} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="line-clamp-2 break-words text-[17px] font-extrabold">
                        {material.title}
                      </h2>
                      <p className="mt-1 break-words text-xs text-muted-foreground">
                        {sourceLabel(effectiveSourceType(material.source_type, material.title))} ·{" "}
                        {material.status === "ready"
                          ? "Pronto para estudar"
                          : material.status === "processing"
                            ? "Organizando conteúdo..."
                            : material.status === "failed"
                              ? "Não foi possível organizar"
                              : "Pronto para organizar"}
                      </p>
                      <div className="mt-3">
                        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                          <span>Progresso</span>
                          <span>{progressByMaterial[material.id] ?? 0}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#EDE9FE]">
                          <div
                            className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] transition-all"
                            style={{
                              width: `${Math.min(100, Math.max(0, progressByMaterial[material.id] ?? 0))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Button
                      className="min-h-11 w-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white hover:opacity-90 sm:w-auto"
                      onClick={() => void openMaterial(material)}
                      disabled={openingId === material.id}
                    >
                      {openingId === material.id && <Loader2 className="animate-spin" size={16} />}
                      Abrir
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-h-11 w-full rounded-full text-[#ff453a] hover:text-[#ff453a] sm:w-auto"
                      onClick={() => requestDelete(material)}
                    >
                      <Trash2 size={16} />
                      Remover
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <Dialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}
        >
          <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] overflow-y-auto rounded-3xl border-[#E5E7EB] sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="break-words">Remover material?</DialogTitle>
              <DialogDescription className="break-words">
                {deleteTarget
                  ? `“${deleteTarget.title}” será removido da sua biblioteca. Esta ação não pode ser desfeita.`
                  : ""}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                variant="outline"
                className="min-h-11 w-full sm:w-auto"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                className="min-h-11 w-full sm:w-auto"
                onClick={() => deleteTarget && void deleteMaterial(deleteTarget)}
                disabled={deleting}
              >
                {deleting && <Loader2 className="animate-spin" size={16} />}
                {deleting ? "Removendo..." : "Remover material"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
          Pineapple Note · Desenvolvido pela Decode Analytics
        </footer>
      </main>

      <div className="fixed inset-x-4 bottom-[max(5.15rem,calc(env(safe-area-inset-bottom)+4.5rem))] z-20 sm:hidden">
        <Button
          className="h-14 w-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-base font-black text-white shadow-soft hover:opacity-90"
          onClick={() => navigate({ to: "/dashboard", search: { novo: true } })}
        >
          <Plus size={21} /> Nova nota
        </Button>
      </div>

      <AppBottomNav untilLg />
    </div>
  );
}
