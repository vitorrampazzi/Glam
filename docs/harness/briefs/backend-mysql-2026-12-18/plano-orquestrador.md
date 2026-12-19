# Plano do Orquestrador: backend e banco MySQL (18/12/2026)

Branch de trabalho: `backend-mysql` (criada a partir de `reescrita-typescript`, último commit d1dd4de).

## Objetivo
Trocar a simulação no navegador (localStorage) por um backend de verdade: API em `/api` na Vercel e banco MySQL, com segurança reforçada. Conta, login, sessão, catálogo de profissionais e agendamentos passam a viver no servidor. O front continua com a mesma cara e os mesmos fluxos.

## Pedido do dono (18/12/2026)
"Gostaria que o back end e o banco de dados fossem feitos agora, e gostaria que você fizesse o banco de dados lá no MySQL, e gostaria que você fizesse tudo no Opus no máximo de consumo. Usando o máximo pode melhorar tudo que precisa ser melhorado, tanto na parte de segurança cibernética também."
Hospedagem escolhida pelo dono no mesmo dia: TiDB Cloud Starter (grátis, compatível com MySQL, integração com a Vercel).

## Regras desta missão
- Todos os papéis rodam em Opus, esforço máximo (pedido do dono). A tabela do `AGENTS.md` continua como padrão das próximas missões.
- Valem `REGRAS.md` e `FLUXO.md` inteiros. Nada de commit, push, deploy, banco de produção ou serviço pago sem autorização do dono no momento.
- Banco só local e descartável: MySQL 8.4 em `127.0.0.1:3307` e TiDB 8.5.6 em `127.0.0.1:4000` (contêineres Docker). Nunca um host remoto.
- Contrato já escrito pelo Orquestrador (fase F1, não mudar sem falar com ele): `src/types.ts`, as regras novas de `src/lib/validation.ts` e `src/lib/calendar.ts`, `server/domain/common-passwords.ts` (gerado por `scripts/generate-common-passwords.ts`) e `db/migrations/0001_schema.sql`.

## Decisões

**D1. Uma função na Vercel.** `api/index.ts` exporta o app Hono 5 (`export default app`, runtime Node.js, ESM). Código do servidor em `server/`, nomes de arquivo em inglês como no resto do código. Imports relativos do servidor sempre com extensão `.js` (Node ESM). App com `basePath('/api')`. `vercel.json`: reescrita `/api/(.*)` para `/api` antes do fallback do SPA, e o fallback não pega `/api/`.

**D2. MySQL compatível com TiDB.** MySQL 8.4 local e TiDB Cloud em produção. Sem procedure, trigger, event, fulltext ou spatial. A correção não depende de CHECK (no TiDB ficam desligadas): a API valida tudo antes de gravar. A estrutura de 0001 foi testada nos dois bancos pelo Orquestrador (índice único de vaga, chave estrangeira composta, cascata, busca sem acento, `GET_LOCK`).

**D3. Migrações versionadas.** Arquivos `db/migrations/NNNN_nome.sql`, aplicados em ordem por `server/db/migrate.ts` (comandos `status`, `up` e `vercel-build`). Tabela `migracoes` (`versao` VARCHAR(100) PK, `checksum` CHAR(64), `aplicada_em` DATETIME(3)), criada pelo próprio migrador. Trava `GET_LOCK('glam_migracoes', 30)`; sem trava, erro. Checksum (SHA-256 do arquivo) de migração já aplicada é conferido: diferença ou migração aplicada que sumiu do repositório = erro, nada é aplicado. Só para frente. 0001 é a estrutura (contrato). 0002 é o catálogo de demonstração, gerado por `scripts/generate-catalog-sql.ts` a partir de `src/data/categories.ts` e `src/data/professionals.ts`. Um teste de integração compara o catálogo lido do banco com o arquivo de dados (qualquer diferença falha).

**D4. Migração em produção.** Roda no build de produção da Vercel: `vercel.json` com `"buildCommand": "npm run build && npm run db:migrate:vercel"`. O comando `vercel-build` só migra quando `VERCEL_ENV=production`; em preview ou local registra que pulou e sai com 0. Em produção sem conexão configurada (D5) o build falha (não se publica API sem banco). O merge para a `main` é a autorização do dono para a migração: o resumo "pode publicar?" lista as migrações que vão rodar. `up` contra host que não seja loopback sempre exige `--confirmar-remoto`, mesmo com `VERCEL=1` (atualizado no fechamento, depois da auditoria). Só o `vercel-build` migra sem essa confirmação, e só quando `VERCEL=1` e `VERCEL_ENV=production` vêm do ambiente real: ele não carrega o `.env`. O migrador usa `DATABASE_ADMIN_URL` quando existir, senão `DATABASE_URL`.

**D5. Conexão.** `DATABASE_URL` no formato `mysql://usuario:senha@host:porta/banco` (lido com `new URL`, usuário e senha com `decodeURIComponent`, parâmetros da URL ignorados, como o `?sslaccept=strict` que a integração do TiDB põe). Sem `DATABASE_URL`, a conexão sai das variáveis que a integração TiDB Cloud da Vercel cria no modo "General": `TIDB_HOST`, `TIDB_PORT`, `TIDB_USER`, `TIDB_PASSWORD`, `TIDB_DATABASE` (todas obrigatórias nesse caso). Na Vercel em preview (`VERCEL_ENV=preview`) a API ignora essas variáveis e só usa banco se existir `PREVIEW_DATABASE_URL`; sem ela, responde 503 `servico_indisponivel` (preview nunca toca o banco de produção, mesmo que a integração tenha posto as variáveis em todos os ambientes). TLS obrigatório (`minVersion: 'TLSv1.2'`, `rejectUnauthorized: true`) para todo host que não seja loopback (`127.0.0.1`, `localhost`, `::1`); `DATABASE_CA_CERT` (PEM) opcional. Pool `mysql2/promise`: `connectionLimit: 5`, `maxIdle: 5`, `idleTimeout: 5000`, `enableKeepAlive: true`, `connectTimeout: 10000`, `dateStrings: true`, `decimalNumbers: true`, `timezone: 'Z'`, e `SET time_zone = '+00:00'` em toda conexão nova. Na Vercel, `attachDatabasePool(pool.pool)` de `@vercel/functions` (o pool interno; o pool de promessas é recusado pela biblioteca). `multipleStatements` só no migrador. SQL sempre parametrizado; `LIMIT` com inteiro já validado no código (não como parâmetro).

**D6. Configuração.** `server/config.ts` valida com zod: conexão de D5 (`DATABASE_URL` ou o conjunto `TIDB_*`; em preview, `PREVIEW_DATABASE_URL`), `DATABASE_CA_CERT` (opcional), `APP_SECRET` (obrigatória, pelo menos 32 caracteres; chave do HMAC dos limites), `VERCEL`, `VERCEL_ENV`, `NODE_ENV`. Configuração inválida: a API responde 503 `servico_indisponivel` e o log cita só os NOMES das variáveis com problema, nunca valores. `.env` local é lido com `process.loadEnvFile` apenas em `server/dev.ts`, no migrador, nos scripts e nos testes. `.env.example` sem valor real de produção.

**D7. Senhas.** Argon2id (`@node-rs/argon2`), memória 19456 KiB, 2 iterações, paralelismo 1, formato PHC. Login com e-mail inexistente verifica um hash fictício para o tempo de resposta não denunciar quais e-mails têm conta. Regra: `passwordProblem` (8 a 64, letras e números) e, só no servidor, `isCommonPassword` (`server/domain/common-passwords.ts`, 5.000 senhas mais usadas) com a mensagem `COMMON_PASSWORD_MESSAGE` em `campos.senha`.

**D8. Sessão.** Token aleatório de 32 bytes (base64url) no cookie; no banco só o SHA-256 em hexadecimal (`sessoes.id`). Cookie na Vercel: `__Host-glam_sessao`, `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, `Max-Age` de 7 dias. Fora da Vercel (http local): `glam_sessao`, sem `Secure`. Expira após 7 dias sem uso (renovação no máximo uma vez por dia, reenviando o cookie) e nunca passa de 30 dias. Cadastro e login criam sessão nova e apagam a sessão do cookie recebido, se houver. Sair apaga a sessão no banco e o cookie. Sessões e limites vencidos são apagados aos poucos no login e no cadastro (`DELETE ... WHERE expira_em < ? LIMIT 100`).

**D9. Origem e formato.** POST, PUT, PATCH e DELETE exigem o cabeçalho `Origin` igual à origem da própria requisição (`new URL(c.req.url).origin`); `Sec-Fetch-Site`, quando vier, precisa ser `same-origin`. Falhou: 403 `origem_invalida`. Corpo só `application/json` (415 `tipo_nao_suportado`), até 16 KiB (413 `corpo_grande`); JSON malformado é 400 `dados_invalidos`. Sem CORS: nenhuma resposta tem `Access-Control-Allow-*`.

**D10. Limites de tentativa.** Tabela `limites_tentativas`, chave = HMAC-SHA256(`APP_SECRET`, `acao|sujeito|janela`) em hexadecimal, janela fixa (índice = `floor(epoch / duração)`), `INSERT ... ON DUPLICATE KEY UPDATE contagem = contagem + 1` seguido da leitura. Login falho (atualizado no fechamento, depois da auditoria): antes do Argon2 o pedido reserva uma tentativa nos dois limites de login falho, somando e lendo como os outros; o login certo devolve só as reservas do próprio pedido (`contagem = contagem - 1` com `contagem > 0`). Assim, pedidos em paralelo nunca passam do limite. Estourou: 429 `muitas_tentativas` com `Retry-After` em segundos até o fim da janela, e nada mais roda (nem Argon2).
- login por IP: 30 tentativas a cada 15 min (conta toda tentativa);
- login falho por e-mail e IP: 5 a cada 15 min;
- login falho por e-mail: 50 por hora;
- cadastro por IP: 10 por hora;
- excluir conta por usuário: 5 a cada 15 min;
- criar agendamento por usuário: 30 por hora;
- cancelar agendamento por usuário: 60 por hora.
IP do cliente: na Vercel (`VERCEL=1`) só o cabeçalho `x-real-ip`, que a borda da Vercel grava; sem ele, o texto fixo `desconhecido` (atualizado no fechamento: o `x-forwarded-for` deixou de ser usado). Fora dela, o texto fixo `local`. Os testes podem ligar a leitura do cabeçalho por injeção de dependência.

**D11. Validação.** Zod com objetos estritos (campo a mais = 400) mais as funções de `src/lib/validation.ts` e `src/lib/calendar.ts`, com as mesmas mensagens do front. Erros por campo em `campos`; endereço usa os nomes simples (`cep`, `logradouro`...). Textos com `trim`. E-mail com `normalizeEmail`. Celular gravado só com dígitos. CEP gravado só com dígitos, UF em maiúsculas. CPF conferido com `isValidCPF` e descartado: nunca gravado nem logado.

**D12. Regras de agendamento** (`server/domain/booking-rules.ts`, funções puras, mais a transação no repositório):
1. profissional ativo existe; senão 404 `nao_encontrado`;
2. serviço é um dos nomes de serviço ativos do profissional (comparação exata); senão 400 com `campos.servico` "Escolha um serviço deste profissional.";
3. local é um dos locais do profissional; senão 400 com `campos.local` "Este profissional não atende nesse local.";
4. domicílio exige endereço válido (`addressProblems`); estabelecimento não aceita endereço (400);
5. data válida, horário da grade (`isValidTimeSlot`), ainda no futuro em São Paulo (`isUpcoming`) e dentro de 180 dias (`isWithinBookingWindow`); senão 400 em `campos.data` ou `campos.horario` ("Escolha um dia que ainda não passou.", "Esse horário já passou. Escolha outro.", "Escolha um dia nos próximos 180 dias.", "Escolha um horário da lista.");
6. no máximo 20 agendamentos futuros confirmados por usuário, contados dentro da transação depois de `SELECT ... FOR UPDATE` na linha do usuário; senão 409 `limite_agendamentos`;
7. horário livre: garantido pelo índice único `uq_agendamentos_vaga`; erro 1062 vira 409 `horario_ocupado`.
Cancelar: só o dono do agendamento (os outros recebem 404), ainda não cancelado (409 `ja_cancelado`), ainda no futuro em São Paulo (409 `agendamento_passado`); grava `status = 'cancelado'` e `cancelado_em`.

**D13. Erros e logs.** Toda resposta de erro tem o corpo `{ "erro": { "codigo", "mensagem", "campos"? } }` (tipo `ApiErrorBody`), nunca stack, SQL ou mensagem do banco. Toda resposta tem `X-Request-Id` (UUID). Log em JSON, uma linha por requisição (método, rota sem query string, status, duração em ms, id) e uma por erro inesperado (nome e código do erro, id). Proibido logar: senha, hash, token, cookie, CPF, e-mail, IP, corpo, query string e mensagem do MySQL (ela pode conter valores).

**D14. Cabeçalhos da API.** Em toda resposta: `Cache-Control: no-store` (menos o catálogo), `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, `X-Frame-Options: DENY`. Só nas respostas 200 de `GET /api/profissionais` e `GET /api/profissionais/:id`: `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=600` (não dependem de cookie).

**D15. Cabeçalhos do site** (`vercel.json`, rotas fora de `/api`): `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://viacep.com.br; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`, `Cross-Origin-Opener-Policy: same-origin`. Em `/assets/(.*)`: `Cache-Control: public, max-age=31536000, immutable`.

**D16. Fonte própria.** Inter servida pelo próprio site com `@fontsource-variable/inter` (já instalada), sem Google Fonts: a CSP fica fechada e nenhum IP de visitante vai para o Google.

**D17. Excluir conta (LGPD).** `DELETE /api/contas/eu` com a senha apaga o usuário, as sessões e os agendamentos (cascata). "Minha conta" ganha a seção "Excluir conta". Ao abrir o site, os dados da demonstração antiga no navegador (`glam:users`, `glam:session`, `glam:bookings`) são apagados.

**D18. Front ligado à API.** `src/lib/api.ts`: cliente com `fetch`, `credentials: 'same-origin'`, JSON, tempo limite de 15 s, `ApiError` (status, código, mensagem, campos, `retryAfter`), erro de rede com a mensagem "Não foi possível conectar. Confira sua internet e tente de novo.", e transporte trocável `setApiTransport` para os testes. Os serviços (`src/services/auth.ts`, `bookings.ts`, `catalog.ts`) viram clientes da API com as mesmas funções, sem `userId` (o servidor sabe quem é pela sessão). `AuthContext` assíncrono: estado `carregando` até `GET /api/sessao` responder. Um 401 `nao_autenticado` em qualquer chamada derruba o usuário e o `RequireAuth` leva ao `/entrar` com o aviso "Sua sessão expirou. Entre de novo para continuar.". Testes do front usam uma API falsa em memória (`src/test/fakeApi.ts`) ligada em `src/test/setup.ts`: `npm test` não usa rede nem banco.

**D19. Catálogo no banco.** O bundle do front deixa de importar `src/data/professionals.ts` (fica como fonte da migração 0002 e dos testes). Filtro por categoria e local, busca (nome ou serviço, sem diferenciar acento nem maiúscula, com escape de `%`, `_` e do caractere de escape), ordenação (relevância = `ordem`; nos outros critérios o empate também é pela `ordem`) e limite ficam no SQL do servidor, montando a resposta com uma consulta por tabela (sem N+1).

**D20. Testes.** `npm test`: front, jsdom, sem banco. `npm run test:api`: servidor em Node, com `TEST_DATABASE_URL` apontando para um banco descartável em loopback cujo nome termina em `_teste` (outra coisa = a suíte se recusa a rodar). No início da suíte o banco de teste é recriado do zero e migrado; as tabelas de dados são limpas entre testes. Os testes do servidor rodam com `TZ=Pacific/Kiritimati` para pegar qualquer uso acidental do fuso da máquina. A suíte roda contra MySQL 8.4 e contra TiDB 8.5.6, local e na CI. QA roda E2E com Playwright fora de `src/`.

**D21. CI e dependências.** `quality.yml` com `permissions: contents: read`, `npm audit --omit=dev --audit-level=high` e um job `api` em matriz (MySQL 8.4 e TiDB v8.5.6 como contêineres de serviço). `codeql.yml` (javascript-typescript, `github/codeql-action@v4`). `.github/dependabot.yml` semanal para npm e github-actions.

**D22. Textos honestos.** Os avisos deixam de dizer "salvo só neste navegador": conta e agendamentos ficam guardados no servidor da Glam, a senha com criptografia, o CPF só conferido; os profissionais continuam fictícios e não recebem pedidos. Sem travessão em texto corrido. O Orquestrador atualiza `REGRAS.md` e `CONTEXTO.md` no fechamento.

**D23. Ambiente local.** `docker compose up -d` (MySQL 8.4 em `127.0.0.1:3307`; perfil `tidb` com TiDB em `127.0.0.1:4000`), `npm run db:migrate`, `npm run dev:api` (Hono em `127.0.0.1:3001`) e `npm run dev` (Vite com proxy de `/api`). `npm run preview` também usa o proxy.

## Contrato da API
Base `/api`. Corpos em JSON. Tipos em `src/types.ts`. Data `AAAA-MM-DD`, horário `HH:MM`, instantes em ISO 8601 UTC (`2026-12-18T13:00:00.000Z`).

| Método e rota | Sessão | Corpo | Sucesso | Erros previstos |
|---|---|---|---|---|
| GET `/saude` | não | | 200 `HealthResponse` | 503 |
| GET `/profissionais?categoria&local&busca&ordenar&limite` | não | | 200 `ProfessionalListResponse` | 400 |
| GET `/profissionais/:id` | não | | 200 `ProfessionalResponse` | 404 |
| GET `/profissionais/:id/horarios-ocupados?data=` | sim | | 200 `TakenSlotsResponse` (ordenado) | 400, 401, 404 |
| POST `/contas` | não | `SignUpInput` | 201 `UserResponse` + cookie | 400, 409 `email_em_uso`, 429 |
| DELETE `/contas/eu` | sim | `DeleteAccountInput` | 204, cookie apagado | 400, 401, 403 `senha_incorreta`, 429 |
| GET `/sessao` | opcional | | 200 `SessionResponse` (`usuario: null` sem sessão válida, apagando o cookie inválido) | |
| POST `/sessao` | não | `SignInInput` | 200 `UserResponse` + cookie | 400, 401 `credenciais_invalidas`, 429 |
| DELETE `/sessao` | opcional | | 204, cookie apagado (idempotente) | |
| GET `/agendamentos` | sim | | 200 `BookingListResponse` (por data e horário, no máximo 500) | 401 |
| POST `/agendamentos` | sim | `NewBookingInput` | 201 `BookingResponse` | 400, 401, 404, 409 `horario_ocupado`, 409 `limite_agendamentos`, 429 |
| GET `/agendamentos/:id` | sim | | 200 `BookingResponse` | 401, 404 (também para agendamento de outra pessoa) |
| POST `/agendamentos/:id/cancelamento` | sim | | 200 `BookingResponse` | 401, 404, 409 `ja_cancelado`, 409 `agendamento_passado`, 429 |

Parâmetros do catálogo: `categoria` em `CategoryId`, `local` em `ServiceLocation`, `busca` até 60 caracteres (vazia = sem filtro), `ordenar` em `SortOption`, `limite` inteiro de 1 a 40. Valor inválido = 400; parâmetro desconhecido é ignorado. Destaques da home = `?categoria=X&ordenar=avaliacao&limite=3`. `:id` de profissional aceita só `^[a-z0-9-]{1,64}$` e `:id` de agendamento só UUID; fora disso, 404.

Mensagens (`mensagem`), em português:

| Código | Status | Mensagem |
|---|---|---|
| `dados_invalidos` | 400 | Confira os campos destacados. |
| `nao_autenticado` | 401 | Sua sessão expirou. Entre de novo para continuar. |
| `credenciais_invalidas` | 401 | E-mail ou senha incorretos. |
| `senha_incorreta` | 403 | Senha incorreta. |
| `origem_invalida` | 403 | Requisição recusada. |
| `nao_encontrado` | 404 | Profissional não encontrado. / Agendamento não encontrado. / Rota não encontrada. (rota inexistente da API) |
| `email_em_uso` | 409 | Já existe uma conta com este e-mail. |
| `horario_ocupado` | 409 | Esse horário acabou de ser reservado. Escolha outro. |
| `limite_agendamentos` | 409 | Você já tem 20 agendamentos marcados. Cancele um para marcar outro. |
| `agendamento_passado` | 409 | Não é possível cancelar um agendamento que já passou. |
| `ja_cancelado` | 409 | Este agendamento já foi cancelado. |
| `corpo_grande` | 413 | Os dados enviados são grandes demais. |
| `tipo_nao_suportado` | 415 | Envie os dados em JSON. |
| `muitas_tentativas` | 429 | Muitas tentativas seguidas. Espere alguns minutos e tente de novo. |
| `servico_indisponivel` | 503 | O serviço está indisponível agora. Tente de novo em instantes. |
| `erro_interno` | 500 | Algo deu errado. Tente de novo em instantes. |

## Banco
Estrutura em `db/migrations/0001_schema.sql` (contrato): `categorias`, `profissionais`, `profissional_locais`, `profissional_servicos` (id curto por profissional, ex.: `corte-feminino`), `profissional_fotos`, `usuarios`, `sessoes`, `agendamentos` (com `vaga_ativa` e o índice único de vaga), `limites_tentativas`. A tabela `migracoes` é criada pelo migrador. A ordem de `locais` na resposta é domicílio antes de estabelecimento (ordem do ENUM), como nos dados atuais.

## Critérios de aceite (observáveis)
- A1. `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam na raiz.
- A2. `npm run test:api` passa contra MySQL 8.4 e contra TiDB 8.5.6 (dois `TEST_DATABASE_URL`).
- A3. `npm run db:migrate` num banco vazio aplica 0001 e 0002; rodar de novo não faz nada; alterar um byte de 0001 depois de aplicado faz o migrador parar com erro e sem aplicar nada.
- A4. O catálogo lido pela API é igual, campo a campo e na mesma ordem, ao de `src/data/professionals.ts` (teste de integração).
- A5. Dois pedidos simultâneos para o mesmo profissional, dia e horário: um recebe 201 e o outro 409 `horario_ocupado` (teste de integração com `Promise.all`).
- A6. Depois de cancelar, o mesmo horário pode ser reservado de novo.
- A7. Usuário B recebe 404 ao ler ou cancelar agendamento do usuário A.
- A8. Nenhuma senha, token ou CPF aparece no banco nem nos logs (teste lê as tabelas depois do cadastro e captura o log).
- A9. A 6ª tentativa de login errada do mesmo e-mail e IP em 15 min recebe 429 com `Retry-After`.
- A10. POST sem `Origin`, com `Origin` de outro site ou com `Sec-Fetch-Site: cross-site` recebe 403; corpo que não é JSON recebe 415; corpo acima de 16 KiB recebe 413; campo desconhecido recebe 400.
- A11. Toda resposta da API traz os cabeçalhos de D14 e nunca `Access-Control-Allow-Origin`.
- A12. Cookie de sessão com `HttpOnly`, `SameSite=Strict`, `Path=/` e, na Vercel, `Secure` e nome `__Host-glam_sessao`.
- A13. Sessão vencida (7 dias sem uso ou 30 dias de vida) volta `usuario: null` e apaga o cookie.
- A14. Excluir conta com a senha certa apaga usuário, sessões e agendamentos; com a senha errada recebe 403 e nada é apagado.
- A15. No navegador (QA, Playwright, API local + MySQL local): criar conta, sair, entrar, reservar em casa, ver em "Minha conta", cancelar, reservar de novo o mesmo horário e excluir a conta, sem erro no console, em 320, 768 e 1280 px sem rolagem horizontal.
- A16. Com a API fora do ar, as telas mostram mensagem de erro, não ficam em branco nem em "Carregando..." para sempre.
- A17. O build (`dist/`) não contém os dados de `src/data/professionals.ts` (busca por uma bio de profissional no `dist/assets`), nem `fonts.googleapis.com`.
- A18. Com os cabeçalhos de D15 aplicados ao build, nenhuma violação de CSP no console (QA serve `dist/` com esses cabeçalhos).
- A19. Nenhum travessão em texto corrido, nenhuma menção a ferramenta de IA, nenhum segredo em código, relato ou log.

## Fases e responsáveis
- **F1. Contrato** (Orquestrador, feito): tipos, regras compartilhadas, estrutura 0001, senhas comuns, este plano.
- **F2. Briefs** (Pauta): um brief para Tijolo (servidor e banco), um para Pincel (front), um para Lupa (código), um para Lupa segurança (auditoria de segurança) e um para Vigia (QA).
- **F3. Execução em paralelo**: Tijolo e Pincel. Não dividem arquivo nenhum.
- **F4. Revisão em paralelo**: Lupa, Lupa segurança e Vigia. Achados voltam aos executores.
- **F5. Resumo ao dono e "pode publicar?"**, depois release (Chave): commit com o nome do dono, push, PR.
- **F6. Produção** (só com autorização): o dono cria a conta no TiDB Cloud e liga na Vercel; definimos `APP_SECRET`; merge; o build de produção migra; conferência de `/api/saude` e da home.
- **F7. Fechamento**: relato em `docs/harness/relatos/`, `REGRAS.md`, `CONTEXTO.md` e memória atualizados.

## Dono de cada arquivo
**Orquestrador (F1, já feito):** `src/types.ts`, `src/lib/validation.ts` e `src/lib/validation.test.ts`, `src/lib/calendar.ts` e `src/lib/calendar.test.ts`, `src/data/categories.ts` e `src/data/professionals.ts` (só a extensão `.js` do import), `server/domain/common-passwords.ts`, `scripts/generate-common-passwords.ts`, `db/migrations/0001_schema.sql`, a linha `env: { TZ: 'America/Sao_Paulo' }` de `vite.config.ts`, este plano. Fechamento: `docs/harness/REGRAS.md`, `docs/harness/CONTEXTO.md`, `AGENTS.md`, relato.

**Tijolo (servidor e banco):** `api/**`, `server/**` (menos `server/domain/common-passwords.ts`), `db/**` (menos `0001_schema.sql`), `scripts/generate-catalog-sql.ts`, `docker-compose.yml`, `.env.example`, `tsconfig.server.json`, `tsconfig.json` (só a referência nova), `tsconfig.node.json` (só incluir `vitest.server.config.ts`), `vitest.server.config.ts`, `vite.config.ts` (proxy de `/api` no `server` e no `preview` e `test.include` só com `src/**`; manter a linha de TZ), `eslint.config.js` (bloco Node para `api`, `server`, `scripts` e arquivos de configuração), `package.json` (só a seção `scripts`), `vercel.json`, `.github/workflows/quality.yml`, `.github/workflows/codeql.yml`, `.github/dependabot.yml`, `README.md` (seção de backend e banco).

**Pincel (front):** `src/lib/api.ts` (novo) e teste, `src/services/**` e testes, `src/context/AuthContext.tsx`, `src/components/RequireAuth.tsx`, `src/components/Header.tsx`, `src/components/DemoNotice.tsx`, `src/components/Footer.tsx` (só o texto do aviso), `src/components/AddressFields.tsx` (`maxLength` pelos limites de `MAX_LENGTH`), `src/components/Calendar.tsx` e `.css` (dias depois da janela desabilitados), `src/components/Layout.tsx` (aviso vindo de `location.state`), `src/pages/**` e testes, `src/App.tsx` (se precisar), `src/main.tsx` (fonte e limpeza do localStorage antigo), `index.html` (tirar Google Fonts), `src/styles/tokens.css` (nome da fonte), `src/test/**` (API falsa), `src/lib/storage.ts` e teste (apagar se ninguém mais usa).

Ninguém além do dono do arquivo o edita. Dependência nova não entra sem o Orquestrador (as necessárias já estão instaladas: hono, zod, mysql2, @node-rs/argon2, @vercel/functions, @fontsource-variable/inter, @hono/node-server, tsx).

## Validação por executor (enquanto o outro trabalha)
- Tijolo: `npx tsc -p tsconfig.server.json`, `npx eslint api server scripts db *.config.ts`, `npm run test:api` (MySQL e TiDB).
- Pincel: `npx tsc -p tsconfig.app.json`, `npx eslint src`, `npm test`.
- Depois dos dois: Orquestrador roda `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:api` e `npm run build`.

## Riscos e pontos abertos
- Empacotamento na Vercel (`@node-rs/argon2` nativo, imports `.js` de `src/lib`): conferir num deploy de preview depois da autorização de publicar.
- Previews da Vercel sem `DATABASE_URL` mostram a API indisponível (o banco é só de produção). Aceito: QA roda tudo local.
- O 409 `email_em_uso` revela que o e-mail tem conta. Aceito pela experiência de cadastro; o limite de cadastros por IP reduz a varredura.
- Catálogo sem limite por IP (fica em cache na borda da Vercel); a proteção contra abuso de volume é a da própria Vercel.
