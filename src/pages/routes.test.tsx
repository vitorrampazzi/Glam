import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setApiTransport } from '../lib/api';
import { renderRoute } from '../test/renderRoute';
import { fakeApi } from '../test/fakeApi';
import { signUp } from '../services/auth';

const CONTA = {
  nome: 'Ana',
  sobrenome: 'Souza',
  email: 'ana@exemplo.com',
  celular: '(11) 91234-5678',
  cpf: '529.982.247-25',
  nascimento: '2000-06-15',
  senha: 'Vento7Mar2026',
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

/** Segura a resposta de GET /api/sessao até o teste liberar; o resto vai direto para a API falsa. */
function segurarSessao(): () => void {
  let liberar = () => {};
  const pendente = new Promise<void>((resolve) => {
    liberar = resolve;
  });
  setApiTransport(async (url, init) => {
    if (url === '/api/sessao' && (init.method ?? 'GET') === 'GET') await pendente;
    return fakeApi.transport(url, init);
  });
  return liberar;
}

describe('enquanto a sessão carrega', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('o cabeçalho não mostra Entrar, Criar conta nem Olá; depois mostra o estado certo (logada)', async () => {
    await criarContaLogada();
    const liberar = segurarSessao();
    renderRoute('/quem-somos');

    const nav = within(screen.getByRole('navigation', { name: 'Principal' }));
    expect(nav.queryByRole('link', { name: 'Entrar' })).toBeNull();
    expect(nav.queryByRole('link', { name: 'Criar conta' })).toBeNull();
    expect(nav.queryByRole('link', { name: /^Olá/ })).toBeNull();

    liberar();
    expect(await nav.findByRole('link', { name: 'Olá, Ana' })).toHaveAttribute('href', '/minha-conta');
    expect(nav.queryByRole('link', { name: 'Entrar' })).toBeNull();
  });

  it('o cabeçalho não mostra Entrar enquanto carrega; depois mostra Entrar e Criar conta (sem sessão)', async () => {
    const liberar = segurarSessao();
    renderRoute('/quem-somos');

    const nav = within(screen.getByRole('navigation', { name: 'Principal' }));
    expect(nav.queryByRole('link', { name: 'Entrar' })).toBeNull();
    expect(nav.queryByRole('link', { name: 'Criar conta' })).toBeNull();

    liberar();
    expect(await nav.findByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/entrar');
    expect(nav.getByRole('link', { name: 'Criar conta' })).toHaveAttribute('href', '/criar-conta');
    expect(nav.queryByRole('link', { name: /^Olá/ })).toBeNull();
  });

  it('rota protegida mostra "Carregando..." e não manda para /entrar antes da resposta', async () => {
    await criarContaLogada();
    const liberar = segurarSessao();
    const { router } = renderRoute('/minha-conta');

    expect(screen.getByRole('status')).toHaveTextContent('Carregando...');
    expect(router.state.location.pathname).toBe('/minha-conta');

    liberar();
    expect(await screen.findByRole('heading', { level: 1, name: 'Minha conta' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/minha-conta');
  });
});

describe('API fora do ar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('home sem conexão mostra o erro dos destaques e o cabeçalho mostra Entrar', async () => {
    fakeApi.setOffline(true);
    renderRoute('/');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os profissionais. Tente novamente mais tarde.',
    );
    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('categoria com serviço indisponível mostra o erro da lista', async () => {
    fakeApi.setUnavailable(true);
    renderRoute('/profissionais/barbeiro');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os profissionais. Tente novamente.',
    );
  });

  it('perfil sem conexão mostra o erro do perfil', async () => {
    fakeApi.setOffline(true);
    renderRoute('/profissional/cabeleireiro-ana-silva');
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar este perfil. Tente novamente.');
  });

  it('perfil com serviço indisponível mostra o erro do perfil, não a página não encontrada', async () => {
    fakeApi.setUnavailable(true);
    renderRoute('/profissional/cabeleireiro-ana-silva');
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar este perfil. Tente novamente.');
    expect(screen.queryByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeNull();
  });

  it.each([
    ['sem conexão', () => fakeApi.setOffline(true)],
    ['serviço indisponível', () => fakeApi.setUnavailable(true)],
  ])('minha conta (%s) termina em /entrar', async (_nome, derrubar) => {
    await criarContaLogada();
    derrubar();
    const { router } = renderRoute('/minha-conta');
    expect(await screen.findByRole('heading', { level: 1, name: 'Faça seu login' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toBe('?voltar=%2Fminha-conta');
  });

  // O login sem conexão está em LoginPage.test.tsx ("API fora do ar: o login mostra a mensagem de rede").
});

describe('dados no navegador', () => {
  it('nenhuma página grava conta, sessão ou agendamento no armazenamento do navegador', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/criar-conta');
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    await user.type(screen.getByLabelText('Sobrenome'), 'Souza');
    await user.type(screen.getByLabelText('Data de nascimento'), '2000-06-15');
    await user.type(screen.getByLabelText('Celular'), '11912345678');
    await user.type(screen.getByLabelText('CPF'), '52998224725');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Confirmar e-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'Vento7Mar2026');
    await user.type(screen.getByLabelText('Confirmar senha'), 'Vento7Mar2026');
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha conta' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/minha-conta');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    for (const chamada of fakeApi.calls) {
      expect(JSON.stringify(chamada.body ?? {})).not.toContain('userId');
    }
  });
});
