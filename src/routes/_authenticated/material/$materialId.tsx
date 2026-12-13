import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  Languages,
  Layers,
  Loader2,
  MessageCircle,
  Mic2,
  Network,
  Pause,
  Play,
  PenLine,
  Presentation,
  RotateCcw,
  RotateCw,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState, useRef } from "react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { noteEmoji, sourceEmoji, sourceLabel } from "@/lib/note-emoji";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Topic = { title: string; explanation: string };
type Flashcard = { question: string; answer: string };
type Quiz = { question: string; options: string[]; answer: string; explanation: string };

function asTopics(value: Json): Topic[] {
  return Array.isArray(value)
    ? value
        .filter(
          (item): item is { [key: string]: Json | undefined } =>
            typeof item === "object" && item !== null,
        )
        .map((item) => ({
          title: String(item["title"] ?? ""),
          explanation: String(item["explanation"] ?? ""),
        }))
    : [];
}
function asFlashcards(value: Json): Flashcard[] {
  return Array.isArray(value)
    ? value
        .filter(
          (item): item is { [key: string]: Json | undefined } =>
            typeof item === "object" && item !== null,
        )
        .map((item) => ({
          question: String(item["question"] ?? ""),
          answer: String(item["answer"] ?? ""),
        }))
    : [];
}
function asQuiz(value: Json): Quiz[] {
  return Array.isArray(value)
    ? value
        .filter(
          (item): item is { [key: string]: Json | undefined } =>
            typeof item === "object" && item !== null,
        )
        .map((item) => {
          const options = Array.isArray(item["options"]) ? item["options"].map(String) : [];
          const rawAnswer = item["answer"];
          // Materiais antigos (aula exemplo) gravavam o índice da opção.
          const answer =
            typeof rawAnswer === "number" ? (options[rawAnswer] ?? "") : String(rawAnswer ?? "");
          return {
            question: String(item["question"] ?? ""),
            options,
            answer,
            explanation: String(item["explanation"] ?? ""),
          };
        })
    : [];
}

function formatClock(totalSeconds: number) {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function AudioPlayer({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [rateOpen, setRateOpen] = useState(false);

  const seekBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.min(
      Math.max(0, audio.currentTime + delta),
      Number.isFinite(audio.duration) ? audio.duration : audio.currentTime + delta,
    );
  };

  return (
    <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
      />
      <div className="flex items-center gap-3 text-[13px] tabular-nums text-[#6B7280]">
        <span>{formatClock(current)}</span>
        <input
          type="range"
          aria-label="Posição do áudio"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(current, duration || 0)}
          onChange={(event) => {
            const audio = audioRef.current;
            if (audio) audio.currentTime = Number(event.target.value);
          }}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-[#ECEEF2] accent-[#7C3AED]"
        />
        <span>{formatClock(duration)}</span>
      </div>
      <div className="relative mt-4 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => seekBy(-10)}
          aria-label="Voltar 10 segundos"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F4F8] text-[#374151] transition hover:bg-[#ECEEF2]"
        >
          <RotateCcw size={20} />
        </button>
        <button
          type="button"
          onClick={() => {
            const audio = audioRef.current;
            if (!audio) return;
            if (audio.paused) void audio.play();
            else audio.pause();
          }}
          aria-label={playing ? "Pausar" : "Reproduzir"}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-[#ECEEF2] text-[#111827] transition hover:bg-[#E5E7EB] active:scale-95"
        >
          {playing ? <Pause size={28} /> : <Play size={28} className="ml-1" />}
        </button>
        <button
          type="button"
          onClick={() => seekBy(10)}
          aria-label="Avançar 10 segundos"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F4F8] text-[#374151] transition hover:bg-[#ECEEF2]"
        >
          <RotateCw size={20} />
        </button>
        <button
          type="button"
          onClick={() => setRateOpen((open) => !open)}
          aria-label="Velocidade de reprodução"
          aria-expanded={rateOpen}
          className="absolute right-0 flex h-10 min-w-12 items-center justify-center rounded-full bg-[#F3F4F8] px-3 text-sm font-semibold text-[#374151] transition hover:bg-[#ECEEF2]"
        >
          {rate}x
        </button>
        {rateOpen && (
          <div className="absolute bottom-14 right-0 z-10 flex gap-1 rounded-full border border-[#E5E7EB] bg-white p-1 shadow-lg">
            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setRate(value);
                  setRateOpen(false);
                  if (audioRef.current) audioRef.current.playbackRate = value;
                }}
                className={`h-9 rounded-full px-3 text-sm font-medium transition ${
                  rate === value
                    ? "bg-[#EDE9FE] text-[#7C3AED]"
                    : "text-[#374151] hover:bg-[#F3F4F8]"
                }`}
              >
                {value}x
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/material/$materialId")({
  head: () => ({ meta: [{ title: "Material — Pineapple Note" }] }),
  component: MaterialPage,
});

function MaterialPage() {
  const { user } = Route.useRouteContext();
  const { materialId } = Route.useParams();
  const navigate = useNavigate();
  const [material, setMaterial] = useState<Tables<"study_materials"> | null>(null);
  const [output, setOutput] = useState<Tables<"material_outputs"> | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [progress, setProgress] = useState(0);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState("resumo");
  const [retrying, setRetrying] = useState(false);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [showMindMap, setShowMindMap] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(() => {
    const saved = localStorage.getItem(`pineapple-feedback-${materialId}`);
    return saved === "up" || saved === "down" ? saved : null;
  });
  const [chatMessages, setChatMessages] = useState<Tables<"material_chat_messages">[]>([]);
  const [chatText, setChatText] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [language, setLanguage] = useState("English");
  const [translated, setTranslated] = useState<{ summary: string; topics: Topic[] } | null>(null);
  const [mindMap, setMindMap] = useState<{
    center: string;
    branches: { title: string; children: string[] }[];
  } | null>(null);
  const [mindMapLoading, setMindMapLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [
      { data: materialData, error: materialError },
      { data: outputData },
      { data: progressData },
    ] = await Promise.all([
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
      supabase
        .from("study_progress")
        .select("*")
        .eq("material_id", materialId)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    setLoading(false);
    if (materialError || !materialData) {
      toast.error("Material não encontrado.");
      navigate({ to: "/library" });
      return;
    }
    setMaterial(materialData);
    if (materialData.source_type === "url") {
      setSourceUrl(materialData.storage_path);
    } else {
      const { data: signedSource } = await supabase.storage
        .from("study-materials")
        .createSignedUrl(materialData.storage_path, 60 * 60);
      setSourceUrl(signedSource?.signedUrl ?? null);
    }
    setOutput(outputData);
    const savedProgress = Math.max(0, Math.min(100, progressData?.progress ?? 0));
    setProgress(savedProgress);
    void supabase.from("study_progress").upsert(
      {
        user_id: user.id,
        material_id: materialId,
        progress: savedProgress,
        last_opened_at: new Date().toISOString(),
      },
      { onConflict: "user_id,material_id" },
    );
  }, [materialId, user.id, navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void supabase
      .from("material_chat_messages")
      .select("*")
      .eq("material_id", materialId)
      .eq("user_id", user.id)
      .order("created_at")
      .then(({ data }) => setChatMessages(data ?? []));
  }, [materialId, user.id]);

  useEffect(() => {
    if (!output) return;

    const sectionIds = ["resumo", "transcricao", "flashcards", "quiz"];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActiveSection(visible.target.id);
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0.1, 0.35, 0.6] },
    );

    sectionIds.forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, [output]);

  const autoProcessRef = useRef(false);
  useEffect(() => {
    if (!material || output || autoProcessRef.current) return;
    if (material.status === "uploaded") {
      autoProcessRef.current = true;
      void processMaterial();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [material, output]);

  useEffect(() => {
    if (material?.status !== "processing" || output) return;

    const interval = window.setInterval(async () => {
      const { data } = await supabase
        .from("study_materials")
        .select("status")
        .eq("id", materialId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!data) return;

      if (data.status === "ready" || data.status === "failed") {
        await load();
      }
    }, 3000);

    return () => window.clearInterval(interval);
  }, [material?.status, output, materialId, user.id, load]);

  async function processMaterial() {
    if (!material || processing || material.status === "processing") return;

    setProcessing(true);
    setMaterial({ ...material, status: "processing" });

    const timeout = new Promise<{ data: null; error: Error }>((resolve) =>
      window.setTimeout(
        () =>
          resolve({
            data: null,
            error: new Error("O processamento está demorando mais que o esperado."),
          }),
        90_000,
      ),
    );

    const request = supabase.functions.invoke("process-material", { body: { materialId } });
    const { data, error } = await Promise.race([request, timeout]);

    setProcessing(false);

    if (error || data?.error) {
      const message = data?.error ?? error?.message ?? "";
      if (message.includes("demorando mais que o esperado")) {
        toast.info("Áudio longo: a transcrição continua no servidor. Esta tela atualiza sozinha.");
      } else {
        toast.error(message || "Não foi possível processar este material.");
      }
      await load();
      return;
    }

    toast.success("Pronto para estudar.");
    setOutput(data.output as Tables<"material_outputs">);
    setMaterial({ ...material, status: "ready" });
    setProgress(10);
    await saveProgress(10);
  }

  async function retryProcessing() {
    if (!material || retrying) return;
    setRetrying(true);
    await processMaterial();
    setRetrying(false);
  }

  async function generateMindMap() {
    if (!output || mindMapLoading) return;
    setMindMapLoading(true);
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: { action: "mindmap", materialId },
    });
    setMindMapLoading(false);
    if (error || data?.error) {
      toast.error(data?.error ?? "Não foi possível gerar o mapa mental.");
      return;
    }
    setMindMap(data);
    setShowMindMap(true);
  }

  async function translateNote() {
    if (!output) return;
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: { action: "translate", materialId, language },
    });
    if (error || data?.error) {
      toast.error(data?.error ?? "Não foi possível traduzir a nota.");
      return;
    }
    setTranslated(data);
    toast.success(`Nota traduzida para ${language}.`);
  }

  async function deleteMaterial() {
    if (!material) return;
    const confirmed = window.confirm(
      "Excluir esta nota? O arquivo e os dados deste material serão removidos.",
    );
    if (!confirmed) return;
    if (material.source_type !== "url") {
      const { error: storageError } = await supabase.storage
        .from("study-materials")
        .remove([material.storage_path]);
      if (storageError) {
        toast.error("Não foi possível remover o arquivo original.");
        return;
      }
    }
    const { error } = await supabase
      .from("study_materials")
      .delete()
      .eq("id", materialId)
      .eq("user_id", user.id);
    if (error) {
      toast.error("Não foi possível excluir a nota.");
      return;
    }
    toast.success("Nota excluída.");
    navigate({ to: "/library" });
  }

  async function shareMaterial() {
    const summary = output?.summary?.trim();
    const shareText = summary
      ? `${material?.title ?? "Nota"} — resumo do Pineapple Note:\n\n${summary}`
      : (material?.title ?? "Pineapple Note");
    if (navigator.share) {
      try {
        await navigator.share({
          title: material?.title ?? "Pineapple Note",
          text: shareText,
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        toast.error("Não foi possível abrir o compartilhamento.");
      }
      return;
    }
    try {
      await navigator.clipboard?.writeText(shareText);
      toast.success("Resumo copiado para compartilhar.");
    } catch {
      toast.error("Não foi possível copiar o resumo.");
    }
  }

  async function saveProgress(value: number) {
    const next = Math.max(0, Math.min(100, value));
    setProgress(next);
    await supabase.from("study_progress").upsert(
      {
        user_id: user.id,
        material_id: materialId,
        progress: next,
        last_opened_at: new Date().toISOString(),
      },
      { onConflict: "user_id,material_id" },
    );
  }

  async function sendChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = chatText.trim();
    if (!message || sendingChat) return;
    setSendingChat(true);
    const { data, error } = await supabase.functions.invoke("study-chat", {
      body: { materialId, message },
    });
    setSendingChat(false);
    if (error || data?.error)
      return toast.error(data?.error ?? "Não foi possível responder agora.");
    const now = new Date().toISOString();
    setChatMessages((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        material_id: materialId,
        user_id: user.id,
        role: "user",
        content: message,
        created_at: now,
      },
      {
        id: crypto.randomUUID(),
        material_id: materialId,
        user_id: user.id,
        role: "assistant",
        content: String(data.answer),
        created_at: new Date().toISOString(),
      },
    ]);
    setChatText("");
    setChatOpen(true);
  }

  const topics = useMemo(() => (output ? asTopics(output.topics) : []), [output]);
  const flashcards = useMemo(() => (output ? asFlashcards(output.flashcards) : []), [output]);
  const quiz = useMemo(() => (output ? asQuiz(output.quiz) : []), [output]);
  const currentFlashcard = flashcards[flashcardIndex];
  const answeredQuizCount = Object.keys(quizAnswers).length;
  const correctQuizCount = quiz.reduce(
    (total, item, index) => total + (quizAnswers[index] === item.answer ? 1 : 0),
    0,
  );
  const quizCompleted = quiz.length > 0 && answeredQuizCount === quiz.length;

  function resetQuiz() {
    setQuizAnswers({});
    setQuizSubmitted(false);
  }

  if (loading)
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 px-6 text-center">
        <Loader2 className="animate-spin text-primary" size={26} />
        <p className="text-sm font-medium text-muted-foreground">Carregando seu material...</p>
      </div>
    );
  if (!material) return null;

  const studyActions = [
    {
      label: quiz.length ? "Fazer quiz" : "Criar quiz",
      icon: HelpCircle,
      pastel: "pastel-pink",
      action: () =>
        quiz.length
          ? document.getElementById("quiz")?.scrollIntoView({ behavior: "smooth" })
          : navigate({ to: "/exam", search: { materialId } }),
    },
    ...(flashcards.length
      ? [
          {
            label: "Flashcards",
            icon: Layers,
            pastel: "pastel-yellow",
            action: () =>
              document.getElementById("flashcards")?.scrollIntoView({ behavior: "smooth" }),
          },
        ]
      : []),
    {
      label: "Chat com a nota",
      icon: MessageCircle,
      pastel: "pastel-blue",
      action: () => navigate({ to: "/chat/$materialId", params: { materialId } }),
    },
    {
      label: "Podcast",
      icon: Mic2,
      pastel: "pastel-peach",
      action: () => navigate({ to: "/podcast/$materialId", params: { materialId } }),
    },
    {
      label: "Jogos de estudo",
      icon: Gamepad2,
      pastel: "pastel-mint",
      action: () => navigate({ to: "/games/$materialId", params: { materialId } }),
    },
    {
      label: "Slides",
      icon: Presentation,
      pastel: "pastel-lavender",
      action: () => navigate({ to: "/slides/$materialId", params: { materialId } }),
    },
  ];

  return (
    <AppShell
      active="inicio"
      topAction={
        <button
          type="button"
          onClick={() => void shareMaterial()}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          <Share2 size={16} /> Compartilhar ou exportar
        </button>
      }
    >
      <nav aria-label="Trilha" className="flex items-center gap-1.5 text-sm text-[#6B7280]">
        <button
          type="button"
          onClick={() => navigate({ to: "/dashboard" })}
          className="font-medium hover:text-[#7C3AED] hover:underline"
        >
          Notas
        </button>
        <ChevronRight size={15} className="text-[#9CA3AF]" />
        <span className="font-medium text-[#111827]">Detalhes da nota</span>
      </nav>

      <div className="mt-4 rounded-[20px] bg-[#ECEEF2] p-4 sm:p-6">
        <header>
          <div className="flex items-start gap-3">
            <span className="text-4xl leading-none" aria-hidden="true">
              {noteEmoji(material.title, material.source_type)}
            </span>
            <h1 className="min-w-0 flex-1 text-2xl font-bold leading-tight tracking-tight">
              {material.title}
            </h1>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-[#6B7280]">
            <span className="rounded-full bg-white px-3 py-1 font-medium text-[#374151]">
              {sourceLabel(material.source_type)}
            </span>
            <span>{new Date(material.created_at).toLocaleDateString("pt-BR")}</span>
            <span aria-hidden="true">·</span>
            <span>
              {material.status === "ready"
                ? "Material organizado"
                : material.status === "processing"
                  ? "Organizando conteúdo..."
                  : material.status === "failed"
                    ? "Falhou ao organizar"
                    : "Pronto para organizar"}
            </span>
            {progress > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{progress}% concluído</span>
              </>
            )}
          </div>
        </header>

        <section aria-label="Fontes" className="mt-6">
          <h2 className="text-[15px] font-semibold text-[#7C3AED]">Fontes (1)</h2>
          <button
            type="button"
            onClick={() => {
              if (output?.transcript) {
                document
                  .getElementById("transcricao")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              } else if (sourceUrl) {
                window.open(sourceUrl, "_blank", "noopener,noreferrer");
              } else {
                toast.info("A fonte aparece aqui quando o material terminar de organizar.");
              }
            }}
            className="mt-2 flex w-full items-center gap-4 rounded-3xl border border-[#E5E7EB] bg-white px-5 py-4 text-left transition hover:border-[#DDD6FE]"
          >
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[22px]"
              aria-hidden="true"
            >
              {sourceEmoji(material.source_type)}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-[15px] font-semibold">{material.title}</strong>
              <span className="mt-0.5 block text-[13px] text-[#6B7280]">
                {sourceLabel(material.source_type)}
                {output?.transcript ? " · Toque para ver a transcrição" : ""}
              </span>
            </span>
            <ChevronRight className="shrink-0 text-[#9CA3AF]" size={20} />
          </button>
        </section>

        {sourceUrl && material.source_type === "audio" && (
          <div className="mt-4">
            <AudioPlayer src={sourceUrl} />
          </div>
        )}
        {sourceUrl && material.source_type === "video" && (
          <section className="mt-4 rounded-3xl border border-[#E5E7EB] bg-white p-4">
            <video className="max-h-[60dvh] w-full rounded-2xl bg-black" controls src={sourceUrl} />
          </section>
        )}
        {sourceUrl && material.source_type !== "audio" && material.source_type !== "video" && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => window.open(sourceUrl, "_blank", "noopener,noreferrer")}
              className="inline-flex h-10 items-center rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE]"
            >
              Abrir arquivo original
            </button>
          </div>
        )}

        {!output && material.status === "failed" && (
          <section className="mt-4 rounded-3xl border border-[#FECACA] bg-white p-6">
            <div className="flex items-start gap-4">
              <span className="pastel-circle pastel-pink h-12 w-12">
                <HelpCircle size={22} />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold">Não conseguimos organizar este material</h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#6B7280]">
                  O arquivo continua salvo. Você pode tentar o processamento novamente sem precisar
                  enviá-lo de novo.
                </p>
                <Button className="mt-4" onClick={() => void retryProcessing()} disabled={retrying}>
                  {retrying && <Loader2 className="animate-spin" size={17} />}
                  {retrying ? "Tentando novamente..." : "Tentar novamente"}
                </Button>
              </div>
            </div>
          </section>
        )}

        {!output && material.status !== "failed" && (
          <section className="mt-4 rounded-3xl border border-[#E5E7EB] bg-white p-6">
            <div className="flex items-start gap-4">
              <span className="pastel-circle pastel-lavender h-12 w-12">
                <BookOpen size={22} />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold">Transforme este conteúdo em estudo</h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#6B7280]">
                  A organização inteligente transforma o arquivo em resumo, tópicos, flashcards e
                  quiz. Para áudio e vídeo, primeiro fazemos a transcrição.
                </p>
                <Button
                  className="mt-4"
                  onClick={() => void processMaterial()}
                  disabled={processing || material.status === "processing"}
                >
                  {(processing || material.status === "processing") && (
                    <Loader2 className="animate-spin" size={17} />
                  )}
                  {material.status === "processing"
                    ? "Processamento em andamento..."
                    : processing
                      ? "Transcrevendo e organizando..."
                      : material.source_type === "audio" || material.source_type === "video"
                        ? "Transcrever e organizar com IA"
                        : "Organizar com IA"}
                </Button>
              </div>
            </div>
          </section>
        )}

        {material.status === "processing" && !output && (
          <section
            aria-live="polite"
            className="mt-4 flex items-center gap-3 rounded-3xl border border-[#DDD6FE] bg-white p-5"
          >
            <Loader2 className="shrink-0 animate-spin text-[#7C3AED]" size={20} />
            <div>
              <p className="font-semibold">Organizando seu material...</p>
              <p className="mt-0.5 text-[13px] text-[#6B7280]">
                Você pode permanecer nesta página. Se sair, o processamento continua e retomamos
                quando voltar.
              </p>
            </div>
          </section>
        )}

        {output && (
          <>
            <section aria-label="Ações de estudo" className="mt-6">
              <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
                {studyActions.map(({ label, icon: Icon, pastel, action }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={action}
                    className="flex min-h-[72px] items-center gap-3.5 rounded-3xl border border-[#E5E7EB] bg-white px-4 text-left transition hover:border-[#DDD6FE] active:scale-[0.99]"
                  >
                    <span className={`pastel-circle ${pastel} h-11 w-11`}>
                      <Icon size={20} />
                    </span>
                    <span className="flex-1 text-[15px] font-semibold text-[#7C3AED]">{label}</span>
                    <ChevronRight className="shrink-0 text-[#9CA3AF]" size={19} />
                  </button>
                ))}
              </div>
            </section>

            <nav
              className="sticky top-[4.5rem] z-10 mt-6 flex gap-1 overflow-x-auto rounded-full border border-[#E5E7EB] bg-white p-1"
              aria-label="Seções do material"
            >
              {(
                [
                  ["resumo", "Resumo"],
                  ...(output.transcript ? [["transcricao", "Transcrição"]] : []),
                  ...(flashcards.length ? [["flashcards", "Flashcards"]] : []),
                  ...(quiz.length ? [["quiz", "Quiz"]] : []),
                ] as [string, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveSection(id);
                    document
                      .getElementById(id)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={`min-w-max flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${
                    activeSection === id
                      ? "bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white"
                      : "text-[#6B7280] hover:bg-[#F3F4F8]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            <section
              id="resumo"
              className="mt-4 scroll-mt-36 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[#7C3AED]">Resumo</h2>
                <button
                  type="button"
                  onClick={() => navigate({ to: "/editor/$materialId", params: { materialId } })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#ECEEF2] px-4 text-sm font-medium text-[#374151] transition hover:bg-[#E5E7EB]"
                >
                  <PenLine size={15} /> Editar
                </button>
              </div>
              <p className="mt-4 whitespace-pre-line text-[15px] leading-7 text-[#374151]">
                {output.summary}
              </p>
              {topics.length > 0 && (
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {topics.map((topic, index) => (
                    <article key={index} className="rounded-2xl bg-[#F3F4F8] p-4">
                      <h3 className="font-semibold text-[#7C3AED]">{topic.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-[#6B7280]">
                        {topic.explanation}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {output.transcript && (
              <section
                id="transcricao"
                className="mt-4 scroll-mt-36 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#7C3AED]">Transcrição</h2>
                    <p className="mt-0.5 text-[13px] text-[#6B7280]">
                      Texto extraído do áudio ou vídeo para você revisar e estudar.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (!navigator.clipboard) {
                          toast.error("Seu navegador não permite copiar automaticamente.");
                          return;
                        }
                        void navigator.clipboard.writeText(output.transcript);
                        toast.success("Transcrição copiada.");
                      }}
                    >
                      <Copy size={15} />
                      Copiar
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const blob = new Blob([output.transcript], {
                          type: "text/plain;charset=utf-8",
                        });
                        const url = URL.createObjectURL(blob);
                        const anchor = document.createElement("a");
                        anchor.href = url;
                        anchor.download = `${material.title.replace(/[^a-z0-9-_]+/gi, "-")}-transcricao.txt`;
                        anchor.click();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      <Download size={15} />
                      TXT
                    </Button>
                  </div>
                </div>
                <div className="mt-5 max-h-[55dvh] overflow-y-auto whitespace-pre-wrap rounded-2xl bg-[#F3F4F8] p-5 text-sm leading-7 text-[#374151]">
                  {output.transcript}
                </div>
              </section>
            )}

            {flashcards.length > 0 && (
              <section
                id="flashcards"
                className="mt-4 scroll-mt-36 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-7"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-[#7C3AED]">Flashcards</h2>
                  <span className="text-[13px] text-[#6B7280]">
                    {flashcardIndex + 1} / {flashcards.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAnswer((value) => !value)}
                  aria-label={
                    showAnswer ? "Mostrar pergunta do flashcard" : "Mostrar resposta do flashcard"
                  }
                  className="mt-5 min-h-48 w-full rounded-3xl bg-[#F3F4F8] p-6 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/40"
                >
                  <p className="text-xs font-bold uppercase tracking-wide text-[#7C3AED]">
                    {showAnswer ? "Resposta" : "Pergunta"}
                  </p>
                  <p className="mt-3 text-lg font-semibold leading-relaxed">
                    {showAnswer ? currentFlashcard?.answer : currentFlashcard?.question}
                  </p>
                </button>
                <div className="mt-4 flex justify-between gap-3">
                  <Button
                    variant="outline"
                    disabled={flashcardIndex === 0}
                    onClick={() => {
                      setFlashcardIndex((i) => i - 1);
                      setShowAnswer(false);
                    }}
                  >
                    <ChevronLeft size={17} />
                    Anterior
                  </Button>
                  <Button
                    onClick={() => {
                      const next = Math.min(flashcards.length - 1, flashcardIndex + 1);
                      setFlashcardIndex(next);
                      setShowAnswer(false);
                      void saveProgress(
                        Math.max(progress, Math.round(((next + 1) / flashcards.length) * 70)),
                      );
                    }}
                    disabled={flashcardIndex === flashcards.length - 1}
                  >
                    Próximo
                    <ChevronRight size={17} />
                  </Button>
                </div>
              </section>
            )}

            {quiz.length > 0 && (
              <section
                id="quiz"
                className="mt-4 scroll-mt-36 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-7"
              >
                <h2 className="text-lg font-semibold text-[#7C3AED]">Quiz</h2>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F3F4F8] p-3 text-sm">
                  <span className="font-medium">
                    {answeredQuizCount} de {quiz.length} respondidas
                  </span>
                  {quizSubmitted && quizCompleted && (
                    <span className="font-bold text-[#7C3AED]">
                      Resultado: {correctQuizCount}/{quiz.length}
                    </span>
                  )}
                </div>
                <div className="mt-5 space-y-4">
                  {quiz.map((item, index) => {
                    const selected = quizAnswers[index];
                    const correct = selected === item["answer"];
                    return (
                      <article key={index} className="rounded-2xl bg-[#F3F4F8] p-4">
                        <p className="font-semibold">
                          {index + 1}. {item["question"]}
                        </p>
                        <div className="mt-3 grid gap-2">
                          {item.options.map((option) => (
                            <button
                              type="button"
                              key={option}
                              onClick={() => {
                                setQuizAnswers((current) => ({ ...current, [index]: option }));
                                setQuizSubmitted(false);
                              }}
                              aria-pressed={selected === option}
                              className={`min-h-11 rounded-2xl border bg-white px-4 py-3 text-left text-sm transition ${
                                selected === option
                                  ? quizSubmitted
                                    ? correct
                                      ? "border-[#6EE7B7] bg-[#D1FAE5]"
                                      : "border-[#FCA5A5] bg-[#FEF2F2]"
                                    : "border-[#A855F7] bg-[#EDE9FE]"
                                  : "border-[#E5E7EB] hover:border-[#DDD6FE]"
                              }`}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                        {selected && quizSubmitted && (
                          <div className="mt-3 rounded-2xl bg-white p-3 text-sm">
                            <strong>{correct ? "Correto!" : `Resposta: ${item["answer"]}`}</strong>
                            <p className="mt-1 text-[#6B7280]">{item["explanation"]}</p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={resetQuiz}
                    disabled={answeredQuizCount === 0}
                  >
                    Refazer quiz
                  </Button>
                  <Button
                    className="w-full sm:w-auto"
                    variant="secondary"
                    onClick={() => {
                      setQuizSubmitted(true);
                      if (quizCompleted)
                        void saveProgress(Math.round((correctQuizCount / quiz.length) * 100));
                    }}
                    disabled={!quizCompleted}
                  >
                    <CheckCircle2 size={17} />
                    {quizCompleted
                      ? quizSubmitted
                        ? "Resultado atualizado"
                        : "Ver resultado"
                      : "Responda todas as questões"}
                  </Button>
                </div>
              </section>
            )}

            {!quiz.length && (
              <section className="mt-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 text-center">
                <CheckCircle2 className="mx-auto text-[#7C3AED]" size={24} />
                <h2 className="mt-3 font-semibold">Terminou de estudar?</h2>
                <p className="mt-1 text-sm text-[#6B7280]">
                  Marque o material como concluído para salvar seu progresso.
                </p>
                <Button
                  className="mt-4"
                  onClick={() => void saveProgress(100)}
                  disabled={progress >= 100}
                >
                  {progress >= 100 ? "Material concluído" : "Concluir material"}
                </Button>
              </section>
            )}
          </>
        )}

        {output && (
          <section
            className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white p-5"
            aria-label="Feedback da nota"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-[15px] font-semibold">Gostou desta nota? Ajude a melhorar</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Não gostei"
                  aria-pressed={feedback === "down"}
                  onClick={() => {
                    setFeedback("down");
                    localStorage.setItem(`pineapple-feedback-${materialId}`, "down");
                    toast.success("Feedback salvo neste aparelho.");
                  }}
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-[22px] transition ${
                    feedback === "down"
                      ? "bg-[#FEF2F2] ring-2 ring-[#FCA5A5]"
                      : "bg-[#F3F4F8] hover:bg-[#ECEEF2]"
                  }`}
                >
                  👎
                </button>
                <button
                  type="button"
                  aria-label="Gostei"
                  aria-pressed={feedback === "up"}
                  onClick={() => {
                    setFeedback("up");
                    localStorage.setItem(`pineapple-feedback-${materialId}`, "up");
                    toast.success("Feedback salvo neste aparelho.");
                  }}
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-[22px] transition ${
                    feedback === "up"
                      ? "bg-[#D1FAE5] ring-2 ring-[#6EE7B7]"
                      : "bg-[#F3F4F8] hover:bg-[#ECEEF2]"
                  }`}
                >
                  👍
                </button>
              </div>
            </div>
          </section>
        )}

        <section className="mt-4 flex flex-wrap gap-2" aria-label="Ações da nota">
          {output && (
            <>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    to: "/chat/$materialId",
                    params: { materialId },
                    search: {
                      pergunta:
                        "Reescreva esta nota de forma mais clara e organizada, mantendo todo o conteúdo importante.",
                    },
                  })
                }
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE]"
              >
                <PenLine size={16} className="text-[#7C3AED]" /> Reescrever notas
              </button>
              <button
                type="button"
                onClick={() => void generateMindMap()}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE]"
              >
                <Network size={16} className="text-[#7C3AED]" /> Ver mapa mental
              </button>
              <button
                type="button"
                onClick={() => setTranslateOpen(true)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE]"
              >
                <Languages size={16} className="text-[#7C3AED]" /> Traduzir
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => navigate({ to: "/editor/$materialId", params: { materialId } })}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE]"
          >
            <PenLine size={16} className="text-[#7C3AED]" /> Editar nota
          </button>
          <button
            type="button"
            onClick={() => void deleteMaterial()}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[#FECACA] bg-white px-4 text-sm font-medium text-[#DC2626] transition hover:bg-[#FEF2F2]"
          >
            <Trash2 size={16} /> Excluir nota
          </button>
        </section>
      </div>

      <p className="mt-8 text-center text-xs text-[#9CA3AF]">
        Pineapple Note · Desenvolvido pela Decode Analytics
      </p>

      {translateOpen && output && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/30 p-3 sm:items-center">
          <div className="w-full max-w-lg rounded-[24px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold tracking-tight">Traduzir anotação</h2>
              <button
                type="button"
                onClick={() => setTranslateOpen(false)}
                aria-label="Fechar"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
              >
                ×
              </button>
            </div>
            <label className="mt-6 block text-sm font-semibold" htmlFor="translation-language">
              Idioma
            </label>
            <input
              id="translation-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              placeholder="Ex.: English, Español, 日本語, العربية..."
              className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 outline-none placeholder:text-[#9CA3AF] focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20"
              list="pineapple-language-suggestions"
            />
            <datalist id="pineapple-language-suggestions">
              {[
                "English",
                "Español",
                "Français",
                "Deutsch",
                "Italiano",
                "日本語",
                "한국어",
                "中文",
                "العربية",
                "Português",
              ].map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
            <Button className="mt-4 min-h-12 w-full" onClick={() => void translateNote()}>
              Traduzir com IA
            </Button>
            {translated && (
              <div className="mt-5 max-h-72 overflow-y-auto rounded-2xl bg-[#F3F4F8] p-4 text-sm leading-6">
                <strong>Resumo</strong>
                <p className="mt-2 whitespace-pre-line">{translated.summary}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {showMindMap && output && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/30 p-3 sm:items-center">
          <div className="max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-[24px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold tracking-tight">Mapa mental</h2>
              <button
                type="button"
                onClick={() => setShowMindMap(false)}
                aria-label="Fechar"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
              >
                ×
              </button>
            </div>
            <div className="mt-6 rounded-3xl bg-[#F3F4F8] p-5 text-center">
              <div className="mx-auto max-w-xs rounded-2xl bg-white p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
                  Tema central
                </p>
                <p className="mt-2 text-xl font-bold">{material.title}</p>
              </div>
              <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
                {mindMapLoading ? (
                  <div className="py-10 text-center text-sm text-[#6B7280]">
                    Gerando seu mapa mental…
                  </div>
                ) : (
                  (
                    mindMap?.branches ??
                    topics.map((topic) => ({
                      title: topic.title,
                      explanation: topic.explanation,
                      children: [],
                    }))
                  ).map((topic) => (
                    <div key={topic.title} className="rounded-2xl bg-white p-4">
                      <p className="font-semibold text-[#7C3AED]">{topic.title}</p>
                      {"children" in topic && Array.isArray(topic.children) ? (
                        <ul className="mt-2 space-y-1 text-sm leading-6 text-[#6B7280]">
                          {topic.children.map((child) => (
                            <li key={child}>• {child}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-sm leading-6 text-[#6B7280]">
                          {"explanation" in topic ? String(topic.explanation) : ""}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {output && (
        <div className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-3xl md:bottom-6">
          {chatOpen && chatMessages.length > 0 && (
            <div className="mb-3 max-h-44 space-y-2 overflow-y-auto rounded-3xl border border-[#E5E7EB] bg-white p-3 shadow-[0_8px_30px_rgb(17_24_39/0.12)]">
              {chatMessages.slice(-4).map((message) => (
                <div
                  key={message.id}
                  className={
                    message.role === "assistant"
                      ? "rounded-2xl bg-[#EDE9FE] p-3 text-sm"
                      : "ml-8 rounded-2xl bg-[#F3F4F8] p-3 text-sm"
                  }
                >
                  <strong className="block text-xs text-[#7C3AED]">
                    {message.role === "assistant" ? "Pineapple IA" : "Você"}
                  </strong>
                  <p className="mt-1 whitespace-pre-wrap">{message.content}</p>
                </div>
              ))}
            </div>
          )}
          <form
            onSubmit={sendChat}
            className="flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white p-1.5 shadow-[0_8px_30px_rgb(17_24_39/0.12)]"
          >
            <button
              type="button"
              onClick={() => setChatOpen((open) => !open)}
              className="pastel-circle pastel-blue h-11 w-11"
              aria-label="Abrir conversa"
            >
              <MessageCircle size={20} />
            </button>
            <input
              value={chatText}
              onChange={(event) => setChatText(event.target.value)}
              maxLength={8000}
              placeholder="Pergunte qualquer coisa sobre esta nota..."
              aria-label="Pergunte qualquer coisa sobre esta nota"
              className="h-11 min-w-0 flex-1 bg-transparent px-2 text-[15px] outline-none placeholder:text-[#9CA3AF]"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatText.trim()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white transition hover:opacity-90 disabled:opacity-40"
              aria-label="Enviar pergunta"
            >
              {sendingChat ? (
                <Loader2 className="animate-spin" size={19} />
              ) : (
                <ArrowUp size={20} strokeWidth={2.4} />
              )}
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}
