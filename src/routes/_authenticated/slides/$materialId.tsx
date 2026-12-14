import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Presentation,
  Printer,
} from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { escapeHtml, printHtml, safeFilename } from "@/lib/export-note";

const styles = [
  {
    id: "pineapple",
    name: "Pineapple Clean",
    description: "Clareza e blocos limpos.",
    classes: "bg-green-soft",
    bg: "#ECFDF5",
    panel: "#FFFFFF",
    text: "#064E3B",
    accent: "#10B981",
  },
  {
    id: "violet",
    name: "Pineapple Focus",
    description: "Contraste para conceitos-chave.",
    classes: "bg-violet-soft",
    bg: "#EDE9FE",
    panel: "#FFFFFF",
    text: "#2E1065",
    accent: "#7C3AED",
  },
  {
    id: "paper",
    name: "Papel de estudo",
    description: "Visual editorial para teoria.",
    classes: "bg-yellow-soft",
    bg: "#FEF3C7",
    panel: "#FFFBEB",
    text: "#78350F",
    accent: "#F59E0B",
  },
  {
    id: "dark",
    name: "Pineapple Night",
    description: "Apresentação com fundo escuro.",
    classes: "bg-foreground text-background",
    bg: "#111827",
    panel: "#1F2937",
    text: "#F9FAFB",
    accent: "#A855F7",
  },
];

type Slide = { title: string; body: string; takeaway: string };

const slideCounts = [5, 7, 10, 12, 15] as const;
const slideLanguages = [
  { id: "pt-BR", label: "Português (Brasil)" },
  { id: "en-US", label: "English" },
  { id: "es-ES", label: "Español" },
  { id: "fr-FR", label: "Français" },
] as const;

export const Route = createFileRoute("/_authenticated/slides/$materialId")({
  head: () => ({ meta: [{ title: "Criar slides — Pineapple Note" }] }),
  component: SlidesPage,
});

function SlidesPage() {
  const { user } = Route.useRouteContext();
  const { materialId } = Route.useParams();
  const navigate = useNavigate();
  const [material, setMaterial] = useState<Tables<"study_materials"> | null>(null);
  const [output, setOutput] = useState<Tables<"material_outputs"> | null>(null);
  const [style, setStyle] = useState(styles[0]);
  const [instructions, setInstructions] = useState("");
  const [generating, setGenerating] = useState(false);
  const [slides, setSlides] = useState<Slide[]>(() => {
    try {
      const saved = localStorage.getItem(`pineapple-slides-${materialId}`);
      return saved ? (JSON.parse(saved) as Slide[]) : [];
    } catch {
      return [];
    }
  });
  const [slideIndex, setSlideIndex] = useState(0);
  const [slideCount, setSlideCount] = useState<number>(10);
  const [language, setLanguage] = useState<(typeof slideLanguages)[number]>(slideLanguages[0]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void (async () => {
      const [{ data: materialData }, { data: outputData }] = await Promise.all([
        supabase
          .from("study_materials")
          .select("*")
          .eq("id", materialId)
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("material_outputs")
          .select("*")
          .eq("material_id", materialId)
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);
      setMaterial(materialData);
      setOutput(outputData);
      setLoaded(true);
    })();
  }, [materialId, user.id]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "Escape") navigate({ to: "/material/$materialId", params: { materialId } });
      else if (event.key === "ArrowRight" || event.key === " ") {
        event.preventDefault();
        setSlideIndex((value) => Math.min(slides.length - 1, value + 1));
      } else if (event.key === "ArrowLeft") {
        setSlideIndex((value) => Math.max(0, value - 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, materialId, slides.length]);

  async function generate() {
    if (!material || generating) return;
    setGenerating(true);
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: {
        action: "slides",
        materialId,
        style: style.name,
        instructions:
          `Gere exatamente ${slideCount} slides, todos os textos em ${language.label}. ${instructions}`.trim(),
      },
    });
    setGenerating(false);
    if (error || data?.error) {
      toast.error(data?.error ?? "Não foi possível gerar os slides.");
      return;
    }
    const generated = Array.isArray(data.slides) ? data.slides : [];
    if (!generated.length) {
      toast.error("A IA não retornou slides. Tente novamente.");
      return;
    }
    setSlides(generated);
    setSlideIndex(0);
    localStorage.setItem(`pineapple-slides-${materialId}`, JSON.stringify(generated));
    toast.success("Slides gerados.");
  }

  function deckHtml() {
    if (!material) return "";
    return slides
      .map(
        (
          slide,
          index,
        ) => `<section class="slide" style="background:${style.panel};color:${style.text}">
<p style="color:${style.accent};font-weight:700">🍍 Slide ${index + 1} de ${slides.length} · Pineapple Note</p>
<h2>${escapeHtml(slide.title)}</h2><p>${escapeHtml(slide.body)}</p>
<p class="takeaway" style="background:${style.bg};border-left:6px solid ${style.accent}">${escapeHtml(slide.takeaway)}</p>
</section>`,
      )
      .join("");
  }

  function downloadOutline() {
    if (!material) return;
    if (!slides.length) {
      toast.error("Gere a apresentação antes de exportar.");
      return;
    }
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(material.title)}</title><style>body{font-family:system-ui,sans-serif;margin:0;padding:32px;background:${style.bg}}.slide{min-height:480px;padding:48px;margin-bottom:24px;border-radius:28px;page-break-after:always}h2{font-size:32px;line-height:1.2}p{font-size:20px;line-height:1.6;white-space:pre-line}.takeaway{padding:16px;border-radius:16px;font-weight:bold}</style></head><body>${deckHtml()}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeFilename(material.title)}-slides.html`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Apresentação exportada com o estilo escolhido.");
  }

  function printDeck() {
    if (!material || !slides.length) {
      toast.error("Gere a apresentação antes de imprimir.");
      return;
    }
    const opened = printHtml(
      material.title,
      deckHtml(),
      `body{background:${style.bg}} .slide{min-height:70vh;padding:48px;margin-bottom:24px;border-radius:28px;page-break-after:always} h2{font-size:32px} p{font-size:20px;line-height:1.6} .takeaway{padding:16px;border-radius:16px;font-weight:bold}`,
    );
    if (!opened) toast.error("Permita pop-ups para imprimir ou salvar em PDF.");
  }

  if (!material)
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-4 text-center text-sm text-muted-foreground">
        {loaded ? (
          <>
            <p>Material não encontrado.</p>
            <button
              type="button"
              onClick={() => navigate({ to: "/library" })}
              className="min-h-11 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 font-bold text-white hover:opacity-90"
            >
              Voltar para a biblioteca
            </button>
          </>
        ) : (
          "Carregando slides..."
        )}
      </div>
    );

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F3F4F8] text-[#111827]">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-2 px-3 sm:h-[72px] sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigate({ to: "/material/$materialId", params: { materialId } })}
            className="flex h-11 shrink-0 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3  sm:px-4"
            aria-label="Voltar para a nota"
          >
            <ArrowLeft size={18} /> <span className="hidden sm:inline">Voltar</span>
          </button>
          <h1 className="min-w-0 flex-1 truncate text-center text-base font-black sm:text-lg">
            Criar slides
          </h1>
          <div className="flex shrink-0 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={printDeck}
              disabled={generating || !slides.length}
              className="flex h-11 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 font-black disabled:opacity-50 sm:px-4"
              aria-label="Exportar PDF"
            >
              <Printer size={17} /> <span className="hidden sm:inline">PDF</span>
            </button>
            <button
              type="button"
              onClick={downloadOutline}
              disabled={generating || !slides.length}
              className="flex h-11 items-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-3 font-black text-white hover:opacity-90 disabled:opacity-50 sm:px-5"
              aria-label="Exportar apresentação"
            >
              <Download size={17} /> <span className="hidden min-[420px]:inline">Exportar</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-3 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-7 sm:px-6 sm:pt-10">
        <h2 className="break-words text-[28px] font-black leading-tight tracking-tight sm:text-5xl">
          Escolha um estilo
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          O Pineapple monta a estrutura da apresentação a partir do seu material.
        </p>
        <section className="mt-8 grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4">
          {styles.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStyle(item)}
              className={`min-w-0 rounded-3xl border bg-white p-3 text-left transition ${style.id === item.id ? "border-[#A855F7] ring-2 ring-[#A855F7]/25" : "border-[#E5E7EB]"}`}
            >
              <div
                className={`flex aspect-[3/2] items-center justify-center rounded-2xl p-4 sm:p-6 ${item.classes}`}
              >
                <div className="w-full min-w-0 max-w-xs">
                  <p className="text-sm font-black opacity-70">PINEAPPLE NOTE</p>
                  <div className="mt-3 h-5 w-3/4 rounded bg-foreground/10" />
                  <div className="mt-2 h-3 w-full rounded bg-foreground/10" />
                  <div className="mt-2 h-3 w-5/6 rounded bg-foreground/10" />
                </div>
              </div>
              <div className="flex items-start gap-3 p-3">
                <span
                  className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${style.id === item.id ? "border-[#A855F7] bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white" : "border-[#E5E7EB]"}`}
                >
                  {style.id === item.id && <Check size={14} />}
                </span>
                <span className="min-w-0">
                  <strong className="break-words">{item.name}</strong>
                  <span className="mt-1 block break-words text-xs leading-5 text-muted-foreground">
                    {item.description}
                  </span>
                </span>
              </div>
            </button>
          ))}
        </section>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm font-black" id="slide-count-label">
              Número de slides
            </p>
            <div
              className="mt-2 flex flex-wrap gap-2"
              role="group"
              aria-labelledby="slide-count-label"
            >
              {slideCounts.map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={slideCount === count}
                  onClick={() => setSlideCount(count)}
                  className={`min-h-11 min-w-11 rounded-full px-3 text-sm font-bold transition ${
                    slideCount === count
                      ? "bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white"
                      : "border border-[#E5E7EB] bg-white hover:border-[#DDD6FE]"
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-black" htmlFor="slide-language">
              Idioma dos slides
            </label>
            <select
              id="slide-language"
              value={language.id}
              onChange={(event) =>
                setLanguage(
                  slideLanguages.find((item) => item.id === event.target.value) ??
                    slideLanguages[0],
                )
              }
              className="mt-2 min-h-12 w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 text-base outline-none focus:border-[#A855F7] sm:text-sm"
            >
              {slideLanguages.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Atalhos na prévia: setas ou Espaço para navegar · Esc para voltar · PDF no botão acima.
        </p>
        <label className="mt-8 block text-sm font-black" htmlFor="slide-instructions">
          Instruções personalizadas
        </label>
        <textarea
          id="slide-instructions"
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          placeholder="Ex.: use exemplos práticos, destaque fórmulas e deixe o último slide para revisão."
          className="mt-2 min-h-28 w-full max-w-full rounded-3xl border border-[#E5E7EB] bg-white p-4 text-base outline-none focus:border-[#A855F7] sm:text-sm"
        />
        <button
          type="button"
          onClick={() => void generate()}
          disabled={generating}
          className="mt-4 min-h-12 w-full rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 py-3 font-black text-white hover:opacity-90 sm:px-5"
        >
          {generating ? "Gerando apresentação…" : "Gerar apresentação"}
        </button>

        <section className="mt-8 min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4  sm:mt-10 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[#7C3AED]">
              <Presentation size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-muted-foreground">
                Prévia
              </p>
              <h3 className="break-words font-black">{material.title}</h3>
            </div>
          </div>
          {slides.length ? (
            <div className="mt-6">
              <div
                className="flex min-h-[300px] min-w-0 flex-col rounded-3xl p-5 transition-colors sm:min-h-[340px] sm:p-10"
                style={{ background: style.bg, color: style.text }}
              >
                <p className="text-sm font-bold" style={{ color: style.accent }}>
                  🍍 Slide {slideIndex + 1} de {slides.length}
                </p>
                <h4 className="mt-3 break-words text-2xl font-black leading-tight [overflow-wrap:anywhere] sm:text-3xl">
                  {slides[slideIndex]?.title}
                </h4>
                <p className="mt-4 flex-1 whitespace-pre-line break-words text-base leading-7 [overflow-wrap:anywhere]">
                  {slides[slideIndex]?.body}
                </p>
                <p
                  className="mt-5 break-words rounded-2xl p-4 font-bold [overflow-wrap:anywhere]"
                  style={{ background: style.panel, borderLeft: `6px solid ${style.accent}` }}
                >
                  {slides[slideIndex]?.takeaway}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <button
                  type="button"
                  disabled={slideIndex === 0}
                  onClick={() => setSlideIndex((value) => value - 1)}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 font-bold disabled:opacity-40 sm:px-4"
                >
                  <ChevronLeft size={17} /> Anterior
                </button>
                <div className="order-first flex w-full flex-wrap justify-center gap-1.5 sm:order-none sm:w-auto sm:flex-1">
                  {slides.map((slide, index) => (
                    <button
                      key={index}
                      type="button"
                      aria-label={`Ir para o slide ${index + 1}: ${slide.title}`}
                      aria-current={index === slideIndex}
                      onClick={() => setSlideIndex(index)}
                      className={`h-11 min-w-11 rounded-full px-2 text-sm font-bold transition ${
                        index === slideIndex
                          ? "bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] text-white"
                          : "bg-white text-[#6B7280] hover:bg-[#EDE9FE]"
                      }`}
                    >
                      {index + 1}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={slideIndex >= slides.length - 1}
                  onClick={() => setSlideIndex((value) => value + 1)}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-3 font-bold text-white hover:opacity-90 disabled:opacity-40 sm:px-4"
                >
                  Próximo <ChevronRight size={17} />
                </button>
              </div>
            </div>
          ) : (
            <div
              className="mt-6 min-w-0 rounded-3xl p-5 sm:p-8"
              style={{ background: style.bg, color: style.text }}
            >
              <p className="text-sm font-bold" style={{ color: style.accent }}>
                🍍 Prévia do estilo
              </p>
              <h4 className="mt-2 break-words text-2xl font-black">{material.title}</h4>
              <p className="mt-3 line-clamp-4 break-words leading-7 [overflow-wrap:anywhere]">
                {output?.summary ?? "Gere a apresentação para criar os slides."}
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
