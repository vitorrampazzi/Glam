import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AddressFields, EMPTY_ADDRESS } from '../components/AddressFields';
import { Calendar } from '../components/Calendar';
import { DemoNotice } from '../components/DemoNotice';
import { Icon } from '../components/Icon';
import { usePageTitle } from '../components/PageTitle';
import { ProfilePhoto } from '../components/ProfilePhoto';
import { Rating } from '../components/Rating';
import { useAuth } from '../context/AuthContext';
import { getCategory, LOCATION_LABEL } from '../data/categories';
import { availableSlots, isPastDate, TIME_SLOTS } from '../lib/calendar';
import { formatCurrency, formatDateLong } from '../lib/format';
import { isValidCEP } from '../lib/validation';
import { BookingError, createBooking, takenSlots } from '../services/bookings';
import { getProfessional } from '../services/catalog';
import type { Address, Professional, ServiceLocation, User } from '../types';
import NotFoundPage from './NotFoundPage';
import './BookingPage.css';

type ErrorKey = 'servico' | 'data' | 'horario' | 'local' | 'nomeOutra' | keyof Address;
type ErrorMap = Partial<Record<ErrorKey, string>>;

export default function BookingPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [professional, setProfessional] = useState<Professional | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getProfessional(id ?? '')
      .then((p) => {
        if (!cancelled) {
          setProfessional(p);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!user) return null;
  if (failed) {
    return (
      <section className="container section">
        <p className="alert alert--error" role="alert">
          Não foi possível carregar a reserva. Tente novamente.
        </p>
      </section>
    );
  }
  if (professional === undefined) {
    return (
      <section className="container section">
        <p role="status">Carregando...</p>
      </section>
    );
  }
  if (professional === null) return <NotFoundPage />;
  return <BookingForm key={professional.id} professional={professional} user={user} />;
}

function BookingForm({ professional, user }: { professional: Professional; user: User }) {
  usePageTitle('Reservar com ' + professional.nome);
  const navigate = useNavigate();
  const resumoRef = useRef<HTMLParagraphElement>(null);

  const [servico, setServico] = useState<string>(() =>
    professional.servicos.length === 1 ? (professional.servicos[0] ?? '') : '',
  );
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [local, setLocal] = useState<'' | ServiceLocation>(() =>
    professional.locais.includes('domicilio') ? 'domicilio' : (professional.locais[0] ?? ''),
  );
  const [paraQuem, setParaQuem] = useState<'eu' | 'outra'>('eu');
  const [nomeOutra, setNomeOutra] = useState('');
  const [endereco, setEndereco] = useState<Address>(EMPTY_ADDRESS);
  const [taken, setTaken] = useState<string[]>([]);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (formError) resumoRef.current?.focus();
  }, [formError]);

  useEffect(() => {
    if (data === '') return;
    let cancelled = false;
    takenSlots(professional.id, data)
      .then((list) => {
        if (!cancelled) setTaken(list);
      })
      .catch(() => {
        if (!cancelled) setFormError('Não foi possível carregar os horários. Tente novamente.');
      });
    return () => {
      cancelled = true;
    };
  }, [professional.id, data]);

  function escolherDia(iso: string) {
    setData(iso);
    setHorario('');
    setTaken([]);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.data;
      delete next.horario;
      return next;
    });
  }

  const slotsDoDia = data === '' ? [] : availableSlots(data);
  const horariosSemVaga = data !== '' && TIME_SLOTS.every((t) => !slotsDoDia.includes(t) || taken.includes(t));

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const novos: ErrorMap = {};
    if (!servico) novos.servico = 'Escolha o serviço.';
    if (!data) novos.data = 'Escolha o dia.';
    else if (isPastDate(data)) novos.data = 'Escolha um dia que ainda não passou.';
    if (!horario) novos.horario = 'Escolha o horário.';
    else if (!availableSlots(data).includes(horario)) novos.horario = 'Esse horário já passou. Escolha outro.';
    if (!local) novos.local = 'Escolha onde quer ser atendido.';
    if (local === 'domicilio') {
      if (!isValidCEP(endereco.cep)) novos.cep = 'Informe um CEP válido.';
      if (!endereco.logradouro.trim()) novos.logradouro = 'Informe a rua ou avenida.';
      if (!endereco.numero.trim()) novos.numero = 'Informe o número.';
      if (!endereco.bairro.trim()) novos.bairro = 'Informe o bairro.';
      if (!endereco.cidade.trim()) novos.cidade = 'Informe a cidade.';
      if (endereco.uf.trim().length < 2) novos.uf = 'Informe a UF.';
    }
    if (paraQuem === 'outra' && !nomeOutra.trim()) {
      novos.nomeOutra = 'Informe o nome de quem vai receber o atendimento.';
    }
    if (Object.keys(novos).length > 0 || local === '') {
      setErrors(novos);
      setFormError('Confira os campos destacados abaixo.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setErrors({});
    try {
      const booking = await createBooking(user.id, {
        professionalId: professional.id,
        servico,
        data,
        horario,
        local,
        endereco:
          local === 'domicilio'
            ? {
                ...endereco,
                cep: endereco.cep.trim(),
                logradouro: endereco.logradouro.trim(),
                numero: endereco.numero.trim(),
                complemento: endereco.complemento.trim(),
                bairro: endereco.bairro.trim(),
                cidade: endereco.cidade.trim(),
                uf: endereco.uf.trim(),
              }
            : null,
        paraQuem: paraQuem === 'eu' ? `${user.nome} ${user.sobrenome}` : nomeOutra.trim(),
      });
      navigate(`/agendamento/${booking.id}`);
    } catch (err) {
      if (err instanceof BookingError) {
        setFormError(err.message);
        setHorario('');
        takenSlots(professional.id, data)
          .then(setTaken)
          .catch(() => setTaken([]));
      } else {
        setFormError('Não foi possível agendar agora. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const erroData = errors.data;
  const erroHorario = errors.horario;

  // "Na sua casa" sempre aparece primeiro, mesmo que os dados venham em outra ordem.
  const locaisOrdenados = [...professional.locais].sort((a, b) =>
    a === b ? 0 : a === 'domicilio' ? -1 : 1,
  );

  return (
    <section className="container section booking">
      <Link to={`/profissional/${professional.id}`} className="btn btn--ghost btn--sm">
        <Icon name="chevronLeft" size={16} />
        Voltar para o perfil
      </Link>
      <h1 className="section-title">Reservar com {professional.nome}</h1>
      <DemoNotice>
        Demonstração: este agendamento fica salvo só neste navegador e não é enviado a nenhum profissional.
      </DemoNotice>

      <div className="booking__layout">
        <form className="booking__form" noValidate onSubmit={enviar}>
          {formError && (
            <p className="alert alert--error" role="alert" tabIndex={-1} ref={resumoRef}>
              {formError}
            </p>
          )}

          <fieldset className="fieldset">
            <legend>Qual serviço você quer?</legend>
            <div className="choice-group">
              {professional.servicos.map((s) => (
                <label key={s} className="choice">
                  <input
                    type="radio"
                    name="reserva-servico"
                    value={s}
                    checked={servico === s}
                    onChange={() => setServico(s)}
                    aria-invalid={errors.servico ? true : undefined}
                    aria-describedby={errors.servico ? 'reserva-servico-erro' : undefined}
                  />
                  {s}
                </label>
              ))}
            </div>
            {errors.servico && (
              <p className="field__error" id="reserva-servico-erro" role="alert">
                {errors.servico}
              </p>
            )}
          </fieldset>

          <div className="booking__when">
            <fieldset
              className="fieldset"
              aria-describedby={erroData ? 'reserva-data-erro' : undefined}
            >
              <legend>Selecione o dia que você quiser!</legend>
              <Calendar value={data} onChange={escolherDia} />
              {data !== '' && <p className="field__hint">Dia escolhido: {formatDateLong(data)}.</p>}
              {erroData && (
                <p className="field__error" id="reserva-data-erro" role="alert">
                  {erroData}
                </p>
              )}
            </fieldset>

            <fieldset className="fieldset">
              <legend>Horário de atendimento</legend>
              {data === '' ? (
                <p className="field__hint">Escolha um dia para ver os horários.</p>
              ) : (
                <>
                  <div className="choice-group">
                    {TIME_SLOTS.map((t) => (
                      <label key={t} className="choice">
                        <input
                          type="radio"
                          name="reserva-horario"
                          value={t}
                          checked={horario === t}
                          disabled={!slotsDoDia.includes(t) || taken.includes(t)}
                          onChange={() => setHorario(t)}
                          aria-invalid={erroHorario ? true : undefined}
                          aria-describedby={erroHorario ? 'reserva-horario-erro' : undefined}
                        />
                        {t}
                      </label>
                    ))}
                  </div>
                  {horariosSemVaga && (
                    <p className="field__hint">Não há horários livres neste dia. Escolha outro dia.</p>
                  )}
                </>
              )}
              {erroHorario && (
                <p className="field__error" id="reserva-horario-erro" role="alert">
                  {erroHorario}
                </p>
              )}
            </fieldset>
          </div>

          <fieldset className="fieldset">
            <legend>Onde deseja receber atendimento?</legend>
            <div className="choice-group">
              {locaisOrdenados.map((l) => (
                <label key={l} className="choice">
                  <input
                    type="radio"
                    name="reserva-local"
                    value={l}
                    checked={local === l}
                    onChange={() => setLocal(l)}
                    aria-invalid={errors.local ? true : undefined}
                    aria-describedby={errors.local ? 'reserva-local-erro' : undefined}
                  />
                  {LOCATION_LABEL[l]}
                </label>
              ))}
            </div>
            {errors.local && (
              <p className="field__error" id="reserva-local-erro" role="alert">
                {errors.local}
              </p>
            )}
            {local === 'estabelecimento' && (
              <p className="field__hint">Endereço do estabelecimento: {professional.endereco ?? 'não informado'}</p>
            )}
          </fieldset>

          {local === 'domicilio' && (
            <fieldset className="fieldset">
              <legend>Endereço do atendimento</legend>
              <AddressFields value={endereco} onChange={setEndereco} errors={errors} idPrefix="reserva" />
            </fieldset>
          )}

          <fieldset className="fieldset">
            <legend>Quem irá receber o atendimento?</legend>
            <div className="choice-group">
              <label className="choice">
                <input
                  type="radio"
                  name="reserva-para-quem"
                  value="eu"
                  checked={paraQuem === 'eu'}
                  onChange={() => setParaQuem('eu')}
                />
                Eu
              </label>
              <label className="choice">
                <input
                  type="radio"
                  name="reserva-para-quem"
                  value="outra"
                  checked={paraQuem === 'outra'}
                  onChange={() => setParaQuem('outra')}
                />
                Outra pessoa
              </label>
            </div>
            {paraQuem === 'outra' && (
              <div className="field">
                <label className="field__label" htmlFor="reserva-nome-outra">
                  Nome da pessoa
                </label>
                <input
                  id="reserva-nome-outra"
                  className="input"
                  autoComplete="off"
                  maxLength={80}
                  value={nomeOutra}
                  onChange={(e) => setNomeOutra(e.target.value)}
                  aria-invalid={errors.nomeOutra ? true : undefined}
                  aria-describedby={errors.nomeOutra ? 'reserva-nome-outra-erro' : undefined}
                />
                {errors.nomeOutra && (
                  <p className="field__error" id="reserva-nome-outra-erro" role="alert">
                    {errors.nomeOutra}
                  </p>
                )}
              </div>
            )}
          </fieldset>

          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? 'Agendando...' : 'Confirmar agendamento'}
          </button>
        </form>

        <section className="card booking__aside" aria-label="Resumo do profissional">
          <ProfilePhoto src={professional.foto} name={professional.nome} size={88} eager />
          <h2 className="booking__aside-name">{professional.nome}</h2>
          <p className="booking__aside-category">{getCategory(professional.categoria)?.label ?? ''}</p>
          <Rating value={professional.avaliacao} />
          <p>Preço médio: {formatCurrency(professional.precoMedio)}</p>
        </section>
      </div>
    </section>
  );
}
