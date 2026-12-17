import { AuthError, currentUser, signIn, signOut, signUp } from './auth';
import type { SignUpInput } from '../types';

const cadastro: SignUpInput = {
  nome: 'Ana',
  sobrenome: 'Souza',
  email: 'ana@exemplo.com',
  celular: '(11) 91234-5678',
  cpf: '529.982.247-25',
  nascimento: '2000-06-15',
  senha: 'abc12345',
  endereco: null,
};

describe('signUp', () => {
  it('devolve o usuário com celular só com dígitos e sem dados de senha', async () => {
    const usuario = await signUp(cadastro);
    expect(usuario).toMatchObject({
      nome: 'Ana',
      sobrenome: 'Souza',
      email: 'ana@exemplo.com',
      celular: '11912345678',
      endereco: null,
    });
    expect(usuario.id).not.toBe('');
    expect(usuario).not.toHaveProperty('senhaHash');
    expect(usuario).not.toHaveProperty('sal');
  });

  it('não guarda a senha nem o CPF em texto no navegador, e guarda o hash', async () => {
    await signUp(cadastro);
    const bruto = localStorage.getItem('glam:users') ?? '';
    expect(bruto).not.toContain('abc12345');
    expect(bruto).not.toContain('52998224725');
    expect(bruto).not.toContain('529.982.247-25');
    expect(bruto).toContain('senhaHash');
  });

  it('normaliza e-mail para minúsculas e sem espaços, e apara o nome', async () => {
    const usuario = await signUp({ ...cadastro, email: '  ANA@Exemplo.com ', nome: '  Ana  ' });
    expect(usuario.email).toBe('ana@exemplo.com');
    expect(usuario.nome).toBe('Ana');
  });

  it('rejeita e-mail já cadastrado, mesmo com maiúsculas', async () => {
    await signUp(cadastro);
    await expect(signUp({ ...cadastro, email: 'ANA@exemplo.com' })).rejects.toThrow(
      new AuthError('Já existe uma conta com este e-mail.'),
    );
    await expect(signUp({ ...cadastro, email: 'ANA@exemplo.com' })).rejects.toBeInstanceOf(AuthError);
  });

  it('deixa o usuário logado depois do cadastro, e signOut desfaz a sessão', async () => {
    await signUp(cadastro);
    expect(currentUser()?.email).toBe('ana@exemplo.com');
    signOut();
    expect(currentUser()).toBeNull();
  });
});

describe('signIn', () => {
  beforeEach(async () => {
    await signUp(cadastro);
    signOut();
  });

  it('entra com a senha certa, mesmo com e-mail em maiúsculas e espaços', async () => {
    const usuario = await signIn('  ANA@exemplo.com ', 'abc12345');
    expect(usuario.email).toBe('ana@exemplo.com');
    expect(currentUser()?.email).toBe('ana@exemplo.com');
  });

  it('rejeita senha errada com a mesma mensagem de e-mail desconhecido', async () => {
    await expect(signIn('ana@exemplo.com', 'errada1234')).rejects.toMatchObject({
      message: 'E-mail ou senha incorretos.',
    });
  });

  it('rejeita e-mail desconhecido com a mesma mensagem da senha errada', async () => {
    await expect(signIn('outra@exemplo.com', 'abc12345')).rejects.toMatchObject({
      message: 'E-mail ou senha incorretos.',
    });
    await expect(signIn('outra@exemplo.com', 'abc12345')).rejects.toBeInstanceOf(AuthError);
  });
});

describe('currentUser', () => {
  it('devolve null quando a sessão aponta para um id inexistente', () => {
    localStorage.setItem('glam:session', JSON.stringify('id-que-nao-existe'));
    expect(currentUser()).toBeNull();
  });
});
