import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/termos")({
  head: () => ({ meta: [{ title: "Termos de Uso — Pineapple Note" }] }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-[#f4f1e9] px-4 py-8 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-[#191815] sm:px-9 sm:py-10">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <Link
          to="/"
          className="flex min-h-11 w-fit items-center gap-2.5"
          aria-label="Pineapple Note — início"
        >
          <img
            src="/pineapple-note-app-icon.png"
            alt=""
            className="h-9 w-9 rounded-full object-cover"
          />
          <span className="text-base font-bold tracking-[-0.03em]">Pineapple Note</span>
        </Link>

        <h1 className="mt-8 break-words text-3xl font-bold tracking-tight sm:mt-10 sm:text-4xl">
          Termos de Uso
        </h1>
        <p className="mt-2 text-sm text-[#77746d]">
          Pineapple Note, desenvolvido pela Decode Analytics. Última atualização: 13 de dezembro de
          2026.
        </p>

        <div className="mt-8 space-y-6 text-base leading-7 text-[#3d3b36]">
          <section>
            <h2 className="text-lg font-bold text-[#191815]">O que é o Pineapple Note</h2>
            <p>
              É um aplicativo de estudos que organiza aulas, áudios, vídeos, documentos e links em
              notas, transcrições, resumos, flashcards, quizzes e outras atividades de revisão, com
              apoio de inteligência artificial executada no servidor.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Sua conta</h2>
            <p>
              O cadastro é feito com e-mail institucional aceito pela plataforma. Você é responsável
              por manter sua senha em sigilo e por tudo o que acontece na sua conta. Avise a Decode
              Analytics se suspeitar de acesso não autorizado.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Conteúdo que você envia</h2>
            <p>
              Grave aulas somente com permissão de quem está sendo gravado e respeite direitos
              autorais e as regras da sua instituição. Você continua dono do conteúdo que envia; o
              Pineapple Note usa esse conteúdo apenas para gerar os recursos de estudo da sua
              própria conta. Não envie conteúdo ilegal, de terceiros sem autorização ou dados
              sensíveis de outras pessoas.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Limites da inteligência artificial</h2>
            <p>
              Resumos, transcrições, respostas e atividades são gerados por IA e podem conter erros.
              Confira o material original antes de usar o conteúdo em prova, trabalho ou decisão
              importante. O Pineapple Note é apoio ao estudo, não substitui a aula nem o professor.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Uso aceitável</h2>
            <p>
              Não tente acessar contas ou materiais de outras pessoas, burlar limites de uso,
              sobrecarregar o serviço com automações ou usar a plataforma para fins ilegais. Contas
              que abusarem do serviço podem ser limitadas ou encerradas.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Disponibilidade e mudanças</h2>
            <p>
              O serviço pode passar por manutenção, mudar de recursos ou ficar indisponível por
              falhas de provedores. Estes termos podem ser atualizados; a data no topo indica a
              versão vigente.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Contato</h2>
            <p>
              Dúvidas sobre estes termos: fale com a Decode Analytics pelos canais oficiais da
              empresa. Veja também a{" "}
              <Link to="/privacidade" className="font-semibold underline">
                Política de Privacidade
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
