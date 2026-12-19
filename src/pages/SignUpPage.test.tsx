import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import { fakeApi } from '../test/fakeApi';
import * as auth from '../services/auth';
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

/** Preenche o formulário inteiro com dados válidos. */
async function preencherTudo(user: ReturnType<typeof userEvent.setup>, email = 'ana@exemplo.com', senha = SENHA) {
  await user.type(screen.getByLabelText('Nome'), 'Ana');
  await user.type(screen.getByLabelText('Sobrenome'), 'Souza');
  await user.type(screen.getByLabelText('Data de nascimento'), '2000-06-15');
  await user.type(screen.getByLabelText('Celular'), '11912345678');
  await user.type(screen.getByLabelText('CPF'), '52998224725');
  await user.type(screen.getByLabelText('E-mail'), email);
  await user.type(screen.getByLabelText('Confirmar e-mail'), email);
  await user.type(screen.getByLabelText('Senha'), senha);
  await user.type(screen.getByLabelText('Confirmar senha'), senha);
}

const chamadasDeCadastro = () => fakeApi.calls.filter((c) => c.method === 'POST' && c.path === '/api/contas');

describe('SignUpPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('mostra o título, o aviso de onde a conta fica e a dica do CPF, sem campos de cartão, CEP ou rua', () => {
    renderRoute('/criar-conta');
    expect(screen.getByRole('heading', { level: 1, name: 'Criar conta' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Sua conta fica guardada no servidor da Glam. A senha é guardada com criptografia, nunca em texto, e o CPF é só conferido, nunca guardado.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/neste navegador|sem servidor/)).toBeNull();
    expect(screen.getByText('Usado só para conferir o número. Não é guardado.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/cartão|CEP|rua/i)).toBeNull();
  });

  it('os dois campos de e-mail aceitam até 254 caracteres', () => {
    renderRoute('/criar-conta');
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('maxLength', '254');
    expect(screen.getByLabelText('Confirmar e-mail')).toHaveAttribute('maxLength', '254');
    expect(screen.getByLabelText('Nome')).toHaveAttribute('maxLength', '60');
    expect(screen.getByLabelText('Sobrenome')).toHaveAttribute('maxLength', '60');
  });

  it('enviar vazio mostra os 9 erros de campo, foca o Nome e não chama a API', async () => {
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
    expect(chamadasDeCadastro()).toHaveLength(0);
  });

  it('menor de idade mostra o erro de idade', async () => {
    const user = userEvent.setup();
    renderRoute('/criar-conta');
    await user.type(screen.getByLabelText('Data de nascimento'), '2015-01-01');
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));
    expect(screen.getByText('É preciso ter 18 anos ou mais.')).toBeInTheDocument();
  });

  it('nome só com espaços conta como vazio', async () => {
    const user = userEvent.setup();
    renderRoute('/criar-conta');
    await user.type(screen.getByLabelText('Nome'), '   ');
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));
    expect(screen.getByText('Informe o nome.')).toBeInTheDocument();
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

  it('confirmação de e-mail com maiúsculas e espaços vale como igual', async () => {
    const user = userEvent.setup();
    renderRoute('/criar-conta');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Confirmar e-mail'), ' ANA@Exemplo.com ');
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));
    expect(screen.queryByText('Os e-mails não são iguais.')).toBeNull();
  });

  it('e-mail já cadastrado mostra o erro no campo, foca o e-mail e continua em /criar-conta', async () => {
    const user = userEvent.setup();
    await criarContaSemLogin();
    const { router } = renderRoute('/criar-conta');
    await preencherTudo(user);
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    expect(await screen.findByText('Já existe uma conta com este e-mail.')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveFocus();
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true');
    expect(router.state.location.pathname).toBe('/criar-conta');
  });

  it('senha comum mostra o erro do servidor debaixo do campo senha', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/criar-conta');
    await preencherTudo(user, 'ana@exemplo.com', 'abc12345');
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    const erro = await screen.findByText('Essa senha é muito comum. Escolha outra.');
    expect(erro).toHaveAttribute('id', 'cadastro-senha-erro');
    expect(screen.getByLabelText('Senha')).toHaveFocus();
    expect(router.state.location.pathname).toBe('/criar-conta');
  });

  it('erros de campo da API vão para os campos, com foco no primeiro', async () => {
    const user = userEvent.setup();
    fakeApi.respondOnce('POST', '/api/contas', 400, {
      erro: {
        codigo: 'dados_invalidos',
        mensagem: 'Confira os campos destacados.',
        campos: { cpf: 'CPF inválido.', sobrenome: 'Use só letras, números e pontuação.' },
      },
    });
    renderRoute('/criar-conta');
    await preencherTudo(user);
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    expect(await screen.findByText('Use só letras, números e pontuação.')).toHaveAttribute('id', 'cadastro-sobrenome-erro');
    expect(screen.getByText('CPF inválido.')).toHaveAttribute('id', 'cadastro-cpf-erro');
    expect(screen.getByLabelText('Sobrenome')).toHaveFocus();
  });

  it('outro erro da API mostra a mensagem do servidor no topo do formulário', async () => {
    const user = userEvent.setup();
    fakeApi.respondOnce('POST', '/api/contas', 429, {
      erro: { codigo: 'muitas_tentativas', mensagem: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.' },
    });
    const { router } = renderRoute('/criar-conta');
    await preencherTudo(user);
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
    );
    expect(router.state.location.pathname).toBe('/criar-conta');
  });

  it('sem conexão mostra a mensagem de rede', async () => {
    const user = userEvent.setup();
    renderRoute('/criar-conta');
    await preencherTudo(user);
    fakeApi.setOffline(true);
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar. Confira sua internet e tente de novo.',
    );
  });

  it('cadastro válido manda os dados para a API, entra na conta e não grava nada no navegador', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/criar-conta');
    await preencherTudo(user);
    await user.click(screen.getByRole('button', { name: 'Criar sua conta' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/minha-conta'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Minha conta' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Olá, Ana' })).toBeInTheDocument();

    expect(chamadasDeCadastro()).toEqual([{ method: 'POST', path: '/api/contas', body: CONTA }]);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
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
