# Brief: revisão de código da missão backend e banco MySQL
Para: Code review (Lupa). Este papel roda em Opus, esforço máximo (pedido do dono).
Objetivo: ler o diff inteiro da branch `backend-mysql` (contrato F1, servidor e banco do Tijolo, front do Pincel), apontar achados com arquivo, linha e severidade pelas prioridades do papel, e conferir o código contra o contrato da API e as decisões D1 a D23 do plano.
Por quê: é a maior mudança do projeto até aqui (dados saem do navegador e vão para um servidor com banco). Relato de executor não é prova: alguém precisa ler tudo antes de o Orquestrador perguntar ao dono "pode publicar?".

**Quando rodar:** na fase F4, depois que Tijolo e Pincel entregarem e o Orquestrador rodar a validação completa. Roda em paralelo com a Lupa segurança (`brief-seguranca.md`) e o Vigia (`brief-qa.md`). A auditoria de segurança a fundo é da Lupa segurança; aqui a segurança entra como prioridade 2 do papel, na leitura.

**Pasta de apoio (variável).** `RASCUNHO` (pasta de rascunho fora do repositório) é informada pelo Orquestrador na mensagem que delega este brief, junto com os relatos do Tijolo e do Pincel. O caminho real não é escrito aqui de propósito. Rode `export RASCUNHO=<valor informado>` e confira com `ls "$RASCUNHO"`. Sem o valor, pare e peça ao Orquestrador.

## Leitura obrigatória (antes de qualquer conferência)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção), `docs/harness/FLUXO.md` e `docs/harness/papeis/code-review.md`.
2. O plano `docs/harness/briefs/backend-mysql-2026-12-18/plano-orquestrador.md` inteiro (D4, D5 e D6 foram revistas em 18/12/2026: variáveis `TIDB_*` e `PREVIEW_DATABASE_URL`).
3. `docs/harness/briefs/backend-mysql-2026-12-18/brief-backend.md` e `brief-frontend.md`: dizem o que cada executor devia fazer e quais pontos eram "(a confirmar)".
4. Os relatos do Tijolo e do Pincel.
5. Este brief, até o fim.

Se algo aqui estiver ambíguo, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

**Conflito conhecido com `REGRAS.md`.** A regra geral 2 (filtro, ordenação e conflito de horário em `src/services/*`) e a regra "dados só no navegador" ficaram desatualizadas por D12, D19 e D22 do plano. O Orquestrador atualiza `REGRAS.md` no fechamento. Não aponte como achado o que segue o plano; aponte o que contraria o plano.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 4, 5, 6 e 9. Plano: decisões D1 a D23, contrato da API, tabela de mensagens, seção "Banco", critérios A1 a A19 e "Dono de cada arquivo".

Recursos divididos na F4 (para ninguém atrapalhar ninguém):
- Vigia usa as portas 3001 e 4173, a pasta `dist/` e os bancos `glam_qa_teste`, `glam_qa_migracao_teste`, `glam_qa_cli_teste` e `glam_e2e_teste`.
- Lupa segurança usa as portas 3002, 3003 e 3004, o banco `glam_seguranca_teste` e um build em `$RASCUNHO`.
- Você não sobe servidor, não roda `npm run build` e não mexe em contêiner. Se precisar rodar a suíte de integração para provar um achado, use só o banco `glam_revisao_teste` (a suíte também cria e apaga `glam_revisao_migracao_teste`).

## Pode tocar (caminhos exatos)
- Nenhum arquivo do repositório. Só anotações e logs seus em `$RASCUNHO/`.

## Não tocar
- Todo o repositório (`src/`, `server/`, `api/`, `db/`, `scripts/`, `docs/`, configurações). Você não corrige: aponta.
- Contêineres Docker (nada de `docker compose down`, `docker rm`, `docker stop`), portas dos outros papéis, `dist/`.
- Produção, Vercel, TiDB Cloud. Nada de commit nem push.

## Passos

### 1. Inventário do diff
Na raiz `/home/user/Glam`:
```
git status --short -uall
git diff --stat
git diff
git ls-files --others --exclude-standard
```
Tudo está sem commit desde `d1dd4de` (o F1 também), então `git diff` mais os arquivos novos cobrem a missão inteira. Leia cada arquivo novo inteiro. Guarde a lista em `$RASCUNHO/revisao-arquivos.txt` e marque o que não conseguiu revisar (vai no fechamento).

### 2. Contrato F1 intacto
Hashes calculados pela Pauta em 18/12/2026, depois do F1 e antes dos executores:
```
cat > "$RASCUNHO/f1.sha256" <<'EOF'
2c599297add8eb3b6ae343c7f5023bcd33a0c7252c1314134fe45ef66e59c475  src/types.ts
1593ae8a0e66b4458c570c3ef8443784e4c83c33e833aaee96703de3dbbc9f64  src/lib/validation.ts
21c36e5788e1dc2e98c6c237bd37a95796a321bd26ba776d5a217a8fe8f947d9  src/lib/validation.test.ts
fd299ff43eeb5384f847374f5584bfa00ee8650f26c65951073f2a3877a7a3e2  src/lib/calendar.ts
d82293f21bd1c4aec2d1c53a0498f18fcf719694c18abdee4aa79688f9898591  src/lib/calendar.test.ts
e034967932031fcab7a7f1066797a0459a2f1703153e258399893c3bf58c8380  src/data/categories.ts
192f3b561d80379f346df6b595ed388dc8c119a787f78d1139d11c55a339fbe3  src/data/professionals.ts
8748eb44683f85804d75a5affc15a989056febc1b7c6b1ec7d2e0efdb3dcf71a  server/domain/common-passwords.ts
9e7b3ea89a11fc574ff53986b23e5cd2372405bbca982a296d27a6f80b9283de  scripts/generate-common-passwords.ts
b2bdebb6f27cc708ceb4dd2a09fc671498d5aa66c52d50d0dba1ab03fed955c2  db/migrations/0001_schema.sql
534c170f200208ec3b070cab56e7702635e19e68886183aaefe192b22943973b  package-lock.json
EOF
sha256sum -c "$RASCUNHO/f1.sha256"
grep -c "env: { TZ: 'America/Sao_Paulo' }" vite.config.ts
git diff --quiet -- .gitignore src/lib/format.ts src/lib/masks.ts src/data/media.ts public; echo "intocados exit=$?"
```
Esperado: todas as linhas `OK`, o `grep -c` dá 1 e `intocados exit=0`. Arquivo com `FAILED` é achado de severidade alta, a menos que o Orquestrador confirme que ele mesmo mudou (pergunte).

### 3. Dono de cada arquivo
Compare a lista do Passo 1 com a seção "Dono de cada arquivo" do plano. Arquivo mudado por quem não é dono, ou fora de toda lista, é achado. Confira também:
- `git diff package.json`: além do que o F1 já tinha posto, só a seção `scripts` mudou (`dev:api`, `test:api`, `db:migrate`, `db:migrate:vercel`); nenhuma dependência nova.
- `tsconfig.json` só ganhou a referência de `tsconfig.server.json`; `tsconfig.node.json` só incluiu `vitest.server.config.ts`; `vite.config.ts` só ganhou proxy de `/api` em `server` e `preview` e `test.include` com `src/**`.

### 4. Leitura pelas prioridades do papel
1. **Honestidade dos dados.** Os 7 avisos novos batem palavra por palavra com a tabela do Passo 8 do `brief-frontend.md`; nenhum texto, comentário ou README diz que os dados ficam só no navegador; os profissionais continuam marcados como fictícios (avisos e coluna `ficticio`); o catálogo do banco vem de `src/data/professionals.ts` sem dado inventado (A4); o README descreve o que existe de verdade.
2. **Segurança (leitura).** Nenhum segredo em código, teste ou `.env.example`; senha só como Argon2id; CPF nunca gravado nem logado; toda entrada passa por zod estrito e pelas funções de `src/lib/validation.ts`; SQL sempre parametrizado; nada de `dangerouslySetInnerHTML`; cookie e origem como D8 e D9. Achado de segurança que você vir entra aqui mesmo que a Lupa segurança também aponte.
3. **Regressão e bugs.** Fluxos de hoje (cadastro, login, sair, reservar, confirmação, minha conta, cancelar) seguem iguais para quem usa; `AuthContext` assíncrono sem piscar tela nem laço de redirecionamento; sessão expirada leva a `/entrar` com o aviso; telas com a API fora do ar (A16); fuso de São Paulo no servidor (`businessNow`, nunca o relógio da máquina); conversão de `DATETIME` para ISO UTC; `TIME` para `HH:MM`; `professionalNome`; CEP com máscara na confirmação; ordem de `locais`; `complemento` vazio gravado como `''`; transação com `SELECT ... FOR UPDATE` e erro 1062; renovação de sessão que não passa do limite absoluto; limpeza com `LIMIT 100`; acessibilidade da seção "Excluir conta" (rótulo, `role="alert"`, foco); nada de largura fixa que quebre 320 px.
4. **Textos proibidos.** Rode as buscas do Passo 8.
5. **Qualidade.** Regra duplicada fora do dono (o servidor e as páginas usam `src/lib/validation.ts` e `src/lib/calendar.ts`, sem reescrever a regra); tipos frouxos (`any`, `as unknown as`); código morto (`filterProfessionals`, `AuthError`, `BookingError`, restos de `localStorage`); cor fora de `tokens.css`; testes que fazem mock do próprio código testado; `eslint-disable` sem motivo escrito.

### 5. Conferência do contrato da API
Monte em `$RASCUNHO/contrato.md` uma tabela com uma linha por rota do contrato (13 rotas): método e rota, sessão, tipo do corpo, status e tipo de sucesso, erros previstos, arquivo e linha no servidor, arquivo e linha no serviço do front, arquivo e linha na API falsa (`src/test/fakeApi.ts`), e "conforme" ou "não conforme". Confira:
1. Cada rota existe com o método, o caminho e os status do plano.
2. Parâmetros do catálogo (`categoria`, `local`, `busca` até 60, `ordenar`, `limite` de 1 a 40; inválido = 400; desconhecido ignorado); `:id` de profissional só `^[a-z0-9-]{1,64}$` e de agendamento só UUID (fora disso, 404); datas `AAAA-MM-DD`, horários `HH:MM`, instantes ISO UTC.
3. Cada uma das 16 mensagens da tabela "Mensagens" aparece exatamente igual no servidor. Para cada mensagem: `grep -rnF "<mensagem>" server` (ex.: `grep -rnF "Esse horário acabou de ser reservado. Escolha outro." server`).
4. O cliente do front (`src/lib/api.ts` e `src/services/*.ts`) usa os mesmos métodos e caminhos, `credentials: 'same-origin'`, tempo de 15 s e a mensagem de erro de rede do plano.
5. A API falsa responde com os mesmos códigos, status, mensagens e nomes de campo do servidor. Diferença entre a falsa e a real é achado (os testes do front passariam contra um servidor que não existe).
6. Cabeçalho de cache público só nas respostas 200 de `GET /api/profissionais` e `GET /api/profissionais/:id`.

### 6. Decisões D1 a D23
Preencha a coluna "Resultado" com conforme, não conforme (com arquivo e linha) ou não verificável (com o motivo).

| Decisão | O que conferir | Onde olhar |
|---|---|---|
| D1 | Uma função `api/index.ts` com `export default app`; Hono com `basePath('/api')`; imports relativos do servidor com `.js`; `vercel.json` reescreve `/api/(.*)` antes do fallback e o fallback não pega `/api/` | `api/index.ts`, `server/app.ts`, `vercel.json` |
| D2 | Nada de procedure, trigger, event, fulltext ou spatial; a correção não depende de CHECK | `db/migrations/*`, `server/**` |
| D3 | Migrador com `status`, `up` e `vercel-build`; tabela `migracoes`; `GET_LOCK('glam_migracoes', 30)`; checksum SHA-256; migração aplicada alterada ou ausente = erro sem aplicar nada; 0002 gerada por `scripts/generate-catalog-sql.ts`; teste que compara o catálogo do banco com o arquivo | `server/db/migrate.ts`, `scripts/generate-catalog-sql.ts`, `db/migrations/0002_*.sql` |
| D4 | `buildCommand` exato; `vercel-build` só migra com `VERCEL_ENV=production`; produção sem conexão falha; `--confirmar-remoto` fora da Vercel para host não loopback; `DATABASE_ADMIN_URL` antes de `DATABASE_URL` | `vercel.json`, `server/db/migrate.ts` |
| D5 | `DATABASE_URL` com `new URL`, `decodeURIComponent` e parâmetros ignorados; sem ela, as cinco `TIDB_*` obrigatórias; em preview só `PREVIEW_DATABASE_URL` (senão 503); TLS 1.2 com `rejectUnauthorized: true` fora de loopback; `DATABASE_CA_CERT`; opções exatas do pool; `SET time_zone = '+00:00'`; `attachDatabasePool(pool.pool)` na Vercel; `multipleStatements` só no migrador; `LIMIT` com inteiro validado | `server/config.ts`, `server/db/pool.ts`, `api/index.ts`, repositórios |
| D6 | `server/config.ts` com zod; `APP_SECRET` com 32 ou mais; config inválida dá 503 e log só com nomes; `process.loadEnvFile` só em `server/dev.ts`, migrador, scripts e testes (nunca em `api/index.ts`); `.env.example` sem valor real | `server/config.ts`, `api/index.ts`, `.env.example` |
| D7 | Argon2id 19456 KiB, 2 iterações, paralelismo 1; hash fictício para e-mail inexistente; `passwordProblem` e `isCommonPassword` com `COMMON_PASSWORD_MESSAGE` em `campos.senha` | `server/domain/passwords.ts`, rota de cadastro e login |
| D8 | Token de 32 bytes base64url; banco só com SHA-256; nome e atributos do cookie dentro e fora da Vercel; 7 dias sem uso, renovação no máximo diária, limite de 30 dias; sessão nova no cadastro e no login, apagando a anterior; sair apaga no banco; limpeza aos poucos | `server/domain/session-token.ts`, repositório e rotas de sessão |
| D9 | `Origin` igual a `new URL(c.req.url).origin` em POST, PUT, PATCH e DELETE; `Sec-Fetch-Site` só `same-origin`; 415, 413 (16 KiB) e 400; nenhum `Access-Control-Allow-*` | `server/app.ts`, `server/http/*` |
| D10 | Tabela `limites_tentativas`, chave HMAC com `APP_SECRET`, janela fixa, os 7 limites com os números do plano, 429 com `Retry-After` antes de qualquer outra coisa (nem Argon2); IP por `x-real-ip` na Vercel e `local` fora | `server/domain/rate-limit.ts`, repositório, rotas |
| D11 | zod estrito; mesmas funções e mensagens do front; erros em `campos` com nomes simples de endereço; `trim`; `normalizeEmail`; celular e CEP só dígitos; UF maiúscula; CPF conferido e descartado | `server/domain/schemas.ts`, rotas |
| D12 | As 7 regras na ordem, com os códigos e mensagens do plano; cancelar só do dono, `ja_cancelado`, `agendamento_passado` | `server/domain/booking-rules.ts`, repositório de agendamentos |
| D13 | Corpo de erro `ApiErrorBody` sem stack, SQL nem mensagem do banco; `X-Request-Id` UUID gerado pelo servidor; log JSON por requisição e por erro, sem nenhum dado proibido | `server/http/*`, `server/app.ts` |
| D14 | Os seis cabeçalhos em toda resposta; cache público só nos dois GET do catálogo com 200 | `server/http/*` |
| D15 | Os sete cabeçalhos do site com os valores exatos em `vercel.json`, fora de `/api`; cache longo em `/assets/(.*)` | `vercel.json` |
| D16 | `@fontsource-variable/inter` importada; nada de Google Fonts | `src/main.tsx`, `index.html`, `src/styles/tokens.css` |
| D17 | `DELETE /api/contas/eu` com senha apaga usuário, sessões e agendamentos; seção "Excluir conta"; limpeza de `glam:users`, `glam:session` e `glam:bookings` ao abrir o site | rotas de conta, `src/pages/AccountPage.tsx`, `src/main.tsx`, `src/lib/storage.ts` |
| D18 | `src/lib/api.ts` com `credentials: 'same-origin'`, JSON, 15 s, `ApiError` (status, código, mensagem, campos, `retryAfter`), mensagem de rede, `setApiTransport`; serviços sem `userId`; `AuthContext` com `carregando`; 401 `nao_autenticado` derruba o usuário e leva a `/entrar` com o aviso; testes com `src/test/fakeApi.ts` | `src/lib/api.ts`, `src/services/*`, `src/context/AuthContext.tsx`, `src/components/RequireAuth.tsx`, `src/test/*` |
| D19 | O bundle não importa `src/data/professionals.ts`; filtro, busca com escape de `%`, `_` e do caractere de escape, ordenação com empate pela ordem e limite no SQL; uma consulta por tabela, sem N+1 | `src/services/catalog.ts`, repositório do catálogo |
| D20 | `npm test` sem banco nem rede; `npm run test:api` recusa banco fora de loopback ou sem `_teste`; banco recriado e migrado no início; tabelas de dados limpas entre testes; `TZ=Pacific/Kiritimati`; roda em MySQL e TiDB | `vitest.server.config.ts`, `server/test/*`, `vite.config.ts` |
| D21 | `quality.yml` com `permissions: contents: read`, `npm audit --omit=dev --audit-level=high` e job `api` em matriz MySQL 8.4 e TiDB v8.5.6; `codeql.yml` com `github/codeql-action@v4`; `dependabot.yml` semanal para npm e github-actions | `.github/**` |
| D22 | Avisos verdadeiros, sem "salvo só neste navegador"; sem travessão | `src/components/*`, `src/pages/*`, `README.md` |
| D23 | `docker compose up -d` (MySQL em 127.0.0.1:3307; perfil `tidb` em 127.0.0.1:4000); `npm run db:migrate`; `npm run dev:api` em 127.0.0.1:3001; proxy de `/api` no `dev` e no `preview` | `docker-compose.yml`, `package.json`, `server/dev.ts`, `vite.config.ts`, `README.md` |

### 7. Testes
1. Monte a tabela critério para teste (A2 a A14) a partir do relato do Tijolo e confira, lendo, que cada teste existe e prova o que diz.
2. `grep -rnE "\.(skip|only|todo)\(" server src` não deve achar nada.
3. Os testes do servidor não fazem mock do código que testam (mock só de relógio, IP e log, por injeção).
4. Os testes do front não usam rede: `grep -rn "fetch" src --include=*.test.ts --include=*.test.tsx` só pode mostrar a simulação da ViaCEP.
5. Os 4 testes que conferiam os avisos antigos e as conferências de `localStorage` listadas no Passo 11 do `brief-frontend.md` foram trocados; os testes novos de lá existem.

### 8. Comandos e buscas
Na raiz, um por vez, com a saída em `$RASCUNHO/`:
```
npm run lint      > "$RASCUNHO/revisao-lint.log" 2>&1;      echo "lint exit=$?"
npm run typecheck > "$RASCUNHO/revisao-typecheck.log" 2>&1; echo "typecheck exit=$?"
npm test          > "$RASCUNHO/revisao-test.log" 2>&1;      echo "test exit=$?"
```
Opcional, só para provar um achado: `TEST_DATABASE_URL=mysql://root@127.0.0.1:3307/glam_revisao_teste npm run test:api`.

Buscas (zero linhas = passou; `LC_ALL=C.UTF-8` por causa dos acentos; o `.env` local nunca entra nas buscas):
```
LC_ALL=C.UTF-8 grep -rnP "[\x{2013}\x{2014}]" src server api scripts db index.html README.md vercel.json docker-compose.yml .env.example .github
LC_ALL=C.UTF-8 grep -rniE "cla[u]de|anthrop[i]c|chat[g]pt|open[a]i|gemin[i]|copilo[t]|co-authored|generated wit[h]|\bopu[s]\b|\bsonne[t]\b|\bhaik[u]\b" src server api scripts db index.html README.md package.json vercel.json docker-compose.yml .env.example .github
grep -rn "dangerouslySetInnerHTML\|innerHTML\|eval(" src
grep -rn "console\.log" src server api | grep -v "\.test\.tsx\?:"
grep -rnE "mysql://[^@[:space:]\"']+:[^@[:space:]\"']+@" --exclude-dir=node_modules --exclude-dir=dist --exclude=.env . | grep -v "u%40x:s%40nha\|u:p@db.exemplo.invalid"
LC_ALL=C.UTF-8 grep -rn "neste navegador\|ainda não há servidor\|não existe servidor\|sem servidor" src README.md | grep -v "\.test\.tsx\?:"
```
No `console.log`, só pode sobrar o log JSON de D13 e a linha de endereço do `server/dev.ts`. Na busca de `mysql://` com senha, só podem sobrar URLs fictícias de teste (as duas excluídas acima são as do `brief-backend.md`); qualquer outra é achado.

## Critérios de aceite (observáveis)
- [ ] Todos os arquivos do diff lidos, ou listados como não revisados.
- [ ] Passo 2 com todos `OK` ou achado aberto para cada `FAILED`.
- [ ] Tabela do contrato (13 rotas) e tabela D1 a D23 preenchidas, com arquivo e linha.
- [ ] Achados no formato do papel, do mais grave ao menos grave, e uma linha por prioridade sem achado.
- [ ] Comandos do Passo 8 com código de saída e contagens.

## Comandos de validação
Os do Passo 8, na raiz `/home/user/Glam`. Você não roda `npm run build` nem servidor.

## Regras de segurança
- Valem `docs/harness/REGRAS.md` inteiro e `docs/harness/FLUXO.md`.
- Nada de segredo, token, `.env` ou credencial em código, log ou relato. Nunca abra nem cite o conteúdo do `.env` local.
- Testes nunca usam o site de produção.
- Não fazer commit, push nem deploy.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- Você não edita código: aponta o achado e a correção sugerida.

## Formato do relato de volta
Em português, no formato do papel:
1. Achados, do mais grave ao menos grave:
```
[Severidade: alta | média | baixa] <arquivo>:<linha>
Problema / Como reproduzir ou ver / Correção sugerida
```
2. Para cada uma das 5 prioridades sem achado, diga isso.
3. Tabela do contrato e tabela D1 a D23.
4. Resultado do Passo 2 (hashes) e do Passo 3 (dono de cada arquivo).
5. Comandos rodados com código de saída e contagens (passou, falhou, não executado com motivo).
6. Arquivos que não conseguiu revisar.
7. Fechamento: aprovado, aprovado com ressalvas ou bloqueado, com a lista do que bloqueia.
