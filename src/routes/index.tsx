import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  Gamepad2,
  Languages,
  Menu,
  MessageCircle,
  Mic,
  NotebookPen,
  Podcast,
  Presentation,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pineapple Note — Notas de aula com IA, 100% gratuito" },
      {
        name: "description",
        content:
          "Grave aulas, envie áudios, PDFs e links e transforme em resumo, quiz, flashcards, podcast e chat. Gratuito, sem cartão e sem paywall.",
      },
      { property: "og:title", content: "Pineapple Note — Notas de aula com IA, 100% gratuito" },
      {
        property: "og:description",
        content:
          "Resumo, transcrição, quiz, flashcards e chat a partir das suas aulas. Grátis de verdade.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const PURPLE = "#7C00FF";
const BG = "#EEF0F6";

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : "translateY(28px)",
        transition: `opacity .7s ease ${delay}ms, transform .7s ease ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <img src="/pineapple-note-app-icon.png" alt="Pineapple Note" className="h-9 w-9 rounded-xl" />
      <span className="text-lg font-extrabold tracking-tight text-slate-900">Pineapple Note</span>
    </Link>
  );
}

const slides = [
  {
    title: "Resumo organizado",
    tag: "Notas da aula",
    lines: [
      "Fundamentos de biologia celular",
      "A célula é a unidade estrutural e funcional dos seres vivos.",
      "• Membrana plasmática",
      "• Organelas e metabolismo",
      "• Síntese de proteínas",
    ],
  },
  {
    title: "Quiz passo a passo",
    tag: "Questão 2 de 10",
    lines: [
      "Qual organela produz a maior parte do ATP?",
      "A) Núcleo",
      "B) Mitocôndria ✓",
      "C) Ribossomo",
      "D) Lisossomo",
    ],
  },
  {
    title: "Flashcards 3D",
    tag: "Cartão 7 de 30",
    lines: [
      "Frente",
      "O que faz a membrana plasmática?",
      "Toque para virar",
      "Verso: controla o que entra e sai da célula.",
    ],
  },
  {
    title: "Chat com a nota",
    tag: "Pergunte qualquer coisa",
    lines: [
      "Por que a mitocôndria é a usina da célula?",
      "Porque produz a maior parte do ATP usado nas reações celulares.",
      "Quer um exemplo do dia a dia?",
    ],
  },
  {
    title: "Podcast de estudo",
    tag: "Episódio gerado",
    lines: [
      "🎙 Revisão de biologia celular",
      "▶ 08:42 · dois apresentadores",
      "Ouça no caminho e revise sem ler.",
    ],
  },
];

const features = [
  {
    icon: Mic,
    title: "Grave a aula",
    text: "Transcrição ao vivo no navegador e resumo organizado ao salvar.",
    novo: false,
  },
  {
    icon: Upload,
    title: "Envie qualquer arquivo",
    text: "MP3, M4A, WAV, PDF, DOCX, PPTX, texto e link da web.",
    novo: false,
  },
  {
    icon: NotebookPen,
    title: "Resumo e transcrição",
    text: "Títulos, tópicos e transcrição com marcações de tempo clicáveis.",
    novo: false,
  },
  {
    icon: BookOpen,
    title: "Quiz e flashcards",
    text: "Quatro tipos de questão e cartões editáveis, sem limite de plano.",
    novo: false,
  },
  {
    icon: MessageCircle,
    title: "Chat com suas notas",
    text: "Pergunte a uma nota, a uma pasta ou a todas de uma vez.",
    novo: false,
  },
  {
    icon: Podcast,
    title: "Podcast e vídeo",
    text: "Revisão falada e apresentação narrada a partir do material.",
    novo: false,
  },
  {
    icon: Presentation,
    title: "Slides da nota",
    text: "Deck gerado com temas, prévia e exportação.",
    novo: true,
  },
  {
    icon: Gamepad2,
    title: "Jogos de estudo",
    text: "Blurt, leitura rápida, Feynman, palácio da memória e mais.",
    novo: false,
  },
  {
    icon: Languages,
    title: "Tradução completa",
    text: "Resumo e transcrição em mais de 100 idiomas.",
    novo: false,
  },
];

const faqs = [
  [
    "É gratuito de verdade?",
    "Sim. Não há plano pago, paywall nem pedido de cartão. Todas as funcionalidades ficam liberadas; os únicos limites são técnicos, como tamanho de arquivo e a capacidade do servidor de IA.",
  ],
  [
    "Quais formatos posso enviar?",
    "Áudio MP3, M4A, WAV, OGG, OPUS e FLAC, documentos PDF, DOCX, PPTX, TXT e MD, texto colado e links da web. MP3 e M4A são convertidos no seu aparelho antes da transcrição.",
  ],
  [
    "Funciona em português?",
    "Sim, a interface é em português e a transcrição e o resumo funcionam em português e em mais de 100 idiomas.",
  ],
  [
    "Preciso instalar alguma coisa?",
    "Não. Funciona no navegador do computador e do celular, e pode ser adicionado à tela inicial como aplicativo (PWA).",
  ],
  [
    "Como entro na minha conta?",
    "Com Google ou e-mail e senha. Também há suporte a Microsoft, Apple e SAML SSO quando ativados pela instituição.",
  ],
  [
    "Minhas notas são privadas?",
    "Sim. Suas notas ficam na sua conta, com acesso controlado por usuário. Você pode exportar e excluir quando quiser.",
  ],
  [
    "O que a IA gera a partir da aula?",
    "Resumo, transcrição, quiz, flashcards, mapa mental, podcast, slides, tradução e um chat para perguntar sobre o material.",
  ],
  [
    "Posso excluir minha conta?",
    "Sim, nas Configurações, com confirmação de segurança. A exclusão remove sua conta e seus dados.",
  ],
];

const marquee = [
  "MP3",
  "M4A",
  "WAV",
  "PDF",
  "DOCX",
  "PPTX",
  "YouTube",
  "Português",
  "Inglês",
  "Espanhol",
  "100+ idiomas",
  "Quiz",
  "Flashcards",
  "Podcast",
  "Mapa mental",
  "Slides",
];

function PhoneMockup() {
  return (
    <div className="relative mx-auto w-[300px] max-w-full">
      <div className="rounded-[44px] border-[10px] border-slate-900 bg-white shadow-2xl overflow-hidden">
        <div className="bg-[#F3F4F8] px-5 pb-6 pt-8 min-h-[520px]">
          <p className="text-xs font-bold" style={{ color: PURPLE }}>
            FONTES (1)
          </p>
          <h3 className="mt-1 text-xl font-extrabold text-slate-900">🍍 Biologia celular</h3>
          <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
            <div className="h-1.5 rounded-full bg-slate-200">
              <div className="h-full w-1/3 rounded-full" style={{ background: PURPLE }} />
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>04:12</span>
              <span
                className="flex h-11 w-11 items-center justify-center rounded-full text-white"
                style={{ background: PURPLE }}
              >
                ▶
              </span>
              <span>12:34</span>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {["🤓 Quiz", "🃏 Flashcards", "🎬 Vídeo", "💬 Chat", "🎙 Podcast", "🎮 Jogos"].map(
              (item) => (
                <div
                  key={item}
                  className="rounded-2xl bg-white p-3 text-sm font-bold shadow-sm"
                  style={{ color: PURPLE }}
                >
                  {item}
                </div>
              ),
            )}
          </div>
          <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-extrabold" style={{ color: PURPLE }}>
              Resumo
            </p>
            <p className="mt-1 text-sm text-slate-600">
              A célula é a unidade estrutural e funcional dos seres vivos…
            </p>
          </div>
        </div>
      </div>
      <div className="absolute -left-16 top-24 hidden rounded-2xl bg-white px-4 py-3 shadow-xl sm:block">
        <p className="text-sm font-extrabold text-slate-900">✓ Resumo pronto</p>
        <p className="text-xs text-slate-500">em segundos</p>
      </div>
      <div className="absolute -right-14 bottom-28 hidden rounded-2xl bg-white px-4 py-3 shadow-xl sm:block">
        <p className="text-sm font-extrabold text-slate-900">🃏 30 flashcards</p>
        <p className="text-xs text-slate-500">gerados da aula</p>
      </div>
    </div>
  );
}

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [slide, setSlide] = useState(0);
  const [faqOpen, setFaqOpen] = useState(0);

  return (
    <div style={{ background: BG }} className="min-h-screen text-slate-900 antialiased">
      <style>{`@keyframes pn-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}} .pn-marquee{animation:pn-marquee 28s linear infinite}`}</style>

      {/* 0 header */}
      <header className="sticky top-0 z-50 border-b border-white/60 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1180px] items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-8 text-[15px] font-semibold text-slate-700 md:flex">
            <a href="#recursos" className="hover:text-slate-950">
              Recursos
            </a>
            <a href="#como-funciona" className="hover:text-slate-950">
              Como funciona
            </a>
            <a href="#faq" className="hover:text-slate-950">
              FAQ
            </a>
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/auth"
              className="rounded-full px-4 py-2.5 font-bold text-slate-800 hover:bg-slate-100"
            >
              Entrar
            </Link>
            <Link
              to="/auth"
              className="rounded-full px-5 py-2.5 font-bold text-white shadow-lg"
              style={{ background: PURPLE }}
            >
              Começar grátis
            </Link>
          </div>
          <button
            type="button"
            aria-label="Abrir menu"
            onClick={() => setMenuOpen(!menuOpen)}
            className="rounded-full p-2 md:hidden"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
        {menuOpen && (
          <nav className="space-y-1 border-t bg-white px-5 py-4 font-semibold md:hidden">
            <a href="#recursos" onClick={() => setMenuOpen(false)} className="block py-2">
              Recursos
            </a>
            <a href="#como-funciona" onClick={() => setMenuOpen(false)} className="block py-2">
              Como funciona
            </a>
            <a href="#faq" onClick={() => setMenuOpen(false)} className="block py-2">
              FAQ
            </a>
            <Link
              to="/auth"
              className="mt-2 block rounded-full py-3 text-center font-bold text-white"
              style={{ background: PURPLE }}
            >
              Começar grátis
            </Link>
          </nav>
        )}
      </header>

      {/* 1 hero */}
      <section className="mx-auto max-w-[1180px] px-5 pb-24 pt-16 lg:pt-24">
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <Reveal>
            <span
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold shadow-sm"
              style={{ color: PURPLE }}
            >
              <Sparkles className="h-4 w-4" /> 100% gratuito · sem paywall
            </span>
            <h1 className="mt-6 text-[44px] font-extrabold leading-[1.04] tracking-tight sm:text-[64px] lg:text-[72px]">
              Nunca mais anote
              <br />
              tudo sozinho.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600 sm:text-xl">
              Grave a aula, envie um áudio, PDF ou link e receba resumo, transcrição, quiz,
              flashcards, podcast e chat — tudo liberado, sem plano pago.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/auth"
                className="rounded-full bg-slate-950 px-7 py-4 text-center font-bold text-white shadow-lg"
              >
                Continuar com Google
              </Link>
              <Link
                to="/auth"
                className="rounded-full px-7 py-4 text-center font-bold text-white shadow-lg"
                style={{ background: PURPLE }}
              >
                Criar conta grátis
              </Link>
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-500">
              Sem cartão · Sem plano pago · Sem função trancada
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-bold text-slate-700">
              {["Flashcards", "Quizzes", "100+ idiomas"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-5 w-5" style={{ color: PURPLE }} />
                  {item}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={120}>
            <PhoneMockup />
          </Reveal>
        </div>
      </section>

      {/* 2 carrossel */}
      <section className="mx-auto max-w-[1180px] px-5 py-20 lg:py-28">
        <Reveal>
          <h2 className="text-center text-4xl font-extrabold tracking-tight sm:text-[52px] sm:leading-tight">
            Uma aula vira
            <br />
            material de estudo completo
          </h2>
          <div className="relative mx-auto mt-12 max-w-3xl">
            <div className="rounded-[28px] bg-white p-8 shadow-xl sm:p-12">
              <p
                className="text-sm font-extrabold uppercase tracking-widest"
                style={{ color: PURPLE }}
              >
                {slides[slide].tag}
              </p>
              <h3 className="mt-2 text-3xl font-extrabold">{slides[slide].title}</h3>
              <div className="mt-6 space-y-3">
                {slides[slide].lines.map((line) => (
                  <p
                    key={line}
                    className="rounded-2xl bg-[#F3F4F8] px-5 py-4 font-semibold text-slate-700"
                  >
                    {line}
                  </p>
                ))}
              </div>
            </div>
            <button
              type="button"
              aria-label="Anterior"
              onClick={() => setSlide((slide + slides.length - 1) % slides.length)}
              className="absolute -left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-lg sm:-left-6"
            >
              <ArrowLeft />
            </button>
            <button
              type="button"
              aria-label="Próximo"
              onClick={() => setSlide((slide + 1) % slides.length)}
              className="absolute -right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-lg sm:-right-6"
            >
              <ArrowRight />
            </button>
            <div className="mt-6 flex justify-center gap-2">
              {slides.map((s, i) => (
                <button
                  key={s.title}
                  type="button"
                  aria-label={s.title}
                  onClick={() => setSlide(i)}
                  className="h-2.5 rounded-full transition-all"
                  style={{
                    width: i === slide ? 28 : 10,
                    background: i === slide ? PURPLE : "#CBD5E1",
                  }}
                />
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* 3 diferencial gratuito */}
      <section className="mx-auto max-w-[1180px] px-5 py-20 lg:py-28">
        <Reveal>
          <h2 className="text-center text-4xl font-extrabold tracking-tight sm:text-[52px]">
            O diferencial é simples:
            <br />é grátis
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              [
                "Sem paywall",
                "Nada de “assine para continuar” no meio do estudo. Add source, podcast, vídeo e slides liberados.",
              ],
              [
                "Sem cota de plano",
                "Quiz, flashcards e chat sem trava comercial. Só limites técnicos reais, avisados com honestidade.",
              ],
              [
                "Sem cartão",
                "Crie a conta e comece. Não pedimos pagamento porque não existe plano pago.",
              ],
            ].map(([title, text], i) => (
              <article key={title} className="rounded-[24px] bg-white p-8 shadow-sm">
                <p className="text-4xl">🍍</p>
                <h3 className="mt-4 text-2xl font-extrabold">{title}</h3>
                <p className="mt-3 leading-relaxed text-slate-600">{text}</p>
                <p className="mt-5 font-extrabold" style={{ color: PURPLE }}>
                  0{i + 1} · gratuito
                </p>
              </article>
            ))}
          </div>
        </Reveal>
      </section>

      {/* 4 como funciona */}
      <section id="como-funciona" className="mx-auto max-w-[1180px] px-5 py-20 lg:py-28">
        <Reveal>
          <h2 className="text-center text-4xl font-extrabold tracking-tight sm:text-[52px]">
            Como funciona
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              ["1", "Grave ou envie", "Aula ao vivo, áudio, vídeo, PDF, documento ou link."],
              ["2", "Receba suas notas", "Transcrição e resumo organizados com títulos e tópicos."],
              [
                "3",
                "Revise e aprenda",
                "Quiz, flashcards, jogos, podcast e chat sobre o material.",
              ],
            ].map(([number, title, text]) => (
              <article key={number} className="rounded-[24px] bg-white p-8 shadow-sm">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full text-xl font-extrabold text-white"
                  style={{ background: PURPLE }}
                >
                  {number}
                </span>
                <h3 className="mt-5 text-2xl font-extrabold">{title}</h3>
                <p className="mt-2 leading-relaxed text-slate-600">{text}</p>
              </article>
            ))}
          </div>
        </Reveal>
      </section>

      {/* 5 recursos */}
      <section id="recursos" className="mx-auto max-w-[1180px] px-5 py-20 lg:py-28">
        <Reveal>
          <h2 className="text-center text-4xl font-extrabold tracking-tight sm:text-[52px]">
            Tudo que você precisa
            <br />
            para estudar
          </h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.title}
                className="relative rounded-[24px] bg-white p-8 shadow-sm"
              >
                {feature.novo && (
                  <span
                    className="absolute right-6 top-6 rounded-full px-3 py-1 text-xs font-extrabold text-white"
                    style={{ background: PURPLE }}
                  >
                    Novo
                  </span>
                )}
                <span
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-100"
                  style={{ color: PURPLE }}
                >
                  <feature.icon className="h-7 w-7" />
                </span>
                <h3 className="mt-5 text-xl font-extrabold">{feature.title}</h3>
                <p className="mt-2 leading-relaxed text-slate-600">{feature.text}</p>
              </article>
            ))}
          </div>
        </Reveal>
      </section>

      {/* 6 marquee */}
      <section className="overflow-hidden py-14" aria-label="Formatos e idiomas suportados">
        <p className="mb-8 text-center font-extrabold uppercase tracking-widest text-slate-500">
          Funciona com os seus arquivos e idiomas
        </p>
        <div className="pn-marquee flex w-max gap-4 pr-4">
          {[...marquee, ...marquee].map((item, i) => (
            <span
              key={`${item}-${i}`}
              className="whitespace-nowrap rounded-full bg-white px-6 py-3 text-lg font-extrabold text-slate-700 shadow-sm"
            >
              {item}
            </span>
          ))}
        </div>
      </section>

      {/* 7 FAQ */}
      <section id="faq" className="mx-auto max-w-[860px] px-5 py-20 lg:py-28">
        <Reveal>
          <h2 className="text-center text-4xl font-extrabold tracking-tight sm:text-[52px]">
            Perguntas frequentes
          </h2>
          <div className="mt-12 space-y-4">
            {faqs.map(([question, answer], i) => (
              <div key={question} className="overflow-hidden rounded-[20px] bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setFaqOpen(faqOpen === i ? -1 : i)}
                  className="flex w-full items-center justify-between gap-4 px-7 py-6 text-left text-lg font-extrabold"
                >
                  {question}
                  <ChevronDown
                    className={`shrink-0 transition-transform ${faqOpen === i ? "rotate-180" : ""}`}
                    style={{ color: PURPLE }}
                  />
                </button>
                {faqOpen === i && (
                  <p className="px-7 pb-7 leading-relaxed text-slate-600">{answer}</p>
                )}
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* 8 CTA final */}
      <section className="mx-auto max-w-[1180px] px-5 pb-24">
        <Reveal>
          <div
            className="rounded-[32px] px-6 py-16 text-center text-white shadow-2xl sm:px-12 lg:py-20"
            style={{ background: "linear-gradient(135deg,#A855F7,#7C00FF 55%,#4F46E5)" }}
          >
            <p className="text-5xl">🍍</p>
            <h2 className="mx-auto mt-5 max-w-2xl text-4xl font-extrabold tracking-tight sm:text-[52px] sm:leading-tight">
              Comece a estudar
              <br />
              sem pagar nada
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-violet-100">
              Crie sua conta gratuita e transforme a próxima aula em resumo, quiz e flashcards.
            </p>
            <Link
              to="/auth"
              className="mt-8 inline-block rounded-full bg-white px-8 py-4 font-extrabold shadow-lg"
              style={{ color: PURPLE }}
            >
              Criar conta grátis
            </Link>
            <p className="mt-4 text-sm font-semibold text-violet-100">
              Sem cartão · Sem plano pago
            </p>
          </div>
        </Reveal>
      </section>

      {/* 9 rodapé */}
      <footer className="bg-white">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-16 md:grid-cols-5">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-4 max-w-sm leading-relaxed text-slate-600">
              Notas de aula com IA, 100% gratuito. Grave, envie e revise com resumo, quiz,
              flashcards e chat.
            </p>
          </div>
          {[
            [
              "Produto",
              [
                ["Recursos", "#recursos"],
                ["Como funciona", "#como-funciona"],
                ["Entrar", "/auth"],
              ],
            ],
            [
              "Empresa",
              [
                ["Decode Analytics", "/auth"],
                ["Suporte", "/auth"],
                ["FAQ", "#faq"],
              ],
            ],
            [
              "Legal",
              [
                ["Termos de uso", "/termos"],
                ["Privacidade", "/privacidade"],
              ],
            ],
          ].map(([title, links]) => (
            <nav key={title as string} aria-label={title as string}>
              <h3 className="font-extrabold">{title as string}</h3>
              <ul className="mt-4 space-y-3 font-semibold text-slate-600">
                {(links as string[][]).map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="hover:text-slate-950">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t">
          <p className="mx-auto max-w-[1180px] px-5 py-6 text-sm font-semibold text-slate-500">
            © 2026 Pineapple Note · Decode Analytics · Feito para estudar sem pagar.
          </p>
        </div>
      </footer>
    </div>
  );
}
