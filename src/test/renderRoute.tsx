import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type InitialEntry } from 'react-router';
import { routes } from '../App';
import { AuthProvider } from '../context/AuthContext';

/** Renderiza o app inteiro numa rota (caminho, ou entrada com state), para testes de página. */
export function renderRoute(entrada: InitialEntry) {
  const router = createMemoryRouter(routes, { initialEntries: [entrada] });
  return { router, ...render(<AuthProvider><RouterProvider router={router} /></AuthProvider>) };
}
