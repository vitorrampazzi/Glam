import { API_TIMEOUT_MS, ApiError, apiRequest, onSessionExpired, SEM_CONEXAO_MENSAGEM, setApiTransport } from './api';
import type { ApiTransport } from './api';

function json(status: number, corpo: unknown, cabecalhos: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json', ...cabecalhos },
  });
}

/** Troca o transporte por um que sempre devolve a resposta montada aqui, e guarda as chamadas. */
function responder(montar: () => Response | Promise<Response>) {
  const transporte = vi.fn<ApiTransport>(async () => montar());
  setApiTransport(transporte);
  return transporte;
}

/** Espera a chamada falhar e devolve o ApiError. */
async function erroDe(pedido: Promise<unknown>): Promise<ApiError> {
  const erro: unknown = await pedido.then(
    () => null,
    (e: unknown) => e,
  );
  if (!(erro instanceof ApiError)) throw new Error('A chamada devia ter falhado com ApiError.');
  return erro;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('apiRequest: respostas de sucesso', () => {
  it('devolve o JSON de uma resposta 2xx', async () => {
    responder(() => json(200, { profissionais: [{ id: 'ana-silva' }] }));
    await expect(apiRequest('GET', '/profissionais')).resolves.toEqual({ profissionais: [{ id: 'ana-silva' }] });
  });

  it('devolve o JSON de uma resposta 201', async () => {
    responder(() => json(201, { usuario: { id: 'u1' } }));
    await expect(apiRequest('POST', '/contas', { nome: 'Ana' })).resolves.toEqual({ usuario: { id: 'u1' } });
  });

  it('devolve undefined no 204, sem corpo', async () => {
    responder(() => new Response(null, { status: 204 }));
    await expect(apiRequest('DELETE', '/sessao')).resolves.toBeUndefined();
  });
});

describe('apiRequest: como a requisição sai', () => {
  it('chama /api + caminho, com o método, o cookie do próprio site e Accept JSON', async () => {
    const transporte = responder(() => json(200, { status: 'ok' }));
    await apiRequest('GET', '/saude');

    expect(transporte).toHaveBeenCalledTimes(1);
    const [url, init] = transporte.mock.calls[0] ?? [];
    expect(url).toBe('/api/saude');
    expect(init?.method).toBe('GET');
    expect(init?.credentials).toBe('same-origin');
    expect(new Headers(init?.headers).get('Accept')).toBe('application/json');
  });

  it('sem corpo, não manda Content-Type nem body', async () => {
    const transporte = responder(() => json(200, { usuario: null }));
    await apiRequest('GET', '/sessao');

    const init = transporte.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).has('Content-Type')).toBe(false);
    expect(init?.body).toBeUndefined();
  });

  it('com corpo, manda o JSON e o Content-Type application/json', async () => {
    const transporte = responder(() => json(200, { usuario: { id: 'u1' } }));
    await apiRequest('POST', '/sessao', { email: 'ana@exemplo.com', senha: 'Vento7Mar2026' });

    const init = transporte.mock.calls[0]?.[1];
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
    expect(init?.body).toBe(JSON.stringify({ email: 'ana@exemplo.com', senha: 'Vento7Mar2026' }));
  });

  it('sem transporte trocado, usa o fetch global do momento da chamada', async () => {
    const fetchFalso = vi.fn(async () => json(200, { status: 'ok' }));
    vi.stubGlobal('fetch', fetchFalso);
    setApiTransport(null);

    await expect(apiRequest('GET', '/saude')).resolves.toEqual({ status: 'ok' });
    expect(fetchFalso).toHaveBeenCalledWith('/api/saude', expect.objectContaining({ method: 'GET' }));
  });
});

describe('apiRequest: erros da API', () => {
  it('lança ApiError com status, código, mensagem e campos do corpo de erro', async () => {
    responder(() =>
      json(400, {
        erro: {
          codigo: 'dados_invalidos',
          mensagem: 'Confira os campos destacados.',
          campos: { email: 'Informe um e-mail válido.', senha: 'Informe a senha.' },
        },
      }),
    );
    const erro = await erroDe(apiRequest('POST', '/sessao', { email: 'x', senha: '' }));

    expect(erro).toBeInstanceOf(Error);
    expect(erro.status).toBe(400);
    expect(erro.codigo).toBe('dados_invalidos');
    expect(erro.mensagem).toBe('Confira os campos destacados.');
    expect(erro.message).toBe('Confira os campos destacados.');
    expect(erro.campos).toEqual({ email: 'Informe um e-mail válido.', senha: 'Informe a senha.' });
    expect(erro.retryAfter).toBeNull();
  });

  it('sem campos no corpo, campos fica vazio', async () => {
    responder(() => json(409, { erro: { codigo: 'email_em_uso', mensagem: 'Já existe uma conta com este e-mail.' } }));
    const erro = await erroDe(apiRequest('POST', '/contas', {}));

    expect(erro.status).toBe(409);
    expect(erro.codigo).toBe('email_em_uso');
    expect(erro.campos).toEqual({});
  });

  it('lê o Retry-After em segundos', async () => {
    responder(() =>
      json(
        429,
        { erro: { codigo: 'muitas_tentativas', mensagem: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.' } },
        { 'Retry-After': '120' },
      ),
    );
    const erro = await erroDe(apiRequest('POST', '/sessao', { email: 'ana@exemplo.com', senha: 'x' }));

    expect(erro.status).toBe(429);
    expect(erro.codigo).toBe('muitas_tentativas');
    expect(erro.mensagem).toBe('Muitas tentativas seguidas. Espere alguns minutos e tente de novo.');
    expect(erro.retryAfter).toBe(120);
  });

  it('Retry-After que não é um número de segundos vira null', async () => {
    responder(() =>
      json(
        429,
        { erro: { codigo: 'muitas_tentativas', mensagem: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.' } },
        { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' },
      ),
    );
    const erro = await erroDe(apiRequest('POST', '/sessao', { email: 'ana@exemplo.com', senha: 'x' }));
    expect(erro.retryAfter).toBeNull();
  });

  it('502 sem JSON (plataforma fora do ar) vira servico_indisponivel', async () => {
    responder(() => new Response('<html>Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }));
    const erro = await erroDe(apiRequest('GET', '/profissionais'));

    expect(erro.status).toBe(502);
    expect(erro.codigo).toBe('servico_indisponivel');
    expect(erro.mensagem).toBe('O serviço está indisponível agora. Tente de novo em instantes.');
  });

  it('erro abaixo de 500 sem JSON vira erro_interno', async () => {
    responder(() => new Response('Not Found', { status: 404 }));
    const erro = await erroDe(apiRequest('GET', '/profissionais/ana-silva'));

    expect(erro.status).toBe(404);
    expect(erro.codigo).toBe('erro_interno');
    expect(erro.mensagem).toBe('Algo deu errado. Tente de novo em instantes.');
  });

  it('corpo de erro com código desconhecido é tratado pelo status', async () => {
    responder(() => json(503, { erro: { codigo: 'outro_codigo', mensagem: 'Texto qualquer.' } }));
    const erro = await erroDe(apiRequest('GET', '/saude'));

    expect(erro.codigo).toBe('servico_indisponivel');
    expect(erro.mensagem).toBe('O serviço está indisponível agora. Tente de novo em instantes.');
  });

  it('resposta 2xx sem JSON vira erro_interno', async () => {
    responder(() => new Response('ok', { status: 200 }));
    const erro = await erroDe(apiRequest('GET', '/saude'));

    expect(erro.status).toBe(200);
    expect(erro.codigo).toBe('erro_interno');
  });
});

describe('apiRequest: sem conexão', () => {
  it('falha de rede vira sem_conexao, com status 0 e a mensagem de rede', async () => {
    setApiTransport(async () => {
      throw new TypeError('Failed to fetch');
    });
    const erro = await erroDe(apiRequest('GET', '/profissionais'));

    expect(erro.status).toBe(0);
    expect(erro.codigo).toBe('sem_conexao');
    expect(erro.mensagem).toBe('Não foi possível conectar. Confira sua internet e tente de novo.');
    expect(SEM_CONEXAO_MENSAGEM).toBe('Não foi possível conectar. Confira sua internet e tente de novo.');
  });

  it('falha ao ler o corpo no meio da resposta também vira sem_conexao', async () => {
    responder(() => {
      const resposta = new Response('{"status":"ok"}', { status: 200 });
      vi.spyOn(resposta, 'text').mockRejectedValue(new TypeError('network error'));
      return resposta;
    });
    const erro = await erroDe(apiRequest('GET', '/saude'));
    expect(erro.codigo).toBe('sem_conexao');
  });

  it('cancela a requisição depois de 15 s sem resposta e vira sem_conexao', async () => {
    vi.useFakeTimers();
    let sinal: AbortSignal | null | undefined;
    setApiTransport(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          sinal = init.signal;
          init.signal?.addEventListener('abort', () => reject(new DOMException('Tempo esgotado', 'AbortError')));
        }),
    );

    const resultado = erroDe(apiRequest('GET', '/profissionais'));
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS - 1);
    expect(API_TIMEOUT_MS).toBe(15000);
    expect(sinal?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(sinal?.aborted).toBe(true);
    const erro = await resultado;
    expect(erro.status).toBe(0);
    expect(erro.codigo).toBe('sem_conexao');
    expect(erro.mensagem).toBe(SEM_CONEXAO_MENSAGEM);
  });

  it('limpa o temporizador quando a resposta chega', async () => {
    vi.useFakeTimers();
    responder(() => json(200, { status: 'ok' }));

    await apiRequest('GET', '/saude');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('onSessionExpired', () => {
  it('401 nao_autenticado avisa o ouvinte e depois lança o erro', async () => {
    const ouvinte = vi.fn();
    const desligar = onSessionExpired(ouvinte);
    responder(() =>
      json(401, { erro: { codigo: 'nao_autenticado', mensagem: 'Sua sessão expirou. Entre de novo para continuar.' } }),
    );

    const erro = await erroDe(apiRequest('GET', '/agendamentos'));
    desligar();

    expect(ouvinte).toHaveBeenCalledTimes(1);
    expect(erro.status).toBe(401);
    expect(erro.codigo).toBe('nao_autenticado');
    expect(erro.mensagem).toBe('Sua sessão expirou. Entre de novo para continuar.');
  });

  it('401 credenciais_invalidas não avisa o ouvinte', async () => {
    const ouvinte = vi.fn();
    const desligar = onSessionExpired(ouvinte);
    responder(() => json(401, { erro: { codigo: 'credenciais_invalidas', mensagem: 'E-mail ou senha incorretos.' } }));

    const erro = await erroDe(apiRequest('POST', '/sessao', { email: 'ana@exemplo.com', senha: 'Errada123' }));
    desligar();

    expect(erro.codigo).toBe('credenciais_invalidas');
    expect(ouvinte).not.toHaveBeenCalled();
  });

  it('depois de desligado, o ouvinte não é mais avisado', async () => {
    const ouvinte = vi.fn();
    const desligar = onSessionExpired(ouvinte);
    desligar();
    responder(() =>
      json(401, { erro: { codigo: 'nao_autenticado', mensagem: 'Sua sessão expirou. Entre de novo para continuar.' } }),
    );

    await erroDe(apiRequest('GET', '/agendamentos'));
    expect(ouvinte).not.toHaveBeenCalled();
  });

  it('o mesmo ouvinte registrado duas vezes pode ser desligado uma vez de cada', async () => {
    const ouvinte = vi.fn();
    const desligarPrimeiro = onSessionExpired(ouvinte);
    const desligarSegundo = onSessionExpired(ouvinte);
    desligarPrimeiro();
    responder(() =>
      json(401, { erro: { codigo: 'nao_autenticado', mensagem: 'Sua sessão expirou. Entre de novo para continuar.' } }),
    );

    await erroDe(apiRequest('GET', '/agendamentos'));
    desligarSegundo();
    expect(ouvinte).toHaveBeenCalledTimes(1);
  });
});
