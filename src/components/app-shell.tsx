import { useNavigate } from "@tanstack/react-router";
import { CircleHelp, Home, Plus, Settings } from "lucide-react";
import type { ReactNode } from "react";

import { AppBottomNav } from "@/components/app-bottom-nav";

export type ShellSection = "inicio" | "suporte" | "configuracoes";

const sideItems: {
  id: ShellSection;
  label: string;
  icon: typeof Home;
  to: "/dashboard" | "/settings";
}[] = [
  { id: "inicio", label: "Início", icon: Home, to: "/dashboard" },
  // Suporte abre Configurações, onde fica a Central de Ajuda existente.
  { id: "suporte", label: "Suporte", icon: CircleHelp, to: "/settings" },
  { id: "configuracoes", label: "Configurações", icon: Settings, to: "/settings" },
];

/**
 * Casca visual das telas logadas no padrão da referência: fundo cinza-azulado
 * claro, topo com logo e ação pill roxa, sidebar enxuta de 3 itens no desktop
 * e navegação inferior no mobile.
 */
export function AppShell({
  active,
  topAction,
  onCreate,
  children,
}: {
  active: ShellSection;
  topAction?: ReactNode;
  onCreate?: () => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] text-[#111827]">
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-16 max-w-[1344px] items-center gap-3 px-4 sm:px-6">
          <a
            href="/dashboard"
            className="mr-auto flex items-center gap-2.5"
            aria-label="Pineapple Note — início"
          >
            <img
              src="/pineapple-note-app-icon.png"
              alt=""
              className="h-10 w-10 rounded-full object-cover"
            />
            <span className="text-[17px] font-bold tracking-tight">Pineapple Note</span>
          </a>
          {topAction ?? (
            <button
              type="button"
              onClick={() =>
                onCreate ? onCreate() : void navigate({ to: "/dashboard", search: { novo: true } })
              }
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <Plus size={17} /> Nova nota
            </button>
          )}
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1344px] items-start">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-[220px] shrink-0 flex-col gap-1 px-4 py-6 lg:flex">
          <nav className="space-y-1" aria-label="Navegação principal">
            {sideItems.map((item) => {
              const isActive = item.id === active;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => void navigate({ to: item.to })}
                  className={`flex w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left text-[15px] transition hover:bg-white ${
                    isActive ? "font-semibold text-[#111827]" : "font-medium text-[#374151]"
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${
                      isActive
                        ? "border-[#DDD6FE] bg-[#EDE9FE] text-[#7C3AED]"
                        : "border-[#E5E7EB] bg-white text-[#6B7280]"
                    }`}
                  >
                    <item.icon size={21} strokeWidth={isActive ? 2.3 : 2} />
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-44 pt-6 sm:px-6 lg:pb-36 lg:pt-8">{children}</main>
      </div>

      <AppBottomNav {...(onCreate ? { onCreate } : {})} />
    </div>
  );
}
