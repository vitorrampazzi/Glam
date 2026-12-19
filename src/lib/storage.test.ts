import { clearLegacyDemoData } from './storage';

const CHAVES_ANTIGAS = ['glam:users', 'glam:session', 'glam:bookings'];

describe('clearLegacyDemoData', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('apaga as três chaves da demonstração antiga', () => {
    for (const chave of CHAVES_ANTIGAS) localStorage.setItem(chave, '[]');

    clearLegacyDemoData();

    for (const chave of CHAVES_ANTIGAS) expect(localStorage.getItem(chave)).toBeNull();
  });

  it('não mexe em outras chaves', () => {
    localStorage.setItem('glam:users', '[]');
    localStorage.setItem('preferencia', 'escuro');
    localStorage.setItem('glam:outra', '1');

    clearLegacyDemoData();

    expect(localStorage.getItem('preferencia')).toBe('escuro');
    expect(localStorage.getItem('glam:outra')).toBe('1');
  });

  it('não lança erro quando o armazenamento lança, e tenta apagar as outras chaves', () => {
    for (const chave of CHAVES_ANTIGAS) localStorage.setItem(chave, '[]');
    const removerDeVerdade = Storage.prototype.removeItem;
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, chave: string) {
      if (chave === 'glam:users') throw new DOMException('Armazenamento bloqueado', 'SecurityError');
      removerDeVerdade.call(this, chave);
    });

    expect(() => clearLegacyDemoData()).not.toThrow();
    expect(localStorage.getItem('glam:users')).toBe('[]');
    expect(localStorage.getItem('glam:session')).toBeNull();
    expect(localStorage.getItem('glam:bookings')).toBeNull();
  });

  it('não lança erro quando o navegador bloqueia todo acesso ao armazenamento', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Armazenamento bloqueado', 'SecurityError');
    });

    expect(() => clearLegacyDemoData()).not.toThrow();
    expect(Storage.prototype.removeItem).toHaveBeenCalledTimes(3);
  });
});
