import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AudioLines,
  Bell,
  ChevronRight,
  CircleHelp,
  Ear,
  FileText,
  KeyRound,
  Languages,
  Library,
  Loader2,
  LogOut,
  Mic2,
  Shield,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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

const pastelTones = {
  lavender: "pastel-lavender",
  pink: "pastel-pink",
  yellow: "pastel-yellow",
  mint: "pastel-mint",
  peach: "pastel-peach",
  blue: "pastel-blue",
} as const;

function Row({
  icon: Icon,
  label,
  detail,
  onClick,
  danger = false,
  tone = "lavender",
}: {
  icon: typeof Bell;
  label: string;
  detail?: string;
  onClick?: () => void;
  danger?: boolean;
  tone?: keyof typeof pastelTones;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[68px] w-full items-center gap-3 border-b border-[#E5E7EB] px-4 py-3 text-left transition last:border-b-0 hover:bg-[#F9FAFB] sm:gap-4 sm:px-5 ${
        danger ? "text-[#DC2626]" : "text-[#111827]"
      }`}
    >
      <span
        className={`pastel-circle h-11 w-11 ${pastelTones[tone]} ${danger ? "text-[#DC2626]" : ""}`}
      >
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[15px] font-medium">{label}</span>
        {detail && <span className="block break-words text-[13px] text-[#6B7280]">{detail}</span>}
      </span>
      <ChevronRight className="shrink-0 text-[#9CA3AF]" size={19} />
    </button>
  );
}

function Toggle({
  icon: Icon,
  tone = "lavender",
  label,
  detail,
  checked,
  onChange,
}: {
  icon: typeof Bell;
  tone?: keyof typeof pastelTones;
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
      className="flex min-h-[68px] w-full items-center gap-3 border-b border-[#E5E7EB] px-4 py-3 text-left transition last:border-b-0 hover:bg-[#F9FAFB] sm:gap-4 sm:px-5"
    >
      <span className={`pastel-circle h-11 w-11 ${pastelTones[tone]}`}>
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[15px] font-medium">{label}</span>
        <span className="block break-words text-[13px] text-[#6B7280]">{detail}</span>
      </span>
      <span
        className={`relative h-8 w-14 shrink-0 rounded-full transition ${
          checked ? "bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)]" : "bg-[#E5E7EB]"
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
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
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

  function openPasswordDialog() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordOpen(true);
  }

  function closePasswordDialog() {
    if (changingPassword) return;
    setPasswordOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changingPassword) return;
    if (!user.email) {
      toast.error("Sua conta não tem e-mail para confirmar a senha atual.");
      return;
    }
    if (!currentPassword) {
      toast.error("Digite sua senha atual.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("A nova senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("A confirmação não confere com a nova senha.");
      return;
    }
    if (newPassword === currentPassword) {
      toast.error("A nova senha precisa ser diferente da atual.");
      return;
    }
    setChangingPassword(true);
    try {
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (reauthError) {
        toast.error(
          reauthError.message.toLowerCase().includes("invalid")
            ? "Senha atual incorreta. Confira e tente de novo."
            : "Não foi possível confirmar sua senha atual. Tente novamente.",
        );
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) {
        toast.error(
          updateError.message.toLowerCase().includes("password")
            ? "Não foi possível trocar a senha. Use pelo menos 8 caracteres e tente de novo."
            : "Não foi possível trocar a senha agora. Tente novamente.",
        );
        return;
      }
      setPasswordOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Senha alterada com sucesso.");
    } catch {
      toast.error("Não foi possível trocar a senha. Verifique sua conexão e tente de novo.");
    } finally {
      setChangingPassword(false);
    }
  }

  const updatePrefs = (patch: Partial<typeof prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    setRecordingPrefs(user.id, next);
  };

  return (
    <AppShell active="configuracoes">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="break-words text-2xl font-semibold tracking-tight">Configurações</h1>

        <section className="mt-6 min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-6">
          <div className="flex items-center gap-3 sm:gap-4">
            <img
              src="/pineapple-note-app-icon.png"
              alt=""
              className="h-12 w-12 shrink-0 rounded-full border border-[#DDD6FE] object-cover sm:h-14 sm:w-14"
            />
            <div className="min-w-0 flex-1">
              <p className="break-words text-lg font-semibold">
                {displayName ||
                  (typeof user.user_metadata["full_name"] === "string"
                    ? user.user_metadata["full_name"]
                    : "Sua conta")}
              </p>
              <p className="break-all text-sm text-[#6B7280]">{user.email}</p>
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
          <div className="flex min-h-[68px] flex-wrap items-center gap-3 border-b border-[#E5E7EB] px-4 py-3 sm:gap-4 sm:px-5">
            <span className="pastel-circle pastel-blue h-11 w-11">
              <Languages size={20} />
            </span>
            <label htmlFor="default-language" className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">Idioma das notas</span>
              <span className="block text-[13px] text-[#6B7280]">
                Padrão ao gravar e transcrever
              </span>
            </label>
            <select
              id="default-language"
              value={language}
              onChange={(event) => {
                setLanguage(event.target.value);
                setDefaultLanguage(user.id, event.target.value);
                toast.success("Idioma padrão salvo neste aparelho.");
              }}
              className="h-11 w-full min-w-0 rounded-full border border-[#E5E7EB] bg-white px-3 text-base font-medium outline-none focus:border-[#A855F7] sm:w-auto sm:max-w-[46%] sm:shrink-0 sm:text-sm"
            >
              {NOTE_LANGUAGES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <Row
            tone="mint"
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
            icon={Ear}
            tone="peach"
            label="Redução de eco"
            detail="Melhora a gravação em salas com reverberação"
            checked={prefs.echoCancellation}
            onChange={(value) => updatePrefs({ echoCancellation: value })}
          />
          <Toggle
            icon={AudioLines}
            tone="blue"
            label="Redução de ruído"
            detail="Diminui barulhos de fundo na gravação"
            checked={prefs.noiseSuppression}
            onChange={(value) => updatePrefs({ noiseSuppression: value })}
          />
          <Row
            tone="yellow"
            icon={Bell}
            label={`Notificações neste aparelho: ${notifications ? "ativadas" : "desativadas"}`}
            detail="Avisos do navegador, sem e-mail extra"
            onClick={() => void toggleNotifications()}
          />
          <Row
            tone="pink"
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
            tone="lavender"
            icon={CircleHelp}
            label="Suporte e perguntas frequentes"
            onClick={() => navigate({ to: "/support" })}
          />
          <Row
            tone="blue"
            icon={FileText}
            label="Termos de serviço"
            onClick={() => navigate({ to: "/termos" })}
          />
          <Row
            tone="mint"
            icon={Shield}
            label="Política de Privacidade"
            onClick={() => navigate({ to: "/privacidade" })}
          />
          <Row
            tone="yellow"
            icon={KeyRound}
            label="Alterar senha"
            detail="Troque a senha da sua conta"
            onClick={openPasswordDialog}
          />
          <Row icon={LogOut} label="Sair" danger tone="pink" onClick={() => void signOut()} />
        </section>

        <p className="mt-8 text-center text-xs text-[#9CA3AF]">
          Pineapple Note · Desenvolvido pela Decode Analytics
        </p>
      </div>

      {passwordOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-title"
          onClick={closePasswordDialog}
        >
          <form
            onSubmit={(event) => void changePassword(event)}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[calc(100dvh-1rem)] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl sm:p-6 sm:pb-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="change-password-title" className="break-words text-xl font-semibold">
                  Alterar senha
                </h2>
                <p className="mt-1 break-words text-sm leading-6 text-[#6B7280]">
                  Confirme sua senha atual e escolha uma nova senha com pelo menos 8 caracteres.
                </p>
              </div>
              <button
                type="button"
                onClick={closePasswordDialog}
                disabled={changingPassword}
                aria-label="Fechar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] transition hover:bg-[#F9FAFB] disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="current-password" className="text-sm font-semibold">
                  Senha atual
                </label>
                <input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  disabled={changingPassword}
                  className="mt-1.5 h-12 w-full min-w-0 rounded-2xl border border-[#E5E7EB] bg-white px-4 text-base outline-none transition focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20 disabled:opacity-60"
                />
              </div>
              <div>
                <label htmlFor="new-password" className="text-sm font-semibold">
                  Nova senha
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  disabled={changingPassword}
                  className="mt-1.5 h-12 w-full min-w-0 rounded-2xl border border-[#E5E7EB] bg-white px-4 text-base outline-none transition focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20 disabled:opacity-60"
                />
                <p className="mt-1 text-xs text-[#6B7280]">Pelo menos 8 caracteres.</p>
              </div>
              <div>
                <label htmlFor="confirm-password" className="text-sm font-semibold">
                  Confirmar nova senha
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  disabled={changingPassword}
                  className="mt-1.5 h-12 w-full min-w-0 rounded-2xl border border-[#E5E7EB] bg-white px-4 text-base outline-none transition focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20 disabled:opacity-60"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closePasswordDialog}
                disabled={changingPassword}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-[#E5E7EB] bg-white px-5 text-sm font-semibold transition hover:bg-[#F9FAFB] disabled:opacity-50 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={changingPassword}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 sm:w-auto"
              >
                {changingPassword && <Loader2 className="animate-spin" size={17} />}
                {changingPassword ? "Alterando…" : "Alterar senha"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
