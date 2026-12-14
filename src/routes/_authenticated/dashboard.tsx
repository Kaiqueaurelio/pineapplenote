import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUp,
  AudioLines,
  ChevronRight,
  Link2,
  FileUp,
  BookOpen,
  CheckCircle2,
  CircleStop,
  CircleHelp,
  Download,
  Loader2,
  Mic2,
  Plus,
  Search,
  LogOut,
  Save,
  KeyRound,
  UserRound,
  Video,
  X,
} from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { effectiveSourceType, noteEmoji, sourceLabel } from "@/lib/note-emoji";
import { formatDateBR, greetingInSaoPaulo } from "@/lib/format";
import { FolderMenu } from "@/components/folder-picker";
import { NOTE_LANGUAGES } from "@/lib/languages";
import {
  assignFolder,
  assignmentsMap,
  defaultLanguage,
  emojiOverride,
  listFolders,
  recordingPrefs,
  setMaterialLanguage,
} from "@/lib/note-folders";
import { ensureDemoMaterial } from "@/lib/demo-material";
import { convertToWav16k, needsAudioConversion } from "@/lib/audio-convert";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Pineapple Note — Sua aula. Organizada pela IA." },
      {
        name: "description",
        content:
          "Transforme aulas, áudios, vídeos e documentos em materiais de estudo organizados.",
      },
      { property: "og:title", content: "Pineapple Note — Sua aula. Organizada pela IA." },
      {
        property: "og:description",
        content: "Transforme conteúdo em conhecimento com uma central de estudos inteligente.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { novo?: boolean | undefined } => ({
    novo: search.novo === true || search.novo === "true" ? true : undefined,
  }),
  component: Index,
});

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function Index() {
  const { user } = Route.useRouteContext();
  const { novo } = Route.useSearch();
  const navigate = useNavigate();
  const [loadingDemo, setLoadingDemo] = useState(false);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [chatScope, setChatScope] = useState<"recentes" | "todas" | "pasta">("todas");
  const [noteDurations, setNoteDurations] = useState<Record<string, string>>({});
  const [loadingTip, setLoadingTip] = useState(0);
  const [selectedType, setSelectedType] = useState("Documento");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [noteFlow, setNoteFlow] = useState<"menu" | "record" | "audio" | "document" | "link">(
    "menu",
  );
  const openNewNote = (flow: "menu" | "record" | "audio" | "document" | "link") => {
    setNoteFlow(flow);
    setNewNoteOpen(true);
  };
  const closeNewNote = () => {
    setNewNoteOpen(false);
    setNoteFlow("menu");
    setNoteTitle("");
    setNoteText("");
    setDocTab("document");
  };
  const [sourceUrl, setSourceUrl] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteText, setNoteText] = useState("");
  const [docTab, setDocTab] = useState<"document" | "text">("document");
  const [typeFilter, setTypeFilter] = useState("all");
  const [folderFilter, setFolderFilter] = useState<string | null>(null);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [foldersVersion, setFoldersVersion] = useState(0);
  const [noteFolderId, setNoteFolderId] = useState<string | null>(null);
  const [noteLanguage, setNoteLanguage] = useState(() => defaultLanguage(user.id));
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);
  const [micDeviceId, setMicDeviceId] = useState("");
  const [chatQuestion, setChatQuestion] = useState("");
  const MAX_FILE_SIZE = 200 * 1024 * 1024;
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [uploadingMaterial, setUploadingMaterial] = useState(false);
  const [uploadLabel, setUploadLabel] = useState("Enviando...");
  const [profileOpen, setProfileOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  // Um diálogo só, com etapa: trocar de diálogo no mesmo tick fazia o Radix
  // tratar o clique como interação externa e fechar o diálogo de senha.
  const [profileStep, setProfileStep] = useState<"profile" | "password">("profile");
  const [savingPassword, setSavingPassword] = useState(false);
  const [profile, setProfile] = useState<Tables<"profiles"> | null>(null);
  const [dashboardMaterials, setDashboardMaterials] = useState<Tables<"study_materials">[]>([]);
  const [materialsLoading, setMaterialsLoading] = useState(true);
  const [dashboardProgress, setDashboardProgress] = useState<Record<string, number>>({});
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const liveTranscriptRef = useRef("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const speechSupported =
    typeof window !== "undefined" &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ??
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition,
    );
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!novo) return;
    setNoteFlow("menu");
    setNewNoteOpen(true);
    void navigate({ to: "/dashboard", search: {}, replace: true });
  }, [novo, navigate]);

  async function openDemoLesson() {
    if (loadingDemo) return;
    setLoadingDemo(true);
    try {
      const materialId = await ensureDemoMaterial(user.id);
      setNewNoteOpen(false);
      toast.success("Aula exemplo pronta. Explore resumo, flashcards e simulado.");
      void navigate({ to: "/material/$materialId", params: { materialId } });
    } catch {
      toast.error("Não foi possível carregar a aula exemplo agora.");
    } finally {
      setLoadingDemo(false);
    }
  }

  useEffect(() => {
    if (!materialsLoading) return;
    const timer = window.setInterval(() => setLoadingTip((value) => value + 1), 4000);
    return () => window.clearInterval(timer);
  }, [materialsLoading]);

  useEffect(() => {
    const refresh = () => setFoldersVersion((value) => value + 1);
    window.addEventListener("pineapple-folders-changed", refresh);
    return () => window.removeEventListener("pineapple-folders-changed", refresh);
  }, []);

  useEffect(() => {
    const captureInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
  }, []);

  useEffect(() => {
    supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (error) {
          toast.error("Não foi possível carregar seu perfil.");
          return;
        }
        if (data) return setProfile(data);
        const metadata = user.user_metadata;
        const initial = {
          user_id: user.id,
          display_name:
            typeof metadata["full_name"] === "string" ? metadata["full_name"].slice(0, 80) : "",
          institution:
            typeof metadata["institution"] === "string"
              ? metadata["institution"].slice(0, 120)
              : "",
          course: typeof metadata["course"] === "string" ? metadata["course"].slice(0, 120) : "",
        };
        const { data: created, error: createError } = await supabase
          .from("profiles")
          .upsert(initial)
          .select()
          .single();
        if (createError) {
          toast.error("Não foi possível criar seu perfil.");
          return;
        }
        if (created) setProfile(created);
      });
  }, [user]);

  useEffect(() => {
    supabase
      .from("study_materials")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(async ({ data, error }) => {
        setMaterialsLoading(false);
        if (error) {
          toast.error("Não foi possível carregar seus materiais.");
          return;
        }
        setDashboardMaterials(data ?? []);
        if (!data?.length) return;
        const { data: progressRows } = await supabase
          .from("study_progress")
          .select("material_id, progress")
          .eq("user_id", user.id)
          .in(
            "material_id",
            data.map((item) => item.id),
          );
        setDashboardProgress(
          Object.fromEntries((progressRows ?? []).map((row) => [row.material_id, row.progress])),
        );
        const { data: outputRows } = await supabase
          .from("material_outputs")
          .select("material_id, summary, transcript")
          .eq("user_id", user.id)
          .in(
            "material_id",
            data.map((item) => item.id),
          );
        const durations: Record<string, string> = {};
        for (const row of outputRows ?? []) {
          const stamps = [
            ...(row.transcript ?? "").matchAll(/\[(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]/g),
          ];
          const last = stamps[stamps.length - 1];
          if (last) {
            const total = Number(last[1] ?? 0) * 3600 + Number(last[2]) * 60 + Number(last[3]);
            if (total > 0) {
              const minutes = Math.floor(total / 60);
              const seconds = String(total % 60).padStart(2, "0");
              durations[row.material_id] = `${minutes}:${seconds} de áudio`;
              continue;
            }
          }
          const words = (row.summary ?? "").trim().split(/\s+/).filter(Boolean).length;
          if (words >= 40) {
            durations[row.material_id] = `≈${Math.max(1, Math.round(words / 180))} min de leitura`;
          }
        }
        setNoteDurations(durations);
      });
  }, [user.id]);

  const displayName =
    profile?.display_name ||
    (typeof user.user_metadata["full_name"] === "string"
      ? user.user_metadata["full_name"]
      : "Estudante");
  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "PN";

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = z
      .object({
        display_name: z.string().trim().min(2, "Informe seu nome.").max(80),
        institution: z.string().trim().max(120),
        course: z.string().trim().max(120),
      })
      .safeParse({
        display_name: String(form.get("display_name") ?? ""),
        institution: String(form.get("institution") ?? ""),
        course: String(form.get("course") ?? ""),
      });
    if (!result.success) {
      toast.error(result.error.issues[0]?.message ?? "Revise seus dados.");
      return;
    }
    setSavingProfile(true);
    const { data, error } = await supabase
      .from("profiles")
      .upsert({ user_id: user.id, ...result.data })
      .select()
      .single();
    setSavingProfile(false);
    if (error || !data) {
      toast.error("Não foi possível salvar seu perfil.");
      return;
    }
    setProfile(data);
    setProfileOpen(false);
    toast.success("Perfil atualizado.");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = z
      .object({
        current_password: z.string().min(1, "Informe sua senha atual."),
        new_password: z
          .string()
          .min(8, "A nova senha precisa ter pelo menos 8 caracteres.")
          .max(72),
        confirmation: z.string().min(1, "Confirme a nova senha."),
      })
      .safeParse({
        current_password: String(form.get("current_password") ?? ""),
        new_password: String(form.get("new_password") ?? ""),
        confirmation: String(form.get("confirmation") ?? ""),
      });
    if (!result.success) {
      toast.error(result.error.issues[0]?.message ?? "Revise os dados.");
      return;
    }
    if (result.data.new_password !== result.data.confirmation) {
      toast.error("As novas senhas não são iguais.");
      return;
    }
    if (!user.email) {
      toast.error("Sua conta não possui e-mail para validar a senha atual.");
      return;
    }
    setSavingPassword(true);
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: result.data.current_password,
    });
    if (reauthError) {
      setSavingPassword(false);
      toast.error("A senha atual está incorreta.");
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({
      password: result.data.new_password,
    });
    setSavingPassword(false);
    if (updateError) {
      toast.error("Não foi possível alterar a senha. Tente novamente.");
      return;
    }
    setProfileOpen(false);
    setProfileStep("profile");
    event.currentTarget.reset();
    toast.success("Senha alterada com sucesso.");
  }

  // foldersVersion força reler pastas/atribuições locais quando mudam.
  void foldersVersion;
  const folderAssignments = assignmentsMap(user.id);
  const folderCounts: Record<string, number> = {};
  for (const material of dashboardMaterials) {
    const folderId = folderAssignments[material.id];
    if (folderId) folderCounts[folderId] = (folderCounts[folderId] ?? 0) + 1;
  }
  const activeFolder = listFolders(user.id).find((folder) => folder.id === folderFilter);
  const filteredMaterials = dashboardMaterials.filter(
    (material) =>
      material.title.toLowerCase().includes(search.trim().toLowerCase()) &&
      (typeFilter === "all" || material.source_type === typeFilter) &&
      (!folderFilter || folderAssignments[material.id] === folderFilter),
  );
  const visibleMaterials = filteredMaterials;

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current !== null) window.clearInterval(recordingTimerRef.current);
      mediaRecorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function getRecordingMimeType() {
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
  }

  async function refreshMicDevices() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setMicDevices(devices.filter((device) => device.kind === "audioinput"));
    } catch {
      setMicDevices([]);
    }
  }

  useEffect(() => {
    if (newNoteOpen && noteFlow === "record") void refreshMicDevices();
  }, [newNoteOpen, noteFlow]);

  async function toggleRecording() {
    if (recording) {
      mediaRecorderRef.current?.stop();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Seu navegador não oferece gravação de áudio. Use um navegador atualizado.");
      return;
    }

    let stream: MediaStream | null = null;
    try {
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = "";
      const prefs = recordingPrefs(user.id);
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: prefs.echoCancellation,
          noiseSuppression: prefs.noiseSuppression,
          channelCount: 1,
          ...(micDeviceId ? { deviceId: { exact: micDeviceId } } : {}),
        },
      });
      void refreshMicDevices();
      const mimeType = getRecordingMimeType();
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 32_000,
      });
      recordingChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) recordingChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        try {
          speechRef.current?.stop();
        } catch {
          // reconhecimento já encerrado
        }
        speechRef.current = null;
        const type = (recorder.mimeType || "audio/webm").split(";")[0];
        const extension = type.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(recordingChunksRef.current, { type });
        if (blob.size === 0) {
          toast.error("A gravação ficou vazia. Tente novamente.");
        } else {
          setSelectedFile(
            new File(
              [blob],
              `gravacao-${new Date().toISOString().replace(/[:.]/g, "-")}.${extension}`,
              { type },
            ),
          );
          toast.success("Gravação pronta para salvar.");
        }
        stream?.getTracks().forEach((track) => track.stop());
        mediaRecorderRef.current = null;
        setRecording(false);
        if (recordingTimerRef.current !== null) {
          window.clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
      };
      recorder.onerror = () => {
        stream?.getTracks().forEach((track) => track.stop());
        mediaRecorderRef.current = null;
        setRecording(false);
        if (recordingTimerRef.current !== null) {
          window.clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        toast.error("Não foi possível concluir a gravação.");
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      // Transcrição ao vivo no navegador (sem chave extra): o texto vai
      // junto para a NVIDIA organizar. Nem todo navegador oferece isso.
      liveTranscriptRef.current = "";
      setLiveTranscript("");
      const SpeechCtor = ((window as unknown as Record<string, unknown>).SpeechRecognition ??
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as
        (new () => SpeechRecognitionLike) | undefined;
      if (SpeechCtor) {
        try {
          const recognition = new SpeechCtor();
          const langMap: Record<string, string> = {
            English: "en-US",
            Español: "es-ES",
            Français: "fr-FR",
            Deutsch: "de-DE",
            Italiano: "it-IT",
          };
          recognition.lang = langMap[noteLanguage] ?? "pt-BR";
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = (event) => {
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const result = event.results[i];
              if (result.isFinal) liveTranscriptRef.current += `${result[0].transcript} `;
              else interim += result[0].transcript;
            }
            setLiveTranscript(`${liveTranscriptRef.current}${interim}`.trim());
          };
          recognition.onerror = () => undefined;
          recognition.onend = () => {
            // Alguns navegadores encerram sozinhos em pausas longas.
            if (mediaRecorderRef.current?.state === "recording") {
              try {
                recognition.start();
              } catch {
                // já reiniciado ou sem permissão: mantém o texto coletado
              }
            }
          };
          speechRef.current = recognition;
          recognition.start();
        } catch {
          speechRef.current = null;
        }
      }
      setSelectedType("Gravar áudio");
      setRecordingSeconds(0);
      setRecording(true);
      recordingTimerRef.current = window.setInterval(
        () => setRecordingSeconds((seconds) => seconds + 1),
        1000,
      );
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      mediaRecorderRef.current = null;
      if (recordingTimerRef.current !== null) {
        window.clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      setRecording(false);
      toast.error("Permita o acesso ao microfone para gravar sua aula.");
    }
  }

  const chooseFile = (type: string) => {
    if (type === "Gravar áudio") {
      void toggleRecording();
      return;
    }
    if (recording) {
      toast.error("Pare a gravação atual antes de escolher outro tipo.");
      return;
    }
    if (selectedType !== type) {
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = "";
    }
    setSelectedType(type);
    if (fileRef.current) {
      fileRef.current.accept =
        type === "Enviar vídeo"
          ? "video/*"
          : type === "Gravar áudio"
            ? "audio/*"
            : ".pdf,.doc,.docx,.ppt,.pptx,.txt,.md";
      fileRef.current.click();
    }
  };

  function formatRecordingTime(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60)
      .toString()
      .padStart(2, "0");
    const seconds = (totalSeconds % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  }

  function handleFileSelection(file: File | null) {
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      toast.error("O arquivo é maior que 200 MB. Escolha um arquivo menor.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const documentExtensions = ["pdf", "doc", "docx", "ppt", "pptx", "txt", "md"];
    const audioExtensions = ["mp3", "m4a", "wav", "ogg", "opus", "webm", "aac", "flac", "amr"];
    const videoExtensions = ["mp4", "mov", "webm", "mkv", "avi"];
    const validType =
      selectedType === "Enviar vídeo"
        ? file.type.startsWith("video/") || videoExtensions.includes(extension)
        : selectedType === "Gravar áudio"
          ? file.type.startsWith("audio/") ||
            file.type.startsWith("video/") ||
            audioExtensions.includes(extension)
          : documentExtensions.includes(extension);
    if (!validType) {
      toast.error(
        selectedType === "Documento"
          ? "Formato não aceito. Envie PDF, DOC, DOCX, PPT, PPTX, TXT ou MD."
          : "Esse arquivo não combina com o tipo escolhido.",
      );
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setSelectedFile(file);
  }

  async function saveMaterial() {
    if (!selectedFile || uploadingMaterial) return;
    setUploadingMaterial(true);
    // MP3/M4A/WebM e vídeo decodificável viram WAV 16 kHz no aparelho,
    // para o servidor transcrever só com a chave NVIDIA. Sem transcrição
    // ao vivo, a conversão é o caminho; com ela, o original já basta.
    let uploadFile = selectedFile;
    if (needsAudioConversion(selectedFile) && !liveTranscriptRef.current.trim()) {
      try {
        uploadFile = await convertToWav16k(selectedFile, setUploadLabel);
      } catch (error) {
        setUploadingMaterial(false);
        setUploadLabel("Enviando...");
        toast.error(error instanceof Error ? error.message : "Não foi possível converter o áudio.");
        return;
      }
    }
    setUploadLabel("Enviando...");
    const safeName = uploadFile.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120);
    const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
    const sourceType =
      uploadFile !== selectedFile || selectedType === "Gravar áudio"
        ? "audio"
        : selectedType === "Enviar vídeo"
          ? "video"
          : "document";

    const { error: uploadError } = await supabase.storage
      .from("study-materials")
      .upload(path, uploadFile, {
        contentType: uploadFile.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      setUploadingMaterial(false);
      toast.error("Não foi possível enviar o arquivo. Tente novamente.");
      return;
    }

    const { data: savedMaterial, error: rowError } = await supabase
      .from("study_materials")
      .insert({
        user_id: user.id,
        title: noteTitle.trim() || selectedFile.name,
        source_type: sourceType,
        mime_type: uploadFile.type || "application/octet-stream",
        storage_path: path,
        status: "uploaded",
      })
      .select("id")
      .single();

    if (rowError || !savedMaterial) {
      await supabase.storage.from("study-materials").remove([path]);
      setUploadingMaterial(false);
      toast.error("O arquivo foi enviado, mas não conseguimos registrar o material.");
      return;
    }

    setUploadingMaterial(false);
    setSelectedFile(null);
    setNoteTitle("");
    if (fileRef.current) fileRef.current.value = "";
    if (noteFolderId) assignFolder(user.id, savedMaterial.id, noteFolderId);
    setMaterialLanguage(user.id, savedMaterial.id, noteLanguage);
    const transcript = liveTranscriptRef.current.trim();
    if (transcript) {
      try {
        window.localStorage.setItem(`pineapple-transcript-${savedMaterial.id}`, transcript);
      } catch {
        // armazenamento cheio: a nota segue sem a transcrição local
      }
      liveTranscriptRef.current = "";
      setLiveTranscript("");
    }
    toast.success("Material salvo na sua biblioteca.");
    navigate({ to: "/material/$materialId", params: { materialId: savedMaterial.id } });
  }

  async function saveUrlMaterial() {
    const parsed = z.string().url("Cole uma URL válida.").safeParse(sourceUrl.trim());
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "URL inválida.");
      return;
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(parsed.data);
    } catch {
      toast.error("URL inválida.");
      return;
    }
    if (
      !["http:", "https:"].includes(parsedUrl.protocol) ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      toast.error("Use uma URL HTTP ou HTTPS sem credenciais.");
      return;
    }
    setUploadingMaterial(true);
    const url = parsedUrl.toString();
    const title = (() => {
      try {
        return new URL(url).hostname.replace(/^www\\./, "");
      } catch {
        return "Material da web";
      }
    })();
    const { data: savedMaterial, error } = await supabase
      .from("study_materials")
      .insert({
        user_id: user.id,
        title: noteTitle.trim() || `Conteúdo de ${title}`,
        source_type: "url",
        mime_type: "text/html",
        storage_path: url,
        status: "uploaded",
      })
      .select("id")
      .single();
    setUploadingMaterial(false);
    if (error || !savedMaterial) {
      toast.error("Não foi possível salvar o link.");
      return;
    }
    setSourceUrl("");
    setNoteTitle("");
    if (noteFolderId) assignFolder(user.id, savedMaterial.id, noteFolderId);
    setMaterialLanguage(user.id, savedMaterial.id, noteLanguage);
    toast.success("Link adicionado. Vamos organizar o conteúdo.");
    navigate({ to: "/material/$materialId", params: { materialId: savedMaterial.id } });
  }

  async function saveTextMaterial() {
    const text = noteText.trim();
    if (!text || uploadingMaterial) return;
    const title = noteTitle.trim() || "Nota de texto";
    const file = new File([text], `${title.replace(/[^a-zA-Z0-9._-]+/g, "-")}.txt`, {
      type: "text/plain",
    });
    setUploadingMaterial(true);
    const path = `${user.id}/${crypto.randomUUID()}-${file.name.slice(-120)}`;
    const { error: uploadError } = await supabase.storage
      .from("study-materials")
      .upload(path, file, { contentType: "text/plain", upsert: false });
    if (uploadError) {
      setUploadingMaterial(false);
      toast.error("Não foi possível salvar o texto. Tente novamente.");
      return;
    }
    const { data: savedMaterial, error: rowError } = await supabase
      .from("study_materials")
      .insert({
        user_id: user.id,
        title,
        source_type: "document",
        mime_type: "text/plain",
        storage_path: path,
        status: "uploaded",
      })
      .select("id")
      .single();
    setUploadingMaterial(false);
    if (rowError || !savedMaterial) {
      await supabase.storage.from("study-materials").remove([path]);
      toast.error("Não conseguimos registrar a nota de texto.");
      return;
    }
    setNoteText("");
    setNoteTitle("");
    if (noteFolderId) assignFolder(user.id, savedMaterial.id, noteFolderId);
    setMaterialLanguage(user.id, savedMaterial.id, noteLanguage);
    toast.success("Nota criada. Vamos organizar o conteúdo.");
    navigate({ to: "/material/$materialId", params: { materialId: savedMaterial.id } });
  }

  // Barra de chat da home com escopo: recentes, todas ou pasta selecionada.
  // O escopo vai junto da pergunta para a tela /ask responder só com
  // base nas notas escolhidas.
  function askNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = chatQuestion.trim();
    if (!question) return;
    setChatQuestion("");
    let scoped = question;
    if (chatScope === "recentes") {
      const titles = dashboardMaterials.slice(0, 5).map((material) => `“${material.title}”`);
      if (titles.length) {
        scoped = `Responda usando apenas minhas notas mais recentes: ${titles.join(", ")}.\n\n${question}`;
      }
    } else if (chatScope === "pasta" && activeFolder) {
      const titles = dashboardMaterials
        .filter((material) => folderAssignments[material.id] === activeFolder.id)
        .map((material) => `“${material.title}”`);
      scoped = titles.length
        ? `Responda usando apenas as notas da pasta “${activeFolder.name}”: ${titles.join(", ")}.\n\n${question}`
        : `Responda usando apenas as notas da pasta “${activeFolder.name}” (a pasta ainda está vazia).\n\n${question}`;
    }
    navigate({ to: "/ask", search: { pergunta: scoped.slice(0, 2000) } });
  }

  const isAdmin = profile?.role === "admin";
  const profileComplete = Boolean(profile?.display_name && profile?.institution && profile?.course);
  const readyMaterials = dashboardMaterials.filter((material) => material.status === "ready");
  const onboardingSteps = [
    {
      label: "Complete seu perfil acadêmico",
      complete: profileComplete,
      action: () => setProfileOpen(true),
    },
    {
      label: "Adicione seu primeiro conteúdo",
      complete: dashboardMaterials.length > 0,
      action: () =>
        document.getElementById("novo-material")?.scrollIntoView({ behavior: "smooth" }),
    },
    {
      label: "Abra um material pronto para estudar",
      complete: readyMaterials.length > 0,
      action: () =>
        readyMaterials[0] &&
        navigate({ to: "/material/$materialId", params: { materialId: readyMaterials[0].id } }),
    },
  ];
  const completedOnboardingSteps = onboardingSteps.filter((step) => step.complete).length;

  async function requestInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted")
      toast.success("Pineapple Note instalado no seu dispositivo.");
    setInstallPrompt(null);
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (folderMenuOpen) setFolderMenuOpen(false);
      else if (searchOpen || search) {
        setSearch("");
        setSearchOpen(false);
      } else if (newNoteOpen && !recording && !uploadingMaterial) closeNewNote();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // closeNewNote é estável o bastante para este atalho
  }, [folderMenuOpen, searchOpen, search, newNoteOpen, recording, uploadingMaterial]);

  const greeting = greetingInSaoPaulo();

  const creationCards = [
    {
      label: "Gravar áudio",
      detail: "Grave uma aula",
      icon: Mic2,
      pastel: "pastel-pink",
      action: () => openNewNote("record"),
    },
    {
      label: "Link da web",
      detail: "YouTube, TikTok etc.",
      icon: Link2,
      pastel: "pastel-blue",
      action: () => openNewNote("link"),
    },
    {
      label: "PDF, arquivo ou texto",
      detail: "Envie documentos",
      icon: FileUp,
      pastel: "pastel-yellow",
      action: () => openNewNote("document"),
    },
    {
      label: "Enviar áudio",
      detail: "Envie um arquivo de áudio",
      icon: AudioLines,
      pastel: "pastel-mint",
      action: () => openNewNote("audio"),
    },
  ];

  return (
    <AppShell
      active="inicio"
      onCreate={() => openNewNote("menu")}
      topAction={
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate({ to: "/admin" })}
              className="hidden h-11 items-center rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-semibold text-[#374151] transition hover:border-[#DDD6FE] sm:inline-flex"
            >
              Administração
            </button>
          )}
          <button
            type="button"
            onClick={() => openNewNote("menu")}
            className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-3.5 text-sm font-semibold text-white transition hover:opacity-90 sm:px-5"
          >
            <Plus size={17} /> Nova nota
          </button>
          <button
            type="button"
            aria-label={`Abrir perfil de ${displayName}`}
            onClick={() => {
              setProfileStep("profile");
              setProfileOpen(true);
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-sm font-bold text-[#7C3AED] ring-1 ring-[#DDD6FE]"
          >
            {initials}
          </button>
        </div>
      }
    >
      <input
        ref={fileRef}
        type="file"
        className="sr-only"
        accept={
          selectedType === "Gravar áudio"
            ? "audio/*"
            : selectedType === "Enviar vídeo"
              ? "video/*"
              : ".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
        }
        onChange={(event) => handleFileSelection(event.target.files?.[0] ?? null)}
      />

      <p className="break-words text-sm text-[#6B7280]">
        {`${greeting}, ${displayName.split(" ")[0]}`}
        {isAdmin && (
          <span className="ml-2 rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#7C3AED]">
            Admin
          </span>
        )}
      </p>

      {(completedOnboardingSteps < onboardingSteps.length || installPrompt) && (
        <section className="mt-4 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
          {completedOnboardingSteps < onboardingSteps.length && (
            <article className="min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#7C3AED]">Primeiros passos</p>
                  <h2 className="mt-1 text-lg font-semibold">
                    Deixe sua central pronta para estudar
                  </h2>
                </div>
                <span className="shrink-0 rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-bold text-[#7C3AED]">
                  {completedOnboardingSteps}/{onboardingSteps.length}
                </span>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {onboardingSteps.map((step, index) => (
                  <button
                    key={step.label}
                    type="button"
                    onClick={step.action}
                    className="flex min-h-14 items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F3F4F8] px-3 text-left text-sm font-medium transition hover:border-[#DDD6FE]"
                  >
                    {step.complete ? (
                      <CheckCircle2 className="shrink-0 text-[#7C3AED]" size={20} />
                    ) : (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[#DDD6FE] text-[11px] font-bold text-[#7C3AED]">
                        {index + 1}
                      </span>
                    )}
                    <span>{step.label}</span>
                  </button>
                ))}
              </div>
            </article>
          )}
          {installPrompt && (
            <article className="flex min-w-0 flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
              <div>
                <span className="pastel-circle pastel-lavender h-11 w-11">
                  <Download size={19} />
                </span>
                <h2 className="mt-3 text-lg font-semibold">Leve o Pineapple com você</h2>
                <p className="mt-1 text-sm text-[#6B7280]">
                  Instale para abrir como app e acessar mais rápido.
                </p>
              </div>
              <Button className="mt-4 w-full" onClick={() => void requestInstall()}>
                Instalar aplicativo
              </Button>
            </article>
          )}
        </section>
      )}

      <section id="novo-material" className="mt-6 scroll-mt-24">
        <h1 className="coco-title w-fit text-2xl font-bold tracking-tight">Nova nota</h1>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {creationCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={card.action}
              className="flex min-h-[96px] items-center gap-3 rounded-3xl border border-[#E5E7EB] bg-white px-4 text-left transition hover:border-[#DDD6FE] active:scale-[0.99] sm:min-h-[110px] sm:gap-4 sm:px-5"
            >
              <span className={`pastel-circle ${card.pastel} h-12 w-12 sm:h-14 sm:w-14`}>
                <card.icon size={24} strokeWidth={1.9} />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-[15px] font-semibold leading-snug">
                  {card.label}
                </strong>
                <span className="mt-0.5 block text-[13px] text-[#6B7280]">{card.detail}</span>
              </span>
              <ChevronRight className="shrink-0 text-[#9CA3AF]" size={20} />
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => chooseFile("Enviar vídeo")}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE]"
          >
            <Video size={16} className="text-[#7C3AED]" /> Enviar vídeo
          </button>
          <button
            type="button"
            onClick={() => void openDemoLesson()}
            disabled={loadingDemo}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] disabled:opacity-60"
          >
            <BookOpen size={16} className="text-[#7C3AED]" />
            {loadingDemo ? "Preparando aula exemplo…" : "Experimentar aula exemplo"}
          </button>
        </div>

        {selectedFile && !newNoteOpen && (
          <div
            className="mt-4 rounded-3xl border border-[#DDD6FE] bg-white p-4 text-sm"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate font-medium">{selectedFile.name}</span>
              <span className="shrink-0 font-semibold text-[#7C3AED]">
                {uploadingMaterial ? "Enviando..." : "Pronto"}
              </span>
            </div>
            {uploadingMaterial && (
              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#ECEEF2]"
                aria-label="Enviando material"
              >
                <div className="h-full w-2/5 animate-[pulse_1.4s_ease-in-out_infinite] rounded-full bg-[#A855F7]" />
              </div>
            )}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                className="w-full sm:w-auto"
                onClick={() => void saveMaterial()}
                disabled={uploadingMaterial}
              >
                {uploadingMaterial && <Loader2 className="animate-spin" size={17} />}
                {uploadingMaterial ? "Salvando..." : "Salvar na biblioteca"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full sm:w-auto"
                onClick={() => {
                  setSelectedFile(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                Remover
              </Button>
            </div>
          </div>
        )}
      </section>

      <section id="materiais" className="mt-10 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="coco-title w-fit text-xl font-bold tracking-tight">Minhas notas</h2>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={() => setFolderMenuOpen((open) => !open)}
                aria-expanded={folderMenuOpen}
                className="inline-flex h-11 max-w-[62vw] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:max-w-xs"
              >
                <span aria-hidden="true">📁</span>
                <span className="min-w-0 truncate">
                  {activeFolder ? activeFolder.name : "Todas as pastas"}
                </span>
                <ChevronRight
                  size={15}
                  className={`shrink-0 text-[#9CA3AF] transition-transform ${folderMenuOpen ? "rotate-90" : ""}`}
                />
              </button>
              {folderMenuOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Fechar menu de pastas"
                    className="fixed inset-0 z-20 cursor-default"
                    onClick={() => setFolderMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-30 mt-2">
                    <FolderMenu
                      userId={user.id}
                      counts={folderCounts}
                      selectedId={folderFilter}
                      allowAll
                      onSelect={(folderId) => {
                        setFolderFilter(folderId);
                        setFolderMenuOpen(false);
                      }}
                      onChanged={() => setFoldersVersion((value) => value + 1)}
                    />
                  </div>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate({ to: "/library" })}
              className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap px-1 text-sm font-semibold text-[#7C3AED] hover:underline"
            >
              Ver biblioteca <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <div
          className={`relative mt-4 transition-all duration-300 ${
            searchOpen || search ? "w-full" : "w-44 max-w-full sm:w-56"
          }`}
        >
          <Search
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            size={18}
          />
          <input
            ref={searchInputRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setSearchOpen(false)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setSearch("");
                event.currentTarget.blur();
              }
            }}
            aria-label="Buscar notas"
            placeholder="Buscar notas"
            className="h-12 w-full rounded-full border border-[#E5E7EB] bg-white pl-11 pr-11 text-[15px] outline-none transition placeholder:text-[#9CA3AF] focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20"
          />
          {search && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => {
                setSearch("");
                searchInputRef.current?.focus();
              }}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#6B7280] transition hover:bg-[#F3F4F8]"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
          {[
            ["all", "Todas"],
            ["audio", "Áudios"],
            ["document", "Documentos"],
            ["url", "Links"],
            ["video", "Vídeos"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={typeFilter === value}
              onClick={() => setTypeFilter(value)}
              className={`h-10 rounded-full px-3.5 text-sm font-medium transition sm:px-4 ${
                typeFilter === value
                  ? "bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white"
                  : "border border-[#E5E7EB] bg-white text-[#374151] hover:border-[#DDD6FE]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {materialsLoading ? (
          <div
            className="mt-4 overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white"
            aria-label="Carregando notas"
          >
            <p
              className="border-b border-[#E5E7EB] px-4 py-3 text-sm text-[#6B7280] sm:px-5"
              aria-live="polite"
            >
              {
                [
                  "Carregando suas notas…",
                  "Dica: use a busca para filtrar pelo título da nota.",
                  "Dica: o chat abaixo pode responder só sobre uma pasta.",
                  "Dica: aperte Esc para fechar menus e limpar a busca.",
                ][loadingTip % 4]
              }
            </p>
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 border-b border-[#E5E7EB] px-4 py-4 last:border-b-0 sm:gap-4 sm:px-5"
                aria-hidden="true"
              >
                <div className="skeleton-shimmer h-11 w-11 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1">
                  <div className="skeleton-shimmer h-4 w-2/5 rounded" />
                  <div className="skeleton-shimmer mt-2 h-3 w-1/4 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleMaterials.length > 0 ? (
          <ul className="mt-4 overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white">
            {visibleMaterials.map((material) => {
              const progress = dashboardProgress[material.id] ?? 0;
              return (
                <li key={material.id} className="border-b border-[#E5E7EB] last:border-b-0">
                  <button
                    type="button"
                    onClick={() =>
                      navigate({ to: "/material/$materialId", params: { materialId: material.id } })
                    }
                    className="flex min-h-[4.5rem] w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-[#F9FAFB] sm:gap-4 sm:px-5"
                  >
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[22px]"
                      aria-hidden="true"
                    >
                      {emojiOverride(user.id, material.id) ??
                        noteEmoji(material.title, material.source_type)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-[15px] font-semibold">
                        {material.title}
                      </strong>
                      <span className="mt-0.5 block truncate text-[13px] text-[#6B7280]">
                        {formatDateBR(material.created_at)} ·{" "}
                        {sourceLabel(effectiveSourceType(material.source_type, material.title))}
                        {noteDurations[material.id]
                          ? ` · ${noteDurations[material.id]}`
                          : ""} ·{" "}
                        {material.status === "ready"
                          ? progress > 0
                            ? `${progress}% concluído`
                            : "Pronto para estudar"
                          : material.status === "processing"
                            ? "Organizando..."
                            : material.status === "failed"
                              ? "Falhou ao organizar"
                              : "Pronto para organizar"}
                      </span>
                    </span>
                    <ChevronRight className="shrink-0 text-[#9CA3AF]" size={20} />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-4 rounded-3xl border border-[#E5E7EB] bg-white px-5 py-10 text-center sm:px-6 sm:py-14">
            <p className="text-6xl" aria-hidden="true">
              🍍
            </p>
            <p className="mt-4 text-lg font-semibold">
              {dashboardMaterials.length === 0 ? "Nenhuma nota ainda" : "Nenhuma nota encontrada"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-[#6B7280]">
              {dashboardMaterials.length === 0
                ? "Grave uma aula, envie um arquivo ou cole um link para criar sua primeira nota."
                : "Nenhuma nota corresponde à busca ou ao filtro. Tente outro termo."}
            </p>
            {dashboardMaterials.length === 0 ? (
              <Button className="mt-5" onClick={() => openNewNote("menu")}>
                <Plus size={16} /> Criar nota
              </Button>
            ) : (
              <Button
                className="mt-5"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setTypeFilter("all");
                  setFolderFilter(null);
                }}
              >
                Limpar busca e filtros
              </Button>
            )}
          </div>
        )}
      </section>

      <p className="mt-10 text-center text-xs text-[#9CA3AF]">
        Pineapple Note · Desenvolvido pela Decode Analytics
      </p>

      <form
        onSubmit={askNotes}
        className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-3xl rounded-[28px] border border-[#E5E7EB] bg-white p-1.5 shadow-[0_8px_30px_rgb(17_24_39/0.12)] md:bottom-6 md:left-[6.5rem]"
      >
        <div
          className="flex flex-wrap items-center gap-1 px-2 pb-1 pt-1"
          role="group"
          aria-label="Escopo da pergunta"
        >
          <span className="text-xs font-medium text-[#9CA3AF]">Perguntar sobre:</span>
          {(
            [
              ["recentes", "Recentes"],
              ["todas", "Todas as notas"],
              ["pasta", activeFolder ? `Pasta “${activeFolder.name}”` : "Pasta selecionada"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={chatScope === value}
              disabled={value === "pasta" && !activeFolder}
              title={
                value === "pasta" && !activeFolder
                  ? "Selecione uma pasta em Minhas notas primeiro"
                  : undefined
              }
              onClick={() => setChatScope(value)}
              className={`h-8 max-w-full truncate rounded-full px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                chatScope === value
                  ? "bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white"
                  : "bg-[#F3F4F8] text-[#374151] hover:bg-[#EDE9FE]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            value={chatQuestion}
            onChange={(event) => setChatQuestion(event.target.value)}
            aria-label="Pergunte qualquer coisa sobre suas notas"
            placeholder={
              chatScope === "recentes"
                ? "Pergunte sobre suas notas recentes..."
                : chatScope === "pasta" && activeFolder
                  ? `Pergunte sobre a pasta “${activeFolder.name}”...`
                  : "Pergunte qualquer coisa sobre suas notas..."
            }
            className="h-11 min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none placeholder:text-[#9CA3AF] sm:px-4"
          />
          <button
            type="submit"
            disabled={!chatQuestion.trim()}
            aria-label="Enviar pergunta"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white transition hover:opacity-90 disabled:opacity-40"
          >
            <ArrowUp size={20} strokeWidth={2.4} />
          </button>
        </div>
      </form>

      {newNoteOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#111827]/30 sm:items-center sm:p-4">
          <div className="relative flex max-h-[96dvh] w-full max-w-[720px] flex-col overflow-hidden rounded-t-[24px] bg-white text-[#111827] shadow-2xl sm:rounded-[24px]">
            <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-[#E5E7EB] sm:hidden" />
            <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-5 sm:px-6">
              <h2 className="min-w-0 text-xl font-semibold tracking-tight sm:text-2xl">
                {noteFlow === "menu"
                  ? "Nova nota"
                  : noteFlow === "record"
                    ? "Gravar áudio"
                    : noteFlow === "audio"
                      ? "Enviar áudio"
                      : noteFlow === "document"
                        ? "PDF, arquivo ou texto"
                        : "Link da web"}
              </h2>
              <button
                type="button"
                onClick={closeNewNote}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8] text-[#6B7280] transition hover:bg-[#ECEEF2]"
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>

            {noteFlow === "menu" && (
              <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
                {creationCards.map((card) => (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() =>
                      setNoteFlow(
                        card.label === "Gravar áudio"
                          ? "record"
                          : card.label === "Link da web"
                            ? "link"
                            : card.label === "Enviar áudio"
                              ? "audio"
                              : "document",
                      )
                    }
                    className="flex min-h-[88px] w-full items-center gap-3 rounded-3xl border border-[#E5E7EB] bg-white px-4 text-left transition hover:border-[#DDD6FE] active:scale-[0.99] sm:gap-4 sm:px-5"
                  >
                    <span className={`pastel-circle ${card.pastel} h-12 w-12 sm:h-14 sm:w-14`}>
                      <card.icon size={24} strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block text-[15px] font-semibold">{card.label}</strong>
                      <span className="mt-0.5 block text-[13px] text-[#6B7280]">{card.detail}</span>
                    </span>
                    <ChevronRight className="shrink-0 text-[#9CA3AF]" size={20} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void openDemoLesson()}
                  disabled={loadingDemo}
                  className="flex min-h-[72px] w-full items-center gap-3 rounded-3xl border border-dashed border-[#DDD6FE] bg-[#F5F3FF] px-4 text-left transition hover:border-[#A855F7] disabled:opacity-60 sm:gap-4 sm:px-5"
                >
                  <span className="pastel-circle pastel-lavender h-12 w-12">
                    <BookOpen size={21} />
                  </span>
                  <span className="min-w-0 flex-1 text-[15px] font-semibold text-[#7C3AED]">
                    {loadingDemo ? "Preparando aula exemplo…" : "Experimentar aula exemplo"}
                  </span>
                  <ChevronRight className="shrink-0 text-[#A855F7]" size={20} />
                </button>
              </div>
            )}

            {noteFlow !== "menu" && (
              <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
                <label htmlFor="note-title" className="block text-sm font-semibold">
                  Título (opcional)
                </label>
                <input
                  id="note-title"
                  value={noteTitle}
                  onChange={(event) => setNoteTitle(event.target.value)}
                  placeholder="Adicione um título..."
                  maxLength={120}
                  className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 text-[15px] outline-none placeholder:text-[#9CA3AF] focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20"
                />

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="note-folder" className="block text-sm font-semibold">
                      Pasta
                    </label>
                    <select
                      id="note-folder"
                      value={noteFolderId ?? ""}
                      onChange={(event) => setNoteFolderId(event.target.value || null)}
                      className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 text-[15px] outline-none focus:border-[#A855F7]"
                    >
                      <option value="">Sem pasta</option>
                      {listFolders(user.id).map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          📁 {folder.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="note-language" className="block text-sm font-semibold">
                      Idioma da gravação
                    </label>
                    <select
                      id="note-language"
                      value={noteLanguage}
                      onChange={(event) => setNoteLanguage(event.target.value)}
                      className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 text-[15px] outline-none focus:border-[#A855F7]"
                    >
                      {NOTE_LANGUAGES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {noteFlow === "record" && (
                  <div className="mt-6 flex flex-col items-center text-center">
                    <button
                      type="button"
                      onClick={() => void toggleRecording()}
                      aria-label={recording ? "Parar gravação" : "Iniciar gravação"}
                      className={`flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 ${
                        recording
                          ? "bg-[#DC2626]"
                          : "bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)]"
                      }`}
                    >
                      {recording ? <CircleStop size={38} /> : <Mic2 size={38} />}
                    </button>
                    <p className="mt-5 text-lg font-semibold">
                      {recording
                        ? `Gravando · ${formatRecordingTime(recordingSeconds)}`
                        : selectedFile
                          ? "Gravação pronta"
                          : "Toque para começar a gravar"}
                    </p>
                    <p className="mt-1 max-w-sm text-sm text-[#6B7280]">
                      Grave a aula ou uma explicação e o Pineapple transforma em nota organizada.
                    </p>
                    <p className="mt-2 max-w-sm text-[13px] leading-5 text-[#6B7280]">
                      {speechSupported
                        ? "A transcrição acontece ao vivo neste navegador enquanto você grava."
                        : "Este navegador não transcreve ao vivo. Sem problema: ao salvar, o áudio é convertido e transcrito no servidor."}
                    </p>
                    {liveTranscript && (
                      <p className="mt-3 max-h-28 w-full overflow-y-auto rounded-2xl bg-[#F3F4F8] p-3 text-left text-sm leading-6 text-[#374151]">
                        {liveTranscript}
                      </p>
                    )}
                    {selectedFile && !recording && (
                      <Button
                        className="mt-6 min-h-12 w-full"
                        onClick={() => void saveMaterial()}
                        disabled={uploadingMaterial}
                      >
                        {uploadingMaterial ? uploadLabel : "Criar nota da gravação"}
                      </Button>
                    )}
                    <div className="mt-6 w-full text-left">
                      <label htmlFor="mic-device" className="block text-sm font-semibold">
                        Dispositivo de gravação
                      </label>
                      <select
                        id="mic-device"
                        value={micDeviceId}
                        onChange={(event) => setMicDeviceId(event.target.value)}
                        disabled={recording}
                        className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 text-[15px] outline-none focus:border-[#A855F7] disabled:opacity-50"
                      >
                        <option value="">Microfone padrão do aparelho</option>
                        {micDevices
                          .filter((device) => device.deviceId && device.deviceId !== "default")
                          .map((device, index) => (
                            <option key={device.deviceId} value={device.deviceId}>
                              {device.label || `Microfone ${index + 1}`}
                            </option>
                          ))}
                      </select>
                      {micDevices.length === 0 && (
                        <p className="mt-1.5 text-[13px] text-[#6B7280]">
                          Os microfones aparecem aqui depois que você permite o acesso na primeira
                          gravação.
                        </p>
                      )}
                    </div>
                    <p className="mt-6 text-center text-xs leading-5 text-[#9CA3AF]">
                      Ao gravar, você confirma que tem permissão para gravar de acordo com nossa{" "}
                      <a href="/privacidade" className="font-medium text-[#7C3AED] underline">
                        Política de Privacidade
                      </a>{" "}
                      e nossos{" "}
                      <a href="/termos" className="font-medium text-[#7C3AED] underline">
                        Termos de Uso
                      </a>
                      .
                    </p>
                  </div>
                )}

                {noteFlow === "audio" && (
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() =>
                        toast.info(
                          "No Gravador do celular, abra a gravação, toque em Compartilhar e salve o arquivo. Depois selecione esse arquivo aqui em Arquivo de áudio.",
                          { duration: 8000 },
                        )
                      }
                      className="mb-4 flex h-12 w-full items-center justify-between rounded-full border border-[#E5E7EB] bg-white px-5 text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE]"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-left">
                        <CircleHelp size={18} className="shrink-0 text-[#7C3AED]" /> Como importar
                        do Gravador
                      </span>
                      <ChevronRight size={18} className="shrink-0 text-[#9CA3AF]" />
                    </button>
                    <label className="block text-sm font-semibold">Arquivo de áudio</label>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedType("Gravar áudio");
                        if (fileRef.current) {
                          fileRef.current.accept = "audio/*";
                          fileRef.current.click();
                        }
                      }}
                      className="mt-2 flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[#DDD6FE] bg-[#F5F3FF] px-5 py-6 text-center transition hover:border-[#A855F7]"
                    >
                      <span className="pastel-circle pastel-mint h-12 w-12">
                        <AudioLines size={21} />
                      </span>
                      <span className="max-w-full truncate text-[15px] font-medium">
                        {selectedFile?.name ?? "Selecionar arquivo de áudio"}
                      </span>
                      <span className="text-[13px] text-[#6B7280]">
                        MP3, M4A, WAV, OGG, OPUS ou FLAC · converte e transcreve · até 1 hora
                      </span>
                    </button>
                    <Button
                      className="mt-6 min-h-12 w-full disabled:bg-[#EDE9FE] disabled:bg-none disabled:text-[#A78BFA] disabled:opacity-100"
                      onClick={() => void saveMaterial()}
                      disabled={!selectedFile || uploadingMaterial}
                    >
                      {uploadingMaterial ? uploadLabel : "Criar nota"}
                    </Button>
                  </div>
                )}

                {noteFlow === "document" && (
                  <div className="mt-6">
                    <div
                      className="grid grid-cols-2 rounded-full bg-[#ECEEF2] p-1"
                      role="tablist"
                      aria-label="Tipo de conteúdo"
                    >
                      {(
                        [
                          ["document", "Documento"],
                          ["text", "Texto"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          role="tab"
                          aria-selected={docTab === value}
                          onClick={() => setDocTab(value)}
                          className={`h-11 rounded-full text-sm font-semibold transition ${
                            docTab === value
                              ? "bg-white text-[#111827] shadow-sm"
                              : "text-[#6B7280] hover:text-[#111827]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {docTab === "document" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedType("Documento");
                            if (fileRef.current) {
                              fileRef.current.accept = ".pdf,.doc,.docx,.ppt,.pptx,.txt,.md";
                              fileRef.current.click();
                            }
                          }}
                          className="mt-4 flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[#DDD6FE] bg-[#F5F3FF] px-5 py-6 text-center transition hover:border-[#A855F7]"
                        >
                          <span className="pastel-circle pastel-yellow h-12 w-12">
                            <FileUp size={21} />
                          </span>
                          <span className="max-w-full truncate text-[15px] font-medium">
                            {selectedFile?.name ?? "Selecionar documento"}
                          </span>
                          <span className="text-[13px] text-[#6B7280]">
                            PDF, DOC, DOCX, PPT, PPTX, TXT ou MD · até 200 MB
                          </span>
                        </button>
                        <Button
                          className="mt-6 min-h-12 w-full disabled:bg-[#EDE9FE] disabled:bg-none disabled:text-[#A78BFA] disabled:opacity-100"
                          onClick={() => void saveMaterial()}
                          disabled={!selectedFile || uploadingMaterial}
                        >
                          {uploadingMaterial ? uploadLabel : "Criar nota"}
                        </Button>
                      </>
                    ) : (
                      <>
                        <label htmlFor="note-text" className="mt-4 block text-sm font-semibold">
                          Seu texto
                        </label>
                        <textarea
                          id="note-text"
                          value={noteText}
                          onChange={(event) => setNoteText(event.target.value)}
                          placeholder="Cole ou digite seu texto aqui..."
                          rows={8}
                          className="mt-2 w-full resize-y rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 text-[15px] leading-6 outline-none placeholder:text-[#9CA3AF] focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20"
                        />
                        <Button
                          className="mt-4 min-h-12 w-full disabled:bg-[#EDE9FE] disabled:bg-none disabled:text-[#A78BFA] disabled:opacity-100"
                          onClick={() => void saveTextMaterial()}
                          disabled={!noteText.trim() || uploadingMaterial}
                        >
                          {uploadingMaterial ? "Criando..." : "Criar nota"}
                        </Button>
                      </>
                    )}
                  </div>
                )}

                {noteFlow === "link" && (
                  <div className="mt-6">
                    <label htmlFor="note-link" className="block text-sm font-semibold">
                      Link da web
                    </label>
                    <input
                      id="note-link"
                      value={sourceUrl}
                      onChange={(event) => setSourceUrl(event.target.value)}
                      placeholder="https://exemplo.com/artigo-da-aula"
                      inputMode="url"
                      autoComplete="url"
                      className="mt-2 h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 text-[15px] outline-none placeholder:text-[#9CA3AF] focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20"
                    />
                    <p className="mt-2 text-[13px] text-[#6B7280]">
                      Funciona com páginas e artigos da web, como YouTube e TikTok quando o conteúdo
                      está acessível.
                    </p>
                    <Button
                      className="mt-6 min-h-12 w-full disabled:bg-[#EDE9FE] disabled:bg-none disabled:text-[#A78BFA] disabled:opacity-100"
                      onClick={() => void saveUrlMaterial()}
                      disabled={uploadingMaterial || !sourceUrl.trim()}
                    >
                      {uploadingMaterial ? "Adicionando..." : "Criar nota"}
                    </Button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setNoteFlow("menu")}
                  className="mt-6 flex h-11 w-full items-center justify-center gap-1 rounded-full text-sm font-semibold text-[#7C3AED] transition hover:bg-[#F5F3FF]"
                >
                  Mais opções de nota <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <Dialog
        open={profileOpen}
        onOpenChange={(open) => {
          setProfileOpen(open);
          if (!open) setProfileStep("profile");
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl p-5 sm:w-[calc(100%-2rem)] sm:max-w-md sm:p-6">
          {profileStep === "profile" ? (
            <>
              <DialogHeader>
                <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-lg bg-violet-soft text-brand-violet">
                  <UserRound size={21} />
                </div>
                <DialogTitle>Seu perfil acadêmico</DialogTitle>
                <DialogDescription>
                  Mantenha seus dados atualizados para personalizar seus estudos.
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-lg bg-green-soft p-3 text-sm text-green-strong">
                <div className="flex items-center justify-between gap-3">
                  <strong className="block">E-mail confirmado</strong>
                  {profile?.role === "admin" && (
                    <span className="shrink-0 rounded-full bg-brand-violet px-2.5 py-1 text-[11px] font-bold text-brand-violet-foreground">
                      Administrador
                    </span>
                  )}
                </div>
                <span className="break-all text-xs">{user.email}</span>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigate({ to: "/admin" })}
                  className="flex w-full items-center justify-between rounded-xl border border-violet-border bg-violet-soft p-4 text-left transition hover:bg-violet-soft/70"
                >
                  <span>
                    <strong className="block text-brand-violet">Central de administração</strong>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Acessos, domínios institucionais e saúde da plataforma.
                    </span>
                  </span>
                  <ArrowRight className="shrink-0 text-brand-violet" size={19} />
                </button>
              )}
              <form onSubmit={saveProfile} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="display_name">Nome completo</Label>
                  <Input
                    id="display_name"
                    name="display_name"
                    defaultValue={profile?.display_name ?? displayName}
                    maxLength={80}
                    required
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="institution">Instituição</Label>
                  <Input
                    id="institution"
                    name="institution"
                    defaultValue={profile?.institution ?? ""}
                    maxLength={120}
                    placeholder="Sua faculdade ou escola"
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="course">Curso</Label>
                  <Input
                    id="course"
                    name="course"
                    defaultValue={profile?.course ?? ""}
                    maxLength={120}
                    placeholder="Seu curso"
                    className="h-11"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={savingProfile}>
                  <Save size={17} />
                  {savingProfile ? "Salvando..." : "Salvar perfil"}
                </Button>
              </form>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setProfileStep("password")}
              >
                <KeyRound size={17} />
                Alterar senha
              </Button>
              <Button
                variant="ghost"
                className="w-full text-destructive hover:text-destructive"
                onClick={handleSignOut}
              >
                <LogOut size={17} />
                Sair da conta
              </Button>
            </>
          ) : (
            <>
              <DialogHeader>
                <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-lg bg-violet-soft text-brand-violet">
                  <KeyRound size={21} />
                </div>
                <DialogTitle>Alterar senha</DialogTitle>
                <DialogDescription>
                  Por segurança, informe sua senha atual antes de definir uma nova.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={changePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="current_password">Senha atual</Label>
                  <Input
                    id="current_password"
                    name="current_password"
                    type="password"
                    autoComplete="current-password"
                    maxLength={72}
                    required
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new_password">Nova senha</Label>
                  <Input
                    id="new_password"
                    name="new_password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmation">Confirmar nova senha</Label>
                  <Input
                    id="confirmation"
                    name="confirmation"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                    className="h-11"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={savingPassword}>
                  {savingPassword ? "Validando..." : "Alterar senha"}
                </Button>
              </form>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => setProfileStep("profile")}
              >
                Voltar ao perfil
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
