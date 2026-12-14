import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { LoadingTips } from "@/components/loading-tips";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { gradeShortAnswer } from "@/lib/study-tools";
import { toast } from "sonner";

type BaseQuestion = { question: string; options: string[]; answer: string; explanation: string };
type Exam = { title: string; instructions: string; questions: BaseQuestion[] };
type QuestionType = "multipla-escolha" | "multipla-selecao" | "resposta-curta" | "verdadeiro-falso";
type QuizQuestion = {
  type: QuestionType;
  prompt: string;
  options: string[];
  correctIndexes: number[];
  expectedAnswer: string;
  explanation: string;
};

const TYPE_LABELS: Record<QuestionType, string> = {
  "multipla-escolha": "Múltipla escolha",
  "multipla-selecao": "Múltipla seleção — marque todas as corretas",
  "resposta-curta": "Resposta curta — corrigida pela IA",
  "verdadeiro-falso": "Verdadeiro ou falso",
};

function shuffled<T>(items: T[]): T[] {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Converte as questões geradas pela IA nos 4 tipos do quiz sem inventar
 * conteúdo: V/F afirma uma alternativa da própria questão; múltipla seleção
 * combina afirmações verdadeiras/falsas de questões vizinhas; resposta curta
 * usa a resposta esperada da questão.
 */
function buildQuiz(exam: Exam, onlyMultipleChoice: boolean): QuizQuestion[] {
  const questions = exam.questions.filter((q) => q.question && q.answer && q.options.length >= 2);
  const asMc = (question: BaseQuestion): QuizQuestion => {
    const options = shuffled(question.options);
    return {
      type: "multipla-escolha",
      prompt: question.question,
      options,
      correctIndexes: [options.indexOf(question.answer)],
      expectedAnswer: question.answer,
      explanation: question.explanation,
    };
  };
  return questions.map((question, index) => {
    if (onlyMultipleChoice || questions.length < 4) return asMc(question);
    const kind = index % 4;
    if (kind === 1) {
      const claimed = shuffled(question.options)[0];
      const isTrue = claimed === question.answer;
      return {
        type: "verdadeiro-falso",
        prompt: `Verdadeiro ou falso: para “${question.question}”, a resposta é “${claimed}”.`,
        options: ["Verdadeiro", "Falso"],
        correctIndexes: [isTrue ? 0 : 1],
        expectedAnswer: isTrue ? "Verdadeiro" : `Falso — a resposta correta é “${question.answer}”`,
        explanation: question.explanation,
      };
    }
    if (kind === 2) {
      const other = questions[(index + 1) % questions.length];
      const wrongOf = (q: BaseQuestion) => q.options.find((o) => o !== q.answer) ?? q.answer;
      const statements = shuffled([
        { text: `${question.question} → ${question.answer}`, correct: true },
        { text: `${other.question} → ${other.answer}`, correct: true },
        { text: `${question.question} → ${wrongOf(question)}`, correct: false },
        { text: `${other.question} → ${wrongOf(other)}`, correct: false },
      ]);
      return {
        type: "multipla-selecao",
        prompt: "Selecione todas as afirmações corretas:",
        options: statements.map((s) => s.text),
        correctIndexes: statements.map((s, i) => (s.correct ? i : -1)).filter((i) => i >= 0),
        expectedAnswer: statements
          .filter((s) => s.correct)
          .map((s) => s.text)
          .join(" · "),
        explanation: question.explanation,
      };
    }
    if (kind === 3) {
      return {
        type: "resposta-curta",
        prompt: question.question,
        options: [],
        correctIndexes: [],
        expectedAnswer: question.answer,
        explanation: question.explanation,
      };
    }
    return asMc(question);
  });
}

export const Route = createFileRoute("/_authenticated/exam")({
  validateSearch: z.object({ materialId: z.string().min(1).catch("") }),
  head: () => ({ meta: [{ title: "Quiz — Pineapple Note" }] }),
  component: ExamPage,
});

function ExamPage() {
  const navigate = useNavigate();
  const { materialId } = Route.useSearch();
  const [exam, setExam] = useState<Exam | null>(null);
  const [onlyMc, setOnlyMc] = useState(false);
  const [seed, setSeed] = useState(0);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [shortText, setShortText] = useState("");
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [grading, setGrading] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadExam = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: { action: "exam", materialId, count: 12 },
    });
    setLoading(false);
    if (error || data?.error || !Array.isArray(data?.questions) || !data.questions.length) {
      setLoadError(data?.error ?? "Não foi possível criar o quiz.");
      toast.error(data?.error ?? "Não foi possível criar o quiz.");
      return;
    }
    setExam(data as Exam);
    setSeed((value) => value + 1);
  }, [materialId]);

  useEffect(() => {
    if (!materialId) {
      toast.error("Material não informado.");
      navigate({ to: "/library" });
      return;
    }
    void loadExam();
  }, [materialId, navigate, loadExam]);

  const quiz = useMemo(
    () => (exam ? buildQuiz(exam, onlyMc) : []),
    // seed força remontar (embaralhar de novo) ao refazer/criar novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exam, onlyMc, seed],
  );

  const reset = useCallback(() => {
    setCurrent(0);
    setSelected([]);
    setShortText("");
    setFeedback(null);
    setResults([]);
    setSubmitted(false);
  }, []);

  const question = quiz[current];
  const answered = feedback !== null;
  const score = results.filter(Boolean).length;
  const progressPct = quiz.length
    ? Math.round(((current + (answered ? 1 : 0)) / quiz.length) * 100)
    : 0;

  const checkSelection = useCallback(() => {
    if (!question || answered || !selected.length) return;
    const correct =
      selected.length === question.correctIndexes.length &&
      selected.every((index) => question.correctIndexes.includes(index));
    setResults((r) => [...r, correct]);
    setFeedback({
      correct,
      text: correct
        ? question.explanation
        : `Resposta correta: ${question.expectedAnswer}. ${question.explanation}`,
    });
  }, [question, answered, selected]);

  const checkShort = useCallback(async () => {
    if (!question || answered || grading || !shortText.trim()) return;
    setGrading(true);
    const graded = await gradeShortAnswer(
      materialId,
      question.prompt,
      question.expectedAnswer,
      shortText.trim(),
    );
    setGrading(false);
    setResults((r) => [...r, graded.correct]);
    setFeedback({ correct: graded.correct, text: `${graded.feedback} ${question.explanation}` });
  }, [question, answered, grading, shortText, materialId]);

  const next = useCallback(() => {
    if (!answered) return;
    if (current + 1 >= quiz.length) {
      setSubmitted(true);
      return;
    }
    setCurrent(current + 1);
    setSelected([]);
    setShortText("");
    setFeedback(null);
  }, [answered, current, quiz.length]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (event.key === "Escape") {
        navigate({ to: "/material/$materialId", params: { materialId } });
        return;
      }
      if (submitted || !question) return;
      if (event.key === "Enter" && !typing) {
        if (answered) next();
        else if (question.type === "resposta-curta") void checkShort();
        else checkSelection();
        return;
      }
      if (typing || answered || question.type === "resposta-curta") return;
      const letterIndex = ["a", "b", "c", "d"].indexOf(event.key.toLowerCase());
      if (letterIndex >= 0 && letterIndex < question.options.length) {
        if (question.type === "multipla-selecao") {
          setSelected((s) =>
            s.includes(letterIndex) ? s.filter((i) => i !== letterIndex) : [...s, letterIndex],
          );
        } else {
          setSelected([letterIndex]);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, answered, submitted, next, checkSelection, checkShort, navigate, materialId]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#F3F4F8] px-6">
        <LoadingTips text="Criando seu quiz…" />
      </div>
    );
  }

  if (!exam || !quiz.length)
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#F3F4F8] p-6 text-center">
        <p>{loadError || "Não foi possível criar este quiz."}</p>
        <button
          type="button"
          onClick={() => void loadExam()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 font-bold text-white"
        >
          <RotateCcw size={16} /> Tentar de novo
        </button>
      </div>
    );

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] text-[#111827]">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <button
            type="button"
            onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE]"
            aria-label="Voltar (Esc)"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="min-w-0 flex-1 truncate px-1 text-center font-bold">{exam.title}</h1>
          <span className="shrink-0 rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-bold text-[#7C3AED]">
            {submitted ? "Resultado" : `${current + 1} de ${quiz.length}`}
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
          aria-label="Progresso do quiz"
        >
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] transition-all duration-500"
            style={{ width: `${submitted ? 100 : progressPct}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[#E5E7EB] bg-white px-4 py-3">
          <span className="text-sm font-semibold">
            Só múltipla escolha
            <span className="block text-xs font-normal text-[#6B7280]">
              Desligado: mistura múltipla seleção, resposta curta e verdadeiro/falso. Quiz gratuito,
              sem limite de tentativas.
            </span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={onlyMc}
            aria-label="Só múltipla escolha"
            onClick={() => {
              setOnlyMc((value) => !value);
              reset();
            }}
            className={`relative h-8 w-14 shrink-0 rounded-full transition ${onlyMc ? "bg-[#7C3AED]" : "bg-[#E5E7EB]"}`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${onlyMc ? "left-7" : "left-1"}`}
            />
          </button>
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
              Você acertou {score} de {quiz.length}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6B7280]">
              {score === quiz.length
                ? "Perfeito! Você dominou este material."
                : "Refaça o quiz para revisar as explicações ou crie um quiz novo com outras questões."}
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                onClick={() => {
                  reset();
                  setSeed((value) => value + 1);
                }}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-6 font-bold transition hover:border-[#DDD6FE]"
              >
                <RotateCcw size={17} /> Refazer (Retake)
              </button>
              <button
                type="button"
                onClick={() => {
                  reset();
                  void loadExam();
                }}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#DDD6FE] bg-[#EDE9FE] px-6 font-bold text-[#7C3AED] transition hover:bg-[#DDD6FE]"
              >
                <Sparkles size={17} /> Criar novo quiz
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
          question && (
            <>
              <section className="mt-5 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
                <p className="break-words text-sm font-semibold text-[#7C3AED]">
                  {exam.instructions}
                </p>
                <p className="mt-1 hidden text-xs text-[#9CA3AF] sm:block">
                  Atalhos: A–D para escolher · Enter para confirmar/continuar · Esc para voltar
                </p>
              </section>
              <section className="mt-4 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7">
                <p className="text-xs font-bold uppercase tracking-wide text-[#9CA3AF]">
                  Questão {current + 1} · {TYPE_LABELS[question.type]}
                </p>
                <h2 className="mt-2 break-words text-lg font-bold leading-7 [overflow-wrap:anywhere]">
                  {question.prompt}
                </h2>

                {question.type === "resposta-curta" ? (
                  <div className="mt-5">
                    <textarea
                      value={shortText}
                      disabled={answered || grading}
                      onChange={(event) => setShortText(event.target.value)}
                      placeholder="Escreva sua resposta com suas palavras…"
                      aria-label="Sua resposta curta"
                      className="min-h-28 w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-base leading-7 outline-none focus:border-[#A855F7] disabled:opacity-60 sm:text-sm"
                    />
                    <p className="mt-1 text-xs text-[#9CA3AF]">
                      A correção usa a IA (NVIDIA); se ela não responder, vale a correção local por
                      termos-chave, identificada no resultado.
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 space-y-2.5">
                    {question.options.map((option, optionIndex) => {
                      const isSelected = selected.includes(optionIndex);
                      const isAnswer = question.correctIndexes.includes(optionIndex);
                      const state = !answered
                        ? isSelected
                          ? "border-[#A855F7] bg-[#EDE9FE] text-[#5B21B6]"
                          : "border-[#E5E7EB] bg-[#F9FAFB] hover:border-[#A855F7] hover:bg-[#EDE9FE]"
                        : isAnswer
                          ? "border-[#6EE7B7] bg-[#D1FAE5] text-[#065F46]"
                          : isSelected
                            ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]"
                            : "border-[#E5E7EB] bg-white opacity-60";
                      return (
                        <button
                          key={`${optionIndex}-${option}`}
                          type="button"
                          disabled={answered}
                          aria-pressed={isSelected}
                          onClick={() =>
                            question.type === "multipla-selecao"
                              ? setSelected((s) =>
                                  s.includes(optionIndex)
                                    ? s.filter((i) => i !== optionIndex)
                                    : [...s, optionIndex],
                                )
                              : setSelected([optionIndex])
                          }
                          className={`flex min-h-12 w-full items-start gap-3 break-words rounded-2xl border px-4 py-3 text-left text-sm font-medium transition [overflow-wrap:anywhere] ${state}`}
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/80 text-xs font-black text-[#7C3AED] shadow-sm">
                            {"ABCD"[optionIndex]}
                          </span>
                          <span className="min-w-0 flex-1">
                            {option}
                            {answered && isAnswer ? " ✓" : answered && isSelected ? " ✗" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {feedback && (
                  <div
                    className={`mt-5 break-words rounded-2xl p-4 text-sm leading-6 [overflow-wrap:anywhere] ${feedback.correct ? "bg-[#D1FAE5] text-[#065F46]" : "bg-[#FEF2F2] text-[#991B1B]"}`}
                    role="status"
                  >
                    <strong>{feedback.correct ? "Correto! 🎉" : "Não foi dessa vez."}</strong>
                    <p className="mt-1 whitespace-pre-wrap opacity-90">{feedback.text}</p>
                  </div>
                )}

                {!answered ? (
                  <button
                    type="button"
                    disabled={
                      grading ||
                      (question.type === "resposta-curta" ? !shortText.trim() : !selected.length)
                    }
                    onClick={() =>
                      question.type === "resposta-curta" ? void checkShort() : checkSelection()
                    }
                    className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-6 font-bold text-white transition hover:opacity-90 disabled:opacity-40 sm:w-auto"
                  >
                    {grading && <Loader2 size={17} className="animate-spin" />}
                    {grading ? "Corrigindo…" : "Confirmar resposta"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={next}
                    className="mt-6 min-h-12 w-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-6 font-bold text-white transition hover:opacity-90 sm:w-auto"
                  >
                    {current + 1 >= quiz.length ? "Ver resultado" : "Continuar"}
                  </button>
                )}
              </section>
            </>
          )
        )}
      </main>
    </div>
  );
}
