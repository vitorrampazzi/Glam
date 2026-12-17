# Brief: regra de "agendamento futuro" num só lugar
Para: Backend
Objetivo: mover a regra "esse horário já passou?" para `src/lib/calendar.ts` e fazer `cancelBooking` recusar agendamento passado ou já cancelado.
Por quê: o code review achou a regra refeita nas páginas (REGRAS 2) e o serviço aceitando cancelar agendamento passado.

## Contexto mínimo
CONTEXTO 4; REGRAS 2. Hoje `AccountPage.tsx` monta `HH:MM` à mão para saber se um agendamento é futuro, e `BookingPage.tsx` compara `data < toISODate(new Date())`. As páginas serão trocadas depois por outro executor, não por você.

## Pode tocar (caminhos exatos)
- `src/lib/calendar.ts`: adicionar duas funções exportadas (abaixo).
- `src/lib/calendar.test.ts`: testes das duas funções.
- `src/services/bookings.ts`: validação em `cancelBooking`.
- `src/services/bookings.test.ts`: testes da validação.
- `src/services/catalog.test.ts`: apagar só a asserção tautológica `expect(PROFESSIONALS).toEqual([...PROFESSIONALS])` (perto da linha 348).

## Não tocar
- Qualquer arquivo em `src/pages/`, `src/components/`, `src/types.ts`, `src/data/`, estilos e configs.
- Assinaturas existentes de `calendar.ts` e `bookings.ts` (só adicionar).

## Passos
1. Em `src/lib/calendar.ts`, adicionar:
   - `export function isPastDate(dateISO: string, now: Date = new Date()): boolean` que devolve `dateISO < toISODate(now)`.
   - `export function isUpcoming(dateISO: string, time: string, now: Date = new Date()): boolean` que devolve `true` quando a data e o horário (`HH:MM`) são posteriores a `now`. Compare a string `${dateISO} ${time}` com a string `${toISODate(now)} ${HH}:${MM}` de `now` (horas e minutos com dois dígitos). Igual a agora conta como não futuro.
2. Em `src/services/bookings.ts`, `cancelBooking(userId, id)` passa a receber um terceiro parâmetro opcional `now: Date = new Date()` e, depois de achar o agendamento:
   - se `target.status === 'cancelado'`, lança `new BookingError('Este agendamento já foi cancelado.')`;
   - se `!isUpcoming(target.data, target.horario, now)`, lança `new BookingError('Não é possível cancelar um agendamento que já passou.')`.
   Importe `isUpcoming` de `../lib/calendar`.
3. Testes com data fixa (`new Date(2026, 11, 17, 10, 0)`), sem `vi.useFakeTimers`:
   - `isPastDate`: 2026-12-16 é passado; 2026-12-17 e 2026-12-18 não.
   - `isUpcoming`: 2026-12-17 09:00 falso; 10:00 falso; 11:00 verdadeiro; 2026-12-18 09:00 verdadeiro; 2026-12-16 23:00 falso.
   - `cancelBooking`: cancelar futuro funciona; cancelar de novo lança "Este agendamento já foi cancelado."; cancelar passado lança "Não é possível cancelar um agendamento que já passou.". Ajuste os testes existentes de `cancelBooking` que usem data passada para passar `now` coerente.

## Critérios de aceite (observáveis)
- [ ] `npm test` passa, com os novos casos acima.
- [ ] `grep -n "isUpcoming\|isPastDate" src/lib/calendar.ts` mostra as duas funções exportadas.
- [ ] A asserção tautológica não existe mais em `catalog.test.ts`.

## Comandos de validação
`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`

## Regras de segurança
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção nem rede real.
- Não fazer commit, push nem deploy. Não instalar dependência.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- Ler `docs/harness/REGRAS.md` inteiro.

## Formato do relato de volta
Em português: arquivos alterados, comandos e resultados (passou, falhou, não executado com motivo), limites, próximo passo.
