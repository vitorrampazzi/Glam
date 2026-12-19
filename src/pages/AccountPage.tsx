import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Avatar } from '../components/Avatar';
import { DemoNotice } from '../components/DemoNotice';
import { Icon } from '../components/Icon';
import { usePageTitle } from '../components/PageTitle';
import { useAuth } from '../context/AuthContext';
import { LOCATION_LABEL } from '../data/categories';
import { ApiError } from '../lib/api';
import { businessNow, isUpcoming } from '../lib/calendar';
import { formatDateBR, formatDateLong } from '../lib/format';
import { maskCellphone } from '../lib/masks';
import { cancelBooking, listBookings } from '../services/bookings';
import type { Booking } from '../types';
import './AccountPage.css';

const ERRO_GENERICO = 'Algo deu errado. Tente de novo em instantes.';

/** Dia (DD/MM/AAAA) em São Paulo de um instante ISO; vazio se o texto não for uma data. */
function diaEmSaoPaulo(iso: string): string {
  const instante = new Date(iso);
  return Number.isNaN(instante.getTime()) ? '' : formatDateBR(businessNow(instante).date);
}

interface AgendamentoCardProps {
  booking: Booking;
  historico: boolean;
  confirmando: boolean;
  onPedirCancelamento: () => void;
  onConfirmar: () => void;
  onManter: () => void;
}

function AgendamentoCard({
  booking: b,
  historico,
  confirmando,
  onPedirCancelamento,
  onConfirmar,
  onManter,
}: AgendamentoCardProps) {
  const nome = b.professionalNome;
  return (
    <article className="card card--dark account-booking">
      <div className="account-booking__head">
        <h3>
          <Link to={`/profissional/${b.professionalId}`}>{nome}</Link>
        </h3>
        {historico && (
          <span className="tag">{b.status === 'cancelado' ? 'Cancelado' : 'Data passada'}</span>
        )}
      </div>
      <p>{b.servico}</p>
      <p>
        <Icon name="calendar" size={16} /> {`${formatDateLong(b.data)} de ${b.data.slice(0, 4)} às ${b.horario}`}
      </p>
      <p>
        <Icon name={b.local === 'domicilio' ? 'home' : 'store'} size={16} /> {LOCATION_LABEL[b.local]}
      </p>
      <p>Para: {b.paraQuem}</p>

      {!historico && !confirmando && (
        <button
          type="button"
          className="btn btn--danger btn--sm"
          aria-label={`Cancelar agendamento com ${nome} em ${formatDateBR(b.data)} às ${b.horario}`}
          onClick={onPedirCancelamento}
        >
          Cancelar agendamento
        </button>
      )}

      {!historico && confirmando && (
        <div className="account-booking__actions">
          <p>Cancelar este agendamento?</p>
          <button type="button" className="btn btn--danger btn--sm" onClick={onConfirmar}>
            Sim, cancelar
          </button>
          <button type="button" className="btn btn--outline btn--sm" onClick={onManter}>
            Manter agendamento
          </button>
        </div>
      )}
    </article>
  );
}

/** Seção "Excluir conta": pede a senha e, se der certo, volta para a home com o aviso. */
function ExcluirConta() {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [senha, setSenha] = useState('');
  const [erroSenha, setErroSenha] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  async function excluir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (senha === '') {
      setErroSenha('Informe a senha.');
      document.getElementById('excluir-senha')?.focus();
      return;
    }
    setExcluindo(true);
    setErro(null);
    setErroSenha(null);
    try {
      await deleteAccount(senha, () => navigate('/', { replace: true, state: { aviso: 'Sua conta foi excluída.' } }));
    } catch (err) {
      const erroDoCampo =
        err instanceof ApiError ? (err.campos.senha ?? (err.codigo === 'senha_incorreta' ? err.mensagem : null)) : null;
      if (erroDoCampo) {
        setErroSenha(erroDoCampo);
        document.getElementById('excluir-senha')?.focus();
      } else {
        setErro(err instanceof ApiError ? err.mensagem : ERRO_GENERICO);
      }
      setSenha('');
      setExcluindo(false);
    }
  }

  return (
    <section aria-labelledby="conta-excluir">
      <h2 id="conta-excluir" className="account__subtitle">
        Excluir conta
      </h2>
      <div className="card">
        <p>
          Ao excluir, sua conta e todos os seus agendamentos são apagados do servidor da Glam. Não dá para desfazer.
        </p>
        {erro && (
          <p className="alert alert--error" role="alert">
            {erro}
          </p>
        )}
        <form noValidate onSubmit={excluir}>
          <div className="field">
            <label className="field__label" htmlFor="excluir-senha">
              Confirme com sua senha
            </label>
            <input
              className="input"
              id="excluir-senha"
              type="password"
              autoComplete="current-password"
              maxLength={64}
              value={senha}
              onChange={(e) => {
                setSenha(e.target.value);
                setErroSenha(null);
              }}
              aria-invalid={erroSenha ? true : undefined}
              aria-describedby={erroSenha ? 'excluir-senha-erro' : undefined}
            />
            {erroSenha && (
              <p className="field__error" id="excluir-senha-erro" role="alert">
                {erroSenha}
              </p>
            )}
          </div>
          <button type="submit" className="btn btn--danger" disabled={excluindo}>
            {excluindo ? 'Excluindo...' : 'Excluir minha conta'}
          </button>
        </form>
      </div>
    </section>
  );
}

export default function AccountPage() {
  usePageTitle('Minha conta');
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [agora] = useState(() => new Date());
  const [bookings, setBookings] = useState<Booking[] | null>(null); // null = carregando
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [saindo, setSaindo] = useState(false);
  const [erroSair, setErroSair] = useState<string | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    listBookings()
      .then((lista) => {
        if (cancelled) return;
        setBookings(lista);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, reload]);

  if (!user) return null;

  const ehProximo = (b: Booking): boolean => b.status === 'confirmado' && isUpcoming(b.data, b.horario, agora);
  const proximos = bookings?.filter(ehProximo) ?? [];
  const historico = bookings?.filter((b) => !ehProximo(b)).reverse() ?? [];
  const carregando = bookings === null && !failed;

  // A API confirma a saída; depois a rota "/" e o usuário nulo entram juntos, sem passar pelo RequireAuth.
  async function sair() {
    setErroSair(null);
    setSaindo(true);
    try {
      await signOut(() => navigate('/', { replace: true }));
    } catch (err) {
      setErroSair(err instanceof ApiError ? err.mensagem : ERRO_GENERICO);
      setSaindo(false);
    }
  }

  async function cancelar(id: string) {
    setCancelError(null);
    try {
      await cancelBooking(id);
      setConfirmingId(null);
      setReload((n) => n + 1);
    } catch (err) {
      setCancelError(err instanceof ApiError ? err.mensagem : 'Não foi possível cancelar. Tente novamente.');
    }
  }

  return (
    <section className="container section account">
      <div className="account__head">
        <h1 className="section-title">Minha conta</h1>
        <button type="button" className="btn btn--outline" onClick={sair} disabled={saindo}>
          <Icon name="logout" size={18} />
          Sair
        </button>
      </div>

      {erroSair && (
        <p className="alert alert--error" role="alert">
          {erroSair}
        </p>
      )}

      <DemoNotice>
        Seus dados e agendamentos ficam guardados no servidor da Glam. Os profissionais são fictícios e não recebem
        pedidos.
      </DemoNotice>

      <section className="card account__data" aria-labelledby="conta-dados">
        <h2 id="conta-dados" className="account__subtitle">
          Seus dados
        </h2>
        <Avatar name={`${user.nome} ${user.sobrenome}`} size={72} />
        <dl className="account-data">
          <dt>Nome</dt>
          <dd>{`${user.nome} ${user.sobrenome}`}</dd>
          <dt>E-mail</dt>
          <dd>{user.email}</dd>
          <dt>Celular</dt>
          <dd>{maskCellphone(user.celular)}</dd>
          <dt>Data de nascimento</dt>
          <dd>{formatDateBR(user.nascimento)}</dd>
          <dt>Endereço</dt>
          <dd>
            {user.endereco === null
              ? 'Não informado'
              : `${user.endereco.logradouro}, ${user.endereco.numero}, ${user.endereco.bairro}, ${user.endereco.cidade}, ${user.endereco.uf}`}
          </dd>
          <dt>Conta criada em</dt>
          <dd>{diaEmSaoPaulo(user.criadoEm)}</dd>
        </dl>
      </section>

      {carregando && <p role="status">Carregando seus agendamentos...</p>}

      {failed && (
        <p className="alert alert--error" role="alert">
          Não foi possível carregar seus agendamentos. Tente novamente.
        </p>
      )}

      {!carregando && !failed && (
        <>
          <h2 className="account__subtitle">Próximos agendamentos</h2>
          {cancelError && (
            <p className="alert alert--error" role="alert">
              {cancelError}
            </p>
          )}
          {proximos.length === 0 ? (
            <div className="empty">
              <p>Você não tem agendamentos futuros.</p>
              <Link to="/#profissionais" className="btn btn--primary">
                Encontrar um profissional
              </Link>
            </div>
          ) : (
            <ul className="account-list">
              {proximos.map((b) => (
                <li key={b.id}>
                  <AgendamentoCard
                    booking={b}
                    historico={false}
                    confirmando={confirmingId === b.id}
                    onPedirCancelamento={() => setConfirmingId(b.id)}
                    onConfirmar={() => cancelar(b.id)}
                    onManter={() => setConfirmingId(null)}
                  />
                </li>
              ))}
            </ul>
          )}

          <h2 className="account__subtitle">Histórico</h2>
          {historico.length === 0 ? (
            <div className="empty">
              <p>Seu histórico aparece aqui.</p>
            </div>
          ) : (
            <ul className="account-list">
              {historico.map((b) => (
                <li key={b.id}>
                  <AgendamentoCard
                    booking={b}
                    historico
                    confirmando={false}
                    onPedirCancelamento={() => undefined}
                    onConfirmar={() => undefined}
                    onManter={() => undefined}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <ExcluirConta />
    </section>
  );
}
