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
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E7EB] bg-white pb-[env(safe-area-inset-bottom)] ${untilLg ? "lg:hidden" : "md:hidden"}`}
      aria-label="Navegação principal"
    >
      <div className="mx-auto flex h-[4.5rem] max-w-md items-center justify-between pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
        {tabs.slice(0, 2).map((tab) => (
          <TabButton key={tab.to} tab={tab} active={pathname === tab.to} onSelect={() => go(tab)} />
        ))}

        <button
          type="button"
          onClick={create}
          aria-label="Criar nova nota"
          className="-mt-9 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white shadow-[0_8px_20px_rgba(124,58,237,0.35)] ring-[6px] ring-[#F3F4F8] transition-transform duration-150 active:scale-90"
        >
          <Plus size={30} strokeWidth={2.6} />
        </button>

        {tabs.slice(2).map((tab) => (
          <TabButton key={tab.to} tab={tab} active={pathname === tab.to} onSelect={() => go(tab)} />
        ))}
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
      className={`flex min-h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] transition-all duration-150 active:scale-90 ${
        active ? "font-bold text-[#7C3AED]" : "font-medium text-[#6B7280]"
      }`}
    >
      <span
        className={`flex h-8 w-12 items-center justify-center rounded-full border transition-colors ${
          active ? "border-[#DDD6FE] bg-[#EDE9FE]" : "border-transparent"
        }`}
      >
        <tab.icon size={21} strokeWidth={active ? 2.5 : 2} />
      </span>
      {tab.label}
    </button>
  );
}
