# Brief: o profissional vai até você (Frontend)
Para: Frontend
Objetivo: destacar, na home, na reserva e no cartão do profissional, que o profissional vai até a casa do cliente, mantendo o estabelecimento como opção secundária.
Por quê: a ideia central da Glam é reservar um horário e o profissional ir até você. O dono escolheu (18/12/2026) fazer disso a mensagem principal. Os dados dos 40 profissionais não mudam.

## Contexto mínimo
CONTEXTO 4 e 6; REGRAS inteiras, em especial: textos em português do Brasil, sem travessão em texto, só variáveis de `src/styles/tokens.css`, regra de negócio fora da interface, nada de `dangerouslySetInnerHTML`.
Plano: `docs/harness/briefs/vai-ate-voce-2026-12-18/plano-orquestrador.md` (decisões D1 a D7; critérios C1 a C5).

Já existe e não é para criar de novo:
- `src/types.ts` linha 19: `Professional` tem `locais: ServiceLocation[]`. `ServiceLocation` é `'domicilio' | 'estabelecimento'`.
- `src/data/categories.ts` linhas 38 a 41: `LOCATION_LABEL` (`domicilio` = "Na sua casa", `estabelecimento` = "No estabelecimento"). Não mudar.
- A classe `tag tag--accent` já existe. ATENÇÃO: ela está em `src/styles/components.css` (linhas 98 a 109), não em `base.css`. Não editar CSS global. Ela já é usada em `HomePage.tsx` (linhas 191 e 204, "Em breve").
- Nos 40 profissionais, quem atende nos dois lugares já tem `'domicilio'` antes de `'estabelecimento'` em `locais`. Mesmo assim o código da reserva deve ordenar, para não depender da ordem dos dados.

Ids reais de `src/data/professionals.ts` para os testes:
- Atende em casa e no estabelecimento (`locais` com os dois): `cabeleireiro-ana-silva` (nome "Ana Silva") e `barbeiro-joao-fernandes` (nome "João Fernandes").
- Atende só em casa: `cabeleireiro-lucas-oliveira` (nome "Lucas Oliveira").
- Atende só no estabelecimento: `cabeleireiro-camila-pereira` (nome "Camila Pereira", endereço "Avenida Paulista, 200, São Paulo").

## Textos aprovados (copiar exatamente, sem mudar uma letra)
- D1 (h1 da home): `Reserve um horário e o profissional de beleza vai até você.`
- D2 (final do primeiro parágrafo da home): trocar `prontos para atender em sua casa ou no conforto de seus próprios estabelecimentos.` por `prontos para ir até a sua casa no horário que você reservar. Se preferir, alguns também atendem no próprio estabelecimento.`
- D3 (Como funciona, passo 2, ícone `map`): `Escolha onde quer ser atendido: na sua casa, com o profissional indo até você, ou no estabelecimento dele.`
- D4 (Vantagens, "Atendimento personalizado"): `O profissional vai até você, no dia e horário que preferir. Se quiser, também pode ir ao estabelecimento dele.`
- D6 (etiqueta do cartão): `Vai até você`

## Pode tocar (caminhos exatos)
- `src/pages/HomePage.tsx`: só as linhas 35, 61, 150 e 152 a 155 (textos D1 a D4).
- `src/pages/HomePage.test.tsx`
- `src/pages/routes.test.tsx`: SÓ a linha 22 (texto do h1 da home). Este arquivo não está na lista do plano, mas o teste quebra sem esse ajuste (ver Dúvida 1).
- `src/pages/BookingPage.tsx`
- `src/pages/BookingPage.test.tsx`
- `src/components/ProfessionalCard.tsx`
- `src/components/ProfessionalCard.css` (só se precisar; ver passo 7)
- `src/components/ProfessionalCard.test.tsx`

## Não tocar
- `src/components/Footer.tsx` (linha 13 tem "Profissionais de beleza na sua casa ou no estabelecimento, com agendamento simples.") e `index.html` (linha 7, meta description): ficam como estão (D7). Ver Dúvida 2.
- `src/pages/ProfessionalPage.*`, `src/pages/CategoryPage.*`, `src/components/ProfilePhoto.*`, `src/components/Avatar.*`.
- `src/data/`, `src/types.ts`, `src/lib/`, `src/services/`, `src/styles/`, `public/`, configs, `package.json`.
- Nenhum outro texto da home além dos quatro (D1 a D4). Não mexer em "Em breve", `emBreve`, nos outros passos nem nas outras vantagens.
- Na `BookingPage.tsx`, não mudar a validação (linhas 127 a 148), nem o envio, nem as mensagens de erro. Em especial, MANTER a linha 132 (`if (!local) novos.local = 'Escolha onde quer ser atendido.';`) e a guarda da linha 144 (`local === ''`). Elas viram proteção extra, não apagar.

## Passos

### Home (C2)
1. `src/pages/HomePage.tsx`, linha 35: trocar o valor de `texto` do passo `map` por exatamente o D3:
   `texto: 'Escolha onde quer ser atendido: na sua casa, com o profissional indo até você, ou no estabelecimento dele.',`
2. Mesmo arquivo, linha 61: trocar o `texto` de "Atendimento personalizado" por exatamente o D4:
   `texto: 'O profissional vai até você, no dia e horário que preferir. Se quiser, também pode ir ao estabelecimento dele.',`
   Não mudar o `titulo` (linha 60) nem `emBreve`.
3. Mesmo arquivo, linha 150: trocar o conteúdo do h1 por exatamente o D1:
   `<h1 className="home-hero__title">Reserve um horário e o profissional de beleza vai até você.</h1>`
4. Mesmo arquivo, linhas 152 a 155 (primeiro parágrafo). Deixar o texto assim (as quebras de linha no JSX não importam, mas o texto sim):
   ```tsx
   <p>
     Transforme sua rotina de cuidados pessoais com o site que conecta você aos melhores
     profissionais de beleza da sua região. No Glam, você encontra cabeleireiros, barbeiros,
     manicures e maquiadores prontos para ir até a sua casa no horário que você reservar.
     Se preferir, alguns também atendem no próprio estabelecimento.
   </p>
   ```
   O segundo parágrafo (linhas 157 a 161) não muda.
5. `src/pages/HomePage.test.tsx`:
   a. Linha 29: trocar `'Profissionais de beleza na sua casa ou no estabelecimento.'` por `'Reserve um horário e o profissional de beleza vai até você.'`. Esse é o único teste existente que depende do h1 antigo na home.
   b. Acrescentar dentro de `describe('HomePage', ...)`, depois do teste do passo 4 de "Vantagens" (linha 61), este teste (usa os helpers `secao` e `within` que já existem no arquivo):
      ```tsx
      it('destaca que o profissional vai até o cliente (título, abertura, passo 2 e vantagem)', async () => {
        renderRoute('/');
        const principal = within(screen.getByRole('main'));
        expect(
          principal.getByRole('heading', { level: 1, name: 'Reserve um horário e o profissional de beleza vai até você.' }),
        ).toBeInTheDocument();
        expect(
          principal.getByText(
            /prontos para ir até a sua casa no horário que você reservar\. Se preferir, alguns também atendem no próprio estabelecimento\./,
          ),
        ).toBeInTheDocument();
        expect(principal.queryByText(/no conforto de seus próprios/)).toBeNull();
        expect(
          within(secao('como-funciona')).getByText(
            'Escolha onde quer ser atendido: na sua casa, com o profissional indo até você, ou no estabelecimento dele.',
          ),
        ).toBeInTheDocument();
        expect(
          within(secao('vantagens')).getByText(
            'O profissional vai até você, no dia e horário que preferir. Se quiser, também pode ir ao estabelecimento dele.',
          ),
        ).toBeInTheDocument();
        await screen.findByRole('region', { name: 'Barbeiros' });
      });
      ```
6. `src/pages/routes.test.tsx`, linha 22: trocar `'Profissionais de beleza na sua casa ou no estabelecimento.'` por `'Reserve um horário e o profissional de beleza vai até você.'`. Mais nada neste arquivo.

### Cartão do profissional (C4)
7. `src/components/ProfessionalCard.tsx`, no bloco `<div className="pro-card__meta">` (linhas 16 a 19), logo depois da linha 18 (`<span className="tag">Preço médio ...</span>`), acrescentar:
   ```tsx
   {p.locais.includes('domicilio') && <span className="tag tag--accent">Vai até você</span>}
   ```
   O `.pro-card__meta` já tem `flex-wrap: wrap` e centraliza (`ProfessionalCard.css` linha 11), então não deve precisar de CSS novo. Só mexer em `ProfessionalCard.css` se, ao ver o cartão em 320 px, a etiqueta estourar a largura; nesse caso, usar só variáveis de `tokens.css`.
8. `src/components/ProfessionalCard.test.tsx`:
   a. Mudar o helper `renderCard` (linhas 8 a 15) para receber o id, com padrão Ana. Substituir as linhas 6 a 15 por:
      ```tsx
      function profissional(id: string) {
        const p = PROFESSIONALS.find((x) => x.id === id);
        if (!p) throw new Error(`${id} não está nos dados de demonstração`);
        return p;
      }

      const ana = profissional('cabeleireiro-ana-silva');

      function renderCard(id = 'cabeleireiro-ana-silva') {
        return render(
          <MemoryRouter>
            <ProfessionalCard professional={profissional(id)} />
          </MemoryRouter>,
        );
      }
      ```
      Os dois testes existentes (linhas 18 a 34) usam `ana` e `renderCard()` sem argumento: continuam funcionando. O `if (!ana) throw ...` da linha 19 pode ficar ou ser removido (agora `ana` nunca é `undefined`; se o lint reclamar de condição desnecessária, remover essa linha).
   b. Acrescentar estes três testes dentro do `describe`:
      - `mostra "Vai até você" para quem atende em casa e no estabelecimento`: `renderCard('cabeleireiro-ana-silva')`; `const etiqueta = screen.getByText('Vai até você')`; `expect(etiqueta).toHaveClass('tag', 'tag--accent')`.
      - `mostra "Vai até você" para quem atende só em casa`: `renderCard('cabeleireiro-lucas-oliveira')`; `getByText('Vai até você')` está na tela.
      - `não mostra "Vai até você" para quem atende só no estabelecimento`: `renderCard('cabeleireiro-camila-pereira')`; `queryByText('Vai até você')` é `null`; e o `heading` nível 3 "Camila Pereira" está na tela (prova que o cartão renderizou).

### Reserva (C3)
9. `src/pages/BookingPage.tsx`, linhas 79 a 81. Trocar o estado inicial de `local`. Hoje:
   ```tsx
   const [local, setLocal] = useState<'' | ServiceLocation>(() =>
     professional.locais.length === 1 ? (professional.locais[0] ?? '') : '',
   );
   ```
   Passa a ser:
   ```tsx
   const [local, setLocal] = useState<'' | ServiceLocation>(() =>
     professional.locais.includes('domicilio') ? 'domicilio' : (professional.locais[0] ?? ''),
   );
   ```
   Resultado: quem atende em casa (sozinho ou junto com o estabelecimento) começa com "Na sua casa" marcada; quem só atende no estabelecimento continua começando com "No estabelecimento" marcado, como hoje.
10. Mesmo arquivo, logo antes do `return` do `BookingForm` (depois da linha 192, `const erroHorario = errors.horario;`), acrescentar:
    ```tsx
    // "Na sua casa" sempre aparece primeiro, mesmo que os dados venham em outra ordem.
    const locaisOrdenados = [...professional.locais].sort((a, b) =>
      a === b ? 0 : a === 'domicilio' ? -1 : 1,
    );
    ```
    E na linha 292 trocar `professional.locais.map((l) => (` por `locaisOrdenados.map((l) => (`. O resto do bloco (linhas 293 a 305) não muda. Conferir com `grep -n "professional.locais" src/pages/BookingPage.tsx` que sobraram só o uso no estado inicial (linhas 79 a 81) e na constante nova.
11. `src/pages/BookingPage.test.tsx`. Três ajustes nos testes que dependem do comportamento antigo (reserva começava sem local marcado quando havia duas opções) e dois testes novos.
    a. Teste `locais: Ana escolhe entre casa e estabelecimento; Lucas só casa; Camila só estabelecimento` (linhas 131 a 144). A linha 135 (`expect(screen.getByRole('radio', { name: 'Na sua casa' })).not.toBeChecked();`) passa a ser `.toBeChecked()`. Manter a linha 136 (`No estabelecimento` `not.toBeChecked()`). Depois da linha 136 acrescentar `expect(screen.getByRole('group', { name: 'Endereço do atendimento' })).toBeInTheDocument();`. Trocar o título do teste por `locais: Ana já vem com casa marcada; Lucas só casa; Camila só estabelecimento`. O trecho do Lucas (linhas 139 a 143) não muda.
    b. Teste `enviar vazio mostra os erros e não cria agendamento` (linhas 167 a 179). Com Ana, "Na sua casa" já vem marcada, então o erro `Escolha onde quer ser atendido.` NÃO aparece mais e aparecem os erros de endereço. Trocar a linha 177 por:
       ```tsx
       expect(screen.queryByText('Escolha onde quer ser atendido.')).not.toBeInTheDocument();
       expect(screen.getByText('Informe um CEP válido.')).toBeInTheDocument();
       ```
       As linhas 174 a 176 e 178 não mudam.
    c. Teste `Camila atende só no estabelecimento e mostra o endereço` (linhas 156 a 165): acrescentar no fim `expect(screen.queryByRole('group', { name: 'Endereço do atendimento' })).not.toBeInTheDocument();` (nada de formulário de endereço para quem só atende no estabelecimento).
    d. Acrescentar o teste novo `quem atende em casa e no estabelecimento já vem com "Na sua casa" marcada e primeira na lista` (C3, caso 1). Vale para dois profissionais, use `it.each`:
       ```tsx
       it.each([
         ['cabeleireiro-ana-silva', 'Ana Silva'],
         ['barbeiro-joao-fernandes', 'João Fernandes'],
       ])('%s atende nos dois lugares: "Na sua casa" vem marcada, primeira, com o endereço visível', async (id, nome) => {
         await criarContaLogada();
         renderRoute(`/reservar/${id}`);
         await screen.findByRole('heading', { level: 1, name: `Reservar com ${nome}` });

         const grupo = screen.getByRole('group', { name: 'Onde deseja receber atendimento?' });
         const opcoes = within(grupo).getAllByRole('radio');
         expect(opcoes.map((o) => (o as HTMLInputElement).value)).toEqual(['domicilio', 'estabelecimento']);
         expect(within(grupo).getByRole('radio', { name: 'Na sua casa' })).toBeChecked();
         expect(within(grupo).getByRole('radio', { name: 'No estabelecimento' })).not.toBeChecked();
         expect(screen.getByRole('group', { name: 'Endereço do atendimento' })).toBeInTheDocument();
         expect(screen.getByLabelText('CEP')).toBeInTheDocument();
       });
       ```
    e. Acrescentar o teste novo `quem só atende no estabelecimento não marca "Na sua casa" nem mostra endereço de casa` (C3, caso 2), com `cabeleireiro-camila-pereira`:
       ```tsx
       it('Camila (só estabelecimento): estabelecimento marcado, sem casa e sem formulário de endereço', async () => {
         await criarContaLogada();
         renderRoute('/reservar/cabeleireiro-camila-pereira');
         await screen.findByRole('heading', { level: 1, name: 'Reservar com Camila Pereira' });

         const grupo = screen.getByRole('group', { name: 'Onde deseja receber atendimento?' });
         expect(within(grupo).getAllByRole('radio')).toHaveLength(1);
         expect(within(grupo).getByRole('radio', { name: 'No estabelecimento' })).toBeChecked();
         expect(screen.queryByRole('radio', { name: 'Na sua casa' })).not.toBeInTheDocument();
         expect(screen.queryByRole('group', { name: 'Endereço do atendimento' })).not.toBeInTheDocument();
       });
       ```
    f. Os outros testes que usam Ana (linhas 54 a 129, 181 a 197, 253 a 266, 288 a 308) continuam válidos sem mudança: os de reserva clicam em "No estabelecimento" antes de enviar (linhas 188, 260, 298), o que continua funcionando mesmo com "Na sua casa" já marcada. Não mexer neles. Se algum falhar, anote no relato com a mensagem; não apague teste.
12. Rodar os comandos de validação. Se algum teste de arquivo que você não toca falhar por causa destas mudanças, anote no relato; não edite arquivo fora da lista.
13. Conferir com os olhos (se houver como abrir `npm run dev`; senão, "não executado" no relato): a home mostra o título novo sem rolagem horizontal em 320, 768 e 1280 px; o cartão mostra a etiqueta "Vai até você" sem estourar a largura em 320 px; a reserva de Ana abre com "Na sua casa" marcada e o endereço visível (é preciso estar logado: criar uma conta de demonstração em `/criar-conta`).

## Critérios de aceite (observáveis)
- [ ] C2: a home mostra os textos D1, D2, D3 e D4 exatamente como acima (teste `destaca que o profissional vai até o cliente ...` passa). `grep -rn "no conforto de seus próprios" src` não devolve nada.
- [ ] C3 caso 1: `/reservar/cabeleireiro-ana-silva` e `/reservar/barbeiro-joao-fernandes` abrem com "Na sua casa" marcada, primeira da lista, e o grupo "Endereço do atendimento" visível sem clique (teste `it.each` passa).
- [ ] C3 caso 2: `/reservar/cabeleireiro-camila-pereira` abre só com "No estabelecimento", marcado, e sem grupo de endereço (teste passa); `/reservar/cabeleireiro-lucas-oliveira` continua com só "Na sua casa" marcada.
- [ ] C4 caso 1: o cartão de `cabeleireiro-ana-silva` (os dois locais) e de `cabeleireiro-lucas-oliveira` (só casa) mostra "Vai até você" com as classes `tag` e `tag--accent`.
- [ ] C4 caso 2: o cartão de `cabeleireiro-camila-pereira` (só estabelecimento) não mostra "Vai até você".
- [ ] Nenhum teste existente foi apagado; os únicos testes existentes alterados são: `HomePage.test.tsx` linha 29, `routes.test.tsx` linha 22, `BookingPage.test.tsx` o teste `locais: ...` (linhas 131 a 144), `enviar vazio ...` (linha 177) e `Camila atende só ...` (acréscimo no fim).
- [ ] C5: sem travessão em texto (o `routes.test.tsx` já confere), sem cor fora de tokens, sem rolagem horizontal em 320, 768 e 1280 px (ou "não executado" no relato, com o motivo).
- [ ] C1: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` passam.

## Comandos de validação
Na raiz do projeto, nesta ordem: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Regras de segurança
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção nem rede real (o ViaCEP dos testes de reserva já é simulado; não acrescentar chamada nova).
- Não fazer commit, push nem deploy. Não instalar dependência.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- Nunca usar `dangerouslySetInnerHTML`. Só cores de `src/styles/tokens.css`. Sem travessão em texto.
- Ler `docs/harness/REGRAS.md` inteiro.

## Formato do relato de volta
Em português: arquivos alterados, o que mudou por passo, comandos rodados e resultados em três listas (passou, falhou, não executado com o motivo), o que viu (ou não viu) nos três tamanhos de tela, limites, próximo passo.

## Dúvidas para o Orquestrador
1. Arquivo fora da lista do plano: `src/pages/routes.test.tsx` (linha 22) tem o h1 antigo da home como título esperado e quebraria com D1. Incluí só essa linha neste brief. Confirmar.
2. Textos antigos que continuam dizendo "na sua casa ou no estabelecimento" (D7 manda deixar): `src/components/Footer.tsx` linha 13 ("Profissionais de beleza na sua casa ou no estabelecimento, com agendamento simples.") e `index.html` linha 7 (meta description: "...para atendimento em casa ou no estabelecimento."). Não são contradição, mas a mensagem principal fica diferente do rodapé e da descrição para buscadores. Deixei sem tocar. Quer alinhar depois?
3. A etiqueta `tag--accent` está em `src/styles/components.css` (linhas 98 a 109) e não em `base.css`, como o plano diz. Nada a fazer, só registro.
4. Na reserva, a mensagem `Escolha onde quer ser atendido.` (linha 132) fica inalcançável para qualquer profissional dos dados atuais, porque `local` sempre começa preenchido. Mantive o código como proteção (profissional sem `locais`) e removi só a asserção do teste `enviar vazio`. Se preferir apagar o código morto, é outra missão.
5. Ordem das opções na reserva: nos dados atuais "Na sua casa" já é a primeira para todos os que têm as duas opções, então o `sort` do passo 10 hoje não muda nada na tela; é só garantia contra dados em outra ordem. Não há profissional de demonstração que permita testar a inversão sem simular os dados. Aceitável?
6. Tamanho do título: o h1 novo (D1) é maior que o antigo (59 contra 58 caracteres, praticamente igual); não esperamos quebra de layout, mas só a conferência visual em 320 px confirma. Se o executor não puder abrir o navegador, fica "não executado" para o QA.

## Decisões do Orquestrador sobre as dúvidas
- Pode tocar a linha 22 de `src/pages/routes.test.tsx` (só o texto do h1).
- Alinhar também: em `src/components/Footer.tsx` (linha 13) e na meta description de `index.html` (linha 7), troque o trecho "na sua casa ou no estabelecimento" pela ideia de D1, com o texto exato "Reserve um horário e o profissional de beleza vai até você." (mantenha o resto da frase só se continuar fazendo sentido; se a frase inteira era esse trecho, substitua a frase inteira). Ajuste testes que procurem o texto antigo do rodapé.
- `.tag--accent` está em `src/styles/components.css`: registrado, sem ação.
- A mensagem "Escolha onde quer ser atendido." fica como proteção.
- O `sort` sem teste de inversão: aceito.
- Conferência em 320 px: fica com o QA.
- Textos exatos para essa troca (prevalecem sobre a instrução acima):
  - Footer.tsx linha 13: "Reserve um horário e o profissional de beleza vai até você, com agendamento simples."
  - index.html meta description: "Glam conecta você a cabeleireiros, barbeiros, manicures e maquiadores que vão até a sua casa no horário que você reservar."
