# Pineapple Note

[![CI](https://github.com/Kaiqueaurelio/pineapplenote/actions/workflows/ci.yml/badge.svg)](https://github.com/Kaiqueaurelio/pineapplenote/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-React-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Edge%20Functions-3FCF8E?logo=supabase&logoColor=white)

**Sua aula. Organizada pela IA.** Pineapple Note é um aplicativo de estudos para organizar materiais por assunto e conversar sobre cada material com apoio de uma função de IA executada no servidor.

[Aplicativo publicado](https://pineapplenote.vercel.app)

## Como o projeto funciona

```mermaid
flowchart LR
    Student[Estudante] --> App[Aplicativo web]
    App --> DB[Supabase]
    App --> Chat[Edge Function study-chat]
    Chat --> NVIDIA[Provedor NVIDIA]
```

A função study-chat mantém a chave do provedor fora do navegador e exige autenticação. A disponibilidade do chat depende da configuração do Supabase e da chave NVIDIA no ambiente de execução.

## Tecnologias

- React 19, TypeScript e TanStack Start/Router
- Supabase para dados e funções de servidor
- Drizzle para migrações do chat
- Vite e Bun para desenvolvimento e build
- Tailwind CSS e componentes Radix UI

## Executar localmente

Requisitos: Bun instalado.

```bash
git clone https://github.com/Kaiqueaurelio/pineapplenote.git
cd pineapplenote
bun install
bun run dev
```

A configuração local deve seguir o arquivo .env.example. Não inclua chaves reais no Git.

### Configurar o chat

1. Aplique a migração drizzle/migrations/0006_material_chat_messages.sql no projeto Supabase correto.
2. Publique supabase/functions/study-chat/index.ts com validação JWT ativa.
3. Configure NVIDIA_API_KEY em Edge Functions → Secrets. NVIDIA_MODEL é opcional; o padrão no código é meta/llama-3.3-70b-instruct. GEMINI_API_KEY é opcional, só como reserva para transcrever áudio/vídeo e ler PDF/DOC/PPT.
4. Confirme RLS na tabela material_chat_messages e valide que a função atende somente usuários autenticados.

Para desenvolvimento local da Edge Function, use supabase/functions/.env.example como referência e mantenha as credenciais em um arquivo ignorado pelo Git.

## Verificações disponíveis

```bash
bun run lint
bun run typecheck
bun run build
```

O workflow do GitHub Actions também executa verificações de CI em alterações no repositório.

## Estrutura principal

```text
src/                         Aplicação React e rotas
supabase/functions/          Edge Functions: process-material (processa áudio/vídeo/documento/link),
                             ai-tools (chat, tradução, podcast, slides, mapa mental, prova),
                             study-chat (tutor com histórico) e admin-actions
drizzle/migrations/          Migrações do banco de dados
docs/                        Documentação do projeto
.github/workflows/           Automação de CI
```

## Escopo atual

O processamento de áudio, vídeo, documentos e links e as ferramentas de IA dependem das Edge Functions publicadas e da chave NVIDIA configurada no Supabase (áudio/vídeo/PDF/DOC/PPT também precisam da chave Gemini opcional). O cadastro é restrito a e-mails institucionais (domínios gerenciados no painel admin, tabela `signup_email_domains`). Termos de Uso e Política de Privacidade ficam em `/termos` e `/privacidade`.
