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

describe('AccountPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('sem login leva para /entrar com voltar para minha conta', async () => {
    const { router } = renderRoute('/minha-conta');
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
    expect(router.state.location.search).toContain('voltar=%2Fminha-conta');
  });

  it('mostra os dados da conta', async () => {
    await criarContaLogada();
    renderRoute('/minha-conta');
    expect(await screen.findByRole('heading', { level: 1, name: 'Minha conta' })).toBeInTheDocument();
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument();
    expect(screen.getByText('(11) 91234-5678')).toBeInTheDocument();
    expect(screen.getByText('15/06/2000')).toBeInTheDocument();
    expect(screen.getByText('Não informado')).toBeInTheDocument();
    const criadaEm = screen.getByText(/^\d{2}\/\d{2}\/\d{4}$/, { selector: 'dd:last-child' });
    expect(criadaEm).toBeInTheDocument();
  });

  it('separa próximos agendamentos e histórico', async () => {
    const conta = await criarContaLogada();
    const base = {
      professionalId: 'barbeiro-diego-santos',
      servico: 'Corte masculino',
      local: 'estabelecimento' as const,
      endereco: null,
      paraQuem: 'Ana Souza',
    };
    await bookings.createBooking(conta.id, { ...base, data: '2026-12-18', horario: '10:00' });
    await bookings.createBooking(conta.id, { ...base, data: '2026-12-10', horario: '10:00' });
    const cancelada = await bookings.createBooking(conta.id, { ...base, data: '2026-12-19', horario: '10:00' });
    await bookings.cancelBooking(conta.id, cancelada.id);

    renderRoute('/minha-conta');
    await screen.findByRole('heading', { level: 1, name: 'Minha conta' });

    // A lista de cada seção é o irmão seguinte do título dela.
    const proximos = screen.getByRole('heading', { level: 2, name: 'Próximos agendamentos' });
    const listaProximos = within(proximos.nextElementSibling as HTMLElement).getAllByRole('article');
    expect(listaProximos).toHaveLength(1);
    expect(listaProximos[0]).toHaveTextContent('sexta-feira, 18 de dezembro de 2026 às 10:00');
    expect(listaProximos[0]).toHaveTextContent('Diego Santos');
    expect(listaProximos[0]).toHaveTextContent('No estabelecimento');
    expect(listaProximos[0]).toHaveTextContent('Para: Ana Souza');

    const historico = screen.getByRole('heading', { level: 2, name: 'Histórico' });
    const itensHistorico = within(historico.nextElementSibling as HTMLElement).getAllByRole('article');
    expect(itensHistorico).toHaveLength(2);
    expect(itensHistorico[0]).toHaveTextContent('Cancelado');
    expect(itensHistorico[1]).toHaveTextContent('Data passada');
    expect(itensHistorico[1]).toHaveTextContent('quinta-feira, 10 de dezembro de 2026 às 10:00');
  });

  it('vazio mostra as duas mensagens de vazio', async () => {
    await criarContaLogada();
    renderRoute('/minha-conta');
    expect(await screen.findByText('Você não tem agendamentos futuros.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Encontrar um profissional' })).toHaveAttribute('href', '/#profissionais');
    expect(screen.getByText('Seu histórico aparece aqui.')).toBeInTheDocument();
  });

  it('cancelar pede confirmação, manter não cancela e confirmar move para o histórico', async () => {
    const user = userEvent.setup();
    const conta = await criarContaLogada();
    await bookings.createBooking(conta.id, {
      professionalId: 'barbeiro-diego-santos',
      servico: 'Corte masculino',
      data: '2026-12-18',
      horario: '10:00',
      local: 'estabelecimento',
      endereco: null,
      paraQuem: 'Ana Souza',
    });
    renderRoute('/minha-conta');
    await user.click(
      await screen.findByRole('button', { name: /Cancelar agendamento com Diego Santos em 18\/12\/2026 às 10:00/ }),
    );
    expect(screen.getByText('Cancelar este agendamento?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Manter agendamento' }));
    expect(screen.queryByText('Cancelar este agendamento?')).not.toBeInTheDocument();
    expect(screen.getByText('Corte masculino')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cancelar agendamento com Diego Santos/ }));
    await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));

    expect(await screen.findByText('Você não tem agendamentos futuros.')).toBeInTheDocument();
    expect(screen.getByText('Cancelado')).toBeInTheDocument();
    expect(await bookings.takenSlots('barbeiro-diego-santos', '2026-12-18')).toEqual([]);
  });

  it('sair vai para a página inicial e desfaz a sessão', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/minha-conta');
    await screen.findByRole('heading', { level: 1, name: 'Minha conta' });

    await user.click(screen.getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.getByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    expect(localStorage.getItem('glam:session')).toBeNull();
  });

  it('mostra alerta quando os agendamentos não carregam', async () => {
    await criarContaLogada();
    vi.spyOn(bookings, 'listBookings').mockRejectedValue(new Error('falha'));
    renderRoute('/minha-conta');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar seus agendamentos. Tente novamente.',
    );
  });
});
