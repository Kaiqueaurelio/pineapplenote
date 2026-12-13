import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, RotateCcw } from "lucide-react";
import { MascotLoading } from "@/components/mascot-loading";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Question = { question: string; options: string[]; answer: string; explanation: string };
type Exam = { title: string; instructions: string; questions: Question[] };

export const Route = createFileRoute("/_authenticated/exam")({
  validateSearch: z.object({ materialId: z.string().min(1).catch("") }),
  head: () => ({ meta: [{ title: "Prova prática — Pineapple Note" }] }),
  component: ExamPage,
});

function ExamPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const { materialId } = Route.useSearch();
  const [exam, setExam] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!materialId) {
      toast.error("Material não informado.");
      navigate({ to: "/library" });
      return;
    }
    supabase.functions
      .invoke("ai-tools", { body: { action: "exam", materialId, count: 15 } })
      .then(({ data, error }) => {
        if (error || data?.error) {
          toast.error(data?.error ?? "Não foi possível criar a prova.");
          return;
        }
        setExam(data as Exam);
      })
      .finally(() => setLoading(false));
  }, [materialId, navigate]);

  const score = exam
    ? exam.questions.reduce(
        (total, question, index) => total + (answers[index] === question.answer ? 1 : 0),
        0,
      )
    : 0;

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#F3F4F8] px-6">
        <MascotLoading text="Criando sua prova…" />
      </div>
    );
  }

  if (!exam)
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-6 text-center">
        <p>Não foi possível criar esta prova.</p>
      </div>
    );

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <button
            type="button"
            onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-card"
            aria-label="Voltar"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="min-w-0 flex-1 truncate px-1 text-center font-black">{exam.title}</h1>
          <div className="w-11 shrink-0" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl space-y-4 px-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6 sm:space-y-5 sm:px-4">
        <section className="min-w-0 rounded-3xl bg-violet-soft p-4 sm:p-5">
          <p className="break-words font-bold">{exam.instructions}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {exam.questions.length} questões · 4 alternativas por questão
          </p>
        </section>
        {exam.questions.map((question, index) => {
          const selected = answers[index];
          const correct = submitted && selected === question.answer;
          const wrong = submitted && selected && selected !== question.answer;
          return (
            <section
              key={index}
              className="min-w-0 rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5"
            >
              <p className="break-words font-black [overflow-wrap:anywhere]">
                {index + 1}. {question.question}
              </p>
              <div className="mt-4 space-y-2">
                {question.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() =>
                      !submitted && setAnswers((current) => ({ ...current, [index]: option }))
                    }
                    className={`min-h-11 w-full break-words rounded-2xl border px-4 py-3 text-left text-sm transition [overflow-wrap:anywhere] ${selected === option ? "border-primary bg-green-soft" : "border-border hover:bg-secondary"} ${submitted && selected === option && correct ? "border-primary" : ""} ${submitted && selected === option && wrong ? "border-destructive bg-destructive/10" : ""}`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {submitted && (
                <div className="mt-4 break-words rounded-2xl bg-secondary p-4 text-sm leading-6 [overflow-wrap:anywhere]">
                  <strong>{correct ? "Correto." : `Resposta correta: ${question.answer}`}</strong>
                  <p className="mt-1 text-muted-foreground">{question.explanation}</p>
                </div>
              )}
            </section>
          );
        })}
        <div className="sticky bottom-[max(.75rem,env(safe-area-inset-bottom))] grid grid-cols-2 gap-2 rounded-3xl border border-border bg-background p-3 shadow-soft sm:flex sm:flex-row">
          {submitted && (
            <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-2 px-2 font-black sm:col-span-1 sm:flex-1">
              <CheckCircle2 className="text-green-strong" size={20} /> Resultado: {score}/
              {exam.questions.length}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setSubmitted(false);
            }}
            className="min-h-12 min-w-0 rounded-2xl border border-border px-3 font-bold sm:px-5"
          >
            <RotateCcw size={17} className="mr-2 inline" />
            Refazer
          </button>
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            disabled={Object.keys(answers).length !== exam.questions.length}
            className="min-h-12 min-w-0 rounded-2xl bg-foreground px-3 font-black text-background disabled:opacity-40 sm:px-5"
          >
            Ver resultado
          </button>
        </div>
      </main>
    </div>
  );
}
