import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setApiTransport } from '../lib/api';
import { MAX_LENGTH } from '../lib/validation';
import { renderRoute } from '../test/renderRoute';
import { fakeApi } from '../test/fakeApi';
import * as bookings from '../services/bookings';
import { signUp } from '../services/auth';
import type { NewBookingInput } from '../types';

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

async function criarContaLogada() {
  return signUp(CONTA);
}

/** Resposta simulada da ViaCEP (sem rede real). */
function simularViaCep(resposta: () => Promise<unknown>) {
  const fetchMock = vi.fn(resposta);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const RESPOSTA_CEP_OK = async () =>
  ({
    ok: true,
    json: async () => ({ logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' }),
  }) as Response;

/** Escolhe serviço, dia 18 e horário 10:00 (Ana). */
async function escolherServicoDiaHorario(user: ReturnType<typeof userEvent.setup>, servico: string) {
  await user.click(screen.getByRole('radio', { name: servico }));
  await user.click(screen.getByRole('button', { name: 'sexta-feira, 18 de dezembro de 2026' }));
  await waitFor(() => expect(chamadasDeHorarios()).not.toHaveLength(0));
  await user.click(screen.getByRole('radio', { name: '10:00' }));
}

const chamadasDeAgendamento = () => fakeApi.calls.filter((c) => c.method === 'POST' && c.path === '/api/agendamentos');
const chamadasDeHorarios = () => fakeApi.calls.filter((c) => c.path.includes('/horarios-ocupados'));

const reservaDaAna = (over: Partial<NewBookingInput> = {}): NewBookingInput => ({
  professionalId: 'cabeleireiro-ana-silva',
  servico: 'Tintura',
  data: '2026-12-18',
  horario: '10:00',
  local: 'estabelecimento',
  endereco: null,
  paraQuem: 'Ana Souza',
  ...over,
});

describe('BookingPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sem login leva para /entrar com a página de origem em voltar', async () => {
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    expect(await screen.findByText('Entre para continuar.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toBe('?voltar=%2Freservar%2Fcabeleireiro-ana-silva');
  });

  it('mostra "Carregando..." enquanto a sessão não responde', async () => {
    await criarContaLogada();
    let liberar = () => {};
    const sessaoPendente = new Promise<void>((resolve) => {
      liberar = resolve;
    });
    // A sessão só responde quando o teste liberar; o resto segue para a API falsa.
    setApiTransport(async (url, init) => {
      if (url === '/api/sessao' && (init.method ?? 'GET') === 'GET') await sessaoPendente;
      return fakeApi.transport(url, init);
    });

    renderRoute('/reservar/cabeleireiro-ana-silva');
    expect(screen.getByRole('status')).toHaveTextContent('Carregando...');
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();

    liberar();
    expect(await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' })).toBeInTheDocument();
  });

  it('logada, mostra o título, o aviso de onde o agendamento fica e os serviços', async () => {
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    expect(await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Este agendamento fica guardado no servidor da Glam. Os profissionais são fictícios e não recebem pedidos.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/neste navegador/)).toBeNull();
    expect(screen.getByRole('radio', { name: 'Corte feminino' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Tintura' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Escova' })).toBeInTheDocument();
  });

  it('calendário: passado desabilitado, hoje e sexta habilitados, navegação de mês', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    expect(screen.getByRole('button', { name: 'quarta-feira, 16 de dezembro de 2026' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'quinta-feira, 17 de dezembro de 2026' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'sexta-feira, 18 de dezembro de 2026' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByText('Janeiro de 2027')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeEnabled();
  });

  it('calendário: em junho de 2027, o dia 15 é o último que aceita reserva (janela de 180 dias)', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    for (let i = 0; i < 6; i++) await user.click(screen.getByRole('button', { name: 'Próximo mês' }));

    expect(screen.getByText('Junho de 2027')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'terça-feira, 15 de junho de 2027' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'quarta-feira, 16 de junho de 2027' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'quarta-feira, 30 de junho de 2027' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByText('Julho de 2027')).toBeInTheDocument();
    const diasDeJulho = screen.getAllByRole('button', { name: /de julho de 2027$/ });
    expect(diasDeJulho).toHaveLength(31);
    for (const dia of diasDeJulho) expect(dia).toBeDisabled();
  });

  it('horários: aparecem só depois de escolher o dia, e respeitam a hora atual', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    expect(screen.getByText('Escolha um dia para ver os horários.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'quinta-feira, 17 de dezembro de 2026' }));
    expect(screen.getByRole('radio', { name: '09:00' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '10:00' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '11:00' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'sexta-feira, 18 de dezembro de 2026' }));
    const horarios = screen.getAllByRole('radio', { name: /^\d{2}:00$/ });
    expect(horarios).toHaveLength(11);
    for (const horario of horarios) {
      expect(horario).toBeEnabled();
    }
    await waitFor(() =>
      expect(chamadasDeHorarios().map((c) => c.path)).toEqual([
        '/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados?data=2026-12-17',
        '/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados?data=2026-12-18',
      ]),
    );
  });

  it('horário já ocupado (por outra pessoa ou pela conta) fica desabilitado no dia escolhido', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    await bookings.createBooking(reservaDaAna());
    fakeApi.addBookingForOtherUser(reservaDaAna({ horario: '15:00' }));
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await user.click(screen.getByRole('button', { name: 'sexta-feira, 18 de dezembro de 2026' }));
    await waitFor(() => expect(screen.getByRole('radio', { name: '10:00' })).toBeDisabled());
    expect(screen.getByRole('radio', { name: '15:00' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '11:00' })).toBeEnabled();
  });

  it('locais: Ana já vem com casa marcada; Lucas só casa; Camila só estabelecimento', async () => {
    await criarContaLogada();
    const { unmount } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });
    expect(screen.getByRole('radio', { name: 'Na sua casa' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'No estabelecimento' })).not.toBeChecked();
    expect(screen.getByRole('group', { name: 'Endereço do atendimento' })).toBeInTheDocument();
    unmount();

    renderRoute('/reservar/cabeleireiro-lucas-oliveira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Lucas Oliveira' });
    expect(screen.getByRole('radio', { name: 'Na sua casa' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'No estabelecimento' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Endereço do atendimento' })).toBeInTheDocument();
  });

  it('mostra a foto do profissional no resumo da reserva', async () => {
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });
    expect(screen.getByRole('img', { name: 'Ana Silva' })).toHaveAttribute(
      'src',
      '/img/profissionais/cabeleireiro-ana-silva.webp',
    );
  });

  it('Camila atende só no estabelecimento e mostra o endereço', async () => {
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-camila-pereira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Camila Pereira' });
    expect(screen.getByRole('radio', { name: 'No estabelecimento' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Na sua casa' })).not.toBeInTheDocument();
    expect(
      screen.getByText('Endereço do estabelecimento: Avenida Paulista, 200, São Paulo'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Endereço do atendimento' })).not.toBeInTheDocument();
  });

  it.each([
    ['cabeleireiro-ana-silva', 'Ana Silva'],
    ['barbeiro-joao-fernandes', 'João Fernandes'],
  ])('%s: mostra "Na sua casa" marcada e na primeira posição para %s', async (id, nome) => {
    await criarContaLogada();
    renderRoute(`/reservar/${id}`);
    await screen.findByRole('heading', { level: 1, name: `Reservar com ${nome}` });

    const grupo = screen.getByRole('group', { name: 'Onde deseja receber atendimento?' });
    const opcoes = within(grupo).getAllByRole('radio');
    expect(opcoes.map((o) => (o as HTMLInputElement).value)).toEqual(['domicilio', 'estabelecimento']);
    expect(within(grupo).getByRole('radio', { name: 'Na sua casa' })).toBeChecked();
    expect(within(grupo).getByRole('radio', { name: 'No estabelecimento' })).not.toBeChecked();
    expect(screen.getByRole('group', { name: 'Endereço do atendimento' })).toBeInTheDocument();
    expect(screen.getByLabelText('CEP')).toBeInTheDocument();
  });

  it('Camila (só estabelecimento): estabelecimento marcado, sem casa e sem formulário de endereço', async () => {
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-camila-pereira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Camila Pereira' });

    const grupo = screen.getByRole('group', { name: 'Onde deseja receber atendimento?' });
    expect(within(grupo).getAllByRole('radio')).toHaveLength(1);
    expect(within(grupo).getByRole('radio', { name: 'No estabelecimento' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Na sua casa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Endereço do atendimento' })).not.toBeInTheDocument();
  });

  it('campos de endereço e "Nome da pessoa" têm o mesmo limite de tamanho do servidor', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-lucas-oliveira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Lucas Oliveira' });

    expect(screen.getByLabelText('CEP')).toHaveAttribute('maxLength', '9');
    expect(screen.getByLabelText('Rua ou avenida')).toHaveAttribute('maxLength', String(MAX_LENGTH.logradouro));
    expect(screen.getByLabelText('Número')).toHaveAttribute('maxLength', String(MAX_LENGTH.numero));
    expect(screen.getByLabelText('Complemento (opcional)')).toHaveAttribute('maxLength', String(MAX_LENGTH.complemento));
    expect(screen.getByLabelText('Bairro')).toHaveAttribute('maxLength', String(MAX_LENGTH.bairro));
    expect(screen.getByLabelText('Cidade')).toHaveAttribute('maxLength', String(MAX_LENGTH.cidade));
    expect(screen.getByLabelText('UF')).toHaveAttribute('maxLength', '2');

    await user.click(screen.getByRole('radio', { name: 'Outra pessoa' }));
    expect(screen.getByLabelText('Nome da pessoa')).toHaveAttribute('maxLength', String(MAX_LENGTH.paraQuem));
  });

  it('"Para mim" com nome e sobrenome no tamanho máximo reserva, mandando nome, espaço e sobrenome', async () => {
    const user = userEvent.setup();
    const nome = 'A'.repeat(MAX_LENGTH.nome);
    const sobrenome = 'B'.repeat(MAX_LENGTH.sobrenome);
    await signUp({ ...CONTA, nome, sobrenome });
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/agendamento\//));
    const paraQuem = `${nome} ${sobrenome}`;
    expect(paraQuem).toHaveLength(MAX_LENGTH.paraQuem);
    expect(chamadasDeAgendamento()[0]?.body).toMatchObject({ paraQuem });
  });

  it('enviar vazio mostra os erros e não chama a API de agendamento', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));
    expect(screen.getByText('Confira os campos destacados abaixo.')).toBeInTheDocument();
    expect(screen.getByText('Escolha o serviço.')).toBeInTheDocument();
    expect(screen.getByText('Escolha o dia.')).toBeInTheDocument();
    expect(screen.queryByText('Escolha onde quer ser atendido.')).not.toBeInTheDocument();
    expect(screen.getByText('Informe um CEP válido.')).toBeInTheDocument();
    expect(chamadasDeAgendamento()).toHaveLength(0);
  });

  it('Outra pessoa mostra o campo de nome e exige o nome', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    await user.click(screen.getByRole('radio', { name: 'Outra pessoa' }));
    expect(screen.getByLabelText('Nome da pessoa')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nome da pessoa'), '   ');
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));
    expect(
      screen.getByText('Informe o nome de quem vai receber o atendimento.'),
    ).toBeInTheDocument();
    expect(chamadasDeAgendamento()).toHaveLength(0);
  });

  it('em domicílio, sem endereço, mostra os erros de cada campo', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-lucas-oliveira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Lucas Oliveira' });

    await escolherServicoDiaHorario(user, 'Corte masculino');
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    expect(screen.getByText('Informe um CEP válido.')).toBeInTheDocument();
    expect(screen.getByText('Informe a rua ou avenida.')).toBeInTheDocument();
    expect(screen.getByText('Informe o número.')).toBeInTheDocument();
    expect(screen.getByText('Informe o bairro.')).toBeInTheDocument();
    expect(screen.getByText('Informe a cidade.')).toBeInTheDocument();
    expect(screen.getByText('Informe a UF.')).toBeInTheDocument();
    expect(chamadasDeAgendamento()).toHaveLength(0);
  });

  it('em domicílio, UF que não existe mostra o erro da UF', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-lucas-oliveira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Lucas Oliveira' });

    await escolherServicoDiaHorario(user, 'Corte masculino');
    await user.type(screen.getByLabelText('UF'), 'XX');
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    expect(screen.getByText('Informe uma UF válida.')).toBeInTheDocument();
  });

  it('ViaCEP preenche o endereço quando a busca dá certo', async () => {
    const user = userEvent.setup();
    const fetchMock = simularViaCep(RESPOSTA_CEP_OK);
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-lucas-oliveira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Lucas Oliveira' });

    await user.type(screen.getByLabelText('CEP'), '01001000');
    await user.click(screen.getByRole('button', { name: 'Buscar CEP' }));

    expect(await screen.findByText('Endereço preenchido. Confira o número e o complemento.')).toBeInTheDocument();
    expect(screen.getByLabelText('Rua ou avenida')).toHaveValue('Praça da Sé');
    expect(screen.getByLabelText('Bairro')).toHaveValue('Sé');
    expect(screen.getByLabelText('Cidade')).toHaveValue('São Paulo');
    expect(screen.getByLabelText('UF')).toHaveValue('SP');
    expect(fetchMock).toHaveBeenCalledWith('https://viacep.com.br/ws/01001000/json/');
  });

  it('ViaCEP com falha mostra aviso e deixa os campos editáveis', async () => {
    const user = userEvent.setup();
    simularViaCep(async () => {
      throw new Error('rede');
    });
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-lucas-oliveira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Lucas Oliveira' });

    await user.type(screen.getByLabelText('CEP'), '01001000');
    await user.click(screen.getByRole('button', { name: 'Buscar CEP' }));

    expect(
      await screen.findByText('Não foi possível consultar o CEP agora. Preencha o endereço manualmente.'),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Rua ou avenida'), 'Rua X');
    expect(screen.getByLabelText('Rua ou avenida')).toHaveValue('Rua X');
  });

  it('fluxo feliz no estabelecimento manda o pedido sem userId, leva à confirmação e fica confirmado', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/agendamento\//));
    expect(await screen.findByRole('heading', { level: 1, name: 'Agendamento confirmado' })).toBeInTheDocument();

    expect(chamadasDeAgendamento()).toEqual([
      {
        method: 'POST',
        path: '/api/agendamentos',
        body: {
          professionalId: 'cabeleireiro-ana-silva',
          servico: 'Corte feminino',
          data: '2026-12-18',
          horario: '10:00',
          local: 'estabelecimento',
          endereco: null,
          paraQuem: 'Ana Souza',
        },
      },
    ]);
    const lista = await bookings.listBookings();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ status: 'confirmado', professionalNome: 'Ana Silva' });
    expect(router.state.location.pathname).toBe(`/agendamento/${lista[0]?.id ?? ''}`);
    expect(localStorage.length).toBe(0);
  });

  it('para outra pessoa, manda o nome digitado, sem espaços nas pontas', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Escova');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    await user.click(screen.getByRole('radio', { name: 'Outra pessoa' }));
    await user.type(screen.getByLabelText('Nome da pessoa'), '  Maria Lima ');
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/agendamento\//));
    expect(chamadasDeAgendamento()[0]?.body).toMatchObject({ paraQuem: 'Maria Lima' });
  });

  it('fluxo feliz em domicílio com ViaCEP mostra o endereço na confirmação', async () => {
    const user = userEvent.setup();
    simularViaCep(RESPOSTA_CEP_OK);
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-lucas-oliveira');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Lucas Oliveira' });

    await escolherServicoDiaHorario(user, 'Corte masculino');
    await user.type(screen.getByLabelText('CEP'), '01001000');
    await user.click(screen.getByRole('button', { name: 'Buscar CEP' }));
    await screen.findByText('Endereço preenchido. Confira o número e o complemento.');
    await user.type(screen.getByLabelText('Número'), '10');
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/agendamento\//));
    expect(await screen.findByRole('heading', { level: 1, name: 'Agendamento confirmado' })).toBeInTheDocument();
    // O servidor guarda o CEP só com dígitos; a confirmação mostra com a máscara.
    expect(screen.getByText('Praça da Sé, 10, Sé, São Paulo, SP, CEP 01001-000')).toBeInTheDocument();
    expect(chamadasDeAgendamento()[0]?.body).toMatchObject({
      local: 'domicilio',
      endereco: {
        cep: '01001-000',
        logradouro: 'Praça da Sé',
        numero: '10',
        complemento: '',
        bairro: 'Sé',
        cidade: 'São Paulo',
        uf: 'SP',
      },
    });
  });

  it('fluxo feliz em casa com Ana: "Na sua casa" já marcada, ViaCEP, confirmação com o endereço', async () => {
    const user = userEvent.setup();
    simularViaCep(RESPOSTA_CEP_OK);
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    expect(screen.getByRole('radio', { name: 'Na sua casa' })).toBeChecked();
    await user.type(screen.getByLabelText('CEP'), '01001000');
    await user.click(screen.getByRole('button', { name: 'Buscar CEP' }));
    await screen.findByText('Endereço preenchido. Confira o número e o complemento.');
    await user.type(screen.getByLabelText('Número'), '10');
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/agendamento\//));
    expect(await screen.findByRole('heading', { level: 1, name: 'Agendamento confirmado' })).toBeInTheDocument();
    expect(screen.getByText('Praça da Sé, 10, Sé, São Paulo, SP, CEP 01001-000')).toBeInTheDocument();
    expect((await bookings.listBookings())[0]).toMatchObject({ status: 'confirmado', local: 'domicilio' });
  });

  it('conflito de horário (409) mostra a mensagem, limpa o horário e recarrega os ocupados', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    // Outra pessoa reserva o mesmo horário entre a escolha e o envio.
    fakeApi.addBookingForOtherUser(reservaDaAna());
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    expect(
      await screen.findByText('Esse horário acabou de ser reservado. Escolha outro.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/reservar/cabeleireiro-ana-silva');
    expect(within(screen.getByRole('main')).getByRole('alert')).toHaveTextContent(
      'Esse horário acabou de ser reservado. Escolha outro.',
    );
    await waitFor(() => expect(screen.getByRole('radio', { name: '10:00' })).toBeDisabled());
    expect(screen.getByRole('radio', { name: '10:00' })).not.toBeChecked();
    expect(chamadasDeHorarios()).toHaveLength(2);
  });

  it('limite de 20 agendamentos futuros mostra a mensagem do servidor no resumo', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const horarios = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
    for (const data of ['2026-12-19', '2026-12-20']) {
      for (const horario of horarios) await bookings.createBooking(reservaDaAna({ data, horario }));
    }
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Você já tem 20 agendamentos marcados. Cancele um para marcar outro.',
    );
    expect(router.state.location.pathname).toBe('/reservar/cabeleireiro-ana-silva');
  });

  it('erros de campo da API vão para os campos, e o que não tem campo vai para o resumo', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });
    fakeApi.respondOnce('POST', '/api/agendamentos', 400, {
      erro: {
        codigo: 'dados_invalidos',
        mensagem: 'Confira os campos destacados.',
        campos: {
          horario: 'Esse horário já passou. Escolha outro.',
          paraQuem: 'Use só letras, números e pontuação.',
        },
      },
    });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    expect(await screen.findByText('Esse horário já passou. Escolha outro.')).toHaveAttribute(
      'id',
      'reserva-horario-erro',
    );
    expect(screen.getByText('Confira os campos destacados abaixo. Use só letras, números e pontuação.')).toBeInTheDocument();
  });

  it('sem conexão ao confirmar mostra a mensagem de rede e continua na reserva', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    fakeApi.setOffline(true);
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar. Confira sua internet e tente de novo.',
    );
    expect(router.state.location.pathname).toBe('/reservar/cabeleireiro-ana-silva');
  });

  it('sessão expirada: escolher o dia leva para /entrar com o aviso, e entrar de novo volta para a reserva', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    fakeApi.expireSession();
    await user.click(screen.getByRole('button', { name: 'sexta-feira, 18 de dezembro de 2026' }));

    expect(await screen.findByText('Sua sessão expirou. Entre de novo para continuar.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toBe('?voltar=%2Freservar%2Fcabeleireiro-ana-silva');
    expect(screen.getByRole('heading', { level: 1, name: 'Faça seu login' })).toBeInTheDocument();
    expect(screen.queryByText('Entre para continuar.')).toBeNull();

    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await user.type(screen.getByLabelText('Senha'), SENHA);
    await user.click(screen.getByRole('button', { name: 'Fazer login' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' })).toBeInTheDocument();
    expect(screen.queryByText('Sua sessão expirou. Entre de novo para continuar.')).toBeNull();
  });
});
