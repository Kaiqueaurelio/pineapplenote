import { ChevronLeft, ChevronRight, Pencil, Plus, Shuffle, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export type FlashcardItem = { question: string; answer: string };

function shuffled<T>(items: T[]): T[] {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Flashcards com virar 3D, Shuffle, Edit (frente/verso, adicionar/excluir,
 * salvar no material) e atalhos: setas navegam, Espaço vira, Esc fecha a edição.
 */
export function FlashcardsDeck({
  materialId,
  userId,
  initialCards,
}: {
  materialId: string;
  userId: string;
  initialCards: FlashcardItem[];
}) {
  const [cards, setCards] = useState<FlashcardItem[]>(initialCards);
  const [order, setOrder] = useState<number[]>(() => initialCards.map((_, index) => index));
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FlashcardItem[]>(initialCards);
  const [saving, setSaving] = useState(false);

  const current = cards[order[position]];

  const go = useCallback(
    (delta: number) => {
      setFlipped(false);
      setPosition((value) => Math.min(order.length - 1, Math.max(0, value + delta)));
    },
    [order.length],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "Escape" && editing) setEditing(false);
      if (editing) return;
      if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
      else if (event.key === " ") {
        event.preventDefault();
        setFlipped((value) => !value);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, go]);

  async function save() {
    const clean = draft
      .map((card) => ({ question: card.question.trim(), answer: card.answer.trim() }))
      .filter((card) => card.question && card.answer);
    if (clean.length < 1) {
      toast.error("Mantenha pelo menos um flashcard completo.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("material_outputs")
      .update({ flashcards: clean })
      .eq("material_id", materialId)
      .eq("user_id", userId);
    setSaving(false);
    if (error) {
      toast.error("Não foi possível salvar os flashcards.");
      return;
    }
    setCards(clean);
    setOrder(clean.map((_, index) => index));
    setPosition(0);
    setFlipped(false);
    setEditing(false);
    toast.success("Flashcards salvos.");
  }

  if (editing) {
    return (
      <section className="rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold">Editar flashcards</h3>
          <span className="text-xs font-semibold text-[#6B7280]">{draft.length} cartões</span>
        </div>
        <div className="mt-4 space-y-3">
          {draft.map((card, index) => (
            <div
              key={index}
              className="grid gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-[#9CA3AF]">
                  Frente {index + 1}
                </span>
                <textarea
                  value={card.question}
                  onChange={(event) =>
                    setDraft((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, question: event.target.value } : item,
                      ),
                    )
                  }
                  className="mt-1 min-h-20 w-full rounded-xl border border-[#E5E7EB] bg-white p-2.5 text-base outline-none focus:border-[#A855F7] sm:text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-[#9CA3AF]">
                  Verso {index + 1}
                </span>
                <textarea
                  value={card.answer}
                  onChange={(event) =>
                    setDraft((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, answer: event.target.value } : item,
                      ),
                    )
                  }
                  className="mt-1 min-h-20 w-full rounded-xl border border-[#E5E7EB] bg-white p-2.5 text-base outline-none focus:border-[#A855F7] sm:text-sm"
                />
              </label>
              <button
                type="button"
                aria-label={`Excluir flashcard ${index + 1}`}
                onClick={() => setDraft((current) => current.filter((_, i) => i !== index))}
                className="flex h-11 w-11 items-center justify-center self-end rounded-full bg-white text-[#DC2626] shadow-sm transition hover:bg-[#FEF2F2]"
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDraft((current) => [...current, { question: "", answer: "" }])}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-bold transition hover:border-[#DDD6FE]"
          >
            <Plus size={16} /> Adicionar cartão
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex min-h-11 items-center rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-bold"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="inline-flex min-h-11 items-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Salvando…" : "Salvar flashcards"}
          </button>
        </div>
      </section>
    );
  }

  if (!current) return null;

  return (
    <section className="rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-bold text-[#7C3AED]">
          {position + 1} de {order.length}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setOrder(shuffled(cards.map((_, index) => index)));
              setPosition(0);
              setFlipped(false);
              toast.success("Flashcards embaralhados.");
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-bold transition hover:border-[#DDD6FE]"
          >
            <Shuffle size={16} /> Embaralhar
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(cards);
              setEditing(true);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-bold transition hover:border-[#DDD6FE]"
          >
            <Pencil size={16} /> Editar
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((value) => !value)}
        aria-label={flipped ? "Mostrar frente do flashcard" : "Virar flashcard para ver a resposta"}
        className="mt-4 block w-full [perspective:1200px]"
      >
        <span
          className="relative block min-h-[260px] w-full transition-transform duration-500 [transform-style:preserve-3d]"
          style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] p-6 text-center text-white [backface-visibility:hidden]">
            <span className="text-xs font-bold uppercase tracking-widest opacity-80">Pergunta</span>
            <span className="break-words text-xl font-bold leading-8 [overflow-wrap:anywhere]">
              {current.question}
            </span>
            <span className="text-sm opacity-80">Toque ou aperte Espaço para virar</span>
          </span>
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-[#DDD6FE] bg-[#F5F3FF] p-6 text-center [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <span className="text-xs font-bold uppercase tracking-widest text-[#7C3AED]">
              Resposta
            </span>
            <span className="break-words text-lg font-semibold leading-8 text-[#111827] [overflow-wrap:anywhere]">
              {current.answer}
            </span>
          </span>
        </span>
      </button>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={position === 0}
          onClick={() => go(-1)}
          className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-bold disabled:opacity-40"
        >
          <ChevronLeft size={17} /> Anterior
        </button>
        <span className="hidden text-xs text-[#9CA3AF] sm:block">← → navegar · Espaço virar</span>
        <button
          type="button"
          disabled={position >= order.length - 1}
          onClick={() => go(1)}
          className="inline-flex min-h-11 items-center gap-1 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 text-sm font-bold text-white disabled:opacity-40"
        >
          Próximo <ChevronRight size={17} />
        </button>
      </div>
    </section>
  );
}
