import { fireEvent, render, screen } from '@testing-library/react';
import { ProfilePhoto } from './ProfilePhoto';

describe('ProfilePhoto', () => {
  it('mostra a foto com alt igual ao nome e tamanho declarado', () => {
    render(<ProfilePhoto src="/img/profissionais/teste.webp" name="Ana Silva" size={88} />);
    const img = screen.getByRole('img', { name: 'Ana Silva' });
    expect(img).toHaveAttribute('src', '/img/profissionais/teste.webp');
    expect(img).toHaveAttribute('width', '88');
    expect(img).toHaveAttribute('height', '88');
    expect(img).toHaveAttribute('loading', 'lazy');
  });

  it('carrega com loading lazy por padrão e eager quando marcado', () => {
    const { unmount } = render(<ProfilePhoto src="/img/a.webp" name="Ana Silva" />);
    expect(screen.getByRole('img', { name: 'Ana Silva' })).toHaveAttribute('loading', 'lazy');
    unmount();
    render(<ProfilePhoto src="/img/a.webp" name="Ana Silva" eager />);
    expect(screen.getByRole('img', { name: 'Ana Silva' })).toHaveAttribute('loading', 'eager');
  });

  it('usa 96 como tamanho padrão', () => {
    render(<ProfilePhoto src="/img/profissionais/teste.webp" name="Ana Silva" />);
    const img = screen.getByRole('img', { name: 'Ana Silva' });
    expect(img).toHaveAttribute('width', '96');
    expect(img).toHaveAttribute('height', '96');
  });

  it('troca para o avatar de iniciais quando a imagem falha', () => {
    render(<ProfilePhoto src="/img/profissionais/teste.webp" name="Ana Silva" size={88} />);
    fireEvent.error(screen.getByRole('img', { name: 'Ana Silva' }));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('AS')).toBeInTheDocument();
  });

  it('mostra a foto nova se o src mudar depois da falha', () => {
    const { rerender } = render(<ProfilePhoto src="/img/profissionais/a.webp" name="Ana Silva" />);
    fireEvent.error(screen.getByRole('img', { name: 'Ana Silva' }));
    expect(screen.queryByRole('img')).toBeNull();

    rerender(<ProfilePhoto src="/img/profissionais/b.webp" name="Ana Silva" />);
    expect(screen.getByRole('img', { name: 'Ana Silva' })).toHaveAttribute('src', '/img/profissionais/b.webp');
  });

  it('aplica className só na imagem', () => {
    render(<ProfilePhoto src="/img/profissionais/teste.webp" name="Ana Silva" className="extra" />);
    expect(screen.getByRole('img', { name: 'Ana Silva' })).toHaveClass('profile-photo', 'extra');
  });

  it('com decorative, usa alt vazio e some do papel img', () => {
    render(<ProfilePhoto src="/img/profissionais/teste.webp" name="Ana Silva" decorative />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(document.querySelector('img')).toHaveAttribute('alt', '');
  });
});
