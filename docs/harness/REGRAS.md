# Regras inegociáveis da Glam

Valem para todo agente. Quando esta nota conflitar com o código ou com uma instrução mais nova do dono, vale o código ou o dono, e o conflito é registrado.

## Gerais

1. **Dados:** nada inventado. Os 40 profissionais são dados de demonstração herdados do protótipo de 2024 e ficam marcados como fictícios. Dado ausente é `null` e aparece como "não informado", nunca como zero.
2. **Regra de negócio tem um único arquivo dono.** A interface não recalcula nem duplica regra: chama `src/services/*` e `src/lib/*`. Validação de CPF, e-mail, celular, CEP, senha e tamanho de texto só em `src/lib/validation.ts` (a lista de senhas comuns, que só o servidor confere, fica em `server/domain/common-passwords.ts`), e horários, fuso de São Paulo e grade do calendário só em `src/lib/calendar.ts`: o front e o servidor importam os mesmos dois arquivos. Filtro, busca e ordenação de profissionais só no servidor (`server/repositories/catalog.ts`). Regras de agendamento e conflito de horário só no servidor (`server/domain/booking-rules.ts` e a transação de `server/repositories/bookings.ts`).
3. **Segurança:** nenhum segredo, token, `.env`, certificado ou backup em código, log, relato, PR ou mensagem. Segredo só no servidor, em variável de ambiente. Senha nunca em texto puro (o servidor guarda hash Argon2id). Não guardar CPF nem dados de cartão. Entrada sempre validada no servidor, mesmo quando o front já valida. Permissão sempre conferida na API, pela sessão. SQL sempre parametrizado. Nunca usar `dangerouslySetInnerHTML`.
4. **Produção:** teste nunca usa o site nem o banco de produção: usa banco descartável local (`docker compose`, MySQL em 127.0.0.1:3307 ou TiDB em 127.0.0.1:4000, nome terminado em `_teste`). Deploy, merge, migração em produção, plano pago e qualquer operação destrutiva só com autorização explícita do dono, na conversa, naquele momento.
5. **Autoria:** commits e PRs só com o nome do dono. Sem `Co-Authored-By` de IA, sem "Generated with", sem menção a ferramenta de IA em código, comentários, docs, relatos ou PR.
6. **Git:** branch de trabalho por missão, merge squash, nunca force push, nunca `reset --hard` nem `git clean`. Executores, QA e code review não fazem commit nem push.
7. **Escopo:** a menor mudança segura que resolve; não reescrever o que funciona; causa raiz explicada antes de corrigir. Executor não instala dependência e não toca arquivo fora do brief.
8. **Evidência:** nunca dizer que passou sem ter executado. Sempre três listas: passou, falhou e não executado (com o motivo).

## Específicas da Glam

- Manter a essência e a paleta original: fundo `#161515`, cartões `#111316` e `#212529`, texto `#949292`, branco nos títulos, destaque dourado `#FFD700` (hover `#EBE708`), rodapé `#585451`, fonte Inter, tema escuro. Usar só as variáveis de `src/styles/tokens.css`, nunca cor solta.
- Textos em português do Brasil, tom acolhedor e direto como no site original.
- Os 40 profissionais são fictícios e não recebem pedidos: o aviso do topo e o rodapé dizem isso em texto visível. Conta e agendamentos ficam guardados no servidor da Glam, e os avisos dizem isso sem prometer mais do que existe.
- Fotos: usar só as do protótipo original, já otimizadas em `public/img/` e referenciadas em `src/data/professionals.ts` (`foto`, `portfolio`) e `src/data/media.ts` (`HERO_PHOTOS`, `TEAM_PHOTOS`). O `Avatar` (iniciais) fica como reserva quando não há foto. Não apontar para imagem externa nem inventar caminho de foto.
- Pessoas reais (equipe da página "Quem somos") só com o texto que o dono já escreveu no site original. Agente não escreve dado novo de pessoa real.
- Responsivo em 320, 768 e 1280 px sem rolagem horizontal. Acessível: rótulos em todos os campos, foco visível, navegação por teclado, contraste AA.

## Preferências de texto do dono

Sem travessão em texto corrido e sem linhas divisórias decorativas.

## Nome de ferramenta de IA

Nenhum arquivo, pasta, comentário, commit ou PR do repositório leva o nome da ferramenta de IA. A única exceção é a configuração de modelo e esforço da equipe, nos papéis (`docs/harness/papeis/`) e na tabela do `AGENTS.md`.
