import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '../test/renderRoute';
import * as bookings from '../services/bookings';
import { signUp } from '../services/auth';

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
  await user.click(screen.getByRole('radio', { name: '10:00' }));
}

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
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
    expect(router.state.location.search).toBe('?voltar=%2Freservar%2Fcabeleireiro-ana-silva');
  });

  it('logada, mostra o título, o aviso de demonstração e os serviços', async () => {
    await criarContaLogada();
    renderRoute('/reservar/cabeleireiro-ana-silva');
    expect(await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Demonstração: este agendamento fica salvo só neste navegador e não é enviado a nenhum profissional.',
      ),
    ).toBeInTheDocument();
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
  });

  it('horário já ocupado fica desabilitado no dia escolhido', async () => {
    const user = userEvent.setup();
    const conta = await criarContaLogada();
    await bookings.createBooking(conta.id, {
      professionalId: 'cabeleireiro-ana-silva',
      servico: 'Tintura',
      data: '2026-12-18',
      horario: '10:00',
      local: 'estabelecimento',
      endereco: null,
      paraQuem: 'Ana Souza',
    });
    renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await user.click(screen.getByRole('button', { name: 'sexta-feira, 18 de dezembro de 2026' }));
    await waitFor(() => expect(screen.getByRole('radio', { name: '10:00' })).toBeDisabled());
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

  it('enviar vazio mostra os erros e não cria agendamento', async () => {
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
    expect(localStorage.getItem('glam:bookings')).toBeNull();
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

    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));
    expect(
      screen.getByText('Informe o nome de quem vai receber o atendimento.'),
    ).toBeInTheDocument();
    expect(localStorage.getItem('glam:bookings')).toBeNull();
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

  it('fluxo feliz no estabelecimento leva à confirmação e salva com status confirmado', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/agendamento\//));
    expect(await screen.findByRole('heading', { level: 1, name: 'Agendamento confirmado' })).toBeInTheDocument();
    expect(localStorage.getItem('glam:bookings')).toContain('"status":"confirmado"');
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
    // O CEP fica com a máscara do formulário (01001-000); o texto do brief disse 01001000.
    expect(screen.getByText('Praça da Sé, 10, Sé, São Paulo, SP, CEP 01001-000')).toBeInTheDocument();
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
    expect(localStorage.getItem('glam:bookings')).toContain('"status":"confirmado"');
  });

  it('conflito de horário mostra a mensagem e continua na reserva', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/reservar/cabeleireiro-ana-silva');
    await screen.findByRole('heading', { level: 1, name: 'Reservar com Ana Silva' });
    vi.spyOn(bookings, 'createBooking').mockRejectedValue(
      new bookings.BookingError('Esse horário acabou de ser reservado. Escolha outro.'),
    );

    await escolherServicoDiaHorario(user, 'Corte feminino');
    await user.click(screen.getByRole('radio', { name: 'No estabelecimento' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));

    expect(
      await screen.findByText('Esse horário acabou de ser reservado. Escolha outro.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/reservar/cabeleireiro-ana-silva');
    expect(within(screen.getByRole('main')).getByRole('alert')).toHaveTextContent(
      'Esse horário acabou de ser reservado. Escolha outro.',
    );
  });
});
