# Glam: entrada para agentes

Atue conforme o seu papel em `docs/harness/papeis/`. A sessão principal é o Orquestrador.

Leitura obrigatória, inteira, antes de qualquer tarefa:
1. `docs/harness/CONTEXTO.md`
2. `docs/harness/REGRAS.md`
3. `docs/harness/FLUXO.md`
4. o seu brief em `docs/harness/briefs/<missao>/`

| Papel | Arquivo | Modelo e esforço |
|---|---|---|
| Orquestrador | sessão principal | Opus, xhigh |
| Analista de prompt (Pauta) | `docs/harness/papeis/analista-prompt.md` | Sonnet, alto |
| Frontend (Pincel) | `docs/harness/papeis/frontend.md` | Haiku, médio |
| Backend (Tijolo) | `docs/harness/papeis/backend.md` | Haiku, médio |
| QA (Vigia) | `docs/harness/papeis/qa.md` | Haiku, médio |
| Code review (Lupa) | `docs/harness/papeis/code-review.md` | Sonnet, alto |
| Release (Chave) | `docs/harness/papeis/release.md` | Haiku, baixo |

Regra de ouro: cada agente executa só o próprio papel. A decisão final é do Orquestrador e a autorização para publicar é do dono.

Comandos de qualidade (raiz do projeto): `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
