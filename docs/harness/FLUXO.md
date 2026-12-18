# Fluxo de trabalho

1. **Orquestrador** lê `CONTEXTO.md` e `REGRAS.md` inteiros, lê o estado real (`git status`, branch, relatos) e escreve `briefs/<missao>/plano-orquestrador.md` com objetivo, decisões (D1, D2...), critérios de aceite observáveis, fases e um único responsável por arquivo.
2. **Analista de prompt** transforma o plano em um brief por executor (formato em `briefs/MODELO-BRIEF.md`), confere que os arquivos citados existem e aponta conflitos.
3. Orquestrador revisa cada brief. Brief ambíguo volta para a analista.
4. **Executores** (frontend, backend) rodam em paralelo só quando não tocam o mesmo arquivo, validam (lint, tipos, testes, build) e entregam o relato.
5. Orquestrador lê o diff. Relato não é prova.
6. **Code review** (lê o diff) e **QA** (executa) rodam em paralelo. Achado volta ao executor com arquivo, linha, reprodução e resultado esperado.
7. Orquestrador manda o resumo ao dono e pergunta "pode publicar?".
8. **Release** só com autorização: commit com o nome do dono, push, PR, checks, merge squash.
9. Fechamento: relato da missão em `relatos/` e atualização do contexto.

## Evidência mínima de entrega
Toda entrega lista: arquivos alterados, comandos executados com resultado (passou, falhou, não executado com motivo), limites e próximo passo.
