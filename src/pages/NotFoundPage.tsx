import { Link } from 'react-router';
import { usePageTitle } from '../components/PageTitle';

export default function NotFoundPage() {
  usePageTitle('Página não encontrada');

  return (
    <section className="container section">
      <h1>Página não encontrada</h1>
      <p>O endereço que você tentou abrir não existe ou foi movido.</p>
      <Link to="/" className="btn btn--primary">Voltar para a página inicial</Link>
    </section>
  );
}
