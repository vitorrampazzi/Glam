import type { ReactNode } from 'react';

/** Aviso de que os profissionais são fictícios e de onde ficam os dados. */
export function DemoNotice({ children }: { children?: ReactNode }) {
  return (
    <p className="alert alert--info" role="note">
      {children ??
        'Projeto de portfólio: os profissionais são fictícios e não recebem pedidos. Sua conta e seus agendamentos ficam guardados no servidor da Glam.'}
    </p>
  );
}
