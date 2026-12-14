import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowUp,
  BookOpen,
  ChevronDown,
  Clapperboard,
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
  Plus,
  Shuffle,
  PenLine,
  Presentation,
  RotateCcw,
  RotateCw,
  Flag,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState, useRef } from "react";

import { AppShell } from "@/components/app-shell";
import { FolderMenu } from "@/components/folder-picker";
import { MascotLoading } from "@/components/mascot-loading";
import { MindMap } from "@/components/mind-map";
import { VideoOverview, type VideoScene } from "@/components/video-overview";
import {
  copyText,
  downloadTextFile,
  flashcardsCsv,
  flashcardsPrintHtml,
  noteHtmlDocument,
  noteMarkdown,
  notePlainText,
  notePrintHtml,
  printHtml,
  quizCsv,
  quizPrintHtml,
  safeFilename,
} from "@/lib/export-note";
import { LoadingTips } from "@/components/loading-tips";
import { richTextClassName } from "@/components/rich-text-editor";
import { REPORT_REASONS, submitNoteReport } from "@/lib/note-reports";
import { loadRichSummary, sanitizeRichHtml } from "@/lib/rich-text";
import { TRANSLATE_LANGUAGES } from "@/lib/languages";
import { convertToWav16k, needsAudioConversion } from "@/lib/audio-convert";
import {
  addExtraSource,
  assignFolder,
  emojiOverride,
  extraSourcesOf,
  folderOf,
  languageOf,
  listFolders,
  removeExtraSource,
  setEmojiOverride,
  updateExtraSource,
  type ExtraSource,
} from "@/lib/note-folders";
import { Button } from "@/components/ui/button";
import { effectiveSourceType, noteEmoji, sourceEmoji, sourceLabel } from "@/lib/note-emoji";
import { acertosLabel, formatDateBR } from "@/lib/format";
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

type TranscriptSegment = { seconds: number | null; label: string; text: string };

function parseTranscript(transcript: string): TranscriptSegment[] {
  const parts = transcript.split(/(\[(?:\d{1,2}:)?\d{1,2}:\d{2}\])/g).filter(Boolean);
  const segments: TranscriptSegment[] = [];
  let pending: { seconds: number; label: string } | null = null;
  for (const part of parts) {
    const match = part.match(/^\[(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]$/);
    if (match) {
      const seconds = Number(match[1] ?? 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
      pending = { seconds, label: part.replace(/[[\]]/g, "") };
      continue;
    }
    const text = part.trim();
    if (!text) continue;
    segments.push({
      seconds: pending?.seconds ?? null,
      label: pending?.label ?? "",
      text,
    });
    pending = null;
  }
  return segments.length ? segments : [{ seconds: null, label: "", text: transcript }];
}

function TranscriptBlocks({
  transcript,
  onSeek,
}: {
  transcript: string;
  onSeek?: (seconds: number) => void;
}) {
  const segments = parseTranscript(transcript);
  return (
    <div className="space-y-3">
      {segments.map((segment, index) => (
        <div key={index} className="flex gap-3">
          {segment.seconds !== null && onSeek ? (
            <button
              type="button"
              onClick={() => onSeek(segment.seconds ?? 0)}
              className="inline-flex h-10 shrink-0 items-center rounded-full bg-[#EDE9FE] px-3 text-xs font-bold tabular-nums text-[#7C3AED] transition hover:bg-[#DDD6FE]"
              aria-label={`Ouvir a partir de ${segment.label}`}
            >
              {segment.label}
            </button>
          ) : segment.label ? (
            <span className="inline-flex h-10 shrink-0 items-center rounded-full bg-[#F3F4F8] px-3 text-xs font-bold tabular-nums text-[#6B7280]">
              {segment.label}
            </span>
          ) : null}
          <p className="min-w-0 flex-1 whitespace-pre-wrap text-sm leading-7 text-[#374151]">
            {segment.text}
          </p>
        </div>
      ))}
    </div>
  );
}

function AudioPlayer({
  src,
  seekSignal,
  onDownloadAudio,
  onDownloadTranscript,
}: {
  src: string;
  seekSignal?: { seconds: number; nonce: number } | null;
  onDownloadAudio?: () => void;
  onDownloadTranscript?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [rateOpen, setRateOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !seekSignal) return;
    audio.currentTime = seekSignal.seconds;
    void audio.play();
  }, [seekSignal]);

  const seekBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.min(
      Math.max(0, audio.currentTime + delta),
      Number.isFinite(audio.duration) ? audio.duration : audio.currentTime + delta,
    );
  };

  return (
    <div className="rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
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
      <div className="flex items-center gap-2 text-[13px] tabular-nums text-[#6B7280] sm:gap-3">
        <span className="shrink-0">{formatClock(current)}</span>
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
          className="h-6 min-w-0 flex-1 cursor-pointer accent-[#7C3AED]"
        />
        <span className="shrink-0">{formatClock(duration)}</span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        {(onDownloadAudio || onDownloadTranscript) && (
          <button
            type="button"
            onClick={() => setDownloadOpen((open) => !open)}
            aria-label="Baixar áudio ou transcrição"
            aria-expanded={downloadOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#374151] transition hover:bg-[#ECEEF2]"
          >
            <Download size={17} />
          </button>
        )}
        {downloadOpen && (
          <div className="absolute bottom-14 left-0 z-10 w-[min(14rem,calc(100vw-4rem))] rounded-3xl border border-[#E5E7EB] bg-white p-2 shadow-lg">
            {onDownloadAudio && (
              <button
                type="button"
                onClick={() => {
                  setDownloadOpen(false);
                  onDownloadAudio();
                }}
                className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-[#F3F4F8]"
              >
                🎙️ Baixar áudio
              </button>
            )}
            {onDownloadTranscript && (
              <button
                type="button"
                onClick={() => {
                  setDownloadOpen(false);
                  onDownloadTranscript();
                }}
                className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-[#F3F4F8]"
              >
                📝 Baixar transcrição
              </button>
            )}
          </div>
        )}
        {!(onDownloadAudio || onDownloadTranscript) && <span className="w-10 shrink-0" />}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => seekBy(-10)}
            aria-label="Voltar 10 segundos"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#374151] transition hover:bg-[#ECEEF2] sm:h-12 sm:w-12"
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
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#ECEEF2] text-[#111827] transition hover:bg-[#E5E7EB] active:scale-95 sm:h-16 sm:w-16"
          >
            {playing ? <Pause size={28} /> : <Play size={28} className="ml-1" />}
          </button>
          <button
            type="button"
            onClick={() => seekBy(10)}
            aria-label="Avançar 10 segundos"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#374151] transition hover:bg-[#ECEEF2] sm:h-12 sm:w-12"
          >
            <RotateCw size={20} />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setRateOpen((open) => !open)}
          aria-label="Velocidade de reprodução"
          aria-expanded={rateOpen}
          className="flex h-10 min-w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] px-2.5 text-sm font-semibold text-[#374151] transition hover:bg-[#ECEEF2] sm:px-3"
        >
          {rate}x
        </button>
        {rateOpen && (
          <div className="absolute bottom-14 right-0 z-10 flex max-w-[calc(100vw-4rem)] flex-wrap justify-end gap-1 rounded-3xl border border-[#E5E7EB] bg-white p-1 shadow-lg">
            {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setRate(value);
                  setRateOpen(false);
                  if (audioRef.current) audioRef.current.playbackRate = value;
                }}
                className={`h-10 rounded-full px-2.5 text-sm font-medium transition ${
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
  const [progress, setProgress] = useState(0);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState("resumo");
  const [retrying, setRetrying] = useState(false);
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
  const [emoji, setEmoji] = useState<string | null>(() => emojiOverride(user.id, materialId));
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [folderId, setFolderId] = useState<string | null>(() => folderOf(user.id, materialId));
  const [folderOpen, setFolderOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [seekSignal, setSeekSignal] = useState<{ seconds: number; nonce: number } | null>(null);
  const [extraSources, setExtraSources] = useState<ExtraSource[]>(() =>
    extraSourcesOf(user.id, materialId),
  );
  const [childOutputs, setChildOutputs] = useState<
    Record<string, { summary: string; transcript: string; status: string }>
  >({});
  const [sourceSheet, setSourceSheet] = useState<{
    title: string;
    sourceType: string;
    transcript: string;
    audioUrl: string | null;
    childId: string | null;
    storagePath: string;
  } | null>(null);
  const [sheetSeek, setSheetSeek] = useState<{ seconds: number; nonce: number } | null>(null);
  const [addSourceOpen, setAddSourceOpen] = useState(false);
  const [addSourceTab, setAddSourceTab] = useState<"audio" | "document" | "link" | "text">("audio");
  const [addSourceFile, setAddSourceFile] = useState<File | null>(null);
  const [addSourceUrl, setAddSourceUrl] = useState("");
  const [addSourceText, setAddSourceText] = useState("");
  const [addingSource, setAddingSource] = useState(false);
  const [addSourceLabel, setAddSourceLabel] = useState("Adicionando e processando…");
  const [creatingStudy, setCreatingStudy] = useState<"flashcards" | "quiz" | null>(null);
  // Quiz passo a passo
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  // Flashcards com virada e resultado
  const [cardOrder, setCardOrder] = useState<number[]>([]);
  const [cardResults, setCardResults] = useState<Record<number, boolean>>({});
  const [translatedTranscript, setTranslatedTranscript] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [sendingReport, setSendingReport] = useState(false);
  const [richSummaryHtml, setRichSummaryHtml] = useState<string | null>(null);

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
    void loadRichSummary(user.id, materialId).then(setRichSummaryHtml);
  }, [user.id, materialId]);

  // Esc fecha menus e janelas da nota.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (reportOpen) setReportOpen(false);
      else if (shareOpen) setShareOpen(false);
      else if (emojiOpen) setEmojiOpen(false);
      else if (folderOpen) setFolderOpen(false);
      else if (translateOpen) setTranslateOpen(false);
      else if (showMindMap) setShowMindMap(false);
      else if (addSourceOpen) setAddSourceOpen(false);
      else if (sourceSheet) setSourceSheet(null);
      else if (gamesOpen) setGamesOpen(false);
      else if (editingTitle) setEditingTitle(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    reportOpen,
    shareOpen,
    emojiOpen,
    folderOpen,
    translateOpen,
    showMindMap,
    addSourceOpen,
    sourceSheet,
    gamesOpen,
    editingTitle,
  ]);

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

  // Fontes extras: carrega status/saída de cada uma e incorpora as prontas.
  useEffect(() => {
    if (!extraSources.length) return;
    void (async () => {
      const entries: Record<string, { summary: string; transcript: string; status: string }> = {};
      for (const source of extraSources) {
        const [{ data: child }, { data: childOutput }] = await Promise.all([
          supabase
            .from("study_materials")
            .select("status")
            .eq("id", source.childId)
            .eq("user_id", user.id)
            .maybeSingle(),
          supabase
            .from("material_outputs")
            .select("summary,transcript")
            .eq("material_id", source.childId)
            .eq("user_id", user.id)
            .maybeSingle(),
        ]);
        entries[source.childId] = {
          summary: childOutput?.summary ?? "",
          transcript: childOutput?.transcript ?? "",
          status: child?.status ?? "uploaded",
        };
      }
      setChildOutputs(entries);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extraSources.length, user.id]);

  const mergeTriedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!output) return;
    for (const source of extraSources) {
      if (source.merged || mergeTriedRef.current.has(source.childId)) continue;
      if (childOutputs[source.childId]?.summary) {
        mergeTriedRef.current.add(source.childId);
        void mergeExtraSource(source);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [output, extraSources, childOutputs]);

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

    let transcriptText = "";
    try {
      transcriptText = window.localStorage.getItem(`pineapple-transcript-${materialId}`) ?? "";
    } catch {
      transcriptText = "";
    }
    const request = supabase.functions.invoke("process-material", {
      body: {
        materialId,
        language: languageOf(user.id, materialId),
        ...(transcriptText ? { transcriptText } : {}),
      },
    });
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
    setTranslatedTranscript(typeof data.transcript === "string" ? data.transcript : "");
    toast.success(`Nota traduzida para ${language}. O original não foi alterado.`);
  }

  async function saveTitle() {
    const title = titleDraft.trim().slice(0, 120);
    if (!title || !material) return;
    const { error } = await supabase
      .from("study_materials")
      .update({ title })
      .eq("id", materialId)
      .eq("user_id", user.id);
    if (error) {
      toast.error("Não foi possível salvar o título.");
      return;
    }
    setMaterial({ ...material, title });
    setEditingTitle(false);
    toast.success("Título atualizado.");
  }

  function downloadTranscriptFile() {
    if (!output?.transcript || !material) return;
    downloadTextFile(`${safeFilename(material.title)}-transcricao.txt`, output.transcript);
    toast.success("Transcrição baixada.");
  }

  async function sendReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!material || sendingReport) return;
    setSendingReport(true);
    const where = await submitNoteReport({
      materialId,
      materialTitle: material.title,
      reporterId: user.id,
      reason: reportReason,
      details: reportDetails.trim(),
    });
    setSendingReport(false);
    setReportOpen(false);
    setReportDetails("");
    if (where === "server") {
      toast.success("Denúncia enviada. A equipe vai analisar esta nota.");
    } else {
      toast.info(
        "Denúncia guardada neste aparelho: o registro no servidor ainda não está ativo. Para urgências, fale com o suporte.",
        { duration: 8000 },
      );
    }
  }

  async function downloadAudioFile(storagePath?: string) {
    const path = storagePath ?? material?.storage_path;
    if (!path || !material) return;
    const { data, error } = await supabase.storage
      .from("study-materials")
      .createSignedUrl(path, 60 * 10, { download: true });
    if (error || !data?.signedUrl) {
      toast.error("Não foi possível preparar o download do áudio.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    toast.success("Download do arquivo original iniciado.");
  }

  /** Incorpora uma fonte extra pronta ao resumo/transcrição/tópicos da nota. */
  async function mergeExtraSource(source: ExtraSource) {
    if (!output || source.merged) return false;
    const { data: childOutput } = await supabase
      .from("material_outputs")
      .select("summary,transcript,topics")
      .eq("material_id", source.childId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!childOutput) return false;
    const childTopics = asTopics(childOutput.topics);
    const mergedSummary = `${output.summary}\n\nFonte adicional — ${source.title}:\n${childOutput.summary}`;
    const mergedTranscript = [output.transcript, childOutput.transcript]
      .filter(Boolean)
      .join(`\n\n— Fonte adicional: ${source.title} —\n`);
    const mergedTopics = [...asTopics(output.topics), ...childTopics];
    const { error } = await supabase
      .from("material_outputs")
      .update({
        summary: mergedSummary,
        transcript: mergedTranscript,
        topics: mergedTopics as unknown as Json,
      })
      .eq("material_id", materialId)
      .eq("user_id", user.id);
    if (error) return false;
    updateExtraSource(user.id, materialId, source.childId, { merged: true });
    setExtraSources(extraSourcesOf(user.id, materialId));
    setOutput({
      ...output,
      summary: mergedSummary,
      transcript: mergedTranscript,
      topics: mergedTopics as unknown as Json,
    });
    return true;
  }

  async function addSource() {
    if (addingSource || !material) return;
    setAddingSource(true);
    try {
      let childId = "";
      let title = "";
      let sourceType = "document";
      let storagePath = "";

      if (addSourceTab === "link") {
        const url = addSourceUrl.trim();
        let parsed: URL;
        try {
          parsed = new URL(url);
        } catch {
          toast.error("Cole uma URL válida.");
          return;
        }
        if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
          toast.error("Use uma URL HTTP ou HTTPS sem credenciais.");
          return;
        }
        title = `Conteúdo de ${parsed.hostname.replace(/^www\./, "")}`;
        sourceType = "url";
        storagePath = parsed.toString();
        const { data, error } = await supabase
          .from("study_materials")
          .insert({
            user_id: user.id,
            title,
            source_type: sourceType,
            mime_type: "text/html",
            storage_path: storagePath,
            status: "uploaded",
          })
          .select("id")
          .single();
        if (error || !data) throw new Error("insert");
        childId = data.id;
      } else {
        const pickedFile =
          addSourceTab === "text"
            ? new File([addSourceText.trim()], "fonte-texto.txt", { type: "text/plain" })
            : addSourceFile;
        if (!pickedFile || (addSourceTab === "text" && !addSourceText.trim())) {
          toast.error("Escolha o arquivo ou cole o texto da nova fonte.");
          return;
        }
        if (pickedFile.size > 200 * 1024 * 1024) {
          toast.error("Arquivo maior que 200 MB não é aceito.");
          return;
        }
        // MP3/M4A/WebM e vídeo decodificável viram WAV 16 kHz no aparelho.
        const file =
          addSourceTab === "audio" && needsAudioConversion(pickedFile)
            ? await convertToWav16k(pickedFile, setAddSourceLabel)
            : pickedFile;
        setAddSourceLabel("Adicionando e processando…");
        title = addSourceTab === "text" ? "Texto adicionado" : pickedFile.name;
        sourceType =
          addSourceTab === "audio"
            ? file !== pickedFile || !file.type.startsWith("video/")
              ? "audio"
              : "video"
            : "document";
        storagePath = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120)}`;
        const { error: uploadError } = await supabase.storage
          .from("study-materials")
          .upload(storagePath, file, {
            contentType: file.type || "application/octet-stream",
            upsert: false,
          });
        if (uploadError) throw new Error("upload");
        const { data, error } = await supabase
          .from("study_materials")
          .insert({
            user_id: user.id,
            title,
            source_type: sourceType,
            mime_type: file.type || "application/octet-stream",
            storage_path: storagePath,
            status: "uploaded",
          })
          .select("id")
          .single();
        if (error || !data) {
          await supabase.storage.from("study-materials").remove([storagePath]);
          throw new Error("insert");
        }
        childId = data.id;
      }

      const source: ExtraSource = {
        childId,
        title,
        sourceType,
        storagePath,
        addedAt: new Date().toISOString(),
        merged: false,
      };
      addExtraSource(user.id, materialId, source);
      setExtraSources(extraSourcesOf(user.id, materialId));
      setAddSourceOpen(false);
      setAddSourceFile(null);
      setAddSourceUrl("");
      setAddSourceText("");
      toast.info("Fonte adicionada. Processando e incorporando à nota…");

      const timeout = new Promise<{ data: null; error: Error }>((resolve) =>
        window.setTimeout(() => resolve({ data: null, error: new Error("timeout") }), 90_000),
      );
      const request = supabase.functions.invoke("process-material", {
        body: { materialId: childId, language: languageOf(user.id, materialId) },
      });
      const { data, error } = await Promise.race([request, timeout]);
      if (error || data?.error) {
        toast.info(
          "A fonte ficou salva e continua processando. Ao ficar pronta, ela é incorporada aqui.",
        );
        return;
      }
      const merged = await mergeExtraSource(source);
      toast.success(
        merged ? "Fonte incorporada ao resumo e à transcrição." : "Fonte processada e listada.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error && /conversão|converter|ler o áudio/.test(error.message)
          ? error.message
          : "Não foi possível adicionar a fonte. Tente novamente.",
      );
    } finally {
      setAddingSource(false);
      setAddSourceLabel("Adicionando e processando…");
    }
  }

  async function deleteExtraSource(source: ExtraSource) {
    if (!window.confirm(`Excluir a fonte “${source.title}”? A nota principal continua.`)) return;
    if (source.sourceType !== "url") {
      await supabase.storage.from("study-materials").remove([source.storagePath]);
    }
    const { error } = await supabase
      .from("study_materials")
      .delete()
      .eq("id", source.childId)
      .eq("user_id", user.id);
    if (error) {
      toast.error("Não foi possível excluir a fonte.");
      return;
    }
    removeExtraSource(user.id, materialId, source.childId);
    setExtraSources(extraSourcesOf(user.id, materialId));
    setSourceSheet(null);
    toast.success("Fonte excluída.");
  }

  /** Cria flashcards/quiz: IA quando disponível, senão a partir dos tópicos reais. */
  async function createStudy(kind: "flashcards" | "quiz") {
    if (!output || creatingStudy) return;
    setCreatingStudy(kind);
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: { action: kind, materialId },
    });
    let generated: unknown = null;
    if (!error && !data?.error && Array.isArray(data?.[kind]) && data[kind].length) {
      generated = data[kind];
    } else {
      const noteTopics = asTopics(output.topics);
      if (!noteTopics.length) {
        setCreatingStudy(null);
        toast.error("Processe a nota para gerar este conteúdo.");
        return;
      }
      generated =
        kind === "flashcards"
          ? noteTopics.map((topic) => ({
              question: `Explique: ${topic.title}`,
              answer: topic.explanation,
            }))
          : noteTopics.map((topic, index) => {
              const others = noteTopics
                .filter((_, otherIndex) => otherIndex !== index)
                .map((other) => other.explanation)
                .slice(0, 3);
              const options = [topic.explanation, ...others];
              return {
                question: `Sobre “${topic.title}”, qual afirmação está correta?`,
                options,
                answer: topic.explanation,
                explanation: topic.explanation,
              };
            });
    }
    const { error: updateError } = await supabase
      .from("material_outputs")
      .update(
        kind === "flashcards" ? { flashcards: generated as Json } : { quiz: generated as Json },
      )
      .eq("material_id", materialId)
      .eq("user_id", user.id);
    setCreatingStudy(null);
    if (updateError) {
      toast.error("Não foi possível salvar o conteúdo gerado.");
      return;
    }
    setOutput(
      kind === "flashcards"
        ? { ...output, flashcards: generated as Json }
        : { ...output, quiz: generated as Json },
    );
    toast.success(kind === "flashcards" ? "Flashcards criados." : "Quiz criado.");
    window.setTimeout(
      () =>
        document
          .getElementById(kind === "flashcards" ? "flashcards" : "quiz")
          ?.scrollIntoView({ behavior: "smooth" }),
      150,
    );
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
  useEffect(() => {
    setCardOrder((current) =>
      current.length === flashcards.length ? current : flashcards.map((_, index) => index),
    );
  }, [flashcards]);
  const orderedFlashcards = cardOrder
    .map((index) => flashcards[index])
    .filter((card): card is Flashcard => Boolean(card));
  const currentFlashcard = orderedFlashcards[flashcardIndex] ?? flashcards[flashcardIndex];

  if (loading)
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#F3F4F8] px-6">
        <LoadingTips text="Carregando sua nota…" />
        <div className="mt-4 w-full max-w-md space-y-3" aria-hidden="true">
          <div className="skeleton-shimmer h-4 w-3/5 rounded-full" />
          <div className="skeleton-shimmer h-4 w-full rounded-full" />
          <div className="skeleton-shimmer h-4 w-4/5 rounded-full" />
        </div>
      </div>
    );
  if (!material) return null;
  // MP4 antigo salvo como documento vira vídeo (com player) pela extensão.
  const effectiveType = effectiveSourceType(
    material.source_type,
    `${material.title} ${material.storage_path}`,
  );

  const studyActions = [
    {
      label: creatingStudy === "quiz" ? "Criando quiz…" : quiz.length ? "Fazer quiz" : "Criar quiz",
      icon: HelpCircle,
      pastel: "pastel-pink",
      action: () =>
        quiz.length
          ? document.getElementById("quiz")?.scrollIntoView({ behavior: "smooth" })
          : void createStudy("quiz"),
    },
    {
      label:
        creatingStudy === "flashcards"
          ? "Criando flashcards…"
          : flashcards.length
            ? "Revisar flashcards"
            : "Criar flashcards",
      icon: Layers,
      pastel: "pastel-yellow",
      action: () =>
        flashcards.length
          ? document.getElementById("flashcards")?.scrollIntoView({ behavior: "smooth" })
          : void createStudy("flashcards"),
    },
    {
      label: "Criar Video Overview",
      icon: Clapperboard,
      pastel: "pastel-peach",
      action: () => setVideoOpen(true),
    },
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
      action: () => setGamesOpen((open) => !open),
    },
  ];

  const videoScenes: VideoScene[] = output
    ? [
        { title: material.title, text: output.summary.slice(0, 600) },
        ...topics.map((topic) => ({ title: topic.title, text: topic.explanation })),
      ].filter((scene) => scene.text.trim())
    : [];

  const currentFolder = listFolders(user.id).find((folder) => folder.id === folderId);

  return (
    <AppShell
      active="inicio"
      topAction={
        <div className="relative">
          <button
            type="button"
            onClick={() => setShareOpen((open) => !open)}
            aria-expanded={shareOpen}
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 text-sm font-semibold text-white transition hover:opacity-90 sm:px-5"
          >
            <Share2 size={16} className="shrink-0" /> Compartilhar
            <span className="hidden sm:inline">ou exportar</span>
            <ChevronDown size={15} className="shrink-0" />
          </button>
          {shareOpen && (
            <>
              <button
                type="button"
                aria-label="Fechar menu de exportação"
                className="fixed inset-0 z-20 cursor-default"
                onClick={() => setShareOpen(false)}
              />
              <div className="absolute right-0 z-30 mt-2 max-h-[70dvh] w-[min(320px,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-3xl border border-[#E5E7EB] bg-white p-2 shadow-[0_16px_40px_rgb(17_24_39/0.16)]">
                {[
                  {
                    label: "🔗 Copiar link da nota",
                    action: async () => {
                      try {
                        await navigator.clipboard.writeText(window.location.href);
                        toast.success("Link copiado. Ele abre a nota para quem estiver logado.");
                      } catch {
                        toast.error("Seu navegador não permite copiar automaticamente.");
                      }
                    },
                  },
                  {
                    label: "📤 Compartilhar resumo",
                    action: () => void shareMaterial(),
                  },
                  {
                    label: "📋 Copiar notas (texto)",
                    action: async () => {
                      if (!output) return toast.info("Organize a nota primeiro.");
                      const ok = await copyText(
                        notePlainText(material.title, output.summary, topics, output.transcript),
                      );
                      if (ok) toast.success("Notas copiadas em texto.");
                      else toast.error("Seu navegador não permite copiar automaticamente.");
                    },
                  },
                  {
                    label: "📋 Copiar notas (Markdown)",
                    action: async () => {
                      if (!output) return toast.info("Organize a nota primeiro.");
                      const ok = await copyText(
                        noteMarkdown(material.title, output.summary, topics, output.transcript),
                      );
                      if (ok) toast.success("Notas copiadas em Markdown.");
                      else toast.error("Seu navegador não permite copiar automaticamente.");
                    },
                  },
                  {
                    label: "📋 Copiar notas (HTML)",
                    action: async () => {
                      if (!output) return toast.info("Organize a nota primeiro.");
                      const ok = await copyText(
                        noteHtmlDocument(
                          material.title,
                          output.summary,
                          topics,
                          output.transcript,
                          richSummaryHtml,
                        ),
                      );
                      if (ok) toast.success("Notas copiadas em HTML.");
                      else toast.error("Seu navegador não permite copiar automaticamente.");
                    },
                  },
                  {
                    label: "📄 Exportar resumo (.md)",
                    action: () => {
                      if (!output) return toast.info("Organize a nota primeiro.");
                      downloadTextFile(
                        `${safeFilename(material.title)}.md`,
                        noteMarkdown(material.title, output.summary, topics, output.transcript),
                        "text/markdown",
                      );
                      toast.success("Resumo em Markdown baixado.");
                    },
                  },
                  {
                    label: "📝 Exportar resumo (.txt)",
                    action: () => {
                      if (!output) return toast.info("Organize a nota primeiro.");
                      downloadTextFile(
                        `${safeFilename(material.title)}.txt`,
                        notePlainText(material.title, output.summary, topics, output.transcript),
                      );
                      toast.success("Resumo em texto baixado.");
                    },
                  },
                  {
                    label: "🌐 Exportar resumo (.html)",
                    action: () => {
                      if (!output) return toast.info("Organize a nota primeiro.");
                      downloadTextFile(
                        `${safeFilename(material.title)}.html`,
                        noteHtmlDocument(
                          material.title,
                          output.summary,
                          topics,
                          output.transcript,
                          richSummaryHtml,
                        ),
                        "text/html",
                      );
                      toast.success("Resumo em HTML baixado.");
                    },
                  },
                  {
                    label: "🖨️ Exportar PDF (imprimir)",
                    action: () => {
                      if (!output) return toast.info("Organize a nota primeiro.");
                      const opened = printHtml(
                        material.title,
                        richSummaryHtml
                          ? noteHtmlDocument(
                              material.title,
                              output.summary,
                              topics,
                              output.transcript,
                              richSummaryHtml,
                            )
                              .replace(/^[\s\S]*?<body>/, "")
                              .replace(/<\/body>[\s\S]*$/, "")
                          : notePrintHtml(
                              material.title,
                              output.summary,
                              topics,
                              output.transcript,
                            ),
                      );
                      if (!opened) toast.error("Permita pop-ups para gerar o PDF.");
                      else toast.success("Janela de impressão aberta — salve como PDF.");
                    },
                  },
                  ...(quiz.length
                    ? [
                        {
                          label: "❓ Exportar quiz (CSV)",
                          action: () => {
                            downloadTextFile(
                              `${safeFilename(material.title)}-quiz.csv`,
                              quizCsv(quiz),
                              "text/csv",
                            );
                            toast.success("Quiz em CSV baixado.");
                          },
                        },
                        {
                          label: "❓ Exportar quiz (PDF)",
                          action: () => {
                            const opened = printHtml(
                              material.title,
                              quizPrintHtml(material.title, quiz),
                            );
                            if (!opened) toast.error("Permita pop-ups para gerar o PDF.");
                            else toast.success("Janela de impressão aberta — salve como PDF.");
                          },
                        },
                      ]
                    : []),
                  ...(flashcards.length
                    ? [
                        {
                          label: "🃏 Exportar flashcards (CSV)",
                          action: () => {
                            downloadTextFile(
                              `${safeFilename(material.title)}-flashcards.csv`,
                              flashcardsCsv(flashcards),
                              "text/csv",
                            );
                            toast.success("Flashcards em CSV baixados.");
                          },
                        },
                        {
                          label: "🃏 Exportar flashcards (PDF)",
                          action: () => {
                            const opened = printHtml(
                              material.title,
                              flashcardsPrintHtml(material.title, flashcards),
                            );
                            if (!opened) toast.error("Permita pop-ups para gerar o PDF.");
                            else toast.success("Janela de impressão aberta — salve como PDF.");
                          },
                        },
                      ]
                    : []),
                  ...(output?.transcript
                    ? [
                        {
                          label: "📋 Copiar transcrição",
                          action: async () => {
                            const ok = await copyText(output.transcript);
                            if (ok) toast.success("Transcrição copiada.");
                            else toast.error("Seu navegador não permite copiar automaticamente.");
                          },
                        },
                        {
                          label: "🎙️ Baixar transcrição (.txt)",
                          action: () => downloadTranscriptFile(),
                        },
                      ]
                    : []),
                  ...(effectiveType === "audio" || effectiveType === "video"
                    ? [
                        {
                          label: "⬇️ Baixar áudio original",
                          action: () => void downloadAudioFile(),
                        },
                      ]
                    : []),
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setShareOpen(false);
                      void item.action();
                    }}
                    className="flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-[#374151] transition hover:bg-[#F3F4F8]"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      }
    >
      <nav
        aria-label="Trilha"
        className="flex flex-wrap items-center gap-1.5 text-sm text-[#6B7280]"
      >
        <button
          type="button"
          onClick={() => navigate({ to: "/dashboard" })}
          className="inline-flex min-h-10 items-center font-medium hover:text-[#7C3AED] hover:underline"
        >
          Notas
        </button>
        <ChevronRight size={15} className="shrink-0 text-[#9CA3AF]" />
        <span className="font-medium text-[#111827]">Detalhes da nota</span>
      </nav>

      <div className="mt-4 rounded-[20px] bg-[#ECEEF2] p-4 sm:p-6">
        <header>
          <div className="flex items-start gap-3">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setEmojiOpen((open) => !open)}
                aria-label="Trocar emoji da nota"
                aria-expanded={emojiOpen}
                className="flex h-12 w-12 items-center justify-center rounded-3xl bg-white text-3xl leading-none shadow-sm transition hover:ring-2 hover:ring-[#DDD6FE] sm:h-14 sm:w-14 sm:text-4xl"
              >
                {emoji ?? noteEmoji(material.title, effectiveType)}
              </button>
              {emojiOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Fechar seletor de emoji"
                    className="fixed inset-0 z-20 cursor-default"
                    onClick={() => setEmojiOpen(false)}
                  />
                  <div className="absolute left-0 z-30 mt-2 w-[min(320px,calc(100vw-2rem))] rounded-3xl border border-[#E5E7EB] bg-white p-3 shadow-[0_16px_40px_rgb(17_24_39/0.16)]">
                    <p className="px-1 text-xs font-bold uppercase tracking-wide text-[#9CA3AF]">
                      Emoji da nota
                    </p>
                    <div className="mt-2 grid grid-cols-6 gap-1 sm:grid-cols-8">
                      {[
                        "🍍",
                        "📚",
                        "🧠",
                        "🔬",
                        "🧮",
                        "🌍",
                        "🎨",
                        "💻",
                        "📖",
                        "✏️",
                        "🧪",
                        "📐",
                        "🎵",
                        "🏛️",
                        "💡",
                        "🌱",
                        "⚖️",
                        "🩺",
                        "📈",
                        "🗣️",
                        "🧬",
                        "⚙️",
                        "🎓",
                        "⭐",
                      ].map((option) => (
                        <button
                          key={option}
                          type="button"
                          aria-label={`Usar emoji ${option}`}
                          onClick={() => {
                            setEmoji(option);
                            setEmojiOverride(user.id, materialId, option);
                            setEmojiOpen(false);
                          }}
                          className="flex h-11 items-center justify-center rounded-xl text-xl transition hover:bg-[#EDE9FE]"
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEmoji(null);
                        setEmojiOverride(user.id, materialId, null);
                        setEmojiOpen(false);
                      }}
                      className="mt-2 min-h-11 w-full rounded-full py-2 text-sm font-medium text-[#7C3AED] transition hover:bg-[#F5F3FF]"
                    >
                      Voltar ao emoji automático
                    </button>
                  </div>
                </>
              )}
            </div>
            {editingTitle ? (
              <form
                className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveTitle();
                }}
              >
                <input
                  autoFocus
                  value={titleDraft}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  maxLength={120}
                  aria-label="Título da nota"
                  className="h-12 w-full min-w-0 basis-full rounded-2xl border border-[#A855F7] bg-white px-4 text-lg font-bold outline-none sm:w-auto sm:flex-1 sm:basis-auto"
                />
                <button
                  type="submit"
                  className="h-11 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 text-sm font-semibold text-white"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTitle(false)}
                  className="h-11 rounded-full bg-white px-4 text-sm font-medium text-[#374151]"
                >
                  Cancelar
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(material.title);
                  setEditingTitle(true);
                }}
                aria-label={`Editar título: ${material.title}`}
                className="min-w-0 flex-1 rounded-2xl text-left transition hover:bg-white/60"
              >
                <h1 className="break-words text-xl font-bold leading-tight tracking-tight sm:text-2xl">
                  {material.title}
                </h1>
                <span className="text-xs font-medium text-[#9CA3AF]">Toque para editar</span>
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-[#6B7280]">
            <div className="relative">
              <button
                type="button"
                onClick={() => setFolderOpen((open) => !open)}
                aria-expanded={folderOpen}
                className="inline-flex h-10 max-w-full items-center gap-1.5 rounded-full bg-white px-3 font-medium text-[#374151] shadow-sm transition hover:ring-2 hover:ring-[#DDD6FE]"
              >
                <span aria-hidden="true">📁</span>
                <span className="max-w-[10rem] truncate sm:max-w-[14rem]">
                  {currentFolder ? currentFolder.name : "Adicionar à pasta"}
                </span>
                <ChevronDown size={14} className="shrink-0 text-[#9CA3AF]" />
              </button>
              {folderOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Fechar menu de pastas"
                    className="fixed inset-0 z-20 cursor-default"
                    onClick={() => setFolderOpen(false)}
                  />
                  <div className="absolute left-0 z-30 mt-2">
                    <FolderMenu
                      userId={user.id}
                      counts={{}}
                      selectedId={folderId}
                      allowAll
                      onSelect={(nextFolderId) => {
                        assignFolder(user.id, materialId, nextFolderId);
                        setFolderId(nextFolderId);
                        setFolderOpen(false);
                        toast.success(
                          nextFolderId ? "Nota adicionada à pasta." : "Nota removida da pasta.",
                        );
                      }}
                    />
                  </div>
                </>
              )}
            </div>
            <span className="rounded-full bg-white px-3 py-1 font-medium text-[#374151]">
              {sourceLabel(effectiveType)}
            </span>
            <span>{formatDateBR(material.created_at)}</span>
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
          <div className="flex items-center justify-between gap-3">
            <h2 className="coco-title w-fit text-[15px] font-bold">
              Fontes ({1 + extraSources.length})
            </h2>
            <button
              type="button"
              onClick={() => setAddSourceOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#ECEEF2] px-3.5 text-sm font-medium text-[#374151] transition hover:bg-[#E5E7EB] sm:px-4"
            >
              <Plus size={15} /> Adicionar fonte
            </button>
          </div>
          <div className="mt-2 space-y-2">
            <button
              type="button"
              onClick={() =>
                setSourceSheet({
                  title: material.title,
                  sourceType: effectiveType,
                  transcript: output?.transcript ?? "",
                  audioUrl:
                    effectiveType === "audio" || effectiveType === "video" ? sourceUrl : null,
                  childId: null,
                  storagePath: material.storage_path,
                })
              }
              className="flex min-h-[4.5rem] w-full items-center gap-3 rounded-3xl border border-[#E5E7EB] bg-white px-4 py-4 text-left transition hover:border-[#DDD6FE] sm:gap-4 sm:px-5"
            >
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[22px]"
                aria-hidden="true"
              >
                {sourceEmoji(effectiveType)}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-[15px] font-semibold">
                  {material.title}
                </strong>
                <span className="mt-0.5 block text-[13px] text-[#6B7280]">
                  {sourceLabel(effectiveType)}
                  {output?.transcript ? " · Toque para ver a transcrição" : " · Fonte principal"}
                </span>
              </span>
              <ChevronRight className="shrink-0 text-[#9CA3AF]" size={20} />
            </button>
            {extraSources.map((source) => {
              const child = childOutputs[source.childId];
              return (
                <button
                  key={source.childId}
                  type="button"
                  onClick={async () => {
                    let audioUrl: string | null = null;
                    if (source.sourceType === "audio") {
                      const { data } = await supabase.storage
                        .from("study-materials")
                        .createSignedUrl(source.storagePath, 60 * 60);
                      audioUrl = data?.signedUrl ?? null;
                    }
                    setSourceSheet({
                      title: source.title,
                      sourceType: source.sourceType,
                      transcript: child?.transcript ?? "",
                      audioUrl,
                      childId: source.childId,
                      storagePath: source.storagePath,
                    });
                  }}
                  className="flex min-h-[4.5rem] w-full items-center gap-3 rounded-3xl border border-[#E5E7EB] bg-white px-4 py-4 text-left transition hover:border-[#DDD6FE] sm:gap-4 sm:px-5"
                >
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[22px]"
                    aria-hidden="true"
                  >
                    {sourceEmoji(
                      effectiveSourceType(
                        source.sourceType,
                        `${source.title} ${source.storagePath}`,
                      ),
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-[15px] font-semibold">
                      {source.title}
                    </strong>
                    <span className="mt-0.5 block text-[13px] text-[#6B7280]">
                      {sourceLabel(
                        effectiveSourceType(
                          source.sourceType,
                          `${source.title} ${source.storagePath}`,
                        ),
                      )}{" "}
                      ·{" "}
                      {source.merged
                        ? "Incorporada à nota"
                        : child?.status === "failed"
                          ? "Falhou ao processar"
                          : child?.summary
                            ? "Pronta para incorporar"
                            : "Processando…"}
                    </span>
                  </span>
                  <ChevronRight className="shrink-0 text-[#9CA3AF]" size={20} />
                </button>
              );
            })}
          </div>
        </section>

        {sourceUrl && effectiveType === "audio" && (
          <div className="mt-4">
            <AudioPlayer
              src={sourceUrl}
              seekSignal={seekSignal}
              onDownloadAudio={() => void downloadAudioFile()}
              {...(output?.transcript
                ? { onDownloadTranscript: () => downloadTranscriptFile() }
                : {})}
            />
          </div>
        )}
        {sourceUrl && effectiveType === "video" && (
          <section className="mt-4 rounded-3xl border border-[#E5E7EB] bg-white p-4">
            <video className="max-h-[60dvh] w-full rounded-2xl bg-black" controls src={sourceUrl} />
          </section>
        )}
        {sourceUrl && effectiveType !== "audio" && effectiveType !== "video" && (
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
                      : effectiveType === "audio" || effectiveType === "video"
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                    <span className="min-w-0 flex-1 text-[15px] font-semibold text-[#7C3AED]">
                      {label}
                    </span>
                    <ChevronRight className="shrink-0 text-[#9CA3AF]" size={19} />
                  </button>
                ))}
              </div>
              {gamesOpen && (
                <div className="mt-3 grid gap-2 rounded-3xl border border-[#E5E7EB] bg-white p-3 sm:grid-cols-2">
                  {(
                    [
                      ["combinar", "🧩", "Jogo de combinar", "Ache pergunta e resposta"],
                      ["gravidade", "🪐", "Jogo da gravidade", "Responda antes de cair"],
                      ["blocos", "🧱", "Jogo de blocos", "Quebre a parede acertando"],
                      ["cobrinha", "🐍", "Jogo da cobrinha", "Coma a resposta certa"],
                    ] as const
                  ).map(([jogo, emoji, label, detail]) => (
                    <button
                      key={jogo}
                      type="button"
                      onClick={() =>
                        navigate({
                          to: "/games/$materialId",
                          params: { materialId },
                          search: { jogo },
                        })
                      }
                      className="flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition hover:bg-[#F5F3FF]"
                    >
                      <span className="text-2xl" aria-hidden="true">
                        {emoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block text-sm font-semibold">{label}</strong>
                        <span className="block text-xs text-[#6B7280]">{detail}</span>
                      </span>
                      <ChevronRight size={17} className="shrink-0 text-[#9CA3AF]" />
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => navigate({ to: "/slides/$materialId", params: { materialId } })}
                className="mt-3 flex min-h-[72px] w-full items-center gap-3.5 rounded-3xl border border-[#E5E7EB] bg-white px-4 text-left transition hover:border-[#DDD6FE] active:scale-[0.99]"
              >
                <span className="pastel-circle pastel-lavender h-11 w-11">
                  <Presentation size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[15px] font-semibold text-[#7C3AED]">
                    Gerar slides a partir da nota
                    <span className="rounded-full bg-[#A855F7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      Novo
                    </span>
                  </span>
                  <span className="block text-[13px] text-[#6B7280]">
                    Apresentação pronta para revisar e exportar
                  </span>
                </span>
                <span className="hidden shrink-0 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 py-2 text-sm font-semibold text-white sm:inline-flex">
                  Gerar apresentação
                </span>
                <ChevronRight className="shrink-0 text-[#9CA3AF] sm:hidden" size={19} />
              </button>
            </section>

            <nav
              className="sticky top-[4.5rem] z-10 mt-6 flex max-w-full gap-1 overflow-x-auto rounded-full border border-[#E5E7EB] bg-white p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                  className={`min-h-10 min-w-max flex-1 whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold transition sm:px-4 ${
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
              className="mt-4 scroll-mt-36 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="coco-title w-fit text-lg font-bold">Resumo</h2>
                <button
                  type="button"
                  onClick={() => navigate({ to: "/editor/$materialId", params: { materialId } })}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#ECEEF2] px-3.5 text-sm font-medium text-[#374151] transition hover:bg-[#E5E7EB] sm:px-4"
                >
                  <PenLine size={15} /> Editar
                </button>
              </div>
              {richSummaryHtml ? (
                <div
                  className={`mt-4 ${richTextClassName}`}
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(richSummaryHtml) }}
                />
              ) : (
                <p className="mt-4 whitespace-pre-line text-[15px] leading-7 text-[#374151]">
                  {output.summary}
                </p>
              )}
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
                className="mt-4 scroll-mt-36 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7"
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
                <div className="mt-5 max-h-[55dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#F3F4F8] p-4 sm:p-5">
                  <TranscriptBlocks
                    transcript={output.transcript}
                    {...(effectiveType === "audio"
                      ? {
                          onSeek: (seconds: number) => {
                            setSeekSignal({ seconds, nonce: Date.now() });
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          },
                        }
                      : {})}
                  />
                </div>
              </section>
            )}

            {flashcards.length > 0 && (
              <section
                id="flashcards"
                className="mt-4 scroll-mt-36 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-[#7C3AED]">Flashcards</h2>
                  <span className="text-[13px] tabular-nums text-[#6B7280]">
                    {Math.min(flashcardIndex + 1, orderedFlashcards.length)} /{" "}
                    {orderedFlashcards.length}
                    {Object.keys(cardResults).length > 0 &&
                      ` · ${acertosLabel(Object.values(cardResults).filter(Boolean).length)}`}
                  </span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#ECEEF2]">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED)] transition-all"
                    style={{
                      width: `${((flashcardIndex + 1) / Math.max(1, orderedFlashcards.length)) * 100}%`,
                    }}
                  />
                </div>
                <div className="mx-auto mt-5 max-w-[640px]" style={{ perspective: "1200px" }}>
                  <button
                    type="button"
                    onClick={() => setShowAnswer((value) => !value)}
                    aria-label={
                      showAnswer ? "Mostrar pergunta" : "Toque para virar e ver a resposta"
                    }
                    className="relative block min-h-[300px] w-full text-left transition-transform duration-500 [transform-style:preserve-3d] sm:min-h-[360px]"
                    style={{ transform: showAnswer ? "rotateY(180deg)" : "rotateY(0deg)" }}
                  >
                    <span className="absolute inset-0 flex flex-col rounded-[24px] border border-[#E5E7EB] bg-white p-5 shadow-[0_10px_30px_rgb(17_24_39/0.08)] [backface-visibility:hidden] sm:p-8">
                      <span className="text-xs font-bold uppercase tracking-wide text-[#7C3AED]">
                        Pergunta
                      </span>
                      <span className="mt-4 min-h-0 flex-1 overflow-y-auto break-words text-lg font-semibold leading-relaxed sm:text-xl">
                        {currentFlashcard?.question}
                      </span>
                      <span className="text-center text-sm font-medium text-[#9CA3AF]">
                        Toque para virar
                      </span>
                    </span>
                    <span
                      className="absolute inset-0 flex flex-col rounded-[24px] border border-[#DDD6FE] bg-[#F5F3FF] p-5 shadow-[0_10px_30px_rgb(17_24_39/0.08)] [backface-visibility:hidden] sm:p-8"
                      style={{ transform: "rotateY(180deg)" }}
                    >
                      <span className="text-xs font-bold uppercase tracking-wide text-[#7C3AED]">
                        Resposta
                      </span>
                      <span className="mt-4 min-h-0 flex-1 overflow-y-auto break-words text-base leading-relaxed sm:text-lg">
                        {currentFlashcard?.answer}
                      </span>
                      <span className="text-center text-sm font-medium text-[#9CA3AF]">
                        Toque para voltar
                      </span>
                    </span>
                  </button>
                </div>
                {showAnswer && (
                  <div className="mx-auto mt-4 grid max-w-[640px] grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCardResults((current) => ({
                          ...current,
                          [cardOrder[flashcardIndex] ?? flashcardIndex]: false,
                        }));
                        setShowAnswer(false);
                        setFlashcardIndex((value) =>
                          Math.min(orderedFlashcards.length - 1, value + 1),
                        );
                      }}
                      className="h-12 rounded-full bg-[#FEF2F2] font-semibold text-[#DC2626] ring-1 ring-[#FECACA] transition hover:bg-[#FEE2E2]"
                    >
                      ✕ Errei
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCardResults((current) => ({
                          ...current,
                          [cardOrder[flashcardIndex] ?? flashcardIndex]: true,
                        }));
                        setShowAnswer(false);
                        const next = Math.min(orderedFlashcards.length - 1, flashcardIndex + 1);
                        setFlashcardIndex(next);
                        void saveProgress(
                          Math.max(
                            progress,
                            Math.round(((next + 1) / orderedFlashcards.length) * 70),
                          ),
                        );
                      }}
                      className="h-12 rounded-full bg-[#D1FAE5] font-semibold text-[#065F46] ring-1 ring-[#6EE7B7] transition hover:bg-[#A7F3D0]"
                    >
                      ✓ Acertei
                    </button>
                  </div>
                )}
                <div className="mx-auto mt-4 flex max-w-[640px] items-center justify-between gap-3">
                  <Button
                    variant="outline"
                    disabled={flashcardIndex === 0}
                    onClick={() => {
                      setFlashcardIndex((value) => value - 1);
                      setShowAnswer(false);
                    }}
                  >
                    <ChevronLeft size={17} /> Anterior
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setCardOrder((current) => {
                        const deck = [...current];
                        for (let i = deck.length - 1; i > 0; i--) {
                          const j = Math.floor(Math.random() * (i + 1));
                          [deck[i], deck[j]] = [deck[j], deck[i]];
                        }
                        return deck;
                      });
                      setFlashcardIndex(0);
                      setShowAnswer(false);
                      toast.success("Flashcards embaralhados.");
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#F3F4F8] px-4 text-sm font-medium text-[#374151] transition hover:bg-[#ECEEF2]"
                  >
                    <Shuffle size={15} /> Embaralhar
                  </button>
                  <Button
                    disabled={flashcardIndex >= orderedFlashcards.length - 1}
                    onClick={() => {
                      setFlashcardIndex((value) => value + 1);
                      setShowAnswer(false);
                    }}
                  >
                    Próximo <ChevronRight size={17} />
                  </Button>
                </div>
              </section>
            )}

            {quiz.length > 0 && (
              <section
                id="quiz"
                className="mt-4 scroll-mt-36 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-7"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-[#7C3AED]">Quiz</h2>
                  <span className="text-[13px] tabular-nums text-[#6B7280]">
                    {quizDone
                      ? `Placar: ${quizScore}/${quiz.length}`
                      : `Questão ${Math.min(quizIndex + 1, quiz.length)} de ${quiz.length} · ${acertosLabel(quizScore)}`}
                  </span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#ECEEF2]">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] transition-all"
                    style={{
                      width: `${((quizDone ? quiz.length : quizIndex) / quiz.length) * 100}%`,
                    }}
                  />
                </div>
                {quizDone ? (
                  <div className="py-10 text-center">
                    <p className="text-6xl" aria-hidden="true">
                      🍍
                    </p>
                    <h3 className="mt-4 text-2xl font-bold">
                      Você acertou {quizScore} de {quiz.length}
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6B7280]">
                      {quizScore === quiz.length
                        ? "Perfeito! Você dominou esta nota."
                        : quizScore >= quiz.length / 2
                          ? "Bom trabalho! Revise os flashcards dos pontos que errou."
                          : "Vale reler o resumo e tentar de novo — a repetição fixa o conteúdo."}
                    </p>
                    <Button
                      className="mt-6"
                      onClick={() => {
                        setQuizIndex(0);
                        setQuizPicked(null);
                        setQuizScore(0);
                        setQuizDone(false);
                      }}
                    >
                      Refazer quiz
                    </Button>
                  </div>
                ) : (
                  (() => {
                    const item = quiz[quizIndex];
                    if (!item) return null;
                    return (
                      <div className="mx-auto mt-6 max-w-2xl">
                        <p className="text-lg font-semibold leading-relaxed">{item.question}</p>
                        <div className="mt-4 grid gap-2">
                          {item.options.map((option, optionIndex) => {
                            const picked = quizPicked === option;
                            const isAnswer = option === item.answer;
                            return (
                              <button
                                key={option}
                                type="button"
                                disabled={quizPicked !== null}
                                onClick={() => {
                                  setQuizPicked(option);
                                  if (isAnswer) setQuizScore((value) => value + 1);
                                }}
                                aria-pressed={picked}
                                className={`flex min-h-12 items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium transition ${
                                  quizPicked === null
                                    ? "border-[#E5E7EB] bg-[#F9FAFB] hover:border-[#A855F7] hover:bg-[#EDE9FE]"
                                    : isAnswer
                                      ? "border-[#6EE7B7] bg-[#D1FAE5]"
                                      : picked
                                        ? "border-[#FCA5A5] bg-[#FEF2F2]"
                                        : "border-[#E5E7EB] bg-white opacity-60"
                                }`}
                              >
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-[#7C3AED] ring-1 ring-[#E5E7EB]">
                                  {"ABCD"[optionIndex] ?? optionIndex + 1}
                                </span>
                                <span className="min-w-0 flex-1 break-words">{option}</span>
                                {quizPicked !== null && isAnswer && (
                                  <span aria-hidden="true">✓</span>
                                )}
                                {picked && !isAnswer && <span aria-hidden="true">✕</span>}
                              </button>
                            );
                          })}
                        </div>
                        {quizPicked !== null && (
                          <div
                            className={`mt-4 rounded-2xl p-4 text-sm leading-6 ${
                              quizPicked === item.answer
                                ? "bg-[#D1FAE5] text-[#065F46]"
                                : "bg-[#FEF2F2] text-[#991B1B]"
                            }`}
                            role="status"
                          >
                            <strong>
                              {quizPicked === item.answer
                                ? "Correto! 🎉"
                                : `Não foi dessa vez. Resposta: ${item.answer}`}
                            </strong>
                            {item.explanation && <p className="mt-1">{item.explanation}</p>}
                          </div>
                        )}
                        <div className="mt-5 flex justify-end">
                          <Button
                            disabled={quizPicked === null}
                            onClick={() => {
                              if (quizIndex >= quiz.length - 1) {
                                setQuizDone(true);
                                void saveProgress(
                                  Math.max(progress, Math.round((quizScore / quiz.length) * 100)),
                                );
                              } else {
                                setQuizIndex((value) => value + 1);
                                setQuizPicked(null);
                              }
                            }}
                          >
                            {quizIndex >= quiz.length - 1 ? "Ver resultado" : "Continuar"}
                            <ChevronRight size={17} />
                          </Button>
                        </div>
                      </div>
                    );
                  })()
                )}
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
            className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5"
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
                    search: { rascunho: "Reescreva minhas notas para ", modo: "reescrever" },
                  })
                }
                className="inline-flex h-11 max-w-full items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:px-4"
              >
                <PenLine size={16} className="text-[#7C3AED]" /> Reescrever notas
              </button>
              <button
                type="button"
                onClick={() => void generateMindMap()}
                className="inline-flex h-11 max-w-full items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:px-4"
              >
                <Network size={16} className="text-[#7C3AED]" /> Ver mapa mental
              </button>
              <button
                type="button"
                onClick={() => setTranslateOpen(true)}
                className="inline-flex h-11 max-w-full items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:px-4"
              >
                <Languages size={16} className="text-[#7C3AED]" /> Traduzir
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => navigate({ to: "/editor/$materialId", params: { materialId } })}
            className="inline-flex h-11 max-w-full items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:px-4"
          >
            <PenLine size={16} className="text-[#7C3AED]" /> Editar nota
          </button>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex h-11 max-w-full items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:px-4"
          >
            <Flag size={16} className="text-[#7C3AED]" /> Denunciar nota
          </button>
          <button
            type="button"
            onClick={() => void deleteMaterial()}
            className="inline-flex h-11 max-w-full items-center gap-2 rounded-full border border-[#FECACA] bg-white px-3.5 text-sm font-medium text-[#DC2626] transition hover:bg-[#FEF2F2] sm:px-4"
          >
            <Trash2 size={16} /> Excluir nota
          </button>
        </section>
      </div>

      <p className="mt-8 text-center text-xs text-[#9CA3AF]">
        Pineapple Note · Desenvolvido pela Decode Analytics
      </p>

      {reportOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-[#111827]/40 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-title"
          onClick={() => setReportOpen(false)}
        >
          <form
            onSubmit={(event) => void sendReport(event)}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[94dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[24px] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[24px] sm:p-8"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 id="report-title" className="text-xl font-semibold tracking-tight">
                Denunciar nota
              </h2>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Fechar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
              >
                <X size={19} />
              </button>
            </div>
            <p className="mt-1 text-sm text-[#6B7280]">
              Conte o problema com “{material.title}”. Denúncias de direitos autorais (DMCA) também
              entram por aqui.
            </p>
            <label className="mt-5 block text-sm font-semibold" htmlFor="report-reason">
              Motivo
            </label>
            <select
              id="report-reason"
              value={reportReason}
              onChange={(event) => setReportReason(event.target.value)}
              className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 text-[15px] outline-none focus:border-[#A855F7]"
            >
              {REPORT_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
            <label className="mt-4 block text-sm font-semibold" htmlFor="report-details">
              Detalhes (opcional)
            </label>
            <textarea
              id="report-details"
              value={reportDetails}
              onChange={(event) => setReportDetails(event.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="Explique o que está errado, com links se tiver…"
              className="mt-2 w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 text-[15px] outline-none focus:border-[#A855F7]"
            />
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#E5E7EB] bg-white px-5 text-sm font-semibold transition hover:bg-[#F9FAFB]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={sendingReport}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {sendingReport && <Loader2 className="animate-spin" size={17} />}
                {sendingReport ? "Enviando…" : "Enviar denúncia"}
              </button>
            </div>
          </form>
        </div>
      )}

      {translateOpen && output && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#111827]/40 sm:items-center sm:p-4">
          <div className="max-h-[94dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[24px] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[24px] sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold tracking-tight">Traduzir nota</h2>
              <button
                type="button"
                onClick={() => setTranslateOpen(false)}
                aria-label="Fechar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
              >
                <X size={19} />
              </button>
            </div>
            <p className="mt-1 text-sm text-[#6B7280]">
              Traduz resumo, tópicos e transcrição sem alterar o original.
            </p>
            <label className="mt-5 block text-sm font-semibold" htmlFor="translation-language">
              Idioma
            </label>
            <select
              id="translation-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 text-[15px] outline-none focus:border-[#A855F7]"
            >
              {TRANSLATE_LANGUAGES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <Button className="mt-4 min-h-12 w-full" onClick={() => void translateNote()}>
              Traduzir com IA
            </Button>
            {translated && (
              <div className="mt-5 max-h-[46dvh] overflow-y-auto rounded-3xl bg-[#F3F4F8] p-5 text-sm leading-6">
                <strong className="text-[#7C3AED]">Resumo traduzido</strong>
                <p className="mt-2 whitespace-pre-line">{translated.summary}</p>
                {translated.topics.length > 0 && (
                  <>
                    <strong className="mt-5 block text-[#7C3AED]">Tópicos</strong>
                    {translated.topics.map((topic) => (
                      <div key={topic.title} className="mt-3">
                        <p className="font-semibold">{topic.title}</p>
                        <p className="text-[#6B7280]">{topic.explanation}</p>
                      </div>
                    ))}
                  </>
                )}
                {translatedTranscript && (
                  <>
                    <strong className="mt-5 block text-[#7C3AED]">Transcrição traduzida</strong>
                    <p className="mt-2 whitespace-pre-line">{translatedTranscript}</p>
                  </>
                )}
              </div>
            )}
            {translated && (
              <div className="mt-4 flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(
                        noteMarkdown(
                          material.title,
                          translated.summary,
                          translated.topics,
                          translatedTranscript,
                        ),
                      )
                      .then(() => toast.success("Tradução copiada."))
                      .catch(() => toast.error("Não foi possível copiar."));
                  }}
                >
                  <Copy size={15} /> Copiar
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() =>
                    downloadTextFile(
                      `${safeFilename(material.title)}-traducao.md`,
                      noteMarkdown(
                        material.title,
                        translated.summary,
                        translated.topics,
                        translatedTranscript,
                      ),
                      "text/markdown",
                    )
                  }
                >
                  <Download size={15} /> Baixar .md
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {showMindMap && output && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#111827]/40 sm:items-center sm:p-4">
          <div className="max-h-[96dvh] w-full max-w-4xl overflow-y-auto overscroll-contain rounded-t-[24px] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[24px] sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold tracking-tight">Mapa mental</h2>
              <button
                type="button"
                onClick={() => setShowMindMap(false)}
                aria-label="Fechar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
              >
                <X size={19} />
              </button>
            </div>
            {mindMapLoading ? (
              <MascotLoading text="Gerando seu mapa mental…" />
            ) : (
              <div className="mt-4">
                <MindMap
                  data={{
                    center: mindMap?.center || material.title,
                    branches:
                      mindMap?.branches ??
                      topics.map((topic) => ({
                        title: topic.title,
                        children: topic.explanation
                          .split(/(?<=[.!?])\s+/)
                          .map((sentence) => sentence.trim())
                          .filter(Boolean)
                          .slice(0, 3)
                          .map((sentence) =>
                            sentence.length > 60 ? `${sentence.slice(0, 57)}…` : sentence,
                          ),
                      })),
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {videoOpen && output && (
        <VideoOverview
          title={material.title}
          scenes={videoScenes}
          onClose={() => setVideoOpen(false)}
        />
      )}

      {sourceSheet && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#111827]/40 sm:items-center sm:p-4">
          <div className="flex max-h-[94dvh] w-full max-w-[720px] flex-col overflow-hidden rounded-t-[24px] bg-white shadow-2xl sm:rounded-[24px]">
            <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-[#E5E7EB] sm:hidden" />
            <div className="flex items-start justify-between gap-3 px-4 pb-2 pt-5 sm:px-6">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold tracking-tight">
                  {sourceEmoji(sourceSheet.sourceType)} {sourceSheet.title}
                </h2>
                <p className="text-[13px] text-[#6B7280]">
                  {sourceLabel(sourceSheet.sourceType)}
                  {sourceSheet.childId ? " · Fonte adicional" : " · Fonte principal"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSourceSheet(null)}
                aria-label="Fechar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
              >
                <X size={19} />
              </button>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
              {sourceSheet.audioUrl && sourceSheet.sourceType === "video" && (
                <div className="mt-2">
                  <video
                    className="max-h-[50dvh] w-full rounded-2xl bg-black"
                    controls
                    src={sourceSheet.audioUrl}
                  />
                </div>
              )}
              {sourceSheet.audioUrl && sourceSheet.sourceType !== "video" && (
                <div className="mt-2">
                  <AudioPlayer
                    src={sourceSheet.audioUrl}
                    seekSignal={sheetSeek}
                    onDownloadAudio={() => void downloadAudioFile(sourceSheet.storagePath)}
                    {...(sourceSheet.transcript
                      ? {
                          onDownloadTranscript: () =>
                            downloadTextFile(
                              `${safeFilename(sourceSheet.title)}-transcricao.txt`,
                              sourceSheet.transcript,
                            ),
                        }
                      : {})}
                  />
                </div>
              )}
              {sourceSheet.transcript ? (
                <div className="mt-4 rounded-3xl bg-[#F3F4F8] p-5">
                  <h3 className="mb-3 text-sm font-semibold text-[#7C3AED]">Transcrição</h3>
                  <TranscriptBlocks
                    transcript={sourceSheet.transcript}
                    {...(sourceSheet.audioUrl
                      ? {
                          onSeek: (seconds: number) => setSheetSeek({ seconds, nonce: Date.now() }),
                        }
                      : {})}
                  />
                </div>
              ) : (
                <p className="mt-4 rounded-3xl bg-[#F3F4F8] p-5 text-sm leading-6 text-[#6B7280]">
                  A transcrição aparece aqui quando esta fonte terminar de processar.
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                {sourceSheet.transcript && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${safeFilename(sourceSheet.title)}-transcricao.txt`,
                        sourceSheet.transcript,
                      )
                    }
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#ECEEF2] px-4 text-sm font-medium text-[#374151] transition hover:bg-[#E5E7EB]"
                  >
                    <Download size={15} /> Baixar transcrição
                  </button>
                )}
                {(sourceSheet.sourceType === "audio" || sourceSheet.sourceType === "video") && (
                  <button
                    type="button"
                    onClick={() => void downloadAudioFile(sourceSheet.storagePath)}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#ECEEF2] px-4 text-sm font-medium text-[#374151] transition hover:bg-[#E5E7EB]"
                  >
                    <Download size={15} /> Baixar arquivo
                  </button>
                )}
                {sourceSheet.sourceType === "url" && (
                  <button
                    type="button"
                    onClick={() =>
                      window.open(sourceSheet.storagePath, "_blank", "noopener,noreferrer")
                    }
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#ECEEF2] px-4 text-sm font-medium text-[#374151] transition hover:bg-[#E5E7EB]"
                  >
                    Abrir link original
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (sourceSheet.childId) {
                      const source = extraSources.find(
                        (item) => item.childId === sourceSheet.childId,
                      );
                      if (source) void deleteExtraSource(source);
                    } else {
                      setSourceSheet(null);
                      void deleteMaterial();
                    }
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FEF2F2] px-4 text-sm font-medium text-[#DC2626] ring-1 ring-[#FECACA] transition hover:bg-[#FEE2E2]"
                >
                  <Trash2 size={15} /> Excluir fonte
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {addSourceOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#111827]/40 sm:items-center sm:p-4">
          <div className="max-h-[94dvh] w-full max-w-[720px] overflow-y-auto overscroll-contain rounded-t-[24px] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[24px] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold tracking-tight">Adicionar fonte</h2>
              <button
                type="button"
                onClick={() => setAddSourceOpen(false)}
                aria-label="Fechar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
              >
                <X size={19} />
              </button>
            </div>
            <p className="mt-1 text-sm text-[#6B7280]">
              A nova fonte é processada e incorporada ao resumo e à transcrição desta nota.
            </p>
            <div
              className="mt-5 grid grid-cols-2 gap-1 rounded-[28px] bg-[#ECEEF2] p-1 min-[480px]:grid-cols-4 min-[480px]:rounded-full"
              role="tablist"
              aria-label="Tipo de fonte"
            >
              {(
                [
                  ["audio", "🎙️ Áudio"],
                  ["document", "📄 Documento"],
                  ["link", "🔗 Link"],
                  ["text", "✏️ Texto"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={addSourceTab === value}
                  onClick={() => setAddSourceTab(value)}
                  className={`h-11 min-w-0 truncate rounded-full px-1 text-[13px] font-semibold transition sm:text-sm ${
                    addSourceTab === value
                      ? "bg-white text-[#111827] shadow-sm"
                      : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(addSourceTab === "audio" || addSourceTab === "document") && (
              <label className="mt-5 flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[#DDD6FE] bg-[#F5F3FF] px-5 py-6 text-center transition hover:border-[#A855F7]">
                <span className="text-3xl" aria-hidden="true">
                  {addSourceTab === "audio" ? "🎙️" : "📄"}
                </span>
                <span className="max-w-full truncate text-[15px] font-medium">
                  {addSourceFile?.name ??
                    (addSourceTab === "audio"
                      ? "Selecionar arquivo de áudio ou vídeo"
                      : "Selecionar documento")}
                </span>
                <span className="text-[13px] text-[#6B7280]">Até 200 MB</span>
                <input
                  type="file"
                  className="sr-only"
                  accept={
                    addSourceTab === "audio"
                      ? "audio/*,video/*"
                      : ".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
                  }
                  onChange={(event) => setAddSourceFile(event.target.files?.[0] ?? null)}
                />
              </label>
            )}
            {addSourceTab === "link" && (
              <div className="mt-5">
                <label htmlFor="add-source-url" className="block text-sm font-semibold">
                  Link da web
                </label>
                <input
                  id="add-source-url"
                  value={addSourceUrl}
                  onChange={(event) => setAddSourceUrl(event.target.value)}
                  placeholder="https://exemplo.com/artigo-da-aula"
                  inputMode="url"
                  className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] px-4 text-[15px] outline-none placeholder:text-[#9CA3AF] focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20"
                />
              </div>
            )}
            {addSourceTab === "text" && (
              <div className="mt-5">
                <label htmlFor="add-source-text" className="block text-sm font-semibold">
                  Seu texto
                </label>
                <textarea
                  id="add-source-text"
                  value={addSourceText}
                  onChange={(event) => setAddSourceText(event.target.value)}
                  placeholder="Cole ou digite o texto da nova fonte..."
                  rows={7}
                  className="mt-2 w-full resize-y rounded-2xl border border-[#E5E7EB] px-4 py-3 text-[15px] leading-6 outline-none placeholder:text-[#9CA3AF] focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20"
                />
              </div>
            )}
            <Button
              className="mt-6 min-h-12 w-full"
              onClick={() => void addSource()}
              disabled={
                addingSource ||
                (addSourceTab === "link" && !addSourceUrl.trim()) ||
                (addSourceTab === "text" && !addSourceText.trim()) ||
                ((addSourceTab === "audio" || addSourceTab === "document") && !addSourceFile)
              }
            >
              {addingSource ? addSourceLabel : "Adicionar e incorporar à nota"}
            </Button>
          </div>
        </div>
      )}

      {output && (
        <div className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-3xl md:bottom-6 md:left-[6.5rem]">
          {chatOpen && chatMessages.length > 0 && (
            <div className="mb-3 max-h-44 space-y-2 overflow-y-auto rounded-3xl border border-[#E5E7EB] bg-white p-3 shadow-[0_8px_30px_rgb(17_24_39/0.12)]">
              {chatMessages.slice(-4).map((message) => (
                <div
                  key={message.id}
                  className={
                    message.role === "assistant"
                      ? "rounded-2xl bg-[#EDE9FE] p-3 text-sm"
                      : "ml-4 rounded-2xl bg-[#F3F4F8] p-3 text-sm sm:ml-8"
                  }
                >
                  <strong className="block text-xs text-[#7C3AED]">
                    {message.role === "assistant" ? "Pineapple IA" : "Você"}
                  </strong>
                  <p className="mt-1 whitespace-pre-wrap break-words">{message.content}</p>
                </div>
              ))}
            </div>
          )}
          <form
            onSubmit={sendChat}
            className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white p-1.5 shadow-[0_8px_30px_rgb(17_24_39/0.12)] sm:gap-2"
          >
            <button
              type="button"
              onClick={() => setChatOpen((open) => !open)}
              className="pastel-circle pastel-blue h-11 w-11 shrink-0"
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
