# Brief: backend e banco MySQL (API em /api)
Para: Backend (Tijolo). Este papel roda em Opus, esforço máximo (pedido do dono).
Objetivo: criar a API Hono em `/api`, o banco MySQL compatível com TiDB (migrações 0001 e 0002), a segurança da API, a suíte de integração contra MySQL 8.4 e TiDB 8.5.6, a CI, o `vercel.json`, o `docker-compose.yml` e a seção de backend do `README.md`.
Por quê: conta, login, sessão, catálogo e agendamentos saem do navegador e passam a viver num servidor de verdade, com segurança reforçada, sem mudar a cara nem os fluxos do site (pedido do dono em 18/12/2026).

**Roda em paralelo com o brief do Pincel (`brief-frontend.md`).** Vocês não dividem arquivo nenhum. Enquanto ele trabalha, `npm run typecheck`, `npm run lint` e `npm test` do projeto inteiro podem quebrar por causa da parte dele: valide só a sua parte com os comandos da seção "Comandos de validação".

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção), `docs/harness/FLUXO.md` e `docs/harness/papeis/backend.md`.
2. O plano `docs/harness/briefs/backend-mysql-2026-12-18/plano-orquestrador.md` inteiro. As decisões D4, D5 e D6 foram revistas em 18/12/2026 (variáveis `TIDB_*` da integração TiDB Cloud e `PREVIEW_DATABASE_URL` em preview): leia a versão atual.
3. Este brief, até o fim.
4. Os arquivos do contrato (fase F1, só leitura): `src/types.ts`, `src/lib/validation.ts`, `src/lib/calendar.ts`, `src/lib/format.ts`, `src/data/categories.ts`, `src/data/professionals.ts`, `server/domain/common-passwords.ts`, `db/migrations/0001_schema.sql`.

Se algo aqui estiver ambíguo, ou pedir uma decisão que o brief não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe. Tudo marcado "(a confirmar)" é proposta da Pauta: siga a proposta, a menos que o Orquestrador mande outra coisa, e cite no relato.

**Conflito conhecido com `REGRAS.md`.** A regra geral 2 diz que filtro e ordenação ficam só em `src/services/catalog.ts` e conflito de horário só em `src/services/bookings.ts`, e a seção "Específicas da Glam" pede o aviso "dados só no navegador". Nesta missão, D12, D19 e D22 do plano levam essas regras para o servidor e mudam os avisos; o Orquestrador atualiza `REGRAS.md` e `CONTEXTO.md` no fechamento. Siga o plano.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 4 (arquitetura), 5 (ambientes, publicação e CI) e 9 (segurança). Plano: D1 a D23, contrato da API, mensagens, banco e critérios A1 a A14 (os seus), A19.

**Ambiente (conferido pela Pauta em 18/12/2026).**
- Node v22.23.5 e npm 10.9.9. Dependências já instaladas (não instale nada): hono 5.0.3, @hono/node-server 2.1.13, zod 4.6.7, mysql2 3.27.0, @node-rs/argon2 2.2.2, @vercel/functions 4.0.4, tsx 4.23.16, vitest 5.1.2, vite 8.4.4, typescript 6.0.3, eslint 10.17.0.
- Hono 5 NÃO tem adaptador `hono/vercel`. Tem `hono/cookie` (`getCookie`, `setCookie`, `deleteCookie`, com opção `prefix: 'host'`), `hono/body-limit` (`bodyLimit({ maxSize, onError })`), `hono/request-id`, `hono/secure-headers`, `hono/csrf` e `hono/testing`. Atenção: o `requestId` do Hono REAPROVEITA o `X-Request-Id` que o cliente mandar; D13 pede um UUID do servidor, então gere o seu com `crypto.randomUUID()` e ignore o do cliente.
- `@hono/node-server` exporta `serve` e monta `c.req.url` com o cabeçalho `Host` da requisição. Por isso o proxy do Vite sem `changeOrigin` mantém a conferência de origem de D9 funcionando.
- `@vercel/functions` exporta `attachDatabasePool`. No pool de promessas do `mysql2`, o pool interno fica em `.pool`.
- `@node-rs/argon2`: `Algorithm` é `const enum` só de tipo (em tempo de execução o objeto vem vazio). Não use `Algorithm.Argon2id`. O padrão da biblioteca já é Argon2id: `hash(senha, { memoryCost: 19456, timeCost: 2, parallelism: 1 })` gera `$argon2id$v=19$m=19456,t=2,p=1$...` (conferido). Também existem `verify` e `parseOptions`.
- `process.loadEnvFile(caminho)` lança erro `ENOENT` quando o arquivo não existe e NÃO sobrescreve variável que já existe no ambiente, nem a vazia (conferido): `DATABASE_URL= comando` deixa a variável vazia mesmo com `.env`.
- `new URL('mysql://u%40x:s%40nha%3A1@[::1]:3307/glam_teste?sslaccept=strict')` dá `hostname` = `[::1]` (com colchetes), `port` = `'3307'`, `username` e `password` ainda codificados (use `decodeURIComponent`), `pathname` = `/glam_teste`. Sem porta, `port` = `''`. Sem senha, `password` = `''`.
- Docker: `docker compose` (v5.7.1) funciona; `docker-compose` com hífen não existe. Hoje rodam dois contêineres descartáveis do Orquestrador: `glam-mysql` (mysql:8.4 em `127.0.0.1:3307`, com senha de root que você não precisa e não deve procurar) e `glam-tidb` (pingcap/tidb:v8.5.6 em `127.0.0.1:4000`, usuário `root` sem senha, versão `8.0.11-TiDB-v8.5.6`). Imagens já baixadas: `mysql:8.4` e `pingcap/tidb:v8.5.6`. Não há cliente `mysql` no host: use script Node com `mysql2`.
- Rede: só registros de pacotes. Nenhum serviço externo, nenhum banco remoto.

**Estado de partida (rodado pela Pauta em 18/12/2026, branch `backend-mysql`).**
- `npx vitest run`: 21 arquivos, 279 testes passando.
- `npx tsc -p tsconfig.app.json`: 6 erros, todos do `userId` que o F1 tirou de `Booking` (`src/services/bookings.ts` linhas 24, 31, 36 e 48, `src/services/bookings.test.ts:131`, `src/pages/BookingDonePage.test.tsx:88`). São do Pincel, não seus.
- `npx tsc -p tsconfig.node.json` e `npx eslint .` passam.
- `npx eslint db` falha com "all of the files matching the glob pattern "db" are ignored" (a pasta só tem SQL). Por isso o seu comando de lint usa `--no-error-on-unmatched-pattern`.
- Os arquivos do F1 passam num `tsc` com `module` e `moduleResolution` `NodeNext` e as opções estritas do `tsconfig.server.json` proposto abaixo (conferido pela Pauta numa cópia fora do repositório).

**Dados (conferidos em `src/data/professionals.ts`).** 40 profissionais; ids batem com `^[a-z0-9-]{1,64}$`; maiores tamanhos: nome 17, endereco 38, bio 129, foto 51, caminho de portfólio 49, nome de serviço 22; cada um tem 4 fotos de portfólio e até 3 serviços; 29 nomes de serviço distintos; nenhum apóstrofo nem barra invertida; `endereco` é `null` exatamente quando o profissional não atende em estabelecimento; `locais` sempre com `domicilio` antes de `estabelecimento`. Ordem de `CATEGORIES`: barbeiro, cabeleireiro, manicure, maquiador (o arquivo de profissionais começa por cabeleireiro). Destaques esperados (`ordenar=avaliacao`, `limite=3`, empate pela ordem), calculados pela Pauta: barbeiro Diego Santos, Matheus Souza, Gabriel Martins; cabeleireiro Ana Silva, Juliana Lima, Sofia Ribeiro; manicure Beatriz Costa, Marcela Pereira, Monica Ferreira; maquiador Clara Souza, Isabela Ribeiro, Gabriela Lima. No teste, calcule a partir de `PROFESSIONALS`; não escreva os nomes fixos.

**Senhas e CPF para teste.** `abc12345`, `senha123` e `password1` são senhas comuns (`isCommonPassword` devolve `true`): o servidor recusa. Use senhas não comuns que passam em `passwordProblem`, por exemplo `Vento7Mar2026` e `Kx9-praia-sol` (conferidas). CPF válido de teste: `52998224725`.

**Colunas sem valor padrão em 0001.** `usuarios.criado_em` e `usuarios.atualizado_em`, todas as datas de `sessoes` e `agendamentos.criado_em` não têm `DEFAULT`: grave com o relógio injetado (`now`), em UTC. Com endereço presente, `endereco_complemento` não pode ser `NULL` (o CHECK pede `IS NOT NULL`): grave `''` quando não houver complemento. Sem endereço, as sete colunas ficam `NULL`.

## Pode tocar (caminhos exatos)
- `api/index.ts` (arquivo novo): entrada da Vercel.
- `server/**` (arquivos novos), menos `server/domain/common-passwords.ts`.
- `db/migrations/0002_demo_catalog.sql` (arquivo novo, gerado; nome a confirmar) e outros arquivos novos em `db/**`, menos `db/migrations/0001_schema.sql`.
- `scripts/generate-catalog-sql.ts` (arquivo novo).
- `docker-compose.yml` (arquivo novo), `.env.example` (arquivo novo), `tsconfig.server.json` (arquivo novo), `vitest.server.config.ts` (arquivo novo).
- `tsconfig.json`: só a referência nova.
- `tsconfig.node.json`: só incluir `vitest.server.config.ts`.
- `vite.config.ts`: proxy de `/api` em `server` e `preview` e `test.include` só com `src/**`. Mantenha a linha `env: { TZ: 'America/Sao_Paulo' }` como está.
- `eslint.config.js`: bloco Node para `api`, `server`, `scripts` e arquivos de configuração.
- `package.json`: só a seção `scripts`.
- `vercel.json`.
- `.github/workflows/quality.yml`, `.github/workflows/codeql.yml` (arquivo novo), `.github/dependabot.yml` (arquivo novo).
- `README.md`: seção de backend e banco (detalhes na Etapa 8).
- `.env` local (git ignora; nunca mostre o conteúdo).
- Contêineres Docker: só `glam-mysql`, `glam-tidb` e os que o seu `docker-compose.yml` criar.

## Não tocar
- `src/**` inteiro (é do Pincel e do contrato F1), `index.html`, `public/**`, `docs/**`, `AGENTS.md`.
- `server/domain/common-passwords.ts`, `scripts/generate-common-passwords.ts`, `db/migrations/0001_schema.sql` (contrato F1). Precisa mudar? Pare e fale com o Orquestrador.
- `package-lock.json` e qualquer parte do `package.json` fora de `scripts`. Não instale nem atualize dependência.
- `.gitignore`. Não crie `.gitattributes` (não tem dono nesta missão; se achar necessário, relate).
- Nenhum host de banco que não seja loopback. Nenhum contêiner além dos citados. Nunca use o site de produção.

## Estrutura proposta de `server/` (a confirmar)
Nomes de arquivo em inglês, imports relativos com extensão `.js` (D1). O plano não fixa a estrutura interna; esta é a proposta da Pauta. Pode ajustar nomes se precisar, mas relate a estrutura final (Lupa, Lupa segurança e Vigia leem o seu relato).

| Arquivo | Papel |
|---|---|
| `server/config.ts` | `loadConfig(env)` e `resolveDatabaseConnection(env)` (D5, D6) |
| `server/db/pool.ts` | `createDatabasePool(conexao)` (D5) |
| `server/db/migrate.ts` | CLI `status`, `up`, `vercel-build` e `runMigrations(...)` (D3, D4) |
| `server/app.ts` | `createApp({ config, pool, now, clientIp, log })` |
| `server/http/*.ts` | erros e mensagens, cabeçalhos D14, origem D9, corpo D9, IP D10, cookie D8, log D13 |
| `server/domain/booking-rules.ts` | regras puras de D12 |
| `server/domain/passwords.ts` | Argon2id e hash fictício (D7) |
| `server/domain/session-token.ts` | token e SHA-256 (D8) |
| `server/domain/rate-limit.ts` | chaves HMAC, janelas e `Retry-After` (D10) |
| `server/domain/schemas.ts` | zod estrito e validação de campos (D11) |
| `server/repositories/*.ts` | `catalog`, `users`, `sessions`, `bookings`, `rate-limits` |
| `server/routes/*.ts` | `health`, `professionals`, `accounts`, `session`, `bookings` |
| `server/dev.ts` | servidor local (D23) |
| `server/test/*.ts` | `global-setup.ts`, `setup.ts`, `helpers.ts` |

## Passos

### Etapa 0. Preparação do ambiente (a Pauta pôs antes da Etapa 1 porque as outras dependem dela)
1. Escreva `docker-compose.yml` (proposta; MySQL local sem senha de root, só em loopback: a confirmar):
```yaml
services:
  mysql:
    image: mysql:8.4
    command:
      - --character-set-server=utf8mb4
      - --collation-server=utf8mb4_0900_ai_ci
      - --default-time-zone=+00:00
    environment:
      MYSQL_ALLOW_EMPTY_PASSWORD: "yes"
      MYSQL_DATABASE: glam
    ports:
      - "127.0.0.1:3307:3306"
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1", "--silent"]
      interval: 5s
      timeout: 5s
      retries: 30
  tidb:
    image: pingcap/tidb:v8.5.6
    profiles: ["tidb"]
    ports:
      - "127.0.0.1:4000:4000"
```
2. Troque os contêineres do Orquestrador pelos do compose (só estes dois nomes; os bancos deles são descartáveis e a remoção está autorizada):
```
docker rm -f glam-mysql glam-tidb
docker compose --profile tidb up -d
docker compose ps
```
   Espere o `mysql` aparecer `healthy`. Se a porta 3307 ou 4000 estiver ocupada por outra coisa, pare e avise o Orquestrador; não derrube nada que não seja seu.
3. Escreva `.env.example` (sem valor real):
```
# Copie para .env (o git ignora o .env). Nunca ponha valor de produção aqui.
# Banco local do docker compose (MySQL 8.4 sem senha, só em 127.0.0.1).
DATABASE_URL=mysql://root@127.0.0.1:3307/glam
# Banco dos testes de integração: loopback e nome terminado em _teste.
# Para o TiDB local: mysql://root@127.0.0.1:4000/glam_teste
TEST_DATABASE_URL=mysql://root@127.0.0.1:3307/glam_teste
# Pelo menos 32 caracteres. Gere com:
# node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
APP_SECRET=
# Opcionais:
# DATABASE_ADMIN_URL=  (o migrador usa esta quando existir)
# DATABASE_CA_CERT=    (certificado PEM extra para o TLS)
# API_PORT=3001        (porta da API local)
# Na Vercel, sem DATABASE_URL, a conexão vem de TIDB_HOST, TIDB_PORT, TIDB_USER,
# TIDB_PASSWORD e TIDB_DATABASE (integração TiDB Cloud). Em preview, só de PREVIEW_DATABASE_URL.
```
4. Crie o `.env` local sem imprimir o segredo:
```
cp .env.example .env
node -e "const fs=require('node:fs');const s=require('node:crypto').randomBytes(32).toString('base64url');fs.writeFileSync('.env',fs.readFileSync('.env','utf8').replace(/^APP_SECRET=$/m,'APP_SECRET='+s))"
git check-ignore .env
```
   O último comando precisa imprimir `.env`. Nunca rode `cat .env` nem cole o conteúdo em relato.
5. Escreva `tsconfig.server.json`:
```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.server.tsbuildinfo",
    "target": "ES2023",
    "lib": ["ES2023"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "types": ["node"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["api", "server", "scripts"]
}
```
6. `tsconfig.json`: acrescente `{ "path": "./tsconfig.server.json" }` em `references`. `tsconfig.node.json`: `"include": ["vite.config.ts", "vitest.server.config.ts"]`.
7. `eslint.config.js`: acrescente, depois do bloco que já existe, um bloco Node:
```js
  {
    files: ['api/**/*.ts', 'server/**/*.ts', 'scripts/**/*.ts', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
```
8. `package.json`, só em `scripts` (nomes do plano; corpo proposto pela Pauta):
```json
"dev:api": "tsx watch server/dev.ts",
"test:api": "vitest run --config vitest.server.config.ts",
"db:migrate": "tsx server/db/migrate.ts up",
"db:migrate:vercel": "tsx server/db/migrate.ts vercel-build"
```
9. `vite.config.ts` (mantenha os comentários e a linha de TZ):
```ts
// API local (npm run dev:api). O proxy mantém o Host do navegador; a API confere a origem com ele.
const API_LOCAL = 'http://127.0.0.1:3001';

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': API_LOCAL } },
  preview: { proxy: { '/api': API_LOCAL } },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    // (comentário e linha de TZ como estão hoje)
    env: { TZ: 'America/Sao_Paulo' },
    // (comentário e linha de css como estão hoje)
    css: { include: [/HomePage\.css/] },
  },
});
```
   Não use `changeOrigin`: ele troca o `Host` e a conferência de origem passa a recusar o próprio site.

### Etapa 1. Configuração e pool (D5, D6)
1. `server/config.ts`, função `resolveDatabaseConnection(env)`. Devolve `{ ok: true, conexao }` ou `{ ok: false, problemas }`, onde `problemas` é uma lista de NOMES de variáveis, nunca valores. Regras, nesta ordem:
   1. Variável com texto vazio conta como ausente (a confirmar).
   2. `VERCEL_ENV=preview`: ignore `DATABASE_URL` e `TIDB_*` e use só `PREVIEW_DATABASE_URL` (leitura da Pauta de "só usa banco se existir `PREVIEW_DATABASE_URL`"). Sem ela: problema `PREVIEW_DATABASE_URL` e nenhum pool (a API responde 503).
   3. Fora de preview, com `DATABASE_URL`: leia com `new URL`. Protocolo `mysql:`; host não vazio; `pathname` com um nome de banco só (`/glam`); porta da URL ou 3306 quando ausente (a confirmar); usuário e senha com `decodeURIComponent`; parâmetros da URL ignorados (`?sslaccept=strict`, `?ssl=false` e qualquer outro não mudam nada). Inválida: problema `DATABASE_URL`, sem cair para `TIDB_*` (a confirmar).
   4. Sem `DATABASE_URL` e com alguma `TIDB_*`: as cinco são obrigatórias (`TIDB_HOST`, `TIDB_PORT`, `TIDB_USER`, `TIDB_PASSWORD`, `TIDB_DATABASE`). Cada ausente vira um problema com o próprio nome. `TIDB_PORT` precisa ser inteiro de 1 a 65535.
   5. Nada configurado: problema `DATABASE_URL` (a confirmar).
   6. Host com colchetes (`[::1]`) perde os colchetes. Loopback = `127.0.0.1`, `localhost` ou `::1`. Qualquer outro host recebe `ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true }`, mais `ca` com `DATABASE_CA_CERT` quando existir. Loopback não usa TLS.
2. `loadConfig(env)` usa a função acima e valida com zod: `APP_SECRET` obrigatória com pelo menos 32 caracteres (senão problema `APP_SECRET`), `DATABASE_CA_CERT` opcional, `VERCEL` (`'1'` liga o modo Vercel), `VERCEL_ENV` e `NODE_ENV` opcionais. Devolve `{ ok: true, config }` ou `{ ok: false, problemas }`.
3. `server/db/pool.ts`, `createDatabasePool(conexao)`: `mysql2/promise` com `connectionLimit: 5`, `maxIdle: 5`, `idleTimeout: 5000`, `enableKeepAlive: true`, `connectTimeout: 10000`, `dateStrings: true`, `decimalNumbers: true`, `timezone: 'Z'`, sem `multipleStatements`. Em toda conexão nova, `SET time_zone = '+00:00'` (use o evento `connection` do pool; confira na biblioteca se ele entrega conexão de promessa ou de callback). O `attachDatabasePool(pool.pool)` fica na Etapa 8.
4. Testes unitários em `server/config.test.ts` (sem banco), um por item:
   - `DATABASE_URL=mysql://u%40x:s%40nha%3A1@db.exemplo.com:4000/glam?sslaccept=strict`: usuário `u@x`, senha `s@nha:1`, host `db.exemplo.com`, porta 4000, banco `glam`, TLS `TLSv1.2` com `rejectUnauthorized: true`.
   - `?ssl=false` num host remoto não desliga o TLS.
   - `127.0.0.1`, `localhost` e `[::1]` ficam sem TLS; `[::1]` vira `::1`.
   - `DATABASE_CA_CERT` vai para `ssl.ca`.
   - Sem `DATABASE_URL`, com as cinco `TIDB_*`: conexão montada delas, com TLS.
   - `TIDB_*` incompletas (sem `TIDB_PASSWORD`): problema `['TIDB_PASSWORD']`; o resultado em JSON não contém nenhum valor das outras variáveis.
   - `DATABASE_URL` inválida (`http://...`, sem banco, texto qualquer) com `TIDB_*` completas: problema `DATABASE_URL`, sem conexão.
   - `DATABASE_URL` e `TIDB_*` juntas: vale `DATABASE_URL`.
   - `VERCEL_ENV=preview` com `DATABASE_URL` e `TIDB_*` mas sem `PREVIEW_DATABASE_URL`: problema `PREVIEW_DATABASE_URL`, sem conexão.
   - `VERCEL_ENV=preview` com `PREVIEW_DATABASE_URL`: conexão dela, nunca de `DATABASE_URL`.
   - `APP_SECRET` ausente ou com 31 caracteres: problema `APP_SECRET`; com 32, ok.
   - Nada configurado: problemas `DATABASE_URL` e `APP_SECRET`.
   - Variável vazia conta como ausente.
   - Use valores sentinela (por exemplo `VALOR-SENTINELA-123`) e confira que nenhum aparece em `problemas` nem no log.

### Etapa 2. Migrador e 0002 (D3, D4)
1. `scripts/generate-catalog-sql.ts`:
   - Exporte `buildCatalogSql(categories, professionals): string` (nome a confirmar). A parte que grava o arquivo só roda quando o script é executado direto (`npx tsx scripts/generate-catalog-sql.ts`), nunca ao ser importado.
   - Grava `db/migrations/0002_demo_catalog.sql` (nome a confirmar), em UTF-8, fim de linha LF, com quebra de linha no final, sempre igual para os mesmos dados.
   - Cabeçalho: `-- Gerado por scripts/generate-catalog-sql.ts a partir de src/data. Não edite à mão.` e `-- Depois de aplicada em produção esta migração nunca muda: mudança de catálogo vira migração nova.`
   - `categorias`: `id`, `nome` = `label` (a confirmar), `ordem` de 1 a 4 na ordem de `CATEGORIES` (a confirmar).
   - `profissionais`: `id`, `categoria_id`, `nome`, `avaliacao`, `preco_medio`, `endereco` (ou `NULL`), `bio`, `foto`, `ordem` de 1 a 40 na ordem de `PROFESSIONALS` (a relevância). `ficticio` e `ativo` ficam no padrão `TRUE`.
   - `profissional_locais`: um registro por local.
   - `profissional_servicos`: `id` = nome do serviço sem acento, em minúsculas, com cada sequência de caractere fora de `[a-z0-9]` trocada por `-` e sem `-` nas pontas (ex.: `Corte feminino` vira `corte-feminino`; regra a confirmar); `ordem` a partir de 1 na ordem do array. Falhe se o id ficar vazio, passar de 64 caracteres ou repetir dentro do mesmo profissional (hoje não acontece).
   - `profissional_fotos`: uma linha por item de `portfolio`, `ordem` a partir de 1.
   - Textos entre aspas simples, com `'` virando `''` e `\` virando `\\`. Antes de gravar, confira tamanhos contra as colunas de 0001 e `avaliacao` entre 0 e 5; fora disso, lance erro.
   - Rode uma vez e confira o arquivo gerado (sem alteração manual).
2. `server/db/migrate.ts`:
   - Exporte `runMigrations({ conexao, pasta, esperaTravaSegundos, log })` (nomes a confirmar) e o CLI com os comandos `status`, `up` e `vercel-build`.
   - Carrega `.env` com `process.loadEnvFile('.env')` quando o arquivo existir (ignore só o `ENOENT`).
   - Conexão: `DATABASE_ADMIN_URL` quando existir (mesmas regras de URL de `DATABASE_URL`), senão a de `resolveDatabaseConnection`. O migrador não precisa de `APP_SECRET` (a confirmar). Só o migrador usa `multipleStatements: true`. Faz `SET time_zone = '+00:00'`.
   - Cria `migracoes` (`versao` VARCHAR(100) PK, `checksum` CHAR(64), `aplicada_em` DATETIME(3)) se não existir.
   - Trava `SELECT GET_LOCK('glam_migracoes', 30)` (o 30 vem de `esperaTravaSegundos`, padrão 30; os testes usam 1). Resultado diferente de 1: erro, nada aplicado. `RELEASE_LOCK` num `finally`.
   - Arquivos: só nomes `^\d{4}_[a-z0-9_]+\.sql$`, em ordem. `versao` = nome do arquivo sem `.sql` (a confirmar). `checksum` = SHA-256 hexadecimal dos bytes do arquivo.
   - Antes de aplicar qualquer coisa: toda migração já aplicada precisa existir na pasta e ter o mesmo checksum. Diferença ou ausência: erro com a versão em questão, nada aplicado.
   - Aplica as pendentes em ordem; depois de cada uma, grava a linha em `migracoes`.
   - `status`: lista aplicadas e pendentes, sem aplicar nada.
   - `up` fora da Vercel (`VERCEL` diferente de `1`) contra host que não seja loopback: exige `--confirmar-remoto` e recusa ANTES de abrir conexão.
   - `vercel-build`: com `VERCEL_ENV` diferente de `production`, registra que pulou e sai com 0 sem abrir conexão. Com `VERCEL_ENV=production`: sem conexão configurada, sai com código diferente de 0 citando só os nomes das variáveis; com conexão, roda o `up`. Se `VERCEL` não for `1` e o host não for loopback, aplica a mesma trava do `--confirmar-remoto` (a confirmar).
   - Nunca imprima URL, usuário, senha, host remoto nem mensagem crua do MySQL. Erro: nome e código do erro, e a versão da migração.
3. Rode `npm run db:migrate` no banco `glam` local duas vezes. A primeira aplica 0001 e 0002; a segunda não aplica nada.

### Etapa 3. Infraestrutura de teste (D20)
1. `vitest.server.config.ts`: `environment: 'node'`, `include: ['server/**/*.test.ts']`, `globals: false` (importe `describe`, `it` e `expect` de `vitest`), `globalSetup: ['./server/test/global-setup.ts']`, `setupFiles: ['./server/test/setup.ts']`, `fileParallelism: false`, `env: { TZ: 'Pacific/Kiritimati' }`, `testTimeout: 30000`, `hookTimeout: 120000` (os números de tempo são proposta da Pauta).
2. `server/test/global-setup.ts`:
   - Carrega `.env` se existir. Lê `TEST_DATABASE_URL`.
   - Recusa e encerra a suíte com mensagem clara se faltar a variável, se o host não for loopback ou se o nome do banco não terminar em `_teste`.
   - Tenta conectar por até 60 s (o TiDB demora a subir e não tem healthcheck).
   - `DROP DATABASE IF EXISTS`, `CREATE DATABASE ... CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci` e `runMigrations` com a pasta `db/migrations`.
3. `server/test/setup.ts`: antes de cada teste, `DELETE` em `agendamentos`, `sessoes`, `usuarios` e `limites_tentativas` (o catálogo fica). Teste que mexer no catálogo (ex.: desativar um profissional) desfaz a mudança num `finally`.
4. `server/test/helpers.ts`: pool de teste (um por arquivo, fechado no `afterAll`); `createApp` com config de teste (`APP_SECRET` fixo, só nos testes, com a palavra "teste" no valor); `now`, `clientIp` e `log` injetáveis; ajudante de requisição com `app.request(...)` que põe `Origin: http://localhost` nos métodos POST, PUT, PATCH e DELETE (a URL do `app.request` é `http://localhost/...`); leitura de `Set-Cookie`; captura do log; `criarConta(...)`; datas sempre de `addDays(businessNow(now).date, n)`, nunca do relógio da máquina.
5. Não use `vi.useFakeTimers()` com o `mysql2` (trava os temporizadores da biblioteca). Para tempo, injete `now` ou altere linhas no banco direto (ex.: `expira_em` no passado).

### Etapa 4. Camada HTTP de segurança (D9, D13, D14)
`createApp({ config, pool, now, clientIp, log })` com `basePath('/api')`. Ordem dos middlewares (proposta):
1. Id da requisição: `crypto.randomUUID()` sempre, ignorando o `X-Request-Id` recebido; marca o início para a duração.
2. Cabeçalhos de D14 em TODA resposta (sucesso, erro, 404, 413, 429, 500, 503): `Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, `X-Frame-Options: DENY`, mais `X-Request-Id`. Só nas respostas 200 de `GET /api/profissionais` e `GET /api/profissionais/:id`: `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=600`. Nunca `Access-Control-Allow-*`, nem em `OPTIONS` (que cai no 404).
3. Log D13 ao fim de cada requisição: uma linha JSON (proposta: `{"tipo":"requisicao","metodo","rota","status","duracaoMs","id"}`, com `rota` = caminho sem query string). Erro inesperado: mais uma linha (proposta: `{"tipo":"erro","nome","codigo","id"}`). Proibido no log: senha, hash, token, cookie, CPF, e-mail, IP, corpo, query string e mensagem do MySQL.
4. Configuração inválida (`loadConfig` com problemas): 503 `servico_indisponivel` em toda rota; log só com os nomes, uma vez na subida.
5. Origem (D9) em POST, PUT, PATCH e DELETE: `Origin` precisa existir e ser igual a `new URL(c.req.url).origin`; `Sec-Fetch-Site`, quando vier, precisa ser `same-origin`. Falhou (inclusive `Origin: null`): 403 `origem_invalida`.
6. Corpo (D9): quando a requisição tiver corpo (`Content-Length` maior que 0 ou `Transfer-Encoding`), o `Content-Type` precisa ser `application/json` (aceite parâmetros como `; charset=utf-8`); senão 415 `tipo_nao_suportado`. Até 16 KiB (16384 bytes) contando também corpo sem `Content-Length`; acima, 413 `corpo_grande` (`bodyLimit` do Hono serve). JSON malformado, corpo vazio em rota que pede corpo, ou estrutura errada (tipo errado, campo a mais, `__proto__`): 400 `dados_invalidos` sem `campos` (a confirmar). Erro de conteúdo de campo: 400 com `campos`.
7. Rotas.
8. Rota inexistente: 404 `nao_encontrado` "Rota não encontrada.".
9. `onError`: erro de conexão do banco (ex.: `ECONNREFUSED`, `PROTOCOL_CONNECTION_LOST`, `ETIMEDOUT`, `ER_ACCESS_DENIED_ERROR`) vira 503 `servico_indisponivel` (a confirmar); qualquer outro vira 500 `erro_interno`. O corpo nunca tem stack, SQL nem mensagem do banco.

Corpo de erro sempre `{ "erro": { "codigo", "mensagem", "campos"? } }` (`ApiErrorBody` de `src/types.ts`), com as mensagens exatas da tabela "Mensagens" do plano. Tabela das mensagens de campo que o servidor usa (as do front; as marcadas não estão no plano):

| Campo | Mensagens |
|---|---|
| `nome`, `sobrenome` | `textProblem(valor, MAX_LENGTH.x, 'Informe o nome.' / 'Informe o sobrenome.')` |
| `email` | `emailProblem` ("Informe um e-mail válido.") |
| `celular` | "Informe um celular válido com DDD." (`isValidCellphone`) |
| `cpf` | "CPF inválido." (`isValidCPF`) |
| `nascimento` | `birthDateProblem(valor, businessNow(now).date)` |
| `senha` (cadastro) | `passwordProblem`, depois `COMMON_PASSWORD_MESSAGE` quando `isCommonPassword` |
| `senha` (login e excluir conta, vazia) | "Informe a senha." (a confirmar) |
| `cep`, `logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `uf` | `addressProblems` |
| `endereco` (domicílio sem endereço) | "Informe o endereço do atendimento." (texto do serviço atual do front; a confirmar) |
| `servico` | "Escolha um serviço deste profissional." |
| `local` | "Este profissional não atende nesse local." |
| `data` | "Escolha o dia." para data ausente ou inválida (a confirmar), "Escolha um dia que ainda não passou.", "Escolha um dia nos próximos 180 dias." |
| `horario` | "Escolha um horário da lista.", "Esse horário já passou. Escolha outro." |
| `paraQuem` | `textProblem(valor, MAX_LENGTH.paraQuem, 'Informe o nome de quem vai receber o atendimento.')` |

Testes desta etapa em `server/http/security.test.ts` (lista na seção "Testes de integração esperados").

### Etapa 5. Domínio (D7, D8, D10, D11, D12)
1. `server/domain/passwords.ts`: `hash` com `{ memoryCost: 19456, timeCost: 2, parallelism: 1 }` (Argon2id é o padrão; não use `Algorithm`); `verify`; hash fictício calculado uma vez (preguiçoso) e verificado quando o e-mail não existe. Teste: o hash começa com `$argon2id$v=19$m=19456,t=2,p=1$`; senha certa verifica, errada não.
2. `server/domain/session-token.ts`: token = 32 bytes aleatórios em base64url (43 caracteres); id no banco = SHA-256 hexadecimal do token; aceite só token com `^[A-Za-z0-9_-]{43}$`. Teste: tamanho, formato, hash de 64 caracteres hexadecimais.
3. `server/domain/rate-limit.ts`: chave = HMAC-SHA256(`APP_SECRET`, `acao|sujeito|janela`) em hexadecimal; janela = `floor(epoch_segundos / duracao)`; `expira_em` = fim da janela; `Retry-After` = segundos inteiros até o fim da janela (pelo menos 1). Limites de D10:

| Ação | Sujeito | Máximo | Janela | Como conta |
|---|---|---|---|---|
| login | IP | 30 | 15 min (900 s) | toda tentativa, antes de ler o corpo |
| login falho | e-mail normalizado + IP | 5 | 15 min | lê antes de verificar (bloqueia com 5); soma 1 a cada falha |
| login falho | e-mail normalizado | 50 | 1 h (3600 s) | igual à linha acima |
| cadastro | IP | 10 | 1 h | toda tentativa, antes do corpo (a confirmar) |
| excluir conta | usuário | 5 | 15 min | toda tentativa (a confirmar) |
| criar agendamento | usuário | 30 | 1 h | toda tentativa (a confirmar) |
| cancelar agendamento | usuário | 60 | 1 h | toda tentativa (a confirmar) |

   "Toda tentativa": `INSERT ... ON DUPLICATE KEY UPDATE contagem = contagem + 1` e depois a leitura; estourou quando a contagem passa do máximo. "Login falho" (atualizado no fechamento, depois da auditoria): antes do Argon2 o pedido reserva uma tentativa nos dois limites, somando e lendo; estourou, 429. O login certo devolve só as reservas do próprio pedido. Assim a 6ª tentativa errada do mesmo e-mail e IP recebe 429 (A9). Estourou: 429 `muitas_tentativas` com `Retry-After`, e nada mais roda (nem Argon2). O plano não manda zerar contadores depois de um login certo: não zere (a confirmar). IP: com `VERCEL=1`, só `x-real-ip` (sem ele, `desconhecido`); fora da Vercel, o texto fixo `local`; nos testes, `clientIp` injetado. E-mail e IP só entram no HMAC, nunca no banco nem no log.
4. `server/domain/schemas.ts`: `z.strictObject` para cada corpo (`SignUpInput`, `SignInInput`, `DeleteAccountInput`, `NewBookingInput`, `Address`); depois, as funções de `src/lib/validation.ts` e `src/lib/calendar.ts` com as mensagens da tabela da Etapa 4. `trim` nos textos; e-mail com `normalizeEmail`; celular e CEP gravados só com dígitos (`onlyDigits`); UF em maiúsculas; CPF conferido com `isValidCPF` e descartado (nunca gravado, nunca logado). Junte todos os erros de campo numa resposta 400 só.
5. `server/domain/booking-rules.ts` (funções puras, D12): serviço ativo do profissional por nome exato; local entre os do profissional; domicílio exige endereço válido e estabelecimento não aceita endereço (400 sem `campos`, a confirmar); data válida, horário da grade (`isValidTimeSlot`), ainda no futuro em São Paulo (`isUpcoming`) e dentro de 180 dias (`isWithinBookingWindow`). Testes com `now` fixo: dia 180 aceito e dia 181 recusado; hoje com horário que já passou recusado; `09:30` recusado; data `2026-02-30` recusada.

### Etapa 6. Repositórios (D5, D12, D19)
1. Regras gerais: SQL sempre parametrizado; `LIMIT` só com inteiro já validado escrito no texto; `ORDER BY` só de uma lista fechada no código; nada de texto do usuário concatenado. Leitura de `DATETIME` vira ISO UTC (`'2026-12-18 13:00:00.000'` vira `'2026-12-18T13:00:00.000Z'`); `TIME` vira `HH:MM`; `DATE` fica `AAAA-MM-DD`.
2. `catalog`: uma consulta em `profissionais` (só `ativo = TRUE`) com filtros, busca, ordem e limite; depois uma consulta para `profissional_locais`, uma para `profissional_servicos` (só `ativo = TRUE`, por `ordem`) e uma para `profissional_fotos` (por `ordem`), com `WHERE profissional_id IN (?, ?, ...)`; sem profissional, não rode as outras. Nada de consulta por profissional (sem N+1).
   - Ordem: `relevancia` = `ordem`; `avaliacao` = `avaliacao DESC, ordem`; `menor-preco` = `preco_medio ASC, ordem`; `maior-preco` = `preco_medio DESC, ordem`.
   - Busca (nome ou serviço ativo, sem diferenciar acento nem maiúscula pela colação `utf8mb4_0900_ai_ci`): `LIKE` com o termo entre `%`, escapando `%`, `_` e o caractere de escape (proposta: `ESCAPE '!'`, com `!` virando `!!`, `%` virando `!%` e `_` virando `!_`). Busca vazia depois do `trim` = sem filtro.
   - `locais` na resposta: domicílio antes de estabelecimento (ordem do ENUM).
3. `users`: criar (id `crypto.randomUUID()`, datas do `now`), buscar por e-mail normalizado, `ultimo_login_em`, excluir (a cascata apaga sessões e agendamentos).
4. `sessions`: criar (id = SHA-256 do token; `criado_em` = `renovado_em` = agora; `expira_em` = agora + 7 dias; `expira_absoluta_em` = agora + 30 dias); buscar válida (`expira_em` e `expira_absoluta_em` maiores que agora); renovar (se `renovado_em` tem 24 h ou mais: `renovado_em` = agora, `expira_em` = o menor entre agora + 7 dias e `expira_absoluta_em`); apagar; limpeza `DELETE FROM sessoes WHERE expira_em < ? LIMIT 100` (o mesmo para `limites_tentativas`).
5. `bookings`: criar numa transação: `SELECT ... FOR UPDATE` na linha do usuário; conta os confirmados futuros em São Paulo (`data` maior que hoje, ou igual a hoje com `horario` maior que agora, pelo `businessNow(now)`); 20 ou mais: 409 `limite_agendamentos`; insere com `servico_id` e `servico_nome` do serviço encontrado; erro 1062 vira 409 `horario_ocupado`. Se no teste concorrente aparecer outro código de erro (deadlock 1213, ou conflito de escrita do TiDB), relate o código ao Orquestrador antes de mapear (a confirmar). Listar: `JOIN profissionais` para `professionalNome`, `ORDER BY data, horario, criado_em, id LIMIT 500`. Ler um: `WHERE id = ? AND usuario_id = ?`. Cancelar numa transação: `SELECT ... FOR UPDATE WHERE id = ? AND usuario_id = ?`; não achou: 404; já cancelado: 409 `ja_cancelado`; já passou em São Paulo: 409 `agendamento_passado`; grava `status = 'cancelado'` e `cancelado_em`. Horários ocupados: confirmados do profissional na data, ordenados.
6. `rate-limits`: contar (`INSERT ... ON DUPLICATE KEY UPDATE contagem = contagem + 1` e leitura) e só ler.

### Etapa 7. Rotas (contrato da API do plano)
Cada rota segue a tabela "Contrato da API" do plano e os tipos de `src/types.ts`. Detalhes que o plano deixa implícitos:
1. `GET /saude`: faz `SELECT 1` (a confirmar); 200 `{ "status": "ok" }`; banco fora ou config inválida: 503.
2. `GET /profissionais`: `categoria` em `CategoryId`, `local` em `ServiceLocation`, `busca` até 60 caracteres (`textProblem` sem obrigatório; vazia = sem filtro), `ordenar` em `SortOption` (padrão `relevancia`), `limite` inteiro de 1 a 40 (sem `limite`, todos). Valor inválido: 400 `dados_invalidos` sem `campos` (a confirmar). Parâmetro desconhecido: ignorado.
3. `GET /profissionais/:id`: `:id` fora de `^[a-z0-9-]{1,64}$`, inexistente ou inativo: 404 "Profissional não encontrado.".
4. `GET /profissionais/:id/horarios-ocupados?data=`: exige sessão (401 antes de tudo); data inválida: 400 com `campos.data` "Escolha o dia." (a confirmar); profissional inexistente: 404; 200 com `horarios` em ordem.
5. `POST /contas`: limite de cadastro por IP, corpo, validação (400), e-mail já usado (409 `email_em_uso`, comparação com o e-mail normalizado), hash, grava, cria sessão, apaga a sessão do cookie recebido (se houver), limpeza aos poucos, 201 `UserResponse` com cookie.
6. `DELETE /contas/eu`: sessão (401), limite, corpo (400), senha errada: 403 `senha_incorreta` sem apagar nada; certa: apaga o usuário (cascata), 204 e cookie apagado.
7. `GET /sessao`: sem cookie: 200 `{ "usuario": null }`; cookie com formato inválido, sessão inexistente ou vencida: 200 `{ "usuario": null }` e cookie apagado; válida: renova quando for o caso (reenviando o cookie) e devolve o usuário.
8. `POST /sessao`: limite por IP, corpo (400), limites de falha, Argon2 (real ou fictício), falha: 401 `credenciais_invalidas` (mesma resposta para e-mail inexistente e senha errada) e soma nos contadores de falha; certo: sessão nova, apaga a do cookie recebido, limpeza, `ultimo_login_em`, 200 com cookie.
9. `DELETE /sessao`: apaga a sessão do cookie no banco (se houver) e o cookie; 204 sempre (idempotente).
10. Rotas com sessão obrigatória e sessão ausente, inválida ou vencida: 401 `nao_autenticado` (apague o cookie inválido).
11. `GET /agendamentos`, `POST /agendamentos`, `GET /agendamentos/:id`, `POST /agendamentos/:id/cancelamento`: como no contrato. `:id` fora de UUID: 404 "Agendamento não encontrado." sem ir ao banco. Agendamento de outra pessoa: 404 igual ao inexistente. Ordem no `POST /agendamentos`: sessão, limite, corpo, profissional (404), regras de campo (400), transação (409).
12. Cookie (D8): fora da Vercel `glam_sessao`; com `VERCEL=1`, `__Host-glam_sessao` com `Secure`. Sempre `HttpOnly`, `SameSite=Strict`, `Path=/`, `Max-Age=604800`, sem `Domain`. Apagar = mesmo nome e atributos com `Max-Age=0`.

### Etapa 8. Entrada da Vercel e ambiente local (D1, D4, D15, D23)
1. `api/index.ts`: `loadConfig(process.env)`; com config válida, `createDatabasePool` e, com `VERCEL=1`, `attachDatabasePool(pool.pool)`; `createApp(...)`; `export default app`. Com config inválida, a app responde 503 em tudo e o log cita só os nomes.
2. `server/dev.ts`: carrega `.env` se existir; sobe com `serve` do `@hono/node-server` em `127.0.0.1`, porta `API_PORT` ou 3001 (a variável `API_PORT` é proposta da Pauta, para a Lupa segurança subir uma segunda API na 3002: a confirmar); imprime só o endereço local.
3. `vercel.json` (D1, D4, D15), conteúdo completo:
```json
{
  "buildCommand": "npm run build && npm run db:migrate:vercel",
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api" },
    { "source": "/((?!api/).*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/((?!api/).*)",
      "headers": [
        { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://viacep.com.br; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests" },
        { "key": "Strict-Transport-Security", "value": "max-age=63072000; includeSubDomains" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        { "key": "Cross-Origin-Opener-Policy", "value": "same-origin" }
      ]
    },
    {
      "source": "/assets/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }]
    }
  ]
}
```
   O padrão `/((?!api/).*)` evita que a CSP do site e o fallback do SPA peguem `/api/`. Isso só se confirma num deploy de preview (depois da autorização do dono): relate como ponto a conferir, junto com `c.req.url` em `https://` na Vercel (a conferência de origem depende disso), o `@node-rs/argon2` nativo e os imports `.js` de `src/lib`.
4. `README.md` (o arquivo é em inglês; mantenha em inglês, a confirmar):
   - Troque o parágrafo da linha 15 ("There is no backend yet...") por um que diga a verdade de agora: API em `/api` (Hono na Vercel), MySQL (TiDB Cloud em produção), senha com Argon2id, CPF só conferido e nunca guardado, profissionais, notas e preços fictícios.
   - Nova seção "Backend and database": requisitos (Node 22, Docker), `cp .env.example .env` e como gerar `APP_SECRET`, `docker compose up -d` (e `--profile tidb`), `npm run db:migrate`, `npm run dev:api`, `npm run dev`, `npm run test:api` com `TEST_DATABASE_URL`, migrações em `db/migrations` e o `vercel-build`.
   - Atualize "Stack" e a tabela de estrutura do projeto com `api/`, `server/`, `db/` e `scripts/` (fora da "seção" pedida pelo plano: a confirmar).
   - Sem travessão, sem segredo, sem nome de ferramenta de IA.

### Etapa 9. CI (D21)
1. `.github/workflows/quality.yml`, conteúdo completo:
```yaml
name: quality

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm audit --omit=dev --audit-level=high
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build

  api:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        include:
          - banco: mysql
            imagem: mysql:8.4
            url: mysql://root@127.0.0.1:3306/glam_teste
          - banco: tidb
            imagem: pingcap/tidb:v8.5.6
            url: mysql://root@127.0.0.1:4000/glam_teste
    services:
      banco:
        image: ${{ matrix.imagem }}
        env:
          MYSQL_ALLOW_EMPTY_PASSWORD: "yes"
        ports:
          - 3306:3306
          - 4000:4000
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run test:api
        env:
          TEST_DATABASE_URL: ${{ matrix.url }}
```
   Sem healthcheck no contêiner de serviço: a espera de até 60 s do `global-setup.ts` cobre a subida (a confirmar).
2. `.github/workflows/codeql.yml`:
```yaml
name: codeql

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  analyze:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      security-events: write
      actions: read
    steps:
      - uses: actions/checkout@v4
      - uses: github/codeql-action/init@v4
        with:
          languages: javascript-typescript
      - uses: github/codeql-action/analyze@v4
```
3. `.github/dependabot.yml`:
```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```
4. Você não consegue rodar a CI aqui: relate como "não executado" e rode localmente os mesmos comandos.

## Testes de integração esperados (ligados aos critérios)
Todos em `server/**`, rodando com `npm run test:api` contra MySQL e contra TiDB. Nenhum `it.skip`, nenhum mock do código que está sendo testado (mock só de relógio, IP e log, por injeção).

| Arquivo | Teste | Critério |
|---|---|---|
| todos | a suíte inteira passa nos dois bancos | A2 |
| `server/db/migrate.test.ts` | banco vazio (crie e apague um segundo banco: nome do banco de teste sem `_teste` mais `_migracao_teste`, ex.: `glam_migracao_teste`): `up` aplica 0001 e 0002 e grava 2 linhas com checksum de 64 caracteres | A3 |
| `server/db/migrate.test.ts` | `up` de novo não aplica nada | A3 |
| `server/db/migrate.test.ts` | cópia das migrações numa pasta temporária; aplicar; mudar um byte da 0001 e pôr uma 0003 nova: erro e a 0003 não é aplicada | A3 |
| `server/db/migrate.test.ts` | migração aplicada que sumiu da pasta: erro | A3 |
| `server/db/migrate.test.ts` | trava ocupada por outra conexão: erro em cerca de 1 s (`esperaTravaSegundos: 1`) | A3 |
| `server/db/migrate.test.ts` | `status` lista aplicadas e pendentes; `vercel-build` sem `VERCEL_ENV=production` pula com 0; em produção sem conexão sai com erro e só nomes; `up` com host remoto sem `--confirmar-remoto` recusa antes de conectar | D4 |
| `server/db/catalog-sql.test.ts` | `buildCatalogSql(CATEGORIES, PROFESSIONALS)` é igual ao `0002_demo_catalog.sql` do repositório e não muda entre duas chamadas | D3 |
| `server/routes/professionals.test.ts` | `GET /api/profissionais` sem filtro é igual a `PROFESSIONALS`, campo a campo e na mesma ordem | A4 |
| `server/routes/professionals.test.ts` | `GET /api/profissionais/:id` de cada um dos 40 é igual ao arquivo | A4 |
| `server/routes/professionals.test.ts` | filtros por categoria e local; busca sem acento e sem maiúscula (nome e serviço); busca com `%`, `_` e `!` não vira curinga; cada ordenação com empate pela ordem; `limite`; destaques das 4 categorias iguais ao cálculo a partir de `PROFESSIONALS` | D19 |
| `server/routes/professionals.test.ts` | parâmetro inválido: 400; desconhecido: ignorado; `:id` fora do padrão ou inexistente: 404; profissional inativo some da lista e dá 404; serviço inativo não aparece | D19 |
| `server/routes/bookings.test.ts` | dois usuários pedem o mesmo profissional, dia e horário com `Promise.all`: um 201 e um 409 `horario_ocupado` | A5 |
| `server/routes/bookings.test.ts` | depois de cancelar, o mesmo horário pode ser reservado de novo | A6 |
| `server/routes/bookings.test.ts` | usuário B recebe 404 ao ler e ao cancelar o agendamento de A; o de A não muda | A7 |
| `server/routes/bookings.test.ts` | cada regra de D12 (serviço de outro profissional, local não atendido, domicílio sem endereço, estabelecimento com endereço, dia passado, horário passado hoje, dia 181, `09:30`); 21º confirmado futuro: 409 `limite_agendamentos`; lista em ordem; horários ocupados ordenados; `ja_cancelado`; `agendamento_passado` (data mudada no banco para ontem) | D12 |
| `server/routes/accounts.test.ts` | depois do cadastro, login e agendamento, nenhuma linha de nenhuma tabela contém a senha, o CPF (com e sem máscara) nem o token do cookie; `senha_hash` começa com `$argon2id$v=19$m=19456,t=2,p=1$`; `sessoes.id` = SHA-256 do token | A8 |
| `server/routes/accounts.test.ts` | o log capturado nesses fluxos (e num erro 500 provocado) não contém senha, CPF, e-mail, token, cookie, IP nem query string | A8 |
| `server/routes/accounts.test.ts` | validação de cada campo do cadastro com a mensagem certa; senha comum: `campos.senha` = `COMMON_PASSWORD_MESSAGE`; e-mail repetido com outra caixa: 409 | D7, D11 |
| `server/routes/session.test.ts` | 5 logins errados do mesmo e-mail e IP: 401; o 6º: 429 com `Retry-After` entre 1 e 900 (com `now` injetado fixo, para a janela não virar no meio) | A9 |
| `server/routes/session.test.ts` | 31ª tentativa de login do mesmo IP: 429; 11º cadastro do mesmo IP: 429; 6ª exclusão de conta: 429; 31º pedido de agendamento: 429; 61º cancelamento: 429 | D10 |
| `server/http/security.test.ts` | POST sem `Origin`, com `Origin` de outro site, com `Origin: null`, com `Sec-Fetch-Site: cross-site` e com `same-site`: 403 `origem_invalida`; `DELETE /api/sessao` sem `Origin`: 403; GET sem `Origin`: normal | A10 |
| `server/http/security.test.ts` | `text/plain` e `application/x-www-form-urlencoded`: 415; corpo de 16384 bytes válido passa, 16385 bytes: 413 (com `Content-Length` e sem ele); JSON malformado: 400; campo desconhecido: 400; `__proto__`: 400 | A10 |
| `server/http/security.test.ts` | respostas 200, 201, 204, 400, 401, 403, 404, 409, 413, 415, 429, 500 e 503 têm os seis cabeçalhos de D14 e `X-Request-Id` UUID; nenhuma tem `Access-Control-Allow-*`; `OPTIONS` não tem CORS; `X-Request-Id` do cliente é ignorado; catálogo 200 com cache público e 404 com `no-store` | A11 |
| `server/http/security.test.ts` | pool falso que lança erro genérico: 500 `erro_interno` sem stack nem SQL; erro de conexão: 503 | D13 |
| `server/routes/session.test.ts` | cookie fora da Vercel: `glam_sessao`, `HttpOnly`, `SameSite=Strict`, `Path=/`, `Max-Age=604800`, sem `Secure`; com config `VERCEL=1`: `__Host-glam_sessao` com `Secure`; token de 43 caracteres | A12 |
| `server/routes/session.test.ts` | `expira_em` no passado e, em outro teste, `expira_absoluta_em` no passado: `GET /api/sessao` dá `usuario: null` e apaga o cookie; rota com sessão obrigatória dá 401; renovação depois de 24 h reenvia o cookie e nunca passa de `expira_absoluta_em`; cookie com formato inválido: `usuario: null` e cookie apagado | A13 |
| `server/routes/accounts.test.ts` | excluir com a senha certa: 204, cookie apagado, usuário, sessões e agendamentos apagados; senha errada: 403 e nada apagado; sem sessão: 401 | A14 |
| `server/config.test.ts` | lista da Etapa 1 | D5, D6 |
| `server/http/security.test.ts` | app com config inválida: `GET /api/saude` 503 `servico_indisponivel` com os cabeçalhos de D14; log só com nomes | D6 |
| `server/domain/*.test.ts` | unitários da Etapa 5 | D7, D8, D10, D12 |

## Critérios de aceite (observáveis)
- [ ] `npx tsc -p tsconfig.server.json` sai com 0.
- [ ] `npx eslint --no-error-on-unmatched-pattern api server scripts db *.config.ts` sai com 0, sem erro.
- [ ] `npm run test:api` passa com `TEST_DATABASE_URL=mysql://root@127.0.0.1:3307/glam_teste` e com `TEST_DATABASE_URL=mysql://root@127.0.0.1:4000/glam_teste`, sem teste pulado (A2), cobrindo a tabela acima (A3 a A14).
- [ ] `npm run test:api` com `TEST_DATABASE_URL` apontando para um nome sem `_teste` recusa e sai com erro antes de mexer em banco.
- [ ] `npm run db:migrate` num banco vazio aplica 0001 e 0002; rodar de novo não faz nada (A3).
- [ ] `VERCEL_ENV=preview npm run db:migrate:vercel` sai com 0 e diz que pulou.
- [ ] `npm run dev:api` sobe em `127.0.0.1:3001` e `curl -s -i http://127.0.0.1:3001/api/saude` dá 200 com os cabeçalhos de D14.
- [ ] `vercel.json`, `quality.yml`, `codeql.yml`, `dependabot.yml`, `docker-compose.yml`, `.env.example` e `README.md` como nas Etapas 0, 8 e 9; nenhum valor real em `.env.example`.
- [ ] Nenhum travessão, nenhum nome de ferramenta de IA, nenhum segredo nos arquivos que você criou ou mudou (A19).

## Comandos de validação
Na raiz `/home/user/Glam`. Só a sua parte (o front do Pincel pode estar quebrado enquanto ele trabalha):
```
npx tsc -p tsconfig.server.json; echo "tsc-server exit=$?"
npx eslint --no-error-on-unmatched-pattern api server scripts db *.config.ts; echo "eslint exit=$?"
TEST_DATABASE_URL=mysql://root@127.0.0.1:3307/glam_teste npm run test:api; echo "mysql exit=$?"
TEST_DATABASE_URL=mysql://root@127.0.0.1:4000/glam_teste npm run test:api; echo "tidb exit=$?"
npm run db:migrate; npm run db:migrate; echo "migrate exit=$?"
VERCEL_ENV=preview npm run db:migrate:vercel; echo "vercel-build preview exit=$?"
```
Para conferir que o `npm test` do front não pega os testes do servidor: `npx vitest run --config vite.config.ts --reporter=dot server` deve dizer que não achou arquivo de teste. Os comandos do projeto inteiro (`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`) o Orquestrador roda depois que você e o Pincel entregarem.

Buscas finais nos arquivos seus:
```
LC_ALL=C.UTF-8 grep -rnP "[\x{2013}\x{2014}]" api server scripts/generate-catalog-sql.ts db docker-compose.yml .env.example vercel.json README.md .github vitest.server.config.ts tsconfig.server.json
LC_ALL=C.UTF-8 grep -rniE "cla[u]de|anthrop[i]c|chat[g]pt|open[a]i|gemin[i]|copilo[t]|co-authored|generated wit[h]|\bopu[s]\b|\bsonne[t]\b|\bhaik[u]\b" api server scripts db docker-compose.yml .env.example vercel.json README.md .github
grep -rn "console\.log" api server | grep -v "\.test\.ts:"
```
Os dois primeiros precisam sair vazios. No terceiro, todo `console.log` precisa ser o log JSON de D13 ou a linha de endereço do `server/dev.ts`.

## Regras de segurança
- Valem `docs/harness/REGRAS.md` inteiro (principalmente 3, 4, 5, 6 e 7) e `docs/harness/FLUXO.md`.
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção.
- Não fazer commit, push nem deploy.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- Banco só local e descartável: MySQL em `127.0.0.1:3307` e TiDB em `127.0.0.1:4000`. Nunca um host remoto, nunca o TiDB Cloud, nunca a Vercel.
- Senha só como hash Argon2id; CPF nunca gravado nem logado; IP e e-mail dos limites só dentro do HMAC.
- Não instale dependência. Não mexa em contêiner que não seja `glam-mysql`, `glam-tidb` ou os do seu compose.

## Formato do relato de volta
Em português:
1. Arquivos criados e alterados (caminho exato) e a estrutura final de `server/`, com os nomes das funções exportadas que Lupa, Lupa segurança e Vigia vão usar.
2. Cada ponto "(a confirmar)" deste brief: o que você seguiu.
3. Comandos rodados e resultados: código de saída e contagens ("Test Files N passed", "Tests N passed", pulados e falhos), separados por MySQL e TiDB.
4. Tabela critério (A2 a A14, D4 a D6) para nome do teste.
5. Passou, falhou e não executado (com o motivo; a CI do GitHub entra como não executada).
6. Riscos para o preview da Vercel e limites.
7. Próximo passo sugerido.
