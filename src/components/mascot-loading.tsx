/** Loading com o mascote 🍍 animado, no padrão da referência. */
export function MascotLoading({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center" role="status">
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-[#ECEAF2] border-t-[#6B6395]" />
        <span className="animate-bounce text-6xl" aria-hidden="true">
          🍍
        </span>
      </div>
      <p className="mt-5 text-lg font-semibold text-[#111827]">{text}</p>
      <p className="mt-1 text-sm text-[#6B7280]">Isso leva só alguns instantes.</p>
    </div>
  );
}

export function EmptyNotes({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-3xl border border-[#E5E7EB] bg-white px-6 py-14 text-center">
      <p className="text-6xl" aria-hidden="true">
        🍍
      </p>
      <p className="mt-4 text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-[#6B7280]">{text}</p>
    </div>
  );
}
