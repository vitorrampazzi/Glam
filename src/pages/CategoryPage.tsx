import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { DemoNotice } from '../components/DemoNotice';
import { usePageTitle } from '../components/PageTitle';
import { ProfessionalCard } from '../components/ProfessionalCard';
import { getCategory, LOCATION_LABEL } from '../data/categories';
import { MAX_LENGTH } from '../lib/validation';
import { listProfessionals } from '../services/catalog';
import type { Category, Professional, ServiceLocation, SortOption } from '../types';
import NotFoundPage from './NotFoundPage';
import './CategoryPage.css';

const SORT_OPTIONS: readonly SortOption[] = ['relevancia', 'avaliacao', 'menor-preco', 'maior-preco'];

function isSortOption(value: string): value is SortOption {
  return SORT_OPTIONS.some((option) => option === value);
}

export default function CategoryPage() {
  const { categoria } = useParams();
  const category = getCategory(categoria);
  if (!category) return <NotFoundPage />;
  return <CategoryList key={category.id} category={category} />;
}

function CategoryList({ category }: { category: Category }) {
  usePageTitle(category.plural);

  const [busca, setBusca] = useState('');
  const [local, setLocal] = useState<'' | ServiceLocation>('');
  const [ordenar, setOrdenar] = useState<SortOption>('relevancia');
  const [items, setItems] = useState<Professional[] | null>(null); // null = carregando
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listProfessionals({ categoria: category.id, local: local || undefined, busca, ordenar })
      .then((list) => {
        if (!cancelled) {
          setItems(list);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [category.id, local, busca, ordenar]);

  const limpar = () => {
    setBusca('');
    setLocal('');
    setOrdenar('relevancia');
  };

  let resultado: ReactNode;
  if (failed) {
    resultado = (
      <p className="alert alert--error" role="alert">
        Não foi possível carregar os profissionais. Tente novamente.
      </p>
    );
  } else if (items === null) {
    resultado = <p role="status">Carregando profissionais...</p>;
  } else if (items.length === 0) {
    resultado = (
      <div className="empty">
        <p>Nenhum profissional encontrado com esses filtros.</p>
        <button type="button" className="btn btn--outline" onClick={limpar}>
          Limpar filtros
        </button>
      </div>
    );
  } else {
    resultado = (
      <>
        <p role="status" aria-live="polite">
          {items.length === 1 ? '1 profissional encontrado' : `${items.length} profissionais encontrados`}
        </p>
        <div className="grid grid--3">
          {items.map((p) => (
            <ProfessionalCard key={p.id} professional={p} />
          ))}
        </div>
      </>
    );
  }

  return (
    <section className="container section category">
      <div className="category__header">
        <p className="eyebrow">Profissionais</p>
        <h1 className="section-title">{category.plural}</h1>
        <p>{category.description}</p>
      </div>

      <DemoNotice>Profissionais, avaliações e preços de demonstração. Nenhum deles é uma pessoa real.</DemoNotice>

      <form
        className="card card--dark category-filters"
        role="search"
        aria-label="Filtrar profissionais"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="field category-filters__busca">
          <label className="field__label" htmlFor="categoria-busca">
            Buscar por nome ou serviço
          </label>
          <input
            id="categoria-busca"
            type="search"
            className="input"
            maxLength={MAX_LENGTH.busca}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Digite um nome ou serviço"
            autoComplete="off"
          />
        </div>

        <fieldset className="fieldset category-filters__local">
          <legend>Onde você quer ser atendido?</legend>
          <div className="choice-group">
            <label className="choice">
              <input
                type="radio"
                name="categoria-local"
                value=""
                checked={local === ''}
                onChange={() => setLocal('')}
              />
              Todos
            </label>
            <label className="choice">
              <input
                type="radio"
                name="categoria-local"
                value="domicilio"
                checked={local === 'domicilio'}
                onChange={() => setLocal('domicilio')}
              />
              {LOCATION_LABEL.domicilio}
            </label>
            <label className="choice">
              <input
                type="radio"
                name="categoria-local"
                value="estabelecimento"
                checked={local === 'estabelecimento'}
                onChange={() => setLocal('estabelecimento')}
              />
              {LOCATION_LABEL.estabelecimento}
            </label>
          </div>
        </fieldset>

        <div className="field category-filters__ordenar">
          <label className="field__label" htmlFor="categoria-ordenar">
            Ordenar por
          </label>
          <select
            id="categoria-ordenar"
            className="select"
            value={ordenar}
            onChange={(e) => {
              if (isSortOption(e.target.value)) setOrdenar(e.target.value);
            }}
          >
            <option value="relevancia">Relevância</option>
            <option value="avaliacao">Melhor avaliação</option>
            <option value="menor-preco">Menor preço</option>
            <option value="maior-preco">Maior preço</option>
          </select>
        </div>
      </form>

      <div className="category__results">{resultado}</div>
    </section>
  );
}
