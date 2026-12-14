import { useNavigate, useRouterState } from "@tanstack/react-router";
import { GraduationCap, Home, Library, Plus, UserRound } from "lucide-react";

type Tab = {
  label: string;
  icon: typeof Home;
  to: "/dashboard" | "/library" | "/study" | "/settings";
};

const tabs: Tab[] = [
  { label: "Início", icon: Home, to: "/dashboard" },
  { label: "Notas", icon: Library, to: "/library" },
  { label: "Estudar", icon: GraduationCap, to: "/study" },
  { label: "Ajustes", icon: UserRound, to: "/settings" },
];

export function AppBottomNav({
  onCreate,
  untilLg = false,
}: {
  onCreate?: () => void;
  untilLg?: boolean;
}) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const go = (tab: Tab) => {
    if (pathname === tab.to) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    void navigate({ to: tab.to });
  };

  const create = () => {
    if (onCreate) {
      onCreate();
      return;
    }
    void navigate({ to: "/dashboard", search: { novo: true } });
  };

  return (
    <nav
      className={`fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] ${untilLg ? "lg:hidden" : "md:hidden"}`}
      aria-label="Navegação principal"
    >
      <div className="mx-auto flex max-w-md items-end gap-2 px-[max(0.75rem,env(safe-area-inset-left))] pb-3">
        <div className="flex min-w-0 flex-1 items-center gap-1 rounded-full border border-[#E5E7EB] bg-white/95 p-1.5 shadow-[0_8px_30px_rgb(17_24_39/0.12)] backdrop-blur">
          {tabs.slice(0, 2).map((tab) => (
            <TabButton
              key={tab.to}
              tab={tab}
              active={pathname === tab.to}
              onSelect={() => go(tab)}
            />
          ))}

          {tabs.slice(2).map((tab) => (
            <TabButton
              key={tab.to}
              tab={tab}
              active={pathname === tab.to}
              onSelect={() => go(tab)}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={create}
          aria-label="Criar nova nota"
          className="flex h-14 shrink-0 items-center gap-1.5 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 text-sm font-bold text-white shadow-[0_10px_24px_rgba(124,58,237,0.4)] transition-transform duration-150 active:scale-90"
        >
          <Plus size={22} strokeWidth={2.6} />
          <span className="hidden min-[400px]:inline">Nova nota</span>
        </button>
      </div>
    </nav>
  );
}

function TabButton({ tab, active, onSelect }: { tab: Tab; active: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[11px] transition-all duration-150 active:scale-90 ${
        active
          ? "bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] font-bold text-white shadow-[0_6px_16px_rgba(124,58,237,0.35)]"
          : "font-medium text-[#6B7280]"
      }`}
    >
      <tab.icon size={20} strokeWidth={active ? 2.5 : 2} />
      {tab.label}
    </button>
  );
}
