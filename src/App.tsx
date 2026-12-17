import { createBrowserRouter, RouterProvider } from 'react-router';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { AuthProvider } from './context/AuthContext';
import AboutPage from './pages/AboutPage';
import AccountPage from './pages/AccountPage';
import BookingDonePage from './pages/BookingDonePage';
import BookingPage from './pages/BookingPage';
import CategoryPage from './pages/CategoryPage';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import ProfessionalPage from './pages/ProfessionalPage';
import SignUpPage from './pages/SignUpPage';

/**
 * Rotas da Glam.
 * /                              home
 * /profissionais/:categoria      lista por categoria (barbeiro, cabeleireiro, manicure, maquiador)
 * /profissional/:id              perfil do profissional
 * /reservar/:id                  agendamento (exige login)
 * /agendamento/:bookingId        confirmação (exige login)
 * /criar-conta, /entrar          conta de demonstração
 * /minha-conta                   área do usuário (exige login)
 * /quem-somos                    equipe do TCC
 */
export const routes = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'profissionais/:categoria', element: <CategoryPage /> },
      { path: 'profissional/:id', element: <ProfessionalPage /> },
      { path: 'reservar/:id', element: <RequireAuth><BookingPage /></RequireAuth> },
      { path: 'agendamento/:bookingId', element: <RequireAuth><BookingDonePage /></RequireAuth> },
      { path: 'criar-conta', element: <SignUpPage /> },
      { path: 'entrar', element: <LoginPage /> },
      { path: 'minha-conta', element: <RequireAuth><AccountPage /></RequireAuth> },
      { path: 'quem-somos', element: <AboutPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

const router = createBrowserRouter(routes);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
