import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronDown, Mail, Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/_authenticated/support")({
  head: () => ({ meta: [{ title: "Suporte — Pineapple Note" }] }),
  component: SupportPage,
});

const FAQ = [
  {
    question: "O Pineapple Note é gratuito? Tem plano pago?",
    answer:
      "É gratuito e não tem plano pago: chat, quiz, flashcards, podcast, vídeo, slides e fontes extras são liberados para todo mundo, sem cartão e sem período de teste. Só podem existir limites técnicos reais (como arquivo de até 200 MB) para manter o serviço no ar.",
  },
  {
    question: "Como crio uma nota?",
    answer:
      "Na tela inicial, em “Nova nota”, escolha Gravar áudio, Link da web, PDF/arquivo/texto ou Enviar áudio. Ao salvar, a transcrição e a organização começam sozinhas — você não precisa apertar mais nada.",
  },
  {
    question: "A transcrição não terminou. E agora?",
    answer:
      "Áudios longos continuam processando no servidor mesmo se você fechar a tela. Ao voltar para a nota, ela atualiza sozinha. Se aparecer “Falhou ao organizar”, toque em “Tentar novamente”: o arquivo continua salvo.",
  },
  {
    question: "Quais formatos posso enviar?",
    answer:
      "Áudio e vídeo nos formatos comuns do celular (MP3, M4A, WAV, MP4 etc.) e documentos PDF, DOC, DOCX, PPT, PPTX, TXT e MD, até 200 MB por arquivo. Também dá para colar um link de página ou artigo.",
  },
  {
    question: "Como organizo minhas notas em pastas?",
    answer:
      "Em “Minhas notas”, toque em “Todas as pastas” para criar e filtrar por pasta. Dentro de uma nota, o botão “Adicionar à pasta” coloca aquela nota na pasta que você escolher. Você também pode escolher a pasta ao criar a nota.",
  },
  {
    question: "O chat da tela inicial responde sobre quais notas?",
    answer:
      "Você escolhe o escopo na própria barra: notas recentes, todas as notas ou só a pasta selecionada em “Minhas notas”. A resposta cita de quais notas veio. Para conversar sobre uma nota só, use “Chat com a nota” dentro dela.",
  },
  {
    question: "Posso adicionar outra fonte a uma nota que já existe?",
    answer:
      "Sim: dentro da nota, em Fontes, toque em “+ Adicionar fonte” e envie outro áudio, documento, link ou texto. O conteúdo é processado e incorporado ao resumo e à transcrição da nota.",
  },
  {
    question: "Como exporto ou compartilho uma nota?",
    answer:
      "No topo da nota, “Compartilhar ou exportar” permite copiar o link e as notas em texto, Markdown ou HTML; baixar o resumo em .md, .txt ou .html; gerar PDF pela impressão; exportar quiz e flashcards em CSV ou PDF; e baixar o áudio original e a transcrição. O link abre a nota para quem estiver logado na própria conta.",
  },
  {
    question: "Como edito e formato o resumo de uma nota?",
    answer:
      "Dentro da nota, toque em “Editar”. O editor tem barra de formatação (títulos, negrito, listas, tabela, destaque e mais) e salva sozinho enquanto você digita.",
  },
  {
    question: "Como denuncio uma nota (direitos autorais/DMCA)?",
    answer:
      "Dentro da nota, em “Denunciar nota”, escolha o motivo — incluindo direitos autorais (DMCA) — e conte os detalhes. A equipe analisa pelo painel de administração.",
  },
  {
    question: "Como excluo minha conta?",
    answer:
      "Em Configurações, “Excluir conta”: digite EXCLUIR e confirme sua senha. Isso apaga a conta e todas as notas, sem volta.",
  },
  {
    question: "Preciso de permissão para gravar uma aula?",
    answer:
      "Sim. Grave só com permissão de quem está falando e respeite as regras da sua instituição. O Pineapple Note organiza o conteúdo; a responsabilidade pela gravação é sua.",
  },
  {
    question: "Por que o cadastro pede e-mail institucional?",
    answer:
      "O Pineapple Note foi feito para estudantes, e o cadastro é restrito aos domínios institucionais liberados. Se o seu domínio não é aceito, fale com a gente pelo e-mail abaixo.",
  },
];

function SupportPage() {
  const navigate = useNavigate();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [faqSearch, setFaqSearch] = useState("");
  const normalized = faqSearch.trim().toLowerCase();
  const visibleFaq = FAQ.filter(
    (item) =>
      !normalized ||
      item.question.toLowerCase().includes(normalized) ||
      item.answer.toLowerCase().includes(normalized),
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && faqSearch) setFaqSearch("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [faqSearch]);

  return (
    <AppShell active="suporte">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="break-words text-2xl font-semibold tracking-tight">Suporte</h1>
        <p className="mt-1 max-w-2xl text-sm text-[#6B7280]">
          Respostas rápidas sobre como o Pineapple Note funciona. Não achou o que precisava? Fale
          com a Decode Analytics.
        </p>

        <div className="relative mt-6">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            size={18}
          />
          <input
            value={faqSearch}
            onChange={(event) => {
              setFaqSearch(event.target.value);
              setOpenIndex(0);
            }}
            aria-label="Buscar nas perguntas frequentes"
            placeholder="Buscar ajuda… (ex.: exportar, pasta, excluir)"
            className="h-12 w-full rounded-full border border-[#E5E7EB] bg-white pl-11 pr-11 text-[15px] outline-none transition placeholder:text-[#9CA3AF] focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20"
          />
          {faqSearch && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => setFaqSearch("")}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#6B7280] transition hover:bg-[#F3F4F8]"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <section className="mt-4 overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white">
          {visibleFaq.length === 0 && (
            <div className="px-5 py-10 text-center">
              <p className="text-5xl" aria-hidden="true">
                🍍
              </p>
              <p className="mt-3 font-semibold">Nenhuma resposta encontrada</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-[#6B7280]">
                Nada nas perguntas frequentes combina com “{faqSearch.trim()}”. Tente outro termo ou
                fale com a gente pelo e-mail abaixo.
              </p>
              <button
                type="button"
                onClick={() => setFaqSearch("")}
                className="mt-4 inline-flex min-h-11 items-center rounded-full border border-[#E5E7EB] bg-white px-5 text-sm font-semibold transition hover:border-[#DDD6FE]"
              >
                Limpar busca
              </button>
            </div>
          )}
          {visibleFaq.map((item, index) => {
            const open = openIndex === index;
            return (
              <div key={item.question} className="border-b border-[#E5E7EB] last:border-b-0">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenIndex(open ? null : index)}
                  className="flex min-h-11 w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-[#F9FAFB] sm:px-5"
                >
                  <span className="min-w-0 flex-1 break-words text-[15px] font-semibold">
                    {item.question}
                  </span>
                  <span className="pastel-circle pastel-lavender h-8 w-8">
                    <ChevronDown
                      size={16}
                      className={`transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </span>
                </button>
                {open && (
                  <p className="break-words px-4 pb-5 text-sm leading-6 text-[#6B7280] sm:px-5">
                    {item.answer}
                  </p>
                )}
              </div>
            );
          })}
        </section>

        <section className="mt-4 min-w-0 rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-6">
          <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:flex-wrap sm:items-center">
            <span className="pastel-circle pastel-lavender h-12 w-12 shrink-0">
              <Mail size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-semibold">Falar com a Decode Analytics</h2>
              <p className="mt-0.5 text-sm text-[#6B7280]">
                Conte o que aconteceu e, se der, o título da nota envolvida.
              </p>
            </div>
            <a
              href="mailto:decoanalytics@outlook.com.br?subject=Suporte%20Pineapple%20Note"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-semibold text-white transition hover:opacity-90 sm:w-auto"
            >
              Enviar e-mail
            </a>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate({ to: "/termos" })}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[#E5E7EB] bg-white px-4 text-center text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:flex-none"
            >
              Termos de serviço
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: "/privacidade" })}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[#E5E7EB] bg-white px-4 text-center text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:flex-none"
            >
              Política de Privacidade
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: "/settings" })}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[#E5E7EB] bg-white px-4 text-center text-sm font-medium text-[#374151] transition hover:border-[#DDD6FE] sm:flex-none"
            >
              Configurações da conta
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
