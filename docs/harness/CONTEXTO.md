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
- `src/types.ts`: tipos do domínio. `src/data/`: categorias e os 40 profissionais de demonstração.
- `src/services/`: catálogo, autenticação de demonstração, agendamentos e ViaCEP. Funções assíncronas, para o backend futuro trocar só esta camada.
- `src/lib/`: formatação, validação, máscaras, calendário, localStorage.
- `src/context/AuthContext.tsx`: sessão do usuário.
- `src/components/`: Layout, Header, Footer, Icon, Avatar, Rating, ProfessionalCard, Calendar e demais peças compartilhadas.
- `src/pages/`: uma página por rota, cada uma com seu `.css` ao lado.
- `src/styles/`: `tokens.css` (paleta), `base.css`, `components.css` (botões, cartões, campos, avisos).
- Sem Bootstrap e sem CDN de ícones: ícones SVG em `Icon.tsx`.

## 5. Ambientes, publicação e CI
- Local: `npm install`, `npm run dev`. Qualidade: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- Publicação prevista na Vercel (preset Vite, `vercel.json` com rewrite de SPA). A hospedagem antiga não foi identificada; o dono decide onde publicar.
- CI: `.github/workflows/quality.yml` roda lint, tipos, testes e build em toda PR.
- PR para `main`, merge squash, só com autorização do dono.

## 6. Estado do produto (17/12/2026)
Reescrita completa do protótipo HTML/CSS/JS + Bootstrap para Vite + React + TypeScript, sem backend.

## 7. Pendências com o dono
- Onde publicar (hospedagem antiga não identificada).
- Fotos reais dos profissionais e da equipe (não estão no repositório).
- Backend e banco (fase futura).

## 8. Ferramentas de coordenação
Papéis em `docs/harness/papeis/`. Fluxo em `docs/harness/FLUXO.md`. Planos e briefs em `docs/harness/briefs/`. Relatos em `docs/harness/relatos/`.

## 9. Segurança
Ver regra 3 de `REGRAS.md`.
