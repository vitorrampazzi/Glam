import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Avatar } from '../components/Avatar';
import { DemoNotice } from '../components/DemoNotice';
import { Icon } from '../components/Icon';
import { usePageTitle } from '../components/PageTitle';
import { useAuth } from '../context/AuthContext';
import { LOCATION_LABEL } from '../data/categories';
import { formatDateBR, formatDateLong, toISODate } from '../lib/format';
import { maskCellphone } from '../lib/masks';
import { cancelBooking, listBookings } from '../services/bookings';
import { getProfessional } from '../services/catalog';
import type { Booking } from '../types';
import './AccountPage.css';

/** Agendamento confirmado com data e horário ainda não passados. */
function isUpcoming(b: Booking, now: Date): boolean {
  if (b.status !== 'confirmado') return false;
  const hora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return `${b.data} ${b.horario}` >= `${toISODate(now)} ${hora}`;
}

interface AgendamentoCardProps {
  booking: Booking;
  nome: string;
  historico: boolean;
  confirmando: boolean;
  onPedirCancelamento: () => void;
  onConfirmar: () => void;
  onManter: () => void;
}

function AgendamentoCard({
  booking: b,
  nome,
  historico,
  confirmando,
  onPedirCancelamento,
  onConfirmar,
  onManter,
}: AgendamentoCardProps) {
  return (
    <article className="card card--dark account-booking">
      <div className="account-booking__head">
        <h3>
          <Link to={`/profissional/${b.professionalId}`}>{nome}</Link>
        </h3>
        {historico && (
          <span className="tag">{b.status === 'cancelado' ? 'Cancelado' : 'Concluído'}</span>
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

export default function AccountPage() {
  usePageTitle('Minha conta');
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [agora] = useState(() => new Date());
  const [bookings, setBookings] = useState<Booking[] | null>(null); // null = carregando
  const [names, setNames] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    listBookings(userId)
      .then(async (lista) => {
        const ids = [...new Set(lista.map((b) => b.professionalId))];
        const pares = await Promise.all(
          ids.map(async (id) => {
            const profissional = await getProfessional(id);
            return [id, profissional?.nome ?? 'Profissional indisponível'] as const;
          }),
        );
        if (cancelled) return;
        setNames(Object.fromEntries(pares));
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

  const proximos = bookings?.filter((b) => isUpcoming(b, agora)) ?? [];
  const historico = bookings?.filter((b) => !isUpcoming(b, agora)).reverse() ?? [];
  const carregando = bookings === null && !failed;

  // A ordem importa: navegar antes de sair evita o redirecionamento para /entrar.
  async function sair() {
    await navigate('/', { replace: true });
    signOut();
  }

  async function cancelar(id: string) {
    if (!userId) return;
    setCancelError(null);
    try {
      await cancelBooking(userId, id);
      setConfirmingId(null);
      setReload((n) => n + 1);
    } catch {
      setCancelError('Não foi possível cancelar. Tente novamente.');
    }
  }

  const nomeDe = (b: Booking): string => names[b.professionalId] ?? '...';

  return (
    <section className="container section account">
      <div className="account__head">
        <h1 className="section-title">Minha conta</h1>
        <button type="button" className="btn btn--outline" onClick={sair}>
          <Icon name="logout" size={18} />
          Sair
        </button>
      </div>

      <DemoNotice>Demonstração: seus dados e agendamentos ficam salvos só neste navegador.</DemoNotice>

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
          <dd>{formatDateBR(user.criadoEm.slice(0, 10))}</dd>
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
                    nome={nomeDe(b)}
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
                    nome={nomeDe(b)}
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
    </section>
  );
}
