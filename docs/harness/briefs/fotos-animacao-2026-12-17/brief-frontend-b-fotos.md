# Brief: fotos dos profissionais, portfólio e equipe (Frontend B)
Para: Frontend
Objetivo: criar o componente `ProfilePhoto` e usá-lo no cartão, no perfil, na reserva e no "Quem somos", e acrescentar a seção "Portfólio" no perfil.
Por quê: o dono recuperou as fotos originais do protótipo de 2024. O site deve mostrá-las, com o avatar de iniciais como reserva quando a imagem não carregar.

## Contexto mínimo
CONTEXTO 4 e 6; REGRAS inteiras, em especial: fotos só as do protótipo (nada de imagem externa nem caminho inventado), avatar de iniciais como reserva, pessoas reais só com o texto que o dono já escreveu, só variáveis de `src/styles/tokens.css`.
Plano: `docs/harness/briefs/fotos-animacao-2026-12-17/plano-orquestrador.md` (decisões D4, D5, D6; critérios C4, C5, C6, C7).

Já existe e não é para criar de novo:
- `src/types.ts`: `Professional` tem `foto: string` e `portfolio: string[]` (até 4 caminhos).
- `src/data/professionals.ts`: os 40 profissionais já têm `foto` (ex.: `/img/profissionais/cabeleireiro-ana-silva.webp`) e `portfolio` (ex.: `/img/portfolio/cabeleireiro-ana-silva-1.webp` até `-4.webp`).
- `src/data/media.ts`: `TEAM_PHOTOS: Readonly<Record<string, string>>`, do nome do membro ao caminho. Chaves: `Vitor Longaretti`, `Vitor Rampazzi`, `Gabriel Gomes`.
- `src/components/Avatar.tsx`: `Avatar({ name, size = 96 })`, círculo com iniciais, `aria-hidden="true"`. Não tem prop `className`. NÃO editar este arquivo.
- A página `AccountPage` continua com o `Avatar` (o usuário não tem foto). NÃO tocar nela.

Onde o `Avatar` é usado hoje e deve virar `ProfilePhoto`:
- `src/components/ProfessionalCard.tsx` linha 5 (import) e linha 13: `<Avatar name={p.nome} size={88} />`.
- `src/pages/ProfessionalPage.tsx` linha 4 (import) e linha 82: `<Avatar name={professional.nome} size={128} />`.
- `src/pages/BookingPage.tsx` linha 5 (import) e linha 378: `<Avatar name={professional.nome} size={88} />`, dentro de `<section className="card booking__aside">`.
- `src/pages/AboutPage.tsx` linha 1 (import) e linha 39: `<Avatar name={membro.nome} size={112} />`.

Detalhes de teste (jsdom):
- A imagem nunca carrega no jsdom. Para testar a troca pelo avatar, dispare o evento: `import { fireEvent } from '@testing-library/react';` e `fireEvent.error(img)`.
- `<img alt="Ana Silva">` tem papel `img` e nome `Ana Silva`: `screen.getByRole('img', { name: 'Ana Silva' })`. Imagem com `alt=""` NÃO tem papel `img`.
- O `Avatar` aparece como texto das iniciais (`AS` para "Ana Silva"; `initials` está em `src/lib/format.ts`: primeira letra do primeiro nome mais a primeira do último). Como é `aria-hidden`, use `screen.getByText('AS')`, não `getByRole`.
- `src/pages/routes.test.tsx` já confere que nenhum `img` tem `src` começando por `http`. Não quebre isso.

## Pode tocar (caminhos exatos)
- `src/components/ProfilePhoto.tsx` (arquivo novo)
- `src/components/ProfilePhoto.css` (arquivo novo)
- `src/components/ProfilePhoto.test.tsx` (arquivo novo)
- `src/components/ProfessionalCard.tsx` e `src/components/ProfessionalCard.css`
- `src/pages/ProfessionalPage.tsx`, `src/pages/ProfessionalPage.css` e `src/pages/ProfessionalPage.test.tsx`
- `src/pages/BookingPage.tsx`: SÓ a troca do avatar (import e a linha 378). Nada mais.
- `src/pages/AboutPage.tsx`, `src/pages/AboutPage.css` e `src/pages/AboutPage.test.tsx`

## Não tocar
- `src/components/Avatar.tsx` e `Avatar.css`, `src/pages/AccountPage.tsx`, `src/pages/HomePage.*` (é do Frontend A), `src/pages/BookingPage.css`, `src/pages/BookingPage.test.tsx`.
- `src/data/`, `src/types.ts`, `src/lib/`, `src/services/`, `src/styles/`, `public/`, configs, `package.json`.
- Textos existentes de qualquer página. Não escrever texto novo sobre pessoas reais (equipe): só nome e função que já estão no arquivo.

## Passos
1. Criar `src/components/ProfilePhoto.tsx` com esta assinatura exata:
   ```tsx
   interface ProfilePhotoProps {
     src: string;
     name: string;
     size?: number;       // padrão 96, igual ao Avatar
     className?: string;  // só vale para a <img>; o Avatar de reserva não recebe
   }
   export function ProfilePhoto({ src, name, size = 96, className }: ProfilePhotoProps)
   ```
   Comportamento:
   a. Guardar o `src` que falhou, não um booleano: `const [falhou, setFalhou] = useState<string | null>(null);`. Assim, se a mesma instância receber outro `src` (navegar de um perfil para outro), a foto nova aparece sem `useEffect`.
   b. Se `falhou === src`, devolver `<Avatar name={name} size={size} />` (importar de `./Avatar`).
   c. Senão, devolver:
      ```tsx
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className={className ? `profile-photo ${className}` : 'profile-photo'}
        onError={() => setFalhou(src)}
      />
      ```
   d. Importar `./ProfilePhoto.css`.
2. Criar `src/components/ProfilePhoto.css`:
   ```css
   .profile-photo {
     border-radius: 50%;
     object-fit: cover;
     aspect-ratio: 1;
     flex-shrink: 0;
     background: var(--color-surface-2);
     border: 1px solid var(--color-border);
   }
   ```
   Sem cor solta. Não definir `width` nem `height` aqui (vêm dos atributos).
3. Criar `src/components/ProfilePhoto.test.tsx` (renderizar direto com `render`, sem router). Testes:
   - `mostra a foto com alt igual ao nome e tamanho declarado`: `<ProfilePhoto src="/img/profissionais/teste.webp" name="Ana Silva" size={88} />`; `getByRole('img', { name: 'Ana Silva' })` tem `src` `/img/profissionais/teste.webp`, `width` `88`, `height` `88`, `loading` `lazy`.
   - `usa 96 como tamanho padrão`: sem `size`, `width` e `height` são `96`.
   - `troca para o avatar de iniciais quando a imagem falha`: `fireEvent.error(img)`; depois `queryByRole('img')` é `null` e `getByText('AS')` está na tela.
   - `mostra a foto nova se o src mudar depois da falha`: renderizar, disparar `error`, usar `rerender` com outro `src`; a `img` volta.
   - `aplica className só na imagem`: `className="extra"` resulta em classes `profile-photo extra`.
4. `src/components/ProfessionalCard.tsx`: trocar o import `Avatar` por `import { ProfilePhoto } from './ProfilePhoto';` e a linha 13 por `<ProfilePhoto src={p.foto} name={p.nome} size={88} />`. Em `ProfessionalCard.css` não deve ser preciso mudar nada (o cartão já centraliza com `align-items: center`); se a foto aparecer esticada, acrescentar `.pro-card .profile-photo { flex-shrink: 0; }`.
5. `src/pages/ProfessionalPage.tsx`:
   a. Trocar o import `Avatar` por `import { ProfilePhoto } from '../components/ProfilePhoto';` (mantendo a ordem alfabética dos imports como está) e a linha 82 por `<ProfilePhoto src={professional.foto} name={professional.nome} size={128} />`.
   b. No fim de `<div className="pro-profile__content">`, depois do parágrafo da bio (`<p>{professional.bio}</p>`), acrescentar só quando `professional.portfolio.length > 0`:
      ```tsx
      <h2>Portfólio</h2>
      <ul className="pro-profile__portfolio">
        {professional.portfolio.map((foto, indice) => (
          <li key={foto}>
            <img
              src={foto}
              alt={`Trabalho ${indice + 1} de ${professional.nome}`}
              width={400}
              height={400}
              loading="lazy"
              decoding="async"
              className="pro-profile__work"
            />
          </li>
        ))}
      </ul>
      ```
      Use um fragmento `<>...</>` com a condição `{professional.portfolio.length > 0 && (...)}` em volta do `h2` e da `ul`.
6. `src/pages/ProfessionalPage.css`: acrescentar (antes do primeiro `@media`):
   ```css
   .pro-profile__portfolio {
     list-style: none;
     margin: 0;
     padding: 0;
     display: grid;
     grid-template-columns: repeat(2, minmax(0, 1fr));
     gap: var(--space-3);
   }

   .pro-profile__work {
     width: 100%;
     height: auto;
     aspect-ratio: 1;
     object-fit: cover;
     border-radius: var(--radius);
     border: 1px solid var(--color-border);
   }
   ```
   E dentro do `@media (min-width: 1024px)` já existente, acrescentar `.pro-profile__portfolio { grid-template-columns: repeat(4, minmax(0, 1fr)); }`.
7. `src/pages/ProfessionalPage.test.tsx`: acrescentar testes (usar o mesmo estilo dos existentes, `renderRoute('/profissional/cabeleireiro-ana-silva')` e `await screen.findByRole('heading', { level: 1, name: 'Ana Silva' })` antes):
   - `mostra a foto do perfil`: `getByRole('img', { name: 'Ana Silva' })` tem `src` `/img/profissionais/cabeleireiro-ana-silva.webp`.
   - `mostra a seção Portfólio com 4 fotos e alt descritivo`: `getByRole('heading', { level: 2, name: 'Portfólio' })`; `getByRole('img', { name: 'Trabalho 1 de Ana Silva' })` até `Trabalho 4 de Ana Silva`, cada uma com `src` começando por `/img/portfolio/cabeleireiro-ana-silva-`.
   - `se a foto do perfil falhar, aparece o avatar de iniciais`: `fireEvent.error(getByRole('img', { name: 'Ana Silva' }))`; `getByText('AS')` na tela; as 4 fotos do portfólio continuam.
8. `src/pages/BookingPage.tsx`: trocar o import `Avatar` (linha 5) por `import { ProfilePhoto } from '../components/ProfilePhoto';` e a linha 378 por `<ProfilePhoto src={professional.foto} name={professional.nome} size={88} />`. Confirmar com `grep -n "Avatar" src/pages/BookingPage.tsx` que não sobrou nada (senão o `noUnusedLocals` quebra o typecheck). Não mexer em mais nada do arquivo.
9. `src/pages/AboutPage.tsx`:
   a. Manter `import { Avatar } from '../components/Avatar';` (reserva) e acrescentar `import { ProfilePhoto } from '../components/ProfilePhoto';` e `import { TEAM_PHOTOS } from '../data/media';`.
   b. O `map` hoje devolve o JSX direto. Trocar por um corpo com chaves, com `const foto = TEAM_PHOTOS[membro.nome];` (o tipo é `string | undefined` por causa de `noUncheckedIndexedAccess`) e, no lugar da linha 39, `{foto ? <ProfilePhoto src={foto} name={membro.nome} size={112} /> : <Avatar name={membro.nome} size={112} />}`.
   c. Não mudar nome, função nem nenhum texto.
10. `src/pages/AboutPage.test.tsx`: apagar o teste `não usa imagem: a equipe aparece com iniciais` (agora é falso) e acrescentar:
    - `mostra a foto de cada integrante`: `getByRole('img', { name: 'Vitor Longaretti' })`, `Vitor Rampazzi` e `Gabriel Gomes`, com `src` igual a `/img/equipe/vitor-longaretti.webp`, `/img/equipe/vitor-rampazzi.webp` e `/img/equipe/gabriel-gomes.webp`.
    - `se uma foto falhar, aparece o avatar de iniciais`: `fireEvent.error` na foto de `Vitor Longaretti`; `getByText('VL')` na tela; as outras duas fotos continuam.
    Importar `fireEvent` de `@testing-library/react`.
11. Rodar os comandos de validação. Se um teste de `HomePage` ou outra página que você não toca falhar por causa das imagens, anote no relato; não edite arquivo fora da lista.
12. Conferir com os olhos (se houver como abrir `npm run dev`; senão, "não executado" no relato): cartão, perfil, reserva e "Quem somos" mostram fotos redondas; o portfólio tem 2 colunas em 320 e 768 px e 4 em 1280 px; sem rolagem horizontal em 320, 768 e 1280 px. Para ver o reserva, é preciso estar logado (criar uma conta de demonstração em `/criar-conta`).

## Critérios de aceite (observáveis)
- [ ] `src/components/ProfilePhoto.tsx` exporta `ProfilePhoto` com a assinatura `{ src: string; name: string; size?: number; className?: string }`.
- [ ] Imagem que falha (`fireEvent.error`) vira `Avatar` de iniciais, no componente e nas páginas (teste).
- [ ] Cartão, perfil e reserva usam `ProfilePhoto` com `p.foto`: `grep -rn "<Avatar" src` mostra só `ProfilePhoto.tsx`, `AboutPage.tsx` (só como reserva) e `AccountPage.tsx`.
- [ ] O perfil de Ana Silva mostra 4 imagens com `alt` `Trabalho 1 de Ana Silva` até `Trabalho 4 de Ana Silva`.
- [ ] "Quem somos" mostra as 3 fotos da equipe, com `alt` igual ao nome.
- [ ] `grep -rn "http" src/components/ProfilePhoto.tsx src/pages/ProfessionalPage.tsx src/pages/AboutPage.tsx` não devolve URL de imagem.
- [ ] Nenhuma cor solta no CSS novo; nenhum travessão em texto; nenhum `dangerouslySetInnerHTML`.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` passam.

## Comandos de validação
Na raiz do projeto, nesta ordem: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Regras de segurança
- Nada de segredo, token, `.env` ou credencial em código, log ou relato.
- Testes nunca usam o site de produção nem rede real.
- Não fazer commit, push nem deploy. Não instalar dependência.
- Não adicionar linha de autoria de IA nem mencionar ferramenta de IA.
- Nunca usar `dangerouslySetInnerHTML`. Só cores de `src/styles/tokens.css`. Sem imagem externa nem caminho de foto inventado: use só `p.foto`, `p.portfolio` e `TEAM_PHOTOS`.
- Não escrever dado novo sobre pessoa real.
- Ler `docs/harness/REGRAS.md` inteiro.

## Formato do relato de volta
Em português: arquivos alterados, o que mudou por passo, comandos rodados e resultados em três listas (passou, falhou, não executado com o motivo), o que viu (ou não viu) nos três tamanhos de tela, limites, próximo passo.

## Dúvidas para o Orquestrador
1. Cobertura de teste do cartão e da reserva: o critério C4 pede foto no cartão e na reserva, mas `ProfessionalCard.test.tsx` não existe e `BookingPage.test.tsx` não está na lista de arquivos do plano. Hoje o cartão e a reserva só são cobertos pelo teste do `ProfilePhoto` e pelos testes de página que não olham imagem. Sugestão: autorizar a criação de `src/components/ProfessionalCard.test.tsx` (foto com `alt` igual ao nome e `src` de `p.foto`) e um teste em `BookingPage.test.tsx`. Se não autorizar, o QA confere à mão.
2. Texto alternativo no cartão: `alt` igual ao nome (como o plano pede), e o `<h3>` logo abaixo repete o nome, então leitor de tela lê duas vezes. Alternativa: `alt=""` no cartão. Mantive o `alt` com o nome por seguir o plano e o pedido do dono; decidir se vale a exceção.
3. `className` do `ProfilePhoto` só vale na `<img>`, porque o `Avatar` não tem essa prop e não está na lista de arquivos. Se for preciso o mesmo estilo na reserva, é preciso liberar `Avatar.tsx`.
4. Comentário desatualizado em `src/components/Avatar.tsx` (linha 9): "As fotos do protótipo original nunca foram versionadas". Agora é falso. Está fora da lista de arquivos deste brief; sugiro um ajuste de uma linha pelo Orquestrador ou incluir o arquivo.
5. Tamanhos: mantive os atuais (88 no cartão e na reserva, 128 no perfil, 112 na equipe). As fotos de perfil têm 384, 180 ou outros tamanhos de lado e as da equipe 400; em telas de alta densidade a de 180 px pode ficar levemente suave no perfil (128). Aceitável? Se não, o dono precisa reexportar.
6. Portfólio: fotos de proporções variadas (por exemplo 360x480, 683x800, 800x800). Recortei todas em quadrado (`aspect-ratio: 1`, `object-fit: cover`), o que corta bordas. Se o dono quiser a foto inteira, trocar para `object-fit: contain` com fundo `var(--color-surface-2)`.
7. Plano diz que o `ProfilePhoto` também cobre a equipe (D4) e que "Quem somos" usa `TEAM_PHOTOS`. Como `TEAM_PHOTOS[nome]` pode ser `undefined` no tipo, deixei o `Avatar` como reserva quando a chave não existir. Confirmar que é o desejado.

## Decisões do Orquestrador sobre as dúvidas
- Pode tocar também `src/components/ProfessionalCard.test.tsx` (criar) e `src/pages/BookingPage.test.tsx` (só acrescentar um teste que confere a foto do profissional; não mudar os testes existentes).
- `alt` no cartão: use `alt=""` no cartão, porque o nome já está no `<h3>`. Para isso, `ProfilePhoto` ganha a prop opcional `decorative?: boolean` (padrão `false`); quando `true`, `alt=""`. Perfil, reserva e equipe continuam com `alt` igual ao nome.
- `className` só na `<img>`: aprovado.
- O comentário do `Avatar.tsx` já foi corrigido pelo Orquestrador. Não toque nele.
- Portfólio com recorte quadrado: aprovado.
- Tamanhos atuais das fotos de perfil: aprovado.
- Membro sem chave em `TEAM_PHOTOS` cai no `Avatar`: aprovado.
