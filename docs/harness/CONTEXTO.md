# Contexto Glam

Quando esta nota conflitar com o código ou com uma instrução mais nova do dono, vale o código ou o dono, e o conflito é registrado.

## 1. O que é
Glam conecta clientes a cabeleireiros, barbeiros, manicures e maquiadores, com atendimento em casa ou no estabelecimento. Nasceu como TCC do Técnico em TI do Colégio Nossa Senhora de Lourdes (ago a dez de 2024) e fica exposto no LinkedIn do dono (Vitor Rampazzi) como projeto de portfólio.

## 2. Filosofia
Simples, bonito e honesto: o visitante entende em segundos o que é a Glam, encontra um profissional e conclui um agendamento. O que ainda é simulação aparece como simulação.

## 3. Regras
Ver `docs/harness/REGRAS.md` (leitura obrigatória e inteira).

## 4. Arquitetura técnica
- Vite + React 19 + TypeScript (estrito) + React Router. Mesma base da Escola do Dividendo (projeto Vite na Vercel).
- `src/types.ts`: tipos do domínio e da API. `src/data/`: categorias e os 40 profissionais de demonstração (fonte da migração 0002; o bundle do front não importa mais).
- `src/services/`: catálogo, autenticação, agendamentos e ViaCEP. Chamam a API por `src/lib/api.ts` (mesma origem, cookie de sessão, 15 s de limite).
- `src/lib/`: formatação, validação e calendário (compartilhados com o servidor), máscaras, cliente da API e limpeza dos dados antigos do navegador.
- `src/context/AuthContext.tsx`: sessão do usuário.
- `src/components/`: Layout, Header, Footer, Icon, Avatar, Rating, ProfessionalCard, Calendar e demais peças compartilhadas.
- `src/pages/`: uma página por rota, cada uma com seu `.css` ao lado.
- `src/styles/`: `tokens.css` (paleta), `base.css`, `components.css` (botões, cartões, campos, avisos).
- Sem Bootstrap e sem CDN de ícones: ícones SVG em `Icon.tsx`. Fonte Inter servida pelo próprio site (`@fontsource-variable/inter`).
- `api/index.ts`: a única função da Vercel. Toda rota `/api/*` (Hono, base `/api`) chega nela pelo rewrite do `vercel.json`.
- `server/`: configuração (`config.ts`), migrador (`db/migrate.ts`), segurança HTTP (`http/`: origem, corpo, cookie, cabeçalhos, erros), domínio (`domain/`: senha Argon2id, sessão, limites de tentativa, validação com zod, regras de agendamento), repositórios com SQL parametrizado e rotas.
- `db/migrations/`: 0001 (estrutura) e 0002 (catálogo, gerado de `src/data/professionals.ts` por `scripts/generate-catalog-sql.ts`). Banco: MySQL 8.4 nos testes locais e TiDB Cloud Starter (compatível com MySQL) em produção.

## 5. Ambientes, publicação e CI
- Local: `npm install`, `docker compose up -d` (MySQL em 127.0.0.1:3307; `--profile tidb` sobe o TiDB em 127.0.0.1:4000), `npm run db:migrate`, `npm run dev:api` (API em 127.0.0.1:3001) e `npm run dev` (o proxy do Vite leva `/api` à API). Qualidade: `npm run lint`, `npm run typecheck`, `npm test` (sem banco), `npm run test:api` (banco local com nome terminado em `_teste`), `npm run build`.
- Publicado na Vercel (projeto "glam", preset Vite): https://glam-ruddy.vercel.app. O build de produção roda as migrações (`buildCommand` do `vercel.json`). Produção precisa de `APP_SECRET` (32 caracteres ou mais) e da conexão do banco (`DATABASE_URL` ou as variáveis `TIDB_*` da integração TiDB Cloud). Preview só usa `PREVIEW_DATABASE_URL`; sem ela, a API do preview responde 503.
- CI: `.github/workflows/quality.yml` roda lint, tipos, testes, build, `npm audit` e a suíte da API no MySQL 8.4 e no TiDB v8.5.6 em toda PR. CodeQL (`codeql.yml`) e Dependabot semanal.
- PR para `main`, merge squash, só com autorização do dono.

## 6. Estado do produto (19/12/2026)
Reescrita completa do protótipo HTML/CSS/JS + Bootstrap para Vite + React + TypeScript. Fotos originais otimizadas em `public/img/` (hero, profissionais, portfólio, equipe). Backend e banco (missão de 18/12/2026): contas com senha em Argon2id e sessão por cookie `HttpOnly`, catálogo vindo do banco, agendamentos com conflito de horário garantido por índice único, excluir conta, limites de tentativa, conferência de origem, cabeçalhos de segurança e CSP.

## 7. Pendências com o dono
- Criar o banco no TiDB Cloud e ligar na Vercel (feito pelo dono), e pôr o `APP_SECRET` em produção.
- Banco próprio para os previews (`PREVIEW_DATABASE_URL`), se o dono quiser testar previews com dados.

## 8. Ferramentas de coordenação
Papéis em `docs/harness/papeis/`. Fluxo em `docs/harness/FLUXO.md`. Planos e briefs em `docs/harness/briefs/`. Relatos em `docs/harness/relatos/`.

## 9. Segurança
Ver regra 3 de `REGRAS.md`.
