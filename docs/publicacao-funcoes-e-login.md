# Publicação das funções de IA e provedores de login

Conta principal do Pineapple Note: themusicaas@gmail.com (Lovable).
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
supabase secrets set GEMINI_API_KEY=<chave>
```

Sem o deploy, o app mostra "Failed to send a request to the Edge Function"
e nenhuma nota é organizada.

## Migration de pastas

Aplicar `supabase/migrations/20261213170000_note_folders_sources.sql`
para pastas/emoji/fontes sincronizarem entre aparelhos. Sem ela, esses
dados salvam só no aparelho.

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
