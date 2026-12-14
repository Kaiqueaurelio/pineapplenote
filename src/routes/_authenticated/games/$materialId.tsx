import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Heart, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { LoadingTips } from "@/components/loading-tips";
import { FlashcardsDeck } from "@/components/flashcards-deck";
import { BlurtGame, FeynmanGame, MemoryPalaceGame, SpeedReadGame } from "@/components/extra-games";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";

type Quiz = { question: string; options: string[]; answer: string };
type Flashcard = { question: string; answer: string };
type Pair = { term: string; definition: string };

function asQuiz(value: Json): Quiz[] {
  return Array.isArray(value)
    ? value
        .filter((x): x is Record<string, Json | undefined> => typeof x === "object" && x !== null)
        .map((x) => {
          const options = Array.isArray(x.options) ? x.options.map(String) : [];
          const answer =
            typeof x.answer === "number" ? (options[x.answer] ?? "") : String(x.answer ?? "");
          return { question: String(x.question ?? ""), options, answer };
        })
        .filter((item) => item.question && item.answer && item.options.length >= 2)
    : [];
}
function asFlashcards(value: Json): Flashcard[] {
  return Array.isArray(value)
    ? value
        .filter((x): x is Record<string, Json | undefined> => typeof x === "object" && x !== null)
        .map((x) => ({ question: String(x.question ?? ""), answer: String(x.answer ?? "") }))
        .filter((item) => item.question && item.answer)
    : [];
}

function shuffle<T>(items: T[]): T[] {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const Route = createFileRoute("/_authenticated/games/$materialId")({
  head: () => ({ meta: [{ title: "Jogos de estudo — Pineapple Note" }] }),
  validateSearch: (search: Record<string, unknown>): { jogo?: GameMode | undefined } => ({
    jogo: GAME_MODES.includes(search.jogo as GameMode) ? (search.jogo as GameMode) : undefined,
  }),
  component: GamesPage,
});

type GameMode =
  | "flashcards"
  | "combinar"
  | "gravidade"
  | "blocos"
  | "cobrinha"
  | "blurt"
  | "leitura"
  | "feynman"
  | "palacio";

const GAME_MODES: GameMode[] = [
  "flashcards",
  "combinar",
  "gravidade",
  "blocos",
  "cobrinha",
  "blurt",
  "leitura",
  "feynman",
  "palacio",
];

const GAMES: { id: GameMode; label: string; emoji: string; detail: string }[] = [
  { id: "flashcards", label: "Flashcards", emoji: "🃏", detail: "Vire, embaralhe e edite" },
  { id: "combinar", label: "Combinar cartas", emoji: "🧩", detail: "Pares contra o relógio" },
  { id: "gravidade", label: "Jogo da gravidade", emoji: "🪐", detail: "Responda antes de cair" },
  { id: "blocos", label: "Jogo de blocos", emoji: "🧱", detail: "Quebre a parede acertando" },
  { id: "cobrinha", label: "Jogo da cobrinha", emoji: "🐍", detail: "Coma a resposta certa" },
  { id: "blurt", label: "Blurt", emoji: "🗣️", detail: "Despeje o que lembra" },
  { id: "leitura", label: "Leitura rápida", emoji: "⚡", detail: "RSVP em palavras/min" },
  { id: "feynman", label: "Tutor Feynman", emoji: "🧑‍🏫", detail: "Ensine para aprender" },
  { id: "palacio", label: "Palácio da memória", emoji: "🏰", detail: "Conceitos por cômodo" },
];

function GamesPage() {
  const { user } = Route.useRouteContext();
  const { materialId } = Route.useParams();
  const { jogo } = Route.useSearch();
  const navigate = useNavigate();
  const [output, setOutput] = useState<Tables<"material_outputs"> | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<GameMode>(jogo ?? "combinar");
  const [round, setRound] = useState(0);

  useEffect(() => {
    void supabase
      .from("material_outputs")
      .select("*")
      .eq("material_id", materialId)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setOutput(data);
        setLoaded(true);
      });
  }, [materialId, user.id]);

  const flashcards = useMemo(() => (output ? asFlashcards(output.flashcards) : []), [output]);
  const quiz = useMemo(() => (output ? asQuiz(output.quiz) : []), [output]);
  const pairs: Pair[] = useMemo(
    () =>
      flashcards.length >= 3
        ? flashcards.map((card) => ({ term: card.question, definition: card.answer }))
        : quiz.map((item) => ({ term: item.question, definition: item.answer })),
    [flashcards, quiz],
  );
  const hasData = pairs.length >= 3;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") navigate({ to: "/material/$materialId", params: { materialId } });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, materialId]);

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] text-[#111827]">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE]"
            aria-label="Voltar para a nota"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="truncate text-lg font-bold">Jogos de estudo</h1>
            <p className="text-[11px] font-semibold text-[#7C3AED]">Gratuitos e ilimitados 🍍</p>
          </div>
          <button
            type="button"
            onClick={() => setRound((value) => value + 1)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE]"
            aria-label="Reiniciar jogo"
          >
            <RotateCcw size={18} />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-3 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-6 sm:px-6">
        <div
          className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3"
          role="tablist"
          aria-label="Jogos"
        >
          {GAMES.map((game) => (
            <button
              key={game.id}
              type="button"
              role="tab"
              aria-selected={mode === game.id}
              onClick={() => {
                setMode(game.id);
                setRound((value) => value + 1);
              }}
              className={`min-h-28 min-w-0 rounded-3xl border bg-white p-3 text-left transition sm:p-4 ${
                mode === game.id
                  ? "border-[#A855F7] ring-2 ring-[#A855F7]/25"
                  : "border-[#E5E7EB] hover:border-[#DDD6FE]"
              }`}
            >
              <span
                className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#EDE9FE] text-3xl"
                aria-hidden="true"
              >
                {game.emoji}
                {game.id === "cobrinha" && (
                  <span className="absolute -right-3 -top-1 rounded-full bg-[#EC4899] px-2 py-0.5 text-[10px] font-bold text-white">
                    Novo
                  </span>
                )}
              </span>
              <span className="mt-2 block break-words text-sm font-bold">{game.label}</span>
              <span className="block break-words text-xs text-[#6B7280]">{game.detail}</span>
            </button>
          ))}
        </div>

        {!loaded ? (
          <LoadingTips text="Preparando os jogos…" />
        ) : !hasData ? (
          <section className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white px-4 py-12 text-center sm:px-6 sm:py-14">
            <p className="text-6xl" aria-hidden="true">
              🍍
            </p>
            <h2 className="mt-4 text-lg font-bold">Faltam flashcards ou quiz nesta nota</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-[#6B7280]">
              Os jogos usam os flashcards e o quiz gerados da nota. Volte para a nota e gere esse
              conteúdo primeiro.
            </p>
            <button
              type="button"
              onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
              className="mt-5 inline-flex min-h-11 max-w-full items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-center text-sm font-semibold text-white"
            >
              Voltar para a nota
            </button>
          </section>
        ) : (
          <div key={`${mode}-${round}`} className="mt-6">
            {mode === "flashcards" && (
              <FlashcardsDeck
                materialId={materialId}
                userId={user.id}
                initialCards={
                  flashcards.length
                    ? flashcards
                    : pairs.map((pair) => ({ question: pair.term, answer: pair.definition }))
                }
              />
            )}
            {mode === "blurt" && (
              <BlurtGame materialId={materialId} concepts={pairs.map((pair) => pair.term)} />
            )}
            {mode === "leitura" && (
              <SpeedReadGame
                text={[output?.summary ?? "", output?.transcript ?? ""].join(" ").trim()}
              />
            )}
            {mode === "feynman" && <FeynmanGame materialId={materialId} pairs={pairs} />}
            {mode === "palacio" && <MemoryPalaceGame pairs={pairs} />}
            {mode === "combinar" && <MatchGame pairs={pairs} />}
            {mode === "gravidade" && <GravityGame pairs={pairs} quiz={quiz} />}
            {mode === "blocos" && <BlocksGame pairs={pairs} quiz={quiz} />}
            {mode === "cobrinha" && <SnakeGame pairs={pairs} quiz={quiz} />}
          </div>
        )}
      </main>
    </div>
  );
}

function ScoreBar({ score, lives, label }: { score: number; lives?: number; label: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
      <span className="min-w-0 break-words text-[#6B7280]">{label}</span>
      <span className="flex shrink-0 items-center gap-3">
        {typeof lives === "number" && (
          <span className="flex items-center gap-1" aria-label={`${lives} vidas`}>
            {Array.from({ length: Math.max(0, lives) }).map((_, index) => (
              <Heart key={index} size={16} className="fill-[#EC4899] text-[#EC4899]" />
            ))}
          </span>
        )}
        <span className="rounded-full bg-[#EDE9FE] px-3 py-1 text-[#7C3AED]">{score} pontos</span>
      </span>
    </div>
  );
}

function EndCard({
  title,
  text,
  onRestart,
}: {
  title: string;
  text: string;
  onRestart: () => void;
}) {
  return (
    <div className="px-2 py-10 text-center">
      <p className="text-6xl" aria-hidden="true">
        🍍
      </p>
      <h3 className="mt-4 break-words text-2xl font-bold">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6B7280]">{text}</p>
      <button
        type="button"
        onClick={onRestart}
        className="mt-6 inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-center text-sm font-semibold text-white"
      >
        <RotateCcw size={16} /> Jogar novamente
      </button>
    </div>
  );
}

/** Opções de resposta: a certa + distrações de outros pares (ou do quiz). */
function optionsFor(pair: Pair, pairs: Pair[], quiz: Quiz[]): string[] {
  const fromQuiz = quiz.find((item) => item.question === pair.term);
  if (fromQuiz) return shuffle(fromQuiz.options).slice(0, 4);
  const distractors = shuffle(pairs.filter((item) => item !== pair).map((item) => item.definition));
  return shuffle([pair.definition, ...distractors.slice(0, 3)]);
}

/* ---------------- Jogo de combinar ---------------- */

function MatchGame({ pairs }: { pairs: Pair[] }) {
  const cards = useMemo(() => shuffle(pairs).slice(0, 6), [pairs]);
  const deck = useMemo(
    () =>
      shuffle(
        cards.flatMap((card, pair) => [
          { pair, side: "term" as const, text: card.term },
          { pair, side: "definition" as const, text: card.definition },
        ]),
      ),
    [cards],
  );
  const [selected, setSelected] = useState<{ pair: number; side: string } | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [seed, setSeed] = useState(0);
  void seed;
  const [seconds, setSeconds] = useState(0);
  const finishedRef = useRef(false);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!finishedRef.current) setSeconds((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const choose = (pair: number, side: string) => {
    if (matched.includes(pair)) return;
    if (!selected) {
      setSelected({ pair, side });
      return;
    }
    if (selected.pair === pair && selected.side !== side) {
      setMatched((items) => [...items, pair]);
    } else if (!(selected.pair === pair && selected.side === side)) {
      setMistakes((value) => value + 1);
    }
    setSelected(null);
  };

  const finished = matched.length === cards.length && cards.length > 0;
  finishedRef.current = finished;
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <section className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7">
      <ScoreBar
        score={matched.length * 100 - mistakes * 20}
        label={`${matched.length} de ${cards.length} pares · ${mistakes} erros · ⏱ ${clock}`}
      />
      {finished ? (
        <EndCard
          title="Você combinou tudo! 🎉"
          text={`Todos os ${cards.length} pares encontrados em ${clock}, com ${mistakes} ${mistakes === 1 ? "erro" : "erros"}.`}
          onRestart={() => {
            setMatched([]);
            setMistakes(0);
            setSeconds(0);
            setSelected(null);
            setSeed((value) => value + 1);
          }}
        />
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          {deck.map(({ pair, side, text }) => {
            const isMatched = matched.includes(pair);
            const isSelected = selected?.pair === pair && selected.side === side;
            return (
              <button
                key={`${pair}-${side}`}
                type="button"
                onClick={() => choose(pair, side)}
                aria-pressed={isSelected}
                className={`min-h-32 min-w-0 rounded-3xl border p-3 text-left text-sm font-medium transition sm:p-4 ${
                  isMatched
                    ? "border-[#6EE7B7] bg-[#D1FAE5] text-[#065F46]"
                    : isSelected
                      ? "border-[#A855F7] bg-[#EDE9FE]"
                      : "border-[#E5E7EB] bg-[#F9FAFB] hover:border-[#DDD6FE]"
                }`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#9CA3AF]">
                  {side === "term" ? "Pergunta" : "Resposta"}
                </span>
                <span className="mt-2 line-clamp-5 block break-words [overflow-wrap:anywhere]">
                  {text}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ---------------- Jogo da gravidade ---------------- */

function GravityGame({ pairs, quiz }: { pairs: Pair[]; quiz: Quiz[] }) {
  const queue = useMemo(() => shuffle(pairs), [pairs]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [fall, setFall] = useState(0); // 0..1
  const [feedback, setFeedback] = useState<"right" | "wrong" | null>(null);
  const stateRef = useRef({ index: 0, lives: 3, locked: false });
  const pair = queue[index % queue.length];
  const options = useMemo(
    () => (pair ? optionsFor(pair, pairs, quiz) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index, pairs, quiz],
  );
  const over = lives <= 0 || index >= queue.length * 2;

  const advance = useCallback((correct: boolean) => {
    if (stateRef.current.locked) return;
    stateRef.current.locked = true;
    setFeedback(correct ? "right" : "wrong");
    if (correct) setScore((value) => value + 100);
    else {
      stateRef.current.lives -= 1;
      setLives(stateRef.current.lives);
    }
    window.setTimeout(() => {
      stateRef.current.locked = false;
      setFeedback(null);
      setFall(0);
      setIndex((value) => value + 1);
    }, 650);
  }, []);

  useEffect(() => {
    if (over) return;
    let frame = 0;
    let last = performance.now();
    const speed = 1 / (9000 - Math.min(4500, index * 350)); // acelera aos poucos
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      if (!stateRef.current.locked) {
        setFall((value) => {
          const next = value + delta * speed;
          if (next >= 1) {
            advance(false);
            return 1;
          }
          return next;
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, over, advance]);

  const restart = () => {
    stateRef.current = { index: 0, lives: 3, locked: false };
    setIndex(0);
    setScore(0);
    setLives(3);
    setFall(0);
    setFeedback(null);
  };

  return (
    <section className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7">
      <ScoreBar
        score={score}
        lives={lives}
        label={`Rodada ${Math.min(index + 1, queue.length * 2)}`}
      />
      {over ? (
        <EndCard
          title={lives > 0 ? "Você venceu a gravidade! 🪐" : "A gravidade venceu desta vez"}
          text={`Pontuação final: ${score} pontos em ${index} perguntas.`}
          onRestart={restart}
        />
      ) : (
        <>
          <div className="relative h-56 overflow-hidden rounded-3xl bg-[linear-gradient(180deg,#EDE9FE,#F3F4F8)] sm:h-64">
            <div
              className={`absolute left-1/2 w-[min(92%,520px)] -translate-x-1/2 rounded-3xl border px-4 py-4 text-center shadow-sm transition-colors sm:px-5 ${
                feedback === "right"
                  ? "border-[#6EE7B7] bg-[#D1FAE5]"
                  : feedback === "wrong"
                    ? "border-[#FCA5A5] bg-[#FEF2F2]"
                    : "border-[#DDD6FE] bg-white"
              }`}
              style={{ top: `${fall * 68}%` }}
            >
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#7C3AED]">
                Responda antes de cair
              </p>
              <p className="mt-1 line-clamp-3 break-words font-semibold [overflow-wrap:anywhere]">
                {pair?.term}
              </p>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-2 bg-[#DDD6FE]" />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => advance(option === pair?.definition)}
                className="min-h-12 min-w-0 break-words rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-left text-sm font-medium transition hover:border-[#A855F7] hover:bg-[#EDE9FE] [overflow-wrap:anywhere]"
              >
                {option}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/* ---------------- Jogo de blocos ---------------- */

function BlocksGame({ pairs, quiz }: { pairs: Pair[]; quiz: Quiz[] }) {
  const queue = useMemo(() => shuffle(pairs).slice(0, 8), [pairs]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [broken, setBroken] = useState<number[]>([]);
  const [shake, setShake] = useState(false);
  const pair = queue[index];
  const options = useMemo(
    () => (pair ? optionsFor(pair, pairs, quiz) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index, pairs, quiz],
  );
  const won = broken.length === queue.length && queue.length > 0;
  const over = won || lives <= 0;

  const answer = (option: string) => {
    if (over || !pair) return;
    if (option === pair.definition) {
      setBroken((items) => [...items, index]);
      setScore((value) => value + 100);
      setIndex((value) => value + 1);
    } else {
      setLives((value) => value - 1);
      setShake(true);
      window.setTimeout(() => setShake(false), 400);
    }
  };

  const restart = () => {
    setIndex(0);
    setScore(0);
    setLives(3);
    setBroken([]);
  };

  return (
    <section className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7">
      <ScoreBar
        score={score}
        lives={lives}
        label={`${broken.length} de ${queue.length} blocos quebrados`}
      />
      {over ? (
        <EndCard
          title={won ? "Parede derrubada! 🧱🎉" : "A parede resistiu"}
          text={`Você quebrou ${broken.length} de ${queue.length} blocos e fez ${score} pontos.`}
          onRestart={restart}
        />
      ) : (
        <>
          <div
            className="mx-auto flex w-full max-w-md flex-col-reverse gap-1.5"
            style={shake ? { animation: "pineapple-shake .4s ease" } : undefined}
            aria-hidden="true"
          >
            {queue.map((item, row) => (
              <div key={row} className="flex gap-1.5">
                {[0, 1, 2].map((col) => (
                  <div
                    key={col}
                    className={`h-9 flex-1 rounded-lg border transition-all duration-300 ${
                      broken.includes(row)
                        ? "scale-90 border-transparent bg-transparent opacity-0"
                        : row === index
                          ? "border-[#A855F7] bg-[#EDE9FE]"
                          : "border-[#E5E7EB] bg-[#F3F4F8]"
                    }`}
                  >
                    {col === 1 && !broken.includes(row) && (
                      <span className="flex h-full items-center justify-center text-sm">
                        {row === index ? "🎯" : "🧱"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="mx-auto mt-6 max-w-xl break-words px-1 text-center text-lg font-semibold [overflow-wrap:anywhere]">
            {pair?.term}
          </p>
          <div className="mx-auto mt-4 grid max-w-xl gap-2 sm:grid-cols-2">
            {options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => answer(option)}
                className="min-h-12 min-w-0 break-words rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-left text-sm font-medium transition hover:border-[#A855F7] hover:bg-[#EDE9FE] [overflow-wrap:anywhere]"
              >
                {option}
              </button>
            ))}
          </div>
          <style>{`@keyframes pineapple-shake{0%,100%{transform:none}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}`}</style>
        </>
      )}
    </section>
  );
}

/* ---------------- Jogo da cobrinha ---------------- */

const GRID = 16;
type Point = { x: number; y: number };

function SnakeGame({ pairs, quiz }: { pairs: Pair[]; quiz: Quiz[] }) {
  const queue = useMemo(() => shuffle(pairs), [pairs]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("Toque em começar e coma a resposta certa 🍍");
  const pair = queue[index % queue.length];
  const options = useMemo(
    () => (pair ? optionsFor(pair, pairs, quiz) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index, pairs, quiz],
  );
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const pairRef = useRef(pair);
  pairRef.current = pair;

  const stateRef = useRef({
    snake: [
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 },
    ] as Point[],
    dir: { x: 1, y: 0 },
    foods: [] as (Point & { option: number })[],
    lives: 3,
    over: false,
  });

  const placeFoods = useCallback(() => {
    const state = stateRef.current;
    const foods: (Point & { option: number })[] = [];
    let guard = 0;
    while (foods.length < optionsRef.current.length && guard < 300) {
      guard += 1;
      const candidate = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID),
        option: foods.length,
      };
      const clash =
        state.snake.some((part) => part.x === candidate.x && part.y === candidate.y) ||
        foods.some((food) => food.x === candidate.x && food.y === candidate.y);
      if (!clash) foods.push(candidate);
    }
    state.foods = foods;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const cell = canvas.width / GRID;
    ctx.fillStyle = "#F3F4F8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#E5E7EB";
    for (let i = 1; i < GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(canvas.width, i * cell);
      ctx.stroke();
    }
    const state = stateRef.current;
    for (const food of state.foods) {
      ctx.fillStyle = "#A855F7";
      ctx.beginPath();
      ctx.arc((food.x + 0.5) * cell, (food.y + 0.5) * cell, cell * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `bold ${Math.round(cell * 0.55)}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ABCD"[food.option] ?? "?", (food.x + 0.5) * cell, (food.y + 0.55) * cell);
    }
    state.snake.forEach((part, partIndex) => {
      ctx.fillStyle = partIndex === 0 ? "#7C3AED" : "#C4B5FD";
      ctx.beginPath();
      ctx.roundRect(part.x * cell + 1.5, part.y * cell + 1.5, cell - 3, cell - 3, 6);
      ctx.fill();
      if (partIndex === 0) {
        ctx.font = `${Math.round(cell * 0.7)}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🍍", (part.x + 0.5) * cell, (part.y + 0.55) * cell);
      }
    });
  }, []);

  useEffect(() => {
    placeFoods();
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      const state = stateRef.current;
      if (state.over) return;
      const head = {
        x: state.snake[0].x + state.dir.x,
        y: state.snake[0].y + state.dir.y,
      };
      const hitWall = head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID;
      const hitSelf = state.snake.some((part) => part.x === head.x && part.y === head.y);
      if (hitWall || hitSelf) {
        state.lives -= 1;
        setLives(state.lives);
        if (state.lives <= 0) {
          state.over = true;
          setRunning(false);
          setMessage("Fim de jogo! A cobrinha bateu. 🐍");
        } else {
          state.snake = [
            { x: 8, y: 8 },
            { x: 7, y: 8 },
            { x: 6, y: 8 },
          ];
          state.dir = { x: 1, y: 0 };
          setMessage(`Bateu! Restam ${state.lives} ${state.lives === 1 ? "vida" : "vidas"}.`);
        }
        draw();
        return;
      }
      state.snake.unshift(head);
      const foodIndex = state.foods.findIndex((food) => food.x === head.x && food.y === head.y);
      if (foodIndex >= 0) {
        const eaten = optionsRef.current[state.foods[foodIndex].option];
        if (eaten === pairRef.current?.definition) {
          setScore((value) => value + 100);
          setMessage("Acertou! Próxima pergunta 🎉");
          setIndex((value) => value + 1);
        } else {
          state.lives -= 1;
          setLives(state.lives);
          state.snake.pop();
          state.snake.pop();
          if (state.lives <= 0) {
            state.over = true;
            setRunning(false);
            setMessage("Fim de jogo! Respostas erradas demais. 🐍");
          } else {
            setMessage(
              `Essa não era a resposta certa. Restam ${state.lives} ${state.lives === 1 ? "vida" : "vidas"}.`,
            );
            placeFoods();
          }
        }
      } else {
        state.snake.pop();
      }
      draw();
    }, 190);
    return () => window.clearInterval(interval);
  }, [running, draw, placeFoods]);

  const steer = useCallback((x: number, y: number) => {
    const state = stateRef.current;
    if (state.dir.x === -x && state.dir.y === -y) return;
    state.dir = { x, y };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const map: Record<string, [number, number]> = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        w: [0, -1],
        s: [0, 1],
        a: [-1, 0],
        d: [1, 0],
      };
      const dir = map[event.key];
      if (dir) {
        event.preventDefault();
        steer(dir[0], dir[1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steer]);

  const restart = () => {
    stateRef.current = {
      snake: [
        { x: 8, y: 8 },
        { x: 7, y: 8 },
        { x: 6, y: 8 },
      ],
      dir: { x: 1, y: 0 },
      foods: [],
      lives: 3,
      over: false,
    };
    setIndex(0);
    setScore(0);
    setLives(3);
    setMessage("Toque em começar e coma a resposta certa 🍍");
    placeFoods();
    draw();
  };

  const over = lives <= 0;

  return (
    <section className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7">
      <ScoreBar score={score} lives={lives} label={`Pergunta ${index + 1}`} />
      <p className="break-words px-1 text-center text-lg font-semibold [overflow-wrap:anywhere]">
        {pair?.term}
      </p>
      <div className="mx-auto mt-3 grid max-w-lg gap-1.5 text-left">
        {options.map((option, optionIndex) => (
          <p key={option} className="flex items-start gap-2 text-sm text-[#374151]">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#A855F7] text-xs font-bold text-white">
              {"ABCD"[optionIndex]}
            </span>
            <span className="line-clamp-2 min-w-0 break-words [overflow-wrap:anywhere]">
              {option}
            </span>
          </p>
        ))}
      </div>
      <p
        className="mt-3 break-words text-center text-sm font-medium text-[#7C3AED]"
        aria-live="polite"
      >
        {message}
      </p>
      <div className="mx-auto mt-4 w-full max-w-[min(420px,100%)]">
        <canvas
          ref={canvasRef}
          width={480}
          height={480}
          className="aspect-square w-full touch-none rounded-3xl border border-[#E5E7EB]"
          aria-label="Tabuleiro do jogo da cobrinha"
          onTouchStart={(event) => {
            const touch = event.touches[0];
            (event.currentTarget as HTMLCanvasElement).dataset.x = String(touch.clientX);
            (event.currentTarget as HTMLCanvasElement).dataset.y = String(touch.clientY);
          }}
          onTouchEnd={(event) => {
            const touch = event.changedTouches[0];
            const startX = Number(event.currentTarget.dataset.x ?? touch.clientX);
            const startY = Number(event.currentTarget.dataset.y ?? touch.clientY);
            const dx = touch.clientX - startX;
            const dy = touch.clientY - startY;
            if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
            if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? 1 : -1, 0);
            else steer(0, dy > 0 ? 1 : -1);
          }}
        />
      </div>
      <div className="mt-4 flex items-center justify-center gap-2">
        {over ? (
          <button
            type="button"
            onClick={restart}
            className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-center text-sm font-semibold text-white"
          >
            <RotateCcw size={16} /> Jogar novamente
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setRunning((value) => !value)}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-6 text-sm font-semibold text-white"
          >
            {running ? "Pausar" : "Começar"}
          </button>
        )}
      </div>
      <div
        className="mx-auto mt-4 grid w-full max-w-52 grid-cols-3 gap-2 lg:hidden"
        aria-label="Controles"
      >
        <span />
        <button
          type="button"
          aria-label="Para cima"
          onClick={() => steer(0, -1)}
          className="h-14 min-h-14 rounded-2xl bg-[#F3F4F8] text-xl active:bg-[#EDE9FE]"
        >
          ↑
        </button>
        <span />
        <button
          type="button"
          aria-label="Para esquerda"
          onClick={() => steer(-1, 0)}
          className="h-14 min-h-14 rounded-2xl bg-[#F3F4F8] text-xl active:bg-[#EDE9FE]"
        >
          ←
        </button>
        <button
          type="button"
          aria-label="Para baixo"
          onClick={() => steer(0, 1)}
          className="h-14 min-h-14 rounded-2xl bg-[#F3F4F8] text-xl active:bg-[#EDE9FE]"
        >
          ↓
        </button>
        <button
          type="button"
          aria-label="Para direita"
          onClick={() => steer(1, 0)}
          className="h-14 min-h-14 rounded-2xl bg-[#F3F4F8] text-xl active:bg-[#EDE9FE]"
        >
          →
        </button>
      </div>
      <p className="mt-3 hidden text-center text-xs text-[#9CA3AF] lg:block">
        Use as setas do teclado ou WASD para guiar a cobrinha.
      </p>
    </section>
  );
}
