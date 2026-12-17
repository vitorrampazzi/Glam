import { screen } from '@testing-library/react';
import { renderRoute } from '../test/renderRoute';
import * as catalog from '../services/catalog';

describe('ProfessionalPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mostra o perfil completo da Ana Silva', async () => {
    renderRoute('/profissional/cabeleireiro-ana-silva');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ana Silva' })).toBeInTheDocument();
    expect(screen.getByText('Cabeleireiro')).toBeInTheDocument();
    expect(screen.getByLabelText('Avaliação 4,9 de 5')).toBeInTheDocument();
    expect(screen.getByText(/Preço médio: R\$\s*150/)).toBeInTheDocument();
    expect(screen.getByText('Na sua casa')).toBeInTheDocument();
    expect(screen.getByText('No estabelecimento')).toBeInTheDocument();
    expect(screen.getByText('Endereço do estabelecimento: Rua Flores, 123, Centro')).toBeInTheDocument();
    expect(screen.getByText('Corte feminino')).toBeInTheDocument();
    expect(screen.getByText('Tintura')).toBeInTheDocument();
    expect(screen.getByText('Escova')).toBeInTheDocument();
    expect(screen.getByText(/Especialista em cortes e colorações/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reservar' })).toHaveAttribute('href', '/reservar/cabeleireiro-ana-silva');
    expect(screen.getByRole('link', { name: 'Voltar para Cabeleireiros' })).toHaveAttribute(
      'href',
      '/profissionais/cabeleireiro',
    );
  });

  it('Lucas atende só em domicílio e não mostra endereço de estabelecimento', async () => {
    renderRoute('/profissional/cabeleireiro-lucas-oliveira');
    expect(await screen.findByRole('heading', { level: 1, name: 'Lucas Oliveira' })).toBeInTheDocument();
    expect(screen.getByText('Atende só em domicílio')).toBeInTheDocument();
    expect(screen.queryByText(/Endereço do estabelecimento/)).not.toBeInTheDocument();
  });

  it('Camila atende só no estabelecimento e mostra o endereço', async () => {
    renderRoute('/profissional/cabeleireiro-camila-pereira');
    expect(await screen.findByRole('heading', { level: 1, name: 'Camila Pereira' })).toBeInTheDocument();
    expect(
      screen.getByText('Endereço do estabelecimento: Avenida Paulista, 200, São Paulo'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Atende só em domicílio')).not.toBeInTheDocument();
  });

  it('id inexistente mostra página não encontrada', async () => {
    renderRoute('/profissional/nao-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument();
  });

  it('mostra alerta quando o perfil não carrega', async () => {
    vi.spyOn(catalog, 'getProfessional').mockRejectedValue(new Error('falha'));
    renderRoute('/profissional/cabeleireiro-ana-silva');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar este perfil. Tente novamente.',
    );
  });
});
