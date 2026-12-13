import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  ChevronRight,
  CircleHelp,
  FileText,
  Languages,
  Library,
  LogOut,
  Mic2,
  Shield,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { NOTE_LANGUAGES } from "@/lib/languages";
import {
  defaultLanguage,
  recordingPrefs,
  setDefaultLanguage,
  setRecordingPrefs,
} from "@/lib/note-folders";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Configurações — Pineapple Note" }] }),
  component: SettingsPage,
});

function Row({
  icon: Icon,
  label,
  detail,
  onClick,
  danger = false,
}: {
  icon: typeof Bell;
  label: string;
  detail?: string;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[68px] w-full items-center gap-4 border-b border-[#E5E7EB] px-5 text-left transition last:border-b-0 hover:bg-[#F9FAFB] ${
        danger ? "text-[#DC2626]" : "text-[#111827]"
      }`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8]">
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{label}</span>
        {detail && <span className="block truncate text-[13px] text-[#6B7280]">{detail}</span>}
      </span>
      <ChevronRight className="shrink-0 text-[#9CA3AF]" size={19} />
    </button>
  );
}

function Toggle({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-[68px] w-full items-center gap-4 border-b border-[#E5E7EB] px-5 text-left transition last:border-b-0 hover:bg-[#F9FAFB]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{label}</span>
        <span className="block text-[13px] text-[#6B7280]">{detail}</span>
      </span>
      <span
        className={`relative h-8 w-14 shrink-0 rounded-full transition ${
          checked ? "bg-[#A855F7]" : "bg-[#E5E7EB]"
        }`}
      >
        <span
          className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
            checked ? "left-7" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [notesCount, setNotesCount] = useState<number | null>(null);
  const [language, setLanguage] = useState(() => defaultLanguage(user.id));
  const [prefs, setPrefs] = useState(() => recordingPrefs(user.id));
  const [notifications, setNotifications] = useState(
    () =>
      localStorage.getItem("pineapple-notifications") === "on" &&
      "Notification" in window &&
      Notification.permission === "granted",
  );

  useEffect(() => {
    localStorage.setItem("pineapple-notifications", notifications ? "on" : "off");
  }, [notifications]);

  useEffect(() => {
    void Promise.all([
      supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle(),
      supabase
        .from("study_materials")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]).then(([profileResult, countResult]) => {
      if (profileResult.data?.display_name) setDisplayName(profileResult.data.display_name);
      setNotesCount(countResult.count ?? null);
    });
  }, [user.id]);

  async function toggleNotifications() {
    if (notifications) {
      setNotifications(false);
      return;
    }
    if (!("Notification" in window)) {
      toast.error("Este navegador não suporta notificações.");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      toast.error("Permissão de notificação negada no navegador.");
      return;
    }
    setNotifications(true);
    try {
      new Notification("Pineapple Note", { body: "Notificações ativadas neste aparelho." });
    } catch {
      toast.success("Notificações ativadas neste aparelho.");
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Não foi possível sair agora. Tente novamente.");
      return;
    }
    navigate({ to: "/auth", replace: true });
  }

  const updatePrefs = (patch: Partial<typeof prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    setRecordingPrefs(user.id, next);
  };

  return (
    <AppShell active="configuracoes">
      <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>

      <section className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-2xl">
            🍍
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">
              {displayName ||
                (typeof user.user_metadata["full_name"] === "string"
                  ? user.user_metadata["full_name"]
                  : "Sua conta")}
            </p>
            <p className="truncate text-sm text-[#6B7280]">{user.email}</p>
            <p className="mt-0.5 text-[13px] text-[#6B7280]">
              {notesCount === null
                ? "Carregando suas notas…"
                : notesCount === 1
                  ? "1 nota na sua conta"
                  : `${notesCount} notas na sua conta`}
            </p>
          </div>
        </div>
      </section>

      <h2 className="mb-2 mt-8 text-sm font-semibold uppercase tracking-wide text-[#6B7280]">
        Notas
      </h2>
      <section className="overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white">
        <div className="flex min-h-[68px] items-center gap-4 border-b border-[#E5E7EB] px-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F4F8]">
            <Languages size={20} />
          </span>
          <label htmlFor="default-language" className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Idioma das notas</span>
            <span className="block text-[13px] text-[#6B7280]">Padrão ao gravar e transcrever</span>
          </label>
          <select
            id="default-language"
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value);
              setDefaultLanguage(user.id, event.target.value);
              toast.success("Idioma padrão salvo neste aparelho.");
            }}
            className="h-11 max-w-[46%] shrink-0 rounded-full border border-[#E5E7EB] bg-[#F3F4F8] px-3 text-sm font-medium outline-none focus:border-[#A855F7]"
          >
            {NOTE_LANGUAGES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <Row
          icon={Library}
          label="Gravações e materiais"
          detail="Ver todas as suas notas na biblioteca"
          onClick={() => navigate({ to: "/library" })}
        />
      </section>

      <h2 className="mb-2 mt-8 text-sm font-semibold uppercase tracking-wide text-[#6B7280]">
        Gravação e avisos
      </h2>
      <section className="overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white">
        <Toggle
          label="Redução de eco"
          detail="Melhora a gravação em salas com reverberação"
          checked={prefs.echoCancellation}
          onChange={(value) => updatePrefs({ echoCancellation: value })}
        />
        <Toggle
          label="Redução de ruído"
          detail="Diminui barulhos de fundo na gravação"
          checked={prefs.noiseSuppression}
          onChange={(value) => updatePrefs({ noiseSuppression: value })}
        />
        <Row
          icon={Bell}
          label={`Notificações neste aparelho: ${notifications ? "ativadas" : "desativadas"}`}
          detail="Avisos do navegador, sem e-mail extra"
          onClick={() => void toggleNotifications()}
        />
        <Row
          icon={Mic2}
          label="Testar microfone"
          detail="Abre a gravação de uma nova nota"
          onClick={() => navigate({ to: "/dashboard", search: { novo: true } })}
        />
      </section>

      <h2 className="mb-2 mt-8 text-sm font-semibold uppercase tracking-wide text-[#6B7280]">
        Ajuda e conta
      </h2>
      <section className="overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white">
        <Row
          icon={CircleHelp}
          label="Suporte e perguntas frequentes"
          onClick={() => navigate({ to: "/support" })}
        />
        <Row
          icon={FileText}
          label="Termos de serviço"
          onClick={() => navigate({ to: "/termos" })}
        />
        <Row
          icon={Shield}
          label="Política de Privacidade"
          onClick={() => navigate({ to: "/privacidade" })}
        />
        <Row icon={LogOut} label="Sair" danger onClick={() => void signOut()} />
      </section>

      <p className="mt-8 text-center text-xs text-[#9CA3AF]">
        Pineapple Note · Desenvolvido pela Decode Analytics
      </p>
    </AppShell>
  );
}
