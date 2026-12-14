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
  const [current, setCurrent] = useState(0);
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
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#F3F4F8] p-6 text-center">
        <p>Não foi possível criar esta prova.</p>
      </div>
    );

  const question = exam.questions[current];
  const selected = answers[current];
  const answered = selected !== undefined;
  const isCorrect = answered && selected === question?.answer;
  const progressPct = Math.round(((current + (answered ? 1 : 0)) / exam.questions.length) * 100);

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] text-[#111827]">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <button
            type="button"
            onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE]"
            aria-label="Voltar"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="min-w-0 flex-1 truncate px-1 text-center font-bold">{exam.title}</h1>
          <span className="shrink-0 rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-bold text-[#7C3AED]">
            {submitted ? "Resultado" : `${current + 1} de ${exam.questions.length}`}
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6 sm:px-4">
        <div
          className="h-2.5 overflow-hidden rounded-full bg-[#EDE9FE]"
          role="progressbar"
          aria-valuenow={submitted ? 100 : progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progresso da prova"
        >
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] transition-all duration-500"
            style={{ width: `${submitted ? 100 : progressPct}%` }}
          />
        </div>

        {submitted ? (
          <section className="mt-5 rounded-3xl border border-[#E5E7EB] bg-white p-6 text-center sm:p-10">
            <span
              className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#EDE9FE] text-5xl"
              aria-hidden="true"
            >
              🍍
            </span>
            <h2 className="mt-5 text-2xl font-bold">
              Você acertou {score} de {exam.questions.length}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6B7280]">
              {score === exam.questions.length
                ? "Perfeito! Você dominou este material."
                : "Revise as explicações refazendo a prova ou volte para a nota para reforçar os pontos que faltaram."}
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                  setCurrent(0);
                }}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-6 font-bold transition hover:border-[#DDD6FE]"
              >
                <RotateCcw size={17} /> Refazer
              </button>
              <button
                type="button"
                onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-6 font-bold text-white transition hover:opacity-90"
              >
                <CheckCircle2 size={17} /> Voltar para a nota
              </button>
            </div>
          </section>
        ) : (
          <>
            <section className="mt-5 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
              <p className="break-words text-sm font-semibold text-[#7C3AED]">
                {exam.instructions}
              </p>
            </section>
            <section className="mt-4 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-wide text-[#9CA3AF]">
                Questão {current + 1}
              </p>
              <h2 className="mt-2 break-words text-lg font-bold leading-7 [overflow-wrap:anywhere]">
                {question.question}
              </h2>
              <div className="mt-5 space-y-2.5">
                {question.options.map((option) => {
                  const isSelected = selected === option;
                  const isAnswer = option === question.answer;
                  const state = !answered
                    ? "border-[#E5E7EB] bg-[#F9FAFB] hover:border-[#A855F7] hover:bg-[#EDE9FE]"
                    : isAnswer
                      ? "border-[#6EE7B7] bg-[#D1FAE5] text-[#065F46]"
                      : isSelected
                        ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]"
                        : "border-[#E5E7EB] bg-white opacity-60";
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={answered}
                      onClick={() => setAnswers((c) => ({ ...c, [current]: option }))}
                      className={`min-h-12 w-full break-words rounded-2xl border px-4 py-3 text-left text-sm font-medium transition [overflow-wrap:anywhere] ${state}`}
                    >
                      {option}
                      {answered && isAnswer ? " ✓" : answered && isSelected ? " ✗" : ""}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <div
                  className={`mt-5 break-words rounded-2xl p-4 text-sm leading-6 [overflow-wrap:anywhere] ${isCorrect ? "bg-[#D1FAE5] text-[#065F46]" : "bg-[#FEF2F2] text-[#991B1B]"}`}
                  role="status"
                >
                  <strong>
                    {isCorrect
                      ? "Correto! 🎉"
                      : `Não foi dessa vez. Resposta correta: ${question.answer}`}
                  </strong>
                  <p className="mt-1 opacity-90">{question.explanation}</p>
                </div>
              )}
              <button
                type="button"
                disabled={!answered}
                onClick={() =>
                  current + 1 >= exam.questions.length
                    ? setSubmitted(true)
                    : setCurrent(current + 1)
                }
                className="mt-6 min-h-12 w-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-6 font-bold text-white transition hover:opacity-90 disabled:opacity-40 sm:w-auto"
              >
                {current + 1 >= exam.questions.length ? "Ver resultado" : "Próxima questão"}
              </button>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
