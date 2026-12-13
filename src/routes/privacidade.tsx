import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacidade")({
  head: () => ({ meta: [{ title: "Política de Privacidade — Pineapple Note" }] }),
  component: PrivacyPage,
});

function PrivacyPage() {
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
          Política de Privacidade
        </h1>
        <p className="mt-2 text-sm text-[#77746d]">
          Pineapple Note, desenvolvido pela Decode Analytics. Última atualização: 13 de dezembro de
          2026.
        </p>

        <div className="mt-8 space-y-6 text-base leading-7 text-[#3d3b36]">
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Dados que coletamos</h2>
            <p>
              Dados de conta (nome, e-mail institucional e, se você preencher, instituição e curso),
              os materiais que você envia ou grava (áudio, vídeo, documentos e links), o conteúdo
              gerado a partir deles (transcrição, resumo, flashcards, quiz e conversas com o
              material) e registros técnicos básicos de uso e erro.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Para que usamos</h2>
            <p>
              Para manter sua conta, organizar seus estudos e gerar os recursos do aplicativo. Para
              isso, o conteúdo do material é processado por serviços de inteligência artificial
              contratados (hoje, modelos de IA da NVIDIA e, para transcrição de áudio/vídeo e
              leitura de documentos, do Google), sempre a partir do servidor, sem expor chaves no
              seu navegador. Não vendemos seus dados nem usamos seus materiais para publicidade.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Onde ficam e quem acessa</h2>
            <p>
              Conta e materiais ficam em banco de dados e armazenamento do Supabase, com regras de
              acesso por usuário: cada conta enxerga apenas os próprios materiais. Administradores
              da Decode Analytics podem acessar dados apenas para suporte, segurança e operação da
              plataforma.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Seus direitos</h2>
            <p>
              Você pode excluir materiais dentro do aplicativo a qualquer momento. Para pedir
              acesso, correção ou exclusão dos seus dados e da conta, conforme a LGPD, fale com a
              Decode Analytics pelos canais oficiais da empresa.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Gravações de outras pessoas</h2>
            <p>
              Se você grava aulas ou reuniões, é sua responsabilidade ter permissão de quem aparece
              na gravação e respeitar as regras da sua instituição.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-[#191815]">Mudanças nesta política</h2>
            <p>
              Esta política pode ser atualizada quando o aplicativo mudar. A data no topo indica a
              versão vigente. Veja também os{" "}
              <Link to="/termos" className="font-semibold underline">
                Termos de Uso
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
