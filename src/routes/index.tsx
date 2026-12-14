import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  FileAudio2,
  FileText,
  Gamepad2,
  Headphones,
  Languages,
  MessageCircle,
  Mic2,
  NotebookPen,
  Play,
  Podcast,
  Upload,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pineapple Note — Nunca mais anote tudo sozinho" },
      {
        name: "description",
        content:
          "Grave aulas, envie arquivos e transforme seu conteúdo em notas, transcrições e materiais de estudo com o Pineapple Note. Gratuito, sem cartão e sem plano pago.",
      },
      { property: "og:title", content: "Pineapple Note — Nunca mais anote tudo sozinho" },
      {
        property: "og:description",
        content: "Notas, transcrições e materiais de estudo organizados com IA.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const previews = [
  {
    eyebrow: "NOTAS DA AULA",
    title: "Fundamentos de biologia celular",
    summary:
      "A célula é a unidade estrutural e funcional dos seres vivos. Suas organelas trabalham em conjunto para manter o metabolismo e a reprodução celular.",
    tag: "Resumo pronto",
    icon: FileText,
    cards: ["Resumo organizado", "Flashcards de revisão", "Quiz do material"],
  },
  {
    eyebrow: "REVISÃO INTELIGENTE",
    title: "O que você já aprendeu",
    summary:
      "Revise os conceitos principais em pequenas etapas, com flashcards e quiz gerados do seu próprio material.",
    tag: "Flashcards",
    icon: BookOpen,
    cards: ["Membrana plasmática", "Organelas celulares", "Síntese de proteínas"],
  },
  {
    eyebrow: "CONVERSE COM O MATERIAL",
    title: "Pergunte sobre a sua aula",
    summary:
      "Por que as mitocôndrias são chamadas de usinas de energia? Elas produzem a maior parte do ATP usado pela célula.",
    tag: "Tutor IA",
    icon: MessageCircle,
    cards: ["Respostas baseadas nas notas", "Explicações passo a passo", "Perguntas de revisão"],
  },
];

const workflow = [
  {
    number: "01",
    title: "Grave ou envie",
    description: "Use uma aula, reunião, áudio, vídeo ou documento.",
    icon: Mic2,
  },
  {
    number: "02",
    title: "Receba suas notas",
    description: "A IA organiza o conteúdo e cria uma transcrição clara.",
    icon: BookOpen,
  },
  {
    number: "03",
    title: "Revise e aprenda",
    description: "Pratique com flashcards, quizzes e seu tutor de IA.",
    icon: BookOpen,
  },
];

const featureItems = [
  {
    icon: Upload,
    title: "Áudio, vídeo e documento",
    description: "Aulas, reuniões, PDFs, documentos, áudios e vídeos no mesmo lugar.",
  },
  {
    icon: NotebookPen,
    title: "Notas e transcrições",
    description: "Conteúdo organizado para encontrar os pontos principais rapidamente.",
  },
  {
    icon: MessageCircle,
    title: "Converse com suas notas",
    description: "Pergunte ao seu material e receba respostas baseadas no conteúdo.",
  },
  {
    icon: BookOpen,
    title: "Quizzes e flashcards",
    description: "Transforme cada aula em atividades de revisão para praticar.",
  },
  {
    icon: Podcast,
    title: "Podcasts de estudo",
    description: "Ouça uma revisão falada a partir do material que você enviou.",
  },
  {
    icon: Languages,
    title: "Estude em outros idiomas",
    description: "Traduza seus materiais e continue estudando no idioma que preferir.",
  },
  {
    icon: Gamepad2,
    title: "Jogos de estudo",
    description: "Pratique os conceitos com atividades rápidas e interativas.",
  },
  {
    icon: Headphones,
    title: "No seu ritmo",
    description: "Acesse seus materiais pelo navegador no computador ou celular.",
  },
];

const faqs = [
  {
    question: "O Pineapple Note é gratuito mesmo?",
    answer:
      "Sim. Todas as funções — notas, transcrição, chat, quiz, flashcards, podcast, vídeo e slides — são gratuitas, sem cartão de crédito, sem período de teste e sem plano pago escondido. Só podem existir limites técnicos reais (como o tamanho máximo de arquivo) para manter o serviço funcionando.",
  },
  {
    question: "O que é o Pineapple Note?",
    answer:
      "É um espaço de estudo com IA que transforma aulas, gravações e documentos em notas, transcrições e atividades de revisão.",
  },
  {
    question: "Que tipos de conteúdo posso enviar?",
    answer:
      "Você pode gravar áudio, enviar arquivos de áudio, vídeo e documentos compatíveis ou colar o link de uma página ou artigo.",
  },
  {
    question: "Posso conversar com o meu material?",
    answer:
      "Sim. Depois que o material for processado, você pode perguntar sobre o conteúdo e receber respostas baseadas nas suas notas.",
  },
  {
    question: "Funciona no celular?",
    answer: "Sim. O Pineapple Note funciona no navegador do celular, tablet e computador.",
  },
];

function LandingPage() {
  const [previewIndex, setPreviewIndex] = useState(0);
  const preview = previews[previewIndex];
  const PreviewIcon = preview.icon;

  const movePreview = (direction: number) => {
    setPreviewIndex((index) => (index + direction + previews.length) % previews.length);
  };

  return (
    <div
      id="inicio"
      className="min-h-screen overflow-x-hidden bg-[#F3F4F8] text-[#111827] selection:bg-[#EDE9FE] selection:text-[#111827]"
    >
      <header className="sticky top-0 z-50 border-b border-[#E5E7EB] bg-[#F3F4F8]">
        <nav className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-4 sm:h-[76px] sm:px-9 lg:px-14">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2.5"
            aria-label="Pineapple Note — início"
          >
            <img
              src="/pineapple-note-app-icon.png"
              alt=""
              className="h-9 w-9 shrink-0 rounded-full object-cover sm:h-10 sm:w-10"
            />
            <span className="truncate text-[15px] font-bold tracking-[-0.04em] sm:text-[17px]">
              Pineapple Note
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              to="/auth"
              search={{ mode: "login" }}
              className="hidden min-h-11 items-center rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white sm:inline-flex"
            >
              Entrar
            </Link>
            <Link
              to="/auth"
              search={{ mode: "signup" }}
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 text-sm font-semibold text-white transition hover:opacity-90 sm:px-5"
            >
              Criar conta <ArrowRight size={15} />
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-[1440px] items-center gap-8 px-4 pb-14 pt-6 sm:px-9 sm:pb-20 sm:pt-12 lg:min-h-[calc(100svh-76px)] lg:grid-cols-[1.06fr_.94fr] lg:gap-10 lg:px-14 lg:py-12">
          <div className="relative z-10 min-w-0 max-w-[670px]">
            <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] font-medium text-[#6B7280] sm:mb-8 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} className="text-[#A855F7]" /> Áudios
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} className="text-[#A855F7]" /> Notas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} className="text-[#A855F7]" /> Flashcards
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} className="text-[#A855F7]" /> Quizzes
              </span>
            </div>

            <p className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold tracking-wide text-[#6B7280] sm:text-base">
              Seu assistente de estudos
              <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#047857]">
                <Check size={13} /> 100% gratuito
              </span>
            </p>
            <h1 className="max-w-[680px] text-[clamp(2.75rem,13vw,4.5rem)] font-medium leading-[.95] tracking-[-0.05em] sm:leading-[.88] lg:text-[clamp(4.5rem,7.35vw,7.25rem)] lg:tracking-[-0.075em]">
              Nunca mais
              <br />
              <span className="coco-title">anote tudo.</span>
            </h1>
            <p className="mt-7 max-w-[520px] text-base leading-7 text-[#6B7280] sm:mt-8 sm:text-lg sm:leading-8">
              Grave aulas, envie seus arquivos e receba notas, transcrições e materiais para estudar
              sem perder o fio da explicação. Tudo gratuito: sem cartão, sem teste que expira e sem
              função trancada atrás de plano pago.
            </p>

            <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-6 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Criar conta <ArrowRight size={16} />
              </Link>
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-6 text-sm font-semibold transition hover:border-[#DDD6FE]"
              >
                Entrar na minha conta
              </Link>
            </div>

            <div className="mt-5 flex items-start gap-2 text-xs leading-5 text-[#6B7280]">
              <BookOpen size={14} className="mt-0.5 shrink-0 text-[#A855F7]" />
              Cadastro com e-mail institucional (ex.: *.edu.br). Sem e-mail institucional, peça
              liberação do seu domínio à Decode Analytics.
            </div>
            <div className="mt-2 flex items-start gap-2 text-xs leading-5 text-[#6B7280]">
              <Check size={14} className="mt-0.5 shrink-0 text-[#047857]" />
              Chat, quiz, flashcards, podcast, vídeo, slides e fontes extras liberados para todo
              mundo. Limites técnicos (ex.: arquivo de até 200 MB) podem existir para manter o
              serviço no ar — nunca uma cobrança surpresa.
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[550px] lg:ml-auto">
            <div
              aria-hidden="true"
              className="absolute -inset-2 rounded-[42%] bg-[#EDE9FE] blur-3xl sm:-inset-5"
            />
            <div className="relative overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white p-3 shadow-sm sm:rounded-2xl sm:p-4">
              <div className="flex items-center justify-between gap-4 px-2 pb-3 pt-1 sm:px-3 sm:pb-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="pastel-circle pastel-lavender h-9 w-9">
                    <PreviewIcon size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-bold tracking-wide text-[#9CA3AF]">
                      {preview.eyebrow}
                    </p>
                    <p className="truncate text-sm font-semibold">Seu material de estudo</p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#D1FAE5] px-2.5 py-1.5 text-[10px] font-semibold text-[#047857] sm:text-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" /> Pronto
                </span>
              </div>

              <div className="relative overflow-hidden rounded-[20px] bg-[#F3F4F8] p-4 sm:min-h-[410px] sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="max-w-[330px]">
                    <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#6B7280]">
                      {preview.tag}
                    </p>
                    <h2 className="mt-2 text-xl font-semibold leading-tight tracking-[-.04em] sm:text-[27px]">
                      {preview.title}
                    </h2>
                  </div>
                  <span className="pastel-circle pastel-blue hidden h-9 w-9 sm:flex">
                    <BookOpen size={16} />
                  </span>
                </div>

                <div className="mt-5 rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:mt-6 sm:p-5">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#4B5563]">
                    <span className="pastel-circle pastel-lavender h-7 w-7">
                      <NotebookPen size={14} />
                    </span>
                    Resumo inteligente
                  </div>
                  <p className="text-[13px] leading-[1.7] text-[#6B7280] sm:text-sm sm:leading-6">
                    {preview.summary}
                  </p>
                  <div className="mt-4 flex items-center gap-2 border-t border-[#E5E7EB] pt-3 text-[10px] font-medium text-[#9CA3AF]">
                    <FileAudio2 size={13} /> Transcrição e tópicos organizados
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:mt-4 sm:grid-cols-3">
                  {preview.cards.map((card, index) => (
                    <div key={card} className="rounded-2xl border border-[#E5E7EB] bg-white p-3">
                      <span className="text-[10px] font-bold text-[#A855F7]">0{index + 1}</span>
                      <p className="mt-1.5 text-[11px] font-semibold leading-4 text-[#4B5563]">
                        {card}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3">
                  <div className="flex items-center gap-1.5">
                    {previews.map((item, index) => (
                      <button
                        key={item.eyebrow}
                        type="button"
                        aria-label={`Mostrar prévia ${index + 1}`}
                        aria-current={index === previewIndex}
                        onClick={() => setPreviewIndex(index)}
                        className="flex h-10 items-center px-1"
                      >
                        <span
                          className={`h-1.5 rounded-full transition-all ${index === previewIndex ? "w-7 bg-[#7C3AED]" : "w-1.5 bg-[#E5E7EB]"}`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-[10px] text-[#9CA3AF]">
                      {previewIndex + 1} / {previews.length}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      aria-label="Prévia anterior"
                      onClick={() => movePreview(-1)}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white transition hover:bg-[#F9FAFB]"
                    >
                      <ArrowLeft size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Próxima prévia"
                      onClick={() => movePreview(1)}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white transition hover:bg-[#F9FAFB]"
                    >
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-3 hidden items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 shadow-sm sm:flex lg:-left-10">
              <span className="pastel-circle pastel-pink h-9 w-9">
                <Check size={17} />
              </span>
              <span>
                <span className="block text-xs font-semibold">Material organizado</span>
                <span className="mt-0.5 block text-[10px] text-[#9CA3AF]">Pronto para revisar</span>
              </span>
            </div>
          </div>
        </section>

        <section className="border-y border-[#E5E7EB] bg-white px-4 py-7 sm:px-9 sm:py-9 lg:px-14">
          <div className="mx-auto flex max-w-[1260px] flex-wrap items-center justify-center gap-x-10 gap-y-4 text-center sm:justify-between">
            <p className="w-full text-xs font-semibold text-[#9CA3AF] sm:w-auto sm:text-left">
              Tudo para estudar melhor
            </p>
            <span className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563]">
              <Mic2 size={16} className="text-[#7C3AED]" /> Grave aulas
            </span>
            <span className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563]">
              <Upload size={16} className="text-[#7C3AED]" /> Envie arquivos
            </span>
            <span className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563]">
              <BookOpen size={16} className="text-[#7C3AED]" /> Revise com IA
            </span>
            <span className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563]">
              <Languages size={16} className="text-[#7C3AED]" /> Estude em outros idiomas
            </span>
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-24 px-4 py-14 sm:px-9 sm:py-28 lg:px-14">
          <div className="mx-auto max-w-[1260px]">
            <div className="max-w-[620px]">
              <p className="text-sm font-semibold text-[#7C3AED]">Como funciona</p>
              <h2 className="mt-3 break-words text-[2rem] font-medium leading-[1.08] tracking-[-.04em] sm:text-6xl sm:leading-[1.04] sm:tracking-[-.06em]">
                Do conteúdo à revisão, sem complicar.
              </h2>
              <p className="mt-5 max-w-[520px] leading-7 text-[#6B7280]">
                Capture o que está sendo explicado. O Pineapple Note organiza o material para você
                voltar, praticar e aprender no seu ritmo.
              </p>
            </div>
            <div className="mt-12 grid gap-3 md:grid-cols-3 md:gap-4">
              {workflow.map(({ number, title, description, icon: Icon }) => (
                <article
                  key={number}
                  className="rounded-[22px] border border-[#E5E7EB] bg-white p-5 sm:p-7"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#9CA3AF]">{number}</span>
                    <span className="pastel-circle pastel-yellow h-10 w-10">
                      <Icon size={18} />
                    </span>
                  </div>
                  <h3 className="mt-6 text-xl font-semibold tracking-[-.035em] sm:mt-8">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#6B7280]">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="recursos" className="scroll-mt-24 px-4 py-14 sm:px-9 sm:py-28 lg:px-14">
          <div className="mx-auto max-w-[1260px]">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div className="max-w-[680px]">
                <p className="text-sm font-semibold text-[#7C3AED]">Recursos</p>
                <h2 className="mt-3 break-words text-[2rem] font-medium leading-[1.08] tracking-[-.04em] sm:text-6xl sm:leading-[1.04] sm:tracking-[-.06em]">
                  Capture, organize e aprenda.
                </h2>
              </div>
              <p className="max-w-[390px] leading-7 text-[#6B7280]">
                Suas aulas viram uma base de estudo que você pode consultar de vários jeitos.
              </p>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:gap-4">
              {featureItems.map(({ icon: Icon, title, description }, index) => (
                <article
                  key={title}
                  className="rounded-[20px] border border-[#E5E7EB] bg-white px-4 py-6 sm:px-5 sm:py-7"
                >
                  <span
                    className={`pastel-circle h-11 w-11 ${
                      [
                        "pastel-pink",
                        "pastel-yellow",
                        "pastel-mint",
                        "pastel-blue",
                        "pastel-peach",
                        "pastel-lavender",
                      ][index % 6]
                    }`}
                  >
                    <Icon size={19} strokeWidth={1.9} />
                  </span>
                  <h3 className="mt-5 text-base font-semibold tracking-[-.02em]">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#6B7280]">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="dispositivos" className="px-4 py-14 sm:px-9 sm:py-28 lg:px-14">
          <div className="mx-auto grid max-w-[1260px] items-center gap-8 rounded-3xl border border-[#E5E7EB] bg-white px-5 py-8 sm:px-10 sm:py-12 lg:grid-cols-[1fr_auto] lg:gap-10 lg:px-14 lg:py-14">
            <div className="max-w-[680px]">
              <p className="text-sm font-semibold text-[#7C3AED]">Para computador e celular</p>
              <h2 className="mt-3 break-words text-[2rem] font-medium leading-[1.08] tracking-[-.04em] sm:text-6xl sm:leading-[1.03] sm:tracking-[-.06em]">
                Sua atenção fica na aula. Suas notas ficam com você.
              </h2>
              <p className="mt-5 max-w-[560px] leading-7 text-[#6B7280]">
                Acesse seus materiais pelo navegador e continue de onde parou, no seu próprio ritmo.
              </p>
            </div>
            <Link
              to="/auth"
              search={{ mode: "signup" }}
              className="inline-flex h-12 w-full items-center justify-center gap-2 self-start rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-6 text-sm font-semibold text-white transition hover:opacity-90 sm:w-auto lg:self-center"
            >
              Criar minha conta <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        <section
          id="perguntas"
          className="scroll-mt-24 border-t border-[#E5E7EB] px-4 py-14 sm:px-9 sm:py-24 lg:px-14"
        >
          <div className="mx-auto grid max-w-[1260px] gap-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-20">
            <div>
              <p className="text-sm font-semibold text-[#7C3AED]">Dúvidas</p>
              <h2 className="mt-3 break-words text-[2rem] font-medium leading-[1.08] tracking-[-.04em] sm:text-6xl sm:leading-[1.04] sm:tracking-[-.06em]">
                Perguntas frequentes.
              </h2>
            </div>
            <div className="divide-y divide-[#E5E7EB] rounded-3xl border border-[#E5E7EB] bg-white px-5 sm:px-6">
              {faqs.map((faq) => (
                <details key={faq.question} className="group py-5">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold">
                    <span>{faq.question}</span>
                    <ChevronDown
                      size={18}
                      className="shrink-0 text-[#6B7280] transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <p className="mt-3 max-w-[700px] pr-2 text-sm leading-6 text-[#6B7280] sm:pr-8">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E7EB] px-4 py-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:px-9 lg:px-14">
        <div className="mx-auto flex max-w-[1260px] flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2.5"
            aria-label="Pineapple Note — início"
          >
            <img
              src="/pineapple-note-app-icon.png"
              alt=""
              className="h-8 w-8 rounded-full object-cover"
            />
            <span className="text-sm font-semibold tracking-[-.03em]">Pineapple Note</span>
          </Link>
          <span className="text-xs text-[#6B7280]">
            © {new Date().getFullYear()} Pineapple Note · Desenvolvido pela Decode Analytics
          </span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[#4B5563]">
            <Link
              to="/termos"
              className="inline-flex min-h-10 items-center transition hover:text-black"
            >
              Termos de Uso
            </Link>
            <Link
              to="/privacidade"
              className="inline-flex min-h-10 items-center transition hover:text-black"
            >
              Privacidade
            </Link>
          </span>
          <a
            href="#inicio"
            className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-[#4B5563] transition hover:text-black"
          >
            Voltar ao topo <ArrowDown size={13} className="rotate-180" />
          </a>
        </div>
      </footer>
    </div>
  );
}
