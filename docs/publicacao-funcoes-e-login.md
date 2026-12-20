# Publicação das funções de IA e provedores de login

App oficial: pineapplenote.lovable.app / pineapplenote.vercel.app (conta kcaiqueo@gmail.com).
Este documento deixa tudo pronto no GitHub; os passos de painel são os
únicos que não dá para fazer só pelo repositório.

## Edge Functions (resolvem o "Failed to fetch")

As quatro funções já estão no código, em `supabase/functions/`:

- `process-material` — transcrição e organização de áudio/vídeo/documento/link/texto
- `ai-tools` — quiz, flashcards, tradução, podcast, slides, mapa mental, prova, chat global
- `study-chat` — tutor com histórico por material
- `admin-actions` — ações administrativas

Para publicar a partir deste repositório (Supabase CLI, com acesso ao projeto):

```bash
supabase link --project-ref <project-ref>
supabase functions deploy process-material
supabase functions deploy ai-tools
supabase functions deploy study-chat
supabase functions deploy admin-actions
supabase secrets set NVIDIA_API_KEY=<chave-nvapi> NVIDIA_MODEL=nvidia/nemotron-3.5-lightning-30b-a3b
```

Sem o deploy, o app mostra "Failed to send a request to the Edge Function"
e nenhuma nota é organizada.

## Provedor de IA: NVIDIA

Texto (resumo, tópicos, flashcards, quiz, chat, chat global, tradução,
mapa mental, slides, prova e roteiro de podcast) usa a API da NVIDIA
(`https://integrate.api.nvidia.com/v1/chat/completions`, compatível com
OpenAI) com o segredo `NVIDIA_API_KEY`. O modelo é configurável pelo
segredo opcional `NVIDIA_MODEL`; o padrão é `nvidia/nemotron-3.5-lightning-30b-a3b`.

Para cadastrar a chave pela Lovable: abra o projeto Pineapple Note
(conta kcaiqueo@gmail.com) > More > Database > Manage > Edge functions >
Secrets, adicione `NVIDIA_API_KEY` (preferido; o nome `NVIDIA` também é aceito) com a chave `nvapi-...` e salve.
Alternativa: pedir no chat do projeto "cadastre o segredo NVIDIA_API_KEY
com este valor: ..." e depois "publique as Edge Functions process-material,
ai-tools e study-chat". Sem republicar as funções, o código novo não entra.

Limites honestos da NVIDIA nesta API:

- Só a chave NVIDIA é usada. PDF, DOCX e PPTX têm o texto extraído no
  servidor e organizado pela NVIDIA; .doc/.ppt antigos pedem conversão.
  Gravação pelo app transcreve ao vivo no navegador (Chrome, Edge e Safari
  recentes) e a NVIDIA organiza. Áudio enviado em WAV/OGG/OPUS/FLAC tenta o
  ASR hospedado da NVIDIA com a mesma chave; outros formatos e vídeo mostram
  erro claro em português, sem prometer transcrição.
- Podcast em áudio gerado por IA também não existe nesta API: a função
  devolve o roteiro e o app reproduz com a voz do navegador/aparelho.

## Migrations pendentes (painel)

As duas migrations são idempotentes (podem rodar de novo sem erro) e
ficam prontas no repositório; aplicar no SQL editor do painel, nesta
ordem:

1. `supabase/migrations/20261213170000_note_folders_sources.sql` —
   pastas (com emoji/ordem), emoji/idioma da nota e fontes extras.
   Sem ela, esses dados salvam só no aparelho (fallback local honesto
   em `src/lib/note-folders.ts`).
2. `supabase/migrations/20261213220000_note_reports_rich_summary_delete_account.sql` —
   denúncias de nota (`note_reports` com RLS: quem denuncia cria/vê as
   próprias, admin vê e resolve), `summary_html` do editor rich-text e
   a função `delete_my_account()`. Sem ela, denúncias e formatação
   ficam no aparelho e excluir conta mostra erro honesto.

Depois de aplicar, conferir no app: criar pasta em outro aparelho,
denunciar uma nota e ver a denúncia na aba do admin.

## Provedores de login

O frontend já tem os botões e só mostra os provedores ativos no servidor:

- Google — ativo.
- Microsoft (Azure) — ativar no painel de autenticação; o botão aparece sozinho.
- Apple — exige conta Apple Developer (US$ 99/ano), Service ID, Team ID,
  Key ID e chave privada.
- SAML SSO — exige Metadata URL e domínios da instituição; o app pede o
  domínio e chama `signInWithSSO`.

## URLs de autenticação

- Site URL: https://pineapplenote.vercel.app
- Redirect URLs: https://pineapplenote.vercel.app/** e
  https://*.lovable.app/**
