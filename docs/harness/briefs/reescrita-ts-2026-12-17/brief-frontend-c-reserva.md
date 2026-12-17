# Brief: Frontend C, reserva (calendário, endereço, agendamento e confirmação)
Para: Frontend
Objetivo: implementar o fluxo de reserva: componentes `Calendar` e `AddressFields`, a página `BookingPage` (`/reservar/:id`) e a página `BookingDonePage` (`/agendamento/:bookingId`).
Por quê: agendar é a ação central da Glam. A pessoa escolhe serviço, dia, horário e local, e a tela nunca deixa marcar dia passado, horário ocupado ou horário que já passou hoje.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção) e `docs/harness/FLUXO.md`.
2. Este brief, até o fim.
3. Os arquivos da base compartilhada citados em "Contexto mínimo" (só leitura).

Se algo neste brief estiver ambíguo, ou pedir uma decisão que ele não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 1, 2, 4 e 6. Plano: decisões D5 e D7; critérios C1, C3, C7 e C11.

Rotas (já em `src/App.tsx`, já protegidas por `RequireAuth`): `/reservar/:id` = `BookingPage` e `/agendamento/:bookingId` = `BookingDonePage`. Quem não está logado já é levado a `/entrar?voltar=...` antes de a sua página aparecer; mesmo assim sua página trata `user === null` devolvendo `null`.

Regras de negócio que NÃO são suas (REGRAS, regra 2): grade do calendário e horários ficam em `src/lib/calendar.ts`; conflito de horário fica em `src/services/bookings.ts`; CEP em `src/lib/validation.ts` e `src/services/cep.ts`. Sua tela só chama essas funções.

Página 404: `src/pages/NotFoundPage.tsx` é do Frontend A (escrita ao mesmo tempo que a sua; já exporta default e não tem props). Importe `import NotFoundPage from './NotFoundPage';` e use `return <NotFoundPage />;` quando o profissional ou a reserva não existir. Não edite esse arquivo.

### Base compartilhada de interface (somente leitura)
Funções e componentes (assinaturas reais):
- `src/components/PageTitle.tsx`: `export function usePageTitle(title: string): void` (título da aba vira "Título | Glam"; com `''` vira só "Glam"). Chame uma vez por página.
- `src/components/DemoNotice.tsx`: `export function DemoNotice({ children }: { children?: ReactNode })`. Gera `<p className="alert alert--info" role="note">`. Sem `children`, mostra "Demonstração: ainda não há servidor. Os dados ficam salvos só neste navegador."
- `src/components/Icon.tsx`: `export function Icon({ name, size = 20, className, title }: { name: IconName; size?: number; className?: string; title?: string })`. Nomes válidos de `IconName`: `award`, `map`, `calendar`, `wallet`, `person`, `star`, `boxes`, `thumb`, `bag`, `bolt`, `home`, `store`, `menu`, `close`, `chevronLeft`, `chevronRight`, `chevronDown`, `check`, `search`, `clock`, `pin`, `instagram`, `logout`, `scissors`. Sem `title` o ícone é decorativo (`aria-hidden`).
- `src/components/Avatar.tsx`: `export function Avatar({ name, size = 96 }: { name: string; size?: number })` (iniciais; decorativo).
- `src/components/Rating.tsx`: `export function Rating({ value }: { value: number })` (etiqueta com estrela e nota, ex. "4,9").
- `src/components/ProfessionalCard.tsx`: `export function ProfessionalCard({ professional }: { professional: Professional })`. Já traz avatar, nome, categoria, nota, "a partir de R$ X" e os botões "Detalhes" e "Reservar". Não reimplemente.
- `src/components/RequireAuth.tsx`: já envolve as rotas protegidas em `src/App.tsx`. Você não usa.

Classes globais prontas (`src/styles/base.css` e `src/styles/components.css`), use estas em vez de criar parecidas:
- Estrutura: `container`, `section` (padding vertical), `section-title` (título grande e leve), `eyebrow` (rótulo dourado em caixa alta), `visually-hidden`.
- Botões (serve em `<button>` e em `<Link>`): `btn` + `btn--primary` (dourado) | `btn--outline` | `btn--ghost` | `btn--danger`; extras `btn--sm`, `btn--block`.
- Cartões: `card`, `card--dark`, `card--hover`.
- Grades: `grid` + `grid--2` | `grid--3` | `grid--4` (colunas automáticas, responsivas).
- Formulário: `field` (bloco do campo), `field__label`, `field__hint`, `field__error`, `input` (também para `<input>` de texto, e-mail, senha, data, busca), `select` (para `<select>`), `fieldset` (com `<legend>`), `choice-group` + `choice` (opções em pílula). Estrutura de opção:
  `<label className="choice"><input type="radio" name="x" value="v" checked={...} onChange={...} />Texto</label>` (o `<input>` fica escondido pelo CSS; o texto do `<label>` é o nome acessível).
- Avisos: `alert` + `alert--error` | `alert--info` | `alert--success`. Para erro dinâmico, adicione `role="alert"`.
- Etiqueta: `tag`, `tag--accent`.
- Estado vazio: `empty` (caixa tracejada centralizada).
- Variáveis (`src/styles/tokens.css`): `--color-bg`, `--color-surface`, `--color-surface-2`, `--color-border`, `--color-text`, `--color-text-strong`, `--color-accent`, `--color-accent-hover`, `--color-on-accent`, `--color-danger`, `--color-success`, `--font-sans`, `--radius-sm`, `--radius`, `--radius-lg`, `--radius-pill`, `--space-1` a `--space-8`, `--container`, `--header-h`, `--shadow`, `--transition`.
- O `Layout` já coloca Header e Footer e envolve sua página em `<main id="conteudo">`. Sua página NÃO repete cabeçalho nem rodapé. O primeiro elemento da página deve ser `<section className="container section ...">` (ou `<div className="container ...">`).

### Funções e serviços que você usa (somente leitura)
`src/lib/calendar.ts` (o mês é 0 a 11, como em `Date`):
```ts
export const WEEKDAYS_SHORT: readonly ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']
export const MONTHS: readonly ['Janeiro', ..., 'Dezembro']  // 12 nomes
export interface CalendarCell { iso: string /* AAAA-MM-DD */; day: number; inMonth: boolean; isPast: boolean; isToday: boolean }
export function buildMonthGrid(year: number, month: number, today: Date = new Date()): CalendarCell[]  // semanas completas, domingo a sábado
export const TIME_SLOTS: readonly string[]  // '09:00' a '19:00', 11 horários
export function availableSlots(dateISO: string, now: Date = new Date()): string[]  // tira horários que já passaram quando a data é hoje
```
`src/services/bookings.ts`:
```ts
export class BookingError extends Error {}
export async function createBooking(userId: string, input: NewBookingInput): Promise<Booking>  // lança BookingError em conflito ou domicílio sem endereço
export async function getBooking(userId: string, id: string): Promise<Booking | null>
export async function takenSlots(professionalId: string, data: string): Promise<string[]>  // horários ocupados ('HH:MM') do profissional na data (AAAA-MM-DD)
```
`src/services/cep.ts`:
```ts
export interface CepResult { logradouro: string; bairro: string; cidade: string; uf: string }
export class CepError extends Error { readonly kind: 'invalido' | 'nao-encontrado' | 'rede' }
export async function lookupCep(cep: string, fetcher: typeof fetch = fetch): Promise<CepResult>
```
(As mensagens de `CepError` já vêm em português: "CEP precisa ter 8 dígitos.", "CEP não encontrado.", "Não foi possível consultar o CEP agora. Preencha o endereço manualmente.")
`src/lib/masks.ts`: `maskCEP(value: string): string` ("01001000" vira "01001-000").
`src/lib/validation.ts`: `isValidCEP(value: string): boolean` (8 dígitos).
`src/lib/format.ts`: `formatCurrency(value: number): string`, `formatDateLong(iso: string): string` (ex.: "sexta-feira, 18 de dezembro"), `formatDateBR(iso: string): string` ("18/12/2026"), `toISODate(date: Date): string`.
`src/services/catalog.ts`: `getProfessional(id: string): Promise<Professional | null>`.
`src/context/AuthContext.tsx`: `useAuth(): { user: User | null; signIn; signUp; signOut }` (você só usa `user`).
`src/data/categories.ts`: `getCategory(id: string | undefined): Category | undefined`, `LOCATION_LABEL`.

### Tipos e dados (somente leitura)
`src/types.ts`:
```ts
export type CategoryId = 'barbeiro' | 'cabeleireiro' | 'manicure' | 'maquiador';
export type ServiceLocation = 'domicilio' | 'estabelecimento';
export interface Category { id: CategoryId; label: string; plural: string; description: string }
export interface Professional { id: string; nome: string; categoria: CategoryId; locais: ServiceLocation[]; avaliacao: number; precoMedio: number; endereco: string | null; servicos: string[]; bio: string }
export interface Address { cep: string; logradouro: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string }
export interface User { id: string; nome: string; sobrenome: string; email: string; celular: string; nascimento: string; endereco: Address | null; criadoEm: string }
export interface SignUpInput { nome: string; sobrenome: string; email: string; celular: string; cpf: string; nascimento: string; senha: string; endereco: Address | null }
export type BookingStatus = 'confirmado' | 'cancelado';
export interface Booking { id: string; userId: string; professionalId: string; servico: string; data: string /* AAAA-MM-DD */; horario: string /* HH:MM */; local: ServiceLocation; endereco: Address | null; paraQuem: string; status: BookingStatus; criadoEm: string }
export type NewBookingInput = Omit<Booking, 'id' | 'userId' | 'status' | 'criadoEm'>;
```
`src/data/categories.ts`: `CATEGORIES: readonly Category[]` (nesta ordem: barbeiro, cabeleireiro, manicure, maquiador; `plural` = "Barbeiros", "Cabeleireiros", "Manicures", "Maquiadores"), `getCategory(id: string | undefined): Category | undefined`, `isCategoryId(id: string | undefined): id is CategoryId`, `LOCATION_LABEL: Record<ServiceLocation, string>` (`domicilio` = "Na sua casa", `estabelecimento` = "No estabelecimento").
`src/data/professionals.ts`: `PROFESSIONALS: readonly Professional[]` (40 profissionais de demonstração, 10 por categoria). Use só por serviço; a tela não importa esse arquivo.

## Pode tocar (caminhos exatos; só estes)
- `src/components/Calendar.tsx`: componente de calendário de um mês (export nomeado `Calendar`) (arquivo novo)
- `src/components/Calendar.css`: estilos do calendário (prefixo `calendar`) (arquivo novo)
- `src/components/AddressFields.tsx`: campos de endereço com busca de CEP (exports `AddressFields` e `EMPTY_ADDRESS`); sem `.css` próprio: o layout dele fica em `BookingPage.css` (prefixo `address-fields`) (arquivo novo)
- `src/pages/BookingPage.tsx`: página de reserva (hoje é um esqueleto; substitua o conteúdo todo)
- `src/pages/BookingPage.css`: estilos da reserva e da confirmação (prefixos `booking-` e `address-fields`) (arquivo novo)
- `src/pages/BookingDonePage.tsx`: página de confirmação (sem `.css` próprio: importa `./BookingPage.css`) (hoje é um esqueleto; substitua o conteúdo todo)

## Não tocar
- Toda a base compartilhada: `src/types.ts`, `src/data/**`, `src/services/**`, `src/lib/**`, `src/context/**`, `src/styles/**`, `src/App.tsx`, `src/main.tsx`, `src/test/**`.
- Os componentes existentes: `src/components/Avatar.*`, `DemoNotice.tsx`, `Footer.*`, `Header.*`, `Icon.tsx`, `Layout.tsx`, `PageTitle.tsx`, `ProfessionalCard.*`, `Rating.tsx`, `RequireAuth.tsx`.
- `index.html`, `public/**`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `vercel.json`, `.github/**`, `README.md`, `AGENTS.md`, `docs/**`.
- Qualquer arquivo de teste (`*.test.ts`, `*.test.tsx`): não crie nem edite (os testes de página são de outra fase).
- Arquivos de outro executor (Frontend A (home, quem somos, 404)): `src/pages/HomePage.tsx`, `src/pages/HomePage.css`, `src/pages/AboutPage.tsx`, `src/pages/AboutPage.css`, `src/pages/NotFoundPage.tsx`.
- Arquivos de outro executor (Frontend B (categoria e perfil)): `src/pages/CategoryPage.tsx`, `src/pages/CategoryPage.css`, `src/pages/ProfessionalPage.tsx`, `src/pages/ProfessionalPage.css`.
- Arquivos de outro executor (Frontend D (conta)): `src/pages/SignUpPage.tsx`, `src/pages/LoginPage.tsx`, `src/pages/AuthPages.css`, `src/pages/AccountPage.tsx`, `src/pages/AccountPage.css`.

## Convenções de código (valem para todo arquivo novo ou editado)
- Página: `export default function NomeDaPagina()`. O `src/App.tsx` já importa o default.
- Componente compartilhado: export nomeado (ex.: `export function Calendar`).
- Importe rotas de `'react-router'` (nunca `react-router-dom`): `Link`, `useParams`, `useNavigate`, `useSearchParams`, `Navigate`.
- TypeScript estrito: sem `any`; tipos entram com `import type { X } from '...'` (a opção `verbatimModuleSyntax` exige); ler array por índice pode dar `undefined` (`noUncheckedIndexedAccess`), então trate; variável ou parâmetro sem uso é erro.
- Não escreva `import React`. Chame todos os hooks ANTES de qualquer `return` antecipado.
- Todo campo de formulário tem `<label htmlFor="...">` e `id` único. Erro de campo: `<p className="field__error" id="<id>-erro" role="alert">texto</p>`, mais `aria-invalid={true}` e `aria-describedby="<id>-erro"` no campo (só quando há erro).
- Todo `<button>` que não envia formulário leva `type="button"`.
- Nunca recalcule regra de negócio na tela: chame o serviço ou a função de `src/lib`.
- Comentários curtos, em português, sem travessão e sem citar ferramenta.
- Textos da tela em português do Brasil, exatamente como estão neste brief (inclusive acentos e pontuação).

Padrão para carregar dado assíncrono (copie o formato):
```tsx
const [items, setItems] = useState<Professional[] | null>(null); // null = carregando
const [failed, setFailed] = useState(false);
useEffect(() => {
  let cancelled = false;
  listProfessionals({ categoria: 'barbeiro' })
    .then((list) => { if (!cancelled) { setItems(list); setFailed(false); } })
    .catch(() => { if (!cancelled) setFailed(true); });
  return () => { cancelled = true; };
}, []);
```
Mostre: carregando quando `items === null && !failed`; erro quando `failed`; vazio quando `items` é lista vazia; dado nos demais casos.

## Regras de CSS (valem para todo `.css` novo)
- Cada página importa o próprio `.css` no topo do `.tsx` (`import './Nome.css';`).
- Cores SÓ com `var(--...)` de `src/styles/tokens.css`. Proibido hex (`#fff`), `rgb()`, `hsl()` e nome de cor. Permitidos: `transparent`, `currentColor`, `inherit`. Para cor translúcida use `color-mix(in srgb, var(--color-accent) 20%, transparent)`.
- Espaços com `var(--space-1)` a `var(--space-8)`, raios com `var(--radius-sm)`, `var(--radius)`, `var(--radius-lg)`, `var(--radius-pill)`.
- Nomes de classe em BEM com o prefixo da sua página (ex.: `home-hero__title`), para não colidir com as de outros arquivos (o CSS é global).
- Mobile primeiro: o CSS base vale para 320 px; `@media (min-width: 768px)` e `@media (min-width: 1024px)` ampliam.
- Sem rolagem horizontal em 320, 768 e 1280 px: nada com largura fixa maior que o espaço, `min-width: 0` em filhos de grid e flex, `overflow-wrap: anywhere` em texto longo, imagens e ícones com `max-width: 100%`.
- Sem `<hr>` e sem linha divisória decorativa (REGRAS: preferências de texto do dono). Bordas de cartão, campo e tabela são permitidas; linha solta só para enfeitar não.
- Animações curtas e discretas; `base.css` já desliga animação para quem pede menos movimento.

## Passos

### Passo 1. `src/components/Calendar.tsx` e `Calendar.css`
Assinatura exata:
```tsx
interface CalendarProps {
  /** Dia escolhido (AAAA-MM-DD) ou '' quando nenhum. */
  value: string;
  onChange: (iso: string) => void;
  /** Data de referência para "hoje" (padrão: agora). */
  today?: Date;
}
export function Calendar({ value, onChange, today }: CalendarProps)
```
1. Estado do mês exibido: `{ year, month }`, iniciado com o mês de `today ?? new Date()`.
2. Grade: `buildMonthGrid(year, month, today ?? new Date())`. NÃO calcule dias na mão.
3. Estrutura:
```tsx
<div className="calendar" role="group" aria-label="Calendário">
  <div className="calendar__header">
    <button type="button" className="btn btn--ghost btn--sm calendar__nav" aria-label="Mês anterior" disabled={noMesAtual} onClick={...}><Icon name="chevronLeft" size={20} /></button>
    <p className="calendar__title" aria-live="polite">{MONTHS[month]} de {year}</p>
    <button type="button" className="btn btn--ghost btn--sm calendar__nav" aria-label="Próximo mês" onClick={...}><Icon name="chevronRight" size={20} /></button>
  </div>
  <div className="calendar__weekdays" aria-hidden="true">{WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}</div>
  <div className="calendar__grid"> ...células... </div>
</div>
```
   (`MONTHS[month]` pode ser `undefined` para o TypeScript: use `MONTHS[month] ?? ''`.)
4. Célula com `inMonth === false`: `<span className="calendar__empty" aria-hidden="true" />` (espaço vazio, mantém a grade).
5. Célula do mês: `<button type="button" className="calendar__day ..." disabled={cell.isPast} aria-pressed={value === cell.iso} aria-current={cell.isToday ? 'date' : undefined} aria-label={formatDateLong(cell.iso)} onClick={() => onChange(cell.iso)}>{cell.day}</button>`. Classes extras: `is-selected` quando `value === cell.iso`, `is-today` quando `cell.isToday`.
6. Não navegar para meses anteriores ao atual: `noMesAtual` é verdadeiro quando `year`/`month` exibidos são iguais ao ano/mês de `today ?? new Date()`; nesse caso o botão "Mês anterior" fica `disabled`. Para mudar de mês use `new Date(year, month + delta, 1)` e leia `getFullYear()` e `getMonth()`. Não há limite para o mês seguinte.
7. `Calendar.css`: `.calendar` (borda `1px solid var(--color-border)`, `border-radius: var(--radius)`, `background: var(--color-surface-2)`, `padding: var(--space-3)`, `max-width: 100%`); `.calendar__header` (flex, `justify-content: space-between`, `align-items: center`); `.calendar__title` (`margin: 0`, `color: var(--color-text-strong)`, `font-weight: 600`); `.calendar__weekdays` e `.calendar__grid` com `display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-1);`; `.calendar__weekdays span` centralizado, `font-size: 0.75rem`; `.calendar__day` (`min-height: 40px`, `border-radius: var(--radius-sm)`, `border: 1px solid transparent`, `background: var(--color-surface)`, `color: var(--color-text-strong)`, `cursor: pointer`, `padding: 0`); `.calendar__day:hover:not(:disabled)` (borda `var(--color-accent)`); `.calendar__day:disabled` (`opacity: 0.35; cursor: not-allowed`); `.calendar__day.is-today` (borda `var(--color-accent)`); `.calendar__day.is-selected` (`background: var(--color-accent); color: var(--color-on-accent); font-weight: 700`). Em 320 px as 7 colunas precisam caber sem rolagem.

### Passo 2. `src/components/AddressFields.tsx`
Assinatura exata:
```tsx
import type { Address } from '../types';
export type AddressErrors = Partial<Record<keyof Address, string>>;
export const EMPTY_ADDRESS: Address = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' };
interface AddressFieldsProps {
  value: Address;
  onChange: (next: Address) => void;
  errors?: AddressErrors;
  /** Prefixo dos ids, para não repetir id na página. */
  idPrefix?: string; // padrão 'endereco'
}
export function AddressFields({ value, onChange, errors = {}, idPrefix = 'endereco' }: AddressFieldsProps)
```
1. Raiz: `<div className="address-fields">`. Cada campo é um `<div className="field">` com `<label className="field__label" htmlFor="{idPrefix}-{campo}">`. Campos e rótulos exatos (ids com sufixo `cep`, `logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `uf`):
   - "CEP" (`inputMode="numeric"`, `autoComplete="postal-code"`, `maxLength={9}`, `placeholder="00000-000"`). Ao digitar: `onChange({ ...value, cep: maskCEP(e.target.value) })`.
   - "Rua ou avenida" (`autoComplete="address-line1"`; classe extra no `field`: `address-fields__wide`).
   - "Número" (campo de texto simples, pois pode ser "S/N"; `autoComplete="off"`).
   - "Complemento (opcional)".
   - "Bairro".
   - "Cidade".
   - "UF" (`maxLength={2}`, `autoComplete="off"`; ao digitar: `uf: e.target.value.toUpperCase().slice(0, 2)`).
2. Busca de CEP: ao lado do campo CEP (mesma linha, `<div className="address-fields__cep">`), um `<button type="button" className="btn btn--outline" onClick={buscar} disabled={buscando}>` com o texto "Buscar CEP" (e "Buscando..." enquanto espera). `buscar`:
   - `const result = await lookupCep(value.cep);` dentro de `try`. Sucesso: `onChange({ ...latest.current, logradouro: result.logradouro, bairro: result.bairro, cidade: result.cidade, uf: result.uf })` (não apaga número nem complemento) e mostra `<p className="field__hint" role="status">Endereço preenchido. Confira o número e o complemento.</p>`.
   - Falha (`catch`): mensagem = `err instanceof CepError ? err.message : 'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.'`, mostrada em `<p className="field__error" role="alert">` e, logo depois, `<p className="field__hint">Você também pode preencher o endereço manualmente.</p>`. Os campos continuam editáveis sempre (preenchimento manual).
   - `latest` é um `useRef<Address>(value)` atualizado a cada renderização com `useEffect(() => { latest.current = value; });`, para não perder o que a pessoa digitou durante a busca.
   - A mensagem de busca some quando o CEP é alterado.
   - NUNCA chame `fetch` direto: só `lookupCep`. Não passe segundo argumento (o padrão usa o `fetch` global, que os testes substituem).
3. Erros vindos do pai (`errors.cep`, `errors.logradouro`, ...): mostre com o padrão de erro de campo (convenções) em cada campo; a mensagem da busca tem prioridade sobre `errors.cep`.
4. Não guarde estado de endereço aqui: o pai é dono do valor (`value`/`onChange`).

### Passo 3. `src/pages/BookingPage.tsx` e `BookingPage.css`
Divida em dois componentes (só o primeiro é `export default`):
- `BookingPage` (externo): `const { id } = useParams();` `const { user } = useAuth();` estado `professional: Professional | null | undefined` (`undefined` = carregando, `null` = não existe) e `failed`; `useEffect` chama `getProfessional(id ?? '')` (padrão assíncrono). Depois dos hooks: `if (!user) return null;` carregando = `<section className="container section"><p role="status">Carregando...</p></section>`; erro = `<section className="container section"><p className="alert alert--error" role="alert">Não foi possível carregar a reserva. Tente novamente.</p></section>`; `null` = `return <NotFoundPage />;`; com dado = `<BookingForm professional={professional} user={user} />`.
- `BookingForm({ professional, user }: { professional: Professional; user: User })` (interno).

No `BookingForm`:
1. `usePageTitle('Reservar com ' + professional.nome)`.
2. Estado inicial (use inicializadores do `useState`, sem efeito para isso):
   - `servico: string`: se `professional.servicos.length === 1` vale o único serviço, senão `''`.
   - `data: string` = `''`; `horario: string` = `''`.
   - `local: '' | ServiceLocation`: se `professional.locais.length === 1` vale o único local, senão `''`.
   - `paraQuem: 'eu' | 'outra'` = `'eu'`; `nomeOutra: string` = `''`.
   - `endereco: Address` = `EMPTY_ADDRESS`.
   - `taken: string[]` = `[]`; `errors: Record<string, string>` = `{}`; `submitting: boolean`; `formError: string | null`.
3. Horários ocupados: `useEffect` que, quando `data !== ''`, chama `takenSlots(professional.id, data)` e guarda em `taken` (com `cancelled`). Ao trocar a data (`onChange` do calendário): `setData(iso)`, `setHorario('')`, limpe `errors.data` e `errors.horario`.
4. Layout: `<section className="container section booking">`: link `<Link to={`/profissional/${professional.id}`} className="btn btn--ghost btn--sm"><Icon name="chevronLeft" size={16} />Voltar para o perfil</Link>`; `<h1 className="section-title">Reservar com {professional.nome}</h1>`; `<DemoNotice>Demonstração: este agendamento fica salvo só neste navegador e não é enviado a nenhum profissional.</DemoNotice>`; depois `<div className="booking__layout">` com o formulário (`<form className="booking__form" noValidate onSubmit={enviar}>`) e uma `<aside className="card booking__aside">` com `<Avatar name={professional.nome} size={88} />`, `<h2>{professional.nome}</h2>` (classe de fonte menor), categoria (`getCategory(professional.categoria)?.label`), `<Rating value={professional.avaliacao} />` e `<p>Preço médio: {formatCurrency(professional.precoMedio)}</p>`.
5. Dentro do formulário, no topo, se `formError` existir: `<p className="alert alert--error" role="alert" tabIndex={-1} ref={resumoRef}>{formError}</p>` (com `const resumoRef = useRef<HTMLParagraphElement>(null);`).
6. Campos, nesta ordem (cada grupo é um `<fieldset className="fieldset">` com `<legend>`):
   1. Legenda "Qual serviço você quer?". Opções `choice` (`type="radio"`, `name="reserva-servico"`) uma por item de `professional.servicos`. Erro: "Escolha o serviço."
   2. Legenda "Selecione o dia que você quiser!". `<Calendar value={data} onChange={...} />`. Se `data !== ''`, mostre `<p className="field__hint">Dia escolhido: {formatDateLong(data)}.</p>`. Erro: "Escolha o dia."
   3. Legenda "Horário de atendimento". Se `data === ''`: `<p className="field__hint">Escolha um dia para ver os horários.</p>`. Senão: `<div className="choice-group">` com uma opção `choice` (`type="radio"`, `name="reserva-horario"`) para CADA item de `TIME_SLOTS`, texto = o horário (ex.: "09:00"); `disabled` quando `!availableSlots(data).includes(t) || taken.includes(t)`. Se todos estiverem desabilitados: `<p className="field__hint">Não há horários livres neste dia. Escolha outro dia.</p>`. Erro: "Escolha o horário."
   4. Legenda "Onde deseja receber atendimento?". Opções `choice` (`name="reserva-local"`) SÓ para os itens de `professional.locais`, com texto `LOCATION_LABEL[l]`. Erro: "Escolha onde quer ser atendido." Se `local === 'estabelecimento'`: `<p className="field__hint">Endereço do estabelecimento: {professional.endereco ?? 'não informado'}</p>`.
   5. Se `local === 'domicilio'`: legenda "Endereço do atendimento" e `<AddressFields value={endereco} onChange={setEndereco} errors={errosEndereco} idPrefix="reserva" />`.
   6. Legenda "Quem irá receber o atendimento?". Opções `choice` (`name="reserva-para-quem"`): "Eu" (valor `eu`) e "Outra pessoa" (valor `outra`). Se `outra`: campo `<label htmlFor="reserva-nome-outra">Nome da pessoa</label>` + `<input id="reserva-nome-outra" className="input" autoComplete="off" maxLength={80} />`. Erro: "Informe o nome de quem vai receber o atendimento."
7. Botão final: `<button type="submit" className="btn btn--primary btn--block" disabled={submitting}>{submitting ? 'Agendando...' : 'Confirmar agendamento'}</button>`.
8. `enviar(e)`: `e.preventDefault()`; monte os erros (textos exatos acima) e, para o endereço quando `local === 'domicilio'`: `cep` "Informe um CEP válido." (use `isValidCEP`), `logradouro` "Informe a rua ou avenida.", `numero` "Informe o número.", `bairro` "Informe o bairro.", `cidade` "Informe a cidade.", `uf` "Informe a UF." (vazio ou com menos de 2 letras). Verificações extras: `data < toISODate(new Date())` → erro de `data` "Escolha um dia que ainda não passou."; `horario !== ''` mas fora de `availableSlots(data)` → erro de `horario` "Esse horário já passou. Escolha outro." Se houver algum erro: `setErrors(...)`, `setFormError('Confira os campos destacados abaixo.')` e `resumoRef.current?.focus()`; pare. Sem erro: `setSubmitting(true)`, `setFormError(null)` e chame
```ts
const booking = await createBooking(user.id, {
  professionalId: professional.id,
  servico,
  data,
  horario,
  local,                 // já sem '' depois da validação
  endereco: local === 'domicilio' ? { ...endereco, cep: endereco.cep.trim(), logradouro: endereco.logradouro.trim(), numero: endereco.numero.trim(), complemento: endereco.complemento.trim(), bairro: endereco.bairro.trim(), cidade: endereco.cidade.trim(), uf: endereco.uf.trim() } : null,
  paraQuem: paraQuem === 'eu' ? `${user.nome} ${user.sobrenome}` : nomeOutra.trim(),
});
navigate(`/agendamento/${booking.id}`);
```
   (`navigate` vem de `useNavigate()`.) No `catch`: se for `BookingError`, `setFormError(err.message)`, recarregue `taken` com `takenSlots(professional.id, data)` e limpe `horario`; qualquer outro erro: `setFormError('Não foi possível agendar agora. Tente novamente.')`. No `finally`: `setSubmitting(false)`.
9. `BookingPage.css`:
   - `.booking__layout`: 320 px e 768 px = uma coluna; a partir de 1024 px = `grid-template-columns: minmax(0, 1fr) 320px`, `gap: var(--space-6)`, `align-items: start`.
   - Em 768 px o calendário e o grupo de horários podem ficar lado a lado (opcional): se fizer, use `display: grid; grid-template-columns: minmax(0, 340px) minmax(0, 1fr)` só a partir de 768 px, dentro de um `<div className="booking__when">` que envolve os fieldsets "dia" e "horário". Se não fizer, deixe empilhado.
   - `.booking__aside` centralizado, `position: sticky; top: calc(var(--header-h) + var(--space-4))` só a partir de 1024 px.
   - `.address-fields { display: grid; grid-template-columns: minmax(0, 1fr); column-gap: var(--space-4); }`, a partir de 768 px `grid-template-columns: repeat(2, minmax(0, 1fr))`; `.address-fields__wide { grid-column: 1 / -1; }`; `.address-fields__cep { display: flex; gap: var(--space-3); align-items: stretch; }` com o `input` ocupando o espaço (`flex: 1; min-width: 0`).
   - `.booking-summary` (lista `<dl>` da confirmação): `display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3)`; a partir de 768 px `grid-template-columns: 200px minmax(0, 1fr)`; `dt` com `color: var(--color-text)`, `dd` com `color: var(--color-text-strong); margin: 0; overflow-wrap: anywhere`.
10. Estados: carregando (profissional), 404 (profissional inexistente), erro (carga), formulário com erro de campo e erro geral, enviando (botão desabilitado). Não há "vazio" além de "sem horário livre".

### Passo 4. `src/pages/BookingDonePage.tsx`
1. `import './BookingPage.css';` (classes `booking-summary`). Hooks: `const { bookingId } = useParams();` `const { user } = useAuth();`. Estado `result: { booking: Booking; professional: Professional | null } | null | undefined` (`undefined` = carregando, `null` = não encontrado) e `failed`. `useEffect` (só quando `user` existe): `getBooking(user.id, bookingId ?? '')`; se vier `null`, resultado `null`; senão `getProfessional(booking.professionalId)` e junte. Com `cancelled`.
2. `usePageTitle(...)`: "Agendamento confirmado" (ou "Agendamento cancelado" quando `booking.status === 'cancelado'`; enquanto carrega, `''`).
3. Estados: carregando `<section className="container section"><p role="status">Carregando agendamento...</p></section>`; erro `<p className="alert alert--error" role="alert">Não foi possível carregar o agendamento. Tente novamente.</p>`; `null` = `return <NotFoundPage />;` (agendamento que não existe, ou que é de outra pessoa, mostra 404).
4. Com dado: `<section className="container section booking-done">`:
   - `<h1 className="section-title">Agendamento confirmado</h1>` (ou "Agendamento cancelado" quando cancelado).
   - `<DemoNotice>Demonstração: este agendamento fica salvo só neste navegador e não foi enviado a nenhum profissional.</DemoNotice>`
   - `<dl className="card card--dark booking-summary">` com pares `<dt>`/`<dd>` nesta ordem:
     - "Profissional": nome com `<Link to={`/profissional/${booking.professionalId}`}>` (se `professional` for `null`: "Profissional indisponível", sem link).
     - "Serviço": `booking.servico`.
     - "Data": `` `${formatDateLong(booking.data)} de ${booking.data.slice(0, 4)}` `` (ex.: "sexta-feira, 18 de dezembro de 2026").
     - "Horário": `booking.horario`.
     - "Atendimento": `LOCATION_LABEL[booking.local]`.
     - "Endereço": se `booking.endereco`, a função local abaixo; senão `professional?.endereco ?? 'Endereço não informado'`.
     - "Quem recebe": `booking.paraQuem`.
   - Função local (só nesta página):
     ```ts
     function formatAddress(a: Address): string {
       const rua = [a.logradouro, a.numero].filter(Boolean).join(', ');
       const comp = a.complemento ? `, ${a.complemento}` : '';
       return `${rua}${comp}, ${a.bairro}, ${a.cidade}, ${a.uf}, CEP ${a.cep}`;
     }
     ```
   - Botões: `<Link to="/minha-conta" className="btn btn--primary">Ver meus agendamentos</Link>` e `<Link to="/" className="btn btn--outline">Voltar para a página inicial</Link>` (lado a lado, quebram linha em 320 px).

## Critérios de aceite (observáveis)
- [ ] C1: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam (ver nota sobre arquivos de outros executores).
- [ ] C3: `/reservar/<id>` (logado) e `/agendamento/<id>` não têm rolagem horizontal em 320, 768 e 1280 px; as 7 colunas do calendário cabem em 320 px.
- [ ] C7, dia passado: no calendário, todo dia anterior a hoje fica desabilitado; o botão "Mês anterior" fica desabilitado no mês atual.
- [ ] C7, horário: hoje, os horários até agora ficam desabilitados; um horário já reservado (criado antes por `createBooking` para o mesmo profissional e dia) aparece desabilitado.
- [ ] C7, locais: um profissional só de domicílio (ex.: `cabeleireiro-lucas-oliveira`) oferece só "Na sua casa" (já selecionado); um só de estabelecimento (ex.: `cabeleireiro-camila-pereira`) oferece só "No estabelecimento" e mostra o endereço dele; um com os dois (ex.: `cabeleireiro-ana-silva`) oferece os dois e exige a escolha.
- [ ] C7, domicílio: aparece o grupo "Endereço do atendimento"; "Buscar CEP" com 8 dígitos preenche rua, bairro, cidade e UF; se a busca falhar, mostra a mensagem e o preenchimento manual continua funcionando; sem CEP válido, rua, número, bairro, cidade e UF o envio mostra o erro ao lado de cada campo.
- [ ] C7, outra pessoa: "Outra pessoa" mostra o campo "Nome da pessoa" e exige preenchimento; "Eu" usa o nome e sobrenome da conta.
- [ ] C7, confirmação: "Confirmar agendamento" válido chama `createBooking` e leva para `/agendamento/<id>`, que mostra "Agendamento confirmado" com profissional, serviço, data, horário, atendimento, endereço e quem recebe.
- [ ] `/reservar/nao-existe` e `/agendamento/nao-existe` (logado) mostram a página 404.
- [ ] C11: nenhum travessão em texto visível nem em código novo, nenhuma menção a ferramenta de IA, nenhuma cor fora de `tokens.css` em `Calendar.css` e `BookingPage.css`, nenhum `dangerouslySetInnerHTML`, nenhum `<hr>`.
- [ ] Nenhuma chamada a `fetch` fora de `lookupCep`; nenhuma regra de calendário ou de conflito reescrita na tela.

## Comandos de validação
Rode na raiz do projeto (`/home/user/Glam`), nesta ordem, e anote o resultado de cada um:
```
npm run lint
npm run typecheck
npm test
npm run build
```
Observações:
- Outros executores editam outros arquivos ao mesmo tempo, na mesma pasta. Se `typecheck`, `lint` ou `build` falhar por causa de arquivo que NÃO é seu, não corrija: anote o arquivo e o erro em "falhou (externo)" no relato e rode de novo mais tarde.
- Não rode dois `npm run build` ao mesmo tempo que outra pessoa. Se `build` falhar por erro de escrita em `dist/` ou em `node_modules/.tmp/`, espere um minuto e repita uma vez.
- Zero erros e zero avisos (warnings) do `eslint` nos seus arquivos.

## A confirmar (NÃO decida; só relate se notar algo a mais)
- O plano C7 não cita a escolha do serviço, mas `Booking.servico` é obrigatório; este brief inclui o passo "Qual serviço você quer?".
- Não há limite de meses à frente no calendário (só não volta antes do mês atual). O Orquestrador decide se quer um limite.
- `AddressFields` não tem `.css` próprio (a lista de arquivos do plano não prevê); o layout dele vive em `BookingPage.css`. Se o Orquestrador quiser `AddressFields.css`, é arquivo novo a incluir no plano.
- Não existe em `src/` uma função que formate endereço; `formatAddress` fica local em `BookingDonePage.tsx`. O Orquestrador decide se vira função de `src/lib/format.ts`.

## Regras de segurança
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção nem rede real (ViaCEP sempre simulado).
- Não fazer commit, push nem deploy.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA (em código, comentário, texto da tela, nome de arquivo ou relato).
- Não instalar dependência (nada de `npm install <pacote>`). Não mexer em `package.json`, `package-lock.json` nem em arquivos de configuração.
- Nunca usar `dangerouslySetInnerHTML`, `innerHTML` ou `eval`.
- Nunca guardar senha em texto puro, CPF ou dado de cartão.
- Só tocar os arquivos da seção "Pode tocar". Se precisar de outro, pare e peça ao Orquestrador.
- Ler `docs/harness/REGRAS.md` inteiro é obrigatório (regras 1 a 8 e as específicas da Glam).

## Formato do relato de volta
Em português, nesta ordem:
1. Arquivos alterados (caminhos exatos).
2. O que mudou.
3. Estados de tela: com dado, sem dado, carregando, erro (diga onde cada um aparece).
4. Comandos rodados e resultados, em três listas: passou (com contagem), falhou (com a mensagem), não executado (com o motivo).
5. Achados com arquivo e linha, limites e riscos.
6. Pontos "a confirmar" que você notou e não decidiu.
7. Próximo passo sugerido.
Nunca diga que passou sem ter executado.
