import { createHash } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { describe, expect, it } from 'vitest';
import type { ApiErrorBody, SignUpInput, UserResponse } from '../../src/types.js';
import type { DatabasePool } from '../db/pool.js';
import { COMMON_PASSWORD_MESSAGE } from '../domain/common-passwords.js';
import {
  bookingBody,
  createTestApp,
  criarConta,
  dayFrom,
  dumpAllTables,
  FIXED_NOW,
  OTHER_PASSWORD,
  parseSetCookies,
  readJson,
  signUpBody,
  STRONG_PASSWORD,
  TEST_CPF,
  TEST_CPF_MASKED,
  testPool,
  type TestClient,
} from '../test/helpers.js';

const ADDRESS = {
  cep: '01001-000',
  logradouro: '  Praça da Sé  ',
  numero: '100',
  complemento: '',
  bairro: 'Sé',
  cidade: 'São Paulo',
  uf: 'sp',
};

async function signUp(client: TestClient, overrides: Partial<SignUpInput> | Record<string, unknown>): Promise<Response> {
  return client.request('POST', '/api/contas', { json: { ...signUpBody(), ...overrides } });
}

async function errorOf(response: Response): Promise<ApiErrorBody['erro']> {
  return (await readJson<ApiErrorBody>(response)).erro;
}

async function count(table: string, where = '1 = 1', params: string[] = []): Promise<number> {
  const [rows] = await testPool().execute<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`, params);
  return Number(rows[0]?.n);
}

describe('POST /api/contas (D7, D11)', () => {
  it('cria a conta normalizada, devolve 201 com o usuário e já entra (cookie de sessão)', async () => {
    const t = createTestApp();
    const client = t.client();
    const input = signUpBody({
      nome: '  Ana  ',
      email: '  Ana.Teste@Exemplo.COM ',
      celular: '(11) 98765-4321',
      endereco: ADDRESS,
    });
    const response = await client.request('POST', '/api/contas', { json: input });
    expect(response.status).toBe(201);
    const { usuario } = await readJson<UserResponse>(response);
    expect(usuario).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      nome: 'Ana',
      sobrenome: 'Teste',
      email: 'ana.teste@exemplo.com',
      celular: '11987654321',
      nascimento: '1990-05-20',
      endereco: { cep: '01001000', logradouro: 'Praça da Sé', numero: '100', complemento: '', bairro: 'Sé', cidade: 'São Paulo', uf: 'SP' },
      criadoEm: FIXED_NOW.toISOString(),
    });
    expect(client.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const session = await client.request('GET', '/api/sessao');
    expect(await readJson<UserResponse>(session)).toEqual({ usuario });
  });

  it('sem endereço grava as colunas de endereço como NULL', async () => {
    const client = createTestApp().client();
    const { user } = await criarConta(client);
    expect(user.endereco).toBeNull();
    const [rows] = await testPool().execute<RowDataPacket[]>('SELECT endereco_cep, endereco_complemento FROM usuarios WHERE id = ?', [user.id]);
    expect(rows[0]).toEqual({ endereco_cep: null, endereco_complemento: null });
  });

  it('valida cada campo com a mensagem do front, todos numa resposta só', async () => {
    // Um cliente (IP) por caso: o limite de cadastro é de 10 por IP.
    const t = createTestApp();
    const cases: [Record<string, unknown>, Record<string, string>][] = [
      [{ nome: ' ' }, { nome: 'Informe o nome.' }],
      [{ nome: 'a'.repeat(61) }, { nome: 'Use no máximo 60 caracteres.' }],
      [{ nome: 'Ana\u0000' }, { nome: 'Use só letras, números e pontuação.' }],
      [{ sobrenome: '' }, { sobrenome: 'Informe o sobrenome.' }],
      [{ email: 'ana@' }, { email: 'Informe um e-mail válido.' }],
      [{ email: `${'a'.repeat(250)}@x.com` }, { email: 'Informe um e-mail válido.' }],
      [{ celular: '1198765432' }, { celular: 'Informe um celular válido com DDD.' }],
      [{ celular: '(11) 88765-4321' }, { celular: 'Informe um celular válido com DDD.' }],
      [{ cpf: '111.111.111-11' }, { cpf: 'CPF inválido.' }],
      [{ cpf: '52998224724' }, { cpf: 'CPF inválido.' }],
      [{ nascimento: '' }, { nascimento: 'Informe a data de nascimento.' }],
      [{ nascimento: '2000-02-30' }, { nascimento: 'Data de nascimento inválida.' }],
      [{ nascimento: '2008-12-19' }, { nascimento: 'É preciso ter 18 anos ou mais.' }],
      [{ senha: 'abc1' }, { senha: 'A senha precisa ter pelo menos 8 caracteres.' }],
      [{ senha: `a1${'b'.repeat(63)}` }, { senha: 'A senha pode ter no máximo 64 caracteres.' }],
      [{ senha: 'abcdefghij' }, { senha: 'Use letras e números na senha.' }],
      [{ senha: 'senha123' }, { senha: COMMON_PASSWORD_MESSAGE }],
      [{ senha: 'abc12345' }, { senha: COMMON_PASSWORD_MESSAGE }],
      [{ senha: 'password1' }, { senha: COMMON_PASSWORD_MESSAGE }],
      [
        { endereco: { cep: '123', logradouro: '', numero: '', complemento: 'x'.repeat(61), bairro: '', cidade: '', uf: '' } },
        {
          cep: 'Informe um CEP válido.',
          logradouro: 'Informe a rua ou avenida.',
          numero: 'Informe o número.',
          complemento: 'Use no máximo 60 caracteres.',
          bairro: 'Informe o bairro.',
          cidade: 'Informe a cidade.',
          uf: 'Informe a UF.',
        },
      ],
      [{ endereco: { ...ADDRESS, uf: 'XX' } }, { uf: 'Informe uma UF válida.' }],
      [
        { nome: '', email: 'x', cpf: '1', senha: 'curta' },
        {
          nome: 'Informe o nome.',
          email: 'Informe um e-mail válido.',
          cpf: 'CPF inválido.',
          senha: 'A senha precisa ter pelo menos 8 caracteres.',
        },
      ],
    ];
    for (const [overrides, campos] of cases) {
      const response = await signUp(t.client(), overrides);
      expect(response.status, JSON.stringify(overrides)).toBe(400);
      expect(await errorOf(response)).toEqual({ codigo: 'dados_invalidos', mensagem: 'Confira os campos destacados.', campos });
    }
    // Aos 18 anos completos, passa.
    expect((await signUp(t.client(), { nascimento: '2008-12-18' })).status).toBe(201);
    expect(await count('usuarios')).toBe(1);
  });

  it('estrutura errada (campo a mais, faltando, tipo errado, __proto__): 400 sem campos', async () => {
    const client = createTestApp().client();
    const valid = signUpBody();
    const { senha: _senha, ...withoutPassword } = valid;
    expect(_senha).toBe(STRONG_PASSWORD);
    const bodies: unknown[] = [
      { ...valid, admin: true },
      withoutPassword,
      { ...valid, celular: 11987654321 },
      { ...valid, endereco: { ...ADDRESS, extra: 'x' } },
      { ...valid, endereco: undefined },
      JSON.parse(`{"__proto__": {"admin": true}, ${JSON.stringify(valid).slice(1)}`),
      [],
      'texto',
    ];
    for (const json of bodies) {
      const response = await client.request('POST', '/api/contas', { json });
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toEqual({ codigo: 'dados_invalidos', mensagem: 'Confira os campos destacados.' });
    }
    expect(await count('usuarios')).toBe(0);
  });

  it('e-mail já usado, com outra caixa ou espaços: 409 email_em_uso', async () => {
    const t = createTestApp();
    await criarConta(t.client(), { email: 'repetido@exemplo.com' });
    for (const email of ['repetido@exemplo.com', 'REPETIDO@Exemplo.com', '  repetido@exemplo.com  ']) {
      const response = await signUp(t.client(), { email });
      expect(response.status).toBe(409);
      expect(await errorOf(response)).toEqual({ codigo: 'email_em_uso', mensagem: 'Já existe uma conta com este e-mail.' });
      expect(response.headers.getSetCookie()).toEqual([]);
    }
    expect(await count('usuarios')).toBe(1);
  });

  it('e-mail que cresce em minúsculas (İ vira 2 caracteres): 400 com campos.email, nunca 500', async () => {
    const t = createTestApp();
    const email = `${'İ'.repeat(200)}@exemplo.com`;
    expect(email).toHaveLength(212);
    expect(email.toLowerCase().length).toBeGreaterThan(254);
    const response = await signUp(t.client(), { email });
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toEqual({
      codigo: 'dados_invalidos',
      mensagem: 'Confira os campos destacados.',
      campos: { email: 'Informe um e-mail válido.' },
    });
    // No login, o mesmo e-mail também é erro de campo.
    const login = await t.client().request('POST', '/api/sessao', { json: { email, senha: STRONG_PASSWORD } });
    expect(login.status).toBe(400);
    expect((await errorOf(login)).campos).toEqual({ email: 'Informe um e-mail válido.' });
    expect(await count('usuarios')).toBe(0);
    expect(t.logs.filter((entry) => entry.tipo === 'erro')).toEqual([]);
  });

  it('dois cadastros simultâneos com o mesmo e-mail: um 201 e um 409', async () => {
    const t = createTestApp();
    const responses = await Promise.all([
      signUp(t.client(), { email: 'corrida@exemplo.com' }),
      signUp(t.client(), { email: 'Corrida@exemplo.com' }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await count('usuarios')).toBe(1);
    expect(await count('sessoes')).toBe(1);
  });
});

describe('dados sensíveis no banco e no log (A8)', () => {
  it('nenhuma tabela guarda a senha, o CPF nem o token; hash Argon2id e sessão com SHA-256 do token', async () => {
    const t = createTestApp();
    const client = t.client();
    const { user, input } = await criarConta(client, { cpf: TEST_CPF_MASKED, senha: STRONG_PASSWORD });
    const signUpToken = client.token!;
    // Login de novo (outra sessão) e um agendamento.
    const login = await client.request('POST', '/api/sessao', { json: { email: input.email, senha: STRONG_PASSWORD } });
    expect(login.status).toBe(200);
    const loginToken = client.token!;
    expect(loginToken).not.toBe(signUpToken);
    expect((await client.request('POST', '/api/agendamentos', { json: bookingBody() })).status).toBe(201);

    const dump = await dumpAllTables();
    for (const forbidden of [STRONG_PASSWORD, TEST_CPF, TEST_CPF_MASKED, signUpToken, loginToken]) {
      expect(dump).not.toContain(forbidden);
    }
    const [users] = await testPool().execute<RowDataPacket[]>('SELECT senha_hash FROM usuarios WHERE id = ?', [user.id]);
    expect(String(users[0]?.senha_hash).startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true);
    const [sessions] = await testPool().execute<RowDataPacket[]>('SELECT id FROM sessoes WHERE usuario_id = ?', [user.id]);
    // A sessão do cadastro foi apagada no login (era a do cookie recebido).
    expect(sessions.map((s) => s.id)).toEqual([createHash('sha256').update(loginToken).digest('hex')]);
  });

  it('o log não tem senha, CPF, e-mail, token, cookie, IP nem query string, nem num erro 500', async () => {
    const t = createTestApp();
    const client = t.client();
    client.ip = '203.0.113.77';
    const email = 'Log.Sensivel@Exemplo.com';
    const { input } = await criarConta(client, { email, cpf: TEST_CPF_MASKED });
    const token = client.token!;
    await client.request('POST', '/api/sessao', { json: { email, senha: OTHER_PASSWORD } });
    await client.request('POST', '/api/sessao', { json: { email: 'outra.pessoa@exemplo.com', senha: OTHER_PASSWORD } });
    await client.request('POST', '/api/sessao', { json: { email, senha: STRONG_PASSWORD } });
    const loginToken = client.token!;
    await client.request('POST', '/api/agendamentos', { json: bookingBody() });
    await client.request('GET', `/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados?data=${dayFrom(FIXED_NOW, 3)}`);
    await client.request('GET', '/api/profissionais?busca=termo-da-busca-secreto&categoria=barbeiro');
    await client.request('DELETE', '/api/contas/eu', { json: { senha: OTHER_PASSWORD } });
    await client.request('DELETE', '/api/contas/eu', { json: { senha: STRONG_PASSWORD } });

    // Erro 500 provocado: o banco devolve uma mensagem com valores (e o SQL); nada disso pode sair.
    const leaky = new Error(`Duplicate entry '${email}' for key; senha ${STRONG_PASSWORD}`);
    Object.assign(leaky, { code: 'ER_SOMETHING_ODD', sql: `INSERT INTO usuarios VALUES ('${email}', '${STRONG_PASSWORD}')` });
    const failing = {
      query: () => Promise.reject(leaky),
      execute: () => Promise.reject(leaky),
      getConnection: () => Promise.reject(leaky),
    } as unknown as DatabasePool;
    const broken = createTestApp({ pool: failing });
    const brokenClient = broken.client();
    brokenClient.ip = '203.0.113.77';
    const failed = await brokenClient.request('POST', '/api/sessao?x=consulta-secreta', {
      json: { email, senha: STRONG_PASSWORD },
      headers: { Cookie: `glam_sessao=${loginToken}` },
    });
    expect(failed.status).toBe(500);
    const failedText = await failed.text();
    expect(JSON.parse(failedText)).toEqual({ erro: { codigo: 'erro_interno', mensagem: 'Algo deu errado. Tente de novo em instantes.' } });
    expect(broken.logs.some((l) => l.tipo === 'erro' && l.codigo === 'ER_SOMETHING_ODD')).toBe(true);

    const logText = JSON.stringify([...t.logs, ...broken.logs]);
    const forbidden = [
      STRONG_PASSWORD,
      OTHER_PASSWORD,
      TEST_CPF,
      TEST_CPF_MASKED,
      email,
      email.toLowerCase(),
      input.email.toLowerCase(),
      'outra.pessoa',
      token,
      loginToken,
      'glam_sessao',
      '203.0.113.77',
      'termo-da-busca-secreto',
      'consulta-secreta',
      'busca=',
      '?',
      'Duplicate entry',
      'INSERT INTO',
      '$argon2id',
    ];
    for (const value of forbidden) expect(logText, value).not.toContain(value);
    expect(failedText).not.toContain('INSERT');
    expect(failedText).not.toContain(email);
    // Uma linha por requisição, com os campos previstos.
    for (const entry of t.logs.filter((l) => l.tipo === 'requisicao')) {
      expect(Object.keys(entry).sort()).toEqual(['duracaoMs', 'id', 'metodo', 'rota', 'status', 'tipo']);
    }
  });
});

describe('DELETE /api/contas/eu (A14)', () => {
  it('com a senha certa: 204, cookie apagado e usuário, sessões e agendamentos apagados', async () => {
    const t = createTestApp();
    const client = t.client();
    const other = t.client();
    const { user, input } = await criarConta(client);
    const { user: otherUser } = await criarConta(other);
    expect((await client.request('POST', '/api/agendamentos', { json: bookingBody() })).status).toBe(201);
    expect((await other.request('POST', '/api/agendamentos', { json: bookingBody({ horario: '11:00' }) })).status).toBe(201);
    // Uma segunda sessão da mesma pessoa (outro aparelho).
    const device = t.client();
    expect((await device.request('POST', '/api/sessao', { json: { email: input.email, senha: STRONG_PASSWORD } })).status).toBe(200);
    expect(await count('sessoes', 'usuario_id = ?', [user.id])).toBe(2);

    const response = await client.request('DELETE', '/api/contas/eu', { json: { senha: STRONG_PASSWORD } });
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    const cookie = parseSetCookies(response).find((c) => c.name === 'glam_sessao');
    expect(cookie?.value).toBe('');
    expect(cookie?.attributes.get('max-age')).toBe('0');
    expect(await count('usuarios', 'id = ?', [user.id])).toBe(0);
    expect(await count('sessoes', 'usuario_id = ?', [user.id])).toBe(0);
    expect(await count('agendamentos', 'usuario_id = ?', [user.id])).toBe(0);
    // A outra pessoa não perde nada.
    expect(await count('usuarios', 'id = ?', [otherUser.id])).toBe(1);
    expect(await count('agendamentos', 'usuario_id = ?', [otherUser.id])).toBe(1);
    // A sessão do outro aparelho também deixou de valer.
    expect(await readJson<UserResponse>(await device.request('GET', '/api/sessao'))).toEqual({ usuario: null });
  });

  it('senha errada: 403 senha_incorreta e nada apagado; senha vazia: 400', async () => {
    const t = createTestApp();
    const client = t.client();
    const { user } = await criarConta(client);
    expect((await client.request('POST', '/api/agendamentos', { json: bookingBody() })).status).toBe(201);
    const wrong = await client.request('DELETE', '/api/contas/eu', { json: { senha: OTHER_PASSWORD } });
    expect(wrong.status).toBe(403);
    expect(await errorOf(wrong)).toEqual({ codigo: 'senha_incorreta', mensagem: 'Senha incorreta.' });
    const empty = await client.request('DELETE', '/api/contas/eu', { json: { senha: '' } });
    expect(empty.status).toBe(400);
    expect(await errorOf(empty)).toEqual({
      codigo: 'dados_invalidos',
      mensagem: 'Confira os campos destacados.',
      campos: { senha: 'Informe a senha.' },
    });
    const noBody = await client.request('DELETE', '/api/contas/eu');
    expect(noBody.status).toBe(400);
    expect(await count('usuarios', 'id = ?', [user.id])).toBe(1);
    expect(await count('sessoes', 'usuario_id = ?', [user.id])).toBe(1);
    expect(await count('agendamentos', 'usuario_id = ?', [user.id])).toBe(1);
  });

  it('sem sessão: 401', async () => {
    const t = createTestApp();
    await criarConta(t.client());
    const response = await t.client().request('DELETE', '/api/contas/eu', { json: { senha: STRONG_PASSWORD } });
    expect(response.status).toBe(401);
    expect((await errorOf(response)).codigo).toBe('nao_autenticado');
    expect(await count('usuarios')).toBe(1);
  });
});
