import { screen, waitFor, within } from '@testing-library/react';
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

const RESERVA = {
  professionalId: 'cabeleireiro-ana-silva',
  servico: 'Tintura',
  data: '2026-12-18',
  horario: '10:00',
  local: 'estabelecimento' as const,
  endereco: null,
  paraQuem: 'Ana Souza',
};

describe('BookingDonePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('mostra o resumo da reserva confirmada', async () => {
    const user = await criarContaLogada();
    const reserva = await bookings.createBooking(user.id, RESERVA);
    renderRoute('/agendamento/' + reserva.id);

    expect(await screen.findByRole('heading', { level: 1, name: 'Agendamento confirmado' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ana Silva' })).toHaveAttribute('href', '/profissional/cabeleireiro-ana-silva');
    expect(screen.getByText('Tintura')).toBeInTheDocument();
    expect(screen.getByText('sexta-feira, 18 de dezembro de 2026')).toBeInTheDocument();
    expect(screen.getByText('10:00')).toBeInTheDocument();
    expect(screen.getByText('No estabelecimento')).toBeInTheDocument();
    expect(screen.getByText('Rua Flores, 123, Centro')).toBeInTheDocument();
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(
      screen.getByText(/Demonstração: este agendamento fica salvo só neste navegador/),
    ).toBeInTheDocument();
  });

  it('os links levam a Ver meus agendamentos e à página inicial', async () => {
    const user = await criarContaLogada();
    const reserva = await bookings.createBooking(user.id, RESERVA);
    renderRoute('/agendamento/' + reserva.id);
    await screen.findByRole('heading', { level: 1, name: 'Agendamento confirmado' });

    const acoes = within(document.querySelector('.booking-done__actions') as HTMLElement);
    expect(acoes.getByRole('link', { name: 'Ver meus agendamentos' })).toHaveAttribute('href', '/minha-conta');
    expect(acoes.getByRole('link', { name: 'Voltar para a página inicial' })).toHaveAttribute('href', '/');
  });

  it('reserva cancelada mostra Agendamento cancelado', async () => {
    const user = await criarContaLogada();
    const reserva = await bookings.createBooking(user.id, RESERVA);
    await bookings.cancelBooking(user.id, reserva.id);
    renderRoute('/agendamento/' + reserva.id);
    expect(await screen.findByRole('heading', { level: 1, name: 'Agendamento cancelado' })).toBeInTheDocument();
  });

  it('id inexistente mostra página não encontrada', async () => {
    await criarContaLogada();
    renderRoute('/agendamento/nao-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
  });

  it('reserva de outro usuário mostra página não encontrada', async () => {
    const user = await criarContaLogada();
    const outra = await bookings.createBooking('outro-usuario', RESERVA);
    expect(outra.userId).toBe('outro-usuario');
    expect(user.id).not.toBe('outro-usuario');
    renderRoute('/agendamento/' + outra.id);
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
  });

  it('sem login leva para /entrar', async () => {
    const { router } = renderRoute('/agendamento/qualquer-id');
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
  });
});
