# Plano do Orquestrador: reescrita da Glam em TypeScript (17/12/2026)

Seções relevantes: CONTEXTO 1, 2, 4, 5, 7; REGRAS inteiras.

## Objetivo e porquê
Refazer o site da Glam (protótipo HTML/CSS/JS + Bootstrap de 2024) em Vite + React + TypeScript, a mesma base da Escola do Dividendo, deixando-o funcional e atual no frontend, sem perder a essência (tema escuro, cinza `#949292`, dourado `#FFD700`, fonte Inter, textos do original) para servir de portfólio no LinkedIn.

## Varredura do site antigo (linha de base)
- Páginas: `index.html` (hero com mosaico de fotos, "Como funciona" com 4 cartões, "Vantagens" com 6 cartões, 6 profissionais por categoria com modal de detalhes, rodapé), 4 páginas de categoria, `CriarConta.html` (dados pessoais, conta, endereço com ViaCEP, dados de cartão), `reservar.html` (calendário + local + horário + quem recebe), `concluido.html` (tabela fixa), `user.html` (dados pessoais reais do dono escritos no HTML), `usuarios.html` (lista de usuários fictícios), `quemsomos.html` (equipe do TCC).
- Problemas: todas as imagens (`img/`, `images/`, `imgC/`) nunca foram versionadas, então o site aparece quebrado; login e cadastro não fazem nada (só redirecionam); agendamento não guarda nada e "concluído" é uma tabela fixa; navbar e modais copiados em 10 arquivos; links "Como funciona" e "Vantagens" quebram fora da home; formulário pede número e CVV de cartão; calendário permite dia passado; IDs duplicados (`senha`, `horario`); `console.log` de cada clique; textos "barbeiro xpto" em `alt`.

## Decisões
- D1. Stack: Vite + React 19 + TypeScript estrito + React Router, sem Bootstrap e sem CDN de ícones. Testes com Vitest + Testing Library. Publicação prevista na Vercel (`vercel.json` com rewrite de SPA).
- D2. Paleta e tipografia originais preservadas em `src/styles/tokens.css`. Os botões vermelhos do calendário antigo (`#f90a39`) passam para o dourado, para unificar com o resto do site.
- D3. Fotos ausentes viram avatar com iniciais (`Avatar`). O hero troca o mosaico de fotos por um mosaico das 4 categorias (ícone + nome), mantendo a ideia de grade animada. Portfólio do profissional vira lista de serviços. Nada de URL de foto inventada.
- D4. Os 40 profissionais de demonstração foram portados para `src/data/professionals.ts`, com os mesmos nomes, notas, preços, serviços e bios, e marcados como fictícios.
- D5. Conta, login e agendamento funcionam de verdade no navegador (localStorage), com aviso visível de demonstração. Senha guardada só como hash com sal. CPF é validado e não é guardado. A seção de cartão sai do cadastro.
- D6. `usuarios.html` (lista de usuários) sai: era dado fictício de "admin" sem função. `user.html` vira `/minha-conta`, com os dados de quem está logado em vez de dados pessoais fixos no código.
- D7. Agendar exige login; quem não está logado vai para `/entrar?voltar=...` e volta ao agendamento depois.
- D8. Base compartilhada (tipos, dados, serviços, lib, estilos, Layout, Header, Footer, Icon, Avatar, Rating, ProfessionalCard, RequireAuth, DemoNotice, rotas) foi escrita pelo Orquestrador e é congelada para os executores: só leem e usam.
- D9. A "Quem somos" mantém o texto original do dono sobre a turma e o TCC e os três nomes com as funções (Vitor Longaretti, UX Writing; Vitor Rampazzi, Coding; Gabriel Gomes, Web Designer), com avatar de iniciais.

## Critérios de aceite (observáveis)
- C1. `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam sem erro.
- C2. Todas as rotas de `src/App.tsx` renderizam sem erro no console; rota desconhecida mostra a página 404 com link para a home.
- C3. Em 320, 768 e 1280 px não há rolagem horizontal em nenhuma rota.
- C4. Home: os links "Como funciona" e "Vantagens" do menu levam às seções certas a partir de qualquer página; cada categoria mostra 3 profissionais e um botão "Ver todos".
- C5. Categoria: filtro por local (todos, em casa, no estabelecimento), busca por nome ou serviço e ordenação (avaliação, menor preço, maior preço) mudam a lista; sem resultado mostra estado vazio com botão para limpar filtros; categoria inválida mostra 404.
- C6. Perfil: mostra nome, categoria, nota, preço médio, locais de atendimento, endereço quando houver (ou "Atende só em domicílio"), serviços e bio; botão "Reservar".
- C7. Reserva: não deixa escolher dia passado nem horário já ocupado ou já passado hoje; só oferece os locais que o profissional atende; em domicílio pede endereço com busca de CEP (ViaCEP) e preenchimento manual se a busca falhar; "outra pessoa" pede o nome; ao confirmar, cria o agendamento e leva para `/agendamento/:id`.
- C8. Cadastro: valida nome, sobrenome, nascimento (18 anos ou mais), celular, CPF (dígito verificador), e-mail igual à confirmação, senha (8+ com letras e números) igual à confirmação, e mostra o erro ao lado do campo; e-mail repetido mostra erro; sucesso entra logado e vai para `/minha-conta`.
- C9. Login: credencial errada mostra "E-mail ou senha incorretos."; certo volta para `?voltar=` ou `/minha-conta`.
- C10. Minha conta: mostra dados do usuário, próximos agendamentos e histórico; permite cancelar um agendamento futuro; botão "Sair".
- C11. Nenhum travessão em texto corrido visível, nenhuma menção a ferramenta de IA, nenhuma cor fora de `tokens.css` nos `.css` novos, nenhum `dangerouslySetInnerHTML`.

## Fases e responsáveis (um dono por arquivo)
| Fase | Executor | Arquivos (só estes) |
|---|---|---|
| F1 | Frontend A | `src/pages/HomePage.tsx`, `src/pages/HomePage.css`, `src/pages/AboutPage.tsx`, `src/pages/AboutPage.css`, `src/pages/NotFoundPage.tsx` |
| F1 | Frontend B | `src/pages/CategoryPage.tsx`, `src/pages/CategoryPage.css`, `src/pages/ProfessionalPage.tsx`, `src/pages/ProfessionalPage.css` |
| F1 | Frontend C | `src/components/Calendar.tsx`, `src/components/Calendar.css`, `src/components/AddressFields.tsx`, `src/pages/BookingPage.tsx`, `src/pages/BookingPage.css`, `src/pages/BookingDonePage.tsx` |
| F1 | Frontend D | `src/pages/SignUpPage.tsx`, `src/pages/LoginPage.tsx`, `src/pages/AuthPages.css`, `src/pages/AccountPage.tsx`, `src/pages/AccountPage.css` |
| F1 | Backend (testes) | `src/lib/*.test.ts`, `src/services/*.test.ts` |
| F2 | Frontend (testes de página) | `src/pages/*.test.tsx` |
| F3 | Code review + QA | só leitura e scripts fora de `src/` |
| F4 | Orquestrador | README.md, relato da missão |

Dependência: o Frontend D usa `AddressFields` do Frontend C no cadastro. Para não criar dependência, o Frontend D implementa o endereço do cadastro como opcional e não o inclui (endereço só é pedido na reserva em domicílio). F1 roda em paralelo; F2 depois de F1.
