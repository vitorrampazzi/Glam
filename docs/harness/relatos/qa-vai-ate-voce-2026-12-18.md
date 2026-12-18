# Relato do QA: profissional vai até você (18/12/2026)

Veredito: **apto com ressalvas**

Todos os critérios C1 a C5 foram executados e passaram. As ressalvas são de cobertura: algumas telas não foram olhadas em todas as larguras e a reserva de Camila não foi capturada.

## Passou

- C1, `npm run lint`: código 0.
- C1, `npm run typecheck`: código 0.
- C1, `npm test`: 21 arquivos e 246 testes passaram, nenhum falhou.
- C1, `npm run build`: código 0. JS 396,83 kB (119,64 kB gzip), CSS 20,09 kB (4,22 kB gzip).
- C2, home em 320, 768 e 1280 px: D1 (h1 e texto), D2, D3 e D4 aparecem exatamente como no plano.
- Rodapé: "Reserve um horário e o profissional de beleza vai até você, com agendamento simples." presente nas três larguras.
- Meta description: igual ao texto de `index.html` linha 7 nas três larguras.
- C4, `/profissionais/cabeleireiro` em 320, 768 e 1280 px: Ana Silva e Lucas Oliveira mostram "Vai até você"; Camila Pereira não mostra. Também conferi os outros 7 cartões da categoria, com a etiqueta coerente com `locais` de cada um.
- C3, cadastro: uma conta de teste foi criada pelo próprio `/criar-conta` (dados fictícios, CPF com dígitos verificadores válidos) e o site levou a `/minha-conta`.
- C3, `/reservar/cabeleireiro-ana-silva`: "Na sua casa" marcada e como primeira opção do grupo "Onde deseja receber atendimento?". Os campos CEP, Rua, Número, Complemento, Bairro, Cidade e UF estão visíveis sem clique.
- C3, `/reservar/cabeleireiro-camila-pereira`: "No estabelecimento" marcada, nenhuma opção "Na sua casa" e nenhum campo de endereço.
- C5, rolagem horizontal: `scrollWidth` igual a `clientWidth` (320, 768 e 1280 px) na home, na categoria e nas reservas de Ana e Camila.
- C5, console: nenhum erro, aviso ou `pageerror` na home, na categoria e nas reservas de Ana e Camila nas três larguras.
- C5, texto: zero travessão em `src` fora dos testes, `index.html` e `public`. Zero menção a ferramenta de IA nesses caminhos.
- Capturas: home em 320 px (topo recortado e página inteira) e reserva de Ana em 1280 px (página inteira, deviceScaleFactor 1), olhadas com a ferramenta Read. Layout correto, sem sobreposição visível.
- Servidor: o `vite preview` na porta 4174 foi parado depois dos testes. Nenhum arquivo do repositório foi alterado além deste relato.

## Falhou

Nada falhou nos critérios verificados.

Observação sobre o próprio QA (não é do produto): a primeira versão do script de categoria usava um seletor amplo demais e dava falso para os três cartões. Corrigi o seletor e refiz a checagem, que deu o resultado acima. Os números acima são da versão corrigida.

## Não executado

- Reserva de Camila: não capturei imagem em 1280 px, e não verifiquei o layout visual em 320 e 768 px, só rolagem horizontal e console. Motivo: não estava no roteiro pedido.
- Reserva de Ana em 320 e 768 px: verifiquei rolagem horizontal e console, mas não olhei a imagem nessas larguras.
- Interação: não cliquei nas opções de reserva para trocar entre "Na sua casa" e "No estabelecimento" e conferir a troca de campos. Verifiquei só o estado inicial.
- Reserva de Lucas Oliveira: não aberta (não estava no roteiro).
- Acessibilidade e contraste AA: não medidos nesta rodada.
- Produção: nenhum teste foi feito no site publicado, só no build local.

## Riscos

- A conta de teste ficou salva só no navegador de teste, sem efeito fora dele.
- Como os dados são de demonstração, o teste de cadastro depende do estado do `localStorage` do navegador de teste. Não há risco para dados reais.
