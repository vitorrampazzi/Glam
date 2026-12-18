import { fireEvent, screen, within } from '@testing-library/react';
import { renderRoute } from '../test/renderRoute';

describe('AboutPage', () => {
  it('mostra o título, a origem do TCC e a missão', () => {
    renderRoute('/quem-somos');
    expect(screen.getByRole('heading', { level: 1, name: 'Quem somos?' })).toBeInTheDocument();
    expect(screen.getByText('TCC de 2024')).toBeInTheDocument();
    expect(screen.getByText(/Técnico em TI no Colégio Nossa Senhora de Lourdes/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Nossa missão no T.I.' })).toBeInTheDocument();
  });

  it('mostra os 3 integrantes com a função de cada um', () => {
    renderRoute('/quem-somos');
    const equipe = within(screen.getByRole('main'));
    const membros = equipe.getAllByRole('article');
    expect(membros).toHaveLength(3);
    expect(within(membros[0] as HTMLElement).getByRole('heading', { name: 'Vitor Longaretti' })).toBeInTheDocument();
    expect(within(membros[0] as HTMLElement).getByText('UX Writing')).toBeInTheDocument();
    expect(within(membros[1] as HTMLElement).getByRole('heading', { name: 'Vitor Rampazzi' })).toBeInTheDocument();
    expect(within(membros[1] as HTMLElement).getByText('Coding')).toBeInTheDocument();
    expect(within(membros[2] as HTMLElement).getByRole('heading', { name: 'Gabriel Gomes' })).toBeInTheDocument();
    expect(within(membros[2] as HTMLElement).getByText('Web Designer')).toBeInTheDocument();
  });

  it('mostra a foto de cada integrante', () => {
    renderRoute('/quem-somos');
    expect(screen.getByRole('img', { name: 'Vitor Longaretti' })).toHaveAttribute(
      'src',
      '/img/equipe/vitor-longaretti.webp',
    );
    expect(screen.getByRole('img', { name: 'Vitor Rampazzi' })).toHaveAttribute(
      'src',
      '/img/equipe/vitor-rampazzi.webp',
    );
    expect(screen.getByRole('img', { name: 'Gabriel Gomes' })).toHaveAttribute(
      'src',
      '/img/equipe/gabriel-gomes.webp',
    );
  });

  it('se uma foto falhar, aparece o avatar de iniciais', () => {
    renderRoute('/quem-somos');
    fireEvent.error(screen.getByRole('img', { name: 'Vitor Longaretti' }));
    expect(screen.getByText('VL')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Vitor Longaretti' })).toBeNull();
    expect(screen.getByRole('img', { name: 'Vitor Rampazzi' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Gabriel Gomes' })).toBeInTheDocument();
  });
});
