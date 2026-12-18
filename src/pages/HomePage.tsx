import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CATEGORIES } from '../data/categories';
import { HERO_PHOTOS } from '../data/media';
import { listFeatured } from '../services/catalog';
import type { CategoryId, Professional } from '../types';
import { DemoNotice } from '../components/DemoNotice';
import { Icon } from '../components/Icon';
import type { IconName } from '../components/Icon';
import { ProfessionalCard } from '../components/ProfessionalCard';
import { usePageTitle } from '../components/PageTitle';
import './HomePage.css';

const VER_TODOS: Record<CategoryId, string> = {
  barbeiro: 'Ver todos os barbeiros',
  cabeleireiro: 'Ver todos os cabeleireiros',
  manicure: 'Ver todas as manicures',
  maquiador: 'Ver todos os maquiadores',
};

interface Passo {
  icone: IconName;
  texto: string;
  emBreve: boolean;
}

const PASSOS: Passo[] = [
  {
    icone: 'award',
    texto: 'Navegue pelas categorias de profissionais, e escolha o tipo de serviço o qual você deseja.',
    emBreve: false,
  },
  {
    icone: 'map',
    texto: 'Escolha onde quer ser atendido: na sua casa, com o profissional indo até você, ou no estabelecimento dele.',
    emBreve: false,
  },
  {
    icone: 'calendar',
    texto: 'Escolha a data e horário desejada. Rapidamente, e você garante seu atendimento.',
    emBreve: false,
  },
  {
    icone: 'wallet',
    texto: 'O pagamento pode ser feito diretamente à plataforma, garantindo segurança e praticidade.',
    emBreve: true,
  },
];

interface Vantagem {
  icone: IconName;
  titulo: string;
  texto: string;
  emBreve: boolean;
}

const VANTAGENS: Vantagem[] = [
  {
    icone: 'person',
    titulo: 'Atendimento personalizado',
    texto: 'O profissional vai até você, no dia e horário que preferir. Se quiser, também pode ir ao estabelecimento dele.',
    emBreve: false,
  },
  {
    icone: 'star',
    titulo: 'Profissionais qualificados',
    texto: 'Você poderá ver as avaliações e recomendações de todos os nossos profissionais.',
    emBreve: false,
  },
  {
    icone: 'boxes',
    titulo: 'Variedade de serviços',
    texto: 'Encontre desde cortes simples até maquiagens elaboradas e tratamentos avançados.',
    emBreve: false,
  },
  {
    icone: 'thumb',
    titulo: 'Interface intuitiva',
    texto: 'O site é bem simples e fácil de usar, desde a navegação até o agendamento e pagamento.',
    emBreve: false,
  },
  {
    icone: 'bag',
    titulo: 'Pacotes e promoções',
    texto: 'Pacotes especiais e promoções para quem deseja economizar ao agendar vários serviços.',
    emBreve: true,
  },
  {
    icone: 'bolt',
    titulo: 'Atendimento emergência',
    texto: 'Imprevistos acontecem, o site disponibiliza uma opção de agendamento de última hora.',
    emBreve: true,
  },
];

export default function HomePage() {
  usePageTitle('');

  const [featured, setFeatured] = useState<Professional[][] | null>(null); // null = carregando
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all(CATEGORIES.map((c) => listFeatured(c.id)))
      .then((listas) => { if (!cancelled) { setFeatured(listas); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  let destaques;
  if (failed) {
    destaques = (
      <p className="alert alert--error" role="alert">
        Não foi possível carregar os profissionais. Tente novamente mais tarde.
      </p>
    );
  } else if (featured === null) {
    destaques = <p role="status">Carregando profissionais...</p>;
  } else {
    destaques = CATEGORIES.map((c, indice) => {
      const itens = featured[indice] ?? [];
      return (
        <section key={c.id} aria-labelledby={`destaque-${c.id}`} className="home-featured">
          <div className="home-featured__head">
            <h3 id={`destaque-${c.id}`}>{c.plural}</h3>
            <Link to={`/profissionais/${c.id}`} className="btn btn--outline btn--sm" aria-label={VER_TODOS[c.id]}>
              Ver todos
            </Link>
          </div>
          {itens.length === 0 ? (
            <div className="empty">
              <p>Nenhum profissional nesta categoria por enquanto.</p>
            </div>
          ) : (
            <div className="grid grid--3">
              {itens.map((p) => (
                <ProfessionalCard key={p.id} professional={p} />
              ))}
            </div>
          )}
        </section>
      );
    });
  }

  return (
    <>
      <section className="container section home-hero">
        <div className="home-hero__text">
          <h1 className="home-hero__title">Reserve um horário e o profissional de beleza vai até você.</h1>
          <p>
            Transforme sua rotina de cuidados pessoais com o site que conecta você aos melhores
            profissionais de beleza da sua região. No Glam, você encontra cabeleireiros, barbeiros,
            manicures e maquiadores prontos para ir até a sua casa no horário que você reservar.
            Se preferir, alguns também atendem no próprio estabelecimento.
          </p>
          <p>
            Seja para um corte de cabelo, uma coloração, cuidados com as unhas ou uma maquiagem
            profissional, nossa plataforma oferece uma variedade de opções com profissionais
            altamente qualificados.
          </p>
          <div className="home-hero__actions">
            <Link to="/#profissionais" className="btn btn--primary">Encontrar um profissional</Link>
            <Link to="/#como-funciona" className="btn btn--outline">Como funciona</Link>
          </div>
          <p className="home-hero__note">Projeto de portfólio com profissionais e preços de demonstração.</p>
        </div>

        <div className="home-hero__photos" aria-hidden="true">
          {HERO_PHOTOS.map((src, indice) => (
            <img
              key={src}
              src={src}
              alt=""
              width={600}
              height={800}
              loading={indice < 4 ? 'eager' : 'lazy'}
              decoding="async"
              className={`home-hero__photo ${indice % 2 === 0 ? 'home-hero__photo--a' : 'home-hero__photo--b'}`}
            />
          ))}
        </div>
      </section>

      <section id="como-funciona" className="container section">
        <h2 className="section-title">Como funciona?</h2>
        <ol className="grid grid--4 home-steps">
          {PASSOS.map((passo) => (
            <li key={passo.icone} className="card card--dark home-step">
              <Icon name={passo.icone} size={40} />
              {passo.emBreve && <span className="tag tag--accent">Em breve</span>}
              <p>{passo.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="vantagens" className="container section">
        <h2 className="section-title">Vantagens</h2>
        <ul className="grid grid--3 home-benefits">
          {VANTAGENS.map((v) => (
            <li key={v.titulo} className="card card--dark home-benefit">
              <Icon name={v.icone} size={40} />
              {v.emBreve && <span className="tag tag--accent">Em breve</span>}
              <h3>{v.titulo}</h3>
              <p>{v.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="profissionais" className="container section">
        <h2 className="section-title">Profissionais em destaque</h2>
        <DemoNotice>Os profissionais, as avaliações e os preços deste site são fictícios, de demonstração.</DemoNotice>
        {destaques}
      </section>
    </>
  );
}
