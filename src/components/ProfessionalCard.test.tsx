import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { PROFESSIONALS } from '../data/professionals';
import { ProfessionalCard } from './ProfessionalCard';

const ana = PROFESSIONALS.find((p) => p.id === 'cabeleireiro-ana-silva');

function renderCard() {
  if (!ana) throw new Error('Ana Silva não está nos dados de demonstração');
  return render(
    <MemoryRouter>
      <ProfessionalCard professional={ana} />
    </MemoryRouter>,
  );
}

describe('ProfessionalCard', () => {
  it('mostra a foto do profissional (decorativa, o nome já está no título)', () => {
    if (!ana) throw new Error('Ana Silva não está nos dados de demonstração');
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
});
