import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import * as auth from '../services/auth';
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

/** Preenche o formulário inteiro com dados válidos. */
async function preencherTudo(user: ReturnType<typeof userEvent.setup>, email = 'ana@exemplo.com') {
  await user.type(screen.getByLabelText('Nome'), 'Ana');
  await user.type(screen.getByLabelText('Sobrenome'), 'Souza');
  await user.type(screen.getByLabelText('Data de nascimento'), '2000-06-15');
  await user.type(screen.getByLabelText('Celular'), '11912345678');
  await user.type(screen.getByLabelText('CPF'), '52998224725');
  await user.type(screen.getByLabelText('E-mail'), email);
  await user.type(screen.getByLabelText('Confirmar e-mail'), email);
  await user.type(screen.getByLabelText('Senha'), 'abc12345');
  await user.type(screen.getByLabelText('Confirmar senha'), 'abc12345');
}

describe('SignUpPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('mostra o título, o aviso de demonstração e a dica do CPF, sem campos de cartão, CEP ou rua', () => {
    renderRoute('/criar-conta');
    expect(screen.getByRole('heading', { level: 1, name: 'Criar conta' })).toBeInTheDocument();
    expect(screen.getByText(/^Demonstração: a conta fica salva só neste navegador/)).toBeInTheDocument();
    expect(screen.getByText('Usado só para conferir o número. Não é guardado.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/cartão|CEP|rua/i)).toBeNull();
  });

  it('enviar vazio mostra os 9 erros de campo e foca o Nome', async () => {
    const user = userEvent.setup();
    renderRoute('/criar-conta');

    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    expect(screen.getAllByRole('alert')).toHaveLength(9);
    expect(screen.getByText('Informe o nome.')).toBeInTheDocument();
    expect(screen.getByText('Informe o sobrenome.')).toBeInTheDocument();
    expect(screen.getByText('Informe a data de nascimento.')).toBeInTheDocument();
    expect(screen.getByText('Informe um celular válido com DDD.')).toBeInTheDocument();
    expect(screen.getByText('CPF inválido.')).toBeInTheDocument();
    expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('Confirme o e-mail.')).toBeInTheDocument();
    expect(screen.getByText('A senha precisa ter pelo menos 8 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('Confirme a senha.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toHaveFocus();
  });

  it('menor de idade mostra o erro de idade', async () => {
    const user = userEvent.setup();
    renderRoute('/criar-conta');
    await user.type(screen.getByLabelText('Data de nascimento'), '2015-01-01');
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));
    expect(screen.getByText('É preciso ter 18 anos ou mais.')).toBeInTheDocument();
  });

  it('máscaras de CPF e celular', async () => {
    const user = userEvent.setup();
    renderRoute('/criar-conta');
    await user.type(screen.getByLabelText('CPF'), '52998224725');
    expect(screen.getByLabelText('CPF')).toHaveValue('529.982.247-25');
    await user.type(screen.getByLabelText('Celular'), '11912345678');
    expect(screen.getByLabelText('Celular')).toHaveValue('(11) 91234-5678');
  });

  it('CPF inválido, e-mails e senhas diferentes e senha fraca mostram seus erros', async () => {
    const user = userEvent.setup();
    renderRoute('/criar-conta');

    await user.type(screen.getByLabelText('CPF'), '11111111111');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Confirmar e-mail'), 'outra@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), 'abc');
    await user.type(screen.getByLabelText('Confirmar senha'), 'xyz');
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));
    expect(screen.getByText('CPF inválido.')).toBeInTheDocument();
    expect(screen.getByText('Os e-mails não são iguais.')).toBeInTheDocument();
    expect(screen.getByText('A senha precisa ter pelo menos 8 caracteres.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Senha'));
    await user.type(screen.getByLabelText('Senha'), 'abcdefgh');
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));
    expect(screen.getByText('Use letras e números na senha.')).toBeInTheDocument();
    expect(screen.getByText('As senhas não são iguais.')).toBeInTheDocument();
  });

  it('e-mail já cadastrado mostra o erro e continua em /criar-conta', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/criar-conta');
    await preencherTudo(user);
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    expect(await screen.findByText('Já existe uma conta com este e-mail.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/criar-conta');
  });

  it('cadastro válido entra na conta e não grava senha nem CPF em texto', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/criar-conta');
    await preencherTudo(user);
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Minha conta' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Olá, Ana' })).toBeInTheDocument();

    const salvo = localStorage.getItem('glam:users') ?? '';
    expect(salvo).not.toContain('abc12345');
    expect(salvo).not.toContain('52998224725');
    expect(salvo).not.toContain('529.982.247-25');
  });

  it('erro inesperado do serviço mostra a mensagem geral', async () => {
    const user = userEvent.setup();
    vi.spyOn(auth, 'signUp').mockRejectedValue(new Error('falha'));
    renderRoute('/criar-conta');
    await preencherTudo(user);
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível criar a conta agora. Tente novamente.',
    );
  });
});
