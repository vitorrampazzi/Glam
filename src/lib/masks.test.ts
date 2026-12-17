import { maskCEP, maskCPF, maskCellphone } from './masks';

describe('maskCPF', () => {
  it('formata um CPF completo', () => {
    expect(maskCPF('52998224725')).toBe('529.982.247-25');
  });

  it('mostra os primeiros dígitos sem pontuação enquanto digita', () => {
    expect(maskCPF('529')).toBe('529');
    expect(maskCPF('5299')).toBe('529.9');
    expect(maskCPF('529982')).toBe('529.982');
    expect(maskCPF('5299822')).toBe('529.982.2');
    expect(maskCPF('529982247')).toBe('529.982.247');
    expect(maskCPF('5299822472')).toBe('529.982.247-2');
  });

  it('corta em 11 dígitos quando recebe mais', () => {
    expect(maskCPF('529982247259999')).toBe('529.982.247-25');
  });

  it('ignora letras', () => {
    expect(maskCPF('a5b2c9')).toBe('529');
  });
});

describe('maskCellphone', () => {
  it('não mostra nada para entrada vazia', () => {
    expect(maskCellphone('')).toBe('');
  });

  it('abre o parêntese do DDD enquanto digita', () => {
    expect(maskCellphone('1')).toBe('(1');
    expect(maskCellphone('11')).toBe('(11');
  });

  it('fecha o DDD e mostra o início do número', () => {
    expect(maskCellphone('119')).toBe('(11) 9');
    expect(maskCellphone('1191234')).toBe('(11) 91234');
  });

  it('põe o traço antes dos últimos 4 dígitos', () => {
    expect(maskCellphone('11912345')).toBe('(11) 91234-5');
    expect(maskCellphone('11912345678')).toBe('(11) 91234-5678');
  });
});

describe('maskCEP', () => {
  it('formata um CEP completo com traço', () => {
    expect(maskCEP('01001000')).toBe('01001-000');
  });

  it('não coloca traço antes de 6 dígitos', () => {
    expect(maskCEP('01001')).toBe('01001');
    expect(maskCEP('010010')).toBe('01001-0');
  });
});
