import { screen, waitFor, within } from '@testing-library/react';
import { renderRoute } from '../test/renderRoute';
import { fakeApi } from '../test/fakeApi';
import * as bookings from '../services/bookings';
import { signUp } from '../services/auth';
import type { NewBookingInput } from '../types';

const CONTA = {
  nome: 'Ana',
  sobrenome: 'Souza',
  email: 'ana@exemplo.com',
  celular: '(11) 91234-5678',
  cpf: '529.982.247-25',
  nascimento: '2000-06-15',
  senha: 'Vento7Mar2026',
  endereco: null,
};

async function criarContaLogada() {
  return signUp(CONTA);
}

const RESERVA: NewBookingInput = {
  professionalId: 'cabeleireiro-ana-silva',
  servico: 'Tintura',
  data: '2026-12-18',
  horario: '10:00',
  local: 'estabelecimento',
  endereco: null,
  paraQuem: 'Ana Souza',
};

const chamadasDoPerfil = () => fakeApi.calls.filter((c) => c.method === 'GET' && /^\/api\/profissionais\/[^/?]+$/.test(c.path));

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
    await criarContaLogada();
    const reserva = await bookings.createBooking(RESERVA);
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
      screen.getByText(
        'Este agendamento está guardado no servidor da Glam. Como os profissionais são fictícios, o pedido não foi enviado a ninguém.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/neste navegador/)).toBeNull();
    expect(fakeApi.calls.some((c) => c.method === 'GET' && c.path === `/api/agendamentos/${reserva.id}`)).toBe(true);
  });

  it('em domicílio, mostra o endereço com o CEP formatado e não busca o perfil do profissional', async () => {
    await criarContaLogada();
    const reserva = await bookings.createBooking({
      ...RESERVA,
      local: 'domicilio',
      endereco: {
        cep: '01001000',
        logradouro: 'Praça da Sé',
        numero: '10',
        complemento: 'Apto 2',
        bairro: 'Sé',
        cidade: 'São Paulo',
        uf: 'sp',
      },
    });
    renderRoute('/agendamento/' + reserva.id);

    expect(await screen.findByRole('heading', { level: 1, name: 'Agendamento confirmado' })).toBeInTheDocument();
    expect(screen.getByText('Praça da Sé, 10, Apto 2, Sé, São Paulo, SP, CEP 01001-000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ana Silva' })).toBeInTheDocument();
    expect(chamadasDoPerfil()).toHaveLength(0);
  });

  it('os links levam a Ver meus agendamentos e à página inicial', async () => {
    await criarContaLogada();
    const reserva = await bookings.createBooking(RESERVA);
    renderRoute('/agendamento/' + reserva.id);
    await screen.findByRole('heading', { level: 1, name: 'Agendamento confirmado' });

    const acoes = within(document.querySelector('.booking-done__actions') as HTMLElement);
    expect(acoes.getByRole('link', { name: 'Ver meus agendamentos' })).toHaveAttribute('href', '/minha-conta');
    expect(acoes.getByRole('link', { name: 'Voltar para a página inicial' })).toHaveAttribute('href', '/');
  });

  it('reserva cancelada mostra Agendamento cancelado', async () => {
    await criarContaLogada();
    const reserva = await bookings.createBooking(RESERVA);
    await bookings.cancelBooking(reserva.id);
    renderRoute('/agendamento/' + reserva.id);
    expect(await screen.findByRole('heading', { level: 1, name: 'Agendamento cancelado' })).toBeInTheDocument();
  });

  it('id inexistente mostra página não encontrada', async () => {
    await criarContaLogada();
    renderRoute('/agendamento/nao-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
  });

  it('reserva de outra pessoa mostra página não encontrada', async () => {
    await criarContaLogada();
    const deOutraPessoa = fakeApi.addBookingForOtherUser(RESERVA);
    renderRoute('/agendamento/' + deOutraPessoa.id);
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
    expect(screen.queryByText('Tintura')).toBeNull();
  });

  it('erro da API mostra a mensagem de falha ao carregar', async () => {
    await criarContaLogada();
    const reserva = await bookings.createBooking(RESERVA);
    fakeApi.respondOnce('GET', `/api/agendamentos/${reserva.id}`, 503, {
      erro: { codigo: 'servico_indisponivel', mensagem: 'O serviço está indisponível agora. Tente de novo em instantes.' },
    });
    renderRoute('/agendamento/' + reserva.id);
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar o agendamento. Tente novamente.');
  });

  it('sem login leva para /entrar', async () => {
    const { router } = renderRoute('/agendamento/qualquer-id');
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
  });
});
