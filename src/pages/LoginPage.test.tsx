import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import { fakeApi } from '../test/fakeApi';
import { signOut, signUp } from '../services/auth';

const SENHA = 'Vento7Mar2026';

const CONTA = {
  nome: 'Ana',
  sobrenome: 'Souza',
  email: 'ana@exemplo.com',
  celular: '(11) 91234-5678',
  cpf: '529.982.247-25',
  nascimento: '2000-06-15',
  senha: SENHA,
  endereco: null,
};

async function criarContaSemLogin() {
  await signUp(CONTA);
  await signOut();
}

async function entrar(user: ReturnType<typeof userEvent.setup>, email = 'ana@exemplo.com', senha = SENHA) {
  await user.type(screen.getByLabelText('E-mail'), email);
  await user.type(screen.getByLabelText('Senha'), senha);
  await user.click(screen.getByRole('button', { name: 'Fazer login' }));
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('mostra o título, o aviso de onde a conta fica, os campos e o link para criar conta', async () => {
    await criarContaSemLogin();
    renderRoute('/entrar');
    expect(screen.getByRole('heading', { level: 1, name: 'Faça seu login' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Sua conta e seus agendamentos ficam guardados no servidor da Glam. Os profissionais são fictícios e não recebem pedidos.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/neste navegador|não existe servidor/)).toBeNull();
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Criar conta' })).toHaveAttribute(
      'href',
      '/criar-conta',
    );
  });

  it('enviar vazio mostra os dois erros de campo e não chama a API', async () => {
    const user = userEvent.setup();
    renderRoute('/entrar');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));
    expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha.')).toBeInTheDocument();
    expect(fakeApi.calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });

  it('senha errada mostra o erro geral, mantém o e-mail digitado e limpa a senha', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    renderRoute('/entrar');
    await entrar(user, 'ana@exemplo.com', 'errada123');

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@exemplo.com');
    expect(screen.getByLabelText('Senha')).toHaveValue('');
  });

  it('e-mail inexistente mostra o mesmo erro geral', async () => {
    const user = userEvent.setup();
    renderRoute('/entrar');
    await entrar(user, 'ninguem@exemplo.com');
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });

  it('manda e-mail e senha para POST /api/sessao', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar');
    await entrar(user, '  ana@exemplo.com ');

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
    expect(fakeApi.calls.filter((c) => c.method === 'POST' && c.path === '/api/sessao')).toEqual([
      { method: 'POST', path: '/api/sessao', body: { email: 'ana@exemplo.com', senha: SENHA } },
    ]);
    expect(localStorage.length).toBe(0);
  });

  it('muitas tentativas mostra a mensagem do servidor', async () => {
    const user = userEvent.setup();
    fakeApi.respondOnce('POST', '/api/sessao', 429, {
      erro: { codigo: 'muitas_tentativas', mensagem: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.' },
    });
    renderRoute('/entrar');
    await entrar(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
    );
  });

  it('erro de campo do servidor aparece no campo', async () => {
    const user = userEvent.setup();
    fakeApi.respondOnce('POST', '/api/sessao', 400, {
      erro: {
        codigo: 'dados_invalidos',
        mensagem: 'Confira os campos destacados.',
        campos: { email: 'Informe um e-mail válido.' },
      },
    });
    renderRoute('/entrar');
    await entrar(user);

    expect(await screen.findByText('Informe um e-mail válido.')).toHaveAttribute('id', 'login-email-erro');
    expect(screen.getByText('Confira os campos destacados.')).toBeInTheDocument();
  });

  it('API fora do ar: o login mostra a mensagem de rede', async () => {
    const user = userEvent.setup();
    fakeApi.setOffline(true);
    renderRoute('/entrar');
    await entrar(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar. Confira sua internet e tente de novo.',
    );
  });

  it('serviço indisponível: o login mostra a mensagem do servidor', async () => {
    const user = userEvent.setup();
    fakeApi.setUnavailable(true);
    renderRoute('/entrar');
    await entrar(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O serviço está indisponível agora. Tente de novo em instantes.',
    );
  });

  it('login sem voltar termina em minha conta', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar');
    await entrar(user);

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
    expect(await screen.findByRole('link', { name: 'Olá, Ana' })).toBeInTheDocument();
  });

  it('login com voltar retorna para a página de origem', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar?voltar=%2Freservar%2Fcabeleireiro-ana-silva');
    expect(screen.getByText('Entre para continuar.')).toBeInTheDocument();
    await entrar(user);

    await waitFor(() => expect(router.state.location.pathname).toBe('/reservar/cabeleireiro-ana-silva'));
  });

  it('com aviso da navegação (sessão expirada), mostra o aviso e não repete "Entre para continuar."', async () => {
    renderRoute({
      pathname: '/entrar',
      search: '?voltar=%2Fminha-conta',
      state: { aviso: 'Sua sessão expirou. Entre de novo para continuar.' },
    });

    expect(screen.getByRole('status')).toHaveTextContent('Sua sessão expirou. Entre de novo para continuar.');
    expect(screen.queryByText('Entre para continuar.')).toBeNull();
    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument();
  });

  it.each([
    '/entrar?voltar=%2F%2Foutro-site.com',
    '/entrar?voltar=https%3A%2F%2Foutro-site.com',
  ])('voltar externo (%s) é ignorado e vai para minha conta', async (caminho) => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute(caminho);
    await entrar(user);

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
  });

  it.each(['/.//atacante.example', '/..//atacante.example', '/%2e//atacante.example', '/./\\atacante.example'])(
    'voltar que vira //outro-site depois de resolver os pontos (%s) vai para minha conta',
    async (voltar) => {
      const user = userEvent.setup();
      await criarContaSemLogin();
      const { router } = renderRoute('/entrar?voltar=' + encodeURIComponent(voltar));
      await entrar(user);

      await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
    },
  );

  it('voltar com tabulação escondida (%09) vai para minha conta', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar?voltar=%2F%09%2Fevil.example');
    await entrar(user);

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
  });

  it('voltar interno de categoria volta para a categoria', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar?voltar=%2Fprofissionais%2Fbarbeiro');
    await entrar(user);

    await waitFor(() => expect(router.state.location.pathname).toBe('/profissionais/barbeiro'));
  });
});
