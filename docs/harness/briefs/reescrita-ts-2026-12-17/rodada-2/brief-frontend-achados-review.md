# Brief: corrigir os achados do code review no frontend
Para: Frontend
Objetivo: aplicar as correções de frontend decididas pelo Orquestrador depois do code review.
Por quê: deixar o site mais honesto, seguro e acessível antes da publicação.

## Contexto mínimo
CONTEXTO 4; REGRAS 1, 2 e 3. O backend acabou de criar em `src/lib/calendar.ts`:
- `isPastDate(dateISO: string, now: Date = new Date()): boolean`
- `isUpcoming(dateISO: string, time: string, now: Date = new Date()): boolean`
e `cancelBooking(userId, id, now?)` agora recusa agendamento passado ou já cancelado com `BookingError`.

## Pode tocar (caminhos exatos)
- `src/components/ProfessionalCard.tsx`
- `src/components/Rating.tsx`
- `src/components/Layout.tsx`
- `src/components/Calendar.tsx`
- `src/components/AddressFields.tsx` e `src/components/AddressFields.css` (arquivo novo)
- `src/pages/BookingPage.tsx` e `src/pages/BookingPage.css`
- `src/pages/AccountPage.tsx`
- `src/pages/LoginPage.tsx`
- `src/pages/ProfessionalPage.tsx` e `src/pages/ProfessionalPage.css` (só se a troca de tag exigir)
- `src/pages/HomePage.tsx` e `src/pages/HomePage.css`
- `src/pages/*.test.tsx` só para atualizar textos e expectativas que mudarem por causa destes passos

## Não tocar
- `src/lib/`, `src/services/`, `src/types.ts`, `src/data/`, `src/styles/`, `src/App.tsx`, `src/context/`, configs, `package.json`.

## Passos
1. `ProfessionalCard.tsx`: trocar o texto da etiqueta `a partir de {formatCurrency(p.precoMedio)}` por `Preço médio {formatCurrency(p.precoMedio)}`.
2. `Rating.tsx`: tirar o `aria-label` do `span`; dentro do `span`, deixar o ícone e o número com `aria-hidden="true"` (envolva o número em `<span aria-hidden="true">`) e acrescentar `<span className="visually-hidden">Avaliação {formatRating(value)} de 5</span>`.
3. `Layout.tsx`: no `ScrollManager`, pegar também `key` de `useLocation()` e incluir `key` nas dependências do `useEffect`, para clicar de novo em "Como funciona" rolar até a seção.
4. `Calendar.tsx`: o `aria-label` de cada dia passa a ser `${formatDateLong(cell.iso)} de ${cell.iso.slice(0, 4)}`.
5. `AddressFields`: mover todas as regras `.address-fields*` de `BookingPage.css` para o novo `src/components/AddressFields.css` e importar `./AddressFields.css` em `AddressFields.tsx`. Nada muda no visual.
6. `BookingPage.tsx`:
   a. Trocar `data < toISODate(new Date())` por `isPastDate(data)` importado de `../lib/calendar`. Remover imports que ficarem sem uso.
   b. Ligar o erro do dia ao grupo: no `fieldset` do dia, `aria-describedby={erroData ? 'reserva-data-erro' : undefined}`.
   c. No `return <BookingForm ... />`, acrescentar `key={professional.id}`.
   d. Trocar `<aside className="card booking__aside">` por `<section className="card booking__aside" aria-label="Resumo do profissional">` (fechamento correspondente).
7. `ProfessionalPage.tsx`: trocar `<aside className="card pro-profile__summary">` por `<div className="card pro-profile__summary">` (fechamento correspondente). Se o CSS usa seletor `aside`, ajuste para a classe.
8. `AccountPage.tsx`:
   a. Apagar a função local `isUpcoming` e usar `b.status === 'confirmado' && isUpcoming(b.data, b.horario, now)` com `isUpcoming` importado de `../lib/calendar`. Remover imports sem uso.
   b. A etiqueta do histórico para agendamento confirmado que já passou deixa de ser "Concluído" e passa a ser "Data passada". Cancelado continua "Cancelado".
   c. Se `cancelBooking` lançar `BookingError`, mostrar `err.message` no alerta de erro de cancelamento que já existe.
9. `LoginPage.tsx`:
   a. `destinoSeguro(voltar)` passa a ser: se `voltar` for nulo, devolve `'/minha-conta'`; se `voltar` tiver qualquer caractere de controle (`/[\u0000-\u001F\u007F]/`) ou não começar com `/`, devolve `'/minha-conta'`; senão monta `const url = new URL(voltar, window.location.origin)` dentro de `try` e só devolve `url.pathname + url.search + url.hash` se `url.origin === window.location.origin`; em qualquer outro caso ou erro, `'/minha-conta'`.
   b. Usar `await navigate(...)` dentro do `try`.
10. `HomePage.tsx`: logo depois dos dois botões do hero, acrescentar `<p className="home-hero__note">Projeto de portfólio com profissionais e preços de demonstração.</p>` e, em `HomePage.css`, `.home-hero__note { font-size: 0.85rem; margin-top: var(--space-4); }`. Não mexer em nenhum outro texto da home.

## Critérios de aceite (observáveis)
- [ ] Nenhum cartão mostra "a partir de"; mostram "Preço médio R$ X".
- [ ] `grep -rn "padStart" src/pages` vazio; `grep -n "toISODate(new Date())" src/pages/BookingPage.tsx` vazio.
- [ ] `/entrar?voltar=%2F%09%2Fevil.example` depois do login vai para `/minha-conta`; `?voltar=%2Fprofissionais%2Fbarbeiro` vai para `/profissionais/barbeiro`. Teste disso em `LoginPage.test.tsx`.
- [ ] Histórico mostra "Data passada" para confirmado passado (atualize `AccountPage.test.tsx`).
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` passam.

## Comandos de validação
`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`

## Regras de segurança
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção nem rede real.
- Não fazer commit, push nem deploy. Não instalar dependência.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- Nunca usar `dangerouslySetInnerHTML`. Só cores de `tokens.css`.
- Ler `docs/harness/REGRAS.md` inteiro.

## Formato do relato de volta
Em português: arquivos alterados, o que mudou por passo, comandos e resultados (passou, falhou, não executado com motivo), limites, próximo passo.
