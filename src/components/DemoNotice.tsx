import type { ReactNode } from 'react';

/** Aviso padrão de que o fluxo é uma demonstração sem servidor. */
export function DemoNotice({ children }: { children?: ReactNode }) {
  return (
    <p className="alert alert--info" role="note">
      {children ?? 'Demonstração: ainda não há servidor. Os dados ficam salvos só neste navegador.'}
    </p>
  );
}
