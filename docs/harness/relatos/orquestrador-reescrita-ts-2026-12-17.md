# Relato da missão: reescrita da Glam em TypeScript (17/12/2026)

## O que entrou
- Site refeito em Vite + React 19 + TypeScript estrito + React Router, sem Bootstrap nem CDN de ícones, com a paleta, o tema escuro e os textos do original.
- Rotas: home, lista por categoria (busca, filtro por local, ordenação), perfil, reserva (calendário, horários livres, local, endereço com ViaCEP), confirmação, cadastro, login, minha conta (próximos, histórico, cancelamento), quem somos e 404.
- Conta e agendamento funcionando no navegador (localStorage), com aviso visível de demonstração. Senha só como hash com sal; CPF e cartão não são guardados.
- Harness: papéis em `docs/harness/papeis/`, regras, contexto, fluxo, plano, briefs e este relato. CI em `.github/workflows/quality.yml`. `vercel.json` para SPA.

## Quem fez
| Etapa | Agente | Resultado |
|---|---|---|
| Plano e base | Orquestrador | plano-orquestrador.md, tipos, dados, serviços, lib, estilos, layout |
| Briefs | Pauta (Sonnet) | 8 briefs |
| F1 | 4 Pincel (Haiku) + Tijolo (Haiku) | páginas e 110 testes de lib e serviços; 2 ajustes devolvidos e corrigidos |
| F2 | Pincel (Haiku) | 98 testes de página |
| Code review | Lupa (Sonnet) | aprovado com ressalvas, 18 achados (5 médios), nenhum alto |
| Rodada 2 | Tijolo + Pincel (Haiku) | correções decididas pelo Orquestrador |
| QA | Vigia (Haiku) | 1ª rodada não apto (Sair caía em /entrar); após correção, apto com ressalvas |

## Evidência final (QA, 2ª rodada)
- Passou: lint, typecheck, 218 de 218 testes em 19 arquivos, build, 410 de 410 verificações de tela em 320, 768 e 1280 px (sem rolagem horizontal, sem erro de console, fluxos completos).
- Falhou: nada.
- Não executado: contraste AA medido por ferramenta, leitor de tela, navegadores além do Chromium, fonte Inter real (CDN bloqueada no teste).

## Decisões
- D-A1: pagamento pela plataforma, pacotes e atendimento de emergência ficam com "Em breve".
- D-A2: "TCC de 2024" acima do texto original de Quem somos.
- Cartão mostra "Preço médio" (o dado é média, não piso).
- Histórico mostra "Data passada" para agendamento confirmado que já passou.
- Regra de agendamento futuro e de dia passado só em `src/lib/calendar.ts`; `cancelBooking` recusa passado e já cancelado.
- Sair: navegação e saída na mesma transição do React (causa raiz: troca de rota em transição de prioridade baixa).

## Pendências com o dono
- Fotos reais dos profissionais e da equipe.
- Textos de Quem somos no presente ("terceiro ano", "Neste ano").
- Backend e banco.

## Lições
- Teste em jsdom passou e o navegador falhou no Sair: fluxo com troca de rota e de sessão precisa de verificação no navegador real.
- Executores em paralelo na mesma pasta disputaram o build; o relato de "falha externa" funcionou.
