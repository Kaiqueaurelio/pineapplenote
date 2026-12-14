import { ChevronLeft, ChevronRight, Download, Pause, Play, Square, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

export type VideoStyle = {
  id: string;
  name: string;
  emoji: string;
  bg: string;
  panel: string;
  text: string;
  accent: string;
  font: string;
};

const VIDEO_STYLES: VideoStyle[] = [
  {
    id: "classico",
    name: "Clássico",
    emoji: "🎬",
    bg: "#F3F4F8",
    panel: "#FFFFFF",
    text: "#111827",
    accent: "#7C3AED",
    font: "system-ui, sans-serif",
  },
  {
    id: "quadro",
    name: "Quadro branco",
    emoji: "🖊️",
    bg: "#FFFFFF",
    panel: "#F9FAFB",
    text: "#1F2937",
    accent: "#2563EB",
    font: "'Segoe Print', 'Comic Sans MS', cursive",
  },
  {
    id: "anime",
    name: "Anime",
    emoji: "🌸",
    bg: "#FDF2F8",
    panel: "#FFFFFF",
    text: "#831843",
    accent: "#EC4899",
    font: "system-ui, sans-serif",
  },
  {
    id: "cartoon",
    name: "Cartoon",
    emoji: "🎈",
    bg: "#FEF3C7",
    panel: "#FFFFFF",
    text: "#78350F",
    accent: "#F59E0B",
    font: "'Comic Sans MS', system-ui, sans-serif",
  },
  {
    id: "aquarela",
    name: "Aquarela",
    emoji: "🎨",
    bg: "#ECFDF5",
    panel: "#FFFFFF",
    text: "#064E3B",
    accent: "#10B981",
    font: "Georgia, serif",
  },
  {
    id: "pixel",
    name: "Pixel art",
    emoji: "👾",
    bg: "#111827",
    panel: "#1F2937",
    text: "#F9FAFB",
    accent: "#A3E635",
    font: "'Courier New', monospace",
  },
];

export type VideoScene = { title: string; text: string };

/**
 * Video Overview real no navegador: cenas animadas do resumo com narração
 * TTS do aparelho e exportação WebM via canvas + MediaRecorder.
 * Não é vídeo gerado por IA — é uma apresentação narrada da própria nota.
 */
export function VideoOverview({
  title,
  scenes,
  onClose,
}: {
  title: string;
  scenes: VideoScene[];
  onClose: () => void;
}) {
  const [style, setStyle] = useState<VideoStyle>(VIDEO_STYLES[0]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [narrationLang, setNarrationLang] = useState("pt-BR");
  const [narrationRate, setNarrationRate] = useState(0.98);
  const langRef = useRef(narrationLang);
  langRef.current = narrationLang;
  const rateRef = useRef(narrationRate);
  rateRef.current = narrationRate;
  const indexRef = useRef(0);
  const playingRef = useRef(false);

  const scene = scenes[index] ?? { title, text: "" };
  const progress = scenes.length ? ((index + 1) / scenes.length) * 100 : 0;

  const stopNarration = useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    setPaused(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  useEffect(() => stopNarration, [stopNarration]);

  const speakScene = useCallback(
    (sceneIndex: number) => {
      const current = scenes[sceneIndex];
      if (!current) {
        stopNarration();
        return;
      }
      indexRef.current = sceneIndex;
      setIndex(sceneIndex);
      if (!("speechSynthesis" in window)) {
        // Sem TTS: avança por tempo estimado de leitura.
        globalThis.setTimeout(
          () => {
            if (playingRef.current) speakScene(sceneIndex + 1);
          },
          Math.min(12000, Math.max(3500, current.text.length * 55)),
        );
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(`${current.title}. ${current.text}`);
      utterance.lang = langRef.current;
      utterance.rate = rateRef.current;
      utterance.onend = () => {
        if (playingRef.current) speakScene(sceneIndex + 1);
      };
      utterance.onerror = () => {
        if (playingRef.current) speakScene(sceneIndex + 1);
      };
      window.speechSynthesis.speak(utterance);
    },
    [scenes, stopNarration],
  );

  const togglePlay = () => {
    if (playing && !paused) {
      if ("speechSynthesis" in window) window.speechSynthesis.pause();
      setPaused(true);
      return;
    }
    if (playing && paused) {
      if ("speechSynthesis" in window) window.speechSynthesis.resume();
      setPaused(false);
      return;
    }
    playingRef.current = true;
    setPlaying(true);
    setPaused(false);
    speakScene(index >= scenes.length - 1 ? 0 : index);
  };

  const goTo = (next: number) => {
    const clamped = Math.min(scenes.length - 1, Math.max(0, next));
    if (playingRef.current) speakScene(clamped);
    else {
      indexRef.current = clamped;
      setIndex(clamped);
    }
  };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "Escape") {
        stopNarration();
        onClose();
      } else if (event.key === "ArrowRight") goTo(indexRef.current + 1);
      else if (event.key === "ArrowLeft") goTo(indexRef.current - 1);
      else if (event.key === " ") {
        event.preventDefault();
        togglePlay();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes.length]);

  /** Exporta as cenas como WebM (sem narração) desenhando num canvas. */
  async function exportWebm() {
    if (exporting || !scenes.length) return;
    if (typeof MediaRecorder === "undefined") {
      toast.error("Este navegador não suporta exportar vídeo.");
      return;
    }
    setExporting(true);
    stopNarration();
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      const stream = canvas.captureStream(30);
      const mime = ["video/webm;codecs=vp9", "video/webm"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      const done = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });
      recorder.start(250);

      const wrap = (text: string, maxWidth: number, font: string) => {
        ctx.font = font;
        const words = text.split(/\s+/);
        const lines: string[] = [];
        let line = "";
        for (const word of words) {
          const attempt = line ? `${line} ${word}` : word;
          if (ctx.measureText(attempt).width > maxWidth && line) {
            lines.push(line);
            line = word;
          } else line = attempt;
        }
        if (line) lines.push(line);
        return lines;
      };

      for (let i = 0; i < scenes.length; i += 1) {
        const current = scenes[i];
        const startedAt = performance.now();
        const durationMs = Math.min(9000, Math.max(3000, current.text.length * 45));
        await new Promise<void>((resolve) => {
          const draw = () => {
            const elapsed = performance.now() - startedAt;
            const fade = Math.min(1, elapsed / 450);
            ctx.fillStyle = style.bg;
            ctx.fillRect(0, 0, 1280, 720);
            ctx.globalAlpha = fade;
            ctx.fillStyle = style.panel;
            ctx.beginPath();
            ctx.roundRect(90, 80, 1100, 520, 36);
            ctx.fill();
            ctx.fillStyle = style.accent;
            ctx.font = `700 30px ${style.font}`;
            ctx.fillText(`🍍 Pineapple Note · ${i + 1}/${scenes.length}`, 150, 160);
            ctx.fillStyle = style.text;
            wrap(current.title, 980, `800 54px ${style.font}`)
              .slice(0, 2)
              .forEach((line, lineIndex) => {
                ctx.font = `800 54px ${style.font}`;
                ctx.fillText(line, 150, 240 + lineIndex * 64);
              });
            wrap(current.text, 980, `400 34px ${style.font}`)
              .slice(0, 6)
              .forEach((line, lineIndex) => {
                ctx.font = `400 34px ${style.font}`;
                ctx.fillText(line, 150, 390 + lineIndex * 48);
              });
            ctx.globalAlpha = 1;
            ctx.fillStyle = "#E5E7EB";
            ctx.fillRect(90, 650, 1100, 10);
            ctx.fillStyle = style.accent;
            ctx.fillRect(
              90,
              650,
              (1100 * (i + Math.min(1, elapsed / durationMs))) / scenes.length,
              10,
            );
            if (elapsed < durationMs) requestAnimationFrame(draw);
            else resolve();
          };
          draw();
        });
      }
      recorder.stop();
      await done;
      const url = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${title.replace(/[^a-z0-9-_]+/gi, "-").slice(0, 60) || "video"}-overview.webm`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Vídeo exportado em WebM (sem narração).");
    } catch {
      toast.error("Não foi possível exportar o vídeo neste navegador.");
    } finally {
      setExporting(false);
    }
  }

  const stylePicker = useMemo(
    () => (
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {VIDEO_STYLES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setStyle(item)}
            aria-pressed={style.id === item.id}
            className={`min-h-[4.5rem] min-w-0 rounded-2xl border px-1 py-2 text-center transition ${
              style.id === item.id
                ? "border-[#A855F7] ring-2 ring-[#A855F7]/25"
                : "border-[#E5E7EB] hover:border-[#DDD6FE]"
            }`}
            style={{ background: item.bg }}
          >
            <span className="block text-2xl" aria-hidden="true">
              {item.emoji}
            </span>
            <span
              className="mt-1 block break-words text-[11px] font-semibold leading-tight"
              style={{ color: item.text }}
            >
              {item.name}
            </span>
          </button>
        ))}
      </div>
    ),
    [style.id],
  );

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#111827]/40 sm:items-center sm:p-4">
      <div className="max-h-[96dvh] w-full max-w-[820px] overflow-y-auto overscroll-contain rounded-t-[24px] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[24px] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 text-xl font-semibold tracking-tight">Video Overview</h2>
          <button
            type="button"
            onClick={() => {
              stopNarration();
              onClose();
            }}
            aria-label="Fechar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
          >
            <X size={19} />
          </button>
        </div>
        <p className="mt-1 text-sm text-[#6B7280]">
          Apresentação narrada das seções da sua nota, gerada aqui no navegador.
        </p>

        <div className="mt-4">{stylePicker}</div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Idioma da narração
            <select
              value={narrationLang}
              onChange={(event) => setNarrationLang(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 text-base outline-none focus:border-[#A855F7] sm:text-sm"
            >
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en-US">English</option>
              <option value="es-ES">Español</option>
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Velocidade da voz: {narrationRate.toFixed(2)}x
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.02}
              value={narrationRate}
              onChange={(event) => setNarrationRate(Number(event.target.value))}
              className="mt-3 w-full accent-[#7C3AED]"
            />
          </label>
        </div>
        <p className="mt-2 hidden text-xs text-[#9CA3AF] sm:block">
          Atalhos: Espaço reproduz/pausa · setas trocam de cena · Esc fecha. A voz é a do seu
          aparelho (Web Speech).
        </p>

        <div
          className="relative mt-4 overflow-hidden rounded-3xl transition-colors"
          style={{ background: style.bg, fontFamily: style.font }}
        >
          <div
            key={index}
            className="flex min-h-[280px] flex-col justify-center p-5 sm:min-h-[380px] sm:p-10"
            style={{ animation: "pineapple-scene-in .45s ease both" }}
          >
            <p className="break-words text-sm font-bold" style={{ color: style.accent }}>
              🍍 {title} · Cena {index + 1} de {scenes.length}
            </p>
            <h3
              className="mt-3 break-words text-2xl font-extrabold leading-tight sm:text-4xl"
              style={{ color: style.text }}
            >
              {scene.title}
            </h3>
            <p
              className="mt-4 max-w-2xl break-words text-base leading-7 sm:text-lg"
              style={{ color: style.text }}
            >
              {scene.text}
            </p>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/10">
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${progress}%`, background: style.accent }}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
            aria-label="Cena anterior"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F4F8] transition hover:bg-[#ECEEF2] disabled:opacity-40"
          >
            <ChevronLeft size={21} />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing && !paused ? "Pausar narração" : "Reproduzir com narração"}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white shadow-lg transition active:scale-95"
          >
            {playing && !paused ? <Pause size={24} /> : <Play size={24} className="ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={stopNarration}
            aria-label="Parar"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F4F8] transition hover:bg-[#ECEEF2]"
          >
            <Square size={18} />
          </button>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            disabled={index >= scenes.length - 1}
            aria-label="Próxima cena"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F4F8] transition hover:bg-[#ECEEF2] disabled:opacity-40"
          >
            <ChevronRight size={21} />
          </button>
          <button
            type="button"
            onClick={() => void exportWebm()}
            disabled={exporting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-semibold text-[#374151] transition hover:border-[#DDD6FE] disabled:opacity-50 min-[420px]:ml-1 min-[420px]:w-auto"
          >
            <Download size={16} className="text-[#7C3AED]" />
            {exporting ? "Exportando…" : "Exportar WebM"}
          </button>
        </div>
        <style>{`@keyframes pineapple-scene-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}`}</style>
      </div>
    </div>
  );
}
