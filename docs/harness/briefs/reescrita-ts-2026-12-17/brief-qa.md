# Brief: QA, verificação final da reescrita
Para: QA
Objetivo: executar lint, tipos, testes e build, abrir o site construído em navegador headless nas larguras 320, 768 e 1280 px, conferir rolagem horizontal, erros de console, textos e cores proibidos e os fluxos principais, e entregar um veredito com evidência.
Por quê: o relato dos executores não é prova. O QA executa de verdade e diz o que passou, o que falhou e o que não pôde rodar, antes de o Orquestrador perguntar ao dono "pode publicar?".

**Rode só depois que os briefs A, B, C, D, backend e E (testes de página) estiverem entregues.** Se alguma página ainda for um esqueleto (um `<h1>` com o nome do arquivo, como `HomePage`), pare e avise o Orquestrador.

**Pastas de apoio (variáveis).** `RASCUNHO` (pasta de rascunho fora do repositório, onde ficam o script, os logs e as capturas) e `BASE_REF` (cópia de `src/` feita antes das fases F1 e F2) são informadas pelo Orquestrador na mensagem que delega este brief. Os caminhos reais não são escritos aqui de propósito (contêm o nome de uma ferramenta, proibido no repositório). Antes de tudo rode `export RASCUNHO=<valor informado>` e `export BASE_REF=<valor informado>` e confirme com `ls "$RASCUNHO"`. Se não vierem, ou a pasta não existir, pare e peça ao Orquestrador.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção) e `docs/harness/FLUXO.md`.
2. Este brief, até o fim.
3. Os arquivos da base compartilhada citados em "Contexto mínimo" (só leitura).

Se algo neste brief estiver ambíguo, ou pedir uma decisão que ele não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 4, 5 e 6. Plano: critérios C1 a C11 (todos). Você é o papel QA (`docs/harness/papeis/qa.md`): executa e relata; NÃO corrige código de produto, NÃO faz commit, push nem deploy, NÃO usa o site de produção como alvo.

## Pode tocar (caminhos exatos)
- Só arquivos de verificação FORA de `src/`, em `$RASCUNHO/` (pasta de rascunho): `qa-telas.js` (abaixo), logs e capturas de tela que você gerar.
- Nenhum arquivo do repositório. `dist/` é gerado pelo `npm run build` (já ignorado pelo git); fora isso, nada muda.

## Não tocar
- Todo o conteúdo de `src/`, `docs/`, `public/`, `index.html`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `vercel.json`, `.github/**`, `README.md`, `AGENTS.md`.
- Não rode `npx playwright install` nem instale pacote. O Playwright e o Chromium já estão instalados: `require('playwright')` funciona e `chromium.launch()` sem opções funciona.
- Não use o site de produção nem a ViaCEP real (o script abaixo simula a ViaCEP e bloqueia o resto da rede).

## Passos

### Passo 1. Qualidade (C1). Na raiz `/home/user/Glam`, uma por vez, guardando a saída em arquivo em `$RASCUNHO/`:
```
npm run lint      > $RASCUNHO/lint.log 2>&1;      echo "lint exit=$?"
npm run typecheck > $RASCUNHO/typecheck.log 2>&1; echo "typecheck exit=$?"
npm test          > $RASCUNHO/test.log 2>&1;      echo "test exit=$?"
npm run build     > $RASCUNHO/build.log 2>&1;     echo "build exit=$?"
```
Anote: código de saída de cada um; no `npm test`, a contagem "Test Files N passed" e "Tests N passed" (e quantos falharam ou foram pulados); no `lint`, número de erros e avisos; no `build`, o tamanho do JS e do CSS que o Vite imprime. Se `build` falhar, pare o Passo 3 (não há `dist/` novo) e relate como "não executado" com o motivo.

### Passo 2. Buscas no código (C11). Rode na raiz e anote cada resultado (zero linhas = passou). Use `LC_ALL=C.UTF-8` nas buscas com acento:
```
# travessão (em dash e en dash) em código e textos de src, no HTML e no README
LC_ALL=C.UTF-8 grep -rnP "[\x{2013}\x{2014}]" src index.html public README.md
# nome de ferramenta de IA e linha de autoria (colchetes de propósito: o brief não pode conter o nome)
LC_ALL=C.UTF-8 grep -rniE "cla[u]de|anthrop[i]c|chat[g]pt|open[a]i|gemin[i]|copilo[t]|co-authored|generated wit[h]" src index.html public package.json README.md
# HTML injetado
grep -rn "dangerouslySetInnerHTML\|innerHTML\|eval(" src
# cor fora de tokens.css, só nos .css NOVOS (os .css antigos da base têm cores soltas conhecidas: components.css, Avatar.css, Header.css, Footer.css; não conte esses)
grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" src/pages/HomePage.css src/pages/AboutPage.css src/pages/CategoryPage.css src/pages/ProfessionalPage.css src/pages/BookingPage.css src/pages/AuthPages.css src/pages/AccountPage.css src/components/Calendar.css
# decoração e imagem externa
grep -rn "<hr" src
grep -rnE "https?://[^\"' )]+\.(png|jpe?g|gif|webp|svg)" src
# segredos
grep -rniE "api[_-]?key|secret|token|password\s*=|senha\s*=\s*['\"]" src --include=*.ts --include=*.tsx | grep -v "\.test\.tsx\?:"
# console.log esquecido (pode vazar senha ou CPF)
grep -rn "console\.log" src
```
Sobre os resultados: `dangerouslySetInnerHTML` aparece dentro de `dist/` por causa da biblioteca React, então procure só em `src`. Em `grep` de segredos, `senha` como NOME de campo de formulário é esperado; o que importa é senha, token ou chave com VALOR escrito no código. Se um resultado for dúvida, relate o arquivo, a linha e o trecho; não decida sozinho.
Procure também, nos 7 `.css` novos e em `Calendar.css`, nomes de cor (`red`, `white`, `black`, `gold`...) com `grep -nwE "(red|white|black|gold|yellow|gray|grey|blue|green)" <arquivos>` (ignore ocorrências dentro de comentário ou de nome de classe).

### Passo 3. Telas e fluxos (C2 a C10), com navegador headless
1. Salve o script da seção "Script de verificação" em `$RASCUNHO/qa-telas.js` (cole inteiro, sem mudar).
2. Confirme que a porta 4173 está livre (`curl -s http://localhost:4173/ >/dev/null && echo OCUPADA || echo livre`). Se estiver OCUPADA por algo que você não iniciou, NÃO derrube: avise o Orquestrador.
3. Rode (na raiz, depois do `npm run build` do Passo 1), com limite de tempo:
```
cd /home/user/Glam && timeout 900 node $RASCUNHO/qa-telas.js > $RASCUNHO/telas.log 2>&1; echo "telas exit=$?"
```
   Para repetir só uma largura depois de um achado: `QA_LARGURAS=320 node ...` (aceita lista separada por vírgula, ex.: `320,768`).
   O script sobe o `npm run preview` sozinho na porta 4173 e o encerra no fim. Ele roda em 320, 768 e 1280 px: abre todas as rotas públicas (inclusive 404), faz cadastro, reserva em domicílio com ViaCEP simulado, confirmação, cancelamento, "Sair" e login, e mede em cada tela: rolagem horizontal, texto proibido, `<hr>`, imagem externa, um único `<h1>` e erros de console.
4. Leia `$RASCUNHO/telas.log`. Cada linha começa com PASSOU ou FALHOU; o fim traz o RESUMO e a lista de falhas.
5. Se uma falha for de SELETOR (o script não achou um texto que está no brief mas a tela mostra outro), abra a tela, confira o texto real, e relate como "achado: texto diferente do brief" com arquivo e linha do código da página. Não edite o produto nem o script para esconder a falha. Se precisar ajustar um seletor para continuar os passos seguintes, copie o script para `qa-telas-ajustado.js`, ajuste lá e relate qual linha mudou.
6. Se o script terminar com `ERRO NO SCRIPT`, ou o Chromium não abrir, ou a porta não subir, relate como "não executado" com a mensagem exata e rode só o que der (ex.: `npm run preview` e `curl` nas rotas para ver o HTML).
7. Capturas (opcional, para evidência de um achado): em um script seu, `await page.screenshot({ path: process.env.RASCUNHO + '/achado-<n>.png', fullPage: true })`.
8. Ao terminar, confirme que a porta 4173 está livre de novo (`curl -s http://localhost:4173/ >/dev/null && echo AINDA ABERTA || echo livre`). Se o script deixou o preview aberto, encerre só o processo que ele iniciou (veja `ps` por `vite preview --port 4173`); não derrube nenhum outro.

### Passo 4. Verificação manual por leitura (o script não cobre)
Abra o código (só leitura) e confira, anotando "confirmado" ou "não confirmado" com arquivo e linha:
1. `src/App.tsx` tem as 9 rotas e `*`; toda página tem `export default`.
2. Nenhuma página recalcula filtro/ordenação (`CategoryPage.tsx` só chama `listProfessionals`), conflito de horário (`BookingPage.tsx` só chama `takenSlots` e `createBooking`) ou validação de CPF, e-mail, celular, senha (`SignUpPage.tsx` só chama `src/lib/validation.ts`).
3. O cadastro não tem campo de cartão nem de endereço e chama `signUp` com `endereco: null`; não há `console.log` de senha ou CPF.
4. Todo campo de formulário tem `<label htmlFor>`; todo `<button>` fora de formulário tem `type="button"`.
5. Os fluxos simulados (cadastro, login, reserva, confirmação, minha conta) mostram texto visível de demonstração (`DemoNotice`).
6. A lista de arquivos alterados pelos executores bate com a tabela de fases do plano. Compare com `git status --short` (todos os arquivos da base e das páginas aparecem como não rastreados, `??`). Para saber quais arquivos da BASE mudaram depois que ela foi congelada, use a pasta de referência, se existir: `diff -rq $BASE_REF/src /home/user/Glam/src` (veja a nota no fim). Só devem diferir os arquivos da tabela de fases (páginas, `Calendar.*`, `AddressFields.tsx` e os `*.test.*`). Qualquer outro arquivo diferente é achado.

## Critérios de aceite (observáveis)
- [ ] C1: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` com código de saída 0; contagem de testes anotada.
- [ ] C2: nenhuma rota do script com "sem erro de console" FALHOU; `/rota-que-nao-existe`, `/profissionais/invalida` e `/profissional/nao-existe` mostram 404.
- [ ] C3: todas as linhas "sem rolagem horizontal" passaram em 320, 768 e 1280 px, inclusive `/reservar` preenchida, `/agendamento/<id>` e `/minha-conta` com histórico.
- [ ] C4: "home mostra 3 profissionais por categoria e Ver todos" e "link Vantagens do menu rola até #vantagens" passaram nas 3 larguras.
- [ ] C5: "categoria: filtro por local, busca, ordenação e vazio" passou nas 3 larguras.
- [ ] C6: `/profissional/cabeleireiro-ana-silva` abre sem erro e tem um h1 (o detalhe do conteúdo está nos testes de página; confira também por leitura da tela se quiser).
- [ ] C7: "reserva em domicílio com ViaCEP simulado leva a /agendamento/<id>" e "confirmar agendamento" passaram nas 3 larguras.
- [ ] C8: "cadastro: enviar vazio mostra 9 erros" e "cadastro: sucesso leva a /minha-conta" passaram nas 3 larguras.
- [ ] C9: "login com senha errada mostra o erro; com senha certa vai a /minha-conta" passou nas 3 larguras.
- [ ] C10: "minha conta lista o agendamento e permite cancelar" e "sair leva a /" passaram nas 3 larguras.
- [ ] C11: todas as buscas do Passo 2 sem resultado indevido; "sem texto proibido" e "sem <hr> e sem imagem externa" passaram em todas as telas.

## Comandos de validação
Estes são os comandos do QA (Passos 1 a 3). Não existem outros. Rode na raiz `/home/user/Glam`.

## Regras de segurança
- Nada de segredo, token, `.env` ou credencial em código, log ou relato (a conta de teste do script é fictícia: `ana@exemplo.com`, senha `abc12345`, CPF de exemplo válido).
- Testes nunca usam o site de produção nem rede real.
- Não fazer commit, push nem deploy. Não derrubar processo que você não iniciou.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA em relato, log ou script (o regex do script usa colchetes de propósito).
- Não corrigir código de produto: achado volta ao Orquestrador com arquivo, linha, passo para reproduzir, esperado e obtido.
- Ler `docs/harness/REGRAS.md` inteiro é obrigatório.

## Formato do relato de volta
Em português, nesta ordem:
1. **Veredito:** apto | apto com ressalvas | não apto. Se "não apto", diga exatamente o que bloqueia a publicação.
2. **Passou:** lista curta com contagens (lint, tipos, testes: "Tests N passed", build, telas: "N de M verificações do script").
3. **Falhou:** cada item com arquivo e linha (quando houver), passo para reproduzir, esperado e obtido, e a largura (320, 768 ou 1280 px).
4. **Não executado:** cada item com o motivo.
5. **Riscos:** o que o QA não conseguiu provar (ex.: contraste AA, leitor de tela, navegadores além do Chromium).
6. Caminhos dos logs em `$RASCUNHO/`.
Nunca diga que passou sem ter executado.

## Script de verificação (salvar em `$RASCUNHO/qa-telas.js`)
```js
// Verificação de telas da Glam: rolagem horizontal, erros de console, textos proibidos e fluxos principais.
// Uso (na raiz do projeto, depois de `npm run build`):  node <caminho>/qa-telas.js
const { chromium } = require('playwright');
const { spawn } = require('child_process');

const RAIZ = '/home/user/Glam';
const PORTA = 4173;
const BASE = `http://localhost:${PORTA}`;
const LARGURAS = process.env.QA_LARGURAS ? process.env.QA_LARGURAS.split(',').map(Number) : [320, 768, 1280]; // QA_LARGURAS=1280 roda só uma largura
const PUBLICAS = [
  '/', '/profissionais/barbeiro', '/profissionais/cabeleireiro', '/profissionais/manicure', '/profissionais/maquiador',
  '/profissional/cabeleireiro-ana-silva', '/profissional/cabeleireiro-lucas-oliveira', '/quem-somos', '/criar-conta', '/entrar',
  '/rota-que-nao-existe', '/profissionais/invalida', '/profissional/nao-existe',
];
const PROTEGIDAS = ['/reservar/cabeleireiro-ana-silva', '/reservar/cabeleireiro-lucas-oliveira', '/reservar/cabeleireiro-camila-pereira', '/minha-conta'];
// Texto proibido: travessao e nomes de ferramenta de IA (escritos com colchetes para este arquivo nao conter o nome).
const PROIBIDO = /[\u2013\u2014]|cla[u]de|anthrop[i]c|chat[g]pt|copilo[t]/i;
const CONTA = { nome: 'Ana', sobrenome: 'Souza', nascimento: '2000-06-15', celular: '11912345678', cpf: '52998224725', email: 'ana@exemplo.com', senha: 'abc12345' };

const resultados = []; // { largura, passo, ok, detalhe }
const registrar = (largura, passo, ok, detalhe = '') => {
  resultados.push({ largura, passo, ok, detalhe });
  console.log(`${ok ? 'PASSOU ' : 'FALHOU '} [${largura}px] ${passo}${detalhe ? ' :: ' + detalhe : ''}`);
};

async function esperarServidor() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE + '/'); if (r.ok) return; } catch { /* ainda subindo */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('preview não subiu em 30 s');
}

async function medir(page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    const largos = [...document.querySelectorAll('body *')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > de.clientWidth + 1; })
      .slice(0, 5)
      .map((e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : ''));
    return {
      sw: de.scrollWidth, cw: de.clientWidth, bsw: document.body.scrollWidth, largos,
      texto: document.body.innerText + ' ' + document.title,
      hr: document.querySelectorAll('hr').length,
      imgsExternas: [...document.images].filter((i) => /^https?:/.test(i.src) && !i.src.startsWith(location.origin)).length,
      h1: [...document.querySelectorAll('h1')].map((h) => h.innerText),
    };
  });
}

async function checarTela(page, largura, nome, errosConsole) {
  const antes = errosConsole.length;
  await page.waitForTimeout(400);
  const m = await medir(page);
  const semRolagem = m.sw <= m.cw && m.bsw <= m.cw;
  registrar(largura, `${nome} sem rolagem horizontal`, semRolagem, semRolagem ? '' : `scrollWidth=${m.sw} clientWidth=${m.cw} largos=${m.largos.join(' ')}`);
  const proibido = PROIBIDO.exec(m.texto);
  registrar(largura, `${nome} sem texto proibido`, !proibido, proibido ? `achou "${proibido[0]}"` : '');
  registrar(largura, `${nome} sem <hr> e sem imagem externa`, m.hr === 0 && m.imgsExternas === 0, `hr=${m.hr} imgsExternas=${m.imgsExternas}`);
  registrar(largura, `${nome} tem um h1`, m.h1.length === 1, `h1=${JSON.stringify(m.h1)}`);
  const novos = errosConsole.slice(antes);
  registrar(largura, `${nome} sem erro de console`, novos.length === 0, novos.join(' | '));
}

async function passo(largura, nome, fn) {
  try { await fn(); registrar(largura, nome, true); } catch (e) { registrar(largura, nome, false, String(e.message).split('\n')[0]); }
}

async function rodarLargura(browser, largura) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: 900 }, locale: 'pt-BR' });
  const externos = [];
  // Rede externa: bloqueada e anotada. Fontes e ViaCEP: respostas falsas (nunca rede real).
  await ctx.route((url) => !['localhost', '127.0.0.1'].includes(url.hostname), (r) => { externos.push(r.request().url()); return r.abort(); });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await ctx.route(/viacep\.com\.br/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' }) }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(4000);
  const errosConsole = [];
  page.on('console', (m) => { if (m.type() === 'error') errosConsole.push(m.text()); });
  page.on('pageerror', (e) => errosConsole.push('pageerror: ' + e.message));

  // 1. Rotas públicas
  for (const rota of PUBLICAS) {
    await passo(largura, `abrir ${rota}`, async () => { await page.goto(BASE + rota, { waitUntil: 'networkidle' }); });
    await checarTela(page, largura, rota, errosConsole);
  }
  // 404: conteúdo
  await passo(largura, '404 mostra "Página não encontrada" e link para a home', async () => {
    await page.goto(BASE + '/rota-que-nao-existe');
    await page.getByRole('heading', { name: 'Página não encontrada' }).waitFor({ timeout: 3000 });
    await page.getByRole('link', { name: 'Voltar para a página inicial' }).waitFor({ timeout: 3000 });
  });
  // Home: 3 cartões por categoria e âncoras
  await passo(largura, 'home mostra 3 profissionais por categoria e "Ver todos"', async () => {
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Barbeiros', level: 3 }).waitFor({ timeout: 3000 });
    const n = await page.locator('#profissionais article').count();
    if (n !== 12) throw new Error(`esperado 12 cartões, achou ${n}`);
    for (const t of ['Ver todos os barbeiros', 'Ver todos os cabeleireiros', 'Ver todas as manicures', 'Ver todos os maquiadores']) await page.getByRole('link', { name: t }).waitFor({ timeout: 3000 });
  });
  await passo(largura, 'link "Vantagens" do menu rola até #vantagens, vindo de /quem-somos', async () => {
    await page.goto(BASE + '/quem-somos', { waitUntil: 'networkidle' });
    if (largura <= 900) await page.getByRole('button', { name: 'Abrir menu' }).click(); // menu recolhido até 900 px
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Vantagens' }).click();
    await page.waitForURL(/#vantagens$/);
    await page.waitForTimeout(800);
    const top = await page.evaluate(() => document.getElementById('vantagens')?.getBoundingClientRect().top ?? -9999);
    if (top < -5 || top > 400) throw new Error(`#vantagens fora da vista (top=${top})`);
  });
  if (largura <= 900) {
    await passo(largura, 'menu recolhido aberto sem rolagem horizontal', async () => {
      await page.goto(BASE + '/', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'Abrir menu' }).click();
      const m = await medir(page);
      if (m.sw > m.cw) throw new Error(`scrollWidth=${m.sw} clientWidth=${m.cw}`);
    });
  }
  // Categoria: filtros
  await passo(largura, 'categoria: filtro por local, busca, ordenação e vazio', async () => {
    await page.goto(BASE + '/profissionais/barbeiro', { waitUntil: 'networkidle' });
    await page.getByText('10 profissionais encontrados').waitFor({ timeout: 3000 });
    await page.locator('label.choice', { hasText: 'No estabelecimento' }).click();
    await page.getByText('6 profissionais encontrados').waitFor({ timeout: 3000 });
    await page.locator('label.choice', { hasText: 'Todos' }).click();
    await page.getByLabel('Ordenar por').selectOption({ label: 'Menor preço' });
    const primeiro = await page.locator('article').first().innerText();
    if (!primeiro.includes('André Pereira')) throw new Error('menor preço não pôs André Pereira primeiro');
    await page.getByLabel('Buscar por nome ou serviço').fill('zzzz');
    await page.getByText('Nenhum profissional encontrado com esses filtros.').waitFor({ timeout: 3000 });
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await page.getByText('10 profissionais encontrados').waitFor({ timeout: 3000 });
  });
  // Protegidas sem login
  await passo(largura, 'rota protegida sem login vai para /entrar?voltar=', async () => {
    await page.goto(BASE + '/reservar/cabeleireiro-lucas-oliveira', { waitUntil: 'networkidle' });
    await page.waitForURL(/\/entrar\?voltar=/, { timeout: 3000 });
  });
  // Cadastro
  await passo(largura, 'cadastro: enviar vazio mostra 9 erros', async () => {
    await page.goto(BASE + '/criar-conta', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Criar sua conta' }).click();
    await page.waitForTimeout(300);
    const n = await page.getByRole('alert').count();
    if (n !== 9) throw new Error(`esperado 9 alertas, achou ${n}`);
  });
  await checarTela(page, largura, '/criar-conta com erros', errosConsole);
  await passo(largura, 'cadastro: sucesso leva a /minha-conta', async () => {
    await page.getByLabel('Nome', { exact: true }).fill(CONTA.nome);
    await page.getByLabel('Sobrenome').fill(CONTA.sobrenome);
    await page.getByLabel('Data de nascimento').fill(CONTA.nascimento);
    await page.getByLabel('Celular').fill(CONTA.celular);
    await page.getByLabel('CPF').fill(CONTA.cpf);
    await page.getByLabel('E-mail', { exact: true }).fill(CONTA.email);
    await page.getByLabel('Confirmar e-mail').fill(CONTA.email);
    await page.getByLabel('Senha', { exact: true }).fill(CONTA.senha);
    await page.getByLabel('Confirmar senha').fill(CONTA.senha);
    await page.getByRole('button', { name: 'Criar sua conta' }).click();
    await page.waitForURL(/\/minha-conta$/, { timeout: 5000 });
  });
  // Reserva em domicílio
  await passo(largura, 'reserva em domicílio com ViaCEP simulado leva a /agendamento/<id>', async () => {
    await page.goto(BASE + '/reservar/cabeleireiro-lucas-oliveira', { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Reservar com Lucas Oliveira' }).waitFor({ timeout: 3000 });
    await page.locator('label.choice', { hasText: 'Corte masculino' }).click();
    let dias = page.locator('.calendar__day:not([disabled])');
    if ((await dias.count()) < 2) { await page.getByRole('button', { name: 'Próximo mês' }).click(); dias = page.locator('.calendar__day:not([disabled])'); await dias.first().click(); } else { await dias.nth(1).click(); }
    await page.locator('label.choice', { hasText: '10:00' }).click();
    await page.getByLabel('CEP', { exact: true }).fill('01001000');
    await page.getByRole('button', { name: 'Buscar CEP' }).click();
    await page.waitForFunction(() => document.querySelector('input[id$="-logradouro"]')?.value === 'Praça da Sé', null, { timeout: 3000 });
    await page.getByLabel('Número').fill('10');
  });
  await checarTela(page, largura, '/reservar (preenchida, domicílio)', errosConsole);
  await passo(largura, 'confirmar agendamento', async () => {
    await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
    await page.waitForURL(/\/agendamento\/[^/]+$/, { timeout: 5000 });
    await page.getByRole('heading', { name: 'Agendamento confirmado' }).waitFor({ timeout: 3000 });
  });
  await checarTela(page, largura, '/agendamento/<id>', errosConsole);
  // Minha conta: cancelar e sair
  await passo(largura, 'minha conta lista o agendamento e permite cancelar', async () => {
    await page.goto(BASE + '/minha-conta', { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Próximos agendamentos' }).waitFor({ timeout: 3000 });
    await page.getByRole('button', { name: /^Cancelar agendamento/ }).first().click();
    await page.getByRole('button', { name: 'Sim, cancelar' }).click();
    await page.getByText('Cancelado', { exact: true }).waitFor({ timeout: 3000 });
  });
  await checarTela(page, largura, '/minha-conta (com histórico)', errosConsole);
  await passo(largura, 'sair leva a / e mostra "Entrar" no menu', async () => {
    await page.getByRole('button', { name: 'Sair' }).click();
    await page.waitForURL(`${BASE}/`, { timeout: 3000 });
  });
  // Login
  await passo(largura, 'login com senha errada mostra o erro; com senha certa vai a /minha-conta', async () => {
    await page.goto(BASE + '/entrar?voltar=%2Fminha-conta', { waitUntil: 'networkidle' });
    await page.getByLabel('E-mail', { exact: true }).fill(CONTA.email);
    await page.getByLabel('Senha', { exact: true }).fill('errada123');
    await page.getByRole('button', { name: 'Fazer login' }).click();
    await page.getByText('E-mail ou senha incorretos.').waitFor({ timeout: 3000 });
    await page.getByLabel('Senha', { exact: true }).fill(CONTA.senha);
    await page.getByRole('button', { name: 'Fazer login' }).click();
    await page.waitForURL(/\/minha-conta$/, { timeout: 5000 });
  });
  // Rotas protegidas logado
  for (const rota of PROTEGIDAS) {
    await passo(largura, `abrir ${rota} (logado)`, async () => { await page.goto(BASE + rota, { waitUntil: 'networkidle' }); });
    await checarTela(page, largura, `${rota} (logado)`, errosConsole);
  }
  // Teclado: o primeiro Tab cai em elemento com foco visível
  await passo(largura, 'teclado: Tab chega a um elemento focável com contorno', async () => {
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    const info = await page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName, contorno: a ? getComputedStyle(a).outlineStyle : 'none' }; });
    if (info.tag === 'BODY' || info.contorno === 'none') throw new Error(JSON.stringify(info));
  });
  registrar(largura, 'nenhuma requisição externa (fora fontes e ViaCEP simulados)', externos.length === 0, externos.slice(0, 5).join(' '));
  await ctx.close();
}

(async () => {
  const preview = spawn('npm', ['run', 'preview', '--', '--port', String(PORTA), '--strictPort'], { cwd: RAIZ, detached: true, stdio: 'ignore' });
  let browser;
  try {
    await esperarServidor();
    browser = await chromium.launch();
    for (const l of LARGURAS) await rodarLargura(browser, l);
  } finally {
    if (browser) await browser.close();
    try { process.kill(-preview.pid); } catch { /* já encerrou */ }
  }
  const falhas = resultados.filter((r) => !r.ok);
  console.log(`\nRESUMO: ${resultados.length - falhas.length} passaram, ${falhas.length} falharam, de ${resultados.length} verificações.`);
  for (const f of falhas) console.log(`  FALHOU [${f.largura}px] ${f.passo} :: ${f.detalhe}`);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error('ERRO NO SCRIPT:', e); process.exit(2); });
```

## A confirmar (NÃO decida; só relate)
- O `index.html` carrega a fonte Inter do Google Fonts (CDN). O script bloqueia essa rede e responde CSS vazio; a tela usa a fonte do sistema no teste. O Orquestrador decide se a fonte deve ser empacotada localmente.
- O link "Pular para o conteúdo" do `Layout` fica escondido mesmo quando recebe foco; relate se perceber (é da base congelada).
- Os selectors do script dependem dos textos dos briefs A a D; se uma página usar outro texto, o QA relata a diferença.
