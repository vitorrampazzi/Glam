import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setApiTransport } from '../lib/api';
import { renderRoute } from '../test/renderRoute';
import { fakeApi } from '../test/fakeApi';
import * as bookings from '../services/bookings';
import { currentUser, signIn, signUp } from '../services/auth';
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

const reserva = (over: Partial<NewBookingInput> = {}): NewBookingInput => ({
  professionalId: 'barbeiro-renato-lima',
  servico: 'Corte masculino',
  data: '2026-12-18',
  horario: '10:00',
  local: 'estabelecimento',
  endereco: null,
  paraQuem: 'Ana Souza',
  ...over,
});

/** Cria um agendamento que já passou: marca com o relógio antes da data e volta para 17/12/2026 10:00. */
async function criarAgendamentoPassado(over: Partial<NewBookingInput>) {
  vi.setSystemTime(new Date(2026, 11, 9, 10, 0, 0));
  const criado = await bookings.createBooking(reserva(over));
  vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  return criado;
}

const botaoCancelar = () => screen.findByRole('button', { name: /Cancelar agendamento com Renato Lima/ });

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
    expect(await screen.findByText('Entre para continuar.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toContain('voltar=%2Fminha-conta');
    expect(screen.queryByText('Sua sessão expirou. Entre de novo para continuar.')).toBeNull();
  });

  it('mostra os dados da conta e o aviso de onde eles ficam', async () => {
    await criarContaLogada();
    renderRoute('/minha-conta');
    expect(await screen.findByRole('heading', { level: 1, name: 'Minha conta' })).toBeInTheDocument();
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument();
    expect(screen.getByText('(11) 91234-5678')).toBeInTheDocument();
    expect(screen.getByText('15/06/2000')).toBeInTheDocument();
    expect(screen.getByText('Não informado')).toBeInTheDocument();
    expect(screen.getByText('17/12/2026', { selector: 'dd' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Seus dados e agendamentos ficam guardados no servidor da Glam. Os profissionais são fictícios e não recebem pedidos.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/neste navegador/)).toBeNull();
  });

  it('"Conta criada em" mostra o dia de São Paulo, não o dia em UTC', async () => {
    vi.setSystemTime(new Date('2026-12-18T01:30:00.000Z')); // 17/12/2026 às 22:30 em São Paulo
    const usuario = await criarContaLogada();
    expect(usuario.criadoEm).toBe('2026-12-18T01:30:00.000Z');
    renderRoute('/minha-conta');

    await screen.findByRole('heading', { level: 1, name: 'Minha conta' });
    expect(screen.getByText('Conta criada em').nextElementSibling?.textContent).toBe('17/12/2026');
  });

  it('separa próximos agendamentos e histórico, sem buscar o perfil de cada profissional', async () => {
    await criarContaLogada();
    await criarAgendamentoPassado({ data: '2026-12-10', horario: '10:00' });
    await bookings.createBooking(reserva({ data: '2026-12-18', horario: '10:00' }));
    const cancelada = await bookings.createBooking(reserva({ data: '2026-12-19', horario: '10:00' }));
    await bookings.cancelBooking(cancelada.id);

    renderRoute('/minha-conta');
    await screen.findByRole('heading', { level: 2, name: 'Próximos agendamentos' });

    // A lista de cada seção é o irmão seguinte do título dela.
    const proximos = screen.getByRole('heading', { level: 2, name: 'Próximos agendamentos' });
    const listaProximos = within(proximos.nextElementSibling as HTMLElement).getAllByRole('article');
    expect(listaProximos).toHaveLength(1);
    expect(listaProximos[0]).toHaveTextContent('sexta-feira, 18 de dezembro de 2026 às 10:00');
    expect(listaProximos[0]).toHaveTextContent('Renato Lima');
    expect(listaProximos[0]).toHaveTextContent('No estabelecimento');
    expect(listaProximos[0]).toHaveTextContent('Para: Ana Souza');

    const historico = screen.getByRole('heading', { level: 2, name: 'Histórico' });
    const itensHistorico = within(historico.nextElementSibling as HTMLElement).getAllByRole('article');
    expect(itensHistorico).toHaveLength(2);
    expect(itensHistorico[0]).toHaveTextContent('Cancelado');
    expect(itensHistorico[1]).toHaveTextContent('Data passada');
    expect(itensHistorico[1]).toHaveTextContent('quinta-feira, 10 de dezembro de 2026 às 10:00');

    expect(fakeApi.calls.filter((c) => c.method === 'GET' && c.path.startsWith('/api/profissionais'))).toEqual([]);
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
    await criarContaLogada();
    const agendamento = await bookings.createBooking(reserva());
    renderRoute('/minha-conta');
    await user.click(
      await screen.findByRole('button', { name: /Cancelar agendamento com Renato Lima em 18\/12\/2026 às 10:00/ }),
    );
    expect(screen.getByText('Cancelar este agendamento?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Manter agendamento' }));
    expect(screen.queryByText('Cancelar este agendamento?')).not.toBeInTheDocument();
    expect(screen.getByText('Corte masculino')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cancelar agendamento com Renato Lima/ }));
    await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));

    expect(await screen.findByText('Você não tem agendamentos futuros.')).toBeInTheDocument();
    expect(screen.getByText('Cancelado')).toBeInTheDocument();
    expect(fakeApi.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/cancelamento'))).toEqual([
      { method: 'POST', path: `/api/agendamentos/${agendamento.id}/cancelamento`, body: undefined },
    ]);
    expect(await bookings.takenSlots('barbeiro-renato-lima', '2026-12-18')).toEqual([]);
  });

  it('erro ao cancelar mostra a mensagem do servidor e o agendamento continua na lista', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const agendamento = await bookings.createBooking(reserva());
    fakeApi.respondOnce('POST', `/api/agendamentos/${agendamento.id}/cancelamento`, 409, {
      erro: { codigo: 'agendamento_passado', mensagem: 'Não é possível cancelar um agendamento que já passou.' },
    });
    renderRoute('/minha-conta');

    await user.click(await botaoCancelar());
    await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não é possível cancelar um agendamento que já passou.');
    expect(screen.getByText('Corte masculino')).toBeInTheDocument();
  });

  it('sessão expirada: cancelar leva para /entrar com o aviso de sessão expirada', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    await bookings.createBooking(reserva());
    const { router } = renderRoute('/minha-conta');

    await user.click(await botaoCancelar());
    fakeApi.expireSession();
    await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));

    const aviso = await screen.findByText('Sua sessão expirou. Entre de novo para continuar.');
    expect(aviso).toHaveAttribute('role', 'status');
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toBe('?voltar=%2Fminha-conta');
    expect(screen.getByRole('heading', { level: 1, name: 'Faça seu login' })).toBeInTheDocument();
    expect(screen.queryByText('Entre para continuar.')).toBeNull();
    expect(screen.getByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Olá/ })).toBeNull();
  });

  it('sair chama DELETE /api/sessao, vai para a página inicial e desfaz a sessão', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/minha-conta');
    await screen.findByRole('heading', { level: 1, name: 'Minha conta' });

    await user.click(screen.getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    expect(fakeApi.calls.some((c) => c.method === 'DELETE' && c.path === '/api/sessao')).toBe(true);
    expect(await currentUser()).toBeNull();
  });

  it('sair sem conexão mostra o erro e continua logada', async () => {
    const user = userEvent.setup();
    await criarContaLogada();
    const { router } = renderRoute('/minha-conta');
    await screen.findByText('Você não tem agendamentos futuros.');

    fakeApi.setOffline(true);
    await user.click(screen.getByRole('button', { name: 'Sair' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar. Confira sua internet e tente de novo.',
    );
    expect(router.state.location.pathname).toBe('/minha-conta');
    expect(screen.getByRole('link', { name: 'Olá, Ana' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeEnabled();
  });

  it('mostra alerta quando os agendamentos não carregam', async () => {
    await criarContaLogada();
    fakeApi.respondOnce('GET', '/api/agendamentos', 503, {
      erro: { codigo: 'servico_indisponivel', mensagem: 'O serviço está indisponível agora. Tente de novo em instantes.' },
    });
    renderRoute('/minha-conta');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar seus agendamentos. Tente novamente.',
    );
  });

  describe('excluir conta', () => {
    it('mostra a seção com o texto, o campo de senha e o botão', async () => {
      await criarContaLogada();
      renderRoute('/minha-conta');

      expect(await screen.findByRole('heading', { level: 2, name: 'Excluir conta' })).toBeInTheDocument();
      expect(
        screen.getByText(
          'Ao excluir, sua conta e todos os seus agendamentos são apagados do servidor da Glam. Não dá para desfazer.',
        ),
      ).toBeInTheDocument();
      const campo = screen.getByLabelText('Confirme com sua senha');
      expect(campo).toHaveAttribute('id', 'excluir-senha');
      expect(campo).toHaveAttribute('type', 'password');
      expect(campo).toHaveAttribute('autoComplete', 'current-password');
      expect(campo).toHaveAttribute('maxLength', '64');
      expect(screen.getByRole('button', { name: 'Excluir minha conta' })).toHaveClass('btn', 'btn--danger');
    });

    it('senha vazia mostra "Informe a senha." e não chama a API', async () => {
      const user = userEvent.setup();
      await criarContaLogada();
      renderRoute('/minha-conta');

      await user.click(await screen.findByRole('button', { name: 'Excluir minha conta' }));

      expect(screen.getByText('Informe a senha.')).toHaveAttribute('id', 'excluir-senha-erro');
      expect(screen.getByLabelText('Confirme com sua senha')).toHaveFocus();
      expect(fakeApi.calls.filter((c) => c.path === '/api/contas/eu')).toHaveLength(0);
    });

    it('senha errada mostra "Senha incorreta." no campo, limpa a senha e a conta continua', async () => {
      const user = userEvent.setup();
      await criarContaLogada();
      const { router } = renderRoute('/minha-conta');

      await user.type(await screen.findByLabelText('Confirme com sua senha'), 'Errada1234');
      await user.click(screen.getByRole('button', { name: 'Excluir minha conta' }));

      expect(await screen.findByText('Senha incorreta.')).toHaveAttribute('id', 'excluir-senha-erro');
      expect(screen.getByLabelText('Confirme com sua senha')).toHaveValue('');
      expect(screen.getByLabelText('Confirme com sua senha')).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Excluir minha conta' })).toBeEnabled();
      expect(router.state.location.pathname).toBe('/minha-conta');
      expect((await currentUser())?.email).toBe('ana@exemplo.com');
    });

    it('senha certa apaga a conta e os agendamentos e leva à home com "Sua conta foi excluída."', async () => {
      const user = userEvent.setup();
      await criarContaLogada();
      await bookings.createBooking(reserva());
      let liberar = () => {};
      const respostaPendente = new Promise<void>((resolve) => {
        liberar = resolve;
      });
      setApiTransport(async (url, init) => {
        if (url === '/api/contas/eu') await respostaPendente;
        return fakeApi.transport(url, init);
      });
      const { router } = renderRoute('/minha-conta');

      await user.type(await screen.findByLabelText('Confirme com sua senha'), SENHA);
      await user.click(screen.getByRole('button', { name: 'Excluir minha conta' }));
      expect(screen.getByRole('button', { name: 'Excluindo...' })).toBeDisabled();
      liberar();

      const aviso = await screen.findByText('Sua conta foi excluída.');
      expect(aviso).toHaveAttribute('role', 'status');
      expect(aviso).toHaveClass('alert', 'alert--info');
      expect(router.state.location.pathname).toBe('/');
      expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument();
      expect(fakeApi.calls.filter((c) => c.path === '/api/contas/eu')).toEqual([
        { method: 'DELETE', path: '/api/contas/eu', body: { senha: SENHA } },
      ]);
      expect(await currentUser()).toBeNull();
      await expect(signIn('ana@exemplo.com', SENHA)).rejects.toMatchObject({ codigo: 'credenciais_invalidas' });

      // O horário ficou livre: outra conta reserva o mesmo horário pelo caminho normal.
      await signUp({ ...CONTA, nome: 'Bia', email: 'bia@exemplo.com' });
      await expect(bookings.createBooking(reserva())).resolves.toMatchObject({ status: 'confirmado' });
      // Controle: com o horário ocupado, a API falsa recusa o mesmo pedido.
      await expect(bookings.createBooking(reserva())).rejects.toMatchObject({ status: 409, codigo: 'horario_ocupado' });
    });

    it('erro que não é da senha aparece no alerta da seção', async () => {
      const user = userEvent.setup();
      await criarContaLogada();
      renderRoute('/minha-conta');

      await user.type(await screen.findByLabelText('Confirme com sua senha'), SENHA);
      fakeApi.setOffline(true);
      await user.click(screen.getByRole('button', { name: 'Excluir minha conta' }));

      const secao = screen.getByRole('region', { name: 'Excluir conta' });
      expect(await within(secao).findByRole('alert')).toHaveTextContent(
        'Não foi possível conectar. Confira sua internet e tente de novo.',
      );
      expect(screen.queryByText('Senha incorreta.')).toBeNull();
    });
  });
});
