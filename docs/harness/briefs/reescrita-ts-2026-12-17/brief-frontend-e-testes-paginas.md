# Brief: Frontend E, testes de página (fase 2)
Para: Frontend
Objetivo: escrever os testes de página (Vitest + Testing Library) que provam os critérios C2 a C10 e C11, usando o helper `renderRoute`, sem alterar nenhuma página.
Por quê: os testes protegem os fluxos centrais (filtrar, reservar, cadastrar, entrar, cancelar) contra regressão e rodam na CI a cada PR.

**Esta é a fase 2: só comece depois que os briefs A, B, C e D estiverem entregues e aceitos pelo Orquestrador.** Se alguma das páginas ainda for um esqueleto (um `<h1>` com o nome do arquivo, por exemplo `HomePage`), pare e avise o Orquestrador.

## Leitura obrigatória (antes de qualquer edição)
1. `AGENTS.md`, `docs/harness/CONTEXTO.md`, `docs/harness/REGRAS.md` (inteiro, sem pular seção) e `docs/harness/FLUXO.md`.
2. Este brief, até o fim.
3. Os arquivos da base compartilhada citados em "Contexto mínimo" (só leitura).

Se algo neste brief estiver ambíguo, ou pedir uma decisão que ele não tomou, pare e devolva a pergunta ao Orquestrador. Não adivinhe.

Leia também os briefs `brief-frontend-a-home-sobre-404.md`, `brief-frontend-b-categoria-perfil.md`, `brief-frontend-c-reserva.md` e `brief-frontend-d-conta.md` (mesma pasta) e, principalmente, o CÓDIGO REAL das páginas em `src/pages/*.tsx` e de `src/components/Calendar.tsx` e `AddressFields.tsx`. O código é a fonte da verdade para os textos: se um texto da tela for diferente do que está neste brief, escreva o teste com o texto do código e anote a diferença no relato (não altere a página).

## Contexto mínimo
Seções de `docs/harness/CONTEXTO.md`: 4, 5 e 6. Plano: critérios C2 a C11.

Ambiente de teste já pronto (não mexa em `src/test/**`, `vite.config.ts` nem em `package.json`): Vitest com `globals: true` (use `describe`, `it`, `expect`, `vi`, `beforeEach`, `afterEach` sem importar), `jsdom`, `@testing-library/react`, `@testing-library/user-event` e `@testing-library/jest-dom` (matchers como `toBeInTheDocument`, `toBeDisabled`, `toHaveValue`) já instalados. `src/test/setup.ts` roda `cleanup()` e `localStorage.clear()` depois de cada teste.

### Helper de rota (somente leitura): `src/test/renderRoute.tsx`
```tsx
export function renderRoute(path: string)  // devolve { router, ...resultado do render do Testing Library }
```
Renderiza o app inteiro (`Layout` com Header e Footer, rotas e `AuthProvider`) numa rota. O `router` é um `createMemoryRouter`: leia a rota atual com `router.state.location.pathname`, `.search` e `.hash`. Exemplo:
```tsx
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';

it('abre a categoria', async () => {
  renderRoute('/profissionais/barbeiro');
  expect(await screen.findByRole('heading', { level: 1, name: 'Barbeiros' })).toBeInTheDocument();
});
```
O Header e o Footer repetem links (ex.: "Barbeiros"); para achar o que é da página use `within(screen.getByRole('main'))`.

### Cuidados obrigatórios (já testados; sem eles os testes quebram)
1. **Rolagem:** o jsdom não tem `scrollIntoView` e `window.scrollTo` imprime erro. Em TODO arquivo de teste de página, no topo do `describe`:
```ts
beforeEach(() => {
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});
```
2. **Espere o carregamento:** as páginas carregam dados com funções assíncronas. Sempre termine o teste depois de um `await screen.findBy...` ou `await waitFor(...)` do estado final, para não sobrar atualização fora de `act` (gera `console.error`).
3. **Usuário:** `const user = userEvent.setup();` e `await user.click(...)`, `await user.type(...)`, `await user.selectOptions(...)`. Campo `type="date"` aceita `await user.type(campo, '2000-06-15')`.
4. **Entrar sem passar pela tela:** para testar página protegida, crie a conta pelo serviço ANTES de renderizar (a sessão fica no `localStorage`, e o `AuthProvider` a lê ao montar):
```ts
import { signUp, signOut } from '../services/auth';
const CONTA = { nome: 'Ana', sobrenome: 'Souza', email: 'ana@exemplo.com', celular: '(11) 91234-5678', cpf: '529.982.247-25', nascimento: '2000-06-15', senha: 'abc12345', endereco: null };
async function criarContaLogada() { return signUp(CONTA); }              // devolve o User (use user.id)
async function criarContaSemLogin() { await signUp(CONTA); signOut(); }   // conta existe, sessão não
```
   Copie esse trecho em cada arquivo que precisar (não crie arquivo auxiliar novo).
5. **Data fixa** (só nos arquivos de reserva, confirmação e minha conta): `beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0)); });` e `afterEach(() => { vi.useRealTimers(); });`. Assim "hoje" é quinta-feira, 17/12/2026, 10:00. Use `toFake: ['Date']` (só a data), nunca fake de `setTimeout`.
6. **Rede:** nenhum teste faz requisição real. A ViaCEP é simulada com `vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' }) }) as Response));` e, em `afterEach`, `vi.unstubAllGlobals();`.
7. **Simular falha de serviço:** `import * as catalog from '../services/catalog'; vi.spyOn(catalog, 'listProfessionals').mockRejectedValue(new Error('falha'));` e, em `afterEach`, `vi.restoreAllMocks();` (funciona; já testado).
8. Nomes das opções `choice` (radio) vêm do texto do `<label>`: `screen.getByRole('radio', { name: 'No estabelecimento' })`. Botões do calendário têm nome longo, ex.: `screen.getByRole('button', { name: 'sexta-feira, 18 de dezembro' })`.


## Pode tocar (caminhos exatos; só estes, todos arquivos novos)
- `src/pages/routes.test.tsx`
- `src/pages/HomePage.test.tsx`
- `src/pages/AboutPage.test.tsx`
- `src/pages/CategoryPage.test.tsx`
- `src/pages/ProfessionalPage.test.tsx`
- `src/pages/BookingPage.test.tsx`
- `src/pages/BookingDonePage.test.tsx`
- `src/pages/SignUpPage.test.tsx`
- `src/pages/LoginPage.test.tsx`
- `src/pages/AccountPage.test.tsx`

## Não tocar
- Qualquer outro arquivo. Em especial NENHUMA página (`src/pages/*.tsx`, exceto criar `*.test.tsx` ao lado), nenhum componente, serviço, lib, dado, estilo, `src/test/**`, `src/App.tsx`, `package.json` e configs.
- Os testes de `src/lib/*.test.ts` e `src/services/*.test.ts` (são do executor de backend).
- Se um teste revelar defeito na página, NÃO corrija a página: deixe o teste falhando (não use `skip`, não apague) e registre no relato, em "Achados", o arquivo, o nome do teste, o esperado e o obtido.

## Passos
Escreva um arquivo por item. Os textos entre aspas são os da tela (confira no código antes). Use dados reais do catálogo:
- Ana Silva: id `cabeleireiro-ana-silva`, os dois locais, endereço "Rua Flores, 123, Centro", serviços "Corte feminino", "Tintura", "Escova", nota 4,9, preço médio R$ 150.
- Lucas Oliveira: id `cabeleireiro-lucas-oliveira`, só domicílio, sem endereço, serviços "Corte masculino", "Penteado", "Hidratação".
- Camila Pereira: id `cabeleireiro-camila-pereira`, só estabelecimento, endereço "Avenida Paulista, 200, São Paulo", serviços "Corte feminino", "Alisamento", "Mechas".
- Barbeiros: 10 no total; 6 no estabelecimento; 8 em casa; mais barato André Pereira; mais caro Matheus Souza; melhor avaliado Diego Santos; busca `joao` acha só João Fernandes.

### 1. `src/pages/routes.test.tsx` (C2, C11 e 404)
- Para cada rota pública (`/`, `/profissionais/barbeiro`, `/profissionais/cabeleireiro`, `/profissionais/manicure`, `/profissionais/maquiador`, `/profissional/cabeleireiro-ana-silva`, `/quem-somos`, `/criar-conta`, `/entrar`): renderize (um `it` por rota, use `it.each`), espere o `<h1>` esperado (ou o conteúdo principal) e confirme que `console.error` NÃO foi chamado (`const erro = vi.spyOn(console, 'error').mockImplementation(() => {})` antes; `expect(erro).not.toHaveBeenCalled()` no fim; `vi.restoreAllMocks()` depois).
- Mesmo para rotas protegidas com conta logada: `/reservar/cabeleireiro-ana-silva` (espere o h1 "Reservar com Ana Silva") e `/minha-conta` (h1 "Minha conta"). Fixe a data (cuidado 5).
- 404: `/qualquer-coisa` mostra o `<h1>` "Página não encontrada" e o link "Voltar para a página inicial"; clicar leva a `router.state.location.pathname === '/'`. Também `/profissionais/invalida`, `/profissional/nao-existe` e (logado) `/reservar/nao-existe` mostram "Página não encontrada".
- Protegidas sem login: `/reservar/cabeleireiro-ana-silva`, `/agendamento/qualquer-id` e `/minha-conta` terminam em `pathname === '/entrar'` com `search` contendo `voltar=`.
- C11 em texto visível: para cada rota pública acima, `document.body.textContent` NÃO casa `/[\u2013\u2014]/` (travessão), NÃO casa `/cla[u]de|anthrop[i]c|chat[g]pt|copilo[t]/i` (escrito com colchetes para o próprio arquivo não conter o nome), e `document.querySelector('hr')` é `null`, e nenhum `img` tem `src` que comece com `http`.

### 2. `src/pages/HomePage.test.tsx` (C4)
- Mostra o h1 "Profissionais de beleza na sua casa ou no estabelecimento." e os links "Encontrar um profissional" e "Como funciona" (dentro de `main`).
- Existem elementos com `id` `como-funciona`, `vantagens` e `profissionais` (`document.getElementById`).
- "Como funciona?" tem 4 itens (`within(document.getElementById('como-funciona')!).getAllByRole('listitem')` tem 4) e o primeiro contém "Navegue pelas categorias de profissionais"; "Vantagens" tem 6 títulos `h3`, incluindo "Atendimento personalizado" e "Atendimento emergência".
- Depois de carregar (`await screen.findByRole('region', { name: 'Barbeiros' })`): cada região "Barbeiros", "Cabeleireiros", "Manicures" e "Maquiadores" tem exatamente 3 `article`; a região "Cabeleireiros" mostra "Ana Silva", "Juliana Lima" e "Sofia Ribeiro"; cada região tem o link "Ver todos os barbeiros", "Ver todos os cabeleireiros", "Ver todas as manicures" e "Ver todos os maquiadores" com `href` `/profissionais/barbeiro`, `/profissionais/cabeleireiro`, `/profissionais/manicure` e `/profissionais/maquiador`.
- O mosaico (`screen.getByRole('list', { name: 'Categorias de profissionais' })`) tem 4 links para as 4 categorias.
- Âncora: `renderRoute('/#vantagens')` chama `Element.prototype.scrollIntoView` (o mock), e o contexto da chamada (`(Element.prototype.scrollIntoView as ReturnType<typeof vi.fn>).mock.contexts[0]`) tem `id` `'vantagens'`.
- Menu: `renderRoute('/quem-somos')`; dentro de `screen.getByRole('navigation', { name: 'Principal' })` clique no link "Como funciona"; `router.state.location.pathname === '/'` e `hash === '#como-funciona'`. Repita para "Vantagens" (`#vantagens`).
- Erro: com `vi.spyOn(catalog, 'listFeatured').mockRejectedValue(new Error('falha'))` aparece o alerta "Não foi possível carregar os profissionais. Tente novamente mais tarde."

### 3. `src/pages/AboutPage.test.tsx`
- h1 "Quem somos?"; o texto "Técnico em TI no Colégio Nossa Senhora de Lourdes" aparece; h2 "Nossa missão no T.I.".
- Os 3 membros com função: "Vitor Longaretti" + "UX Writing", "Vitor Rampazzi" + "Coding", "Gabriel Gomes" + "Web Designer". Nenhum `img` na página (`within(main).queryAllByRole('img')` tem 0 itens).

### 4. `src/pages/CategoryPage.test.tsx` (C5)
Rota `/profissionais/barbeiro`.
- h1 "Barbeiros"; depois de carregar, o texto "10 profissionais encontrados" e 10 `article`.
- Filtro de local: marcar o radio "No estabelecimento" mostra "6 profissionais encontrados"; "Na sua casa" mostra "8 profissionais encontrados"; "Todos" volta para 10.
- Busca: digitar `joao` no campo "Buscar por nome ou serviço" mostra "1 profissional encontrado" e "João Fernandes".
- Ordenação (`await user.selectOptions(screen.getByLabelText('Ordenar por'), 'Menor preço')`): o primeiro `article` (`getAllByRole('article')[0]`) contém "André Pereira"; com "Maior preço" contém "Matheus Souza"; com "Melhor avaliação" contém "Diego Santos".
- Vazio: digitar `zzzz` mostra "Nenhum profissional encontrado com esses filtros." e nenhum `article`; clicar em "Limpar filtros" volta a "10 profissionais encontrados" e o campo de busca fica vazio.
- Cada cartão tem o link "Detalhes" com `href` `/profissional/<id>` (confira o do primeiro) e o link "Reservar" com `href` `/reservar/<id>`.
- Categoria inválida (`/profissionais/invalida`): h1 "Página não encontrada".
- Erro: com `vi.spyOn(catalog, 'listProfessionals').mockRejectedValue(new Error('falha'))` aparece "Não foi possível carregar os profissionais. Tente novamente."
- Aviso de demonstração: aparece "Profissionais, avaliações e preços de demonstração. Nenhum deles é uma pessoa real."

### 5. `src/pages/ProfessionalPage.test.tsx` (C6)
- `/profissional/cabeleireiro-ana-silva`: h1 "Ana Silva"; "Cabeleireiro"; nota "4,9" (`getByLabelText('Avaliação 4,9 de 5')`); "Preço médio: R$ 150" (compare ignorando o espaço não separável: use `getByText(/Preço médio: R\$\s*150/)`); etiquetas "Na sua casa" e "No estabelecimento"; "Endereço do estabelecimento: Rua Flores, 123, Centro"; os 3 serviços; parte da bio ("Especialista em cortes e colorações"); o link "Reservar" com `href` `/reservar/cabeleireiro-ana-silva`; o link "Voltar para Cabeleireiros" com `href` `/profissionais/cabeleireiro`.
- `/profissional/cabeleireiro-lucas-oliveira`: mostra "Atende só em domicílio" e NÃO mostra "Endereço do estabelecimento".
- `/profissional/cabeleireiro-camila-pereira`: mostra "Endereço do estabelecimento: Avenida Paulista, 200, São Paulo" e NÃO mostra "Atende só em domicílio".
- `/profissional/nao-existe`: h1 "Página não encontrada".
- Erro: com `vi.spyOn(catalog, 'getProfessional').mockRejectedValue(...)` aparece "Não foi possível carregar este perfil. Tente novamente."

### 6. `src/pages/BookingPage.test.tsx` (C7). Use data fixa (cuidado 5) e `criarContaLogada()` antes de renderizar.
Com "hoje" = quinta 17/12/2026 10:00:
- Sem login: `renderRoute('/reservar/cabeleireiro-ana-silva')` termina em `/entrar` com `search` `?voltar=%2Freservar%2Fcabeleireiro-ana-silva`.
- Logado em `/reservar/cabeleireiro-ana-silva`: h1 "Reservar com Ana Silva"; aviso "Demonstração: este agendamento fica salvo só neste navegador e não é enviado a nenhum profissional."; os 3 serviços como radios.
- Calendário: o botão "quarta-feira, 16 de dezembro" está desabilitado; "quinta-feira, 17 de dezembro" e "sexta-feira, 18 de dezembro" estão habilitados; "Mês anterior" desabilitado; clicar em "Próximo mês" mostra o título "Janeiro de 2027" e "Mês anterior" fica habilitado.
- Horários: antes de escolher o dia aparece "Escolha um dia para ver os horários."; escolher "quinta-feira, 17 de dezembro" deixa os radios "09:00" e "10:00" desabilitados e "11:00" habilitado; escolher "sexta-feira, 18 de dezembro" habilita "09:00" a "19:00" (11 radios).
- Horário ocupado: antes de renderizar, `await createBooking(user.id, { professionalId: 'cabeleireiro-ana-silva', servico: 'Tintura', data: '2026-12-18', horario: '10:00', local: 'estabelecimento', endereco: null, paraQuem: 'Ana Souza' })` (importe de `../services/bookings`); ao escolher "sexta-feira, 18 de dezembro", o radio "10:00" está desabilitado e "11:00" não.
- Locais: Ana mostra os radios "Na sua casa" e "No estabelecimento" (nenhum marcado); Lucas (`/reservar/cabeleireiro-lucas-oliveira`) mostra só "Na sua casa" (marcado) e o grupo "Endereço do atendimento"; Camila (`/reservar/cabeleireiro-camila-pereira`) mostra só "No estabelecimento" (marcado) e o texto "Endereço do estabelecimento: Avenida Paulista, 200, São Paulo".
- Validação: clicar em "Confirmar agendamento" sem preencher mostra "Confira os campos destacados abaixo.", "Escolha o serviço.", "Escolha o dia." e "Escolha onde quer ser atendido." (Ana). Nenhum agendamento é criado (`localStorage.getItem('glam:bookings')` é `null`).
- Outra pessoa: marcar "Outra pessoa" mostra o campo "Nome da pessoa"; enviar o formulário completo com o nome vazio mostra "Informe o nome de quem vai receber o atendimento."
- Endereço em domicílio (Lucas): enviar com serviço, dia e horário mas sem endereço mostra "Informe um CEP válido.", "Informe a rua ou avenida.", "Informe o número.", "Informe o bairro.", "Informe a cidade." e "Informe a UF."
- ViaCEP: com o `fetch` simulado (cuidado 6), digitar `01001000` no campo "CEP" e clicar "Buscar CEP" preenche "Rua ou avenida" com "Praça da Sé", "Bairro" com "Sé", "Cidade" com "São Paulo" e "UF" com "SP", e mostra "Endereço preenchido. Confira o número e o complemento."; o `fetch` foi chamado com `'https://viacep.com.br/ws/01001000/json/'`.
- ViaCEP com falha: com `fetch` que rejeita (`vi.fn(async () => { throw new Error('rede'); })`), aparece "Não foi possível consultar o CEP agora. Preencha o endereço manualmente." e os campos continuam editáveis (digitar em "Rua ou avenida" funciona).
- Fluxo feliz em estabelecimento (Ana): marcar "Corte feminino", clicar "sexta-feira, 18 de dezembro", marcar "10:00", marcar "No estabelecimento", clicar "Confirmar agendamento"; esperar `router.state.location.pathname` começar com `/agendamento/` e aparecer o h1 "Agendamento confirmado". Conferir em `localStorage.getItem('glam:bookings')` (texto) que contém `"status":"confirmado"`.
- Fluxo feliz em domicílio (Lucas) com ViaCEP simulado: preencher serviço, dia, horário, CEP + "Buscar CEP", "Número" `10`, enviar; termina em `/agendamento/<id>` e a confirmação mostra "Praça da Sé, 10, Sé, São Paulo, SP, CEP 01001000".
- Conflito: criar a mesma reserva por `createBooking` depois de a página abrir e antes de enviar (ou usar `vi.spyOn(bookings, 'createBooking').mockRejectedValue(new bookings.BookingError('Esse horário acabou de ser reservado. Escolha outro.'))`) mostra essa mensagem no alerta e fica em `/reservar/...`.

### 7. `src/pages/BookingDonePage.test.tsx`
Use data fixa e `criarContaLogada()`; crie a reserva com `createBooking(user.id, { professionalId: 'cabeleireiro-ana-silva', servico: 'Tintura', data: '2026-12-18', horario: '10:00', local: 'estabelecimento', endereco: null, paraQuem: 'Ana Souza' })`.
- `renderRoute('/agendamento/' + booking.id)`: h1 "Agendamento confirmado"; mostra "Ana Silva", "Tintura", "sexta-feira, 18 de dezembro de 2026", "10:00", "No estabelecimento", "Rua Flores, 123, Centro", "Ana Souza"; links "Ver meus agendamentos" (`/minha-conta`) e "Voltar para a página inicial" (`/`); aviso de demonstração.
- Reserva cancelada (`cancelBooking`) mostra o h1 "Agendamento cancelado".
- Id inexistente, ou id de reserva de OUTRO usuário (crie a reserva com `createBooking('outro-usuario', ...)`): h1 "Página não encontrada".
- Sem login termina em `/entrar`.

### 8. `src/pages/SignUpPage.test.tsx` (C8)
Rota `/criar-conta` (sem login).
- h1 "Criar conta"; aviso que começa com "Demonstração: a conta fica salva só neste navegador"; a dica "Usado só para conferir o número. Não é guardado."; NÃO existem campos com rótulo contendo "cartão", "CEP" ou "Rua" (`queryByLabelText(/cartão|CEP|rua/i)` é `null`).
- Enviar vazio ("Criar sua conta"): aparecem os 9 alertas de campo (`screen.getAllByRole('alert')` tem 9) com "Informe o nome.", "Informe o sobrenome.", "Informe a data de nascimento.", "Informe um celular válido com DDD.", "CPF inválido.", "Informe um e-mail válido." e "A senha precisa ter pelo menos 8 caracteres."; e o foco vai para o campo "Nome".
- Menor de idade: nascimento `2015-01-01` mostra "É preciso ter 18 anos ou mais." (data fixa 17/12/2026 se preferir, ou use uma data muito recente).
- Máscaras: digitar `52998224725` em "CPF" deixa o valor `529.982.247-25`; digitar `11912345678` em "Celular" deixa `(11) 91234-5678`.
- CPF `111.111.111-11` mostra "CPF inválido."; "Confirmar e-mail" diferente mostra "Os e-mails não são iguais."; senha `abc` mostra "A senha precisa ter pelo menos 8 caracteres."; `abcdefgh` mostra "Use letras e números na senha."; "Confirmar senha" diferente mostra "As senhas não são iguais."
- E-mail repetido: crie a conta antes por `criarContaSemLogin()`; preencher tudo com o mesmo e-mail mostra "Já existe uma conta com este e-mail." e continua em `/criar-conta`.
- Sucesso: preencher todos os campos válidos (nome `Ana`, sobrenome `Souza`, nascimento `2000-06-15`, celular `11912345678`, CPF `52998224725`, e-mail `ana@exemplo.com` nos dois campos, senha `abc12345` nas duas); `router.state.location.pathname` vira `/minha-conta`; o h1 "Minha conta" aparece; o link do cabeçalho mostra "Olá, Ana". Em `localStorage.getItem('glam:users')` NÃO aparecem `abc12345`, `52998224725` nem `529.982.247-25`.
- Erro de serviço: com `vi.spyOn(auth, 'signUp').mockRejectedValue(new Error('falha'))` (import `* as auth from '../services/auth'`) aparece "Não foi possível criar a conta agora. Tente novamente."

### 9. `src/pages/LoginPage.test.tsx` (C9)
Use `criarContaSemLogin()` antes de renderizar.
- `/entrar`: h1 "Faça seu login"; aviso de demonstração; os campos "E-mail" e "Senha"; link "Criar conta" para `/criar-conta` dentro de `main`.
- Enviar vazio ("Fazer login"): "Informe um e-mail válido." e "Informe a senha."
- Senha errada: o alerta "E-mail ou senha incorretos."; e-mail inexistente: o mesmo alerta; o campo e-mail mantém o valor digitado.
- Sucesso sem `voltar`: termina em `/minha-conta`.
- Sucesso com `voltar`: `/entrar?voltar=%2Freservar%2Fcabeleireiro-ana-silva` mostra "Entre para continuar." e, depois de entrar, termina em `pathname === '/reservar/cabeleireiro-ana-silva'`.
- `voltar` perigoso: `/entrar?voltar=%2F%2Foutro-site.com` e `/entrar?voltar=https%3A%2F%2Foutro-site.com` terminam em `/minha-conta`.
- Cabeçalho depois do login mostra "Olá, Ana".

### 10. `src/pages/AccountPage.test.tsx` (C10). Data fixa e `criarContaLogada()` antes.
- Sem login: termina em `/entrar` com `voltar=%2Fminha-conta` no `search`.
- Dados: h1 "Minha conta"; mostra "Ana Souza", "ana@exemplo.com", "(11) 91234-5678", "15/06/2000", "Não informado" (endereço) e a data de criação no formato `dd/mm/aaaa`.
- Listas: crie 3 reservas por `createBooking(user.id, ...)` para o profissional `barbeiro-diego-santos`: futura `2026-12-18` `10:00` (estabelecimento), passada `2026-12-10` `10:00`, e uma futura `2026-12-19` `10:00` que você cancela com `cancelBooking`. "Próximos agendamentos" mostra só a de 18/12 ("sexta-feira, 18 de dezembro de 2026 às 10:00", "Diego Santos", "No estabelecimento", "Para: Ana Souza"); "Histórico" mostra a de 10/12 com "Concluído" e a cancelada com "Cancelado".
- Vazio: sem reservas aparece "Você não tem agendamentos futuros." (com link "Encontrar um profissional") e "Seu histórico aparece aqui."
- Cancelar: clicar no botão com nome `/Cancelar agendamento com Diego Santos em 18\/12\/2026 às 10:00/` mostra "Cancelar este agendamento?"; "Manter agendamento" fecha a pergunta e a reserva continua nos próximos; "Sim, cancelar" move a reserva para o histórico com "Cancelado" e mostra "Você não tem agendamentos futuros."; o horário volta a ficar livre (`takenSlots('barbeiro-diego-santos', '2026-12-18')` devolve `[]`).
- Sair: clicar em "Sair" leva a `pathname === '/'` (use `waitFor`), NÃO a `/entrar`; o cabeçalho volta a mostrar o link "Entrar"; `localStorage.getItem('glam:session')` é `null`.
- Erro: com `vi.spyOn(bookings, 'listBookings').mockRejectedValue(new Error('falha'))` aparece "Não foi possível carregar seus agendamentos. Tente novamente."

## Critérios de aceite (observáveis)
- [ ] C1: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam (ver nota).
- [ ] Existem os 10 arquivos da lista e cobrem os casos acima; nenhum teste foi pulado (`skip`, `todo`) ou apagado.
- [ ] Nenhum teste faz requisição de rede real, depende da data de hoje (fora da data fixa) ou do site de produção.
- [ ] Nenhuma página nem arquivo fora da lista foi alterado (`git status --short`).
- [ ] C2 a C10 e C11 têm ao menos um teste cada (cite no relato qual teste cobre qual critério).
- [ ] Nenhum `console.error` em `routes.test.tsx`.
- [ ] Nenhum travessão nos arquivos de teste; nenhuma menção a ferramenta de IA (o regex de nomes usa colchetes de propósito).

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

Para rodar só os seus testes durante o trabalho: `npx vitest run src/pages`.

## A confirmar (NÃO decida; só relate)
- Texto que o código da página tenha diferente do deste brief (liste arquivo e linha).
- Qualquer teste que só passe com um ajuste na página: relate como achado.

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
