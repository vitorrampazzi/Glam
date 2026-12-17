import { useEffect } from 'react';

/** Define o título da aba do navegador. */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} | Glam` : 'Glam';
  }, [title]);
}
