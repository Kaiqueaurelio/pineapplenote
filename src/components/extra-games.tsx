import { Mic, Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  listenOnce,
  scoreRecall,
  speechRecognitionSupported,
  type RecallResult,
} from "@/lib/study-tools";

export type StudyPair = { term: string; definition: string };

const cardClass = "rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-6";
const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50";
const ghostBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-bold transition hover:border-[#DDD6FE] disabled:opacity-50";

function ResultBox({ result }: { result: RecallResult }) {
  return (
    <div className="mt-4 rounded-2xl bg-[#F5F3FF] p-4" role="status">
      <p className="text-2xl font-black text-[#7C3AED]">
        {result.score}
        <span className="text-sm font-bold text-[#6B7280]"> / 100</span>
      </p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#374151] [overflow-wrap:anywhere]">
        {result.feedback}
      </p>
      <p className="mt-2 text-xs font-semibold text-[#9CA3AF]">
        {result.source === "ia"
          ? "Pontuado pela IA (NVIDIA) a partir do seu material."
          : "Pontuação local por cobertura de conceitos — a IA não respondeu agora."}
      </p>
    </div>
  );
}

/** Blurt: despeje tudo que lembra (texto ou voz) e receba pontuação. */
export function BlurtGame({ materialId, concepts }: { materialId: string; concepts: string[] }) {
  const [text, setText] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [listening, setListening] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [result, setResult] = useState<RecallResult | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  async function score() {
    if (!text.trim() || scoring) return;
    setRunning(false);
    setScoring(true);
    const graded = await scoreRecall(
      materialId,
      "Você é o avaliador do jogo Blurt do Pineapple Note: o estudante escreveu de memória tudo que lembra do material, sem consultar. Pontue a cobertura e a correção dos conceitos.",
      concepts,
      text.trim(),
    );
    setScoring(false);
    setResult(graded);
  }

  return (
    <section className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold">🗣️ Blurt — despeje o que lembra</h3>
        <span className="rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-bold text-[#7C3AED]">
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:
          {String(seconds % 60).padStart(2, "0")}
        </span>
      </div>
      <p className="mt-1 text-sm leading-6 text-[#6B7280]">
        Sem olhar a nota: escreva ou dite tudo que você lembra do material. Depois a IA pontua o que
        você cobriu e o que faltou.
      </p>
      <textarea
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          if (!running && event.target.value) setRunning(true);
        }}
        placeholder="Comece a despejar: conceitos, definições, exemplos…"
        aria-label="Sua recordação livre"
        className="mt-4 min-h-40 w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-base leading-7 outline-none focus:border-[#A855F7] sm:text-sm"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={ghostBtn}
          disabled={!speechRecognitionSupported()}
          onClick={() => {
            if (listening) {
              stopRef.current?.();
              setListening(false);
              return;
            }
            const stop = listenOnce(
              (transcript) => {
                setText((current) => (current ? `${current} ${transcript}` : transcript));
                setRunning(true);
              },
              () => {
                setListening(false);
                toast.error("Não consegui ouvir. Confira a permissão do microfone.");
              },
              () => setListening(false),
            );
            if (!stop) {
              toast.error("Ditado por voz não é suportado neste navegador.");
              return;
            }
            stopRef.current = stop;
            setListening(true);
            toast.info("Ouvindo… fale o que você lembra.");
          }}
        >
          <Mic size={16} /> {listening ? "Parar ditado" : "Ditar por voz"}
        </button>
        <button
          type="button"
          className={ghostBtn}
          onClick={() => {
            setText("");
            setSeconds(0);
            setRunning(false);
            setResult(null);
          }}
        >
          <RotateCcw size={16} /> Limpar
        </button>
        <button
          type="button"
          className={primaryBtn}
          disabled={!text.trim() || scoring}
          onClick={() => void score()}
        >
          {scoring ? "Pontuando…" : "Pontuar minha recordação"}
        </button>
      </div>
      {!speechRecognitionSupported() && (
        <p className="mt-2 text-xs text-[#9CA3AF]">
          Ditado por voz indisponível neste navegador — escreva normalmente.
        </p>
      )}
      {result && <ResultBox result={result} />}
    </section>
  );
}

/** Speed read: leitura rápida RSVP, palavra a palavra, com WPM ajustável. */
export function SpeedReadGame({ text }: { text: string }) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean).slice(0, 4000), [text]);
  const [wpm, setWpm] = useState(300);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (index >= words.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(
      () => setIndex((value) => Math.min(words.length - 1, value + 1)),
      60000 / wpm,
    );
    return () => window.clearTimeout(timer);
  }, [playing, index, wpm, words.length]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === " ") {
        event.preventDefault();
        setPlaying((value) => !value);
      } else if (event.key === "ArrowRight") setIndex((v) => Math.min(words.length - 1, v + 10));
      else if (event.key === "ArrowLeft") setIndex((v) => Math.max(0, v - 10));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [words.length]);

  if (!words.length)
    return (
      <section className={cardClass}>
        <p className="text-sm text-[#6B7280]">Esta nota ainda não tem texto para leitura rápida.</p>
      </section>
    );

  const word = words[index] ?? "";
  const pivot = Math.max(0, Math.floor(word.length / 3));

  return (
    <section className={cardClass}>
      <h3 className="text-lg font-bold">⚡ Leitura rápida (RSVP)</h3>
      <p className="mt-1 text-sm leading-6 text-[#6B7280]">
        Uma palavra por vez, no seu ritmo. Espaço pausa/continua, setas pulam 10 palavras.
      </p>
      <div
        className="mt-4 flex min-h-36 items-center justify-center rounded-3xl bg-[#111827] px-4 py-8"
        aria-live="polite"
        aria-label={`Palavra ${index + 1} de ${words.length}: ${word}`}
      >
        <p className="break-words text-center font-mono text-4xl font-bold text-white [overflow-wrap:anywhere] sm:text-5xl">
          {word.slice(0, pivot)}
          <span className="text-[#F472B6]">{word.charAt(pivot)}</span>
          {word.slice(pivot + 1)}
        </p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EDE9FE]">
        <div
          className="h-full bg-[linear-gradient(90deg,#A855F7,#7C3AED)] transition-all"
          style={{ width: `${((index + 1) / words.length) * 100}%` }}
        />
      </div>
      <p className="mt-2 text-center text-xs font-semibold text-[#6B7280]">
        {index + 1} de {words.length} palavras · {wpm} palavras/min
      </p>
      <label className="mt-4 block text-sm font-bold" htmlFor="speed-wpm">
        Velocidade: {wpm} ppm
      </label>
      <input
        id="speed-wpm"
        type="range"
        min={100}
        max={800}
        step={25}
        value={wpm}
        onChange={(event) => setWpm(Number(event.target.value))}
        className="mt-1 w-full accent-[#7C3AED]"
      />
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          className={primaryBtn}
          onClick={() => {
            if (!playing && index >= words.length - 1) setIndex(0);
            setPlaying((value) => !value);
          }}
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
          {playing ? "Pausar" : index > 0 ? "Continuar" : "Começar"}
        </button>
        <button
          type="button"
          className={ghostBtn}
          onClick={() => {
            setPlaying(false);
            setIndex(0);
          }}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>
    </section>
  );
}

/** Feynman: explique como se ensinasse uma criança; o tutor avalia e pergunta. */
export function FeynmanGame({ materialId, pairs }: { materialId: string; pairs: StudyPair[] }) {
  const [pairIndex, setPairIndex] = useState(0);
  const [text, setText] = useState("");
  const [scoring, setScoring] = useState(false);
  const [result, setResult] = useState<RecallResult | null>(null);
  const pair = pairs[pairIndex % pairs.length];

  async function score() {
    if (!text.trim() || scoring || !pair) return;
    setScoring(true);
    const graded = await scoreRecall(
      materialId,
      `Você é o tutor Feynman do Pineapple Note. O estudante explicou o conceito "${pair.term}" como se ensinasse uma criança. Avalie simplicidade, correção e lacunas (referência do material: ${pair.definition}).`,
      [pair.term, pair.definition],
      text.trim(),
    );
    setScoring(false);
    setResult(graded);
  }

  if (!pair) return null;

  return (
    <section className={cardClass}>
      <h3 className="text-lg font-bold">🧑‍🏫 Tutor Feynman</h3>
      <p className="mt-1 text-sm leading-6 text-[#6B7280]">
        Explique o conceito abaixo como se fosse para uma criança de 10 anos, sem jargão. O tutor
        aponta as lacunas da sua explicação.
      </p>
      <div className="mt-4 rounded-2xl bg-[#F5F3FF] p-4 text-center">
        <p className="text-xs font-bold uppercase tracking-wide text-[#7C3AED]">Conceito</p>
        <p className="mt-1 break-words text-xl font-black [overflow-wrap:anywhere]">{pair.term}</p>
      </div>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Explique com suas palavras, com um exemplo do dia a dia…"
        aria-label="Sua explicação Feynman"
        className="mt-3 min-h-36 w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-base leading-7 outline-none focus:border-[#A855F7] sm:text-sm"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={primaryBtn}
          disabled={!text.trim() || scoring}
          onClick={() => void score()}
        >
          {scoring ? "Avaliando…" : "Avaliar minha explicação"}
        </button>
        <button
          type="button"
          className={ghostBtn}
          onClick={() => {
            setPairIndex((value) => value + 1);
            setText("");
            setResult(null);
          }}
        >
          Outro conceito
        </button>
      </div>
      {result && <ResultBox result={result} />}
      {result && (
        <details className="mt-3 rounded-2xl border border-[#E5E7EB] p-4">
          <summary className="cursor-pointer text-sm font-bold">Ver definição do material</summary>
          <p className="mt-2 break-words text-sm leading-6 text-[#374151]">{pair.definition}</p>
        </details>
      )}
    </section>
  );
}

export { MemoryPalace3D as MemoryPalaceGame } from "@/components/memory-palace-3d";
