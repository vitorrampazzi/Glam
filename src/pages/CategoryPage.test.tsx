import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import { fakeApi } from '../test/fakeApi';
import * as catalog from '../services/catalog';

function cartoes(): HTMLElement[] {
  return screen.getAllByRole('article');
}

/** Caminho da última chamada à lista de profissionais. */
const ultimaBusca = () => fakeApi.calls.filter((c) => c.path.startsWith('/api/profissionais?')).at(-1)?.path;

describe('CategoryPage (barbeiros)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mostra o título, a lista completa e o aviso de demonstração', async () => {
    renderRoute('/profissionais/barbeiro');
    expect(screen.getByRole('heading', { level: 1, name: 'Barbeiros' })).toBeInTheDocument();
    expect(
      screen.getByText('Profissionais, avaliações e preços de demonstração. Nenhum deles é uma pessoa real.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('10 profissionais encontrados')).toBeInTheDocument();
    expect(cartoes()).toHaveLength(10);
  });

  it('filtra por local de atendimento', async () => {
    const user = userEvent.setup();
    renderRoute('/profissionais/barbeiro');
    await screen.findByText('10 profissionais encontrados');

    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    expect(await screen.findByText('6 profissionais encontrados')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Na sua casa' }));
    expect(await screen.findByText('8 profissionais encontrados')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Todos' }));
    expect(await screen.findByText('10 profissionais encontrados')).toBeInTheDocument();
  });

  it('busca por nome ou serviço', async () => {
    const user = userEvent.setup();
    renderRoute('/profissionais/barbeiro');
    await screen.findByText('10 profissionais encontrados');

    await user.type(screen.getByLabelText('Buscar por nome ou serviço'), 'joao');
    expect(await screen.findByText('1 profissional encontrado')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'João Fernandes' })).toBeInTheDocument();
  });

  it('a busca aceita até 60 caracteres e vai para a API junto com a categoria', async () => {
    const user = userEvent.setup();
    renderRoute('/profissionais/barbeiro');
    await screen.findByText('10 profissionais encontrados');
    expect(ultimaBusca()).toBe('/api/profissionais?categoria=barbeiro&ordenar=relevancia');

    const busca = screen.getByLabelText('Buscar por nome ou serviço');
    expect(busca).toHaveAttribute('id', 'categoria-busca');
    expect(busca).toHaveAttribute('maxLength', '60');

    await user.type(busca, 'joao');
    expect(await screen.findByText('1 profissional encontrado')).toBeInTheDocument();
    expect(ultimaBusca()).toBe('/api/profissionais?categoria=barbeiro&busca=joao&ordenar=relevancia');
  });

  it('ordena por menor preço, maior preço e melhor avaliação', async () => {
    const user = userEvent.setup();
    renderRoute('/profissionais/barbeiro');
    await screen.findByText('10 profissionais encontrados');

    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'Menor preço');
    await waitFor(() => expect(cartoes()[0]).toHaveTextContent('André Pereira'));

    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'Maior preço');
    await waitFor(() => expect(cartoes()[0]).toHaveTextContent('Matheus Souza'));

    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'Melhor avaliação');
    await waitFor(() => expect(cartoes()[0]).toHaveTextContent('Diego Santos'));
  });

  it('mostra o vazio com busca sem resultado e limpa os filtros', async () => {
    const user = userEvent.setup();
    renderRoute('/profissionais/barbeiro');
    await screen.findByText('10 profissionais encontrados');

    await user.type(screen.getByLabelText('Buscar por nome ou serviço'), 'zzzz');
    expect(await screen.findByText('Nenhum profissional encontrado com esses filtros.')).toBeInTheDocument();
    expect(screen.queryAllByRole('article')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(await screen.findByText('10 profissionais encontrados')).toBeInTheDocument();
    expect(screen.getByLabelText('Buscar por nome ou serviço')).toHaveValue('');
  });

  it('cada cartão tem Detalhes e Reservar com o id do profissional', async () => {
    renderRoute('/profissionais/barbeiro');
    await screen.findByText('10 profissionais encontrados');
    const primeiro = within(cartoes()[0] as HTMLElement);
    expect(primeiro.getByRole('link', { name: 'Detalhes' })).toHaveAttribute(
      'href',
      '/profissional/barbeiro-joao-fernandes',
    );
    expect(primeiro.getByRole('link', { name: 'Reservar' })).toHaveAttribute(
      'href',
      '/reservar/barbeiro-joao-fernandes',
    );
  });

  it('categoria inválida mostra página não encontrada', async () => {
    renderRoute('/profissionais/invalida');
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
  });

  it('mostra alerta quando a lista falha', async () => {
    vi.spyOn(catalog, 'listProfessionals').mockRejectedValue(new Error('falha'));
    renderRoute('/profissionais/barbeiro');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os profissionais. Tente novamente.',
    );
  });
});
