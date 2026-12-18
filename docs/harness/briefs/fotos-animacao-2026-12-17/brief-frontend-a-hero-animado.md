# Brief: topo animado da página inicial (Frontend A)
Para: Frontend
Objetivo: trocar o mosaico de categorias do topo da home pela grade de 16 fotos que aparecem e somem, como no protótipo de 2024.
Por quê: o dono pediu de volta a animação original e as fotos do site. As fotos já estão otimizadas em `public/img/hero/` e listadas em `src/data/media.ts`.

## Contexto mínimo
CONTEXTO 4 e 6; REGRAS inteiras, em especial a regra de fotos (só as do protótipo, nada de imagem externa) e "só variáveis de `src/styles/tokens.css`".
Plano: `docs/harness/briefs/fotos-animacao-2026-12-17/plano-orquestrador.md` (decisões D1, D2, D3; critérios C2, C3, C7).

Já existe e não é para criar de novo:
- `src/data/media.ts` exporta `HERO_PHOTOS: readonly string[]` com 16 caminhos (`/img/hero/hero-01.webp` até `hero-16.webp`), em ordem.
- `src/pages/HomePage.tsx` já tem a frase `<p className="home-hero__note">` logo depois dos botões, e `HomePage.css` já tem `.home-hero__note`. Não mexer nelas.

Estado atual de `src/pages/HomePage.tsx`:
- Linhas 13 a 18: constante `ICONE_CATEGORIA` (só o mosaico usa).
- Linhas 175 a 184: `<ul className="home-mosaic" aria-label="Categorias de profissionais">` com 4 links. É isto que sai.
- `Icon`, `IconName`, `CATEGORIES`, `CategoryId` continuam em uso em outras partes do arquivo (passos, vantagens, destaques, `VER_TODOS`).

Estado atual de `src/pages/HomePage.css`:
- Linhas 27 a 79: regras `.home-mosaic*` (inclui `.home-mosaic__tile`, `.home-mosaic__name`, os `nth-child`, hover e foco).
- Linhas 81 a 90: `@keyframes home-rise` (só o mosaico usa).
- Linhas 143 a 160: os `@media` com `.home-mosaic`. A regra `.home-hero` de duas colunas a partir de 1024 px (linhas 151 a 155) continua valendo.

Armadilha importante: `src/styles/base.css` tem, para movimento reduzido, `animation-duration: 0.01ms !important`. Numa animação `infinite`, isso faz as fotos piscarem muito rápido em vez de pararem. Por isso o passo 3 exige uma regra própria com `animation: none`.

Detalhes de teste (jsdom):
- Imagem com `alt=""` tem papel `presentation`, então `getAllByRole('img')` NÃO a encontra. Use `container.querySelectorAll('img.home-hero__photo')` (ou `document.querySelectorAll`).
- O Vitest roda com `css: false`, então o CSS não vira estilo no teste. Para testar o `@keyframes`, importe o texto do arquivo: `import css from './HomePage.css?raw';` (o tipo vem de `vite/client`, já está em `tsconfig.app.json`). Não use `node:fs` (o tipo `node` não está no tsconfig do app e o typecheck falharia).

## Pode tocar (caminhos exatos)
- `src/pages/HomePage.tsx`: trocar o mosaico pela grade de fotos.
- `src/pages/HomePage.css`: apagar as regras do mosaico, criar as da grade e as animações.
- `src/pages/HomePage.test.tsx`: trocar o teste do mosaico e acrescentar os testes novos.

## Não tocar
- `src/data/media.ts`, `src/data/`, `src/types.ts`, `public/`, `src/styles/`, `src/components/`, outras páginas, configs, `package.json`.
- Textos da home (título, parágrafos, botões, nota de portfólio, "Como funciona", "Vantagens", destaques).
- O cartão de profissional (`ProfessionalCard`) é do Frontend B. Não dependa dele nos seus testes (ele pode ou não mostrar foto quando você rodar).

## Passos
1. Em `src/pages/HomePage.tsx`:
   a. Acrescentar `import { HERO_PHOTOS } from '../data/media';` junto dos outros imports de `../data/`.
   b. Apagar a constante `ICONE_CATEGORIA` (linhas 13 a 18).
   c. Trocar o bloco `<ul className="home-mosaic" ...>...</ul>` por exatamente:
      ```tsx
      <div className="home-hero__photos" aria-hidden="true">
        {HERO_PHOTOS.map((src, indice) => (
          <img
            key={src}
            src={src}
            alt=""
            width={600}
            height={800}
            loading={indice < 4 ? 'eager' : 'lazy'}
            decoding="async"
            className={`home-hero__photo ${indice % 2 === 0 ? 'home-hero__photo--a' : 'home-hero__photo--b'}`}
          />
        ))}
      </div>
      ```
      A primeira foto (índice 0) é A, a segunda B, e assim por diante. O `<div>` fica dentro de `<section className="container section home-hero">`, depois de `.home-hero__text` (no celular as fotos ficam abaixo do texto, porque vêm depois no HTML).
   d. Rodar `npm run lint` e `npm run typecheck`. Se sobrar import sem uso (`noUnusedLocals`), apagar. `Icon`, `IconName`, `CategoryId` e `CATEGORIES` continuam usados: não apague.
2. Em `src/pages/HomePage.css`, apagar: todas as regras `.home-mosaic*` (linhas 27 a 79), o `@keyframes home-rise` (linhas 81 a 90) e os dois blocos que citam `.home-mosaic` dentro dos `@media`. Antes de apagar `home-rise`, rodar `grep -rn "home-rise" src`; se só `HomePage.css` aparecer, pode apagar. Manter a regra `.home-hero` de duas colunas dentro de `@media (min-width: 1024px)`.
3. Em `src/pages/HomePage.css`, acrescentar (depois da regra `.home-hero__note`) exatamente estas regras:
   ```css
   .home-hero__photos {
     display: grid;
     grid-template-columns: repeat(4, minmax(0, 1fr));
     gap: var(--space-2);
     max-height: 85vh;
     overflow: hidden;
     min-width: 0;
   }

   .home-hero__photo {
     width: 100%;
     height: auto;
     aspect-ratio: 3 / 4;
     object-fit: cover;
     border-radius: var(--radius-sm);
   }

   .home-hero__photo--a { animation: home-photo-a 15s ease-in-out infinite; }
   .home-hero__photo--b { animation: home-photo-b 15s ease-in-out infinite; }

   @keyframes home-photo-a {
     0% { filter: grayscale(1); opacity: 0; }
     50% { filter: grayscale(0); opacity: 1; }
     100% { filter: grayscale(1); opacity: 0; }
   }

   @keyframes home-photo-b {
     0% { filter: grayscale(1); opacity: 1; }
     50% { filter: grayscale(0); opacity: 0; }
     100% { filter: grayscale(1); opacity: 1; }
   }
   ```
   Não use cor solta. Estas regras não precisam de cor.
4. Em `src/pages/HomePage.css`, no FIM do arquivo, e sem nada depois dele, acrescentar o movimento reduzido:
   ```css
   @media (prefers-reduced-motion: reduce) {
     .home-hero__photo {
       animation: none;
       opacity: 1;
       filter: none;
     }
   }
   ```
5. Em `src/pages/HomePage.test.tsx`:
   a. Apagar o teste `o mosaico de categorias tem 4 links`.
   b. Acrescentar `import css from './HomePage.css?raw';` no topo.
   c. Acrescentar um `describe('topo animado', ...)` com estes testes (cada um termina com `await screen.findByRole('region', { name: 'Barbeiros' })`, como os outros, para a carga dos destaques não vazar para o teste seguinte):
      - `mostra 16 fotos do topo, decorativas, com src em /img/hero/`: `renderRoute('/')`; `const fotos = document.querySelectorAll('img.home-hero__photo')`; esperar 16; cada uma com `alt` igual a `''`, `src` terminando em `.webp` e atributo `src` começando com `/img/hero/`; a lista de `src` igual a `HERO_PHOTOS` (importar de `../data/media`); cada uma com `width` e `height` preenchidos e `decoding` igual a `async`.
      - `as fotos alternam as classes A e B, começando pela A`: foto de índice par tem `home-hero__photo--a`, ímpar tem `home-hero__photo--b`.
      - `as 4 primeiras fotos carregam já e as demais sob demanda`: índice 0 com `loading` `eager`, índice 15 com `loading` `lazy`.
      - `o mosaico de categorias saiu do topo`: `screen.queryByRole('list', { name: 'Categorias de profissionais' })` é `null`.
      - `o CSS tem as duas animações de 15 s, infinitas, com os passos do protótipo`: o texto `css` casa com `/@keyframes home-photo-a/` e `/@keyframes home-photo-b/`; casa com `/home-photo-a\s+15s\s+ease-in-out\s+infinite/` e `/home-photo-b\s+15s\s+ease-in-out\s+infinite/`; o bloco do `home-photo-a` contém `0%`, `50%`, `100%` e `opacity: 1` no meio; o bloco do `home-photo-b` contém `opacity: 0` no meio. Para pegar um bloco: `css.slice(css.indexOf('@keyframes home-photo-a'), css.indexOf('@keyframes home-photo-b'))` para o A, e `css.slice(css.indexOf('@keyframes home-photo-b'))` até o próximo `@media` para o B.
      - `com movimento reduzido as fotos ficam paradas`: `const bloco = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))`; esperar que `bloco` contenha `.home-hero__photo` e `animation: none`.
      - `o CSS não tem mais o mosaico`: `css` não casa com `/home-mosaic/`.
   d. Manter todos os outros testes como estão.
6. Rodar os comandos de validação. Se algum teste de outra página falhar por causa de imagem, NÃO conserte: anote no relato (provável efeito do trabalho do Frontend B).
7. Conferir com os olhos (se houver como abrir `npm run dev`; se não houver, dizer "não executado" no relato): em 320, 768 e 1280 px não há rolagem horizontal; as fotos aparecem e somem em ciclos de 15 s; em 1280 px a grade fica ao lado do texto; em 320 px fica abaixo. Para testar movimento reduzido, ativar "reduzir movimento" no sistema ou nas ferramentas do navegador.

## Critérios de aceite (observáveis)
- [ ] A home tem 16 `<img class="home-hero__photo ...">` com `src` em `/img/hero/`, `alt=""`, `width`, `height` e `decoding="async"`.
- [ ] Classes alternadas: índice 0 `--a`, índice 1 `--b`, e assim até o 15.
- [ ] `HomePage.css` tem `@keyframes home-photo-a` e `home-photo-b` com os passos 0%, 50% e 100% acima, duração `15s`, `ease-in-out`, `infinite`.
- [ ] O último bloco de `HomePage.css` é o `@media (prefers-reduced-motion: reduce)` com `animation: none` nas fotos.
- [ ] `grep -rn "home-mosaic\|home-rise\|ICONE_CATEGORIA" src` não devolve nada.
- [ ] `grep -rn "http" src/pages/HomePage.tsx` não devolve URL de imagem.
- [ ] Nenhuma cor solta no CSS novo; nenhum travessão em texto.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` passam.

## Comandos de validação
Na raiz do projeto, nesta ordem: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Regras de segurança
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção nem rede real.
- Não fazer commit, push nem deploy. Não instalar dependência.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- Nunca usar `dangerouslySetInnerHTML`. Só cores de `src/styles/tokens.css`. Sem imagem externa.
- Ler `docs/harness/REGRAS.md` inteiro.

## Formato do relato de volta
Em português: arquivos alterados, o que mudou por passo, comandos rodados e resultados em três listas (passou, falhou, não executado com o motivo), o que viu (ou não viu) nos três tamanhos de tela, limites, próximo passo.

## Dúvidas para o Orquestrador
1. Recorte das fotos: o original usava a proporção natural de cada foto (as 16 têm tamanhos diferentes, de 600x416 a 600x800). Escolhi recortar todas em 3 por 4 com `object-fit: cover` para a grade ficar alinhada e sem salto de layout. Se o dono quer a proporção natural, o passo 3 muda (tirar `aspect-ratio` e `object-fit`, usar `width`/`height` reais de cada foto).
2. O plano diz "cinza" sem o valor do filtro. Usei `grayscale(1)` (100%). Confirmar se o original era outro valor.
3. Em telas estreitas o plano manda "4 colunas, altura máxima 85vh". Em 320 px cada foto fica com cerca de 65 px de largura. Mantive literal. Se parecer pequeno, a alternativa é 2 colunas abaixo de 768 px.
4. `loading`: o plano diz "adequado". Decidi `eager` para as 4 primeiras (acima da dobra) e `lazy` para as outras 12. Sem `fetchpriority`.
5. Sem o mosaico, o topo deixa de ter link direto para as 4 categorias (continuam no menu e em "Ver todos" nos destaques). É a decisão D1, só registro o efeito.
6. As fotos 01 e 12 são a mesma imagem (como no original), então ela aparece duas vezes na grade. Mantido.

## Decisões do Orquestrador sobre as dúvidas
- Recorte 3 por 4 com `object-fit: cover`: aprovado. Cinza `grayscale(1)`: confirmado, é o valor do original.
- Telas estreitas: abaixo de 768 px a grade usa 2 colunas e altura máxima 60vh; a partir de 768 px, 4 colunas e 85vh como no original.
- `loading="eager"` nas 4 primeiras e `lazy` nas outras: aprovado.
- Sem o mosaico, as categorias seguem no menu e nos "Ver todos": aprovado.
