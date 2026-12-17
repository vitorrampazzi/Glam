# Relato do QA: fotos originais e animação do topo (17/12/2026)

Veredito: **apto com ressalvas**

Um critério de layout não foi cumprido ao pé da letra (topo da grade na home em 1280 px). Não quebra a tela, mas o dono precisa decidir se aceita o alinhamento atual.

## Passou

- `npm run lint`: código 0, sem erros nem avisos.
- `npm run typecheck`: código 0.
- `npm test`: código 0, 21 arquivos e 238 testes passaram, nenhum falhou.
- `npm run build`: código 0. JS 396,56 kB (119,52 kB gzip), CSS 20,09 kB (4,22 kB gzip).
- Sem rolagem horizontal em 320, 768 e 1280 px nas rotas `/`, `/profissionais/barbeiro`, `/profissional/cabeleireiro-ana-silva` e `/quem-somos`, no topo e depois de rolar até o fim.
- Sem erro de console, `pageerror` ou resposta HTTP 400 ou mais nas 4 rotas e nas 3 larguras.
- Todas as `<img>` com `naturalWidth > 0` depois de rolar até o fim, em todas as rotas e larguras (home 28, categoria 10, perfil 5, quem somos 3). As 16 fotos do topo carregaram também em 320 px.
- Home (C2): 16 imagens em `.home-hero__photos img`, todas com `src` em `/img/hero/`. Primeira foto com `animation-name: home-photo-a`, segunda com `home-photo-b`, ambas com `animation-duration: 15s` e `animation-iteration-count: infinite`.
- Movimento reduzido (C3): com `reducedMotion: 'reduce'`, as 16 fotos têm `animation-name: none` e `opacity: 1`.
- Home em 1280 px: a grade fica ao lado do texto (esquerda da grade em 656 px, direita do texto em 624 px).
- Perfil da Ana Silva (C4): 4 fotos de portfólio com `alt` "Trabalho 1 de Ana Silva" até "Trabalho 4 de Ana Silva". A foto do profissional tem `loading="eager"`.
- Quem somos (C5): 3 fotos da equipe carregadas (`vitor-longaretti`, `vitor-rampazzi`, `gabriel-gomes`), todas com `naturalWidth` 400.
- Buscas do C7 no código, zero ocorrências em `src`, `index.html`, `public`, `package.json` e `README.md`:
  - travessão;
  - nome de ferramenta de IA ou linha de autoria;
  - `dangerouslySetInnerHTML`, `innerHTML` e `eval(`;
  - cor fora de `tokens.css` nos CSS novos (nem hexadecimal, `rgb(`, `hsl(` nem nome de cor);
  - `<hr>`;
  - URL externa de imagem;
  - `console.log`;
  - segredo com valor escrito.
- Rede: nenhuma imagem externa carregada. As fontes do Google foram respondidas com CSS vazio e nada mais saiu da máquina.

## Falhou

1. **Home em 1280 px: topo da grade não fica perto do topo do texto.**
   - Arquivo: `src/pages/HomePage.css`, linha 122 (`.home-hero { align-items: center; }`).
   - Passo para reproduzir: `npm run build`, `vite preview` na porta 4173, abrir `/` em 1280 px e medir `.home-hero__photos` contra `.home-hero__text`.
   - Esperado: topo da grade próximo do topo do texto (diferença de até 120 px, critério usado neste teste).
   - Obtido: topo da grade em 145 px, topo do texto em 310 px (diferença de 165 px). A grade está centralizada verticalmente em relação ao texto.
   - Captura: `/tmp/claude-0/-home-user/b0327b7d-6d00-5c7f-99e6-ea159a6513dc/scratchpad/qa3/home-1280.png`.
   - Não é quebra de layout. Para cumprir o critério literal, bastaria `align-items: start` nesse bloco. Quem decide é o dono.

## Não executado

- Verificação de contraste AA, leitor de tela e teclado nas telas novas: não estava no escopo deste pedido.
- Navegadores além do Chromium headless: não executados.
- Fonte Inter real: a rede do Google Fonts foi simulada vazia, então a tela foi testada com a fonte do sistema.
- Animação em movimento: verificada pelo nome, duração, iteração e estado com movimento reduzido. A sequência visual de cada foto não foi filmada.
- Passo 3 do brief modelo (script de telas com fluxos de cadastro, reserva, login e cancelamento): não estava no pedido desta missão e não foi rodado.

## Riscos e ressalvas

- Em 320 px, 12 das 16 fotos do topo ficam fora da área visível da grade (`overflow: hidden` com `max-height: 60vh`). Elas carregam, mas a animação mostra só uma parte do conjunto. É a decisão D1b do plano; vale registrar para o dono.
- As capturas de 320 px foram conferidas só na visão geral (`home-320.png`), e o layout não quebrou.

## Capturas e logs

Pasta: `/tmp/claude-0/-home-user/b0327b7d-6d00-5c7f-99e6-ea159a6513dc/scratchpad/qa3/`

- `home-1280.png`, `home-320.png`, `perfil-ana-1280.png` (conferidas com a ferramenta de leitura de imagem: fotos aparecem, layout íntegro).
- `lint.log`, `typecheck.log`, `test.log`, `build.log`, `run.log` (saída do script `qa-fotos.js`), `resumo.json`.

Servidor: subi `vite preview --port 4173` depois do build e o encerrei. A porta está livre.
