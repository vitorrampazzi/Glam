import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import { signOut, signUp } from '../services/auth';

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

async function criarContaSemLogin() {
  await signUp(CONTA);
  signOut();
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

  it('mostra o título, o aviso de demonstração, os campos e o link para criar conta', async () => {
    await criarContaSemLogin();
    renderRoute('/entrar');
    expect(screen.getByRole('heading', { level: 1, name: 'Faça seu login' })).toBeInTheDocument();
    expect(
      screen.getByText('Demonstração: não existe servidor. Só entram contas criadas neste navegador.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Criar conta' })).toHaveAttribute(
      'href',
      '/criar-conta',
    );
  });

  it('enviar vazio mostra os dois erros de campo', async () => {
    const user = userEvent.setup();
    renderRoute('/entrar');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));
    expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha.')).toBeInTheDocument();
  });

  it('senha errada mostra o erro geral e mantém o e-mail digitado', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    renderRoute('/entrar');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'errada123');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@exemplo.com');
  });

  it('e-mail inexistente mostra o mesmo erro geral', async () => {
    const user = userEvent.setup();
    renderRoute('/entrar');
    await user.type(screen.getByLabelText('E-mail'), 'ninguem@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'abc12345');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });

  it('login sem voltar termina em minha conta', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'abc12345');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
    expect(screen.getByRole('link', { name: 'Olá, Ana' })).toBeInTheDocument();
  });

  it('login com voltar retorna para a página de origem', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar?voltar=%2Freservar%2Fcabeleireiro-ana-silva');
    expect(screen.getByText('Entre para continuar.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'abc12345');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/reservar/cabeleireiro-ana-silva'));
  });

  it.each([
    '/entrar?voltar=%2F%2Foutro-site.com',
    '/entrar?voltar=https%3A%2F%2Foutro-site.com',
  ])('voltar externo (%s) é ignorado e vai para minha conta', async (caminho) => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute(caminho);
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'abc12345');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
  });

  it('voltar com tabulação escondida (%09) vai para minha conta', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar?voltar=%2F%09%2Fevil.example');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'abc12345');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
  });

  it('voltar interno de categoria volta para a categoria', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/entrar?voltar=%2Fprofissionais%2Fbarbeiro');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'abc12345');
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/profissionais/barbeiro'));
  });
});
