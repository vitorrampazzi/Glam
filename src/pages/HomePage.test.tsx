import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import * as catalog from '../services/catalog';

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
        name: 'Profissionais de beleza na sua casa ou no estabelecimento.',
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

  it('o mosaico de categorias tem 4 links', async () => {
    renderRoute('/');
    const mosaico = within(screen.getByRole('list', { name: 'Categorias de profissionais' }));
    const links = mosaico.getAllByRole('link');
    expect(links).toHaveLength(4);
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/profissionais/barbeiro',
      '/profissionais/cabeleireiro',
      '/profissionais/manicure',
      '/profissionais/maquiador',
    ]);
    await screen.findByRole('region', { name: 'Barbeiros' });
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
});
