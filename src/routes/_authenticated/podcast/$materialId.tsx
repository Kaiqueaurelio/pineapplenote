import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Pause, Play, RotateCcw, Users, Volume2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { toast } from "sonner";

const voices = [
  { id: "astra", name: "Astra", tone: "Clara e objetiva", pitch: 1.05, emoji: "🎙️", bg: "#EDE9FE" },
  { id: "kira", name: "Kira", tone: "Calma e acolhedora", pitch: 0.95, emoji: "🌙", bg: "#DBEAFE" },
  { id: "pip", name: "Pip", tone: "Leve e didática", pitch: 1.15, emoji: "🍍", bg: "#FEF3C7" },
  {
    id: "bella",
    name: "Bella",
    tone: "Natural e expressiva",
    pitch: 1,
    emoji: "🌸",
    bg: "#FCE7F3",
  },
];

const formats = [
  {
    id: "conversa",
    name: "Conversa de estudo",
    emoji: "💬",
    bg: "#EDE9FE",
    style: "duas vozes, conversa natural e didática, com perguntas e retomadas",
  },
  {
    id: "aula",
    name: "Aula rápida",
    emoji: "⚡",
    bg: "#FEF3C7",
    style: "explicação direta e rápida dos pontos principais, como uma revisão de véspera",
  },
  {
    id: "revisao",
    name: "Revisão guiada",
    emoji: "🧠",
    bg: "#D1FAE5",
    style: "revisão guiada com perguntas de recuperação ativa e pausas para pensar",
  },
  {
    id: "historia",
    name: "Conta como história",
    emoji: "📖",
    bg: "#FFEDD5",
    style: "narrativa envolvente que conecta os conceitos como uma história",
  },
];

const durations = [
  {
    id: "curto",
    label: "Curto (S)",
    detail: "≈ 3 min",
    style: "episódio curto, cerca de 3 minutos, 6 a 8 turnos",
  },
  {
    id: "medio",
    label: "Médio (M)",
    detail: "≈ 6 min",
    style: "episódio médio, cerca de 6 minutos, 10 a 14 turnos",
  },
  {
    id: "longo",
    label: "Longo (L)",
    detail: "≈ 10 min",
    style: "episódio longo, cerca de 10 minutos, 16 a 22 turnos, aprofundando exemplos",
  },
] as const;

const podcastLanguages = [
  { id: "pt-BR", label: "Português (Brasil)" },
  { id: "en-US", label: "English" },
  { id: "es-ES", label: "Español" },
] as const;

export const Route = createFileRoute("/_authenticated/podcast/$materialId")({
  head: () => ({ meta: [{ title: "Podcast — Pineapple Note" }] }),
  component: PodcastPage,
});

function PodcastPage() {
  const { user } = Route.useRouteContext();
  const { materialId } = Route.useParams();
  const navigate = useNavigate();
  const [material, setMaterial] = useState<Tables<"study_materials"> | null>(null);
  const [output, setOutput] = useState<Tables<"material_outputs"> | null>(null);
  const [voice, setVoice] = useState(voices[0]);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatedScript, setGeneratedScript] = useState(
    () => localStorage.getItem(`pineapple-podcast-${materialId}`) ?? "",
  );
  const [loaded, setLoaded] = useState(false);
  const [twoVoices, setTwoVoices] = useState(true);
  const [format, setFormat] = useState(
    () =>
      formats.find(
        (item) => item.id === localStorage.getItem(`pineapple-podcast-format-${materialId}`),
      ) ?? formats[0],
  );
  const [duration, setDuration] = useState<(typeof durations)[number]>(durations[1]);
  const [language, setLanguage] = useState<(typeof podcastLanguages)[number]>(podcastLanguages[0]);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioGenerating, setAudioGenerating] = useState(false);

  useEffect(() => {
    void (async () => {
      const [{ data: materialData }, { data: outputData }] = await Promise.all([
        supabase
          .from("study_materials")
          .select("*")
          .eq("id", materialId)
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("material_outputs")
          .select("*")
          .eq("material_id", materialId)
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);
      setMaterial(materialData);
      setOutput(outputData);
      setLoaded(true);
    })();
    return () => window.speechSynthesis.cancel();
  }, [materialId, user.id]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") navigate({ to: "/material/$materialId", params: { materialId } });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, materialId]);

  const baseScript = useMemo(() => {
    if (!output) return "";
    const summary = output.summary?.trim() ?? "";
    return summary ? `Olá! Vamos revisar ${material?.title ?? "este material"}. ${summary}` : "";
  }, [material?.title, output]);

  const script = generatedScript || baseScript;

  useEffect(() => {
    if (generatedScript) localStorage.setItem(`pineapple-podcast-${materialId}`, generatedScript);
  }, [generatedScript, materialId]);

  async function generatePodcast() {
    if (generating || !output) return;
    setGenerating(true);
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: {
        action: "podcast",
        materialId,
        style: `${format.style}, ${duration.style}, idioma ${language.label}${twoVoices ? ", com duas vozes (Kai e Lia)" : `, voz ${voice.tone}`}`,
      },
    });
    setGenerating(false);
    if (error || data?.error) {
      toast.error(data?.error ?? "Não foi possível gerar o podcast.");
      return;
    }
    setGeneratedScript(
      Array.isArray(data.turns)
        ? data.turns
            .map(
              (turn: { speaker?: string; text?: string }) =>
                `${turn.speaker ?? "Pineapple"}: ${turn.text ?? ""}`,
            )
            .join("\n\n")
        : String(data.script ?? ""),
    );
    toast.success("Roteiro do podcast gerado.");
  }

  async function generateAudio() {
    if (audioGenerating || !output) return;
    setAudioGenerating(true);
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: {
        action: "podcast-audio",
        materialId,
        style: `${format.style}, ${duration.style}, idioma ${language.label}${twoVoices ? ", com duas vozes (Kai e Lia)" : `, voz ${voice.tone}`}`,
      },
    });
    setAudioGenerating(false);
    if (error || data?.error) {
      toast.error(data?.error ?? "Não foi possível gerar o áudio.");
      return;
    }
    if (!data?.audio) {
      // Sem TTS de IA (NVIDIA): fica o roteiro, reproduzível com a voz do aparelho.
      setGeneratedScript(
        Array.isArray(data.turns)
          ? data.turns
              .map(
                (turn: { speaker?: string; text?: string }) =>
                  `${turn.speaker ?? "Pineapple"}: ${turn.text ?? ""}`,
              )
              .join("\n\n")
          : String(data.script ?? ""),
      );
      toast.info(
        data?.audioNotice ??
          "Áudio gerado por IA indisponível; use Reproduzir para ouvir com a voz do aparelho.",
      );
      return;
    }
    setGeneratedScript(
      Array.isArray(data.turns)
        ? data.turns
            .map(
              (turn: { speaker?: string; text?: string }) =>
                `${turn.speaker ?? "Pineapple"}: ${turn.text ?? ""}`,
            )
            .join("\n\n")
        : String(data.script ?? ""),
    );
    setAudioUrl(`data:${data.mimeType ?? "audio/wav"};base64,${data.audio}`);
    toast.success("Podcast em áudio pronto.");
  }

  function speak() {
    if (!("speechSynthesis" in window) || !script) {
      toast.error("A reprodução de voz não está disponível neste navegador.");
      return;
    }
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
      setSpeaking(true);
      return;
    }
    window.speechSynthesis.cancel();
    const turns = script
      .split(/\n\s*\n/)
      .map((turn) => turn.trim())
      .filter(Boolean);
    let remaining = turns.length;
    setSpeaking(true);
    setPaused(false);
    for (const turn of turns) {
      const speakerMatch = turn.match(/^([^:]{1,30}):\s*([\s\S]+)$/);
      const speaker = speakerMatch?.[1]?.trim().toLowerCase() ?? "";
      const text = speakerMatch ? speakerMatch[2] : turn;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language.id;
      utterance.rate = 0.98;
      // Duas vozes no TTS do aparelho: pitch diferente por apresentador.
      utterance.pitch = twoVoices
        ? speaker.includes("lia")
          ? Math.min(1.4, voice.pitch + 0.18)
          : Math.max(0.6, voice.pitch - 0.22)
        : voice.pitch;
      const finish = () => {
        remaining -= 1;
        if (remaining <= 0) {
          setSpeaking(false);
          setPaused(false);
        }
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    }
  }

  function stop() {
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }

  if (!material)
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-4 text-center text-sm text-muted-foreground">
        {loaded ? (
          <>
            <p>Material não encontrado.</p>
            <button
              type="button"
              onClick={() => navigate({ to: "/library" })}
              className="min-h-11 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 font-bold text-white hover:opacity-90"
            >
              Voltar para a biblioteca
            </button>
          </>
        ) : (
          "Carregando podcast..."
        )}
      </div>
    );

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] text-[#111827]">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center gap-2 px-3 sm:h-[72px] sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-white"
            aria-label="Voltar"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-center text-lg font-black">Podcast</h1>
          <div className="w-11 shrink-0" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-8 sm:px-6 sm:pt-12">
        <p className="text-lg font-black text-[#7C3AED] sm:text-xl">Criar um novo podcast</p>
        <h2 className="mt-1 break-words text-[28px] font-black leading-tight tracking-tight sm:text-5xl">
          Escolha sua voz ou estilo
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          Transforme o resumo do seu material em uma revisão falada, mantendo a identidade do
          Pineapple Note.
        </p>

        <section className="mt-8 sm:mt-10">
          <h3 className="text-2xl font-black">Podcast</h3>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4">
            {voices.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setVoice(item)}
                className={`min-w-0 overflow-hidden rounded-3xl border bg-white text-left transition hover:-translate-y-0.5 hover: ${voice.id === item.id ? "border-[#A855F7] ring-2 ring-[#A855F7]/25" : "border-[#E5E7EB]"}`}
              >
                <div
                  className="flex aspect-[4/3] items-center justify-center"
                  style={{ background: item.bg }}
                >
                  <span className="text-5xl sm:text-7xl" aria-hidden="true">
                    {item.emoji}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-3 sm:p-4">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-black sm:text-base">{item.name}</p>
                    <p className="break-words text-xs text-muted-foreground">{item.tone}</p>
                  </div>
                  <span
                    role="button"
                    aria-label={`Ouvir prévia da voz ${item.name}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setVoice(item);
                      if (!("speechSynthesis" in window)) {
                        toast.error("Prévia de voz não suportada neste navegador.");
                        return;
                      }
                      window.speechSynthesis.cancel();
                      const sample = new SpeechSynthesisUtterance(
                        `Olá! Eu sou ${item.name} e vou revisar esta nota com você.`,
                      );
                      sample.lang = language.id;
                      sample.pitch = item.pitch;
                      window.speechSynthesis.speak(sample);
                    }}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white transition hover:opacity-85"
                  >
                    <Play size={15} fill="currentColor" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8 sm:mt-10">
          <h3 className="text-2xl font-black">Formato do episódio</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Ouça suas notas como um podcast, no formato que combina com o seu momento.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {formats.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={format.id === item.id}
                onClick={() => {
                  setFormat(item);
                  localStorage.setItem(`pineapple-podcast-format-${materialId}`, item.id);
                }}
                className={`min-w-0 overflow-hidden rounded-3xl border bg-white text-left transition hover:-translate-y-0.5 ${
                  format.id === item.id
                    ? "border-[#A855F7] ring-2 ring-[#A855F7]/25"
                    : "border-[#E5E7EB]"
                }`}
              >
                <div
                  className="flex aspect-[4/3] items-center justify-center"
                  style={{ background: item.bg }}
                >
                  <span className="text-5xl sm:text-6xl" aria-hidden="true">
                    {item.emoji}
                  </span>
                </div>
                <p className="break-words p-3 text-sm font-black sm:p-4 sm:text-base">
                  {item.name}
                </p>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8 min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4  sm:mt-10 sm:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED]">
              <Users size={21} />
            </div>
            <div className="min-w-0">
              <p className="break-words font-black">Duas vozes {twoVoices ? "· ativado" : ""}</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Modo de conversa para transformar a revisão em um diálogo entre dois apresentadores.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTwoVoices((value) => !value)}
            aria-pressed={twoVoices}
            className="mt-5 min-h-11 w-full rounded-3xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-left transition hover:border-[#DDD6FE] sm:p-5"
          >
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white sm:h-14 sm:w-14">
                <Volume2 size={23} />
              </div>
              <div className="min-w-0">
                <p className="break-words font-extrabold">Conversa de estudo</p>
                <p className="text-xs text-muted-foreground">
                  Duas perspectivas sobre o mesmo conteúdo
                </p>
              </div>
            </div>
          </button>
        </section>

        <section className="mt-8 sm:mt-10">
          <h3 className="text-2xl font-black">Duração e idioma</h3>
          <div
            className="mt-4 grid grid-cols-3 gap-2 sm:gap-3"
            role="group"
            aria-label="Duração do episódio"
          >
            {durations.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={duration.id === item.id}
                onClick={() => setDuration(item)}
                className={`min-h-16 rounded-3xl border bg-white p-3 text-center transition ${
                  duration.id === item.id
                    ? "border-[#A855F7] ring-2 ring-[#A855F7]/25"
                    : "border-[#E5E7EB] hover:border-[#DDD6FE]"
                }`}
              >
                <span className="block text-sm font-black">{item.label}</span>
                <span className="block text-xs text-muted-foreground">{item.detail}</span>
              </button>
            ))}
          </div>
          <label className="mt-4 block text-sm font-black" htmlFor="podcast-language">
            Idioma do episódio
          </label>
          <select
            id="podcast-language"
            value={language.id}
            onChange={(event) =>
              setLanguage(
                podcastLanguages.find((item) => item.id === event.target.value) ??
                  podcastLanguages[0],
              )
            }
            className="mt-2 min-h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 text-base outline-none focus:border-[#A855F7] sm:max-w-sm sm:text-sm"
          >
            {podcastLanguages.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-muted-foreground">
            A duração guia o tamanho do roteiro gerado; a prévia de voz usa a voz do seu aparelho.
          </p>
        </section>

        <section className="mt-8 min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4  sm:mt-10 sm:p-7">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-muted-foreground">
            Prévia
          </p>
          <h3 className="mt-2 break-words text-xl font-black">{material.title}</h3>
          <p className="mt-3 max-h-44 overflow-y-auto whitespace-pre-line break-words text-sm leading-7 text-muted-foreground [overflow-wrap:anywhere]">
            {script || "Processe o material para gerar o roteiro do podcast."}
          </p>
          <div className="mt-6 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 sm:gap-3 lg:flex lg:flex-wrap">
            <button
              type="button"
              onClick={() => void generatePodcast()}
              disabled={generating}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#DDD6FE] bg-[#EDE9FE] px-4 py-3 text-center font-extrabold text-[#7C3AED] lg:w-auto lg:px-5"
            >
              <Users size={18} /> {generating ? "Gerando roteiro…" : "Gerar roteiro"}
            </button>
            <button
              type="button"
              onClick={() => void generateAudio()}
              disabled={audioGenerating}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 py-3 text-center font-extrabold text-white hover:opacity-90 lg:w-auto lg:px-5"
            >
              <Volume2 size={18} /> {audioGenerating ? "Gerando áudio…" : "Gerar áudio com IA"}
            </button>
            <button
              type="button"
              onClick={
                speaking
                  ? () => {
                      window.speechSynthesis.pause();
                      setPaused(true);
                      setSpeaking(false);
                    }
                  : speak
              }
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 py-3 text-center font-extrabold text-white hover:opacity-90 lg:w-auto lg:px-5"
            >
              {speaking ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
              {speaking ? "Pausar" : "Reproduzir podcast"}
            </button>
            <button
              type="button"
              onClick={stop}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 py-3 text-center font-bold lg:w-auto lg:px-5"
            >
              <RotateCcw size={17} /> Parar
            </button>
          </div>
          {audioUrl && (
            <div className="mt-6 rounded-3xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
              <p className="mb-3 text-sm font-black">Podcast gerado</p>
              <audio controls className="w-full max-w-full" src={audioUrl}>
                Seu navegador não suporta áudio.
              </audio>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
