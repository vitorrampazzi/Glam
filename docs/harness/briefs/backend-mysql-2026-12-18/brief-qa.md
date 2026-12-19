# Brief: QA da missão backend e banco MySQL
Para: QA (Vigia). Este papel roda em Opus, esforço máximo (pedido do dono).
Objetivo: executar lint, tipos, testes do front e build, a suíte de integração contra MySQL 8.4 e TiDB 8.5.6, o migrador pela linha de comando e um E2E no navegador (Playwright, fora de `src/`) com a API local e o MySQL local, em 320, 768 e 1280 px e com a CSP de D15 aplicada ao build, e entregar um veredito com evidência.
Por quê: relato de executor não é prova. Antes de o Orquestrador perguntar ao dono "pode publicar?", alguém precisa rodar de verdade o site com servidor e banco e dizer o que passou, o que falhou e o que não pôde rodar.

**Quando rodar:** na fase F4, depois que Tijolo e Pincel entregarem e o Orquestrador rodar a validação completa. Roda em paralelo com a Lupa (`brief-code-review.md`) e a Lupa segurança (`brief-seguranca.md`).

**Pasta de apoio (variável).** `RASCUNHO` (pasta de rascunho fora do repositório, onde ficam os scripts, os logs e as capturas) é informada pelo Orquestrador na mensagem que delega este brief, junto com os relatos do Tijolo e do Pincel. O caminho real não é escrito aqui de propósito. Confira com `ls "$RASCUNHO"`. Sem o valor, ou se a pasta não existir, pare e peça ao Orquestrador. Cada chamada de terminal começa sem variáveis: comece cada comando com `export RASCUNHO=<valor informado>; cd /home/user/Glam`.

## Leitura obrigatória (antes de qualquer passo)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção), `docs/harness/FLUXO.md` e `docs/harness/papeis/qa.md`.
2. O plano `docs/harness/briefs/backend-mysql-2026-12-18/plano-orquestrador.md` inteiro. D4, D5 e D6 foram revistas em 18/12/2026 (variáveis `TIDB_*` e `PREVIEW_DATABASE_URL`): leia a versão atual.
3. `docs/harness/briefs/backend-mysql-2026-12-18/brief-backend.md` e `brief-frontend.md`: o que cada executor devia entregar, os textos novos dos avisos e o que ficou "(a confirmar)".
4. Os relatos do Tijolo e do Pincel: estrutura final, se `server/dev.ts` aceita `API_PORT`, como o MySQL local aceita conexão e a tabela de testes de integração por critério.
5. Este brief, até o fim.

Se algo aqui estiver ambíguo, ou pedir uma decisão que o brief não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

**Conflito conhecido com `REGRAS.md`.** A seção "Específicas da Glam" ainda pede o aviso de dados só no navegador. Nesta missão, D22 do plano troca os avisos (conta e agendamentos guardados no servidor da Glam) e o Orquestrador atualiza `REGRAS.md` no fechamento. O texto antigo é que virou proibido; não relate o texto novo como falta de aviso.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 4, 5 e 6. Plano: D1, D4, D14 a D18, D20, D22, D23, contrato da API e critérios A1 a A19 (os seus de execução direta: A1, A2, A3 e A15 a A19; os outros você confirma pela suíte de integração).

**Ambiente (conferido pela Pauta em 18/12/2026).**
- Node v22.23.5 e npm 10.9.9. Não instale nada.
- Playwright e Chromium já instalados no sistema: `require('playwright')` funciona de qualquer pasta e `chromium.launch()` sem opções funciona. Não rode `npx playwright install`.
- Docker: depois da Etapa 0 do Tijolo, os contêineres são os do `docker-compose.yml`: serviço `mysql` (MySQL 8.4 em `127.0.0.1:3307`) e serviço `tidb` (perfil `tidb`, TiDB v8.5.6 em `127.0.0.1:4000`), os dois com usuário `root` sem senha (proposta do `brief-backend.md`, a confirmar no relato do Tijolo). Se o relato disser outra coisa, pergunte ao Orquestrador como conectar (o E2E aceita outra URL em `QA_URL_BANCO`). Nunca procure senha em arquivo nem em contêiner.
- Não há cliente `mysql` no host: use o `qa-banco.cjs` do fim deste brief (Node com o `mysql2` do repositório).
- Rede: só registros de pacotes. A ViaCEP pode não responder: o E2E simula a ViaCEP e bloqueia qualquer outra requisição externa.
- Conferido no Chromium daqui: `upgrade-insecure-requests` não atrapalha `http://localhost` nem `http://127.0.0.1`; com `script-src 'self'`, script inline é bloqueado e o console mostra a violação; `route.fetch` mais `route.fulfill` do Playwright com cabeçalhos aplica a CSP ao documento. É assim que o E2E serve o `dist/` com os cabeçalhos de D15 (critério A18).
- Contagem de partida, antes dos executores (só referência): `npx vitest run` com 21 arquivos e 279 testes passando. Os números novos dependem do que os executores escreveram: anote os que obtiver.

**Recursos divididos na F4 (para ninguém atrapalhar ninguém).**
- Você: portas 3001 (API) e 4173 (preview), pasta `dist/` e os bancos `glam_qa_teste` (a suíte também cria e apaga `glam_qa_migracao_teste`), `glam_qa_cli_teste` e `glam_e2e_teste`.
- Lupa segurança: portas 3002, 3003 e 3004, banco `glam_seguranca_teste`, build em `$RASCUNHO`. Lupa: nenhum servidor; banco opcional `glam_revisao_teste`.

## Pode tocar (caminhos exatos)
- Só arquivos em `$RASCUNHO/`: `qa-banco.cjs` e `qa-e2e.cjs` (fim deste brief), logs e capturas de tela.
- `dist/` (gerado pelo `npm run build`; o git ignora).
- Os bancos listados acima, nos contêineres locais.

## Não tocar
- Todo o repositório: `src/`, `server/`, `api/`, `db/` (inclusive `0001_schema.sql`: o teste de checksum do Passo 4 mexe só na tabela `migracoes` do seu banco), `scripts/`, `docs/`, `index.html`, `public/`, `package.json`, `package-lock.json`, `vite.config.ts`, `vitest.server.config.ts`, `tsconfig*.json`, `eslint.config.js`, `vercel.json`, `docker-compose.yml`, `.github/**`, `README.md`, `AGENTS.md`.
- `.env` (nunca abra, copie nem cite).
- Contêineres: nada de `docker compose down`, `docker stop` ou `docker rm`.
- Portas e bancos dos outros papéis. Produção, Vercel, TiDB Cloud e a ViaCEP real.
- Não instale pacote nem rode `npx playwright install`.

## Passos

### Passo 1. Preparação
```
export RASCUNHO=<valor informado>; cd /home/user/Glam
git status --short | head -60
docker compose ps
curl -s -o /dev/null http://127.0.0.1:3001/ && echo "3001 OCUPADA" || echo "3001 livre"
curl -s -o /dev/null http://localhost:4173/ && echo "4173 OCUPADA" || echo "4173 livre"
```
1. `docker compose ps` precisa mostrar `mysql` (healthy) e `tidb` de pé. Se faltar algum, rode `docker compose --profile tidb up -d` (sobe o que falta e não derruba nada) e espere uns 30 s. Se o comando falhar porque as portas ainda estão com os contêineres antigos do Orquestrador (`glam-mysql`, `glam-tidb`), pare e avise o Orquestrador.
2. Porta ocupada por algo que você não iniciou: não derrube; avise o Orquestrador.
3. Salve o `qa-banco.cjs` e o `qa-e2e.cjs` do fim deste brief em `$RASCUNHO/`, sem mudar nada, e confira: `node --check "$RASCUNHO/qa-banco.cjs" && node --check "$RASCUNHO/qa-e2e.cjs" && echo "scripts ok"`.

### Passo 2. Qualidade (A1, D20)
```
npm run lint      > "$RASCUNHO/lint.log" 2>&1;      echo "lint exit=$?"
npm run typecheck > "$RASCUNHO/typecheck.log" 2>&1; echo "typecheck exit=$?"
npm test          > "$RASCUNHO/test.log" 2>&1;      echo "test exit=$?"
npm run build     > "$RASCUNHO/build.log" 2>&1;     echo "build exit=$?"
grep -c "server/" "$RASCUNHO/test.log"
```
Anote o código de saída de cada um; no `npm test`, "Test Files N passed" e "Tests N passed" (e quantos falharam ou foram pulados); no lint, erros e avisos; no build, os tamanhos de JS, CSS e fontes que o Vite imprime. O `grep` precisa dar 0: o `npm test` não roda teste do servidor nem usa banco (D20). Se o build falhar, os Passos 6 e 8 ficam "não executado", com o motivo.

### Passo 3. Suíte de integração (A2 e, por ela, A3 a A14)
```
TEST_DATABASE_URL=mysql://root@127.0.0.1:3307/glam_qa_teste npm run test:api -- --reporter=verbose > "$RASCUNHO/api-mysql.log" 2>&1; echo "api mysql exit=$?"
TEST_DATABASE_URL=mysql://root@127.0.0.1:4000/glam_qa_teste npm run test:api -- --reporter=verbose > "$RASCUNHO/api-tidb.log" 2>&1; echo "api tidb exit=$?"
grep -rnE "\.(skip|only|todo)\(" server
```
1. Anote "Test Files" e "Tests" de cada banco. Os dois precisam passar, com o mesmo número de testes.
2. A busca de `skip`, `only` e `todo` não pode achar nada.
3. Monte a tabela critério para teste: para cada critério de A3 a A14 (e D4, D5, D6, D12 e D19), o arquivo e o nome do teste que o prova (use a tabela do relato do Tijolo e a seção "Testes de integração esperados" do `brief-backend.md`) e se ele aparece como passou nos dois logs (`--reporter=verbose` lista cada teste). Critério sem teste é falha.
4. A preparação da suíte espera até 60 s pela conexão (Etapa 3 do `brief-backend.md`). Se mesmo assim falhar ao conectar no TiDB, confira `docker compose ps` e rode de novo uma vez.

### Passo 4. Migrador pela linha de comando (A3, D4)
```
B=mysql://root@127.0.0.1:3307/glam_qa_cli_teste
S=$(node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))")
node "$RASCUNHO/qa-banco.cjs" recria "$B"
env -u VERCEL -u VERCEL_ENV DATABASE_URL="$B" DATABASE_ADMIN_URL="$B" APP_SECRET="$S" npm run db:migrate > "$RASCUNHO/migracao-1.log" 2>&1; echo "migracao 1 exit=$?"
env -u VERCEL -u VERCEL_ENV DATABASE_URL="$B" DATABASE_ADMIN_URL="$B" APP_SECRET="$S" npm run db:migrate > "$RASCUNHO/migracao-2.log" 2>&1; echo "migracao 2 exit=$?"
env -u VERCEL -u VERCEL_ENV DATABASE_URL="$B" DATABASE_ADMIN_URL="$B" APP_SECRET="$S" npx tsx server/db/migrate.ts status > "$RASCUNHO/migracao-status.log" 2>&1; echo "status exit=$?"
node "$RASCUNHO/qa-banco.cjs" sql "$B" "SELECT versao, LENGTH(checksum) AS tamanho FROM migracoes ORDER BY versao"
node "$RASCUNHO/qa-banco.cjs" sql "$B" "UPDATE migracoes SET checksum = REPEAT('0', 64) WHERE versao LIKE '0001%'"
env -u VERCEL -u VERCEL_ENV DATABASE_URL="$B" DATABASE_ADMIN_URL="$B" APP_SECRET="$S" npm run db:migrate > "$RASCUNHO/migracao-adulterada.log" 2>&1; echo "migracao adulterada exit=$?"
node "$RASCUNHO/qa-banco.cjs" sql "$B" "SELECT COUNT(*) AS n FROM migracoes"
node "$RASCUNHO/qa-banco.cjs" apaga "$B"
env -u VERCEL VERCEL_ENV=preview DATABASE_URL=mysql://u:p@db.exemplo.invalid:3306/x DATABASE_ADMIN_URL=mysql://u:p@db.exemplo.invalid:3306/x npm run db:migrate:vercel > "$RASCUNHO/vercel-build-preview.log" 2>&1; echo "vercel-build preview exit=$?"
env -u VERCEL -u TIDB_HOST -u TIDB_PORT -u TIDB_USER -u TIDB_PASSWORD -u TIDB_DATABASE VERCEL_ENV=production DATABASE_URL= DATABASE_ADMIN_URL= npm run db:migrate:vercel > "$RASCUNHO/vercel-build-producao.log" 2>&1; echo "vercel-build produção sem conexão exit=$?"
env -u VERCEL -u VERCEL_ENV DATABASE_URL=mysql://u:p@db.exemplo.invalid:3306/x DATABASE_ADMIN_URL=mysql://u:p@db.exemplo.invalid:3306/x npm run db:migrate > "$RASCUNHO/migracao-remota.log" 2>&1; echo "up remoto exit=$?"
grep -c -- "--confirmar-remoto" "$RASCUNHO/migracao-remota.log"
grep -c "u:p\|db\.exemplo\.invalid" "$RASCUNHO"/vercel-build-*.log "$RASCUNHO/migracao-remota.log"
```
Esperado:
1. Primeira migração: exit 0 e o log cita 0001 e 0002. Segunda: exit 0 e não aplica nada. `status`: as duas aplicadas, nenhuma pendente. Tabela `migracoes` com 2 linhas e checksum de 64 caracteres.
2. Checksum da 0001 adulterado no seu banco: exit diferente de 0, mensagem citando a versão 0001, e a tabela continua com 2 linhas (nada aplicado). Isso simula "alterar um byte de 0001" de A3 sem tocar no arquivo do repositório; a suíte de integração cobre o arquivo de verdade numa cópia temporária.
3. `vercel-build` em preview: exit 0, registra que pulou e não tenta conectar. Em produção sem conexão: exit diferente de 0, citando só nomes de variáveis.
4. `up` contra host remoto: exit diferente de 0 citando `--confirmar-remoto` (contagem 1 ou mais), antes de qualquer conexão.
5. Nenhuma saída mostra usuário, senha ou host (contagem 0 em todos).
6. O migrador precisar ou não de `APP_SECRET` é ponto a confirmar do `brief-backend.md`; o valor aleatório acima só evita que o `.env` decida por você.

### Passo 5. Dependências (D21)
```
npm audit --omit=dev --audit-level=high > "$RASCUNHO/audit.log" 2>&1; echo "audit exit=$?"
```
Esperado: exit 0. Sem acesso ao registro de pacotes: "não executado", com a mensagem.

### Passo 6. Build sem dados nem fontes de fora (A17, D16, D19)
```
grep -c "Especialista em cortes e colora" dist/assets/*.js
grep -rlE "fonts\.googleapis\.com|fonts\.gstatic\.com" dist
ls dist/assets/*.woff2 | wc -l
grep -nP "<script(?![^>]*\bsrc=)[^>]*>" dist/index.html
grep -n "<style\| style=" dist/index.html
```
Esperado: 0 em cada arquivo JS (a bio de um profissional de `src/data/professionals.ts` não entra no bundle; no build de antes da missão a contagem era 1); nenhum arquivo com Google Fonts; pelo menos um `.woff2`; nenhum script nem estilo inline no `dist/index.html` (a CSP de D15 bloquearia).

### Passo 7. Textos e segredos (A19)
Zero linhas = passou. `LC_ALL=C.UTF-8` por causa dos acentos; o `.env` local nunca entra nas buscas.
```
LC_ALL=C.UTF-8 grep -rnP "[\x{2013}\x{2014}]" src server api scripts db index.html README.md vercel.json docker-compose.yml .env.example .github
LC_ALL=C.UTF-8 grep -rniE "cla[u]de|anthrop[i]c|chat[g]pt|open[a]i|gemin[i]|copilo[t]|co-authored|generated wit[h]|\bopu[s]\b|\bsonne[t]\b|\bhaik[u]\b" src server api scripts db index.html README.md package.json vercel.json docker-compose.yml .env.example .github
LC_ALL=C.UTF-8 grep -rn "neste navegador\|ainda não há servidor\|não existe servidor\|sem servidor" src README.md | grep -v "\.test\.tsx\?:"
grep -rn "dangerouslySetInnerHTML\|innerHTML\|eval(" src
grep -rn "console\.log" src server api | grep -v "\.test\.tsx\?:"
grep -rnE "mysql://[^@[:space:]\"']+:[^@[:space:]\"']+@" --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git --exclude=.env . | grep -v "u%40x:s%40nha\|u:p@db.exemplo.invalid"
grep -rnI "BEGIN [A-Z ]*PRIVATE KEY\|BEGIN CERTIFICATE" --exclude-dir=node_modules --exclude-dir=.git --exclude=.env .
git check-ignore -q .env && echo ".env ignorado pelo git" || echo ".env NÃO está ignorado"
git diff -U0 -- '*.css' ':!src/styles/tokens.css' | grep -E "^\+[^+]" | grep -E "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\("
git ls-files --others --exclude-standard -- '*.css'
```
Sobre os resultados: os colchetes da busca de nomes de ferramenta são de propósito (o brief não pode conter os nomes). Os testes podem citar os textos antigos para provar que sumiram (por isso o filtro de `.test.`). No `console.log`, só pode sobrar o log JSON de D13 e a linha de endereço do `server/dev.ts`. Na busca de `mysql://` com senha, só podem sobrar as duas URLs fictícias do `brief-backend.md` (já excluídas). A penúltima busca procura cor solta adicionada fora de `tokens.css`; a última lista CSS novo (se houver, procure cor solta nele também). Resultado em dúvida: relate arquivo, linha e trecho; não decida sozinho.

### Passo 8. Navegador (A15, A16, A18; D1, D4, D14, D15, D17, D18, D22, D23)
1. Confira de novo que as portas 3001 e 4173 estão livres (Passo 1) e que o `dist/` é o do Passo 2.
2. Rode, na raiz, com limite de tempo:
```
cd /home/user/Glam && timeout 1500 node "$RASCUNHO/qa-e2e.cjs" > "$RASCUNHO/e2e.log" 2>&1; echo "e2e exit=$?"
```
   Código de saída: 0, tudo passou; 1, alguma linha FALHOU ou houve ERRO NO SCRIPT; 2, `RASCUNHO` ausente; 124, tempo esgotado (relate "não executado: tempo esgotado" com as últimas linhas do log).
3. O que o script faz:
   - confere que `dist/index.html` existe e que 3001 e 4173 estão livres (ocupadas: para sem mexer em nada);
   - confere o `vercel.json` contra D1, D4 e D15 (`buildCommand`, reescrita de `/api` antes do fallback, fallback que não pega `/api/`, os sete cabeçalhos do site com os valores exatos, CSP fora de `/api/`, cache de `/assets`). Ele lê cada `source` como expressão regular: se uma dessas conferências falhar, leia o `vercel.json` e compare com D15 antes de relatar;
   - recria `glam_e2e_teste` (recusa o que não for loopback ou não terminar em `_teste`) e roda `npm run db:migrate` (log em `migracao-e2e.log`);
   - sobe a API com `npx tsx server/dev.ts` na porta 3001 (`API_PORT`; sem ela, a 3001 é a porta padrão de D23), com `APP_SECRET` aleatório a cada execução e nunca impresso (log em `api-e2e.log`), e o preview com `npx vite preview --port 4173 --strictPort`, que usa o proxy de `/api` (log em `preview-e2e.log`);
   - pelo proxy, confere `/api/saude` 200 com os seis cabeçalhos de D14 e sem `Access-Control-Allow-Origin`;
   - no Chromium, em cada largura (320, 768 e 1280 px), aplica os sete cabeçalhos de D15 a toda página (A18), simula a ViaCEP e bloqueia qualquer outra requisição externa, e percorre: chaves antigas do navegador apagadas ao abrir o site (D17); home, lista de barbeiros e perfil vindos da API; cadastro com o aviso novo (D22); cookie `glam_sessao` com `HttpOnly`, `SameSite=Strict` e `Path=/`, invisível ao JavaScript (A12, modo local); Sair; Entrar; reserva em domicílio com CEP; confirmação com o aviso novo; "Minha conta" com o nome do profissional; cancelar; reservar de novo o mesmo horário (A6); excluir a conta com a senha e ver "Sua conta foi excluída." (D17); a conta excluída não entra mais. Em cada tela: sem rolagem horizontal, um único `h1`, sem texto proibido (avisos antigos e travessão), sem violação de CSP e sem erro no console;
   - sessão expirada (D18): conta nova, reserva, sessões apagadas no banco e, ao cancelar, a tela vai para `/entrar` com "Sua sessão expirou. Entre de novo para continuar.";
   - sonda de CSP: um script inline injetado na página é bloqueado (prova que a CSP está valendo no teste);
   - API fora do ar (A16): derruba a API; home, categoria e perfil mostram a mensagem de erro (sem "Carregando" eterno e sem tela em branco); `/minha-conta` termina em `/entrar`; o login mostra um alerta de erro;
   - encerra tudo o que subiu e imprime o RESUMO.
4. Leia `$RASCUNHO/e2e.log`: cada linha começa com PASSOU ou FALHOU; o fim traz o RESUMO e a lista de falhas.
5. Falha de seletor (o script não achou um texto dos briefs, mas a tela mostra outro): abra a tela, confira o texto real e relate "achado: texto diferente do brief" com arquivo e linha do código. Não edite o produto nem o script para esconder a falha. Se precisar ajustar um seletor para continuar, copie o script para `$RASCUNHO/qa-e2e-ajustado.cjs`, ajuste lá e relate qual linha mudou.
6. `ERRO NO SCRIPT`: relate a mensagem exata e olhe `migracao-e2e.log`, `api-e2e.log` (a configuração inválida aparece só com nomes de variáveis, nunca valores) e `preview-e2e.log`. Rode o que der e marque o resto como "não executado".
7. Capturas: o script grava `erro-<largura>.png` e `erro-sessao.png` quando um fluxo é interrompido.
8. Repetições: só uma largura, `QA_LARGURAS=320 node "$RASCUNHO/qa-e2e.cjs"` (aceita lista, como `320,768`); sem a CSP, só para diagnóstico, `QA_CSP=nenhuma` (A18 só conta com a CSP ligada); outro banco local, `QA_URL_BANCO=mysql://...` (loopback e nome terminado em `_teste`).
9. Ao terminar: `ps -eo pid,cmd | grep -E "server/dev.ts|vite preview --port 4173" | grep -v grep` não mostra nada. Se sobrou processo que o script subiu, encerre só esse, pelo PID.

### Passo 9. Log da API sem dado pessoal (A8, A19, D13)
```
L="$RASCUNHO/api-e2e.log"
wc -l < "$L"
grep -c "qa-e2e-" "$L"
grep -c "Vento7Mar2026" "$L"
grep -c "52998224725\|529\.982\.247-25" "$L"
grep -c "glam_sessao" "$L"
grep -c "01001000\|01001-000\|Praça da Sé" "$L"
grep -cE "\?[a-z]+=" "$L"
head -5 "$L"
```
Esperado: 0 em todas as contagens (e-mail, senha, CPF, cookie, endereço, query string). As primeiras linhas são a do endereço local e linhas JSON no formato de D13 (método, rota sem query string, status, duração, id).

### Passo 10. Limpeza
```
node "$RASCUNHO/qa-banco.cjs" apaga mysql://root@127.0.0.1:3307/glam_qa_teste
node "$RASCUNHO/qa-banco.cjs" apaga mysql://root@127.0.0.1:4000/glam_qa_teste
node "$RASCUNHO/qa-banco.cjs" apaga mysql://root@127.0.0.1:3307/glam_qa_migracao_teste
node "$RASCUNHO/qa-banco.cjs" apaga mysql://root@127.0.0.1:4000/glam_qa_migracao_teste
curl -s -o /dev/null http://127.0.0.1:3001/ && echo "3001 AINDA ABERTA" || echo "3001 livre"
curl -s -o /dev/null http://localhost:4173/ && echo "4173 AINDA ABERTA" || echo "4173 livre"
```
Se o E2E passou, apague também o banco dele: `node "$RASCUNHO/qa-banco.cjs" apaga mysql://root@127.0.0.1:3307/glam_e2e_teste`. Se falhou, deixe `glam_e2e_teste` para o Orquestrador olhar e diga isso no relato.

## Critérios de aceite (observáveis)
- [ ] A1: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` com código de saída 0; contagens anotadas; `npm test` sem teste do servidor.
- [ ] A2: `npm run test:api` passa no MySQL (3307) e no TiDB (4000), com o mesmo número de testes; nenhum `skip`, `only` ou `todo`; tabela critério para teste preenchida de A3 a A14.
- [ ] A3 e D4 pela linha de comando: a primeira migração aplica 0001 e 0002, a segunda não aplica nada, o checksum adulterado para com erro sem aplicar nada; `vercel-build` pula em preview com 0 e falha em produção sem conexão citando nomes; host remoto exige `--confirmar-remoto`.
- [ ] A15: todas as linhas do fluxo passaram nas três larguras (cadastro, sair, entrar, reserva em casa, "Minha conta", cancelar, reservar de novo, excluir a conta, sem erro no console e sem rolagem horizontal).
- [ ] A16: as linhas "A16" do E2E passaram.
- [ ] A17: contagens do Passo 6 como esperado.
- [ ] A18: "sem violação de CSP" passou em todas as telas, "a CSP de D15 está valendo no teste" passou e as conferências do `vercel.json` passaram.
- [ ] A19: Passos 7 e 9 sem resultado indevido; "sem texto proibido" passou em todas as telas.
- [ ] D17, D18 e D22: as linhas de chaves antigas apagadas, sessão expirada e avisos novos passaram.
- [ ] Portas 3001 e 4173 livres no fim; bancos do QA apagados (menos `glam_e2e_teste` se o E2E falhou).

## Comandos de validação
Os dos Passos 1 a 10, na raiz `/home/user/Glam`. Não existem outros.

## Regras de segurança
- Valem `docs/harness/REGRAS.md` inteiro e `docs/harness/FLUXO.md`.
- Nada de segredo, token, `.env` ou credencial em código, log ou relato. As contas do E2E são fictícias (`qa-e2e-<largura>@exemplo.com` e `qa-e2e-sessao@exemplo.com`, senha `Vento7Mar2026`, CPF de exemplo válido `52998224725`); o `APP_SECRET` do E2E é aleatório a cada execução e nunca impresso.
- Testes nunca usam o site de produção nem rede real (a ViaCEP é simulada; o resto é bloqueado).
- Não fazer commit, push nem deploy. Não derrubar processo nem contêiner que você não iniciou.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA em relato, log ou script (a busca usa colchetes de propósito).
- Não corrigir código de produto: o achado volta ao Orquestrador com arquivo, linha, passo para reproduzir, esperado e obtido.

## Formato do relato de volta
Em português, nesta ordem:
1. **Veredito:** apto | apto com ressalvas | não apto. Se "não apto", diga exatamente o que bloqueia a publicação.
2. **Passou:** lista curta com contagens (lint, tipos, testes do front "Tests N passed", build, integração no MySQL e no TiDB "Tests N passed", migrador, audit, E2E "N passaram, M falharam").
3. **Falhou:** cada item com arquivo e linha (quando houver), passo para reproduzir, esperado e obtido, e a largura (320, 768 ou 1280 px).
4. **Não executado:** cada item com o motivo.
5. **Tabela critério para teste** (A1 a A19): passou, falhou ou não executado, com o teste ou o passo que prova.
6. **Riscos:** o que o QA não conseguiu provar (o que só um deploy de preview autorizado mostra: `c.req.url` com `https://` na Vercel, o padrão `/((?!api/).*)`, `@node-rs/argon2` nativo; navegadores além do Chromium; contraste AA; leitor de tela).
7. Caminhos dos logs e capturas em `$RASCUNHO/`.
Nunca diga que passou sem ter executado.

## Arquivo de apoio (salvar em `$RASCUNHO/qa-banco.cjs`)
```js
// qa-banco.cjs: bancos descartáveis do QA no MySQL ou no TiDB local.
// Uso: node "$RASCUNHO/qa-banco.cjs" recria <url>          (apaga e cria vazio)
//      node "$RASCUNHO/qa-banco.cjs" apaga <url>
//      node "$RASCUNHO/qa-banco.cjs" sql <url> "<comando>"
// A URL precisa ser loopback e o banco terminar em _teste. Ex.: mysql://root@127.0.0.1:3307/glam_qa_cli_teste
'use strict';
const mysql = require('/home/user/Glam/node_modules/mysql2/promise');

const [acao, url, comando] = process.argv.slice(2);
(async () => {
  if (!['recria', 'apaga', 'sql'].includes(acao) || !url || (acao === 'sql' && !comando)) {
    console.log('uso: recria <url> | apaga <url> | sql <url> "<comando>"');
    process.exit(2);
  }
  const u = new URL(url);
  const banco = u.pathname.slice(1);
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!['127.0.0.1', 'localhost', '::1'].includes(host) || !/^[a-z0-9_]+_teste$/.test(banco)) {
    throw new Error('só banco em loopback com nome terminado em _teste');
  }
  const base = {
    host,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
  };
  if (acao === 'sql') {
    const c = await mysql.createConnection({ ...base, database: banco, dateStrings: true });
    const [r] = await c.query(comando);
    console.log(JSON.stringify(r));
    await c.end();
    return;
  }
  const c = await mysql.createConnection(base);
  await c.query(`DROP DATABASE IF EXISTS \`${banco}\``);
  if (acao === 'recria') await c.query(`CREATE DATABASE \`${banco}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await c.end();
  console.log(`${banco}: ${acao === 'recria' ? 'recriado' : 'apagado'}`);
})().catch((e) => {
  console.error(`erro: ${e.code || e.message}`);
  process.exit(1);
});
```

## Script E2E (salvar em `$RASCUNHO/qa-e2e.cjs`)
```js
// qa-e2e.cjs: E2E da missão backend-mysql (A15, A16, A18 e conferências de A11, A12, D1, D4, D14, D15, D17, D22 e D23).
// Rode na raiz do repositório, depois do build:  node "$RASCUNHO/qa-e2e.cjs"
'use strict';
const { spawn, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const mysql = require('/home/user/Glam/node_modules/mysql2/promise');

const RAIZ = '/home/user/Glam';
const RASCUNHO = process.env.RASCUNHO;
const URL_BANCO = process.env.QA_URL_BANCO || 'mysql://root@127.0.0.1:3307/glam_e2e_teste';
const LARGURAS = (process.env.QA_LARGURAS || '320,768,1280').split(',').map((v) => Number(v.trim()));
const COM_CSP = process.env.QA_CSP !== 'nenhuma';
const API = 'http://127.0.0.1:3001';
const SITE = 'http://localhost:4173';
const SENHA = 'Vento7Mar2026';
const CPF = '52998224725';
const HORARIO = { 320: '10:00', 768: '11:00', 1280: '12:00' };
const PROFISSIONAL = { id: 'cabeleireiro-lucas-oliveira', nome: 'Lucas Oliveira', servico: 'Corte masculino' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://viacep.com.br; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests";
const CABECALHOS_SITE = {
  'Content-Security-Policy': CSP,
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
const CABECALHOS_API = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin',
  'x-frame-options': 'DENY',
};
const PROIBIDOS = /neste navegador|ainda não há servidor|não existe servidor|sem servidor|[\u2013\u2014]/i;
// Segredo só desta execução (nunca impresso) e variáveis que não podem vir do ambiente de quem roda.
const SEGREDO = crypto.randomBytes(32).toString('base64url');
const SEM_HERANCA = ['VERCEL', 'VERCEL_ENV', 'PREVIEW_DATABASE_URL', 'TIDB_HOST', 'TIDB_PORT', 'TIDB_USER', 'TIDB_PASSWORD', 'TIDB_DATABASE'];
function ambiente(extras) {
  const env = { ...process.env, ...extras };
  for (const nome of SEM_HERANCA) delete env[nome];
  return env;
}
const VIACEP = { cep: '01001-000', logradouro: 'Praça da Sé', complemento: 'lado ímpar', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' };

let passou = 0;
const falhas = [];
const naoExecutados = [];
function ok(condicao, nome, detalhe) {
  if (condicao) {
    passou++;
    console.log(`PASSOU ${nome}`);
  } else {
    falhas.push(detalhe ? `${nome} (${detalhe})` : nome);
    console.log(`FALHOU ${nome}${detalhe ? ` :: ${detalhe}` : ''}`);
  }
  return Boolean(condicao);
}
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperar(fn, ms = 15000, passo = 250) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    try {
      if (await fn()) return true;
    } catch {
      // tenta de novo
    }
    await dormir(passo);
  }
  return false;
}
async function responde(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return r.status;
  } catch {
    return 0;
  }
}
const caminho = (page) => new URL(page.url()).pathname;

const filhos = [];
function iniciar(nome, comando, args, env) {
  const log = fs.openSync(path.join(RASCUNHO, `${nome}.log`), 'w');
  const filho = spawn(comando, args, { cwd: RAIZ, env: ambiente(env), stdio: ['ignore', log, log], detached: true });
  filhos.push(filho);
  return filho;
}
function encerrar(filho) {
  if (!filho || filho.exitCode !== null) return;
  try {
    process.kill(-filho.pid, 'SIGTERM');
  } catch {
    // já saiu
  }
}

async function conectar(comBanco) {
  const u = new URL(URL_BANCO);
  const banco = u.pathname.slice(1);
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!['127.0.0.1', 'localhost', '::1'].includes(host) || !/^[a-z0-9_]+_teste$/.test(banco)) {
    throw new Error('QA_URL_BANCO precisa ser loopback, com banco terminado em _teste');
  }
  const conexao = await mysql.createConnection({
    host,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    ...(comBanco ? { database: banco } : {}),
  });
  return { conexao, banco };
}

async function prepararBanco() {
  const { conexao, banco } = await conectar(false);
  await conexao.query(`DROP DATABASE IF EXISTS \`${banco}\``);
  await conexao.query(`CREATE DATABASE \`${banco}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await conexao.end();
  const mig = spawnSync('npm', ['run', 'db:migrate'], {
    cwd: RAIZ,
    env: ambiente({ DATABASE_URL: URL_BANCO, DATABASE_ADMIN_URL: URL_BANCO, APP_SECRET: SEGREDO }),
    encoding: 'utf8',
  });
  fs.writeFileSync(path.join(RASCUNHO, 'migracao-e2e.log'), `${mig.stdout}\n${mig.stderr}`);
  if (mig.status !== 0) throw new Error(`npm run db:migrate saiu com ${mig.status} (veja migracao-e2e.log)`);
}

function conferirVercelJson() {
  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8'));
  } catch (e) {
    ok(false, 'vercel.json legível', e.message);
    return;
  }
  const casa = (source, rota) => {
    try {
      return new RegExp(`^${source}$`).test(rota);
    } catch {
      return false;
    }
  };
  ok(cfg.buildCommand === 'npm run build && npm run db:migrate:vercel', 'vercel.json buildCommand (D4)', String(cfg.buildCommand));
  const rewrites = cfg.rewrites || [];
  const iApi = rewrites.findIndex((r) => r.destination === '/api' && casa(r.source, '/api/saude'));
  const iSpa = rewrites.findIndex((r) => r.destination === '/index.html');
  ok(iApi !== -1 && iSpa !== -1 && iApi < iSpa, 'vercel.json: reescrita de /api antes do fallback do SPA (D1)');
  ok(iSpa !== -1 && !casa(rewrites[iSpa].source, '/api/saude') && casa(rewrites[iSpa].source, '/profissionais/barbeiro'), 'vercel.json: fallback do SPA não pega /api/ (D1)');
  const blocos = cfg.headers || [];
  const doSite = blocos.filter((b) => casa(b.source, '/') && casa(b.source, '/profissionais/barbeiro'));
  const pegaApi = blocos.some((b) => casa(b.source, '/api/saude') && (b.headers || []).some((h) => h.key.toLowerCase() === 'content-security-policy'));
  ok(!pegaApi, 'vercel.json: CSP do site não vale para /api/ (D15)');
  for (const [chave, valor] of Object.entries(CABECALHOS_SITE)) {
    const achado = doSite.flatMap((b) => b.headers || []).find((h) => h.key.toLowerCase() === chave.toLowerCase());
    ok(achado && achado.value === valor, `vercel.json: ${chave} igual a D15`, achado ? achado.value : 'ausente');
  }
  const assets = blocos
    .filter((b) => casa(b.source, '/assets/index-abc.js'))
    .flatMap((b) => b.headers || [])
    .find((h) => h.key.toLowerCase() === 'cache-control');
  ok(assets && assets.value === 'public, max-age=31536000, immutable', 'vercel.json: cache de /assets (D15)', assets ? assets.value : 'ausente');
}

async function novaPagina(browser, largura, registro) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: 900 } });
  await ctx.addInitScript(() => {
    window.__violacoes = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__violacoes.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  const extras = Object.fromEntries(Object.entries(CABECALHOS_SITE).map(([k, v]) => [k.toLowerCase(), v]));
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.hostname === 'viacep.com.br') {
      registro.viacep++;
      return route.fulfill({
        status: 200,
        contentType: 'application/json; charset=utf-8',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(VIACEP),
      });
    }
    if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
      registro.externas.push(req.url());
      return route.abort();
    }
    if (COM_CSP && req.resourceType() === 'document') {
      const resposta = await route.fetch();
      return route.fulfill({ response: resposta, headers: { ...resposta.headers(), ...extras } });
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') registro.console.push(m.text());
  });
  page.on('pageerror', (e) => registro.console.push(`pageerror: ${e.message}`));
  return { ctx, page };
}

async function conferirTela(page, registro, rotulo) {
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  const info = await page.evaluate(() => ({
    rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    h1: document.querySelectorAll('h1').length,
    texto: document.body.innerText,
    violacoes: window.__violacoes || [],
  }));
  ok(info.rolagem <= 0, `${rotulo}: sem rolagem horizontal`, `sobra de ${info.rolagem}px`);
  ok(info.h1 === 1, `${rotulo}: um único h1`, `${info.h1} h1`);
  const proibido = info.texto.match(PROIBIDOS);
  ok(!proibido, `${rotulo}: sem texto proibido`, proibido ? proibido[0] : '');
  ok(info.violacoes.length === 0, `${rotulo}: sem violação de CSP`, info.violacoes.join(' | '));
  ok(registro.console.length === 0, `${rotulo}: sem erro no console`, registro.console.join(' | ').slice(0, 300));
  registro.console.length = 0;
}

// Ajuste do QA (Passo 8.5): nos rádios em pílula o input fica invisível dentro do rótulo
// (opacity 0 e pointer-events none) e o check() normal do Playwright espera o input receber o
// clique até esgotar o tempo. A pessoa clica no rótulo; aqui o clique vai no mesmo ponto
// (force) e o Playwright ainda confere que o rádio ficou marcado. O motivo da recusa do
// check() normal é registrado uma vez no log, como DIAGNÓSTICO.
let motivoRadio = null;
async function marcarRadio(locator) {
  if (motivoRadio === null) {
    try {
      await locator.check({ timeout: 3000 });
      motivoRadio = '';
      console.log('DIAGNÓSTICO check() sem force funcionou');
      return;
    } catch (e) {
      const linhas = String(e && e.message ? e.message : e).split('\n').map((l) => l.trim());
      motivoRadio = [...new Set(linhas.filter((l) => /intercepts|not visible|not enabled|not stable|Timeout/.test(l)))].slice(0, 4).join(' | ');
      console.log(`DIAGNÓSTICO check() sem force recusado: ${motivoRadio}`);
    }
  }
  await locator.check({ force: true });
}

async function reservar(page, registro, p, horario, rotuloDia) {
  await page.goto(`${SITE}/reservar/${PROFISSIONAL.id}`);
  await page.getByRole('heading', { name: `Reservar com ${PROFISSIONAL.nome}`, level: 1 }).waitFor({ timeout: 20000 });
  await marcarRadio(page.getByRole('radio', { name: PROFISSIONAL.servico, exact: true }));
  let rotulo = rotuloDia;
  if (!rotulo) {
    const dias = page.locator('.calendar__day:not([disabled])');
    if ((await dias.count()) < 2) await page.getByRole('button', { name: 'Próximo mês' }).click();
    const alvo = (await dias.count()) >= 2 ? dias.nth(1) : dias.first();
    rotulo = await alvo.getAttribute('aria-label');
  }
  for (let i = 0; i < 2 && (await page.getByRole('button', { name: rotulo, exact: true }).count()) === 0; i++) {
    await page.getByRole('button', { name: 'Próximo mês' }).click();
  }
  await page.getByRole('button', { name: rotulo, exact: true }).click();
  const radioHora = page.getByRole('radio', { name: horario, exact: true });
  const livre = await esperar(async () => (await radioHora.count()) > 0 && (await radioHora.isEnabled()));
  ok(livre, `${p} horário ${horario} livre em ${rotulo}`);
  if (!livre) return { rotulo, id: null };
  await marcarRadio(radioHora);
  await marcarRadio(page.getByRole('radio', { name: 'Na sua casa', exact: true }));
  await page.fill('#reserva-cep', '01001000');
  await page.getByRole('button', { name: 'Buscar CEP' }).click();
  const preencheu = await esperar(async () => (await page.inputValue('#reserva-logradouro')) === 'Praça da Sé', 10000);
  ok(preencheu, `${p} ViaCEP simulada preencheu o endereço (connect-src da CSP)`);
  if (!preencheu) {
    await page.fill('#reserva-logradouro', 'Praça da Sé');
    await page.fill('#reserva-bairro', 'Sé');
    await page.fill('#reserva-cidade', 'São Paulo');
    await page.fill('#reserva-uf', 'SP');
  }
  await page.fill('#reserva-numero', '100');
  await conferirTela(page, registro, `${p} reservar`);
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  const foi = await esperar(async () => /^\/agendamento\/[0-9a-f-]{36}$/.test(caminho(page)), 20000);
  ok(foi, `${p} reserva confirmada, com id UUID no endereço`, caminho(page));
  if (!foi) return { rotulo, id: null };
  await page.getByRole('heading', { name: 'Agendamento confirmado', level: 1 }).waitFor({ timeout: 15000 });
  return { rotulo, id: caminho(page).split('/').pop() };
}

async function fluxo(browser, largura) {
  const registro = { console: [], externas: [], viacep: 0 };
  const { ctx, page } = await novaPagina(browser, largura, registro);
  const p = `[${largura}px]`;
  const email = `qa-e2e-${largura}@exemplo.com`;
  const horario = HORARIO[largura] || '13:00';
  try {
    // D17: os dados da demonstração antiga somem ao abrir o site.
    await page.goto(`${SITE}/quem-somos`);
    await page.evaluate(() => {
      localStorage.setItem('glam:users', '[]');
      localStorage.setItem('glam:session', '"x"');
      localStorage.setItem('glam:bookings', '[]');
    });
    await page.reload();
    await page.locator('h1').first().waitFor({ timeout: 15000 });
    const restantes = await page.evaluate(() => ['glam:users', 'glam:session', 'glam:bookings'].filter((k) => localStorage.getItem(k) !== null));
    ok(restantes.length === 0, `${p} chaves antigas do navegador apagadas (D17)`, restantes.join(', '));
    await conferirTela(page, registro, `${p} quem somos`);

    // Telas públicas com dados da API.
    await page.goto(`${SITE}/`);
    ok(await esperar(async () => (await page.getByText('Carregando profissionais...').count()) === 0, 20000), `${p} home carregou os destaques`);
    ok((await page.getByText('Não foi possível carregar').count()) === 0, `${p} home sem mensagem de erro`);
    await conferirTela(page, registro, `${p} home`);
    await page.goto(`${SITE}/profissionais/barbeiro`);
    ok(await esperar(async () => (await page.getByText('Carregando profissionais...').count()) === 0, 20000), `${p} lista de barbeiros carregou`);
    ok((await page.getByText('Não foi possível carregar').count()) === 0, `${p} lista sem mensagem de erro`);
    await conferirTela(page, registro, `${p} barbeiros`);
    await page.goto(`${SITE}/profissional/${PROFISSIONAL.id}`);
    ok(await esperar(async () => (await page.getByRole('heading', { name: PROFISSIONAL.nome, level: 1 }).count()) > 0, 20000), `${p} perfil carregou`);
    await conferirTela(page, registro, `${p} perfil`);

    // Criar conta.
    await page.goto(`${SITE}/criar-conta`);
    const textoCadastro = await page.locator('main').innerText();
    ok(/servidor da Glam/.test(textoCadastro) && /criptografia/.test(textoCadastro), `${p} aviso do cadastro com o texto novo (D22)`);
    await page.fill('#cadastro-nome', 'Teste');
    await page.fill('#cadastro-sobrenome', 'QA');
    await page.fill('#cadastro-nascimento', '2000-06-15');
    await page.fill('#cadastro-celular', '11912345678');
    await page.fill('#cadastro-cpf', CPF);
    await page.fill('#cadastro-email', email);
    await page.fill('#cadastro-email-confirmacao', email);
    await page.fill('#cadastro-senha', SENHA);
    await page.fill('#cadastro-senha-confirmacao', SENHA);
    await conferirTela(page, registro, `${p} criar conta`);
    await page.getByRole('button', { name: 'Criar sua conta' }).click();
    ok(await esperar(async () => caminho(page) === '/minha-conta', 20000), `${p} cadastro leva a /minha-conta`);
    await page.getByRole('heading', { name: 'Minha conta', level: 1 }).waitFor({ timeout: 15000 });
    await conferirTela(page, registro, `${p} minha conta`);

    // Cookie de sessão (A12, modo local) e token fora do alcance do JavaScript.
    const cookies = await ctx.cookies(SITE);
    const sessao = cookies.find((c) => c.name === 'glam_sessao');
    ok(
      sessao && sessao.httpOnly && sessao.sameSite === 'Strict' && sessao.path === '/',
      `${p} cookie glam_sessao com HttpOnly, SameSite=Strict e Path=/`,
      sessao ? `httpOnly=${sessao.httpOnly} sameSite=${sessao.sameSite} path=${sessao.path}` : 'ausente',
    );
    const armazenado = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
    ok(!sessao || !armazenado.includes(sessao.value), `${p} token da sessão fora do localStorage e do sessionStorage`);
    ok(!(await page.evaluate(() => document.cookie)).includes('glam_sessao'), `${p} cookie de sessão invisível para o JavaScript`);

    // Sair e entrar.
    await page.getByRole('button', { name: 'Sair' }).click();
    ok(await esperar(async () => caminho(page) === '/'), `${p} Sair leva à home`);
    ok(await esperar(async () => (await page.getByRole('link', { name: 'Entrar', includeHidden: true }).count()) > 0), `${p} depois de sair o topo oferece Entrar`);
    await page.goto(`${SITE}/entrar`);
    ok(/servidor da Glam/.test(await page.locator('main').innerText()), `${p} aviso do login com o texto novo (D22)`);
    await page.fill('#login-email', email);
    await page.fill('#login-senha', SENHA);
    await conferirTela(page, registro, `${p} entrar`);
    await page.getByRole('button', { name: 'Fazer login' }).click();
    ok(await esperar(async () => caminho(page) === '/minha-conta', 20000), `${p} login leva a /minha-conta`);

    // Reservar em casa.
    const primeira = await reservar(page, registro, p, horario, null);
    if (primeira.id) {
      ok(/servidor da Glam/.test(await page.locator('main').innerText()), `${p} aviso da confirmação com o texto novo (D22)`);
      await conferirTela(page, registro, `${p} confirmação`);

      // Ver em Minha conta e cancelar.
      await page.goto(`${SITE}/minha-conta`);
      ok(await esperar(async () => (await page.getByText(PROFISSIONAL.nome, { exact: true }).count()) > 0, 20000), `${p} Minha conta lista a reserva com o nome do profissional`);
      await page.getByRole('button', { name: new RegExp(`^Cancelar agendamento com ${PROFISSIONAL.nome}`) }).first().click();
      await page.getByRole('button', { name: 'Sim, cancelar' }).click();
      ok(await esperar(async () => (await page.getByText('Cancelado', { exact: true }).count()) > 0), `${p} cancelamento aparece no histórico`);
      await conferirTela(page, registro, `${p} minha conta depois de cancelar`);

      // Reservar de novo o mesmo horário (A6 no navegador).
      const segunda = await reservar(page, registro, p, horario, primeira.rotulo);
      ok(segunda.id && segunda.id !== primeira.id, `${p} mesmo horário reservado de novo depois do cancelamento`);
    }

    // Excluir a conta (D17, A14 no navegador).
    await page.goto(`${SITE}/minha-conta`);
    await page.getByLabel('Confirme com sua senha').fill(SENHA);
    await conferirTela(page, registro, `${p} minha conta antes de excluir`);
    await page.getByRole('button', { name: 'Excluir minha conta' }).click();
    ok(await esperar(async () => caminho(page) === '/', 20000), `${p} excluir conta leva à home`);
    ok(await esperar(async () => (await page.getByText('Sua conta foi excluída.').count()) > 0), `${p} aviso "Sua conta foi excluída."`);
    await conferirTela(page, registro, `${p} home depois de excluir`);
    ok(registro.externas.length === 0, `${p} nenhuma requisição externa além da ViaCEP simulada`, registro.externas.join(', '));

    // Extra, fora da contagem de console: a conta excluída não entra mais (o 401 gera erro de recurso no console).
    await page.goto(`${SITE}/entrar`);
    await page.fill('#login-email', email);
    await page.fill('#login-senha', SENHA);
    await page.getByRole('button', { name: 'Fazer login' }).click();
    ok(await esperar(async () => (await page.getByText('E-mail ou senha incorretos.').count()) > 0), `${p} conta excluída não entra mais`);
    registro.console.length = 0;
  } catch (erro) {
    ok(false, `${p} fluxo interrompido`, erro && erro.message ? erro.message.split('\n')[0] : String(erro));
    await page.screenshot({ path: path.join(RASCUNHO, `erro-${largura}.png`), fullPage: true }).catch(() => {});
  } finally {
    await ctx.close();
  }
}

// D18 de ponta a ponta: a sessão some no servidor e a próxima chamada (401) leva a /entrar com o aviso.
async function sessaoExpirada(browser) {
  const registro = { console: [], externas: [], viacep: 0 };
  const { ctx, page } = await novaPagina(browser, 1280, registro);
  const p = '[sessão expirada]';
  const email = 'qa-e2e-sessao@exemplo.com';
  try {
    await page.goto(`${SITE}/criar-conta`);
    await page.fill('#cadastro-nome', 'Sessao');
    await page.fill('#cadastro-sobrenome', 'QA');
    await page.fill('#cadastro-nascimento', '1995-03-20');
    await page.fill('#cadastro-celular', '11912345678');
    await page.fill('#cadastro-cpf', CPF);
    await page.fill('#cadastro-email', email);
    await page.fill('#cadastro-email-confirmacao', email);
    await page.fill('#cadastro-senha', SENHA);
    await page.fill('#cadastro-senha-confirmacao', SENHA);
    await page.getByRole('button', { name: 'Criar sua conta' }).click();
    if (!ok(await esperar(async () => caminho(page) === '/minha-conta', 20000), `${p} cadastro leva a /minha-conta`)) return;
    const reserva = await reservar(page, registro, p, '14:00', null);
    if (!reserva.id) return;
    await page.goto(`${SITE}/minha-conta`);
    await esperar(async () => (await page.getByText(PROFISSIONAL.nome, { exact: true }).count()) > 0, 20000);
    const { conexao } = await conectar(true);
    await conexao.query('DELETE FROM sessoes');
    await conexao.end();
    await page.getByRole('button', { name: new RegExp(`^Cancelar agendamento com ${PROFISSIONAL.nome}`) }).first().click();
    await page.getByRole('button', { name: 'Sim, cancelar' }).click();
    ok(await esperar(async () => caminho(page) === '/entrar', 20000), `${p} 401 da API leva a /entrar (D18)`, caminho(page));
    ok(
      await esperar(async () => (await page.getByText('Sua sessão expirou. Entre de novo para continuar.').count()) > 0),
      `${p} aviso "Sua sessão expirou. Entre de novo para continuar."`,
    );
  } catch (erro) {
    ok(false, `${p} fluxo interrompido`, erro && erro.message ? erro.message.split('\n')[0] : String(erro));
    await page.screenshot({ path: path.join(RASCUNHO, 'erro-sessao.png'), fullPage: true }).catch(() => {});
  } finally {
    await ctx.close();
  }
}

async function sondaCsp(browser) {
  if (!COM_CSP) {
    naoExecutados.push('sonda de CSP (QA_CSP=nenhuma)');
    return;
  }
  const registro = { console: [], externas: [], viacep: 0 };
  const { ctx, page } = await novaPagina(browser, 1280, registro);
  await page.goto(`${SITE}/`);
  const resultado = await page.evaluate(async () => {
    const s = document.createElement('script');
    s.textContent = 'window.__inline = 1';
    document.head.appendChild(s);
    await new Promise((r) => setTimeout(r, 300));
    return { rodou: window.__inline === 1, violacoes: window.__violacoes.length };
  });
  ok(!resultado.rodou && resultado.violacoes > 0, 'a CSP de D15 está valendo no teste (script inline bloqueado)');
  await ctx.close();
}

async function apiForaDoAr(browser, api) {
  encerrar(api);
  ok(await esperar(async () => (await responde(`${API}/api/saude`)) === 0, 10000), 'A16: API encerrada para o teste');
  const registro = { console: [], externas: [], viacep: 0 };
  const { ctx, page } = await novaPagina(browser, 1280, registro);
  const casos = [
    ['/', 'Não foi possível carregar os profissionais'],
    ['/profissionais/barbeiro', 'Não foi possível carregar os profissionais'],
    ['/profissional/cabeleireiro-ana-silva', 'Não foi possível carregar este perfil'],
  ];
  for (const [rota, texto] of casos) {
    await page.goto(`${SITE}${rota}`);
    const mostrou = await esperar(async () => (await page.getByText(texto).count()) > 0, 25000);
    const preso = await page.getByText(/^Carregando/).count();
    ok(mostrou && preso === 0, `A16 ${rota}: mostra o erro e não fica em Carregando`);
    ok((await page.locator('main').innerText()).trim().length > 0, `A16 ${rota}: tela não fica em branco`);
  }
  await page.goto(`${SITE}/minha-conta`);
  ok(await esperar(async () => caminho(page) === '/entrar', 25000), 'A16 /minha-conta sem API termina em /entrar, sem Carregando eterno');
  await page.fill('#login-email', 'qa-e2e-320@exemplo.com');
  await page.fill('#login-senha', SENHA);
  await page.getByRole('button', { name: 'Fazer login' }).click();
  ok(await esperar(async () => (await page.getByRole('alert').count()) > 0, 25000), 'A16 login sem API mostra mensagem de erro');
  await ctx.close();
}

(async () => {
  if (!RASCUNHO || !fs.existsSync(RASCUNHO)) {
    console.log('ERRO NO SCRIPT: defina RASCUNHO com uma pasta que existe');
    process.exit(2);
  }
  let api;
  let browser;
  try {
    if (!fs.existsSync(path.join(RAIZ, 'dist', 'index.html'))) throw new Error('dist/index.html não existe: rode o build antes');
    if ((await responde(`${API}/api/saude`)) !== 0) throw new Error('porta 3001 ocupada: não derrube o que você não iniciou; avise o Orquestrador');
    if ((await responde(`${SITE}/`)) !== 0) throw new Error('porta 4173 ocupada: não derrube o que você não iniciou; avise o Orquestrador');
    conferirVercelJson();
    await prepararBanco();
    api = iniciar('api-e2e', 'npx', ['tsx', 'server/dev.ts'], {
      DATABASE_URL: URL_BANCO,
      APP_SECRET: SEGREDO,
      API_PORT: '3001',
    });
    if (!(await esperar(async () => (await responde(`${API}/api/saude`)) === 200, 60000, 500))) {
      throw new Error('a API não respondeu 200 em /api/saude (veja api-e2e.log)');
    }
    iniciar('preview-e2e', 'npx', ['vite', 'preview', '--port', '4173', '--strictPort'], {});
    if (!(await esperar(async () => (await responde(`${SITE}/`)) === 200, 60000, 500))) {
      throw new Error('o preview não subiu na porta 4173 (veja preview-e2e.log)');
    }
    const viaProxy = await fetch(`${SITE}/api/saude`);
    ok(viaProxy.status === 200, 'proxy do preview leva /api à API local (D23)', String(viaProxy.status));
    for (const [chave, valor] of Object.entries(CABECALHOS_API)) {
      ok(viaProxy.headers.get(chave) === valor, `cabeçalho ${chave} da API (D14)`, String(viaProxy.headers.get(chave)));
    }
    ok(!viaProxy.headers.has('access-control-allow-origin'), 'API sem Access-Control-Allow-Origin (A11)');
    browser = await chromium.launch();
    for (const largura of LARGURAS) await fluxo(browser, largura);
    await sessaoExpirada(browser);
    await sondaCsp(browser);
    await apiForaDoAr(browser, api);
  } catch (erro) {
    const msg = erro && erro.message ? erro.message : String(erro);
    console.log(`ERRO NO SCRIPT: ${msg}`);
    falhas.push(`erro no script: ${msg}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    for (const filho of filhos) encerrar(filho);
    await dormir(1500);
    console.log(`\nRESUMO: ${passou} passaram, ${falhas.length} falharam${naoExecutados.length ? `; não executado: ${naoExecutados.join('; ')}` : ''}`);
    for (const f of falhas) console.log(`  FALHOU ${f}`);
    process.exit(falhas.length ? 1 : 0);
  }
})();
```
