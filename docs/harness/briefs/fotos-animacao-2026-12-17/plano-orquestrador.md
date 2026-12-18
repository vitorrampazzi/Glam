# Plano do Orquestrador: fotos originais e animação do topo (17/12/2026)

Seções relevantes: CONTEXTO 4, 6; REGRAS inteiras (atenção à regra de fotos, linha 21).

## Objetivo e porquê
O dono pediu de volta a animação do protótipo de 2024 (fotos que aparecem e somem no topo da página inicial) e as imagens do site. As fotos originais foram achadas no computador dele e já estão otimizadas no repositório.

## Base já pronta (Orquestrador, congelada para os executores)
- `public/img/hero/hero-01.webp` a `hero-16.webp`: as 16 fotos do topo, na ordem do `index.html` original (a 1 e a 12 são a mesma foto, como no original).
- `public/img/profissionais/<id>.webp`: foto de perfil de cada um dos 40 profissionais.
- `public/img/portfolio/<id>-1.webp` a `-4.webp`: 4 fotos de trabalhos por profissional.
- `public/img/equipe/vitor-longaretti.webp`, `vitor-rampazzi.webp`, `gabriel-gomes.webp`.
- `src/types.ts`: `Professional` ganhou `foto: string` e `portfolio: string[]`.
- `src/data/professionals.ts`: os 40 profissionais com `foto` e `portfolio` preenchidos.
- `src/data/media.ts`: `HERO_PHOTOS` (16 caminhos, em ordem) e `TEAM_PHOTOS` (nome do membro para caminho).
- Dois arquivos citados no código antigo não existiam com a extensão escrita (`imgM/M8888.jpg`, `imgMAQ/m8888.jpeg`); foram usados os de mesmo nome com a extensão real.

## Animação original (referência exata, `css/style.css` de 2024)
- Grade de 4 colunas ao lado do texto, altura máxima 85vh, com o excesso escondido.
- As fotos alternam duas animações de 15 s, `ease-in-out`, infinitas:
  - classe A: 0% cinza e invisível, 50% colorida e visível, 100% cinza e invisível;
  - classe B: o inverso (0% cinza e visível, 50% colorida e invisível, 100% cinza e visível).
- A primeira foto é A, a segunda B, e assim por diante.

## Decisões
- D1. O mosaico de categorias do topo sai e volta a grade de fotos animada, ao lado do texto em telas largas e abaixo dele em telas estreitas. A navegação por categoria continua na seção de profissionais e no menu.
- D1b. Abaixo de 768 px a grade usa 2 colunas e altura máxima 60vh, para as fotos não ficarem minúsculas; a partir de 768 px, 4 colunas e 85vh como no original.
- D1c. `vite.config.ts` processa só o `HomePage.css` nos testes (`css.include`), para que os testes leiam a animação com `?raw`.
- D2. Com `prefers-reduced-motion: reduce`, as fotos ficam paradas, visíveis e coloridas.
- D3. As fotos do topo são decorativas (`alt=""`), com `loading` e `decoding` adequados e largura e altura declaradas para não pular o layout.
- D4. Foto de perfil no cartão, no perfil, na reserva e na equipe; se a imagem falhar ao carregar, aparece o `Avatar` de iniciais. Um componente novo `ProfilePhoto` concentra isso.
- D5. No perfil do profissional entra a seção "Portfólio" com as 4 fotos, com `alt` descritivo ("Trabalho 1 de Ana Silva").
- D6. Na conta do usuário (`AccountPage`) o `Avatar` continua, porque o usuário não tem foto.

## Critérios de aceite (observáveis)
- C1. `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam.
- C2. Home: 16 imagens no topo com `src` em `/img/hero/`, classes alternadas A e B, `@keyframes` com os passos acima, duração 15 s e `infinite`.
- C3. Com movimento reduzido, nenhuma animação nas fotos do topo.
- C4. Cartão, perfil e reserva mostram a foto do profissional; perfil mostra 4 fotos de portfólio com `alt` descritivo.
- C5. "Quem somos" mostra as 3 fotos da equipe.
- C6. Imagem que falha ao carregar vira avatar de iniciais (teste com evento `error`).
- C7. Sem rolagem horizontal em 320, 768 e 1280 px; nenhuma cor fora de `tokens.css`; nenhum travessão em texto corrido; nenhuma URL externa de imagem.

## Fases e responsáveis (um dono por arquivo)
| Fase | Executor | Arquivos (só estes) |
|---|---|---|
| F1 | Frontend A (Haiku) | `src/pages/HomePage.tsx`, `src/pages/HomePage.css`, `src/pages/HomePage.test.tsx` |
| F1 | Frontend B (Haiku) | `src/components/ProfilePhoto.tsx`, `src/components/ProfilePhoto.css`, `src/components/ProfilePhoto.test.tsx`, `src/components/ProfessionalCard.tsx`, `src/components/ProfessionalCard.css`, `src/pages/ProfessionalPage.tsx`, `src/pages/ProfessionalPage.css`, `src/pages/ProfessionalPage.test.tsx`, `src/pages/BookingPage.tsx` (só a troca do avatar), `src/pages/AboutPage.tsx`, `src/pages/AboutPage.css`, `src/pages/AboutPage.test.tsx` |
| F2 | Code review (Sonnet) | só leitura |
| F3 | QA (Haiku) | só leitura, relato em `docs/harness/relatos/` |
| F4 | Release (Haiku) | commit e push na branch da PR 1, depois nova publicação na Vercel (autorizada pelo dono em 17/12/2026) |
