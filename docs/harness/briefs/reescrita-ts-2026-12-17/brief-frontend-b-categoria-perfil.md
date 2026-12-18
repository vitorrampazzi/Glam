# Brief: Frontend B, lista por categoria e perfil do profissional
Para: Frontend
Objetivo: implementar `CategoryPage` (busca, filtro por local e ordenação) e `ProfessionalPage` (perfil completo com botão "Reservar"), com estados de carregamento, vazio, erro e 404.
Por quê: é o caminho do visitante entre a home e o agendamento: achar um profissional da categoria e conferir os detalhes antes de reservar.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção) e `docs/harness/FLUXO.md`.
2. Este brief, até o fim.
3. Os arquivos da base compartilhada citados em "Contexto mínimo" (só leitura).

Se algo neste brief estiver ambíguo, ou pedir uma decisão que ele não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 1, 2, 4 e 6. Plano: decisões D3, D4; critérios C1 a C3, C5, C6 e C11. Regra 2 de `REGRAS.md`: filtro e ordenação de profissionais SÓ em `src/services/catalog.ts`; a tela só chama `listProfessionals`.

Rotas (já existem em `src/App.tsx`): `/profissionais/:categoria` = `CategoryPage` e `/profissional/:id` = `ProfessionalPage`. O botão "Reservar" leva a `/reservar/:id` (a página de reserva é de outro executor; só crie o link).

Página 404: `src/pages/NotFoundPage.tsx` é do Frontend A, que a escreve ao mesmo tempo que você. O `export default` e a ausência de props já estão garantidos. Importe com `import NotFoundPage from './NotFoundPage';` e use `return <NotFoundPage />;`. Não edite esse arquivo.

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

### Serviços e funções que você usa (somente leitura)
`src/services/catalog.ts`:
```ts
export type SortOption = 'relevancia' | 'avaliacao' | 'menor-preco' | 'maior-preco';
export interface ProfessionalFilter { categoria?: CategoryId; local?: ServiceLocation; busca?: string; ordenar?: SortOption }
export async function listProfessionals(filter: ProfessionalFilter = {}): Promise<Professional[]>
export async function getProfessional(id: string): Promise<Professional | null>
```
`src/lib/format.ts`: `formatCurrency(value: number): string` (ex.: "R$ 150"), `formatRating(value: number): string` (ex.: "4,9").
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
- `src/pages/CategoryPage.tsx`: lista por categoria (hoje é um esqueleto; substitua o conteúdo todo)
- `src/pages/CategoryPage.css`: estilos da lista (prefixo `category-`) (arquivo novo)
- `src/pages/ProfessionalPage.tsx`: perfil do profissional (hoje é um esqueleto; substitua o conteúdo todo)
- `src/pages/ProfessionalPage.css`: estilos do perfil (prefixo `pro-profile`) (arquivo novo)

## Não tocar
- Toda a base compartilhada: `src/types.ts`, `src/data/**`, `src/services/**`, `src/lib/**`, `src/context/**`, `src/styles/**`, `src/App.tsx`, `src/main.tsx`, `src/test/**`.
- Os componentes existentes: `src/components/Avatar.*`, `DemoNotice.tsx`, `Footer.*`, `Header.*`, `Icon.tsx`, `Layout.tsx`, `PageTitle.tsx`, `ProfessionalCard.*`, `Rating.tsx`, `RequireAuth.tsx`.
- `index.html`, `public/**`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `vercel.json`, `.github/**`, `README.md`, `AGENTS.md`, `docs/**`.
- Qualquer arquivo de teste (`*.test.ts`, `*.test.tsx`): não crie nem edite (os testes de página são de outra fase).
- Arquivos de outro executor (Frontend A (home, quem somos, 404)): `src/pages/HomePage.tsx`, `src/pages/HomePage.css`, `src/pages/AboutPage.tsx`, `src/pages/AboutPage.css`, `src/pages/NotFoundPage.tsx`.
- Arquivos de outro executor (Frontend C (reserva)): `src/components/Calendar.tsx`, `src/components/Calendar.css`, `src/components/AddressFields.tsx`, `src/pages/BookingPage.tsx`, `src/pages/BookingPage.css`, `src/pages/BookingDonePage.tsx`.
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

### Passo 1. `CategoryPage.tsx` e `CategoryPage.css`
Divida em dois componentes no mesmo arquivo (só o primeiro é `export default`):
- `CategoryPage` (externo): `const { categoria } = useParams();` `const category = getCategory(categoria);` se `!category` → `return <NotFoundPage />;` (categoria inválida mostra 404). Senão → `return <CategoryList key={category.id} category={category} />;`. O `key` faz os filtros zerarem ao trocar de categoria. Nenhum outro hook aqui.
- `CategoryList({ category }: { category: Category })` (interno, não exportado): tem todo o resto.

No `CategoryList`:
1. `usePageTitle(category.plural)`.
2. Estado dos filtros: `busca: string` (começa `''`), `local: '' | ServiceLocation` (começa `''`), `ordenar: SortOption` (começa `'relevancia'`). Carregue com `listProfessionals({ categoria: category.id, local: local || undefined, busca, ordenar })` num `useEffect` com dependências `[category.id, local, busca, ordenar]`, no padrão assíncrono (estado `items: Professional[] | null` e `failed`). NÃO filtre nem ordene na tela.
3. Cabeçalho: `<section className="container section category">`; `<p className="eyebrow">Profissionais</p>`; `<h1 className="section-title">{category.plural}</h1>`; `<p>{category.description}</p>`.
4. `<DemoNotice>Profissionais, avaliações e preços de demonstração. Nenhum deles é uma pessoa real.</DemoNotice>`.
5. Filtros: `<form className="card card--dark category-filters" role="search" aria-label="Filtrar profissionais" onSubmit={(e) => e.preventDefault()}>` com:
   - Campo de busca: `<label className="field__label" htmlFor="categoria-busca">Buscar por nome ou serviço</label>` e `<input id="categoria-busca" type="search" className="input" value={busca} onChange=... placeholder="Digite um nome ou serviço" autoComplete="off" />`, dentro de `<div className="field">`.
   - Local: `<fieldset className="fieldset">` com `<legend>Onde você quer ser atendido?</legend>` e `<div className="choice-group">` com 3 opções `choice` (`type="radio"`, `name="categoria-local"`): "Todos" (valor `''`), "Na sua casa" (`domicilio`), "No estabelecimento" (`estabelecimento`). Use `LOCATION_LABEL` para os dois últimos textos.
   - Ordenação: `<label className="field__label" htmlFor="categoria-ordenar">Ordenar por</label>` e `<select id="categoria-ordenar" className="select">` com `<option value="relevancia">Relevância</option>`, `<option value="avaliacao">Melhor avaliação</option>`, `<option value="menor-preco">Menor preço</option>`, `<option value="maior-preco">Maior preço</option>`.
   - Dentro de `.category-filters`, deixe a `legend` menor (`font-size: 1rem`) e sem margem extra no fieldset (`margin: 0`).
6. Resultado, abaixo dos filtros:
   - Carregando (`items === null && !failed`): `<p role="status">Carregando profissionais...</p>`.
   - Erro (`failed`): `<p className="alert alert--error" role="alert">Não foi possível carregar os profissionais. Tente novamente.</p>`.
   - Com dado (`items.length > 0`): `<p role="status" aria-live="polite">{n} profissionais encontrados</p>` (com `n === 1`: "1 profissional encontrado") e `<div className="grid grid--3">` com `<ProfessionalCard key={p.id} professional={p} />`.
   - Vazio (`items.length === 0`): `<div className="empty"><p>Nenhum profissional encontrado com esses filtros.</p><button type="button" className="btn btn--outline" onClick={limpar}>Limpar filtros</button></div>`. `limpar` volta `busca = ''`, `local = ''`, `ordenar = 'relevancia'`.
7. Layout dos filtros: 320 px = tudo em uma coluna; 768 px = grade de 2 colunas (busca e ordenação lado a lado; local ocupa as 2 colunas); 1024 px ou mais = 1 linha com 3 colunas (`grid-template-columns: 2fr 2fr 1fr` ou parecido, a seu critério, sem estourar a largura). Use `min-width: 0` nos filhos.

### Passo 2. `ProfessionalPage.tsx` e `ProfessionalPage.css`
1. `const { id } = useParams();` Estado `professional: Professional | null | undefined` (`undefined` = carregando, `null` = não existe) e `failed`. `useEffect` chama `getProfessional(id ?? '')` (padrão assíncrono, com `cancelled`). Todos os hooks antes de qualquer `return`.
2. `usePageTitle(professional?.nome ?? '')`.
3. Estados:
   - Carregando: `<section className="container section"><p role="status">Carregando perfil...</p></section>`.
   - Erro (`failed`): `<section className="container section"><p className="alert alert--error" role="alert">Não foi possível carregar este perfil. Tente novamente.</p></section>`.
   - `null`: `return <NotFoundPage />;` (profissional que não existe mostra 404).
4. Com dado (`const category = getCategory(professional.categoria);`), estrutura de `<section className="container section pro-profile">`:
   - Link de volta: `<Link to={`/profissionais/${professional.categoria}`} className="btn btn--ghost btn--sm"><Icon name="chevronLeft" size={16} />Voltar para {category?.plural}</Link>`.
   - Coluna de resumo (`<aside className="card pro-profile__summary">`): `<Avatar name={professional.nome} size={128} />`; `<h1 className="pro-profile__name">{professional.nome}</h1>`; `<p>{category?.label}</p>`; `<Rating value={professional.avaliacao} />`; `<p className="pro-profile__price">Preço médio: {formatCurrency(professional.precoMedio)}</p>`; botão `<Link to={`/reservar/${professional.id}`} className="btn btn--primary btn--block">Reservar</Link>`.
   - Coluna de conteúdo (`<div className="pro-profile__content">`):
     1. `<DemoNotice>Perfil de demonstração: este profissional, a nota e o preço são fictícios.</DemoNotice>`
     2. `<h2>Onde atende</h2>` e uma lista de etiquetas (`<ul>` sem marcadores, `<li className="tag">`) com `LOCATION_LABEL[local]` para cada item de `professional.locais`, com `<Icon name="home" size={14} />` para `domicilio` e `<Icon name="store" size={14} />` para `estabelecimento`.
     3. Logo abaixo, UMA destas três linhas (nesta ordem de prioridade):
        - se `professional.endereco` não for `null`: `<p><Icon name="pin" size={16} /> Endereço do estabelecimento: {professional.endereco}</p>`;
        - senão, se `professional.locais` NÃO inclui `'estabelecimento'`: `<p>Atende só em domicílio</p>`;
        - senão: `<p>Endereço não informado</p>`.
     4. `<h2>Serviços</h2>` e `<ul className="pro-profile__services">` com um `<li>` por item de `professional.servicos` (texto como vem do dado).
     5. `<h2>Sobre</h2>` e `<p>{professional.bio}</p>`.
5. `ProfessionalPage.css`: 320 px = uma coluna (resumo primeiro, centralizado, depois conteúdo); 768 px ou mais = duas colunas (`grid-template-columns: minmax(0, 300px) minmax(0, 1fr)`), resumo com `position: sticky; top: calc(var(--header-h) + var(--space-4))` só a partir de 1024 px. Nome com `overflow-wrap: anywhere`.

## Critérios de aceite (observáveis)
- [ ] C1: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam (ver nota sobre arquivos de outros executores).
- [ ] C2: `/profissionais/barbeiro`, `/profissionais/cabeleireiro`, `/profissionais/manicure`, `/profissionais/maquiador` e `/profissional/cabeleireiro-ana-silva` abrem sem erro no console.
- [ ] C3: essas rotas não têm rolagem horizontal em 320, 768 e 1280 px.
- [ ] C5: em `/profissionais/barbeiro`: sem filtro aparecem "10 profissionais encontrados"; "No estabelecimento" mostra 6 e "Na sua casa" mostra 8 (cada um com o seu nome em `ProfessionalCard`); buscar `joao` (sem acento) mostra "João Fernandes"; "Menor preço" põe o mais barato primeiro e "Maior preço" o mais caro; buscar `zzzz` mostra "Nenhum profissional encontrado com esses filtros." e o botão "Limpar filtros" restaura a lista; `/profissionais/categoria-invalida` mostra a página 404.
- [ ] C6: `/profissional/cabeleireiro-ana-silva` mostra "Ana Silva", "Cabeleireiro", nota "4,9", "Preço médio: R$ 150", os dois locais ("Na sua casa" e "No estabelecimento"), "Endereço do estabelecimento: Rua Flores, 123, Centro", os serviços ("Corte feminino", "Tintura", "Escova"), a bio e o botão "Reservar" apontando para `/reservar/cabeleireiro-ana-silva`. `/profissional/cabeleireiro-lucas-oliveira` mostra "Atende só em domicílio". `/profissional/nao-existe` mostra a 404.
- [ ] C11: nenhum travessão em texto visível nem em código novo, nenhuma menção a ferramenta de IA, nenhuma cor fora de `tokens.css` em `CategoryPage.css` e `ProfessionalPage.css`, nenhum `dangerouslySetInnerHTML`, nenhum `<hr>`.
- [ ] Filtro e ordenação não existem na tela: só a chamada a `listProfessionals`.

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
- Plano C6 não diz o que mostrar para profissional inexistente; este brief usa a página 404 (mesma regra da categoria inválida).
- Os filtros ficam só em estado do componente (não vão para a URL). O Orquestrador decide se querem link compartilhável.
- Um profissional em `src/data/professionals.ts` está com o nome em minúscula inicial ("fernanda Silva", id `maquiador-fernanda-silva`). O arquivo é da base congelada: não corrija, só relate se aparecer na tela.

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
