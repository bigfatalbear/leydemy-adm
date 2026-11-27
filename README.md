# LEYDEMY — painel administrativo

Painel privado de gestão da LEYDEMY em HTML/CSS/JS puro, pronto para GitHub Pages e integrado à vitrine via Supabase.

## Estrutura

- `index.html` — login, visão geral, anúncios, pedidos e configurações.
- `assets/app.js` — autenticação, dashboard, CRUD, upload/reordenação de fotos, pedidos e sincronização.
- `assets/db.js` — Supabase com fallback local (`localStorage`/`sessionStorage`).
- `assets/config.js` — credenciais, URL da vitrine e WhatsApp.
- `assets/style.css` — tema carvão/dourado do back-office.
- `assets/logo-escuro.svg`, `monograma-l.svg` — identidade vetorial.
- `supabase/schema.sql` — execute no mesmo projeto Supabase da vitrine.

## 1. Configuração

1. Execute `supabase/schema.sql` no projeto Supabase (o mesmo da vitrine).
2. Crie o usuário administrador em Authentication → Users.
3. Preencha `assets/config.js` com `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
4. Confira `VITRINE_URL` — os links copiados no painel apontam para a ficha do produto na vitrine.
5. Habilite Realtime/Replication para `produtos`, `pedidos` e `configuracoes`.
6. Nunca use a `service_role key` no front-end; as políticas RLS do schema liberam escrita apenas para usuários autenticados.

## 2. Fluxo

- **Anúncios:** upload múltiplo com drag-and-drop, compressão antes do upload, primeira foto como principal, status, estoque, categoria, preço e preço promocional. "Copiar link" gera `VITRINE_URL#/produto/slug`.
- **Pedidos:** status Pendente → Pago → Em Produção → Enviado.
- **Configurações:** WhatsApp, mensagem padrão (tokens `{produto}`, `{preco}`, `{link}`), URL do checkout e textos/banner da home.
- **Tempo real:** qualquer alteração aparece na vitrine sem recarregar.

## 3. Deploy

1. Push para `main` do repositório `leydemy-adm`.
2. GitHub → Settings → Pages → Source: `Deploy from a branch` → `main` / `/root`.
3. URL: https://bigfatalbear.github.io/leydemy-adm/
4. O login é implementado no cliente; para produção use sempre Supabase Auth com RLS ativo.

## Modo demonstração

Sem Supabase: login `admin@leydemy.com` / senha `leydemy2026`. Os dados ficam somente neste navegador e não aparecem na vitrine de outros dispositivos.
