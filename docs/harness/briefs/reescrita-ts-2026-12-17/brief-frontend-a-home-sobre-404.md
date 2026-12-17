# Brief: Frontend A, home, quem somos e página 404
Para: Frontend
Objetivo: implementar `HomePage`, `AboutPage` e `NotFoundPage` com os textos do site original, estados de carregamento, vazio e erro e layout sem rolagem horizontal em 320, 768 e 1280 px.
Por quê: a home é a primeira tela do portfólio e precisa explicar a Glam em segundos, levar às seções "Como funciona" e "Vantagens" (links do menu) e mostrar 3 profissionais por categoria. A 404 é usada também pelas páginas de categoria, perfil e reserva.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção) e `docs/harness/FLUXO.md`.
2. Este brief, até o fim.
3. Os arquivos da base compartilhada citados em "Contexto mínimo" (só leitura).

Se algo neste brief estiver ambíguo, ou pedir uma decisão que ele não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 1, 2, 4 e 6. Plano: `docs/harness/briefs/reescrita-ts-2026-12-17/plano-orquestrador.md` (decisões D3, D4, D9; critérios C1 a C4 e C11).

Estado hoje: as três páginas são esqueletos com um `<h1>` provisório. As rotas já existem em `src/App.tsx` (`/` = `HomePage`, `/quem-somos` = `AboutPage`, `*` = `NotFoundPage`).

O menu (`Header`) e o rodapé (`Footer`) já têm os links `/#como-funciona` e `/#vantagens`. O `Layout` rola até o elemento cujo `id` é igual ao trecho depois do `#`. Por isso a home PRECISA ter exatamente os `id` `como-funciona`, `vantagens` e `profissionais` nas seções indicadas abaixo, na ordem: hero, Como funciona, Vantagens, Profissionais em destaque. Não inverta a ordem (conteúdo carregado depois não pode empurrar as âncoras).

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
- `src/services/catalog.ts`: `export async function listFeatured(categoria: CategoryId, limit = 3): Promise<Professional[]>` (os mais bem avaliados da categoria; chame com `limit` omitido para vir 3).
- `src/data/categories.ts`: `CATEGORIES`, `getCategory`, `LOCATION_LABEL` (ver acima).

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
- `src/pages/HomePage.tsx`: página inicial (hoje é um esqueleto; substitua o conteúdo todo)
- `src/pages/HomePage.css`: estilos da home (prefixo `home-`) (arquivo novo)
- `src/pages/AboutPage.tsx`: página "Quem somos" (hoje é um esqueleto; substitua o conteúdo todo)
- `src/pages/AboutPage.css`: estilos de "Quem somos" (prefixo `about-`) (arquivo novo)
- `src/pages/NotFoundPage.tsx`: página 404 (sem `.css`; use só classes globais) (hoje é um esqueleto; substitua o conteúdo todo)

## Não tocar
- Toda a base compartilhada: `src/types.ts`, `src/data/**`, `src/services/**`, `src/lib/**`, `src/context/**`, `src/styles/**`, `src/App.tsx`, `src/main.tsx`, `src/test/**`.
- Os componentes existentes: `src/components/Avatar.*`, `DemoNotice.tsx`, `Footer.*`, `Header.*`, `Icon.tsx`, `Layout.tsx`, `PageTitle.tsx`, `ProfessionalCard.*`, `Rating.tsx`, `RequireAuth.tsx`.
- `index.html`, `public/**`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `vercel.json`, `.github/**`, `README.md`, `AGENTS.md`, `docs/**`.
- Qualquer arquivo de teste (`*.test.ts`, `*.test.tsx`): não crie nem edite (os testes de página são de outra fase).
- Arquivos de outro executor (Frontend B (categoria e perfil)): `src/pages/CategoryPage.tsx`, `src/pages/CategoryPage.css`, `src/pages/ProfessionalPage.tsx`, `src/pages/ProfessionalPage.css`.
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

### Passo 1. `NotFoundPage.tsx` (faça primeiro, as outras páginas dependem do formato)
1. `usePageTitle('Página não encontrada')`.
2. Estrutura: `<section className="container section">` com `<h1>Página não encontrada</h1>`, `<p>O endereço que você tentou abrir não existe ou foi movido.</p>` e `<Link to="/" className="btn btn--primary">Voltar para a página inicial</Link>`.
3. Sem estado de carregamento nem de erro. Sem props (outras páginas fazem `return <NotFoundPage />`).

### Passo 2. `AboutPage.tsx` e `AboutPage.css`
1. `usePageTitle('Quem somos')`.
2. `<section className="container section about">` com um bloco de texto de largura máxima `70ch` e centralizado.
3. `<h1 className="section-title">Quem somos?</h1>`.
4. Parágrafo (texto literal do site original, só com ortografia corrigida):
   > Olá, somos estudantes do terceiro ano do Técnico em TI no Colégio Nossa Senhora de Lourdes. Apaixonados por tecnologia, exploramos programação, redes e segurança da informação. Em uma sala de aula colaborativa e moderna, nos preparamos para os desafios do mundo digital, buscando sempre inovação e excelência.
5. `<h2>Nossa missão no T.I.</h2>` e parágrafo literal:
   > Neste ano, desenvolvemos nosso Trabalho de Conclusão de Curso (TCC) em formato de site. Este projeto foi uma oportunidade para aplicarmos tudo o que aprendemos ao longo do curso, integrando habilidades de programação, design e gestão de projetos.
6. `<h2>E aqui está nosso grupo do nosso TCC!</h2>` e logo abaixo uma lista `<ul className="grid grid--3 about__team">` (sem marcadores) com 3 `<li>`. Cada `<li>` é `<article className="card card--dark about-member">` com `<Avatar name="..." size={112} />`, `<h3>` com o nome e `<p>` com a função. Dados exatos e ordem:
   - Vitor Longaretti, função "UX Writing"
   - Vitor Rampazzi, função "Coding"
   - Gabriel Gomes, função "Web Designer"
7. NÃO escreva nenhum outro dado sobre essas pessoas (sem idade, cidade, links, redes sociais, fotos, cargos extras). REGRAS: pessoa real só com o texto que o dono já escreveu.
8. `AboutPage.css`: `.about` com `max-width` e `margin-inline: auto` no bloco de texto; `.about-member` centralizado (`text-align: center`, `display: flex`, `flex-direction: column`, `align-items: center`, `gap: var(--space-3)`); `.about__team` com `list-style: none; padding: 0; margin: 0`.
9. Estados: página estática; não há carregamento, vazio nem erro.

### Passo 3. `HomePage.tsx` e `HomePage.css`
`usePageTitle('')` (o título da aba fica "Glam"). Estrutura, nesta ordem:

**3.1 Hero** `<section className="container section home-hero">`
1. `<h1 className="home-hero__title">Profissionais de beleza na sua casa ou no estabelecimento.</h1>`
2. Dois parágrafos (texto literal do site original, ortografia corrigida):
   > Transforme sua rotina de cuidados pessoais com o site que conecta você aos melhores profissionais de beleza da sua região. No Glam, você encontra cabeleireiros, barbeiros, manicures e maquiadores prontos para atender em sua casa ou no conforto de seus próprios estabelecimentos.

   > Seja para um corte de cabelo, uma coloração, cuidados com as unhas ou uma maquiagem profissional, nossa plataforma oferece uma variedade de opções com profissionais altamente qualificados.
3. Dois botões lado a lado (quebram linha em 320 px): `<Link to="/#profissionais" className="btn btn--primary">Encontrar um profissional</Link>` e `<Link to="/#como-funciona" className="btn btn--outline">Como funciona</Link>`.
4. Mosaico das 4 categorias (substitui o mosaico de fotos antigo): `<ul className="home-mosaic" aria-label="Categorias de profissionais">` com um `<li>` por item de `CATEGORIES`, cada um com `<Link to={`/profissionais/${c.id}`} className="home-mosaic__tile">` contendo `<Icon name="..." size={40} />` e `<span className="home-mosaic__name">{c.plural}</span>`. Ícone por categoria (fixo): barbeiro = `scissors`, cabeleireiro = `person`, manicure = `thumb`, maquiador = `star`.
5. `HomePage.css` do hero: 320 px = uma coluna (texto, depois mosaico); mosaico em grade de 2 colunas. 768 px = uma coluna, mosaico em 4 colunas. 1024 px ou mais = hero em 2 colunas (texto à esquerda, mosaico 2x2 à direita), `align-items: center`.
6. Animação do mosaico (a ideia da grade animada do site antigo): cada `.home-mosaic__tile` entra com `@keyframes home-rise` (de `opacity: 0; transform: translateY(var(--space-3))` para `opacity: 1; transform: none`), duração `0.6s`, `animation-delay` de 0s, 0.1s, 0.2s e 0.3s por `:nth-child`; no hover/foco: borda `var(--color-accent)` e `transform: translateY(calc(-1 * var(--space-1)))`. Tile: `background: var(--color-surface-2)`, `border: 1px solid var(--color-border)`, `border-radius: var(--radius)`, `min-height: 120px`, centralizado, ícone em `var(--color-accent)`, nome em `var(--color-text-strong)`.

**3.2 Como funciona** `<section id="como-funciona" className="container section">`
1. `<h2 className="section-title">Como funciona?</h2>`
2. `<ol className="grid grid--4 home-steps">` (sem marcadores) com 4 `<li className="card card--dark home-step">`; cada um tem `<Icon name="..." size={40} />` e um `<p>`. Ícone e texto literal (ortografia corrigida), nesta ordem:
   - `award`: "Navegue pelas categorias de profissionais, e escolha o tipo de serviço o qual você deseja."
   - `map`: "Escolha onde você quer ser atendido na sua casa ou no estabelecimento do profissional."
   - `calendar`: "Escolha a data e horário desejada. Rapidamente, e você garante seu atendimento."
   - `wallet`: "O pagamento pode ser feito diretamente à plataforma, garantindo segurança e praticidade."
3. Cartão centralizado, ícone em `var(--color-accent)`.

**3.3 Vantagens** `<section id="vantagens" className="container section">`
1. `<h2 className="section-title">Vantagens</h2>`
2. `<ul className="grid grid--3 home-benefits">` (sem marcadores) com 6 `<li className="card card--dark home-benefit">`; cada um com `<Icon name="..." size={40} />`, `<h3>` e `<p>`. Ícone, título e texto literais (ortografia corrigida), nesta ordem:
   - `person`: "Atendimento personalizado" / "Atendimento onde e quando você preferir, seja em casa ou no estabelecimento do profissional."
   - `star`: "Profissionais qualificados" / "Você poderá ver as avaliações e recomendações de todos os nossos profissionais."
   - `boxes`: "Variedade de serviços" / "Encontre desde cortes simples até maquiagens elaboradas e tratamentos avançados."
   - `thumb`: "Interface intuitiva" / "O site é bem simples e fácil de usar, desde a navegação até o agendamento e pagamento."
   - `bag`: "Pacotes e promoções" / "Pacotes especiais e promoções para quem deseja economizar ao agendar vários serviços."
   - `bolt`: "Atendimento emergência" / "Imprevistos acontecem, o site disponibiliza uma opção de agendamento de última hora."
3. Estes textos são do site original e NÃO devem ser reescritos nem cortados por você. Aplique a etiqueta "Em breve" da decisão D-A1.

**3.4 Profissionais em destaque** `<section id="profissionais" className="container section">`
1. `<h2 className="section-title">Profissionais em destaque</h2>`.
2. `<DemoNotice>Os profissionais, as avaliações e os preços deste site são fictícios, de demonstração.</DemoNotice>`.
3. Carregue as 4 categorias de uma vez (um `useEffect`, `Promise.all(CATEGORIES.map((c) => listFeatured(c.id)))`, padrão assíncrono acima). Estado: `featured: Professional[][] | null` e `failed: boolean`.
4. Para cada categoria, um bloco `<section aria-labelledby="destaque-{id}" className="home-featured">` com:
   - Linha com `<h3 id="destaque-{id}">{plural}</h3>` à esquerda e, à direita, `<Link to={`/profissionais/${c.id}`} className="btn btn--outline btn--sm" aria-label="...">Ver todos</Link>`.
   - `aria-label` fixo por categoria: barbeiro = "Ver todos os barbeiros", cabeleireiro = "Ver todos os cabeleireiros", manicure = "Ver todas as manicures", maquiador = "Ver todos os maquiadores".
   - Os 3 profissionais em `<div className="grid grid--3">` com `<ProfessionalCard key={p.id} professional={p} />`.
5. Estados: carregando = um único `<p role="status">Carregando profissionais...</p>` no lugar dos blocos; erro = `<p className="alert alert--error" role="alert">Não foi possível carregar os profissionais. Tente novamente mais tarde.</p>`; categoria sem profissional = `<div className="empty"><p>Nenhum profissional nesta categoria por enquanto.</p></div>` no lugar da grade (o título e o "Ver todos" continuam).
6. 320 px = 1 cartão por linha; 768 px = 2 ou 3; 1280 px = 3 por linha (a `grid--3` já faz isso).

## Critérios de aceite (observáveis)
- [ ] C1: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam (ver nota sobre arquivos de outros executores).
- [ ] C2: `/`, `/quem-somos` e uma rota inexistente (ex.: `/qualquer-coisa`) abrem sem erro no console; a rota inexistente mostra "Página não encontrada" com o link "Voltar para a página inicial" que leva a `/`.
- [ ] C3: `/`, `/quem-somos` e a 404 não têm rolagem horizontal em 320, 768 e 1280 px (`document.documentElement.scrollWidth <= clientWidth`).
- [ ] C4: na home existem elementos com `id="como-funciona"`, `id="vantagens"` e `id="profissionais"`; os links "Como funciona" e "Vantagens" do menu, vindos de qualquer página, rolam até eles; cada uma das 4 categorias mostra exatamente 3 cartões de profissional e um link "Ver todos" para `/profissionais/<categoria>`.
- [ ] C11: nenhum travessão em texto visível nem em código novo, nenhuma menção a ferramenta de IA, nenhuma cor fora de `tokens.css` em `HomePage.css` e `AboutPage.css`, nenhum `dangerouslySetInnerHTML`, nenhum `<hr>`.
- [ ] Na "Quem somos" aparecem só os 3 nomes e funções acima, com avatar de iniciais, sem imagem externa.
- [ ] Todos os textos literais deste brief aparecem iguais na tela.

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

## Decisões do Orquestrador (já tomadas, aplicar)
- D-A1. Os três itens que o site ainda não faz ganham a etiqueta `<span className="tag tag--accent">Em breve</span>` logo abaixo do ícone, mantendo o texto original: cartão 4 de "Como funciona" (`wallet`), "Pacotes e promoções" (`bag`) e "Atendimento emergência" (`bolt`). "Interface intuitiva" fica sem etiqueta.
- D-A2. Em "Quem somos", acima do `h1`, colocar `<span className="eyebrow">TCC de 2024</span>`. O texto original continua literal.
- D-A3. O mapeamento de ícones do mosaico (tesoura, pessoa, polegar, estrela) está aprovado.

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
