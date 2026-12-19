# Relato da missão: backend e banco MySQL (18 e 19/12/2026)

## O que entrou
- API de verdade em `/api`: uma função na Vercel (`api/index.ts`, Hono) com o código em `server/`. Rotas: saúde, catálogo (lista, perfil e horários ocupados), contas (cadastro e exclusão), sessão (entrar, sair e quem está logado) e agendamentos (listar, ver, criar e cancelar). O contrato completo está no `plano-orquestrador.md` desta missão.
- Banco MySQL: MySQL 8.4 nos testes locais e TiDB Cloud Starter (compatível com MySQL) em produção. Migrações versionadas em `db/migrations/`: 0001 é a estrutura e 0002 é o catálogo de demonstração, gerado a partir de `src/data/`. O migrador usa trava e confere o checksum de cada migração. O build de produção da Vercel roda as migrações; o de preview pula.
- Segurança:
  - senha com Argon2id; quando o e-mail não existe, o servidor confere um hash fictício para o tempo de resposta não denunciar quem tem conta;
  - lista das 5.000 senhas mais comuns recusada no servidor;
  - sessão com token aleatório e, no banco, só o SHA-256 dele;
  - cookie `__Host-` com `HttpOnly`, `Secure` e `SameSite=Strict`, válido por 7 dias sem uso e no máximo 30 dias;
  - conferência de `Origin` e `Sec-Fetch-Site` em todo pedido que muda dado;
  - corpo só JSON, até 16 KiB, validado com zod estrito;
  - limites de tentativa com chave HMAC (`APP_SECRET`), com o login falho reservado antes do Argon2;
  - CPF conferido e descartado, nunca gravado;
  - log sem dado pessoal;
  - TLS com verificação do certificado e do nome do servidor do banco;
  - CSP e cabeçalhos de segurança no site e na API, sem CORS;
  - preview nunca usa o banco de produção;
  - CodeQL e Dependabot no GitHub, e um job novo na CI que roda a API contra MySQL.
- Front ligado à API: `src/lib/api.ts`, serviços, `AuthContext` e páginas falam com o servidor. A fonte Inter passou a ser servida pelo próprio site, sem Google Fonts. Os dados antigos da demonstração no navegador são apagados. Os avisos dizem que conta e agendamentos ficam no servidor e que os profissionais são fictícios.
- Harness: plano, cinco briefs (backend, frontend, code review, segurança e QA), `REGRAS.md` e `CONTEXTO.md` atualizados, e este relato.

## Quem fez
Todos os papéis rodaram em Opus, esforço máximo, a pedido do dono.

| Etapa | Agente | Resultado |
|---|---|---|
| Plano e contrato (F1) | Orquestrador | decisões D1 a D23 e critérios A1 a A19; tipos, validação, calendário, senhas comuns e a estrutura 0001 testada no MySQL 8.4 e no TiDB 8.5.6 |
| Briefs (F2) | Pauta | 5 briefs |
| Backend (F3) | Tijolo | API, migrador, catálogo gerado e 157 testes de integração nos dois bancos |
| Frontend (F3) | Pincel | front ligado à API, API falsa para os testes de tela, 393 testes |
| Code review (F4) | Lupa | aprovado com ressalvas: 1 achado médio (limite de login em paralelo) e 2 baixos |
| Segurança (F4) | Lupa segurança | bloqueado por 1 achado alto (a mesma corrida no login) e 5 baixos |
| QA (F4) | Vigia | não apto: o proxy do Vite trocava o `Host` e todo POST levava 403 no navegador |
| Correções (F5) | Tijolo, Pincel e Orquestrador | todos os achados corrigidos, menos as ações do GitHub fixadas por etiqueta (ver Decisões) |
| Conferência (F6) | Lupa, Lupa segurança e Vigia | os três aprovaram com ressalvas, sem achado novo |

## Evidência final
- Passou:
  - lint, typecheck e build;
  - 393 de 393 testes do front em 23 arquivos;
  - 157 de 157 testes de integração da API em 13 arquivos no MySQL 8.4, e os mesmos 157 no TiDB 8.5.6;
  - migração num banco vazio, com 0001 e 0002 aplicadas; a segunda rodada não tinha nada a aplicar;
  - build de preview pulando a migração;
  - E2E no navegador, 323 de 323 verificações em 320, 768 e 1280 px: cadastro, sair, entrar, reserva em casa, cancelamento, reserva de novo do mesmo horário, sessão expirada e exclusão da conta, sem erro de console e sem rolagem horizontal;
  - cabeçalhos e CSP sem violação;
  - log da API sem e-mail, senha, CPF, IP, cookie ou query string;
  - `npm audit` sem vulnerabilidade;
  - ataques de corrida no login (12 e 25 pedidos em paralelo, 2 e 11 IPs) barrados no limite exato;
  - preview na Vercel, ainda sem banco: a função sobe, a reescrita entrega `/api/saude` à função com o caminho original, os cabeçalhos de segurança aparecem e a resposta é o 503 esperado sem `PREVIEW_DATABASE_URL`. O log cita só os nomes das variáveis que faltam;
  - CI do PR: qualidade, API no MySQL 8.4 e no TiDB 8.5.6, e CodeQL.
- Falhou: nada na rodada final.
- Não executado:
  - preview e produção na Vercel com banco, que dependem do banco criado pelo dono e da autorização;
  - TiDB Cloud de verdade (só o TiDB local);
  - navegadores além do Chromium e leitor de tela.

## Decisões
- Hospedagem do banco: TiDB Cloud Starter, grátis (escolha do dono em 18/12/2026).
- Uma função só na Vercel; migração no build de produção. O merge para a `main` com o "pode publicar?" do dono é a autorização da migração.
- CHECK do banco não é garantia (no TiDB fica desligado por padrão): a API valida tudo antes de gravar.
- Login falho: o pedido reserva a tentativa antes do Argon2 e o login certo devolve a reserva. Um 429 não devolve, o que só bloqueia a mais numa rajada (falha para o lado seguro).
- IP do cliente só pelo `x-real-ip`, que a borda da Vercel grava. A documentação da Vercel diz que ela sobrescreve esse cabeçalho e não repassa o que vem do cliente.
- O migrador nunca confia em `VERCEL=1` vindo do `.env`; `up` em host remoto sempre pede `--confirmar-remoto`.
- Senha comum: a conferência compara o texto da lista, guardada em base64 no repositório, e a senha da pessoa não passa por hash rápido nenhum. Na primeira versão a lista era de SHA-256 truncado, e o CodeQL do PR apontou isso como hash de senha fraco. Era falso positivo (o hash nunca era guardado), mas a troca tira a dúvida e dá o mesmo resultado nas 200 mil entradas conferidas.
- Node 22 fixo (`"engines": "22.x"`), igual à CI e aos testes. Com `>=22`, a Vercel usava o Node 26 e ia trocar de versão sozinha a cada lançamento.
- Riscos aceitos:
  - o cadastro responde 409 quando o e-mail já tem conta;
  - quem tiver 10 ou mais IPs consegue travar o login de outra pessoa por até 1 hora;
  - o catálogo não tem limite por IP (fica em cache na borda);
  - preview sem `PREVIEW_DATABASE_URL` responde 503;
  - as ações do GitHub ficam fixadas por etiqueta, com o Dependabot atualizando.

## Pendências com o dono
- Criar o banco no TiDB Cloud pela integração da Vercel e ligar no projeto glam.
- `APP_SECRET` no ambiente de produção.
- Autorizar a publicação: merge da PR 1 e depois desta, com a migração em produção.
- Conferir no primeiro deploy: o `x-real-ip` chegando, o `VERCEL=1` no build e o certificado do TiDB passando na verificação.
- Banco próprio para os previews (`PREVIEW_DATABASE_URL`), se quiser testar previews com dados.
- Subir o Node antes de abril de 2027, quando acaba o suporte do 22.

## Lições
- O atalho de texto no proxy do Vite (`'/api': 'http://...'`) liga `changeOrigin` e troca o `Host`. A conferência de origem quebrou só no navegador: o teste de unidade não pegou e o E2E pegou.
- Ler a contagem e só somar depois deixa rajadas passarem do limite. O certo é somar primeiro, ler depois e devolver no sucesso.
- `GREATEST(coluna - 1, 0)` em coluna `UNSIGNED` dá o erro 1690 no MySQL e no TiDB. A guarda vai no `WHERE`.
- O tamanho do e-mail se mede depois de normalizar: o `İ` vira 2 caracteres em minúsculas.
- O build da Vercel confere os tipos da função com o `tsconfig.json` mais perto dela e, quando esse arquivo não diz o `module`, desliga o `strict`. Sem `api/tsconfig.json`, o log do build mostrava erros que o `npm run typecheck` não mostra.
- Agentes no esforço máximo esgotaram o limite de uso da conta duas vezes, e o Docker caiu junto com a sessão parada. Retomar o agente e subir o Docker de novo resolveu.
