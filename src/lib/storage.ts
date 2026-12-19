/** Chaves que a versão antiga do site usava para guardar conta, sessão e agendamentos no navegador. */
const CHAVES_ANTIGAS = ['glam:users', 'glam:session', 'glam:bookings'] as const;

/**
 * Apaga os dados da demonstração antiga. Nunca lança erro: o navegador pode
 * bloquear o armazenamento, e aí não há nada para apagar.
 */
export function clearLegacyDemoData(): void {
  for (const chave of CHAVES_ANTIGAS) {
    try {
      localStorage.removeItem(chave);
    } catch {
      // Armazenamento bloqueado (modo privado ou política do navegador): segue para a próxima chave.
    }
  }
}
