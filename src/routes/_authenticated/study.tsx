import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BookOpen, Brain, Flame, Layers, ListChecks, Target } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AppBottomNav } from "@/components/app-bottom-nav";
import { MaterialListSkeleton } from "@/components/study-skeletons";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { ensureDemoMaterial } from "@/lib/demo-material";
import { computeStreak, streakMessage } from "@/lib/streak";

export const Route = createFileRoute("/_authenticated/study")({
  head: () => ({
    meta: [
      { title: "Estudar — Pineapple Note" },
      {
        name: "description",
        content: "Revise flashcards, faça simulados e mantenha sua sequência de estudos.",
      },
      { property: "og:title", content: "Estudar — Pineapple Note" },
      { property: "og:description", content: "Sua revisão do dia, sequência de estudos e metas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StudyPage,
});

const DAILY_GOAL = 3;

function StudyPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [materials, setMaterials] = useState<Tables<"study_materials">[]>([]);
  const [progress, setProgress] = useState<Tables<"study_progress">[]>([]);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [mats, prog] = await Promise.all([
        supabase
          .from("study_materials")
          .select("*")
          .eq("user_id", user.id)
          .eq("status", "ready")
          .order("updated_at", { ascending: false }),
        supabase.from("study_progress").select("*").eq("user_id", user.id),
      ]);
      if (!active) return;
      setMaterials(mats.data ?? []);
      setProgress(prog.data ?? []);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user.id]);

  const streak = useMemo(
    () => computeStreak(progress.map((row) => row.last_opened_at)),
    [progress],
  );
  const todayCount = useMemo(() => {
    const today = new Date().toDateString();
    return progress.filter(
      (row) => row.last_opened_at && new Date(row.last_opened_at).toDateString() === today,
    ).length;
  }, [progress]);
  const progressById = useMemo(
    () => Object.fromEntries(progress.map((row) => [row.material_id, row.progress])),
    [progress],
  );
  const goalPct = Math.min(100, Math.round((todayCount / DAILY_GOAL) * 100));
  const queue = [...materials].sort(
    (a, b) => (progressById[a.id] ?? 0) - (progressById[b.id] ?? 0),
  );

  async function openDemo() {
    setDemoLoading(true);
    try {
      const materialId = await ensureDemoMaterial(user.id);
      navigate({ to: "/material/$materialId", params: { materialId } });
    } catch {
      toast.error("Não foi possível carregar a aula exemplo.");
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] text-[#111827] pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-10">
      <main className="mx-auto w-full max-w-3xl px-3 pt-8 sm:px-6">
        <p className="text-[15px] font-semibold text-[#7C3AED]">Revisão do dia</p>
        <h1 className="mt-1 break-words text-[32px] font-bold leading-tight tracking-[-1.2px] sm:text-[34px]">
          Estudar
        </h1>

        <section className="mt-6 grid min-w-0 gap-3 sm:grid-cols-2">
          <div className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706]">
                <Flame
                  size={24}
                  className={streak > 0 ? "text-[#f97316]" : "text-muted-foreground"}
                />
              </span>
              <div>
                <p className="text-3xl font-black tabular-nums">{loading ? "–" : streak}</p>
                <p className="text-xs font-semibold text-muted-foreground">
                  {streak === 1 ? "dia seguido" : "dias seguidos"}
                </p>
              </div>
            </div>
            <p className="mt-4 break-words text-sm text-foreground/80">{streakMessage(streak)}</p>
          </div>

          <div className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold text-[#7C3AED]">
                <Target size={18} /> Meta de hoje
              </span>
              <span className="text-sm font-black tabular-nums">
                {Math.min(todayCount, DAILY_GOAL)}/{DAILY_GOAL}
              </span>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#EDE9FE]">
              <div
                className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] transition-all duration-700"
                style={{ width: `${goalPct}%` }}
              />
            </div>
            <p className="mt-3 break-words text-sm text-foreground/80">
              {goalPct >= 100
                ? "Meta batida! Descanse ou adiante a revisão de amanhã."
                : `Revise ${DAILY_GOAL} materiais hoje.`}
            </p>
          </div>
        </section>

        <h2 className="mt-9 text-lg font-bold">Fila de revisão</h2>
        <div className="mt-3">
          {loading ? (
            <MaterialListSkeleton count={2} />
          ) : queue.length === 0 ? (
            <div className="rounded-3xl border border-[#E5E7EB] bg-white px-4 py-10 text-center sm:px-6">
              <img
                src="/pineapple-note-app-icon.png"
                alt=""
                className="mx-auto h-14 w-14 rounded-2xl object-cover"
              />
              <h3 className="mt-3 text-lg font-bold">Nada para revisar ainda</h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                Teste tudo com uma aula pronta de Neurociência — resumo, flashcards e simulado
                incluídos.
              </p>
              <Button
                className="mt-5 min-h-11 w-full whitespace-normal rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white hover:opacity-90 sm:w-auto"
                onClick={() => void openDemo()}
                disabled={demoLoading}
              >
                <BookOpen size={16} /> {demoLoading ? "Preparando…" : "Abrir aula exemplo"}
              </Button>
            </div>
          ) : (
            <ul className="space-y-3">
              {queue.map((material) => {
                const pct = progressById[material.id] ?? 0;
                return (
                  <li
                    key={material.id}
                    className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED]">
                        <Brain size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 break-words font-bold">{material.title}</p>
                        <p className="text-xs text-muted-foreground">{pct}% revisado</p>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        className="min-h-11 min-w-0 rounded-full px-2"
                        onClick={() =>
                          navigate({
                            to: "/material/$materialId",
                            params: { materialId: material.id },
                          })
                        }
                      >
                        <Layers size={16} /> Flashcards
                      </Button>
                      <Button
                        className="min-h-11 min-w-0 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-2 text-white hover:opacity-90"
                        onClick={() =>
                          navigate({
                            to: "/games/$materialId",
                            params: { materialId: material.id },
                          })
                        }
                      >
                        <ListChecks size={16} /> Praticar
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
      <AppBottomNav untilLg />
    </div>
  );
}
