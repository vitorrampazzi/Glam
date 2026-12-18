import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import * as catalog from '../services/catalog';
import { HERO_PHOTOS } from '../data/media';
import css from './HomePage.css?raw';

function secao(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Seção #${id} não encontrada`);
  return el;
}

function regiao(nome: string): HTMLElement {
  return screen.getByRole('region', { name: nome });
}

describe('HomePage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mostra o título e os links de entrada dentro de main', async () => {
    renderRoute('/');
    const principal = within(screen.getByRole('main'));
    expect(
      principal.getByRole('heading', {
        level: 1,
        name: 'Reserve um horário e o profissional de beleza vai até você.',
      }),
    ).toBeInTheDocument();
    expect(principal.getByRole('link', { name: 'Encontrar um profissional' })).toBeInTheDocument();
    expect(principal.getByRole('link', { name: 'Como funciona' })).toBeInTheDocument();
    await screen.findByRole('region', { name: 'Barbeiros' });
  });

  it('tem as seções com id de âncora', async () => {
    renderRoute('/');
    expect(document.getElementById('como-funciona')).not.toBeNull();
    expect(document.getElementById('vantagens')).not.toBeNull();
    expect(document.getElementById('profissionais')).not.toBeNull();
    await screen.findByRole('region', { name: 'Barbeiros' });
  });

  it('Como funciona tem 4 passos, o primeiro com o texto esperado', async () => {
    renderRoute('/');
    const passos = within(secao('como-funciona')).getAllByRole('listitem');
    expect(passos).toHaveLength(4);
    expect(passos[0]).toHaveTextContent('Navegue pelas categorias de profissionais');
    await screen.findByRole('region', { name: 'Barbeiros' });
  });

  it('Vantagens tem 6 títulos, com Atendimento personalizado e Atendimento emergência', async () => {
    renderRoute('/');
    const titulos = within(secao('vantagens')).getAllByRole('heading', { level: 3 });
    expect(titulos).toHaveLength(6);
    expect(titulos.map((t) => t.textContent)).toEqual(
      expect.arrayContaining(['Atendimento personalizado', 'Atendimento emergência']),
    );
    await screen.findByRole('region', { name: 'Barbeiros' });
  });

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

  it('mostra a etiqueta "Em breve" em 3 cartões', async () => {
    renderRoute('/');
    expect(screen.getAllByText('Em breve')).toHaveLength(3);
    await screen.findByRole('region', { name: 'Barbeiros' });
  });

  it('cada categoria em destaque tem 3 cartões e o link para a lista completa', async () => {
    renderRoute('/');
    const nomes = ['Barbeiros', 'Cabeleireiros', 'Manicures', 'Maquiadores'];
    const links: Record<string, { texto: string; href: string }> = {
      Barbeiros: { texto: 'Ver todos os barbeiros', href: '/profissionais/barbeiro' },
      Cabeleireiros: { texto: 'Ver todos os cabeleireiros', href: '/profissionais/cabeleireiro' },
      Manicures: { texto: 'Ver todas as manicures', href: '/profissionais/manicure' },
      Maquiadores: { texto: 'Ver todos os maquiadores', href: '/profissionais/maquiador' },
    };
    await screen.findByRole('region', { name: 'Barbeiros' });
    for (const nome of nomes) {
      expect(within(regiao(nome)).getAllByRole('article')).toHaveLength(3);
      const link = within(regiao(nome)).getByRole('link', { name: links[nome]?.texto });
      expect(link).toHaveAttribute('href', links[nome]?.href);
    }
  });

  it('Cabeleireiros mostra Ana Silva, Juliana Lima e Sofia Ribeiro', async () => {
    renderRoute('/');
    await screen.findByRole('region', { name: 'Barbeiros' });
    const cabeleireiros = within(regiao('Cabeleireiros'));
    expect(cabeleireiros.getByRole('heading', { level: 3, name: 'Ana Silva' })).toBeInTheDocument();
    expect(cabeleireiros.getByRole('heading', { level: 3, name: 'Juliana Lima' })).toBeInTheDocument();
    expect(cabeleireiros.getByRole('heading', { level: 3, name: 'Sofia Ribeiro' })).toBeInTheDocument();
  });

  it('a URL com âncora rola até a seção', async () => {
    const rolagem = vi.spyOn(Element.prototype, 'scrollIntoView');
    renderRoute('/#vantagens');
    await screen.findByRole('region', { name: 'Barbeiros' });
    expect(rolagem).toHaveBeenCalled();
    expect(rolagem.mock.contexts[0]).toHaveProperty('id', 'vantagens');
  });

  it('o menu Principal leva às seções da home', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/quem-somos');

    const nav = screen.getByRole('navigation', { name: 'Principal' });
    await user.click(within(nav).getByRole('link', { name: 'Como funciona' }));
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.hash).toBe('#como-funciona');
    await screen.findByRole('region', { name: 'Barbeiros' });

    await user.click(within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('link', { name: 'Vantagens' }));
    expect(router.state.location.hash).toBe('#vantagens');
    await screen.findByRole('region', { name: 'Barbeiros' });
  });

  it('mostra alerta quando a carga dos destaques falha', async () => {
    vi.spyOn(catalog, 'listFeatured').mockRejectedValue(new Error('falha'));
    renderRoute('/');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os profissionais. Tente novamente mais tarde.',
    );
  });

  describe('topo animado', () => {
    function fotosDoTopo(): HTMLImageElement[] {
      return Array.from(document.querySelectorAll<HTMLImageElement>('img.home-hero__photo'));
    }

    it('mostra 16 fotos do topo, decorativas, com src em /img/hero/', async () => {
      renderRoute('/');
      const fotos = fotosDoTopo();
      expect(fotos).toHaveLength(16);
      for (const foto of fotos) {
        expect(foto).toHaveAttribute('alt', '');
        expect(foto.getAttribute('src')).toMatch(/^\/img\/hero\/.*\.webp$/);
        expect(foto.getAttribute('width')).toBeTruthy();
        expect(foto.getAttribute('height')).toBeTruthy();
        expect(foto).toHaveAttribute('decoding', 'async');
      }
      expect(fotos.map((f) => f.getAttribute('src'))).toEqual([...HERO_PHOTOS]);
      await screen.findByRole('region', { name: 'Barbeiros' });
    });

    it('as fotos alternam as classes A e B, começando pela A', async () => {
      renderRoute('/');
      const fotos = fotosDoTopo();
      fotos.forEach((foto, indice) => {
        const esperada = indice % 2 === 0 ? 'home-hero__photo--a' : 'home-hero__photo--b';
        expect(foto).toHaveClass(esperada);
      });
      await screen.findByRole('region', { name: 'Barbeiros' });
    });

    it('as 4 primeiras fotos carregam já e as demais sob demanda', async () => {
      renderRoute('/');
      const fotos = fotosDoTopo();
      expect(fotos[0]).toHaveAttribute('loading', 'eager');
      expect(fotos[3]).toHaveAttribute('loading', 'eager');
      expect(fotos[4]).toHaveAttribute('loading', 'lazy');
      expect(fotos[15]).toHaveAttribute('loading', 'lazy');
      await screen.findByRole('region', { name: 'Barbeiros' });
    });

    it('as animações A e B têm os quadros do protótipo, 15 s, ease-in-out e infinitas', async () => {
      renderRoute('/');
      const quadros = (bloco: string) =>
        Array.from(bloco.matchAll(/(\d+)%\s*\{([^}]*)\}/g), (m) => ({
          pct: m[1],
          corpo: (m[2] ?? '').replace(/\s+/g, ' ').trim(),
        }));

      const inicioA = css.indexOf('@keyframes home-photo-a');
      const inicioB = css.indexOf('@keyframes home-photo-b');
      const qa = quadros(css.slice(inicioA, inicioB));
      expect(qa.map((q) => q.pct)).toEqual(['0', '50', '100']);
      expect(qa[0]?.corpo).toBe('filter: grayscale(1); opacity: 0;');
      expect(qa[1]?.corpo).toBe('filter: grayscale(0); opacity: 1;');
      expect(qa[2]?.corpo).toBe(qa[0]?.corpo);

      const fimB = css.indexOf('@media', inicioB);
      const qb = quadros(css.slice(inicioB, fimB === -1 ? undefined : fimB));
      expect(qb.map((q) => q.pct)).toEqual(['0', '50', '100']);
      expect(qb[0]?.corpo).toBe('filter: grayscale(1); opacity: 1;');
      expect(qb[1]?.corpo).toBe('filter: grayscale(0); opacity: 0;');
      expect(qb[2]?.corpo).toBe(qb[0]?.corpo);

      expect(css).toMatch(/\.home-hero__photo--a\s*\{\s*animation:\s*home-photo-a\s+15s\s+ease-in-out\s+infinite;?\s*\}/);
      expect(css).toMatch(/\.home-hero__photo--b\s*\{\s*animation:\s*home-photo-b\s+15s\s+ease-in-out\s+infinite;?\s*\}/);
      await screen.findByRole('region', { name: 'Barbeiros' });
    });

    it('com movimento reduzido as fotos ficam paradas', async () => {
      renderRoute('/');
      const inicio = css.indexOf('@media (prefers-reduced-motion: reduce)');
      expect(inicio).toBeGreaterThan(-1);
      const bloco = css.slice(inicio);
      expect(bloco).toMatch(/\.home-hero__photo\s*\{[^}]*animation:\s*none;/);
      await screen.findByRole('region', { name: 'Barbeiros' });
    });

    it('o CSS não tem mais o mosaico', async () => {
      renderRoute('/');
      expect(css).not.toMatch(/home-mosaic/);
      await screen.findByRole('region', { name: 'Barbeiros' });
    });

    it('o mosaico de categorias saiu do topo', async () => {
      renderRoute('/');
      expect(screen.queryByRole('list', { name: 'Categorias de profissionais' })).toBeNull();
      await screen.findByRole('region', { name: 'Barbeiros' });
    });
  });
});
