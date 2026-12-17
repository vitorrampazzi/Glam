# Brief: Code review da reescrita da Glam
Para: Code review
Objetivo: ler o diff completo da reescrita, em ordem de prioridade (honestidade dos dados, segurança, regressão e bugs, textos proibidos, qualidade) e entregar achados com arquivo, linha e severidade, mais um fechamento: aprovado, aprovado com ressalvas ou bloqueado.
Por quê: o relato dos executores não é prova e o QA só executa. Você é quem lê o código inteiro e acha o que não aparece em teste: dado inventado, brecha, regra duplicada, texto proibido, cor solta. O resultado decide se o Orquestrador pergunta ao dono "pode publicar?".

**Rode depois que os briefs A, B, C, D, backend e E estiverem entregues**, em paralelo ao QA. Você NÃO edita código, NÃO faz commit nem push.

**Pastas de apoio (variáveis).** `RASCUNHO` (pasta de rascunho fora do repositório) e `BASE_REF` (cópia de `src/` feita antes das fases F1 e F2) são informadas pelo Orquestrador na mensagem que delega este brief. Os caminhos reais não são escritos aqui de propósito (contêm o nome de uma ferramenta, proibido no repositório). Antes de tudo rode `export RASCUNHO=<valor informado>` e `export BASE_REF=<valor informado>`. Se não vierem, siga o Passo 1 item 3 sem a comparação com a base.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção) e `docs/harness/FLUXO.md`.
2. Este brief, até o fim.
3. Os arquivos da base compartilhada citados em "Contexto mínimo" (só leitura).

Se algo neste brief estiver ambíguo, ou pedir uma decisão que ele não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

Leia também (para saber o contrato que cada executor devia cumprir): `docs/harness/papeis/code-review.md`, o plano `docs/harness/briefs/reescrita-ts-2026-12-17/plano-orquestrador.md` e os briefs `brief-frontend-a-home-sobre-404.md`, `brief-frontend-b-categoria-perfil.md`, `brief-frontend-c-reserva.md`, `brief-frontend-d-conta.md`, `brief-backend-testes-lib-servicos.md` e `brief-frontend-e-testes-paginas.md` (mesma pasta). Leia também a base congelada que as páginas usam: `src/types.ts`, `src/data/categories.ts`, `src/services/*.ts`, `src/lib/*.ts`, `src/context/AuthContext.tsx`, `src/components/*.tsx` e `src/styles/*.css`.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 1, 2, 4 e 6. Plano: critérios C1 a C11 e decisões D1 a D9.

ATENÇÃO sobre o git deste repositório: TODOS os arquivos novos (a base e as páginas) aparecem como NÃO RASTREADOS (`??` em `git status --short`). Por isso `git diff` sozinho mostra quase nada. Use os três recursos abaixo.

## Pode tocar (caminhos exatos)
- Nenhum arquivo do repositório. Você só lê.
- Se precisar de um arquivo temporário, grave em `$RASCUNHO` (pasta fora do repositório). A ferramenta de escrita do seu papel não está liberada; use `Bash` com redirecionamento só para essa pasta.

## Não tocar
- Todo o repositório (`src/`, `docs/`, `public/`, `index.html`, `package.json`, `package-lock.json`, configs, `.github/**`). Não rode `npm install`, não rode `git add`, `git commit`, `git push`, `git reset`, `git clean`, `git checkout`, `git stash`.

## Passos

### Passo 1. Descobrir o que mudou
1. `cd /home/user/Glam && git branch --show-current && git status --short`. Anote a branch (deve ser a de trabalho, nunca `main`).
2. Lista dos arquivos de `src/` e de `docs/` novos ou alterados: `git status --short -uall src docs` e `git ls-files --others --exclude-standard src docs`.
3. Comparação com a base congelada. Se existir a pasta de referência `$BASE_REF/src` (cópia de `src/` feita antes das fases F1 e F2), rode:
   - `diff -rq $BASE_REF/src /home/user/Glam/src` (quais arquivos diferem ou são novos);
   - `diff -ruN $BASE_REF/src /home/user/Glam/src` (o diff completo; para ler por arquivo, passe o par de arquivos).
   Se `$BASE_REF` não vier ou a pasta NÃO existir, diga isso no fechamento ("não consegui comparar com a base") e leia cada arquivo da tabela abaixo por inteiro.
4. Confira que só mexeram no que podiam. Tabela do plano (um dono por arquivo):

| Quem | Arquivos que PODEM aparecer como novos ou alterados |
|---|---|
| Frontend A | `src/pages/HomePage.tsx`, `src/pages/HomePage.css`, `src/pages/AboutPage.tsx`, `src/pages/AboutPage.css`, `src/pages/NotFoundPage.tsx` |
| Frontend B | `src/pages/CategoryPage.tsx`, `src/pages/CategoryPage.css`, `src/pages/ProfessionalPage.tsx`, `src/pages/ProfessionalPage.css` |
| Frontend C | `src/components/Calendar.tsx`, `src/components/Calendar.css`, `src/components/AddressFields.tsx`, `src/pages/BookingPage.tsx`, `src/pages/BookingPage.css`, `src/pages/BookingDonePage.tsx` |
| Frontend D | `src/pages/SignUpPage.tsx`, `src/pages/LoginPage.tsx`, `src/pages/AuthPages.css`, `src/pages/AccountPage.tsx`, `src/pages/AccountPage.css` |
| Backend (testes) | `src/lib/format.test.ts`, `calendar.test.ts`, `validation.test.ts`, `masks.test.ts`, `storage.test.ts` e `src/services/catalog.test.ts`, `cep.test.ts`, `auth.test.ts`, `bookings.test.ts` |
| Frontend E (testes) | `src/pages/routes.test.tsx`, `HomePage.test.tsx`, `AboutPage.test.tsx`, `CategoryPage.test.tsx`, `ProfessionalPage.test.tsx`, `BookingPage.test.tsx`, `BookingDonePage.test.tsx`, `SignUpPage.test.tsx`, `LoginPage.test.tsx`, `AccountPage.test.tsx` |
| Orquestrador (fase 4, fora da sua revisão de código de produto) | `README.md`, relato da missão em `docs/harness/relatos/` |

   Qualquer arquivo diferente fora desta tabela (em especial `src/types.ts`, `src/data/**`, `src/services/*.ts`, `src/lib/*.ts`, `src/context/**`, `src/styles/**`, `src/App.tsx`, `src/main.tsx`, `src/test/**`, `src/components/` que não seja `Calendar.*` ou `AddressFields.tsx`, `package.json`, `package-lock.json`, configs) é achado de severidade ALTA (violação do dono do arquivo). Arquivo da tabela que deveria existir e não existe também é achado.
5. Leia INTEIROS os arquivos novos e os alterados da tabela (não só o diff). Anote a quantidade de arquivos lidos e liste no fechamento os que você NÃO conseguiu revisar.

### Passo 2. Revisar na ordem de prioridade do papel (não pule nenhuma; se não achar nada, diga "sem achado")
**Prioridade 1. Honestidade dos dados** (REGRAS 1 e específicas)
- Nenhum dado inventado: nada de nome, nota, preço, depoimento, número de usuários, selo ou foto que não venha de `src/data/**`. Nenhuma URL de imagem externa; só `Avatar` com iniciais.
- Dado ausente aparece como "não informado" ou texto equivalente, nunca como zero ou vazio: endereço do profissional (`null`), endereço da conta, "Atende só em domicílio".
- Simulação sinalizada em texto visível (`DemoNotice` ou equivalente) em: home (profissionais), categoria, perfil, cadastro, login, reserva, confirmação, minha conta. Rodapé já avisa o geral.
- "Quem somos": só os 3 nomes e funções do plano (D9) e o texto do dono; nenhum dado novo de pessoa real.
- Textos copiados do site original (Como funciona, Vantagens, Quem somos): conferir se afirmam coisas que o site novo não faz (pagamento pela plataforma, "Pacotes e promoções", "Atendimento emergência", "terceiro ano"/"Neste ano" de 2024). O brief mandou copiar; registre como achado de severidade MÉDIA com a observação "decisão do Orquestrador com o dono", não como erro do executor.
**Prioridade 2. Segurança** (REGRA 3)
- Nenhum segredo, token ou `.env` em arquivo. Nenhum `console.log` de senha, CPF ou conta.
- Senha só como hash: ninguém chama `localStorage.setItem` com senha; `SignUpPage` não guarda senha nem CPF fora do estado do formulário; `signUp` recebe `endereco: null`.
- Sem `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`.
- Redirecionamento aberto: `LoginPage` só segue `?voltar=` quando começa com `/` e não com `//` nem contém `\`. Teste mentalmente `//outro.com`, `https://outro.com`, `/\outro.com`.
- Entrada sempre validada: cadastro usa SÓ `src/lib/validation.ts`; reserva valida serviço, dia, horário, local, endereço e nome; busca de CEP só por `lookupCep` (nenhum `fetch` solto nas páginas); sem URL montada com texto do usuário.
- Links externos com `target="_blank"` têm `rel="noopener noreferrer"`.
- Cartão: o cadastro NÃO pede número, validade nem CVV (D5).
**Prioridade 3. Regressão e bugs**
- Rotas: toda página tem `export default`; `App.tsx` intacto. Rota inválida e profissional, categoria ou reserva inexistentes mostram a 404; reserva de outro usuário em `/agendamento/:id` mostra 404.
- Hooks: nenhum hook depois de `return` antecipado; efeitos assíncronos com `cancelled` ou equivalente; dependências de `useEffect` corretas (`react-hooks/exhaustive-deps` sem aviso).
- Datas: nenhuma `new Date('AAAA-MM-DD')` (interpreta como UTC e erra o dia no Brasil); uso de `parseISODate`, `toISODate`, `buildMonthGrid`, `availableSlots`. Calendário não deixa dia passado nem mês anterior ao atual; horário passado de hoje e horário ocupado ficam desabilitados; troca de dia limpa o horário escolhido; o envio revalida.
- Fluxos: reserva só com os locais do profissional; domicílio exige endereço; "Outra pessoa" exige nome; sucesso vai para `/agendamento/:id`; `BookingError` mostrado. Cadastro: erro por campo, e-mail repetido, sucesso vai para `/minha-conta`. Login: erro genérico, `voltar`. Conta: separação próximos e histórico, cancelamento só dos futuros, "Sair" termina em `/` (a ordem `await navigate(...)` e só depois `signOut()` é obrigatória, porque `RequireAuth` redireciona para `/entrar` assim que o usuário some).
- Estados: toda página que carrega dado tem carregando, vazio e erro; botões desabilitados durante envio.
- Acessibilidade: todo campo com `<label htmlFor>` e `id` único; erro com `role="alert"` e `aria-invalid`; botões com `type`; calendário com nome acessível por dia; foco visível (nenhum `outline: none` sem substituto); um único `<h1>` por página; hierarquia de títulos sem pular nível; `alt` onde houver imagem (não deve haver imagem).
- Responsividade (leitura do CSS; o QA mede no navegador): sem largura fixa maior que 100% em 320 px; `min-width: 0` em filhos de grid e flex; `overflow-wrap` em texto longo; calendário com 7 colunas `minmax(0, 1fr)`.
- Testes: não são vazios (têm `expect`), não mockam o código que dizem testar, não usam `skip` ou `todo`, não dependem da data de hoje (usam data fixa), não fazem rede real (ViaCEP simulada), cobrem C2 a C10. Teste que "passa sempre" é achado.
**Prioridade 4. Textos proibidos** (REGRAS: preferências e nome de ferramenta de IA)
- Travessão (em dash e en dash) em qualquer texto, comentário, nome de teste ou CSS novo: `LC_ALL=C.UTF-8 grep -rnP "[\x{2013}\x{2014}]" src`.
- Nome de ferramenta de IA, "Co-Authored-By", "Generated with" em qualquer arquivo novo: `LC_ALL=C.UTF-8 grep -rniE "cla[u]de|anthrop[i]c|chat[g]pt|open[a]i|gemin[i]|copilo[t]|co-authored|generated wit[h]" src index.html public` (colchetes de propósito).
- `<hr>` e linha divisória decorativa nas páginas novas: `grep -rn "<hr" src`.
- Textos fora do padrão: tom acolhedor e direto, português do Brasil, sem inglês solto na tela.
**Prioridade 5. Qualidade**
- Regra duplicada fora do arquivo dono: filtro ou ordenação em página (REGRAS 2: só `catalog.ts`), validação com regex própria (só `validation.ts`), cálculo de horário ou grade na mão (só `calendar.ts`), conflito de horário (só `bookings.ts`).
- Tipos frouxos: `any`, `as` desnecessário, `!` sem motivo, `// @ts-ignore`, `eslint-disable` novo.
- Cor fora de `tokens.css` nos `.css` NOVOS: `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" src/pages/*.css src/components/Calendar.css` (a base antiga tem cores soltas conhecidas em `components.css`, `Avatar.css`, `Header.css`, `Footer.css`: não conte).
- Classes CSS sem prefixo da página (risco de colisão no CSS global); estilos mortos; duplicação de componente que já existe (`ProfessionalCard`, `Avatar`, `Rating`, `DemoNotice`, `Icon`); `.css` importado por página errada.
- Código morto, imports sem uso, comentários que mentem, `console.log`.

### Passo 3. Conferir o que dá para executar sem editar
Rode (só leitura do projeto): `npm run lint`, `npm run typecheck` e `npm test` na raiz e anote o resultado; NÃO rode `npm run build` se o QA estiver rodando (eles disputam `dist/`). Se um comando falhar, o motivo vira achado (ou "não executado" com o motivo).

## Critérios de aceite (observáveis)
- [ ] Todos os arquivos da tabela de fases foram lidos por inteiro, ou estão listados como "não revisei" com o motivo.
- [ ] Cada uma das 5 prioridades aparece no relato, com achados ou com "sem achado".
- [ ] Cada achado tem severidade, `arquivo:linha`, problema, como reproduzir ou ver, e correção sugerida.
- [ ] Os achados vêm do mais grave ao menos grave.
- [ ] O fechamento é exatamente um de: aprovado, aprovado com ressalvas, bloqueado.
- [ ] Nenhum arquivo do repositório foi modificado por você (`git status --short` igual ao do início).

## Comandos de validação
Na raiz `/home/user/Glam`: `git status --short`, `npm run lint`, `npm run typecheck`, `npm test` (somente leitura do projeto) e as buscas do Passo 2.

## Regras de segurança
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção nem rede real (ViaCEP sempre simulado).
- Não fazer commit, push nem deploy.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA (em código, comentário, texto da tela, nome de arquivo ou relato).
- Não instalar dependência (nada de `npm install <pacote>`). Não mexer em `package.json`, `package-lock.json` nem em arquivos de configuração.
- Nunca usar `dangerouslySetInnerHTML`, `innerHTML` ou `eval`.
- Nunca guardar senha em texto puro, CPF ou dado de cartão.
- Você não edita nada do repositório: só lê e relata.
- Ler `docs/harness/REGRAS.md` inteiro é obrigatório (regras 1 a 8 e as específicas da Glam).

## Formato do relato de volta
Em português. Cada achado:
```
[Severidade: alta | média | baixa] <arquivo>:<linha>
Problema / Como reproduzir ou ver / Correção sugerida
```
Ordem: do mais grave ao menos grave. Depois, para cada prioridade 1 a 5, uma linha "sem achado" quando não houver. Depois:
- Comandos rodados e resultado (passou, falhou, não executado com o motivo).
- Arquivos que você NÃO conseguiu revisar.
- Fechamento: **aprovado** | **aprovado com ressalvas** | **bloqueado**. Se bloqueado, a lista do que bloqueia (arquivo e linha). Regra: achado de severidade alta em prioridade 1, 2 ou 3 bloqueia.
Nunca aprove o que não leu. Nunca diga que passou sem ter executado.

## A confirmar (NÃO decida; só relate)
- A pasta de referência `$BASE_REF` é uma cópia de `src/` do estado da base antes das fases F1 e F2; só serve se o Orquestrador não alterou a base depois. Se os arquivos da base aparecerem como diferentes sem motivo, avise antes de classificar como violação.
- Achados de texto copiado do site original são decisão de produto: classifique como "média" e sinalize que a decisão é do dono.
