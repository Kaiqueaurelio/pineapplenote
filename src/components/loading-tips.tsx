import { useEffect, useState } from "react";
import { MascotLoading } from "@/components/mascot-loading";
import { STUDY_TIPS } from "@/lib/study-tools";

/** Loading com dicas de estudo rotativas (padrão Coconote). */
export function LoadingTips({ text }: { text: string }) {
  const [tipIndex, setTipIndex] = useState(() => Math.floor(Math.random() * STUDY_TIPS.length));
  useEffect(() => {
    const timer = window.setInterval(
      () => setTipIndex((value) => (value + 1) % STUDY_TIPS.length),
      4000,
    );
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
      <MascotLoading text={text} />
      <p key={tipIndex} className="max-w-sm break-words px-4 text-sm leading-6 text-[#6B7280]">
        {STUDY_TIPS[tipIndex]}
      </p>
    </div>
  );
}
