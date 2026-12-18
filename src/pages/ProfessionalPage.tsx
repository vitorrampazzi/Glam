import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { DemoNotice } from '../components/DemoNotice';
import { Icon } from '../components/Icon';
import { usePageTitle } from '../components/PageTitle';
import { ProfilePhoto } from '../components/ProfilePhoto';
import { Rating } from '../components/Rating';
import { getCategory, LOCATION_LABEL } from '../data/categories';
import { formatCurrency } from '../lib/format';
import { getProfessional } from '../services/catalog';
import type { Professional } from '../types';
import NotFoundPage from './NotFoundPage';
import './ProfessionalPage.css';

export default function ProfessionalPage() {
  const { id } = useParams();
  const [professional, setProfessional] = useState<Professional | null | undefined>(undefined); // undefined = carregando, null = não existe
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

  usePageTitle(professional?.nome ?? '');

  if (failed) {
    return (
      <section className="container section">
        <p className="alert alert--error" role="alert">
          Não foi possível carregar este perfil. Tente novamente.
        </p>
      </section>
    );
  }
  if (professional === undefined) {
    return (
      <section className="container section">
        <p role="status">Carregando perfil...</p>
      </section>
    );
  }
  if (professional === null) return <NotFoundPage />;

  const category = getCategory(professional.categoria);
  const atendeNoEstabelecimento = professional.locais.includes('estabelecimento');

  let linhaEndereco: ReactNode;
  if (professional.endereco !== null) {
    linhaEndereco = (
      <p>
        <Icon name="pin" size={16} /> Endereço do estabelecimento: {professional.endereco}
      </p>
    );
  } else if (!atendeNoEstabelecimento) {
    linhaEndereco = <p>Atende só em domicílio</p>;
  } else {
    linhaEndereco = <p>Endereço não informado</p>;
  }

  return (
    <section className="container section pro-profile">
      <Link to={`/profissionais/${professional.categoria}`} className="btn btn--ghost btn--sm pro-profile__back">
        <Icon name="chevronLeft" size={16} />
        Voltar para {category?.plural}
      </Link>

      <div className="card pro-profile__summary">
        <ProfilePhoto src={professional.foto} name={professional.nome} size={128} eager />
        <h1 className="pro-profile__name">{professional.nome}</h1>
        <p>{category?.label}</p>
        <Rating value={professional.avaliacao} />
        <p className="pro-profile__price">Preço médio: {formatCurrency(professional.precoMedio)}</p>
        <Link to={`/reservar/${professional.id}`} className="btn btn--primary btn--block">
          Reservar
        </Link>
      </div>

      <div className="pro-profile__content">
        <DemoNotice>Perfil de demonstração: este profissional, a nota e o preço são fictícios.</DemoNotice>

        <h2>Onde atende</h2>
        <ul className="pro-profile__locais">
          {professional.locais.map((local) => (
            <li key={local} className="tag">
              <Icon name={local === 'domicilio' ? 'home' : 'store'} size={14} />
              {LOCATION_LABEL[local]}
            </li>
          ))}
        </ul>
        {linhaEndereco}

        <h2>Serviços</h2>
        <ul className="pro-profile__services">
          {professional.servicos.map((servico) => (
            <li key={servico}>{servico}</li>
          ))}
        </ul>

        <h2>Sobre</h2>
        <p>{professional.bio}</p>

        {professional.portfolio.length > 0 && (
          <>
            <h2>Portfólio</h2>
            <ul className="pro-profile__portfolio">
              {professional.portfolio.map((foto, indice) => (
                <li key={foto}>
                  <img
                    src={foto}
                    alt={`Trabalho ${indice + 1} de ${professional.nome}`}
                    width={400}
                    height={400}
                    loading="lazy"
                    decoding="async"
                    className="pro-profile__work"
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
