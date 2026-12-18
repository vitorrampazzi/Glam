import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import { signUp } from '../services/auth';

const CONTA = {
  nome: 'Ana',
  sobrenome: 'Souza',
  email: 'ana@exemplo.com',
  celular: '(11) 91234-5678',
  cpf: '529.982.247-25',
  nascimento: '2000-06-15',
  senha: 'abc12345',
  endereco: null,
};

async function criarContaLogada() {
  return signUp(CONTA);
}

const ROTAS_PUBLICAS: [string, string][] = [
  ['/', 'Reserve um horário e o profissional de beleza vai até você.'],
  ['/profissionais/barbeiro', 'Barbeiros'],
  ['/profissionais/cabeleireiro', 'Cabeleireiros'],
  ['/profissionais/manicure', 'Manicures'],
  ['/profissionais/maquiador', 'Maquiadores'],
  ['/profissional/cabeleireiro-ana-silva', 'Ana Silva'],
  ['/quem-somos', 'Quem somos?'],
  ['/criar-conta', 'Criar conta'],
  ['/entrar', 'Faça seu login'],
];

describe('rotas públicas', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(ROTAS_PUBLICAS)('renderiza %s sem erro no console', async (path, titulo) => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderRoute(path);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/Carregando/)).not.toBeInTheDocument());
    expect(erro).not.toHaveBeenCalled();
  });

  it.each(ROTAS_PUBLICAS)('texto visível de %s segue as regras de conteúdo', async (path, titulo) => {
    renderRoute(path);
    await screen.findByRole('heading', { level: 1, name: titulo });
    await waitFor(() => expect(screen.queryByText(/Carregando/)).not.toBeInTheDocument());

    const texto = document.body.textContent ?? '';
    expect(texto).not.toMatch(/[\u2013\u2014]/);
    expect(texto).not.toMatch(/cla[u]de|anthrop[i]c|chat[g]pt|copilo[t]/i);
    expect(document.querySelector('hr')).toBeNull();
    for (const img of Array.from(document.querySelectorAll('img'))) {
      expect(img.getAttribute('src') ?? '').not.toMatch(/^http/);
    }
  });
});

describe('rotas protegidas com conta logada', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    ['/reservar/cabeleireiro-ana-silva', 'Reservar com Ana Silva'],
    ['/minha-conta', 'Minha conta'],
  ])('renderiza %s sem erro no console', async (path, titulo) => {
    await criarContaLogada();
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderRoute(path);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/Carregando/)).not.toBeInTheDocument());
    expect(erro).not.toHaveBeenCalled();
  });

  it('mostra a página de reserva para um profissional inexistente como não encontrada', async () => {
    await criarContaLogada();
    renderRoute('/reservar/nao-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
  });
});

describe('página não encontrada', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('mostra 404 em rota inexistente e o link leva para a página inicial', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/qualquer-coisa');
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Voltar para a página inicial' }));
    expect(router.state.location.pathname).toBe('/');
    await screen.findByRole('region', { name: 'Barbeiros' });
  });

  it.each([
    '/profissionais/invalida',
    '/profissional/nao-existe',
  ])('mostra 404 em %s', async (path) => {
    renderRoute(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
  });
});

describe('rotas protegidas sem login', () => {
  it.each([
    '/reservar/cabeleireiro-ana-silva',
    '/agendamento/qualquer-id',
    '/minha-conta',
  ])('%s leva para /entrar com a origem em voltar', async (path) => {
    const { router } = renderRoute(path);
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
    expect(router.state.location.search).toContain('voltar=');
  });
});
