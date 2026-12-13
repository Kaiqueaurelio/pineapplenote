import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Bell, ChevronRight, CircleHelp, LogOut, Monitor, Shield, Volume2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { AppBottomNav } from "@/components/app-bottom-nav";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Configurações — Pineapple Note" }] }),
  component: SettingsPage,
});

function Row({
  icon: Icon,
  label,
  onClick,
  danger = false,
}: {
  icon: typeof Bell;
  label: string;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[72px] w-full items-center gap-4 border-b border-[#e5e5ea] px-5 text-left last:border-b-0 active:bg-[#f2f2f7] ${danger ? "text-[#ff453a]" : "text-black"}`}
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${danger ? "bg-[#f2f2f7]" : "bg-[#f2f2f7]"}`}
      >
        <Icon size={22} strokeWidth={2} />
      </span>
      <span className="flex-1 text-[17px] font-medium tracking-[-0.2px]">{label}</span>
      <ChevronRight className="shrink-0 text-[#8e8e93]" size={22} strokeWidth={2.2} />
    </button>
  );
}

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState(
    () =>
      localStorage.getItem("pineapple-notifications") === "on" &&
      "Notification" in window &&
      Notification.permission === "granted",
  );
  const [dialog, setDialog] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem("pineapple-notifications", notifications ? "on" : "off");
  }, [notifications]);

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

  return (
    <div className="min-h-[100dvh] bg-[#f2f2f7] text-black">
      <header className="sticky top-0 z-30 border-b border-[#d8d8dd] bg-[#f2f2f7]">
        <div className="mx-auto flex h-[74px] max-w-3xl items-center px-4">
          <div className="h-11 w-11" aria-hidden="true" />
          <h1 className="flex-1 text-center text-[22px] font-bold tracking-[-0.5px]">
            Configurações
          </h1>
          <button
            type="button"
            onClick={() => navigate({ to: "/dashboard" })}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d8d8dd] bg-[#f8f8fa]"
            aria-label="Fechar"
          >
            <X size={25} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-28 pt-0 sm:px-6">
        <section className="overflow-hidden rounded-[28px] bg-white">
          <Row icon={CircleHelp} label="Central de Ajuda" onClick={() => setDialog("help")} />
        </section>

        <h2 className="mb-2 mt-16 text-[32px] font-bold tracking-[-1px]">Conta</h2>
        <p className="mb-8 text-[17px]">{user.email}</p>

        <section className="overflow-hidden rounded-[28px] bg-white">
          <Row
            icon={Volume2}
            label="Gravações e materiais"
            onClick={() => navigate({ to: "/library" })}
          />
          <Row
            icon={Bell}
            label={"Notificações neste aparelho: " + (notifications ? "ativadas" : "desativadas")}
            onClick={() => void toggleNotifications()}
          />
          <Row
            icon={Monitor}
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

        <div className="mt-8 text-center text-xs text-[#8e8e93]">
          Pineapple Note · Desenvolvido pela Decode Analytics
        </div>
      </main>

      <AppBottomNav />

      {dialog && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-3 sm:items-center">
          <div className="w-full max-w-lg rounded-[28px] bg-[#f2f2f7] p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-2xl font-bold">"Central de Ajuda"</h3>
              <button
                type="button"
                onClick={() => setDialog(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white"
              >
                <X size={20} />
              </button>
            </div>
            <p className="mt-4 text-[15px] leading-7 text-[#636366]">
              {
                "Para gravar: no painel, toque em Gravar áudio, permita o microfone e pare ao terminar. Ao salvar, a transcrição começa sozinha. Para arquivo ou link: escolha o tipo, envie e aguarde o status ficar pronto. Se um material falhar, abra ele e toque em Tentar novamente. Grave só com permissão de quem está falando."
              }
            </p>
            <button
              type="button"
              onClick={() => setDialog(null)}
              className="mt-6 min-h-12 w-full rounded-full bg-black px-5 font-bold text-white"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
