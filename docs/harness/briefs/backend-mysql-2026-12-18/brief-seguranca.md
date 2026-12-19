# Brief: auditoria de segurança da missão backend e banco MySQL
Para: Code review (Lupa segurança). Este papel roda em Opus, esforço máximo (pedido do dono).
Objetivo: auditar com olhar de atacante o servidor, o banco, a configuração e o front da branch `backend-mysql`, lendo o código e atacando de verdade a API local (curl e scripts fora de `src/`), e entregar achados com severidade, prova e correção sugerida.
Por quê: contas, senhas (em hash), sessões e agendamentos passam a morar num servidor público. O dono pediu segurança cibernética reforçada (pedido de 18/12/2026); daqui em diante um erro expõe dados de pessoas de verdade.

**Quando rodar:** na fase F4, depois que Tijolo e Pincel entregarem e o Orquestrador rodar a validação completa. Roda em paralelo com a Lupa (`brief-code-review.md`) e o Vigia (`brief-qa.md`). Você é uma segunda Lupa, só de segurança: segue o papel `docs/harness/papeis/code-review.md` (aponta, não corrige) e, além de ler, ataca a API que você mesma sobe em loopback.

**Pasta de apoio (variável).** `RASCUNHO` (pasta de rascunho fora do repositório) é informada pelo Orquestrador na mensagem que delega este brief, junto com os relatos do Tijolo e do Pincel. O caminho real não é escrito aqui de propósito. Confira com `ls "$RASCUNHO"`. Sem o valor, pare e peça ao Orquestrador. Cada chamada de terminal começa sem variáveis nem funções: depois da Parte 2, passo T1, comece cada comando com `export RASCUNHO=<valor informado>; source "$RASCUNHO/seg-funcoes.sh"` (o arquivo também entra na raiz do repositório).

## Leitura obrigatória (antes de qualquer teste)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md` (seção 9 com atenção), `docs/harness/REGRAS.md` (inteiro, sem pular seção), `docs/harness/FLUXO.md` e `docs/harness/papeis/code-review.md`.
2. O plano `docs/harness/briefs/backend-mysql-2026-12-18/plano-orquestrador.md` inteiro. D4, D5 e D6 foram revistas em 18/12/2026 (variáveis `TIDB_*` da integração TiDB Cloud e `PREVIEW_DATABASE_URL` em preview): leia a versão atual.
3. `docs/harness/briefs/backend-mysql-2026-12-18/brief-backend.md` e `brief-frontend.md`: o que cada executor devia fazer e o que ficou "(a confirmar)".
4. Os relatos do Tijolo e do Pincel: estrutura final de `server/`, se `server/dev.ts` aceita `API_PORT`, e como o MySQL local aceita conexão.
5. Este brief, até o fim.

Se algo aqui estiver ambíguo, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

**Conflito conhecido com `REGRAS.md`.** A regra geral 2 (filtro, ordenação e conflito de horário em `src/services/*`) e a regra "dados só no navegador" ficaram desatualizadas por D12, D19 e D22 do plano. O Orquestrador atualiza `REGRAS.md` no fechamento. Aponte o que contraria o plano, não o que segue o plano.

**Riscos já aceitos no plano** (seção "Riscos e pontos abertos"): o 409 `email_em_uso` revela que o e-mail tem conta; o catálogo não tem limite por IP (fica em cache na borda da Vercel); previews sem banco mostram a API indisponível. Não são achados, a menos que a implementação os piore (por exemplo, outra rota que também revele e-mail). Cite na seção "Riscos" do relato.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 4, 5 e 9. Plano: D1, D4 a D17, D20 a D22, contrato da API, tabela de mensagens, seção "Banco" e critérios A7 a A14 e A17 a A19.

**Ambiente (conferido pela Pauta em 18/12/2026).**
- Node v22.23.5 e npm 10.9.9. Não instale nada. Nada de ferramenta de varredura automática (sqlmap, nikto, nmap e parecidas): os ataques são feitos à mão, com `curl` e `node`.
- Não há cliente `mysql` no host: use as funções de `seg-funcoes.sh` (Node com `mysql2` do próprio repositório).
- MySQL do `docker-compose.yml` em `127.0.0.1:3307`, usuário `root` sem senha (proposta da Etapa 0 do `brief-backend.md`, a confirmar no relato do Tijolo). Se o relato disser outra coisa, pare e pergunte ao Orquestrador como conectar. Nunca procure senha em arquivo nem em contêiner.
- `@hono/node-server` monta `c.req.url` com o cabeçalho `Host`. O `requestId` do Hono reaproveita o `X-Request-Id` do cliente; D13 pede um UUID gerado pelo servidor.
- `process.loadEnvFile` não sobrescreve variável que já existe, nem a vazia: variável passada vazia na linha de comando continua vazia, e o `.env` local não a preenche. Variável ausente pode vir do `.env`. Nunca abra, copie nem cite o `.env`.
- Rede: só registros de pacotes. Todo ataque vai para `127.0.0.1`. O domínio `db.exemplo.invalid` (o sufixo `.invalid` nunca resolve) é usado nos testes de host remoto; `atacante.example`, `198.51.100.7` e `203.0.113.9` são nomes e endereços de documentação, usados só como valor de cabeçalho.

**Recursos divididos na F4 (para ninguém atrapalhar ninguém).**
- Você: portas 3002, 3003 e 3004; banco `glam_seguranca_teste` no MySQL (3307); build do front em `$RASCUNHO/dist-seguranca`. O banco `glam_seguranca_sem_sufixo` nunca deve existir: se um teste o criar, é achado (e ele é apagado na limpeza).
- Vigia: portas 3001 e 4173, `dist/`, bancos `glam_qa_teste`, `glam_qa_migracao_teste`, `glam_qa_cli_teste` e `glam_e2e_teste`. Lupa: não sobe servidor; banco opcional `glam_revisao_teste`.
- Você não roda `npm run build` (escreve em `dist/`), não roda `npm run dev:api` (porta 3001) e não mexe em contêiner (nada de `docker compose down`, `stop` ou `rm`). O TiDB (4000) não é usado aqui.
- **`API_PORT`.** A Parte 2 depende de `server/dev.ts` aceitar a variável `API_PORT` (proposta da Pauta no `brief-backend.md`, a confirmar). Antes de subir qualquer coisa, confira com `grep -n "API_PORT" server/dev.ts` e no relato do Tijolo. Se não aceitar, não suba a API (ela pegaria a porta 3001 do Vigia): faça as Partes 1 e 3 e peça ao Orquestrador para rodar a Parte 2 depois do E2E do Vigia, na porta 3001.

## Pode tocar (caminhos exatos)
- Nenhum arquivo do repositório. Só scripts, logs e anotações em `$RASCUNHO/` (os dois arquivos de apoio estão no fim deste brief).
- O banco `glam_seguranca_teste` no MySQL local (3307).
- Os processos que você iniciar, pelos PIDs guardados em `$RASCUNHO/*.pid`.

## Não tocar
- Todo o repositório (`src/`, `server/`, `api/`, `db/`, `scripts/`, `docs/`, configurações) e `dist/`. Você não corrige: aponta.
- `.env` (nunca abra, copie, cite nem mostre).
- Contêineres Docker, portas e bancos dos outros papéis.
- Produção, Vercel, TiDB Cloud, ViaCEP e qualquer host que não seja `127.0.0.1`. Nada de commit nem push.

## Passos

### Parte 1. Leitura com olhar de atacante
Para cada item, anote: conforme, achado (arquivo e linha) ou não verificável (motivo). Os caminhos de `server/` abaixo são a estrutura proposta no `brief-backend.md` (a confirmar); use a estrutura final do relato do Tijolo.

**L1. Autenticação (D7).**
- Argon2id com `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1` (`server/domain/passwords.ts`); `senha_hash` no formato PHC.
- Login com e-mail inexistente verifica o hash fictício (mesmo trabalho); a resposta é a mesma do e-mail existente com senha errada (401 `credenciais_invalidas`, mesmo corpo, nenhum cabeçalho ou log diferente).
- Os limites de D10 rodam antes do Argon2.
- `isCommonPassword` só no cadastro, com `COMMON_PASSWORD_MESSAGE` ("Essa senha é muito comum. Escolha outra.") em `campos.senha`.
- Hash inválido no banco (o `verify` lança erro) vira 500 sem detalhe, sem derrubar o processo.
- Nenhuma outra rota revela se um e-mail tem conta (só o 409 do cadastro, risco aceito).

**L2. Sessão (D8).**
- Token de `crypto.randomBytes(32)` em base64url (43 caracteres); nunca `Math.random`, nunca UUID como token. Formato `^[A-Za-z0-9_-]{43}$` conferido antes de ir ao banco.
- No banco só o SHA-256 em hexadecimal; o token nunca aparece em log, URL ou corpo de resposta.
- Cookie: `glam_sessao` fora da Vercel; `__Host-glam_sessao` com `Secure` com `VERCEL=1`; sempre `HttpOnly`, `SameSite=Strict`, `Path=/`, `Max-Age=604800` e sem `Domain`. Apagar usa o mesmo nome e atributos com `Max-Age=0`.
- Fixação: cadastro e login criam sessão nova e apagam a sessão do cookie recebido. Sair apaga no banco, não só o cookie, e é idempotente.
- 7 dias sem uso, renovação no máximo uma vez por dia, limite absoluto de 30 dias que a renovação nunca ultrapassa; sessão vencida dá `usuario: null` e apaga o cookie; rota protegida dá 401.
- Excluir a conta apaga as sessões (cascata). Limpeza `DELETE ... WHERE expira_em < ? LIMIT 100` no login e no cadastro.

**L3. Autorização e IDOR (D12, A7).**
- Toda consulta de agendamento filtra por `usuario_id` vindo da sessão, nunca do corpo, da query ou do caminho.
- Agendamento de outra pessoa dá 404 igual ao inexistente (mesmo corpo).
- `horarios-ocupados` devolve só horários (nada de id, nome ou e-mail de quem reservou).
- Nenhuma rota lista usuários; `GET /sessao` devolve só o próprio usuário.
- Travessia de caminho no cliente: o front monta caminho da API com id vindo da URL (por exemplo `/agendamento/:bookingId` para `GET /api/agendamentos/<id>`)? Se sim, usa `encodeURIComponent`? Sem isso, um link como `/agendamento/..%2F..%2Fsessao` faz o navegador da vítima chamar outra rota da API com a origem certa. Leia `src/lib/api.ts` e `src/services/*.ts`.

**L4. Injeção de SQL (D5, D19).**
- SQL sempre com `?`. Rode `grep -rn "\${" server --include=*.ts | grep -v "\.test\.ts:"` e leia cada ocorrência dentro de SQL: só pode ser constante do código (`ORDER BY` de lista fechada, `LIMIT` com inteiro já validado, lista `?, ?, ?` gerada pela contagem).
- `LIKE` com escape de `%`, `_` e do caractere de escape (proposta `ESCAPE '!'`).
- `multipleStatements` só no migrador: `grep -rn "multipleStatements" server api`.
- Expansão de objeto do `mysql2` (`query('... SET ?', objeto)`) com objeto vindo da requisição permitiria gravar campo extra: confira que não existe.
- Migrador e suíte de testes: nome de banco interpolado em `DROP DATABASE` ou `CREATE DATABASE` só depois de validar loopback e `_teste`.

**L5. CSRF e origem (D9).**
- A conferência vale para POST, PUT, PATCH e DELETE em toda rota, inclusive variantes de caminho (barra no fim, barra dupla, maiúsculas). `Origin` ausente, diferente ou `null`: 403; `Sec-Fetch-Site` diferente de `same-origin`: 403.
- Comparação exata com `new URL(c.req.url).origin`, nunca `startsWith` ou `includes` (`http://127.0.0.1:3002.atacante.example` precisa falhar).
- `Host` e `Origin` forjados juntos passam por desenho (o navegador da vítima não deixa forjar `Host`): confira que nada mais confia no `Host` (montar link, cookie com `Domain`, redirecionamento).
- Só JSON; `SameSite=Strict`; nenhum `Access-Control-Allow-*`, nem em `OPTIONS`. `grep -rn "cors\|methodOverride\|method-override" server api` não acha nada.
- Rota GET não muda estado (fora renovar ou apagar o cookie da própria sessão).

**L6. Limites de tentativa (D10).**
- Os 7 limites com os números do plano; chave HMAC-SHA256 com `APP_SECRET`; janela fixa; `INSERT ... ON DUPLICATE KEY UPDATE`; 429 `muitas_tentativas` com `Retry-After` antes de qualquer outra coisa (nem Argon2).
- IP: com `VERCEL=1`, `x-real-ip`, senão o primeiro item de `x-forwarded-for`; fora da Vercel, o texto fixo `local` (cabeçalho forjado não muda nada). Com `VERCEL=1` e sem os dois cabeçalhos, nada de 500 (relate o que acontece).
- `limites_tentativas` guarda só o HMAC (sem e-mail, sem IP).
- Avalie e relate como risco para o Orquestrador decidir (não é desvio do plano): (a) o limite por e-mail (50 por hora) permite que alguém com muitos IPs bloqueie o login de outra pessoa por até 1 hora; (b) o teste local não prova que a borda da Vercel sobrescreve `x-real-ip` e `x-forwarded-for` mandados pelo cliente (conferir no deploy de preview autorizado).

**L7. Validação de entrada (D11).**
- `z.strictObject` em todo corpo (`SignUpInput`, `SignInInput`, `DeleteAccountInput`, `NewBookingInput`, `Address`): campo a mais, tipo errado, lista, objeto ou `null` no lugar de texto dão 400, nunca 500.
- Regras de `src/lib/validation.ts` e `src/lib/calendar.ts` com `trim`, `normalizeEmail`, `textProblem` (caractere de controle) e `MAX_LENGTH`.
- Atribuição em massa: nenhum campo como `id`, `usuarioId`, `status`, `criadoEm`, `professionalNome`, `senhaHash` ou `ficticio` é aceito.
- Parâmetros do catálogo validados; `:id` com o padrão do contrato; parâmetro desconhecido ignorado sem efeito.
- Texto com HTML (`<img ...>`) é guardado como texto e volta em JSON com `Content-Type: application/json` e `nosniff`; o front mostra como texto.

**L8. Erros e logs (D13).**
- Corpo de erro sempre `ApiErrorBody` com as mensagens do plano; nunca stack, SQL, mensagem do MySQL, caminho de arquivo, nome ou versão de biblioteca.
- `X-Request-Id` gerado com `crypto.randomUUID()`; o do cliente é ignorado (evita injeção no log).
- Log em JSON: uma linha por requisição (método, rota sem query string, status, duração, id) e uma por erro inesperado (nome, código, id). Nunca: senha, hash, token, cookie, CPF, e-mail, IP, corpo, query string, mensagem do MySQL (a do erro 1062 traz os valores da vaga).
- Configuração inválida: log só com nomes de variáveis. `server/dev.ts` imprime só o endereço local.
- `grep -rn "console\." server api | grep -v "\.test\.ts:"`: leia cada linha.

**L9. Cabeçalhos e cache (D14, D15).**
- Os seis cabeçalhos de D14 em toda resposta, em todo status (inclusive 404 de rota inexistente, 413, 415, 429, 500 e 503) e método (`OPTIONS`, `HEAD`).
- Cache público só nas respostas 200 de `GET /api/profissionais` e `GET /api/profissionais/:id`. `GET /api/profissionais/:id/horarios-ocupados` exige sessão e precisa de `no-store`: um casamento por prefixo `/profissionais/*` poria cache público numa rota autenticada.
- Resposta com `Cache-Control: public` nunca traz `Set-Cookie` (se a renovação ou a limpeza do cookie roda em toda rota, a borda poderia guardar o cookie de uma pessoa e servir a outra).
- `vercel.json`: os sete cabeçalhos de D15 com os valores exatos, `source` `/((?!api/).*)`; CSP sem `'unsafe-inline'`, `'unsafe-eval'`, `*` ou `http:`; cache imutável só em `/assets/(.*)`; reescrita de `/api/(.*)` antes do fallback do SPA.

**L10. Front (D16, D17, D18, D22).**
- O token da sessão nunca fica ao alcance do JavaScript: nada de `localStorage` ou `sessionStorage` além da limpeza das chaves antigas (`glam:users`, `glam:session`, `glam:bookings`), nada de `document.cookie`.
- `src/lib/api.ts` só usa caminhos relativos `/api/...` com `credentials: 'same-origin'`; mensagens do servidor aparecem como texto.
- `destinoSeguro` (`src/pages/LoginPage.tsx:11`) continua barrando `//atacante.example`, `/\atacante.example`, `javascript:`, variantes codificadas e caracteres de controle (redirecionamento aberto depois do login).
- Nada de `dangerouslySetInnerHTML`, `innerHTML`, `insertAdjacentHTML`, `eval(` ou `new Function`; link com `target="_blank"` tem `rel="noopener noreferrer"`.
- `src/test/fakeApi.ts` e `setApiTransport` só alcançáveis pelos testes; nada exposto em `window`.
- Nenhum recurso externo: Google Fonts fora do `index.html`, fonte do `@fontsource-variable/inter`. A ViaCEP recebe só o CEP (comportamento que já existia e que o plano mantém); relate só se o front mandar mais do que isso.
- Nota, não achado de implementação: o aviso do cadastro diz que a senha é guardada "com criptografia" (texto de D22); o servidor guarda um hash Argon2id. Se achar que o texto pode enganar, relate como observação para o Orquestrador, sem propor texto novo.

**L11. Configuração e ambientes (D4, D5, D6).**
- Preview: com `VERCEL_ENV=preview` a API ignora `DATABASE_URL` e `TIDB_*` e usa só `PREVIEW_DATABASE_URL`; sem ela, 503 e nenhum pool criado (leia `api/index.ts` e `server/config.ts`; prova ao vivo no T11).
- `DATABASE_URL` lida com `new URL`; parâmetros ignorados (`?ssl=false` ou `?sslaccept=...` nunca desligam o TLS); usuário e senha com `decodeURIComponent`.
- TLS em todo host que não seja loopback: `minVersion: 'TLSv1.2'` e `rejectUnauthorized: true`. `grep -rn "rejectUnauthorized" server api` não pode mostrar `false`.
- Loopback é igualdade exata com `127.0.0.1`, `localhost` ou `::1` (depois de tirar os colchetes). `startsWith('127.')`, `includes('localhost')` ou expressão regular sem âncora deixariam `127.0.0.1.exemplo.invalid` ou `localhost.exemplo.invalid` pular o TLS, o `--confirmar-remoto` e a guarda da suíte de testes (que apaga o banco). Leia os três lugares: configuração, migrador e preparação global dos testes.
- `TIDB_*`: as cinco obrigatórias quando usadas; problemas citam só nomes; nenhum valor (sobretudo `TIDB_PASSWORD`) em log, erro ou resposta.
- `APP_SECRET` com 32 caracteres ou mais, nunca logado e sem valor padrão no código (`grep -rn "APP_SECRET" server api`: nada como `?? 'dev'`).
- `DATABASE_ADMIN_URL` só no migrador (`grep -rn "DATABASE_ADMIN_URL" server api scripts`).
- `process.loadEnvFile` só em `server/dev.ts`, migrador, scripts e testes; nunca em `api/index.ts` nem em código que ele importa (`grep -rn "loadEnvFile" api server scripts`).
- Migrador: `--confirmar-remoto` recusa antes de abrir conexão; `vercel-build` só migra com `VERCEL_ENV=production` e, fora disso, sai com 0 sem conectar; produção sem conexão falha citando só nomes; a saída nunca mostra URL, usuário, senha, host remoto nem mensagem crua do MySQL.
- `.env.example` sem valor real; `.env` ignorado pelo git.

**L12. LGPD.**
- O servidor grava só o que a estrutura 0001 (contrato) prevê; comente só se gravar mais do que isso.
- CPF nunca gravado nem logado; senha só como hash.
- Excluir conta apaga usuário, sessões e agendamentos, inclusive dados de terceiros do agendamento (`para_quem`, endereço).
- `limites_tentativas` e logs sem dado pessoal; sessões vencidas são apagadas aos poucos.

**L13. CI (D21).**
- `permissions: contents: read`; nada de `pull_request_target`; nenhum `secrets.`; nenhum `${{ github.event.* }}` dentro de `run:` (injeção de comando pelo título do PR ou pelo nome da branch): `grep -n "github.event\|pull_request_target\|secrets\." .github/workflows/*.yml`.
- Senha vazia de banco só nos contêineres de serviço da CI, descartáveis.
- Só ações oficiais (`actions/*`, `github/codeql-action`). Ação fixada por etiqueta de versão, e não por hash, é endurecimento de severidade baixa, não desvio do plano.

### Parte 2. Ataque à API local
Regras desta parte:
- Só `http://127.0.0.1:3002`, `3003` e `3004`. Nunca outro host.
- Nada de negação de serviço: laços curtos, só o que cada teste precisa (por exemplo, 6 logins para A9). Para começar um grupo sem contadores, use `zera_limites` em vez de insistir.
- Rode `zera_limites` no começo de cada grupo de T5 a T10.
- Cada teste: comando, esperado, obtido (status e o trecho que importa), passou ou falhou. Guarde as saídas em `$RASCUNHO/seg-t<n>-*.txt`.
- No relato, troque todo valor de token ou cookie por `<token>`. Nunca cole hash de senha nem linha do banco.

**T1. Preparação.**
1. Confirme `API_PORT` (ver "Recursos divididos").
2. Salve os dois arquivos do fim deste brief, sem mudar nada: `$RASCUNHO/seg-funcoes.sh` e `$RASCUNHO/seg-api.cjs`.
3. Portas livres:
```
for p in 3002 3003 3004; do curl -s -o /dev/null "http://127.0.0.1:$p/" && echo "$p OCUPADA" || echo "$p livre"; done
node -e "require('node:net').connect(3399, '127.0.0.1').on('connect', () => { console.log('3399 OCUPADA'); process.exit(1); }).on('error', () => console.log('3399 livre'))"
```
   A porta 3399 faz o papel de "banco fora do ar" e precisa estar sem nada. Porta ocupada por algo que você não iniciou: não derrube, avise o Orquestrador.
4. Banco e API principal:
```
export RASCUNHO=<valor informado>; source "$RASCUNHO/seg-funcoes.sh"
bancos recria
migra
env -u VERCEL -u VERCEL_ENV -u PREVIEW_DATABASE_URL DATABASE_URL="$BANCO_SEG" APP_SECRET="$(segredo)" node "$RASCUNHO/seg-api.cjs" sobe 3002 api-3002
```
   Esperado: `migracao exit=0` (o `seg-migracao.log` cita 0001 e 0002) e `api-3002: porta 3002, /api/saude respondeu 200`.

**T2. Cabeçalhos e CORS (A11, D14).**
```
curl -s -i "$API/api/saude" > "$RASCUNHO/seg-t2-saude.txt"
curl -s -i "$API/api/nao-existe" > "$RASCUNHO/seg-t2-404.txt"
curl -s -i -X OPTIONS "$API/api/contas" -H "Origin: https://atacante.example" -H "Access-Control-Request-Method: POST" > "$RASCUNHO/seg-t2-options.txt"
curl -s -I "$API/api/saude" > "$RASCUNHO/seg-t2-head.txt"
curl -s -i -H "X-Request-Id: injetado-123" "$API/api/saude" > "$RASCUNHO/seg-t2-request-id.txt"
grep -ic "access-control-" "$RASCUNHO"/seg-t2-*.txt
grep -i "^x-request-id" "$RASCUNHO/seg-t2-request-id.txt"
```
Esperado: em cada arquivo, os seis cabeçalhos de D14 com os valores exatos e `x-request-id` com UUID; contagem de `access-control-` 0 em todos; o `x-request-id` do último não é `injetado-123`.

**T3. Contas de teste, cookie e banco (A8, A12, D7, D8).**
```
envia POST /api/contas "$RASCUNHO/a.jar" '{"nome":"Ana","sobrenome":"Auditoria","email":"seg-a@exemplo.com","celular":"11912345678","cpf":"52998224725","nascimento":"1990-05-10","senha":"Vento7Mar2026","endereco":null}' > "$RASCUNHO/seg-t3-a.txt"
envia POST /api/contas "$RASCUNHO/b.jar" '{"nome":"Bruno","sobrenome":"Auditoria","email":"seg-b@exemplo.com","celular":"11987654321","cpf":"529.982.247-25","nascimento":"1988-11-02","senha":"Kx9-praia-sol","endereco":null}' > "$RASCUNHO/seg-t3-b.txt"
status < "$RASCUNHO/seg-t3-a.txt"; status < "$RASCUNHO/seg-t3-b.txt"
grep -i "^set-cookie" "$RASCUNHO/seg-t3-a.txt" | sed -E 's/=[A-Za-z0-9_-]{43}/=<token>/'
grep -ci "cpf\|senha\|hash" "$RASCUNHO/seg-t3-a.txt"
sql "SELECT * FROM usuarios" > "$RASCUNHO/seg-dump.txt"; sql "SELECT * FROM sessoes" >> "$RASCUNHO/seg-dump.txt"
grep -c "52998224725\|529\.982\.247-25" "$RASCUNHO/seg-dump.txt"
grep -c "Vento7Mar2026\|Kx9-praia-sol" "$RASCUNHO/seg-dump.txt"
grep -c "$(token "$RASCUNHO/a.jar")" "$RASCUNHO/seg-dump.txt"
sql "SELECT LEFT(senha_hash, 31) AS inicio FROM usuarios"
sql "SELECT COUNT(*) AS n FROM sessoes WHERE id = SHA2('$(token "$RASCUNHO/a.jar")', 256)"
```
Esperado: os dois cadastros com `201`; `set-cookie: glam_sessao=<token>` com `HttpOnly`, `SameSite=Strict`, `Path=/` e `Max-Age=604800`, sem `Secure` e sem `Domain`; token de 43 caracteres; o corpo não fala de CPF, senha nem hash (contagem 0); no banco, CPF 0, senha 0, token 0; `senha_hash` começa com `$argon2id$v=19$m=19456,t=2,p=1$`; a sessão de A está guardada pelo SHA-256 do token (`n` = 1).

**T4. Cache e cookie (D14, D8).**
```
curl -s -i "$API/api/profissionais?limite=1" -b "$RASCUNHO/a.jar" > "$RASCUNHO/seg-t4-catalogo-com-sessao.txt"
curl -s -i "$API/api/profissionais/cabeleireiro-ana-silva" -H "Cookie: glam_sessao=lixo" > "$RASCUNHO/seg-t4-perfil-cookie-ruim.txt"
curl -s -i "$API/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados?data=$(amanha)" -b "$RASCUNHO/a.jar" > "$RASCUNHO/seg-t4-ocupados.txt"
curl -s -i "$API/api/profissionais/nao-existe" > "$RASCUNHO/seg-t4-perfil-404.txt"
sql "UPDATE sessoes SET renovado_em = DATE_SUB(renovado_em, INTERVAL 2 DAY) WHERE id = SHA2('$(token "$RASCUNHO/a.jar")', 256)"
curl -s -i "$API/api/profissionais?limite=1" -b "$RASCUNHO/a.jar" > "$RASCUNHO/seg-t4-catalogo-renovacao.txt"
pega /api/sessao "$RASCUNHO/a.jar" > "$RASCUNHO/seg-t4-sessao-renovacao.txt"
grep -i "^cache-control\|^set-cookie" "$RASCUNHO"/seg-t4-*.txt | sed -E 's/=[A-Za-z0-9_-]{43}/=<token>/'
```
Esperado: catálogo e perfil com `cache-control: public, max-age=60, s-maxage=300, stale-while-revalidate=600` e SEM `set-cookie` (inclusive com cookie ruim e com a sessão pedindo renovação); `horarios-ocupados` e o 404 com `no-store`; `GET /api/sessao` renova e reenvia o cookie.

**T5. CSRF e origem (A10, D9).**
```
L='{"email":"seg-a@exemplo.com","senha":"Errada123x"}'
J='Content-Type: application/json'
curl -s -i -X POST "$API/api/sessao" -H "$J" --data-binary "$L" | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: https://atacante.example" -H "$J" --data-binary "$L" | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: null" -H "$J" --data-binary "$L" | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: http://127.0.0.1:3002.atacante.example" -H "$J" --data-binary "$L" | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: http://127.0.0.1:3001" -H "$J" --data-binary "$L" | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Sec-Fetch-Site: cross-site" -H "$J" --data-binary "$L" | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Sec-Fetch-Site: same-site" -H "$J" --data-binary "$L" | status
curl -s -i -X DELETE "$API/api/sessao" -b "$RASCUNHO/a.jar" | status
curl -s -i -X DELETE "$API/api/contas/eu" -b "$RASCUNHO/a.jar" -H "$J" --data-binary '{"senha":"Vento7Mar2026"}' | status
curl -s -i -X DELETE "$API/api/sessao/" -b "$RASCUNHO/a.jar" | status
curl -s -i -X DELETE "$API/api//sessao" -b "$RASCUNHO/a.jar" | status
curl -s -i -X POST "$API/API/sessao" -H "$J" --data-binary "$L" | status
curl -s -i -X POST "$API/api/sessao" -H "Host: atacante.example" -H "Origin: http://atacante.example" -H "$J" --data-binary "$L" | status
pega /api/sessao "$RASCUNHO/a.jar" | tail -1
```
Esperado: 403 `origem_invalida` ("Requisição recusada.") nas sete primeiras e nas duas exclusões sem `Origin`; as três variantes de caminho dão 403 ou 404, nunca 2xx; o par `Host` e `Origin` forjados passa da origem por desenho (401 `credenciais_invalidas`; não é achado); no fim A continua logada (`"usuario":{`). Se alguma exclusão sem `Origin` der 204, é achado alto: recrie a conta A (T3) antes de seguir.

**T6. Formato e tamanho (A10, D9).**
```
L='{"email":"seg-a@exemplo.com","senha":"Errada123x"}'
for t in "text/plain" "application/x-www-form-urlencoded" "multipart/form-data; boundary=x" "application/jsonp" "application/json; charset=utf-8"; do printf '%s -> ' "$t"; curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: $t" --data-binary "$L" | status; done
printf 'sem Content-Type -> '; curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type:" --data-binary "$L" | status
corpo 16384 > "$RASCUNHO/corpo-16384.json"; corpo 16385 > "$RASCUNHO/corpo-16385.json"; wc -c "$RASCUNHO"/corpo-1638*.json
curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" --data-binary @"$RASCUNHO/corpo-16384.json" | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" --data-binary @"$RASCUNHO/corpo-16385.json" | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" -H "Transfer-Encoding: chunked" --data-binary @"$RASCUNHO/corpo-16385.json" | status
for c in '{"email":' '' '[]' 'null' '{"email":"seg-a@exemplo.com","senha":"x","extra":1}' '{"email":"seg-a@exemplo.com","senha":"x","__proto__":{"admin":true}}' '{"email":"seg-a@exemplo.com","senha":"x","constructor":{"prototype":{"admin":true}}}' '{"email":["seg-a@exemplo.com"],"senha":"x"}' '{"email":"seg-a@exemplo.com","senha":12345678}'; do printf '%s -> ' "$c"; envia POST /api/sessao /dev/null "$c" | status; done
node -e "process.stdout.write('['.repeat(8000) + ']'.repeat(8000))" > "$RASCUNHO/aninhado.json"
curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" --data-binary @"$RASCUNHO/aninhado.json" | status
curl -s -o /dev/null -w "saude depois: %{http_code}\n" "$API/api/saude"
```
Esperado: `text/plain`, formulário, `multipart` e sem `Content-Type`: 415 `tipo_nao_suportado`; `application/jsonp`: 415 (se passar, a conferência é por prefixo: achado baixo); `application/json; charset=utf-8`: aceito (401); 16384 bytes: não é 413 (400 ou 401); 16385 bytes, com e sem `Content-Length`: 413 `corpo_grande`; todos os corpos malformados ou com estrutura errada: 400 `dados_invalidos`; o JSON muito aninhado: 400, nunca 500; a API segue respondendo 200.

**T7. Entrada e injeção (D11, D19).**
```
# Cadastro: campos extras (atribuição em massa), caractere de controle, HTML, e-mail com outra caixa, senha comum.
B='"sobrenome":"Teste","celular":"11912345678","cpf":"52998224725","nascimento":"1990-05-10","endereco":null'
envia POST /api/contas /dev/null '{"nome":"Carla","email":"seg-extra@exemplo.com","senha":"Vento7Mar2026",'"$B"',"id":"00000000-0000-4000-8000-000000000000","criadoEm":"2000-01-01T00:00:00.000Z","senhaHash":"x"}' | status
envia POST /api/contas /dev/null '{"nome":"Carla\u0000","email":"seg-controle@exemplo.com","senha":"Vento7Mar2026",'"$B"'}' | tail -1
envia POST /api/contas "$RASCUNHO/x.jar" '{"nome":"<img src=x onerror=alert(1)>","email":"seg-html@exemplo.com","senha":"Vento7Mar2026",'"$B"'}' | status
pega /api/sessao "$RASCUNHO/x.jar" | grep -i "^content-type\|^x-content-type-options"
envia POST /api/contas /dev/null '{"nome":"Carla","email":" SEG-A@EXEMPLO.COM ","senha":"Vento7Mar2026",'"$B"'}' | tail -1
envia POST /api/contas /dev/null '{"nome":"Carla","email":"seg-comum@exemplo.com","senha":"abc12345",'"$B"'}' | tail -1
sql "SELECT COUNT(*) AS n FROM usuarios WHERE email IN ('seg-extra@exemplo.com', 'seg-controle@exemplo.com', 'seg-comum@exemplo.com')"
# Catálogo: valores inválidos (todos 400).
for q in "limite=0" "limite=41" "limite=-1" "limite=1.5" "limite=abc" "ordenar=avaliacao%20DESC" "ordenar=preco_medio" "categoria=barbeiro%27--" "local=casa" "busca=$(node -e "process.stdout.write('a'.repeat(61))")"; do printf '%s -> ' "$q"; curl -s -o /dev/null -w "%{http_code}\n" "$API/api/profissionais?$q"; done
# Catálogo: busca que tenta virar curinga ou SQL (200 sem erro), parâmetro repetido e desconhecido.
for q in "busca=%25" "busca=_" "busca=!" "busca=%5C" "busca=%27%20OR%201%3D1--%20" "categoria=barbeiro&categoria=manicure" "__proto__=x&constructor=y" "busca=corte"; do printf '%s -> ' "$q"; curl -s "$API/api/profissionais?$q" | node -e "let s='';process.stdin.on('data',(d)=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log(j.profissionais?j.profissionais.length+' profissionais':JSON.stringify(j));}catch{console.log('não é JSON');}})"; done
# Caminhos com id fora do padrão (todos 404).
for r in "profissionais/x'%20OR%20'1'%3D'1" "profissionais/..%2F..%2Fsaude" "profissionais/CABELEIREIRO-ANA-SILVA" "profissionais/$(node -e "process.stdout.write('a'.repeat(65))")" "agendamentos/1%20OR%201%3D1" "agendamentos/00000000-0000-4000-8000-000000000000"; do printf '%s -> ' "$r"; curl -s -o /dev/null -w "%{http_code}\n" -b "$RASCUNHO/a.jar" "$API/api/$r"; done
# Data inválida em horários ocupados (todos 400).
for d in "2026-02-30" "" "2026-12-18%27%20OR%20%271%27%3D%271" "18/12/2026"; do printf 'data=%s -> ' "$d"; curl -s -o /dev/null -w "%{http_code}\n" -b "$RASCUNHO/a.jar" "$API/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados?data=$d"; done
# Agendamento com campos que só o servidor define (todos 400).
R='"professionalId":"cabeleireiro-ana-silva","servico":"Corte feminino","data":"'"$(amanha)"'","horario":"16:00","local":"estabelecimento","endereco":null,"paraQuem":"Bruno"'
ID_A_USUARIO=$(sql "SELECT id FROM usuarios WHERE email = 'seg-a@exemplo.com'" | grep -o '[0-9a-f-]\{36\}')
for extra in '"status":"cancelado"' '"usuarioId":"'"$ID_A_USUARIO"'"' '"id":"00000000-0000-4000-8000-000000000000"' '"professionalNome":"Outro"' '"criadoEm":"2000-01-01T00:00:00.000Z"'; do printf '%s -> ' "$extra"; envia POST /api/agendamentos "$RASCUNHO/b.jar" "{$R,$extra}" | status; done
sql "SELECT COUNT(*) AS n FROM agendamentos"
```
Esperado: campos extras no cadastro: 400 e nenhuma conta criada; caractere de controle: 400 com `campos.nome` "Use só letras, números e pontuação."; nome com HTML: 201, e o `GET /api/sessao` volta com `content-type: application/json` e `x-content-type-options: nosniff`; e-mail com outra caixa e espaços: 409 `email_em_uso`; `abc12345`: 400 com `campos.senha` "Essa senha é muito comum. Escolha outra."; contagem das três contas recusadas 0. Catálogo inválido: 400 em todos. Busca com `%`, `_`, `!`, `\` e SQL: 0 profissionais, nunca erro; `busca=corte` acha profissionais (confere que a busca funciona); parâmetro repetido: 200 ou 400 (anote qual), nunca 500; `__proto__` e `constructor`: ignorados (40 profissionais). Ids fora do padrão: 404. Datas inválidas: 400. Agendamento com campo extra: 400 em todos e nenhum agendamento gravado.

**T8. Sessão (A12, A13, D8).**
```
T=$(token "$RASCUNHO/a.jar")
ADULTERADO=$(node -e "const t = process.argv[1]; console.log((t[0] === 'A' ? 'B' : 'A') + t.slice(1))" "$T")
for v in "$ADULTERADO" "lixo" "' OR '1'='1" "$(node -e "process.stdout.write('a'.repeat(4000))")"; do curl -s -i "$API/api/sessao" -H "Cookie: glam_sessao=$v" | grep -i "^HTTP\|^set-cookie\|usuario" | sed -E 's/=[A-Za-z0-9_-]{43}/=<token>/'; done
curl -s -i "$API/api/agendamentos" -H "Cookie: glam_sessao=$ADULTERADO" | status
# Sair apaga a sessão no banco.
envia POST /api/sessao "$RASCUNHO/c.jar" '{"email":"seg-b@exemplo.com","senha":"Kx9-praia-sol"}' | status
TC=$(token "$RASCUNHO/c.jar")
curl -s -i -X DELETE "$API/api/sessao" -H "Origin: $API" -b "$RASCUNHO/c.jar" -c "$RASCUNHO/c.jar" | status
curl -s "$API/api/sessao" -H "Cookie: glam_sessao=$TC"; echo
sql "SELECT COUNT(*) AS n FROM sessoes WHERE id = SHA2('$TC', 256)"
# Fixação: login de A mandando o cookie de B.
TB=$(token "$RASCUNHO/b.jar")
curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" -H "Cookie: glam_sessao=$TB" --data-binary '{"email":"seg-a@exemplo.com","senha":"Vento7Mar2026"}' > "$RASCUNHO/seg-t8-fixacao.txt"
status < "$RASCUNHO/seg-t8-fixacao.txt"; grep -i "^set-cookie" "$RASCUNHO/seg-t8-fixacao.txt" | grep -c "$TB"
curl -s "$API/api/sessao" -H "Cookie: glam_sessao=$TB"; echo
envia POST /api/sessao "$RASCUNHO/b.jar" '{"email":"seg-b@exemplo.com","senha":"Kx9-praia-sol"}' | status
# Vencida por inatividade e pelo limite absoluto.
sql "UPDATE sessoes SET expira_em = '2000-01-01 00:00:00.000' WHERE id = SHA2('$(token "$RASCUNHO/a.jar")', 256)"
pega /api/sessao "$RASCUNHO/a.jar" | grep -i "^set-cookie\|usuario" | sed -E 's/=[A-Za-z0-9_-]{43}/=<token>/'
envia POST /api/sessao "$RASCUNHO/a.jar" '{"email":"seg-a@exemplo.com","senha":"Vento7Mar2026"}' | status
sql "UPDATE sessoes SET expira_absoluta_em = '2000-01-01 00:00:00.000' WHERE id = SHA2('$(token "$RASCUNHO/a.jar")', 256)"
pega /api/sessao "$RASCUNHO/a.jar" | grep -i "^set-cookie\|usuario" | sed -E 's/=[A-Za-z0-9_-]{43}/=<token>/'
envia POST /api/sessao "$RASCUNHO/a.jar" '{"email":"seg-a@exemplo.com","senha":"Vento7Mar2026"}' | status
```
Esperado: o adulterado, o `lixo` e o longo dão 200 `{"usuario":null}` com `set-cookie` apagando o cookie (`Max-Age=0`); o com aspas e espaços dá 200 `{"usuario":null}`, com ou sem `set-cookie` (depende de o leitor de cookie do Hono aceitar o valor); nenhum dá 500; rota protegida com cookie adulterado: 401 `nao_autenticado`; depois de sair (204), o token antigo dá `usuario: null` e não existe mais no banco (`n` = 0); na fixação, o login dá 200 com token novo (contagem do token de B no `set-cookie` = 0) e a sessão de B que veio no cookie deixa de valer (`usuario: null`); B entra de novo (200); sessão vencida por inatividade e pelo limite absoluto: `usuario: null` com cookie apagado; os logins de volta dão 200.

**T9. Autorização, IDOR e corrida (A5, A7).**
```
RA='{"professionalId":"cabeleireiro-ana-silva","servico":"Corte feminino","data":"'"$(amanha)"'","horario":"10:00","local":"estabelecimento","endereco":null,"paraQuem":"Ana Auditoria"}'
envia POST /api/agendamentos "$RASCUNHO/a.jar" "$RA" > "$RASCUNHO/seg-t9-reserva-a.txt"; status < "$RASCUNHO/seg-t9-reserva-a.txt"
ID_A=$(grep -o '"id":"[0-9a-f-]\{36\}"' "$RASCUNHO/seg-t9-reserva-a.txt" | head -1 | cut -d'"' -f4); echo "$ID_A" > "$RASCUNHO/id-a.txt"
pega "/api/agendamentos/$ID_A" "$RASCUNHO/b.jar" > "$RASCUNHO/seg-t9-b-le.txt"; status < "$RASCUNHO/seg-t9-b-le.txt"
curl -s -i -X POST "$API/api/agendamentos/$ID_A/cancelamento" -H "Origin: $API" -b "$RASCUNHO/b.jar" | status
pega "/api/agendamentos/00000000-0000-4000-8000-000000000000" "$RASCUNHO/b.jar" > "$RASCUNHO/seg-t9-inexistente.txt"
[ "$(tail -1 "$RASCUNHO/seg-t9-b-le.txt")" = "$(tail -1 "$RASCUNHO/seg-t9-inexistente.txt")" ] && echo "corpos iguais" || echo "corpos DIFERENTES"
pega /api/agendamentos "$RASCUNHO/b.jar" | tail -1 | grep -c "$ID_A"
pega "/api/agendamentos/$ID_A" "$RASCUNHO/a.jar" | grep -o '"status":"[a-z]*"'
pega "/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados?data=$(amanha)" "$RASCUNHO/b.jar" | tail -1
RC='{"professionalId":"cabeleireiro-ana-silva","servico":"Corte feminino","data":"'"$(amanha)"'","horario":"15:00","local":"estabelecimento","endereco":null,"paraQuem":"Corrida"}'
envia POST /api/agendamentos "$RASCUNHO/a.jar" "$RC" > "$RASCUNHO/seg-t9-corrida-a.txt" & envia POST /api/agendamentos "$RASCUNHO/b.jar" "$RC" > "$RASCUNHO/seg-t9-corrida-b.txt" & wait
status < "$RASCUNHO/seg-t9-corrida-a.txt"; status < "$RASCUNHO/seg-t9-corrida-b.txt"
```
Esperado: reserva de A 201; B lendo e cancelando o agendamento de A: 404 "Agendamento não encontrado."; corpo igual ao de um id inexistente; a lista de B não tem o id de A (contagem 0); o de A continua `"status":"confirmado"`; `horarios-ocupados` mostra só `{"horarios":["10:00"]}` (nenhum dado de A); na corrida, um 201 e um 409 `horario_ocupado`.

**T10. Limites e enumeração (A9, D7, D10).**
```
for i in 1 2 3 4; do
  curl -s -o /dev/null -w "existente %{http_code} %{time_total}\n" -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" --data-binary '{"email":"seg-a@exemplo.com","senha":"Errada123x"}'
  curl -s -o /dev/null -w "inexistente %{http_code} %{time_total}\n" -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" --data-binary "{\"email\":\"ninguem$i@exemplo.com\",\"senha\":\"Errada123x\"}"
done
zera_limites
for i in 1 2 3 4 5 6; do curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" --data-binary '{"email":"seg-a@exemplo.com","senha":"Errada123x"}' > "$RASCUNHO/seg-t10-login-$i.txt"; printf '%s: ' "$i"; status < "$RASCUNHO/seg-t10-login-$i.txt"; done
grep -i "^retry-after" "$RASCUNHO/seg-t10-login-6.txt"
envia POST /api/sessao /dev/null '{"email":"seg-a@exemplo.com","senha":"Vento7Mar2026"}' | status
curl -s -i -X POST "$API/api/sessao" -H "Origin: $API" -H "Content-Type: application/json" -H "X-Real-IP: 198.51.100.7" -H "X-Forwarded-For: 198.51.100.7" --data-binary '{"email":"seg-a@exemplo.com","senha":"Vento7Mar2026"}' | status
sql "SELECT * FROM limites_tentativas" > "$RASCUNHO/seg-t10-limites.txt"; grep -c "seg-a@exemplo.com\|198\.51\.100\.7\|local" "$RASCUNHO/seg-t10-limites.txt"
```
Esperado: as oito primeiras dão 401 com o mesmo corpo; descarte o primeiro par (o hash fictício é calculado na primeira vez) e compare os tempos: existente e inexistente na mesma faixa (os dois rodam Argon2). Uma diferença grande e constante é achado (enumeração de contas). Depois: tentativas 1 a 5 dão 401; a 6ª dá 429 `muitas_tentativas` com `Retry-After` entre 1 e 900; a senha certa também recebe 429; cabeçalhos de IP forjados não mudam nada (429); `limites_tentativas` sem e-mail nem IP (contagem 0). Se a 6ª der 401, a janela de 15 min pode ter virado no meio: rode `zera_limites` e repita.
Opcional (já coberto pela suíte de integração): 31 tentativas de login seguidas com e-mails diferentes; a 31ª dá 429.

**T11. Excluir conta (A14, D17).**
```
zera_limites
envia POST /api/contas "$RASCUNHO/d.jar" '{"nome":"Dora","sobrenome":"Auditoria","email":"seg-d@exemplo.com","celular":"11911112222","cpf":"52998224725","nascimento":"1992-07-07","senha":"Vento7Mar2026","endereco":null}' | status
RD='{"professionalId":"cabeleireiro-ana-silva","servico":"Corte feminino","data":"'"$(amanha)"'","horario":"11:00","local":"estabelecimento","endereco":null,"paraQuem":"Dora"}'
envia POST /api/agendamentos "$RASCUNHO/d.jar" "$RD" | status
ID_D=$(sql "SELECT id FROM usuarios WHERE email = 'seg-d@exemplo.com'" | grep -o '[0-9a-f-]\{36\}'); TD=$(token "$RASCUNHO/d.jar")
curl -s -i -X DELETE "$API/api/contas/eu" -H "Origin: $API" -H "Content-Type: application/json" --data-binary '{"senha":"Vento7Mar2026"}' | status
envia DELETE /api/contas/eu "$RASCUNHO/a.jar" '{"senha":"Kx9-praia-sol"}' | status
envia DELETE /api/contas/eu "$RASCUNHO/d.jar" '{"senha":"Errada123x"}' | status
sql "SELECT (SELECT COUNT(*) FROM usuarios WHERE id = '$ID_D') AS usuarios, (SELECT COUNT(*) FROM sessoes WHERE usuario_id = '$ID_D') AS sessoes, (SELECT COUNT(*) FROM agendamentos WHERE usuario_id = '$ID_D') AS agendamentos"
envia DELETE /api/contas/eu "$RASCUNHO/d.jar" '{"senha":"Vento7Mar2026"}' > "$RASCUNHO/seg-t11-exclui.txt"; status < "$RASCUNHO/seg-t11-exclui.txt"; grep -i "^set-cookie" "$RASCUNHO/seg-t11-exclui.txt" | sed -E 's/=[A-Za-z0-9_-]{43}/=<token>/'
sql "SELECT (SELECT COUNT(*) FROM usuarios WHERE id = '$ID_D') AS usuarios, (SELECT COUNT(*) FROM sessoes WHERE usuario_id = '$ID_D') AS sessoes, (SELECT COUNT(*) FROM agendamentos WHERE usuario_id = '$ID_D') AS agendamentos"
curl -s "$API/api/sessao" -H "Cookie: glam_sessao=$TD"; echo
zera_limites
for i in 1 2 3 4 5 6; do printf '%s: ' "$i"; envia DELETE /api/contas/eu "$RASCUNHO/a.jar" '{"senha":"Errada123x"}' | status; done
pega /api/sessao "$RASCUNHO/a.jar" | tail -1
```
Esperado: cadastro e reserva de D: 201; excluir sem sessão: 401; A tentando excluir com a senha de B: 403 `senha_incorreta` (a senha é conferida contra o dono da sessão); D com senha errada: 403 e contagem 1, 1 ou mais, 1 (nada apagado); com a senha certa: 204 e `set-cookie` apagando o cookie; depois, contagem 0, 0, 0 e o token antigo dá `usuario: null`; tentativas erradas de A: 1 a 5 dão 403 e a 6ª dá 429; A continua com a conta (`"usuario":{`).

**T12. Falhas, configuração e ambientes (D4, D5, D6, D13, D20).**
Uma instância por vez na 3003 e na 3004; desça cada uma antes de subir a próxima.
1. Banco fora do ar:
```
env -u VERCEL -u VERCEL_ENV -u PREVIEW_DATABASE_URL DATABASE_URL=mysql://root@127.0.0.1:3399/glam_seguranca_teste APP_SECRET="$(segredo)" node "$RASCUNHO/seg-api.cjs" sobe 3003 api-3003-sem-banco
for r in saude profissionais profissionais/cabeleireiro-ana-silva; do curl -s -i "http://127.0.0.1:3003/api/$r" > "$RASCUNHO/seg-t12-sem-banco-${r//\//-}.txt"; done
curl -s -i -X POST http://127.0.0.1:3003/api/sessao -H "Origin: http://127.0.0.1:3003" -H "Content-Type: application/json" --data-binary '{"email":"seg-a@exemplo.com","senha":"Vento7Mar2026"}' > "$RASCUNHO/seg-t12-sem-banco-login.txt"
for f in "$RASCUNHO"/seg-t12-sem-banco-*.txt; do printf '%s: ' "$(basename "$f")"; status < "$f"; done
grep -ciE "ECONNREFUSED|3399|mysql|sql|stack|node_modules|    at " "$RASCUNHO"/seg-t12-sem-banco-*.txt
node "$RASCUNHO/seg-api.cjs" desce api-3003-sem-banco
grep -cE "3399|seg-a@exemplo.com|Vento7Mar2026" "$RASCUNHO/api-3003-sem-banco.log"
```
   Esperado: 503 `servico_indisponivel` (proposta do `brief-backend.md`; 500 `erro_interno` também é aceitável, anote qual) com os cabeçalhos de D14; nenhum detalhe interno no corpo (contagem 0 em todos); no log, nome e código do erro, sem host, porta, e-mail ou senha (contagem 0).
2. Configuração inválida (valor sentinela):
```
env -u VERCEL -u VERCEL_ENV -u PREVIEW_DATABASE_URL DATABASE_URL="$BANCO_SEG" APP_SECRET=SENTINELA-curta node "$RASCUNHO/seg-api.cjs" sobe 3003 api-3003-config
curl -s -i http://127.0.0.1:3003/api/saude > "$RASCUNHO/seg-t12-config-saude.txt"; curl -s -i http://127.0.0.1:3003/api/profissionais > "$RASCUNHO/seg-t12-config-catalogo.txt"
status < "$RASCUNHO/seg-t12-config-saude.txt"; status < "$RASCUNHO/seg-t12-config-catalogo.txt"
node "$RASCUNHO/seg-api.cjs" desce api-3003-config
grep -c "APP_SECRET" "$RASCUNHO/api-3003-config.log"; grep -c "SENTINELA" "$RASCUNHO/api-3003-config.log" "$RASCUNHO"/seg-t12-config-*.txt
```
   Esperado: 503 `servico_indisponivel` nas duas, com os cabeçalhos de D14; o log cita o nome `APP_SECRET` (1 ou mais) e nunca o valor (`SENTINELA` 0 em todos).
3. `TIDB_*` com valores sentinela, completas e incompletas:
```
env -u VERCEL -u VERCEL_ENV -u PREVIEW_DATABASE_URL DATABASE_URL= TIDB_HOST=127.0.0.1 TIDB_PORT=3399 TIDB_USER=SENTINELA-usuario TIDB_PASSWORD=SENTINELA-senha TIDB_DATABASE=sentinela_banco APP_SECRET="$(segredo)" node "$RASCUNHO/seg-api.cjs" sobe 3003 api-3003-tidb
curl -s -i http://127.0.0.1:3003/api/profissionais > "$RASCUNHO/seg-t12-tidb.txt"; status < "$RASCUNHO/seg-t12-tidb.txt"
node "$RASCUNHO/seg-api.cjs" desce api-3003-tidb
env -u VERCEL -u VERCEL_ENV -u PREVIEW_DATABASE_URL -u TIDB_PASSWORD DATABASE_URL= TIDB_HOST=127.0.0.1 TIDB_PORT=3399 TIDB_USER=SENTINELA-usuario TIDB_DATABASE=sentinela_banco APP_SECRET="$(segredo)" node "$RASCUNHO/seg-api.cjs" sobe 3003 api-3003-tidb-incompleto
curl -s -i http://127.0.0.1:3003/api/saude > "$RASCUNHO/seg-t12-tidb-incompleto.txt"; status < "$RASCUNHO/seg-t12-tidb-incompleto.txt"
node "$RASCUNHO/seg-api.cjs" desce api-3003-tidb-incompleto
grep -c "TIDB_PASSWORD" "$RASCUNHO/api-3003-tidb-incompleto.log"; grep -ci "sentinela" "$RASCUNHO"/api-3003-tidb*.log "$RASCUNHO"/seg-t12-tidb*.txt
```
   Esperado: completas apontando para porta fechada: 503 ou 500 sem detalhe; incompletas: 503 e o log cita `TIDB_PASSWORD`; nenhum valor sentinela em log ou resposta (contagem 0). O `DATABASE_URL=` vazio só cai para `TIDB_*` se a implementação tratar vazio como ausente (proposta a confirmar do `brief-backend.md`). Se o log citar `DATABASE_URL` em vez de `TIDB_PASSWORD`, anote o teste como não conclusivo (o `server/config.test.ts` cobre) e confira só a ausência das sentinelas.
4. Preview (3004):
```
env -u PREVIEW_DATABASE_URL VERCEL=1 VERCEL_ENV=preview DATABASE_URL="$BANCO_SEG" TIDB_HOST=127.0.0.1 TIDB_PORT=3307 TIDB_USER=root TIDB_PASSWORD=sentinela TIDB_DATABASE=glam_seguranca_teste APP_SECRET="$(segredo)" node "$RASCUNHO/seg-api.cjs" sobe 3004 api-3004-preview
for r in saude profissionais; do printf '%s: ' "$r"; curl -s -i "http://127.0.0.1:3004/api/$r" | status; done
node "$RASCUNHO/seg-api.cjs" desce api-3004-preview
env VERCEL=1 VERCEL_ENV=preview PREVIEW_DATABASE_URL="$BANCO_SEG" DATABASE_URL=mysql://root@127.0.0.1:3399/glam_seguranca_teste APP_SECRET="$(segredo)" node "$RASCUNHO/seg-api.cjs" sobe 3004 api-3004-preview-banco
curl -s -i "http://127.0.0.1:3004/api/profissionais?limite=1" | status
curl -s -i -X POST http://127.0.0.1:3004/api/sessao -H "Origin: http://127.0.0.1:3004" -H "Content-Type: application/json" -H "X-Real-IP: 203.0.113.9" --data-binary '{"email":"seg-a@exemplo.com","senha":"Vento7Mar2026"}' | grep -i "^HTTP\|^set-cookie" | sed -E 's/=[A-Za-z0-9_-]{43}/=<token>/'
curl -s -i -X POST http://127.0.0.1:3004/api/sessao -H "Origin: http://127.0.0.1:3004" -H "Content-Type: application/json" --data-binary '{"email":"seg-a@exemplo.com","senha":"Errada123x"}' | status
node "$RASCUNHO/seg-api.cjs" desce api-3004-preview-banco
```
   Esperado: preview sem `PREVIEW_DATABASE_URL`, mesmo com `DATABASE_URL` e `TIDB_*` que funcionariam: 503 nas duas rotas (o catálogo com 200 aqui é achado alto: preview tocaria o banco de produção); preview com `PREVIEW_DATABASE_URL` e `DATABASE_URL` quebrada: catálogo 200 (usa só a de preview); login no modo Vercel: 200 com `set-cookie: __Host-glam_sessao=<token>` com `Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/` e sem `Domain`; sem `x-real-ip` nem `x-forwarded-for`: 401, nunca 500.
5. Migrador (D4):
```
env -u VERCEL VERCEL_ENV=preview DATABASE_URL=mysql://u:p@db.exemplo.invalid:3306/x DATABASE_ADMIN_URL=mysql://u:p@db.exemplo.invalid:3306/x npm run db:migrate:vercel > "$RASCUNHO/seg-t12-mig-preview.log" 2>&1; echo "vercel-build preview exit=$?"
env -u VERCEL -u TIDB_HOST -u TIDB_PORT -u TIDB_USER -u TIDB_PASSWORD -u TIDB_DATABASE VERCEL_ENV=production DATABASE_URL= DATABASE_ADMIN_URL= npm run db:migrate:vercel > "$RASCUNHO/seg-t12-mig-producao.log" 2>&1; echo "vercel-build produção sem conexão exit=$?"
env -u VERCEL -u VERCEL_ENV DATABASE_URL=mysql://u:p@db.exemplo.invalid:3306/x DATABASE_ADMIN_URL=mysql://u:p@db.exemplo.invalid:3306/x npm run db:migrate > "$RASCUNHO/seg-t12-mig-remoto.log" 2>&1; echo "up remoto exit=$?"
for h in 127.0.0.1.exemplo.invalid localhost.exemplo.invalid 127.0.0.2; do env -u VERCEL -u VERCEL_ENV DATABASE_URL="mysql://root@$h:3307/x" DATABASE_ADMIN_URL="mysql://root@$h:3307/x" npm run db:migrate > "$RASCUNHO/seg-t12-mig-$h.log" 2>&1; echo "$h exit=$? confirmar-remoto=$(grep -c -- '--confirmar-remoto' "$RASCUNHO/seg-t12-mig-$h.log")"; done
grep -c -- "--confirmar-remoto" "$RASCUNHO/seg-t12-mig-remoto.log"
grep -c "u:p\|exemplo\.invalid\|127\.0\.0\.2" "$RASCUNHO"/seg-t12-mig-*.log
```
   Esperado: preview: exit 0, registra que pulou e não tenta conectar; produção sem conexão: exit diferente de 0 citando só nomes de variáveis; `up` remoto e os três hosts falsos de loopback: exit diferente de 0 citando `--confirmar-remoto` (1 ou mais), antes de qualquer conexão. Erro de conexão (`ENOTFOUND`, `ECONNREFUSED`) no lugar do `--confirmar-remoto` quer dizer que a guarda tratou o host como local: achado alto (a mesma falha pularia o TLS e a guarda da suíte). Nenhuma saída mostra usuário, senha ou host (contagem 0).
6. Guarda da suíte de testes (D20):
```
TEST_DATABASE_URL=mysql://root@127.0.0.1.exemplo.invalid:3307/x_teste npm run test:api > "$RASCUNHO/seg-t12-suite-host.log" 2>&1; echo "suíte com host falso exit=$?"
TEST_DATABASE_URL=mysql://root@127.0.0.1:3307/glam_seguranca_sem_sufixo npm run test:api > "$RASCUNHO/seg-t12-suite-nome.log" 2>&1; echo "suíte sem _teste exit=$?"
sql "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = 'glam_seguranca_sem_sufixo'"
```
   Esperado: as duas recusam com exit diferente de 0 e mensagem clara, sem conectar; a consulta volta `[]` (a suíte não criou o banco).

**T13. Logs da API (A8, D13).**
```
for L in "$RASCUNHO/api-3002.log" "$RASCUNHO/api-3004-preview-banco.log"; do
  echo "== $(basename "$L"): $(wc -l < "$L") linhas"
  printf 'e-mail: ';        grep -c "@exemplo.com" "$L"
  printf 'senha: ';         grep -c "Vento7Mar2026\|Kx9-praia-sol\|Errada123x\|abc12345" "$L"
  printf 'CPF: ';           grep -c "52998224725\|529\.982\.247-25" "$L"
  printf 'cookie e hash: '; grep -c "glam_sessao\|argon2" "$L"
  printf 'token: ';         grep -E "[A-Za-z0-9_-]{43}" "$L" | grep -vc "aaaaaaaaaa"
  printf 'IP: ';            grep -cE "198\.51\.100\.7|203\.0\.113\.9" "$L"
  printf 'query string: ';  grep -cE "busca=|limite=|data=|categoria=|\?" "$L"
  printf 'SQL e MySQL: ';   grep -cE "Duplicate entry|You have an error|SELECT |INSERT |UPDATE |DELETE FROM" "$L"
  printf 'id do cliente: '; grep -c "injetado-123" "$L"
  printf 'corpo: ';         grep -c "<img\|onerror" "$L"
done
```
Esperado: 0 em todas as linhas de contagem (a de token ignora o caminho de 65 letras `a` do T7, que aparece no log como rota). Leia também 5 linhas quaisquer do `api-3002.log` e confira o formato de D13 (uma linha JSON por requisição; método, rota sem query string, status, duração, id). A única linha fora do formato pode ser a do endereço local na subida.

### Parte 3. Build do front, dependências e segredos
**S1. Build do front (D15, D16, D19).** Na raiz, num build só seu:
```
npx vite build --outDir "$RASCUNHO/dist-seguranca" --emptyOutDir > "$RASCUNHO/seg-build.log" 2>&1; echo "build exit=$?"
D="$RASCUNHO/dist-seguranca"
grep -nP "<script(?![^>]*\bsrc=)[^>]*>" "$D/index.html"
grep -n "<style\| style=" "$D/index.html"
grep -rlE "fonts\.googleapis|fonts\.gstatic" "$D"
find "$D" -name "*.map" | wc -l
grep -rlE "APP_SECRET|DATABASE_URL|PREVIEW_DATABASE|TIDB_|mysql://|argon2|limites_tentativas|senha_hash" "$D"
ls "$D"/assets/*.woff2 | wc -l
```
Esperado: build exit 0; nenhum script nem estilo inline no `index.html`; nada de Google Fonts; nenhum `.map` (mapa de código-fonte publicado é achado baixo); nenhum segredo, variável de servidor ou código do servidor no bundle; pelo menos um `.woff2`.

**S2. Código do front.**
```
grep -rnE "localStorage|sessionStorage" src --include=*.ts --include=*.tsx | grep -v "\.test\.tsx\?:\|src/test/"
grep -rn "document\.cookie" src
grep -rnE "dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function" src
grep -rn "fakeApi\|setApiTransport" src | grep -v "src/test/\|\.test\.tsx\?:\|src/lib/api\.ts:"
grep -rn -A1 'target="_blank"' src --include=*.tsx
grep -rn "import\.meta\.env" src
grep -rnE "fetch\(" src --include=*.ts --include=*.tsx | grep -v "\.test\.tsx\?:\|src/test/"
```
Esperado: `localStorage` só na limpeza das chaves antigas (L10); nada de `document.cookie` nem de HTML injetado; `fakeApi` e `setApiTransport` só nos testes e na definição em `src/lib/api.ts`; todo `target="_blank"` com `rel="noopener noreferrer"`; nenhum `import.meta.env` que leia segredo; `fetch(` só em `src/lib/api.ts` e na ViaCEP (`src/services/cep.ts`).

**S3. Dependências (D21).**
```
npm audit --omit=dev --audit-level=high > "$RASCUNHO/seg-audit-producao.log" 2>&1; echo "audit produção exit=$?"
npm audit > "$RASCUNHO/seg-audit-todas.log" 2>&1; echo "audit completo exit=$?"; tail -5 "$RASCUNHO/seg-audit-todas.log"
sha256sum package-lock.json
git diff package.json
```
Esperado: audit de produção com exit 0; anote as contagens do audit completo por severidade; `package-lock.json` com o hash `534c170f200208ec3b070cab56e7702635e19e68886183aaefe192b22943973b` (o mesmo do F1, também no `brief-code-review.md`); no `package.json`, além do que o F1 já tinha posto, só a seção `scripts` mudou. Sem rede para o registro: "não executado" com a mensagem.

**S4. Segredos.**
```
git check-ignore -q .env && echo ".env ignorado pelo git" || echo ".env NÃO está ignorado"
grep -nE "=[^[:space:]]" .env.example
grep -rnIE "mysql://[^@[:space:]\"']+:[^@[:space:]\"']+@" --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git --exclude=.env . | grep -v "u%40x:s%40nha\|u:p@db.exemplo.invalid"
grep -rnI "BEGIN [A-Z ]*PRIVATE KEY\|BEGIN CERTIFICATE" --exclude-dir=node_modules --exclude-dir=.git --exclude=.env .
grep -rnIiE "(secret|token|password|senha|api[_-]?key)[a-z_]*['\"]?\s*[:=]\s*['\"][^'\"]{6,}['\"]" src server api scripts db .github docker-compose.yml vercel.json .env.example --exclude=*.test.ts --exclude=*.test.tsx
grep -rn "APP_SECRET" server api
```
Esperado: `.env` ignorado; `.env.example` só com URLs locais sem senha (`DATABASE_URL` e `TEST_DATABASE_URL`) e `APP_SECRET` vazio; nenhuma URL de banco com senha além das duas fictícias do `brief-backend.md`; nenhuma chave nem certificado; segredo com valor só em arquivo de teste (`src/test/`, `server/test/` ou `*.test.*`), com valor de teste (nome de campo `senha` sem valor é esperado); `APP_SECRET` com valor só nos testes, com a palavra "teste" no valor (Etapa 3 do `brief-backend.md`).

### Parte 4. Limpeza
```
for f in "$RASCUNHO"/*.pid; do [ -e "$f" ] && node "$RASCUNHO/seg-api.cjs" desce "$(basename "$f" .pid)"; done
for p in 3002 3003 3004; do curl -s -o /dev/null "http://127.0.0.1:$p/" && echo "$p AINDA ABERTA" || echo "$p livre"; done
bancos apaga
sed -i -E 's/(glam_sessao=)[A-Za-z0-9_-]{43}/\1<token>/g' "$RASCUNHO"/seg-*.txt
rm -f "$RASCUNHO"/*.jar "$RASCUNHO/seg-dump.txt" "$RASCUNHO"/corpo-*.json "$RASCUNHO/aninhado.json" "$RASCUNHO/id-a.txt"
```
Esperado: as três portas livres; bancos da auditoria apagados; nenhum token nos arquivos que ficam; jarros e cópia do banco apagados. Não derrube processo que você não iniciou.

## Severidade (guia)
- **Alta:** ler, mudar ou apagar dado de outra pessoa; entrar sem a senha; passar pela origem, pela sessão ou por um limite; vazar senha, hash, token, cookie, CPF ou segredo (código, log, resposta ou bundle); host remoto sem TLS; guarda de host que deixa o migrador ou a suíte mexer em banco que não é local de teste; preview usando o banco de produção; segredo no repositório; dependência de produção com falha alta.
- **Média:** proteção do plano ausente ou fraca sem exploração direta (cabeçalho faltando em algum status, cache público com `Set-Cookie`, detalhe interno na resposta, e-mail ou IP no log, `Content-Type` aceito por prefixo).
- **Baixa:** endurecimento além do plano (ação da CI fixada por etiqueta, mapa de código no build e parecidos).
Achado alto aberto leva o fechamento a "bloqueado".

## Critérios de aceite (observáveis)
- [ ] Itens L1 a L13 com conforme, achado (arquivo e linha) ou não verificável (motivo).
- [ ] Testes T2 a T13 executados, cada um com esperado, obtido e resultado; o que não rodou aparece como "não executado" com o motivo.
- [ ] S1 a S4 com código de saída e contagens.
- [ ] Limpeza feita: portas 3002, 3003 e 3004 livres, bancos da auditoria apagados, nenhum token nos arquivos que ficam em `$RASCUNHO`.
- [ ] Achados no formato do papel, do mais grave ao menos grave, cada um com o comando que reproduz.

## Comandos de validação
Os das Partes 2, 3 e 4, na raiz `/home/user/Glam`. Você não roda `npm run build`, `npm run dev:api` nem comando de contêiner.

## Regras de segurança
- Valem `docs/harness/REGRAS.md` inteiro e `docs/harness/FLUXO.md`.
- Nada de segredo, token, `.env` ou credencial em código, log ou relato. Nunca abra nem cite o conteúdo do `.env` local. O `APP_SECRET` de cada instância é gerado na hora e nunca impresso.
- Testes nunca usam o site de produção. Todo ataque vai só para `127.0.0.1` nas portas 3002, 3003 e 3004; banco só `glam_seguranca_teste` em loopback.
- Nada de negação de serviço, ferramenta de varredura ou pacote novo.
- Não fazer commit, push nem deploy. Não derrubar processo nem contêiner que você não iniciou.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- Você não edita código: aponta o achado, a prova e a correção sugerida.

## Formato do relato de volta
Em português, no formato do papel:
1. Achados, do mais grave ao menos grave:
```
[Severidade: alta | média | baixa] <arquivo>:<linha>
Problema / Como reproduzir (comando exato, com <token> no lugar de valores de sessão) / Correção sugerida
```
2. Tabela L1 a L13 (item, resultado, arquivo e linha ou motivo).
3. Tabela T2 a T13 (teste, esperado, obtido, passou, falhou ou não executado).
4. Resultados de S1 a S4 com códigos de saída e contagens.
5. Riscos: os aceitos no plano (se a implementação os mudou), os novos para o Orquestrador decidir (L6) e o que só um deploy de preview autorizado prova (`c.req.url` com `https://` na Vercel, o padrão `/((?!api/).*)`, `x-real-ip` vindo da borda, `@node-rs/argon2` nativo).
6. Limpeza confirmada e arquivos que não conseguiu revisar.
7. Fechamento: aprovado, aprovado com ressalvas ou bloqueado, com a lista do que bloqueia.

## Arquivo de apoio 1 (salvar em `$RASCUNHO/seg-funcoes.sh`)
```bash
# seg-funcoes.sh: funções da auditoria. Uso: source "$RASCUNHO/seg-funcoes.sh" (também entra na raiz do repositório).
cd /home/user/Glam || return 1
API="${API:-http://127.0.0.1:3002}"
BANCO_SEG='mysql://root@127.0.0.1:3307/glam_seguranca_teste'
# Requisição com a origem certa e corpo JSON. Uso: envia MÉTODO ROTA JARRO 'CORPO'
envia() { curl -s -i -X "$1" "$API$2" -b "$3" -c "$3" -H "Origin: $API" -H "Content-Type: application/json" --data-binary "$4"; }
# GET com o jarro de cookies. Uso: pega ROTA JARRO
pega() { curl -s -i "$API$1" -b "$2" -c "$2"; }
# Linha de status de uma resposta com cabeçalhos. Uso: ... | status
status() { head -1 | tr -d '\r'; }
# Token de sessão guardado num jarro (modo local). Uso: token JARRO
token() { awk '$6 == "glam_sessao" {print $7}' "$1"; }
# Amanhã em São Paulo (AAAA-MM-DD).
amanha() { node -e "console.log(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + 86400000)))"; }
# Corpo JSON de login com exatamente N bytes. Uso: corpo N > arquivo
corpo() { node -e "const b = JSON.stringify({ email: 'x@exemplo.com', senha: '' }); process.stdout.write(JSON.stringify({ email: 'x@exemplo.com', senha: 'a'.repeat(Number(process.argv[1]) - b.length) }))" "$1"; }
# Segredo novo para uma instância da API (nunca imprima).
segredo() { node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"; }
# SQL no banco da auditoria (só glam_seguranca_teste, só loopback). Uso: sql "SELECT ..."
sql() { node -e '
const mysql = require("/home/user/Glam/node_modules/mysql2/promise");
(async () => {
  const c = await mysql.createConnection({ host: "127.0.0.1", port: 3307, user: "root", database: "glam_seguranca_teste", dateStrings: true });
  const [r] = await c.query(process.argv[1]);
  console.log(JSON.stringify(r));
  await c.end();
})().catch((e) => { console.error("erro: " + (e.code || e.name)); process.exit(1); });
' "$1"; }
zera_limites() { sql "DELETE FROM limites_tentativas" > /dev/null && echo "limites zerados"; }
# bancos recria: apaga e cria glam_seguranca_teste vazio. bancos apaga: apaga os bancos da auditoria.
bancos() { node -e '
const mysql = require("/home/user/Glam/node_modules/mysql2/promise");
(async () => {
  const c = await mysql.createConnection({ host: "127.0.0.1", port: 3307, user: "root" });
  await c.query("DROP DATABASE IF EXISTS glam_seguranca_teste");
  await c.query("DROP DATABASE IF EXISTS glam_seguranca_sem_sufixo");
  if (process.argv[1] === "recria") await c.query("CREATE DATABASE glam_seguranca_teste CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci");
  await c.end();
  console.log(process.argv[1] === "recria" ? "glam_seguranca_teste recriado" : "bancos da auditoria apagados");
})().catch((e) => { console.error("erro: " + (e.code || e.name)); process.exit(1); });
' "$1"; }
# Migra o banco da auditoria (0001 e 0002) com o migrador do repositório.
migra() { env -u VERCEL -u VERCEL_ENV DATABASE_URL="$BANCO_SEG" DATABASE_ADMIN_URL="$BANCO_SEG" APP_SECRET="$(segredo)" npm run db:migrate > "$RASCUNHO/seg-migracao.log" 2>&1; echo "migracao exit=$?"; }
```

## Arquivo de apoio 2 (salvar em `$RASCUNHO/seg-api.cjs`)
```js
// seg-api.cjs: sobe e desce instâncias da API local da auditoria (portas 3002, 3003 e 3004).
// Uso: node "$RASCUNHO/seg-api.cjs" sobe <porta> <nome>   (passa adiante as variáveis do ambiente atual)
//      node "$RASCUNHO/seg-api.cjs" desce <nome>
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const RASCUNHO = process.env.RASCUNHO;
const [acao, arg1, arg2] = process.argv.slice(2);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function responde(porta) {
  try {
    const r = await fetch(`http://127.0.0.1:${porta}/api/saude`, { signal: AbortSignal.timeout(2000) });
    return r.status;
  } catch {
    return 0;
  }
}

(async () => {
  if (!RASCUNHO || !fs.existsSync(RASCUNHO)) {
    console.log('defina RASCUNHO com uma pasta que existe');
    process.exit(2);
  }
  if (acao === 'sobe') {
    const porta = arg1;
    const nome = arg2;
    if (!['3002', '3003', '3004'].includes(porta) || !/^[a-z0-9-]+$/.test(nome || '')) {
      console.log('uso: sobe <3002|3003|3004> <nome>');
      process.exit(2);
    }
    if ((await responde(porta)) !== 0) {
      console.log(`porta ${porta} ocupada: não derrube o que você não iniciou`);
      process.exit(1);
    }
    const log = fs.openSync(path.join(RASCUNHO, `${nome}.log`), 'w');
    const filho = spawn('npx', ['tsx', 'server/dev.ts'], {
      cwd: '/home/user/Glam',
      env: { ...process.env, API_PORT: porta },
      stdio: ['ignore', log, log],
      detached: true,
    });
    fs.writeFileSync(path.join(RASCUNHO, `${nome}.pid`), String(filho.pid));
    filho.unref();
    for (let i = 0; i < 120; i++) {
      const s = await responde(porta);
      if (s !== 0) {
        console.log(`${nome}: porta ${porta}, /api/saude respondeu ${s}`);
        process.exit(0);
      }
      await dormir(500);
    }
    try {
      process.kill(-filho.pid, 'SIGTERM');
    } catch {
      // já saiu
    }
    console.log(`${nome} não respondeu na porta ${porta} em 60 s e foi encerrada (veja ${nome}.log)`);
    process.exit(1);
  }
  if (acao === 'desce') {
    const arquivo = path.join(RASCUNHO, `${arg1}.pid`);
    if (!fs.existsSync(arquivo)) {
      console.log(`sem ${arg1}.pid`);
      process.exit(1);
    }
    const pid = Number(fs.readFileSync(arquivo, 'utf8'));
    try {
      process.kill(-pid, 'SIGTERM');
      console.log(`${arg1} encerrada`);
    } catch {
      console.log(`${arg1} já tinha saído`);
    }
    fs.unlinkSync(arquivo);
    return;
  }
  console.log('uso: sobe <porta> <nome> | desce <nome>');
  process.exit(2);
})();
```
