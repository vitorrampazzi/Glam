import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { DemoNotice } from '../components/DemoNotice';
import { usePageTitle } from '../components/PageTitle';
import { useAuth } from '../context/AuthContext';
import { LOCATION_LABEL } from '../data/categories';
import { formatDateLong } from '../lib/format';
import { getBooking } from '../services/bookings';
import { getProfessional } from '../services/catalog';
import type { Address, Booking, Professional } from '../types';
import NotFoundPage from './NotFoundPage';
import './BookingPage.css';

interface AgendamentoCarregado {
  booking: Booking;
  professional: Professional | null;
}

function formatAddress(a: Address): string {
  const rua = [a.logradouro, a.numero].filter(Boolean).join(', ');
  const comp = a.complemento ? `, ${a.complemento}` : '';
  return `${rua}${comp}, ${a.bairro}, ${a.cidade}, ${a.uf}, CEP ${a.cep}`;
}

export default function BookingDonePage() {
  const { bookingId } = useParams();
  const { user } = useAuth();
  const userId = user?.id;
  const [result, setResult] = useState<AgendamentoCarregado | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getBooking(userId, bookingId ?? '')
      .then((booking) => {
        if (!booking) return null;
        return getProfessional(booking.professionalId).then((professional) => ({ booking, professional }));
      })
      .then((loaded) => {
        if (!cancelled) {
          setResult(loaded);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, bookingId]);

  const cancelado = result?.booking.status === 'cancelado';
  usePageTitle(result ? (cancelado ? 'Agendamento cancelado' : 'Agendamento confirmado') : '');

  if (!user) return null;
  if (failed) {
    return (
      <section className="container section">
        <p className="alert alert--error" role="alert">
          Não foi possível carregar o agendamento. Tente novamente.
        </p>
      </section>
    );
  }
  if (result === undefined) {
    return (
      <section className="container section">
        <p role="status">Carregando agendamento...</p>
      </section>
    );
  }
  if (result === null) return <NotFoundPage />;

  const { booking, professional } = result;

  return (
    <section className="container section booking-done">
      <h1 className="section-title">{cancelado ? 'Agendamento cancelado' : 'Agendamento confirmado'}</h1>
      <DemoNotice>
        Demonstração: este agendamento fica salvo só neste navegador e não foi enviado a nenhum profissional.
      </DemoNotice>

      <dl className="card card--dark booking-summary">
        <dt>Profissional</dt>
        <dd>
          {professional ? (
            <Link to={`/profissional/${booking.professionalId}`}>{professional.nome}</Link>
          ) : (
            'Profissional indisponível'
          )}
        </dd>

        <dt>Serviço</dt>
        <dd>{booking.servico}</dd>

        <dt>Data</dt>
        <dd>{`${formatDateLong(booking.data)} de ${booking.data.slice(0, 4)}`}</dd>

        <dt>Horário</dt>
        <dd>{booking.horario}</dd>

        <dt>Atendimento</dt>
        <dd>{LOCATION_LABEL[booking.local]}</dd>

        <dt>Endereço</dt>
        <dd>
          {booking.endereco
            ? formatAddress(booking.endereco)
            : (professional?.endereco ?? 'Endereço não informado')}
        </dd>

        <dt>Quem recebe</dt>
        <dd>{booking.paraQuem}</dd>
      </dl>

      <div className="booking-done__actions">
        <Link to="/minha-conta" className="btn btn--primary">
          Ver meus agendamentos
        </Link>
        <Link to="/" className="btn btn--outline">
          Voltar para a página inicial
        </Link>
      </div>
    </section>
  );
}
