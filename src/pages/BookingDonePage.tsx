import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { DemoNotice } from '../components/DemoNotice';
import { usePageTitle } from '../components/PageTitle';
import { useAuth } from '../context/AuthContext';
import { LOCATION_LABEL } from '../data/categories';
import { formatDateLong } from '../lib/format';
import { maskCEP } from '../lib/masks';
import { getBooking } from '../services/bookings';
import { getProfessional } from '../services/catalog';
import type { Address, Booking, Professional } from '../types';
import NotFoundPage from './NotFoundPage';
import './BookingPage.css';

interface AgendamentoCarregado {
  booking: Booking;
  /** Só carregado no atendimento no estabelecimento, para mostrar o endereço dele. */
  professional: Professional | null;
}

function formatAddress(a: Address): string {
  const rua = [a.logradouro, a.numero].filter(Boolean).join(', ');
  const comp = a.complemento ? `, ${a.complemento}` : '';
  return `${rua}${comp}, ${a.bairro}, ${a.cidade}, ${a.uf}, CEP ${maskCEP(a.cep)}`;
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
    getBooking(bookingId ?? '')
      .then(async (booking) => {
        if (!booking) return null;
        const professional = booking.local === 'estabelecimento' ? await getProfessional(booking.professionalId) : null;
        return { booking, professional };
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
        Este agendamento está guardado no servidor da Glam. Como os profissionais são fictícios, o pedido não foi enviado a
        ninguém.
      </DemoNotice>

      <dl className="card card--dark booking-summary">
        <dt>Profissional</dt>
        <dd>
          <Link to={`/profissional/${booking.professionalId}`}>{booking.professionalNome}</Link>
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
