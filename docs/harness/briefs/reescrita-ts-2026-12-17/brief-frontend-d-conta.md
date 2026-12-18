# Brief: Frontend D, cadastro, login e minha conta
Para: Frontend
Objetivo: implementar `SignUpPage` (`/criar-conta`), `LoginPage` (`/entrar`) e `AccountPage` (`/minha-conta`), com validação de campos, erro ao lado do campo, aviso de demonstração e lista de agendamentos com cancelamento.
Por quê: conta, login e agendamento funcionam de verdade no navegador (localStorage) e precisam deixar claro que são uma demonstração. Quem tenta reservar sem login passa por estas telas e volta para a reserva.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção) e `docs/harness/FLUXO.md`.
2. Este brief, até o fim.
3. Os arquivos da base compartilhada citados em "Contexto mínimo" (só leitura).

Se algo neste brief estiver ambíguo, ou pedir uma decisão que ele não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 1, 2, 4 e 6. Plano: decisões D5, D6 e D7; critérios C1, C3, C8, C9, C10 e C11.

DECISÃO D5 (já tomada): o cadastro NÃO tem seção de cartão e NÃO tem seção de endereço. Chame `signUp` com `endereco: null`. O CPF é validado na tela e enviado no campo `cpf` (o tipo exige), mas o serviço não o guarda. Não crie campo de gênero (o tipo `User` não tem).

Regra 2 de `REGRAS.md`: validação de CPF, e-mail, celular e senha SÓ pelas funções de `src/lib/validation.ts`. Nunca escreva regex própria dessas validações.

Rotas (já em `src/App.tsx`): `/criar-conta` = `SignUpPage`, `/entrar` = `LoginPage`, `/minha-conta` = `AccountPage` (esta já protegida por `RequireAuth`). `RequireAuth` manda quem não está logado para `/entrar?voltar=<caminho codificado>`; a `LoginPage` lê esse `voltar`.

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
`src/context/AuthContext.tsx`:
```ts
interface AuthValue { user: User | null; signIn: (email: string, senha: string) => Promise<User>; signUp: (input: SignUpInput) => Promise<User>; signOut: () => void }
export function useAuth(): AuthValue
```
`src/services/auth.ts`: `export class AuthError extends Error {}`. `signUp` lança `AuthError('Já existe uma conta com este e-mail.')` quando o e-mail já existe; `signIn` lança `AuthError('E-mail ou senha incorretos.')` para e-mail ou senha errados. Use sempre as funções do `useAuth()`, nunca o serviço direto (só importe `AuthError` para `instanceof`).
`src/lib/validation.ts`:
```ts
export const onlyDigits: (value: string) => string
export function isValidCPF(value: string): boolean       // dígitos verificadores
export const isValidEmail: (value: string) => boolean
export function isValidCellphone(value: string): boolean // 11 dígitos, terceiro dígito 9
export function passwordProblem(value: string): string | null // null = senha boa; senão a mensagem em português
export function ageOn(birthISO: string, reference: Date = new Date()): number | null // idade completa; null se a data for inválida
```
`src/lib/masks.ts`: `maskCPF(value: string): string` ("529.982.247-25"), `maskCellphone(value: string): string` ("(11) 91234-5678").
`src/lib/format.ts`: `formatDateBR(iso: string): string` ("18/12/2026"), `formatDateLong(iso: string): string` ("sexta-feira, 18 de dezembro"), `toISODate(date: Date): string`.
`src/services/bookings.ts`:
```ts
export class BookingError extends Error {}
export async function listBookings(userId: string): Promise<Booking[]>   // do mais antigo para o mais novo (data e horário)
export async function cancelBooking(userId: string, id: string): Promise<void>
```
`src/services/catalog.ts`: `getProfessional(id: string): Promise<Professional | null>`.
`src/data/categories.ts`: `LOCATION_LABEL`.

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
- `src/pages/SignUpPage.tsx`: cadastro (hoje é um esqueleto; substitua o conteúdo todo)
- `src/pages/LoginPage.tsx`: login (hoje é um esqueleto; substitua o conteúdo todo)
- `src/pages/AuthPages.css`: estilos compartilhados de cadastro e login (prefixo `auth-`); as duas páginas importam este mesmo arquivo (arquivo novo)
- `src/pages/AccountPage.tsx`: minha conta (hoje é um esqueleto; substitua o conteúdo todo)
- `src/pages/AccountPage.css`: estilos da minha conta (prefixo `account-`) (arquivo novo)

## Não tocar
- Toda a base compartilhada: `src/types.ts`, `src/data/**`, `src/services/**`, `src/lib/**`, `src/context/**`, `src/styles/**`, `src/App.tsx`, `src/main.tsx`, `src/test/**`.
- Os componentes existentes: `src/components/Avatar.*`, `DemoNotice.tsx`, `Footer.*`, `Header.*`, `Icon.tsx`, `Layout.tsx`, `PageTitle.tsx`, `ProfessionalCard.*`, `Rating.tsx`, `RequireAuth.tsx`.
- `index.html`, `public/**`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `vercel.json`, `.github/**`, `README.md`, `AGENTS.md`, `docs/**`.
- Qualquer arquivo de teste (`*.test.ts`, `*.test.tsx`): não crie nem edite (os testes de página são de outra fase).
- Arquivos de outro executor (Frontend A (home, quem somos, 404)): `src/pages/HomePage.tsx`, `src/pages/HomePage.css`, `src/pages/AboutPage.tsx`, `src/pages/AboutPage.css`, `src/pages/NotFoundPage.tsx`.
- Arquivos de outro executor (Frontend B (categoria e perfil)): `src/pages/CategoryPage.tsx`, `src/pages/CategoryPage.css`, `src/pages/ProfessionalPage.tsx`, `src/pages/ProfessionalPage.css`.
- Arquivos de outro executor (Frontend C (reserva)): `src/components/Calendar.tsx`, `src/components/Calendar.css`, `src/components/AddressFields.tsx`, `src/pages/BookingPage.tsx`, `src/pages/BookingPage.css`, `src/pages/BookingDonePage.tsx`.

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

### Passo 1. `AuthPages.css` (usado pelas duas páginas de formulário)
- `.auth { max-width: 640px; margin-inline: auto; }`; `.auth__card` (use as classes globais `card` no JSX; aqui só ajustes de espaço); `.auth__row` = uma coluna em 320 px e, a partir de 768 px, `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--space-4);`; `.auth__links { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }`; link de ação em `color: var(--color-accent)` com `text-decoration: underline`.
- Botão de envio com a classe global `btn btn--primary btn--block`.

### Passo 2. `SignUpPage.tsx`
1. `usePageTitle('Criar conta')`. `const { signUp } = useAuth(); const navigate = useNavigate();`
2. Estrutura: `<section className="container section auth">`: `<h1 className="section-title">Criar conta</h1>`; `<DemoNotice>Demonstração: a conta fica salva só neste navegador, sem servidor. A senha não é guardada em texto e o CPF é só conferido, nunca guardado.</DemoNotice>`; `<form className="card auth__card" noValidate onSubmit={enviar}>`.
3. Se `formError` existir, no topo do formulário: `<p className="alert alert--error" role="alert">{formError}</p>`.
4. Fieldset 1, `<legend>Dados pessoais</legend>`. Campos (id, rótulo, detalhes):
   - `cadastro-nome`, "Nome", `autoComplete="given-name"`, `maxLength={60}`.
   - `cadastro-sobrenome`, "Sobrenome", `autoComplete="family-name"`, `maxLength={60}`. (Nome e sobrenome lado a lado em `auth__row`.)
   - `cadastro-nascimento`, "Data de nascimento", `type="date"`, `max={toISODate(new Date())}`, `autoComplete="bday"`.
   - `cadastro-celular`, "Celular", `type="tel"`, `inputMode="tel"`, `autoComplete="tel-national"`, `placeholder="(11) 91234-5678"`, `maxLength={15}`; ao digitar: `maskCellphone(e.target.value)`. (Nascimento e celular lado a lado em `auth__row`.)
   - `cadastro-cpf`, "CPF", `inputMode="numeric"`, `autoComplete="off"`, `placeholder="000.000.000-00"`, `maxLength={14}`; ao digitar: `maskCPF(e.target.value)`. Dica: `<p className="field__hint">Usado só para conferir o número. Não é guardado.</p>`.
5. Fieldset 2, `<legend>Dados da conta</legend>`:
   - `cadastro-email`, "E-mail", `type="email"`, `autoComplete="email"`, `maxLength={120}`.
   - `cadastro-email-confirmacao`, "Confirmar e-mail", `type="email"`, `autoComplete="off"`.
   - `cadastro-senha`, "Senha", `type="password"`, `autoComplete="new-password"`, `maxLength={64}`; dica: "Mínimo de 8 caracteres, com letras e números."
   - `cadastro-senha-confirmacao`, "Confirmar senha", `type="password"`, `autoComplete="new-password"`, `maxLength={64}`.
6. Botão: `<button type="submit" className="btn btn--primary btn--block" disabled={enviando}>{enviando ? 'Criando conta...' : 'Criar sua conta'}</button>`. Abaixo: `<p className="auth__links">Já tem conta? <Link to="/entrar">Entrar</Link></p>`.
7. Estado: um objeto com os 9 valores (`nome, sobrenome, nascimento, celular, cpf, email, emailConfirm, senha, senhaConfirm`) e um `errors: Partial<Record<campo, string>>`. Ao alterar um campo, apague o erro daquele campo.
8. Validação (função `validar(valores, hoje)` no mesmo arquivo, devolve o objeto de erros; só chama as funções de `src/lib`). Textos de erro exatos:
   - nome vazio (após `trim`): "Informe o nome."
   - sobrenome vazio: "Informe o sobrenome."
   - nascimento: vazio → "Informe a data de nascimento."; `ageOn(valor, hoje)` devolve `null` ou número menor que 0 → "Data de nascimento inválida."; menor que 18 → "É preciso ter 18 anos ou mais."
   - celular: `!isValidCellphone(valor)` → "Informe um celular válido com DDD."
   - CPF: `!isValidCPF(valor)` → "CPF inválido."
   - e-mail: `!isValidEmail(valor)` → "Informe um e-mail válido."
   - confirmar e-mail: diferente do e-mail (comparando `trim().toLowerCase()` dos dois) → "Os e-mails não são iguais."
   - senha: use o texto devolvido por `passwordProblem(valor)` (se não for `null`).
   - confirmar senha: diferente da senha → "As senhas não são iguais."
9. `enviar(e)`: `e.preventDefault()`; valide; havendo erro, `setErrors(erros)` e foque o primeiro campo com erro, na ordem acima, com `document.getElementById(<id do campo>)?.focus()`; pare. Sem erro: `setEnviando(true)`, `setFormError(null)` e
```ts
await signUp({ nome: v.nome.trim(), sobrenome: v.sobrenome.trim(), email: v.email.trim(), celular: v.celular, cpf: v.cpf, nascimento: v.nascimento, senha: v.senha, endereco: null });
navigate('/minha-conta', { replace: true });
```
   No `catch`: `err instanceof AuthError` (e-mail repetido) → `setErrors({ email: err.message })` e foque `cadastro-email`; outro erro → `setFormError('Não foi possível criar a conta agora. Tente novamente.')`. No `finally`: `setEnviando(false)`. NÃO guarde a senha nem o CPF em nenhum outro lugar (nem `console.log`, nem estado fora do formulário).

### Passo 3. `LoginPage.tsx`
1. `usePageTitle('Entrar')`. `const { signIn } = useAuth(); const navigate = useNavigate(); const [params] = useSearchParams();`
2. Estrutura: `<section className="container section auth">`: `<h1 className="section-title">Faça seu login</h1>`; se `params.get('voltar')` existir: `<p className="alert alert--info">Entre para continuar.</p>`; `<DemoNotice>Demonstração: não existe servidor. Só entram contas criadas neste navegador.</DemoNotice>`; formulário `card auth__card` com `noValidate`.
3. Campos: `login-email` "E-mail" (`type="email"`, `autoComplete="email"`) e `login-senha` "Senha" (`type="password"`, `autoComplete="current-password"`). Botão `btn btn--primary btn--block`: "Fazer login" (e "Entrando..." enquanto espera). Abaixo: `<p className="auth__links">Ainda não tem conta? <Link to="/criar-conta">Criar conta</Link></p>`.
4. Validação antes de enviar: e-mail com `!isValidEmail(valor)` → erro do campo "Informe um e-mail válido."; senha vazia → "Informe a senha." Havendo erro, mostre e foque o primeiro campo.
5. Envio: `await signIn(email.trim(), senha)`; sucesso → `navigate(destinoSeguro(params.get('voltar')), { replace: true })` com a função local:
```ts
function destinoSeguro(voltar: string | null): string {
  if (voltar && voltar.startsWith('/') && !voltar.startsWith('//') && !voltar.includes('\\')) return voltar;
  return '/minha-conta';
}
```
   Falha: `err instanceof AuthError` → `<p className="alert alert--error" role="alert">{err.message}</p>` (o texto é exatamente "E-mail ou senha incorretos."), não diga qual dos dois campos está errado; outro erro → "Não foi possível entrar agora. Tente novamente." Não limpe o e-mail digitado; limpe só a senha.
6. Se quem abre `/entrar` já estiver logado, NÃO faça redirecionamento especial (a página aparece normalmente).

### Passo 4. `AccountPage.tsx` e `AccountPage.css`
1. `usePageTitle('Minha conta')`. `const { user, signOut } = useAuth(); const navigate = useNavigate();` Depois de todos os hooks: `if (!user) return null;`.
2. Carga dos agendamentos: estado `bookings: Booking[] | null` (`null` = carregando), `names: Record<string, string>` (id do profissional para nome), `failed`, `reload: number`, `confirmingId: string | null`, `cancelError: string | null`. `useEffect` (dependências `[user?.id, reload]`, com `cancelled`): `listBookings(user.id)`; depois, para cada `professionalId` distinto, `getProfessional(id)` (`Promise.all`) e monte `names` (nome, ou "Profissional indisponível" se vier `null`).
3. Classificação (função local, não é regra de negócio de serviço):
```ts
function isUpcoming(b: Booking, now: Date): boolean {
  if (b.status !== 'confirmado') return false;
  const hora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return `${b.data} ${b.horario}` >= `${toISODate(now)} ${hora}`;
}
```
   `proximos` = `bookings.filter(isUpcoming)` (ordem crescente, como vem). `historico` = os demais, do mais recente para o mais antigo (`[...].reverse()`).
4. Estrutura: `<section className="container section account">`:
   - Cabeçalho: `<h1 className="section-title">Minha conta</h1>` e, na mesma linha, `<button type="button" className="btn btn--outline" onClick={sair}><Icon name="logout" size={18} />Sair</button>`.
   - `sair`: `async function sair() { await navigate('/', { replace: true }); signOut(); }`. A ORDEM importa: se chamar `signOut()` antes, o `RequireAuth` redireciona para `/entrar?voltar=%2Fminha-conta` e a pessoa não vai para a home. Foi testado: `await navigate(...)` primeiro e `signOut()` depois termina em `/`.
   - `<DemoNotice>Demonstração: seus dados e agendamentos ficam salvos só neste navegador.</DemoNotice>`
   - Cartão "Seus dados": `<section className="card account__data" aria-labelledby="conta-dados">` com `<h2 id="conta-dados">Seus dados</h2>`, `<Avatar name={`${user.nome} ${user.sobrenome}`} size={72} />` e um `<dl>` (classe `account-data`) com: "Nome" = `${user.nome} ${user.sobrenome}`; "E-mail" = `user.email`; "Celular" = `maskCellphone(user.celular)`; "Data de nascimento" = `formatDateBR(user.nascimento)`; "Endereço" = `Não informado` quando `user.endereco === null`, senão `${a.logradouro}, ${a.numero}, ${a.bairro}, ${a.cidade}, ${a.uf}`; "Conta criada em" = `formatDateBR(user.criadoEm.slice(0, 10))`.
   - `<h2>Próximos agendamentos</h2>` e a lista (passo 5).
   - `<h2>Histórico</h2>` e a lista (passo 5).
5. Cada agendamento: `<li>` dentro de `<ul className="account-list">` (sem marcadores), com `<article className="card card--dark account-booking">`:
   - Linha de cima: `<h3><Link to={`/profissional/${b.professionalId}`}>{names[b.professionalId] ?? '...'}</Link></h3>` e, nos do histórico, uma `<span className="tag">` com "Cancelado" (`status === 'cancelado'`) ou "Concluído" (os demais).
   - `<p>{b.servico}</p>`
   - `<p><Icon name="calendar" size={16} /> {`${formatDateLong(b.data)} de ${b.data.slice(0, 4)} às ${b.horario}`}</p>`
   - `<p><Icon name={b.local === 'domicilio' ? 'home' : 'store'} size={16} /> {LOCATION_LABEL[b.local]}</p>`
   - `<p>Para: {b.paraQuem}</p>`
   - SÓ nos próximos: botão `<button type="button" className="btn btn--danger btn--sm" aria-label={`Cancelar agendamento com ${nome} em ${formatDateBR(b.data)} às ${b.horario}`} onClick={() => setConfirmingId(b.id)}>Cancelar agendamento</button>`. Ao clicar, no lugar do botão aparece `<p>Cancelar este agendamento?</p>` com dois botões: `<button type="button" className="btn btn--danger btn--sm" onClick={() => cancelar(b.id)}>Sim, cancelar</button>` e `<button type="button" className="btn btn--outline btn--sm" onClick={() => setConfirmingId(null)}>Manter agendamento</button>`.
   - `cancelar(id)`: `await cancelBooking(user.id, id)`; depois `setConfirmingId(null)` e `setReload((n) => n + 1)`; em falha `setCancelError('Não foi possível cancelar. Tente novamente.')` mostrado como `<p className="alert alert--error" role="alert">` acima da lista.
6. Estados: carregando `<p role="status">Carregando seus agendamentos...</p>` (no lugar das duas listas); erro `<p className="alert alert--error" role="alert">Não foi possível carregar seus agendamentos. Tente novamente.</p>`; sem próximos `<div className="empty"><p>Você não tem agendamentos futuros.</p><Link to="/#profissionais" className="btn btn--primary">Encontrar um profissional</Link></div>`; sem histórico `<div className="empty"><p>Seu histórico aparece aqui.</p></div>`.
7. `AccountPage.css`: `.account__head` (flex, `justify-content: space-between`, `align-items: center`, `flex-wrap: wrap`, `gap: var(--space-4)`); `.account-data` (`dl` em uma coluna em 320 px; a partir de 768 px `grid-template-columns: 220px minmax(0, 1fr)`; `dd { margin: 0; color: var(--color-text-strong); overflow-wrap: anywhere }`); `.account-list { list-style: none; padding: 0; margin: 0 0 var(--space-6); display: grid; gap: var(--space-4); }` e, a partir de 768 px, `grid-template-columns: repeat(2, minmax(0, 1fr))`; `.account-booking` com `display: flex; flex-direction: column; gap: var(--space-2)`; botões de confirmação em linha com `flex-wrap: wrap`.

## Critérios de aceite (observáveis)
- [ ] C1: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam (ver nota sobre arquivos de outros executores).
- [ ] C3: `/criar-conta`, `/entrar` e `/minha-conta` (logado) não têm rolagem horizontal em 320, 768 e 1280 px.
- [ ] C8: cadastro com campos vazios mostra os 9 erros ao lado dos campos e foca o primeiro; nascimento de menos de 18 anos mostra "É preciso ter 18 anos ou mais."; CPF `111.111.111-11` mostra "CPF inválido."; e-mails diferentes mostram "Os e-mails não são iguais."; senha `abc` mostra "A senha precisa ter pelo menos 8 caracteres."; senha `abcdefgh` mostra "Use letras e números na senha."; senhas diferentes mostram "As senhas não são iguais."; e-mail já usado mostra "Já existe uma conta com este e-mail." ao lado do e-mail; sucesso (CPF `529.982.247-25`, celular `(11) 91234-5678`, senha `abc12345`) entra logado e vai para `/minha-conta`, e o cabeçalho passa a mostrar "Olá, <nome>".
- [ ] C8, honestidade: o cadastro não tem campo de cartão nem de endereço, mostra o aviso de demonstração e a dica de que o CPF não é guardado.
- [ ] C9: login com senha errada mostra "E-mail ou senha incorretos."; login certo volta para o caminho de `?voltar=` (ex.: `/entrar?voltar=%2Freservar%2Fcabeleireiro-ana-silva` volta para `/reservar/cabeleireiro-ana-silva`) ou, sem `voltar`, vai para `/minha-conta`; `?voltar=//outro-site.com` e `?voltar=https://outro-site.com` são ignorados e vão para `/minha-conta`.
- [ ] C10: `/minha-conta` mostra os dados da conta, "Próximos agendamentos" e "Histórico"; cancelar um agendamento futuro (com a confirmação "Sim, cancelar") o move para o histórico como "Cancelado"; "Sair" leva para `/` e o cabeçalho volta a mostrar "Entrar".
- [ ] C11: nenhum travessão em texto visível nem em código novo, nenhuma menção a ferramenta de IA, nenhuma cor fora de `tokens.css` em `AuthPages.css` e `AccountPage.css`, nenhum `dangerouslySetInnerHTML`, nenhum `<hr>`.
- [ ] Nenhuma regex de CPF, e-mail, celular ou senha escrita nas páginas; nada de `console.log`.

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
- O plano C8 manda ir para `/minha-conta` após o cadastro, mesmo que a pessoa tenha chegado por `?voltar=` (o link "Criar conta" da tela de login não repassa o `voltar`). O Orquestrador decide se muda.
- Quem já está logado e abre `/entrar` ou `/criar-conta` vê a página normalmente (sem redirecionamento). O Orquestrador decide se muda.
- Não existe em `src/` uma função que diga se um agendamento é futuro; `isUpcoming` fica local em `AccountPage.tsx`. O Orquestrador decide se vira função de `src/services/bookings.ts`.
- Agendamento passado e não cancelado aparece como "Concluído" (a demonstração não tem como saber se aconteceu). O Orquestrador decide se prefere outro rótulo.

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
