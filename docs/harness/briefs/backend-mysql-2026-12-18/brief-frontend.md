# Brief: front ligado à API, avisos verdadeiros e excluir conta
Para: Frontend (Pincel). Este papel roda em Opus, esforço máximo (pedido do dono).
Objetivo: ligar o front à API `/api` (cliente, serviços, `AuthContext` assíncrono, sessão expirada, excluir conta), trocar os avisos pelos textos verdadeiros de D22, servir a fonte Inter do próprio site, aplicar os limites de campo e a janela de 180 dias no calendário, e trocar os testes para uma API falsa em memória.
Por quê: conta e agendamentos saem do navegador e passam a ficar no servidor da Glam. O site continua com a mesma cara e os mesmos fluxos, e passa a dizer a verdade sobre onde os dados ficam.

**Roda em paralelo com o brief do Tijolo (`brief-backend.md`).** Vocês não dividem arquivo nenhum. Enquanto ele trabalha, `npm run typecheck`, `npm run lint` e `npm run build` do projeto inteiro podem quebrar por causa da parte dele: valide só a sua parte com os comandos da seção "Comandos de validação". Até o Tijolo pôr `test.include` só com `src/**` no `vite.config.ts`, o `npm test` pode tentar rodar testes de `server/`: use `npx vitest run src`.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção), `docs/harness/FLUXO.md` e `docs/harness/papeis/frontend.md`.
2. O plano `docs/harness/briefs/backend-mysql-2026-12-18/plano-orquestrador.md` inteiro (principalmente D11, D16, D17, D18, D19, D22, o contrato da API e a tabela de mensagens).
3. Este brief, até o fim.
4. Os arquivos do contrato (fase F1, só leitura): `src/types.ts`, `src/lib/validation.ts`, `src/lib/calendar.ts`.

Se algo aqui estiver ambíguo, ou pedir uma decisão que o brief não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe. Tudo marcado "(a confirmar)" é proposta da Pauta: siga a proposta, a menos que o Orquestrador mande outra coisa, e cite no relato.

**Conflito conhecido com `REGRAS.md`.** A regra geral 2 (filtro, ordenação e conflito de horário em `src/services/*`) e a regra "Todo fluxo que hoje é simulado (...) deixa claro (...) que os dados ficam só no navegador" ficam desatualizadas nesta missão: D12 e D19 levam essas regras para o servidor e D22 troca os avisos. O Orquestrador atualiza `REGRAS.md` e `CONTEXTO.md` no fechamento. Siga o plano. Continua valendo: a tela não recalcula regra; validação de campo só com as funções de `src/lib/validation.ts` e datas e horários só com `src/lib/calendar.ts`.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 4 (arquitetura) e 6 (estado do produto). Critérios do plano que dependem de você: A1, A15, A16, A17, A18 e A19 (a QA confere no navegador).

**Fatos conferidos pela Pauta em 18/12/2026.**
- Estado de partida: `npx vitest run` dá 21 arquivos e 279 testes passando. `npx tsc -p tsconfig.app.json` dá 6 erros, todos do `userId` que o F1 tirou de `Booking` (`src/services/bookings.ts` linhas 24, 31, 36 e 48, `src/services/bookings.test.ts:131`, `src/pages/BookingDonePage.test.tsx:88`). São seus: somem com a troca dos serviços.
- `src/data/professionals.ts` entra no bundle só por `src/services/catalog.ts:1`. Os testes `src/services/catalog.test.ts` e `src/components/ProfessionalCard.test.tsx` também importam o arquivo (teste não vai para o bundle; pode continuar).
- `src/lib/storage.ts` é usado só por `src/services/auth.ts` e `src/services/bookings.ts` (e pelo próprio teste).
- `@fontsource-variable/inter` 5.3.2 já está instalado: `import '@fontsource-variable/inter'` carrega o `index.css` do pacote, com a família `'Inter Variable'`. Os 7 arquivos `.woff2` têm de 10 KB a 85 KB, então nenhum vira `data:` no build e `font-src 'self'` basta.
- Google Fonts aparece só em `index.html`, linhas 9 a 11.
- Só `src/components/Avatar.tsx:17` usa objeto `style` do React (vira CSSOM, permitido pela CSP). Não há `dangerouslySetInnerHTML`, `innerHTML` nem `eval` em `src`.
- No ambiente de teste (Vitest com jsdom) existem `Response`, `Headers`, `AbortController`, `AbortSignal.timeout` e `crypto.subtle` (conferido).
- Com o relógio dos testes em 17/12/2026 10:00 (`vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0))`), `lastBookableDate` dá `2027-06-15` (conferido). Em junho de 2027 o dia 15 fica habilitado e o 16 desabilitado.
- `abc12345`, `senha123` e `password1` são senhas comuns: o servidor recusa com `COMMON_PASSWORD_MESSAGE` ("Essa senha é muito comum. Escolha outra."). Os testes de página hoje usam `abc12345` (`src/pages/*.test.tsx`). Troque por `Vento7Mar2026` (não é comum e passa em `passwordProblem`).
- O servidor grava celular e CEP só com dígitos. `BookingDonePage.tsx:22` mostra `CEP ${a.cep}`: passe a usar `maskCEP` de `src/lib/masks.ts`.
- `Booking.professionalNome` vem do servidor (F1 tirou `userId` e pôs `professionalNome`).
- A QA vai usar no navegador os ids, rótulos e textos de botão que existem hoje (`#cadastro-*`, `#login-*`, `#reserva-*`, "Criar sua conta", "Fazer login", "Sair", "Confirmar agendamento", "Buscar CEP", "Sim, cancelar", "Próximo mês") e os textos novos deste brief. Não mude esses ids e textos.

## Pode tocar (caminhos exatos)
- `src/lib/api.ts` (arquivo novo) e `src/lib/api.test.ts` (arquivo novo).
- `src/services/auth.ts`, `src/services/bookings.ts`, `src/services/catalog.ts` e os testes `src/services/auth.test.ts`, `src/services/bookings.test.ts`, `src/services/catalog.test.ts`. `src/services/cep.ts` e `src/services/cep.test.ts` não precisam mudar.
- `src/context/AuthContext.tsx`.
- `src/components/RequireAuth.tsx`, `src/components/Header.tsx`, `src/components/DemoNotice.tsx`, `src/components/Footer.tsx` (só o texto do aviso), `src/components/AddressFields.tsx` (`maxLength`), `src/components/Calendar.tsx` e `src/components/Calendar.css` (só se precisar), `src/components/Layout.tsx` (aviso vindo de `location.state`).
- `src/pages/**` e os testes de página.
- `src/App.tsx` (só se precisar), `src/main.tsx` (fonte e limpeza do localStorage antigo), `index.html` (tirar Google Fonts), `src/styles/tokens.css` (só o nome da fonte).
- `src/test/**`: `src/test/fakeApi.ts` (arquivo novo), `src/test/setup.ts`, `src/test/renderRoute.tsx`.
- `src/lib/storage.ts` e `src/lib/storage.test.ts` (ver Passo 4).

## Não tocar
- Contrato F1: `src/types.ts`, `src/lib/validation.ts`, `src/lib/validation.test.ts`, `src/lib/calendar.ts`, `src/lib/calendar.test.ts`, `src/data/categories.ts`, `src/data/professionals.ts`. Precisa mudar? Pare e fale com o Orquestrador.
- `src/lib/format.ts`, `src/lib/masks.ts`, `src/data/media.ts`, `public/**`.
- Tudo do Tijolo: `api/**`, `server/**`, `db/**`, `scripts/**`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `package.json`, `package-lock.json`, `vercel.json`, `docker-compose.yml`, `.env.example`, `.github/**`, `README.md`.
- `docs/**`, `AGENTS.md`.
- Cores: só variáveis de `src/styles/tokens.css`; nesse arquivo, só a linha da fonte muda.
- Não instale dependência. Nada de `dangerouslySetInnerHTML`.

## Passos

### 1. Cliente da API: `src/lib/api.ts` (D18)
Nomes propostos pela Pauta (a confirmar):
- `export class ApiError extends Error` com `status: number`, `codigo: ApiErrorCode | 'sem_conexao'`, `mensagem: string`, `campos: Record<string, string>` (vazio quando não vier) e `retryAfter: number | null`. O `'sem_conexao'` existe só no front (erro de rede, status 0).
- `export type ApiTransport = (url: string, init: RequestInit) => Promise<Response>`. O padrão chama o `fetch` global na hora da chamada (não guarde a referência no import: os testes da ViaCEP trocam o `fetch` global).
- `export function setApiTransport(transporte: ApiTransport | null): void` (`null` volta ao padrão).
- `export function onSessionExpired(ouvinte: () => void): () => void` (devolve a função que desliga o ouvinte).
- `export async function apiRequest<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T>`.

Comportamento:
1. URL = `/api` + `path`. `credentials: 'same-origin'`. Cabeçalho `Accept: application/json`; `Content-Type: application/json` e `JSON.stringify(body)` só quando houver corpo.
2. Tempo limite de 15 s (`AbortController` com `setTimeout` de 15000 ms, limpo no fim).
3. Falha de rede ou tempo esgotado: `ApiError` com status 0, código `sem_conexao` e a mensagem do plano "Não foi possível conectar. Confira sua internet e tente de novo.".
4. 204: devolve `undefined`. 2xx com JSON: devolve o JSON.
5. Erro com corpo `ApiErrorBody`: `ApiError` com o `codigo`, a `mensagem`, os `campos` e `retryAfter` lido do cabeçalho `Retry-After` (inteiro em segundos, ou `null`).
6. Erro sem JSON (proxy ou plataforma fora do ar): status 500 ou mais vira código `servico_indisponivel` com "O serviço está indisponível agora. Tente de novo em instantes."; outro status vira `erro_interno` com "Algo deu errado. Tente de novo em instantes." (a confirmar).
7. 401 com código `nao_autenticado`: avisa os ouvintes de `onSessionExpired` e depois lança o erro. Outros 401 (como `credenciais_invalidas`) não avisam.

### 2. Serviços viram clientes da API (D18, D19)
Mesmas funções de hoje, sem `userId` (o servidor sabe quem é pela sessão). `AuthError` e `BookingError` saem; as páginas passam a tratar `ApiError` (a confirmar).
- `src/services/catalog.ts`: `listProfessionals(filter?: ProfessionalFilter)` faz `GET /api/profissionais` com os parâmetros definidos (`busca` com `trim`; vazia não vai); `getProfessional(id)` faz `GET /api/profissionais/:id` com `encodeURIComponent` e devolve `null` no 404 (pode devolver `null` sem chamar a API quando o id não bate com `^[a-z0-9-]{1,64}$`); `listFeatured(categoria, limit = 3)` faz `GET /api/profissionais?categoria=X&ordenar=avaliacao&limite=N`. Tire `filterProfessionals`, o `SortOption` e o `ProfessionalFilter` locais e o import de `src/data/professionals.ts` (os tipos vêm de `src/types.ts`).
- `src/services/auth.ts`: `signUp(input)` faz `POST /api/contas`; `signIn(email, senha)` faz `POST /api/sessao` com `{ email, senha }`; `signOut()` faz `DELETE /api/sessao` (assíncrono); `currentUser()` faz `GET /api/sessao` e devolve `usuario` (assíncrono); `deleteAccount(senha)` (nova) faz `DELETE /api/contas/eu` com `{ senha }`.
- `src/services/bookings.ts`: `createBooking(input)` faz `POST /api/agendamentos` e devolve o agendamento; `listBookings()` faz `GET /api/agendamentos`; `getBooking(id)` faz `GET /api/agendamentos/:id` e devolve `null` no 404; `takenSlots(professionalId, data)` faz `GET /api/profissionais/:id/horarios-ocupados?data=AAAA-MM-DD`; `cancelBooking(id)` faz `POST /api/agendamentos/:id/cancelamento` e devolve o agendamento.
- Nenhum corpo enviado leva `userId`, `id`, `status` ou `criadoEm` (o servidor recusa campo a mais).

### 3. Fonte própria (D16)
1. `index.html`: apague as linhas 9, 10 e 11 (os dois `preconnect` e o `stylesheet` do Google Fonts).
2. `src/main.tsx`: `import '@fontsource-variable/inter';` antes de `./styles/tokens.css`.
3. `src/styles/tokens.css`, linha 17: `--font-sans: 'Inter Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;`

### 4. Limpeza dos dados antigos do navegador (D17)
Proposta da Pauta (o plano diz "apagar se ninguém mais usa", mas a limpeza de D17 precisa de um lugar testável; a confirmar): reescreva `src/lib/storage.ts` para ter só `clearLegacyDemoData()`, que remove `glam:users`, `glam:session` e `glam:bookings`, cada remoção dentro de `try/catch` (o navegador pode bloquear o armazenamento). Troque `src/lib/storage.test.ts` por testes dela (remove as três chaves, não mexe em outras, não lança erro quando `localStorage` lança). Chame `clearLegacyDemoData()` em `src/main.tsx` antes do `render`.

### 5. `AuthContext` assíncrono (D18)
Valor proposto (a confirmar): `user`, `carregando`, `sessaoExpirada`, `signIn(email, senha)`, `signUp(input)`, `signOut(depois?: () => void): Promise<void>` e `deleteAccount(senha: string, depois?: () => void): Promise<void>`.
1. Começa com `user = null` e `carregando = true`; chama `currentUser()` (`GET /api/sessao`) ao montar; ao responder, `carregando = false`. Se falhar (rede ou 5xx): `user = null` e `carregando = false` (a tela de login mostra o erro quando a pessoa tentar entrar; a confirmar).
2. Liga `onSessionExpired` (e desliga ao desmontar): derruba o usuário (`user = null`) e marca `sessaoExpirada = true`.
3. `signIn` e `signUp`: guardam o usuário e zeram `sessaoExpirada`.
4. `signOut(depois)` e `deleteAccount(senha, depois)`: primeiro a API; deu certo, a navegação de `depois` e o `user = null` entram juntos, na mesma transição, como o `sair()` de hoje (`AccountPage.tsx` linhas 126 a 130), para o `RequireAuth` não mandar para `/entrar`. Deu erro: lança o erro e o usuário continua logado (o cookie é `HttpOnly`, o front não consegue apagá-lo sozinho).

### 6. `RequireAuth`, `Layout` e `Header`
1. `RequireAuth`: com `carregando`, mostra `<section className="container section"><p role="status">Carregando...</p></section>`. Sem usuário, `Navigate` para `/entrar?voltar=...` como hoje e, quando `sessaoExpirada`, com `state: { aviso: 'Sua sessão expirou. Entre de novo para continuar.' }`.
2. `Layout`: se `location.state` tiver `aviso` do tipo texto, mostra dentro do `<main>`, antes do `<Outlet />`: `<div className="container"><p className="alert alert--info" role="status">{aviso}</p></div>`. Texto puro, nunca HTML.
3. `Header`: enquanto `carregando`, não mostra "Criar conta", "Entrar" nem "Olá, nome", para não piscar o estado errado (a confirmar).

### 7. Páginas
Regra geral para erro de envio de formulário: `ApiError` mostra `err.mensagem` (o servidor manda o texto pronto para a tela, D13); qualquer outro erro mostra o texto genérico que a página já usa hoje. As mensagens de carregamento que já existem continuam (a QA usa no teste da API fora do ar, A16).
1. `SignUpPage.tsx`:
   - Validação com as funções compartilhadas: `textProblem(v.nome, MAX_LENGTH.nome, 'Informe o nome.')`, `textProblem(v.sobrenome, MAX_LENGTH.sobrenome, 'Informe o sobrenome.')`, `birthDateProblem(v.nascimento, businessNow(hoje).date)` e `emailProblem(v.email)`. Celular, CPF, senha e confirmações como hoje.
   - `maxLength={MAX_LENGTH.email}` nos dois campos de e-mail (hoje 120 na linha 271; o servidor aceita 254; a confirmar). Nome e sobrenome já usam 60.
   - Erros da API: 409 `email_em_uso` vai para o campo e-mail (com foco, como hoje); 400 com `campos` vai para cada campo do formulário (`nome`, `sobrenome`, `nascimento`, `celular`, `cpf`, `email`, `senha`), com foco no primeiro pela ordem de `ORDEM`; senha comum aparece debaixo do campo senha; outro `ApiError` vai para o `formError` com a `mensagem`.
   - Tire o import de `AuthError`.
2. `LoginPage.tsx`: `ApiError` vai para o `formError` com a `mensagem` (401 "E-mail ou senha incorretos.", 429, sem conexão, 503). Quando `location.state` tiver `aviso`, não mostre "Entre para continuar." (linha 69), para não repetir aviso (a confirmar). `destinoSeguro` fica como está.
3. `BookingPage.tsx`:
   - `createBooking({...})` sem `user.id` (linha 154).
   - Validação: troque as verificações de endereço das linhas 133 a 140 por `addressProblems(endereco)`; acrescente `isWithinBookingWindow(data)` com a mensagem "Escolha um dia nos próximos 180 dias."; "Nome da pessoa" com `textProblem(nomeOutra, MAX_LENGTH.paraQuem, 'Informe o nome de quem vai receber o atendimento.')` e `maxLength={MAX_LENGTH.paraQuem}` (hoje 80 na linha 362; a confirmar).
   - Erros da API: 409 `horario_ocupado` mostra a `mensagem`, limpa o horário e recarrega os horários ocupados (como hoje); 409 `limite_agendamentos`, 404 e 429 mostram a `mensagem` no resumo; 400 com `campos` põe cada erro no campo (`servico`, `data`, `horario`, `local`, `cep`, `logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `uf`; `paraQuem` vai para `nomeOutra` quando for "Outra pessoa", senão para o resumo; `endereco` vai para o resumo) e o resumo fica "Confira os campos destacados abaixo.".
   - Tire o import de `BookingError`.
4. `BookingDonePage.tsx`: `getBooking(bookingId)` sem `userId`; nome do profissional por `booking.professionalNome`; `getProfessional` só quando `booking.local === 'estabelecimento'`, para mostrar o endereço do estabelecimento; `formatAddress` com `maskCEP(a.cep)`.
5. `AccountPage.tsx`:
   - `listBookings()` sem `userId`; nome do profissional por `b.professionalNome`. Tire o `getProfessional` por agendamento (linhas 98 a 107) e o estado `names`.
   - `cancelBooking(b.id)`; erro: `ApiError` mostra a `mensagem`, outro erro mostra o texto de hoje.
   - `sair()` assíncrono com `signOut(() => navigate('/', { replace: true }))`; erro: mostra `err.mensagem` (ou "Algo deu errado. Tente de novo em instantes." quando não for `ApiError`) num `<p className="alert alert--error" role="alert">`.
   - Seção nova "Excluir conta" no fim da página (textos na tabela do Passo 8). Campo de senha com `id="excluir-senha"`, `type="password"`, `autoComplete="current-password"`, `maxLength={64}`. Vazio: erro no campo "Informe a senha.". Envio: `deleteAccount(senha, () => navigate('/', { replace: true, state: { aviso: 'Sua conta foi excluída.' } }))`. 403 `senha_incorreta` e 400 com `campos.senha` vão para o erro do campo; outros erros vão para um alerta da seção. Botão com `className="btn btn--danger"` e estado "Excluindo..." durante o envio. Use só classes que já existem (`card`, `account__subtitle`, `field`, `field__label`, `input`, `field__error`, `btn`, `alert`).
6. `CategoryPage.tsx`: `import type { SortOption } from '../types'` (linha 9 importa de `../services/catalog`); campo de busca `#categoria-busca` com `maxLength={MAX_LENGTH.busca}`. O descarte de resposta antiga (`cancelled` no efeito) continua.
7. `HomePage.tsx` e `ProfessionalPage.tsx`: não precisam mudar além do que os serviços já resolvem; confira.
8. `src/App.tsx`, linha 23: o comentário "conta de demonstração" pode virar "conta" (opcional).

### 8. Textos dos avisos (D22) e textos novos
Português do Brasil, sem travessão, tom acolhedor e direto. Os profissionais continuam fictícios e não recebem pedidos; conta e agendamentos ficam guardados no servidor da Glam; senha com criptografia; CPF só conferido. Escritos pela Pauta a partir de D22 (a confirmar pelo Orquestrador; não reescreva sem ele).

| Arquivo e linha | Texto atual | Texto novo |
|---|---|---|
| `src/components/DemoNotice.tsx:7` (texto padrão) | Demonstração: ainda não há servidor. Os dados ficam salvos só neste navegador. | Projeto de portfólio: os profissionais são fictícios e não recebem pedidos. Sua conta e seus agendamentos ficam guardados no servidor da Glam. |
| `src/components/DemoNotice.tsx:3` (comentário) | Aviso padrão de que o fluxo é uma demonstração sem servidor. | Aviso de que os profissionais são fictícios e de onde ficam os dados. |
| `src/components/Footer.tsx:54` | Projeto de portfólio. Profissionais, avaliações e preços são fictícios, e contas e agendamentos ficam salvos só neste navegador. | Projeto de portfólio. Profissionais, avaliações e preços são fictícios, e os profissionais não recebem pedidos. Contas e agendamentos ficam guardados no servidor da Glam. |
| `src/pages/SignUpPage.tsx:150-151` | Demonstração: a conta fica salva só neste navegador, sem servidor. A senha não é guardada em texto e o CPF é só conferido, nunca guardado. | Sua conta fica guardada no servidor da Glam. A senha é guardada com criptografia, nunca em texto, e o CPF é só conferido, nunca guardado. |
| `src/pages/LoginPage.tsx:70` | Demonstração: não existe servidor. Só entram contas criadas neste navegador. | Sua conta e seus agendamentos ficam guardados no servidor da Glam. Os profissionais são fictícios e não recebem pedidos. |
| `src/pages/BookingPage.tsx:207` | Demonstração: este agendamento fica salvo só neste navegador e não é enviado a nenhum profissional. | Este agendamento fica guardado no servidor da Glam. Os profissionais são fictícios e não recebem pedidos. |
| `src/pages/BookingDonePage.tsx:82` | Demonstração: este agendamento fica salvo só neste navegador e não foi enviado a nenhum profissional. | Este agendamento está guardado no servidor da Glam. Como os profissionais são fictícios, o pedido não foi enviado a ninguém. |
| `src/pages/AccountPage.tsx:158` | Demonstração: seus dados e agendamentos ficam salvos só neste navegador. | Seus dados e agendamentos ficam guardados no servidor da Glam. Os profissionais são fictícios e não recebem pedidos. |

Ficam como estão (continuam verdadeiros): `src/pages/HomePage.tsx:166` "Projeto de portfólio com profissionais e preços de demonstração.", `src/pages/HomePage.tsx:214` "Os profissionais, as avaliações e os preços deste site são fictícios, de demonstração.", `src/pages/CategoryPage.tsx:100` "Profissionais, avaliações e preços de demonstração. Nenhum deles é uma pessoa real.", `src/pages/ProfessionalPage.tsx:93` "Perfil de demonstração: este profissional, a nota e o preço são fictícios." e `src/pages/SignUpPage.tsx:254` "Usado só para conferir o número. Não é guardado.".

Textos novos (os dois primeiros vêm do plano; os outros são propostas da Pauta, a confirmar):

| Onde | Texto |
|---|---|
| Aviso de sessão expirada (`RequireAuth`, mostrado pelo `Layout`) | Sua sessão expirou. Entre de novo para continuar. |
| Erro de rede (`src/lib/api.ts`) | Não foi possível conectar. Confira sua internet e tente de novo. |
| Título da seção (h2) em "Minha conta" | Excluir conta |
| Parágrafo da seção | Ao excluir, sua conta e todos os seus agendamentos são apagados do servidor da Glam. Não dá para desfazer. |
| Rótulo do campo | Confirme com sua senha |
| Botão (e durante o envio) | Excluir minha conta (Excluindo...) |
| Campo vazio | Informe a senha. |
| Aviso na home depois de excluir | Sua conta foi excluída. |

Comentários de código que descrevem a simulação antiga (`src/services/auth.ts` linhas 5 a 10, `src/services/catalog.ts` linhas 4 a 8, `src/services/bookings.ts` linha 5) somem com a reescrita; não deixe comentário dizendo que os dados ficam no navegador.

### 9. Limites de campo e janela do calendário
1. `src/components/AddressFields.tsx`: `maxLength` de `MAX_LENGTH` em Rua ou avenida (`logradouro`, 120), Número (`numero`, 10), Complemento (`complemento`, 60), Bairro (`bairro`, 60) e Cidade (`cidade`, 60). CEP (9, com máscara) e UF (2) ficam como estão.
2. `src/components/Calendar.tsx`, linha 77: `disabled={cell.isPast || cell.isAfterWindow}`. O estilo `.calendar__day:disabled` de `Calendar.css` (linhas 64 a 67) já cobre; mexa no CSS só se precisar.

### 10. API falsa para os testes: `src/test/fakeApi.ts` (D18)
Em memória, sem rede e sem banco. Interface proposta (a confirmar):
```ts
export const fakeApi: {
  transport: ApiTransport;
  reset(): void;                    // sem usuários, sem sessão, sem agendamentos, online
  setOffline(ligado: boolean): void; // o transporte rejeita como fetch sem rede
  setUnavailable(ligado: boolean): void; // toda rota responde 503 servico_indisponivel
  expireSession(): void;            // a sessão atual deixa de valer
  respondOnce(method: string, path: string, status: number, body?: unknown): void;
  addBookingForOtherUser(input: NewBookingInput): Booking;
  calls: { method: string; path: string; body: unknown }[]; // path com a query string
};
```
1. Imita o contrato da API do plano: mesmas rotas, status, códigos e mensagens da tabela "Mensagens"; corpos e respostas com os tipos de `src/types.ts`; devolve objetos `Response` de verdade (JSON com `Content-Type: application/json`; 204 sem corpo).
2. Um "navegador" só: cadastro e login guardam a sessão atual; `DELETE /api/sessao` apaga; rota com sessão obrigatória sem sessão (ou depois de `expireSession()`) dá 401 `nao_autenticado`; `GET /api/sessao` sem sessão dá `{ usuario: null }`.
3. Validação com as mesmas funções de `src/lib/validation.ts` e `src/lib/calendar.ts` e as mesmas mensagens de campo do servidor (tabela da Etapa 4 do `brief-backend.md`). Senhas comuns: só `abc12345`, `senha123` e `password1`, com a mensagem "Essa senha é muito comum. Escolha outra." (não importe nada de `server/`). Senha guardada como SHA-256 (`crypto.subtle`), nunca em texto.
4. Catálogo a partir de `PROFESSIONALS` com a mesma regra do servidor (D19): filtro por categoria e local, busca sem acento e sem maiúscula em nome e serviço, ordenações com empate pela ordem do arquivo, `limite`.
5. Agendamentos com as regras de D12 (serviço, local, endereço, data e horário com o relógio do teste, janela de 180 dias, 20 futuros, horário ocupado), cancelamento com `ja_cancelado` e `agendamento_passado`, e 404 para agendamento de outra pessoa. Excluir conta: senha errada dá 403; certa apaga usuário, sessão e agendamentos e dá 204.
6. `src/test/setup.ts`: num `beforeEach`, `fakeApi.reset()` e `setApiTransport(fakeApi.transport)`; o `afterEach` de hoje continua.

Divergência entre a API falsa e o servidor real é defeito: a Lupa compara as duas.

### 11. Testes
1. `src/lib/api.test.ts`: JSON de sucesso; 204; `ApiError` com status, código, mensagem, campos e `retryAfter`; falha de rede vira `sem_conexao` com a mensagem do plano; tempo de 15 s esgotado (temporizador falso) vira `sem_conexao`; 502 sem JSON vira `servico_indisponivel`; `credentials: 'same-origin'`; `Content-Type` só com corpo; 401 `nao_autenticado` avisa o ouvinte e 401 `credenciais_invalidas` não avisa.
2. Serviços: cada função chama o método e o caminho certos (veja `fakeApi.calls`) e trata o 404 como `null` onde o Passo 2 manda. Saem os testes que liam `localStorage`. Os testes "dados de demonstração" de `catalog.test.ts` podem ficar.
3. Páginas, mudanças obrigatórias: os 4 testes que conferem os avisos antigos (`SignUpPage.test.tsx:50`, `LoginPage.test.tsx:38`, `BookingPage.test.tsx:66`, `BookingDonePage.test.tsx:56`) passam a conferir os textos novos; as conferências de `localStorage` (`SignUpPage.test.tsx:133-134`, `AccountPage.test.tsx:134`, `BookingPage.test.tsx:210`, `228`, `297` e `338`) passam a olhar o estado ou as chamadas da API falsa; `BookingDonePage.test.tsx:87-88` (`createBooking('outro-usuario', ...)` e `outra.userId`) passa a usar `fakeApi.addBookingForOtherUser`; `senha: 'abc12345'` vira `'Vento7Mar2026'` em todos.
4. Testes novos:
   - calendário: em junho de 2027, dia 15 habilitado e dia 16 desabilitado (6 cliques em "Próximo mês" a partir de dezembro de 2026; o rótulo do dia termina em "de junho de 2027");
   - sessão expirada: `fakeApi.expireSession()` e uma ação numa página protegida levam a `/entrar` com "Sua sessão expirou. Entre de novo para continuar.";
   - excluir conta: senha certa leva à home com "Sua conta foi excluída."; senha errada mostra "Senha incorreta."; vazia mostra "Informe a senha.";
   - API fora do ar (`setOffline` ou `setUnavailable`): home, categoria e perfil mostram as mensagens de erro de hoje; `/minha-conta` termina em `/entrar`; o login mostra a mensagem de rede;
   - cadastro com senha comum mostra "Essa senha é muito comum. Escolha outra." no campo senha;
   - `RequireAuth` mostra "Carregando..." enquanto `GET /api/sessao` não responde;
   - `Header` não mostra "Entrar" nem "Olá" enquanto carrega;
   - nenhum corpo enviado tem `userId`; "Minha conta" não chama `GET /api/profissionais/:id`;
   - `maxLength` dos campos de endereço, do e-mail, da busca e do "Nome da pessoa";
   - `clearLegacyDemoData` (Passo 4).
5. Com o `AuthContext` assíncrono, os testes de página precisam esperar o carregamento (`findBy...` ou `waitFor`).

## Critérios de aceite (observáveis)
- [ ] `npx tsc -p tsconfig.app.json` sai com 0 (os 6 erros de partida somem).
- [ ] `npx eslint src` sai com 0, sem erro.
- [ ] `npx vitest run src` passa, sem teste pulado; os testes novos do Passo 11 existem.
- [ ] `npx vite build` passa; `grep -c "Especialista em cortes e colora" dist/assets/*.js` dá 0 em todos os arquivos (trecho da bio de Ana Silva; A17); nenhum `fonts.googleapis.com` nem `fonts.gstatic.com` em `dist/`; existem arquivos `.woff2` em `dist/assets/`.
- [ ] `index.html` sem Google Fonts; `tokens.css` com `'Inter Variable'`.
- [ ] Nenhum dos textos antigos ("neste navegador", "ainda não há servidor", "não existe servidor", "sem servidor") aparece em `src/` fora de arquivos de teste (teste pode citar o texto para conferir que ele sumiu).
- [ ] Os 7 avisos da tabela do Passo 8 trocados, palavra por palavra.
- [ ] Nenhum travessão, nenhum nome de ferramenta de IA, nenhum segredo nos arquivos que você mudou (A19).

## Comandos de validação
Na raiz `/home/user/Glam`. Só a sua parte (o servidor do Tijolo pode estar incompleto enquanto ele trabalha):
```
npx tsc -p tsconfig.app.json; echo "tsc-app exit=$?"
npx eslint src; echo "eslint exit=$?"
npx vitest run src; echo "vitest exit=$?"
npx vite build; echo "vite build exit=$?"
grep -c "Especialista em cortes e colora" dist/assets/*.js
grep -rlE "fonts\.googleapis\.com|fonts\.gstatic\.com" dist index.html
ls dist/assets | grep -c "\.woff2$"
LC_ALL=C.UTF-8 grep -rn "neste navegador\|ainda não há servidor\|não existe servidor\|sem servidor" src | grep -v "\.test\.tsx\?:"
LC_ALL=C.UTF-8 grep -rnP "[\x{2013}\x{2014}]" src index.html
LC_ALL=C.UTF-8 grep -rniE "cla[u]de|anthrop[i]c|chat[g]pt|open[a]i|gemin[i]|copilo[t]|co-authored|generated wit[h]|\bopu[s]\b|\bsonne[t]\b|\bhaik[u]\b" src index.html
grep -rn "dangerouslySetInnerHTML\|innerHTML\|eval(\|document\.cookie" src
```
Esperado: o `grep -c` dá 0 em cada arquivo; o `grep -rlE` não lista nada; o `ls | grep -c` dá 1 ou mais; as quatro últimas buscas não imprimem nada (`npx vite build` grava `dist/`, que o git ignora). Não use `npm run build` agora: ele roda `tsc -b`, que inclui o servidor do Tijolo. Os comandos do projeto inteiro ficam para o Orquestrador, depois que você e o Tijolo entregarem.

## Regras de segurança
- Valem `docs/harness/REGRAS.md` inteiro (principalmente 3, 4, 5, 6 e 7) e `docs/harness/FLUXO.md`.
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção.
- Não fazer commit, push nem deploy.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- O front nunca guarda token nem senha (nem em `localStorage`, `sessionStorage` ou cookie lido por JavaScript); o cookie de sessão é `HttpOnly` e o front não o lê.
- Os testes não usam rede nem banco: só a API falsa e o `fetch` simulado da ViaCEP.
- Não instale dependência.

## Formato do relato de volta
Em português:
1. Arquivos alterados, criados e apagados (caminho exato).
2. O que mudou, por passo, e cada ponto "(a confirmar)" que você seguiu.
3. Estados de tela (com dado, sem dado, carregando, erro, sessão expirada, API fora do ar).
4. Comandos rodados e resultados: código de saída e contagens ("Test Files N passed", "Tests N passed", pulados e falhos); resultado das buscas.
5. Passou, falhou e não executado (com o motivo).
6. Limites, riscos e o que a QA deve olhar no navegador.
7. Próximo passo sugerido.
