import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { PROFESSIONALS } from '../data/professionals';
import { ProfessionalCard } from './ProfessionalCard';

function profissional(id: string) {
  const p = PROFESSIONALS.find((x) => x.id === id);
  if (!p) throw new Error(`${id} não está nos dados de demonstração`);
  return p;
}

const ana = profissional('cabeleireiro-ana-silva');

function renderCard(id = 'cabeleireiro-ana-silva') {
  return render(
    <MemoryRouter>
      <ProfessionalCard professional={profissional(id)} />
    </MemoryRouter>,
  );
}

describe('ProfessionalCard', () => {
  it('mostra a foto do profissional (decorativa, o nome já está no título)', () => {
    renderCard();
    expect(screen.getByRole('heading', { level: 3, name: 'Ana Silva' })).toBeInTheDocument();
    const foto = document.querySelector('img');
    expect(foto).toHaveAttribute('src', ana.foto);
    expect(foto).toHaveAttribute('alt', '');
  });

  it('se a foto falhar, aparece o avatar de iniciais', () => {
    renderCard();
    const foto = document.querySelector('img');
    if (!foto) throw new Error('foto não encontrada');
    fireEvent.error(foto);
    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByText('AS')).toBeInTheDocument();
  });

  it('mostra "Vai até você" para quem atende em casa e no estabelecimento', () => {
    renderCard('cabeleireiro-ana-silva');
    const etiqueta = screen.getByText('Vai até você');
    expect(etiqueta).toHaveClass('tag', 'tag--accent');
  });

  it('mostra "Vai até você" para quem atende só em casa', () => {
    renderCard('cabeleireiro-lucas-oliveira');
    expect(screen.getByText('Vai até você')).toBeInTheDocument();
  });

  it('não mostra "Vai até você" para quem atende só no estabelecimento', () => {
    renderCard('cabeleireiro-camila-pereira');
    expect(screen.queryByText('Vai até você')).toBeNull();
    expect(screen.getByRole('heading', { level: 3, name: 'Camila Pereira' })).toBeInTheDocument();
  });
});
