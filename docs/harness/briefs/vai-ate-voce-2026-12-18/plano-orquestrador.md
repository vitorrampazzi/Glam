# Plano do Orquestrador: destacar que o profissional vai até o cliente (18/12/2026)

Seções relevantes: CONTEXTO 4, 6; REGRAS inteiras.

## Objetivo e porquê
O dono lembrou a ideia central da Glam: você reserva um horário e o profissional vai até você. Ele escolheu (cartão de decisão, 18/12/2026) destacar isso como mensagem principal, mantendo o estabelecimento como opção secundária. Os dados dos 40 profissionais não mudam.

## Decisões (textos aprovados pelo Orquestrador; usar exatamente)
- D1. Título do topo (`HomePage.tsx`, h1): "Reserve um horário e o profissional de beleza vai até você."
- D2. Primeiro parágrafo do topo, trecho final: trocar "prontos para atender em sua casa ou no conforto de seus próprios estabelecimentos." por "prontos para ir até a sua casa no horário que você reservar. Se preferir, alguns também atendem no próprio estabelecimento."
- D3. "Como funciona", passo 2 (ícone `map`): "Escolha onde quer ser atendido: na sua casa, com o profissional indo até você, ou no estabelecimento dele."
- D4. "Vantagens", "Atendimento personalizado": "O profissional vai até você, no dia e horário que preferir. Se quiser, também pode ir ao estabelecimento dele."
- D5. Reserva (`BookingPage.tsx`): quando o profissional atende em domicílio, a opção "Na sua casa" já vem marcada e aparece primeiro; quando só atende no estabelecimento, continua como hoje.
- D6. Cartão do profissional (`ProfessionalCard.tsx`): quando `locais` inclui `domicilio`, mostrar a etiqueta "Vai até você" (classe `tag tag--accent`, já existente em `base.css`).
- D7. Os demais textos do dono ficam como estão.

## Critérios de aceite (observáveis)
- C1. `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` passam.
- C2. A home mostra os textos D1 a D4 exatamente.
- C3. Abrir `/reservar/barbeiro-...` de alguém que atende em casa mostra "Na sua casa" marcado e o formulário de endereço visível sem clique; de alguém só com estabelecimento, nada marcado em casa e o estabelecimento marcado (como hoje).
- C4. Cartões de quem atende em casa mostram "Vai até você"; de quem só atende no estabelecimento, não.
- C5. Sem rolagem horizontal em 320, 768 e 1280 px; sem travessão; sem cor fora de tokens.

## Fases (um dono por arquivo)
| Fase | Executor | Arquivos |
|---|---|---|
| F1 | Frontend (Haiku) | `src/pages/HomePage.tsx`, `src/pages/HomePage.test.tsx`, `src/pages/BookingPage.tsx`, `src/pages/BookingPage.test.tsx`, `src/components/ProfessionalCard.tsx`, `src/components/ProfessionalCard.css` (se precisar), `src/components/ProfessionalCard.test.tsx` |
| F2 | Code review (Sonnet) | só leitura |
| F3 | QA (Haiku) | só leitura, relato em `docs/harness/relatos/` |
| F4 | Release (Haiku) + Orquestrador | commit e push na branch da PR 1; publicação na Vercel autorizada pelo dono |
