# Brief: Backend, testes de `src/lib` e `src/services`
Para: Backend
Objetivo: escrever os testes unitários (Vitest) de todas as funções de `src/lib/*.ts` e `src/services/*.ts`, sem alterar nenhum código de produção.
Por quê: a regra de negócio da Glam mora nesses arquivos (REGRAS, regra 2). Os testes protegem validação de CPF, calendário, conflito de horário, filtro do catálogo, conta de demonstração (senha só em hash, CPF nunca guardado) e ViaCEP, e rodam na CI a cada PR.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção) e `docs/harness/FLUXO.md`.
2. Este brief, até o fim.
3. Os arquivos da base compartilhada citados em "Contexto mínimo" (só leitura).

Se algo neste brief estiver ambíguo, ou pedir uma decisão que ele não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 4 e 5. Plano: critério C1 (e a base para C7, C8 e C9, que dependem destas regras).

Leia (só leitura) ANTES de escrever cada teste o arquivo que ele cobre: `src/lib/format.ts`, `src/lib/calendar.ts`, `src/lib/validation.ts`, `src/lib/masks.ts`, `src/lib/storage.ts`, `src/services/catalog.ts`, `src/services/cep.ts`, `src/services/auth.ts`, `src/services/bookings.ts`, e os tipos em `src/types.ts` e os dados em `src/data/categories.ts` e `src/data/professionals.ts`.

Ambiente de teste já configurado (não mexa): Vitest com `globals: true` (use `describe`, `it`, `expect`, `vi`, `beforeEach` sem importar), ambiente `jsdom`, `@testing-library/jest-dom`, `@testing-library/react` e `@testing-library/user-event` instalados. Arquivo `src/test/setup.ts` roda `cleanup()` e `localStorage.clear()` depois de CADA teste; então todo teste começa com `localStorage` vazio. `crypto.subtle` funciona no jsdom (o `signUp` e o `signIn` podem ser chamados normalmente).

Padrões:
- Arquivo de teste fica ao lado do código: `src/lib/<nome>.test.ts` e `src/services/<nome>.test.ts`. Imports relativos (`import { x } from './format';`). Tipos com `import type`.
- Textos de `describe` e `it` em português, descrevendo o comportamento (ex.: `it('rejeita CPF com todos os dígitos iguais', ...)`).
- Tempo: NÃO use timers falsos. As funções de calendário e idade aceitam uma data de referência: passe `new Date(2026, 11, 17, 10, 0)` (17/12/2026, 10:00, mês 0 a 11).
- Rede: NUNCA chame a ViaCEP real. `lookupCep(cep, fetcher)` aceita o `fetch` como segundo parâmetro: passe um falso.
- `noUncheckedIndexedAccess` está ligado: `array[0]` pode ser `undefined`; use `?.` ou `toHaveLength` antes.
- Não use `any`. Sem `console.log`.


## Pode tocar (caminhos exatos; só estes, todos arquivos novos)
- `src/lib/format.test.ts`
- `src/lib/calendar.test.ts`
- `src/lib/validation.test.ts`
- `src/lib/masks.test.ts`
- `src/lib/storage.test.ts`
- `src/services/catalog.test.ts`
- `src/services/cep.test.ts`
- `src/services/auth.test.ts`
- `src/services/bookings.test.ts`

## Não tocar
- Qualquer arquivo que não seja um dos 9 acima. Em especial, NENHUM código de produção: `src/types.ts`, `src/data/**`, `src/services/*.ts` (exceto criar `*.test.ts` ao lado), `src/lib/*.ts` (idem), `src/context/**`, `src/components/**`, `src/pages/**`, `src/styles/**`, `src/App.tsx`, `src/main.tsx`, `src/test/**`.
- `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `.github/**`, `docs/**`.
- Se um teste revelar defeito no código de produção, NÃO corrija o código (regra do papel de backend: não mudar regra de negócio sem aprovação). Veja "Se um caso falhar" abaixo.

## Passos
Para cada arquivo, escreva os casos listados (os valores esperados já foram conferidos rodando o código). Você pode acrescentar casos extras, desde que simples e determinísticos.

### 1. `src/lib/format.test.ts`
- `formatCurrency(150)` vira "R$ 150" (o espaço é não separável; compare com `.replace(/\u00a0/g, ' ')` e o esperado `'R$ 150'`).
- `formatRating(4.9)` = `'4,9'`; `formatRating(5)` = `'5,0'`.
- `formatDateBR('2026-12-05')` = `'05/12/2026'`; `formatDateBR('abc')` = `'abc'`.
- `formatDateLong('2026-12-05')` = `'sábado, 5 de dezembro'`; `formatDateLong('lixo')` = `'lixo'`.
- `initials('Ana Silva')` = `'AS'`; `initials('  maria  ')` = `'M'`; `initials('')` = `''`; `initials('joão pedro da silva')` = `'JS'`.
- `parseISODate('2026-02-30')` = `null`; `parseISODate('2026-1-5')` = `null`; `parseISODate('2026-12-05')?.getDate()` = `5`.
- `toISODate(new Date(2026, 0, 5))` = `'2026-01-05'`.

### 2. `src/lib/calendar.test.ts` (referência: hoje = `new Date(2026, 11, 17)`)
- `buildMonthGrid(2026, 11, hoje)`: tem 35 células; a primeira é `iso: '2026-11-29'`, `inMonth: false`, `isPast: true`; a última é `iso: '2027-01-02'`; a célula `'2026-12-17'` tem `isToday: true`, `isPast: false`, `inMonth: true`, `day: 17`; a célula `'2026-12-16'` tem `isPast: true`.
- `buildMonthGrid(2026, 1, hoje)` (fevereiro de 2026) tem 28 células.
- `TIME_SLOTS` tem 11 itens, o primeiro é `'09:00'` e o último é `'19:00'`.
- `availableSlots('2026-12-18', new Date(2026, 11, 17, 10, 0))` devolve os 11 horários.
- `availableSlots('2026-12-17', new Date(2026, 11, 17, 10, 0))` devolve `['11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00']`.
- `availableSlots('2026-12-17', new Date(2026, 11, 17, 19, 30))` devolve `[]`.
- `availableSlots('2026-12-17', new Date(2026, 11, 17, 8, 0))` devolve os 11 horários.
- `MONTHS` tem 12 itens (primeiro 'Janeiro', último 'Dezembro'); `WEEKDAYS_SHORT` tem 7 itens (primeiro 'Dom', último 'Sáb').

### 3. `src/lib/validation.test.ts`
- `isValidCPF`: verdadeiro para `'529.982.247-25'`, `'111.444.777-35'` e `'123.456.789-09'`; falso para `'111.111.111-11'`, `'529.982.247-24'` e `'123'`.
- `isValidEmail`: verdadeiro para `'a@b.co'` e `' a@b.com '`; falso para `'a@b'` e `'a b@c.com'`.
- `isValidCellphone`: verdadeiro para `'(11) 91234-5678'`; falso para `'(11) 3123-4567'` (10 dígitos) e `'11812345678'` (terceiro dígito 8).
- `isValidCEP`: verdadeiro para `'01001-000'`; falso para `'0100'`.
- `passwordProblem('abc')` = `'A senha precisa ter pelo menos 8 caracteres.'`; `passwordProblem('abcdefgh')` e `passwordProblem('12345678')` = `'Use letras e números na senha.'`; `passwordProblem('abc12345')` = `null`; `passwordProblem('a1'.repeat(33))` = `'A senha pode ter no máximo 64 caracteres.'`.
- `ageOn('2000-06-15', new Date(2026, 11, 17))` = 26; `ageOn('2008-12-17', new Date(2026, 11, 17))` = 18; `ageOn('2008-12-18', new Date(2026, 11, 17))` = 17; `ageOn('lixo')` = `null`.
- `onlyDigits('(11) 9-1234')` = `'1191234'`.

### 4. `src/lib/masks.test.ts`
- `maskCPF`: `'52998224725'` → `'529.982.247-25'`; `'529'` → `'529'`; `'5299'` → `'529.9'`; `'529982'` → `'529.982'`; `'5299822'` → `'529.982.2'`; `'529982247'` → `'529.982.247'`; `'5299822472'` → `'529.982.247-2'`; `'529982247259999'` → `'529.982.247-25'` (corta em 11 dígitos); `'a5b2c9'` → `'529'` (ignora letras).
- `maskCellphone`: `''` → `''`; `'1'` → `'(1'`; `'11'` → `'(11'`; `'119'` → `'(11) 9'`; `'1191234'` → `'(11) 91234'`; `'11912345'` → `'(11) 91234-5'`; `'11912345678'` → `'(11) 91234-5678'`.
- `maskCEP`: `'01001000'` → `'01001-000'`; `'01001'` → `'01001'`; `'010010'` → `'01001-0'`.

### 5. `src/lib/storage.test.ts`
- `readJSON('chave-que-nao-existe', 7)` = `7`.
- JSON quebrado: `localStorage.setItem('k', '{')` e `readJSON('k', 'padrao')` = `'padrao'` (sem lançar erro).
- `writeJSON('o', { a: 1 })` e `readJSON('o', null)` = `{ a: 1 }`.
- `newId()` devolve string não vazia e duas chamadas devolvem valores diferentes.

### 6. `src/services/catalog.test.ts` (importe `PROFESSIONALS` de `../data/professionals`)
- Dados de demonstração: `PROFESSIONALS` tem 40 itens, 10 por categoria; ids sem repetição; todo item tem `locais` com pelo menos 1 local, `avaliacao` entre 0 e 5, `precoMedio` maior que 0; `endereco` é `null` exatamente quando `locais` não inclui `'estabelecimento'`. NÃO teste maiúscula ou minúscula dos nomes.
- `filterProfessionals(PROFESSIONALS, { categoria: 'barbeiro' })` devolve 10, todos barbeiros.
- Com `categoria: 'barbeiro'`: `local: 'estabelecimento'` devolve 6 e `local: 'domicilio'` devolve 8; todos os itens devolvidos incluem o local pedido em `locais`.
- Busca sem acento e sem diferença de maiúscula: `busca: 'JOAO'` inclui um item com `nome === 'João Fernandes'`; `busca: 'corte'` devolve pelo menos 1 item e todos têm o termo no nome ou em algum serviço (compare sem acento e em minúsculas); `busca: 'zzzz'` devolve `[]`.
- Ordenação: `ordenar: 'menor-preco'` devolve `precoMedio` em ordem não decrescente; `'maior-preco'` em ordem não crescente; `'avaliacao'` com `avaliacao` em ordem não crescente (confira com um laço comparando vizinhos).
- Não altera a entrada: copie `[...PROFESSIONALS]`, chame com `ordenar: 'menor-preco'` e confirme que `PROFESSIONALS` continua igual à cópia.
- `await listFeatured('barbeiro')` devolve os nomes `['Diego Santos', 'Matheus Souza', 'Gabriel Martins']`; `listFeatured('cabeleireiro')` devolve `['Ana Silva', 'Juliana Lima', 'Sofia Ribeiro']`; `listFeatured('manicure')` devolve `['Beatriz Costa', 'Marcela Pereira', 'Monica Ferreira']`; `listFeatured('maquiador')` devolve `['Clara Souza', 'Isabela Ribeiro', 'Gabriela Lima']`; `listFeatured('barbeiro', 2)` tem 2 itens.
- `await getProfessional('barbeiro-diego-santos')` tem `nome` `'Diego Santos'`; `await getProfessional('x')` = `null`.
- `await listProfessionals({ categoria: 'manicure' })` tem 10 itens.

### 7. `src/services/cep.test.ts`
Crie um falso: `const falso = (corpo: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => corpo }) as Response) as unknown as typeof fetch;` (ajuste os tipos até o `typecheck` passar, sem `any`).
- CEP curto (`'123'`): rejeita com `CepError` de `kind: 'invalido'` e NÃO chama o fetcher.
- Sucesso: com corpo `{ logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' }` e CEP `'01001-000'`, devolve `{ logradouro: 'Praça da Sé', bairro: 'Sé', cidade: 'São Paulo', uf: 'SP' }` e o fetcher foi chamado uma vez com `'https://viacep.com.br/ws/01001000/json/'`.
- Corpo `{ erro: true }`: rejeita com `CepError` de `kind: 'nao-encontrado'` e mensagem `'CEP não encontrado.'`.
- Fetcher que lança erro (`vi.fn(async () => { throw new Error('x'); })`): `CepError` de `kind: 'rede'`.
- Resposta com `ok: false`: `CepError` de `kind: 'rede'`.
- Corpo `{}` (campos ausentes): devolve strings vazias nos 4 campos.
- Use `await expect(...).rejects.toMatchObject({ kind: 'invalido' })` ou `toBeInstanceOf(CepError)`.

### 8. `src/services/auth.test.ts` (tudo `async`)
Use este cadastro de exemplo: `{ nome: 'Ana', sobrenome: 'Souza', email: 'ana@exemplo.com', celular: '(11) 91234-5678', cpf: '529.982.247-25', nascimento: '2000-06-15', senha: 'abc12345', endereco: null }`.
- `signUp` devolve o usuário com `nome`, `sobrenome`, `email` e `celular: '11912345678'` (só dígitos), sem as chaves `senhaHash` nem `sal` no objeto devolvido, `endereco: null` e `id` não vazio.
- Honestidade dos dados: depois do `signUp`, o texto bruto de `localStorage.getItem('glam:users')` NÃO contém `'abc12345'` (senha) e NÃO contém `'52998224725'` nem `'529.982.247-25'` (CPF). Contém `'senhaHash'`.
- `signUp` normaliza: e-mail `'  ANA@Exemplo.com '` fica `'ana@exemplo.com'`; `nome` com espaços nas pontas é aparado.
- E-mail repetido (mesmo e-mail, até com maiúsculas) rejeita com `AuthError` e mensagem `'Já existe uma conta com este e-mail.'`.
- Sessão: depois do `signUp`, `currentUser()` devolve o usuário; depois de `signOut()`, devolve `null`.
- `signIn('ana@exemplo.com', 'abc12345')` funciona (também com e-mail em maiúsculas e espaços) e deixa `currentUser()` preenchido.
- Senha errada e e-mail desconhecido rejeitam com `AuthError` e a MESMA mensagem `'E-mail ou senha incorretos.'`.
- `currentUser()` devolve `null` quando `localStorage` tem `glam:session` apontando para um id inexistente (`localStorage.setItem('glam:session', JSON.stringify('id-que-nao-existe'))`).

### 9. `src/services/bookings.test.ts` (tudo `async`)
Fixture: `const endereco = { cep: '01001-000', logradouro: 'Praça da Sé', numero: '10', complemento: '', bairro: 'Sé', cidade: 'São Paulo', uf: 'SP' };` e uma função `novo(over = {})` que devolve `NewBookingInput` com `professionalId: 'barbeiro-diego-santos'`, `servico: 'Corte'`, `data: '2026-12-18'`, `horario: '10:00'`, `local: 'estabelecimento'`, `endereco: null`, `paraQuem: 'Ana Souza'`, mesclado com `over`.
- `createBooking('u1', novo())` devolve `status: 'confirmado'`, `userId: 'u1'`, `id` não vazio e `criadoEm` não vazio.
- Conflito: segundo `createBooking` do mesmo profissional, data e horário rejeita com `BookingError` e mensagem `'Esse horário acabou de ser reservado. Escolha outro.'` (mesmo com outro `userId`).
- Mesmo horário em outro profissional, ou outro horário no mesmo profissional, ou outro dia, NÃO conflita.
- Domicílio sem endereço (`local: 'domicilio', endereco: null`) rejeita com `BookingError` `'Informe o endereço do atendimento.'`; com endereço funciona e guarda o endereço.
- `takenSlots('barbeiro-diego-santos', '2026-12-18')` devolve `['10:00']` depois de uma reserva e `[]` para outra data.
- `cancelBooking('u1', id)`: o horário volta a ficar livre (`takenSlots` devolve `[]`) e um novo `createBooking` no mesmo horário funciona; o agendamento cancelado continua em `listBookings('u1')` com `status: 'cancelado'`.
- `cancelBooking('outro-usuario', id)` rejeita com `BookingError` `'Agendamento não encontrado.'`; `cancelBooking('u1', 'id-falso')` idem.
- `getBooking('u1', id)` devolve a reserva; `getBooking('outro-usuario', id)` devolve `null`.
- `listBookings('u1')`: só as reservas de `u1`, em ordem crescente de data e horário (crie 3 reservas fora de ordem e confira a ordem dos horários).

### Se um caso falhar
1. Confira se o seu teste escreveu o valor esperado exatamente como está neste brief.
2. Se estiver igual e o código se comportar diferente, NÃO altere o código de produção, NÃO pule (`skip`) nem apague o caso: deixe-o falhando e registre no relato, em "Achados", o arquivo, o nome do teste, a entrada, o esperado e o obtido. O Orquestrador decide o que fazer.
3. Se o `typecheck` ou o `lint` reclamar do teste, ajuste só o teste.

## Critérios de aceite (observáveis)
- [ ] C1: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam (ver nota sobre arquivos de outros executores).
- [ ] Existem os 9 arquivos de teste da lista, e todos os casos acima estão cobertos.
- [ ] `npm test` mostra todos os arquivos `src/lib/*.test.ts` e `src/services/*.test.ts` passando, sem teste pulado (`skip`, `todo`) e sem `console.error` do teste. Se algum caso falhar por causa do código de produção, ele fica falhando e aparece nos achados (ver "Se um caso falhar").
- [ ] Nenhum arquivo fora da lista foi criado ou editado (confira com `git status --short` que só aparecem os 9 arquivos novos mais o que os outros executores criaram).
- [ ] Nenhum teste faz requisição de rede real; nenhum teste depende da data de hoje (sempre data de referência fixa).
- [ ] C11 aplicável: nenhum travessão nos arquivos, nenhuma menção a ferramenta de IA.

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

Para rodar só os seus testes durante o trabalho: `npx vitest run src/lib src/services`.

## A confirmar (NÃO decida; só relate se notar algo a mais)
- `src/data/professionals.ts` tem um nome com minúscula inicial (`'fernanda Silva'`, id `maquiador-fernanda-silva`). É dado da base congelada: por isso o brief proíbe testar maiúscula dos nomes. O Orquestrador decide se corrige o dado.
- Em `signIn`, e-mail inexistente devolve o erro antes de calcular o hash, então existe diferença de tempo entre e-mail existente e inexistente. Em uma demonstração local isso não importa; não teste nem mude, só relate se achar relevante para o futuro backend.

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
Em português: arquivos alterados, achados com arquivo e linha, comandos rodados e resultados (passou, falhou, não executado, cada um com contagem ou motivo), limites, próximo passo. Nunca diga que passou sem ter executado.
