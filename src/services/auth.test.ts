import { ApiError } from '../lib/api';
import { fakeApi } from '../test/fakeApi';
import type { SignUpInput } from '../types';
import { currentUser, deleteAccount, signIn, signOut, signUp } from './auth';

const SENHA = 'Vento7Mar2026';

const cadastro: SignUpInput = {
  nome: 'Ana',
  sobrenome: 'Souza',
  email: 'ana@exemplo.com',
  celular: '(11) 91234-5678',
  cpf: '529.982.247-25',
  nascimento: '2000-06-15',
  senha: SENHA,
  endereco: null,
};

/** Espera a chamada falhar e devolve o ApiError. */
async function erroDe(pedido: Promise<unknown>): Promise<ApiError> {
  const erro: unknown = await pedido.then(
    () => null,
    (e: unknown) => e,
  );
  if (!(erro instanceof ApiError)) throw new Error('A chamada devia ter falhado com ApiError.');
  return erro;
}

const ultimaChamada = () => fakeApi.calls.at(-1);

describe('signUp', () => {
  it('faz POST /api/contas com os campos do cadastro e devolve o usuário', async () => {
    const usuario = await signUp(cadastro);

    expect(ultimaChamada()).toEqual({ method: 'POST', path: '/api/contas', body: cadastro });
    expect(usuario).toMatchObject({
      nome: 'Ana',
      sobrenome: 'Souza',
      email: 'ana@exemplo.com',
      celular: '11912345678',
      nascimento: '2000-06-15',
      endereco: null,
    });
    expect(usuario.id).not.toBe('');
    expect(usuario).not.toHaveProperty('senha');
    expect(usuario).not.toHaveProperty('cpf');
  });

  it('não manda campo a mais (o servidor recusa id, userId, status e criadoEm)', async () => {
    await signUp({ ...cadastro, id: 'x', userId: 'y' } as SignUpInput);

    const corpo = ultimaChamada()?.body as Record<string, unknown>;
    expect(Object.keys(corpo).sort()).toEqual(
      ['celular', 'cpf', 'email', 'endereco', 'nascimento', 'nome', 'senha', 'sobrenome'],
    );
  });

  it('não guarda nada no armazenamento do navegador', async () => {
    await signUp(cadastro);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('deixa o usuário logado depois do cadastro', async () => {
    await signUp(cadastro);
    expect((await currentUser())?.email).toBe('ana@exemplo.com');
  });

  it('e-mail já cadastrado, mesmo com maiúsculas, dá ApiError 409 email_em_uso', async () => {
    await signUp(cadastro);
    const erro = await erroDe(signUp({ ...cadastro, email: 'ANA@exemplo.com' }));

    expect(erro.status).toBe(409);
    expect(erro.codigo).toBe('email_em_uso');
    expect(erro.mensagem).toBe('Já existe uma conta com este e-mail.');
  });

  it('senha comum dá erro no campo senha', async () => {
    const erro = await erroDe(signUp({ ...cadastro, senha: 'abc12345' }));

    expect(erro.status).toBe(400);
    expect(erro.codigo).toBe('dados_invalidos');
    expect(erro.campos).toEqual({ senha: 'Essa senha é muito comum. Escolha outra.' });
  });
});

describe('signIn', () => {
  beforeEach(async () => {
    await signUp(cadastro);
    await signOut();
  });

  it('faz POST /api/sessao com e-mail e senha e devolve o usuário', async () => {
    const usuario = await signIn('ana@exemplo.com', SENHA);

    expect(ultimaChamada()).toEqual({
      method: 'POST',
      path: '/api/sessao',
      body: { email: 'ana@exemplo.com', senha: SENHA },
    });
    expect(usuario.email).toBe('ana@exemplo.com');
    expect((await currentUser())?.email).toBe('ana@exemplo.com');
  });

  it('entra mesmo com o e-mail em maiúsculas e com espaços', async () => {
    const usuario = await signIn('  ANA@exemplo.com ', SENHA);
    expect(usuario.email).toBe('ana@exemplo.com');
  });

  it('senha errada e e-mail desconhecido dão o mesmo 401 credenciais_invalidas', async () => {
    const senhaErrada = await erroDe(signIn('ana@exemplo.com', 'Errada1234'));
    const emailDesconhecido = await erroDe(signIn('outra@exemplo.com', SENHA));

    for (const erro of [senhaErrada, emailDesconhecido]) {
      expect(erro.status).toBe(401);
      expect(erro.codigo).toBe('credenciais_invalidas');
      expect(erro.mensagem).toBe('E-mail ou senha incorretos.');
    }
    expect(await currentUser()).toBeNull();
  });
});

describe('signOut', () => {
  it('faz DELETE /api/sessao e encerra a sessão', async () => {
    await signUp(cadastro);
    await signOut();

    expect(fakeApi.calls.at(-1)).toEqual({ method: 'DELETE', path: '/api/sessao', body: undefined });
    expect(await currentUser()).toBeNull();
  });
});

describe('currentUser', () => {
  it('faz GET /api/sessao e devolve null sem sessão', async () => {
    expect(await currentUser()).toBeNull();
    expect(ultimaChamada()).toEqual({ method: 'GET', path: '/api/sessao', body: undefined });
  });

  it('devolve null depois que a sessão expira', async () => {
    await signUp(cadastro);
    fakeApi.expireSession();
    expect(await currentUser()).toBeNull();
  });

  it('API fora do ar: lança ApiError', async () => {
    fakeApi.setUnavailable(true);
    const erro = await erroDe(currentUser());
    expect(erro.status).toBe(503);
    expect(erro.codigo).toBe('servico_indisponivel');
  });
});

describe('deleteAccount', () => {
  beforeEach(async () => {
    await signUp(cadastro);
  });

  it('faz DELETE /api/contas/eu com a senha, apaga a conta e encerra a sessão', async () => {
    await deleteAccount(SENHA);

    expect(ultimaChamada()).toEqual({ method: 'DELETE', path: '/api/contas/eu', body: { senha: SENHA } });
    expect(await currentUser()).toBeNull();
    const erro = await erroDe(signIn('ana@exemplo.com', SENHA));
    expect(erro.codigo).toBe('credenciais_invalidas');
  });

  it('senha errada dá 403 senha_incorreta e a conta continua', async () => {
    const erro = await erroDe(deleteAccount('Errada1234'));

    expect(erro.status).toBe(403);
    expect(erro.codigo).toBe('senha_incorreta');
    expect(erro.mensagem).toBe('Senha incorreta.');
    expect((await currentUser())?.email).toBe('ana@exemplo.com');
  });

  it('senha vazia dá erro no campo senha', async () => {
    const erro = await erroDe(deleteAccount(''));

    expect(erro.status).toBe(400);
    expect(erro.campos).toEqual({ senha: 'Informe a senha.' });
  });

  it('sem sessão dá 401 nao_autenticado', async () => {
    await signOut();
    const erro = await erroDe(deleteAccount(SENHA));

    expect(erro.status).toBe(401);
    expect(erro.codigo).toBe('nao_autenticado');
  });
});
