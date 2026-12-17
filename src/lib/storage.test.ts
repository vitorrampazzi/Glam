import { newId, readJSON, writeJSON } from './storage';

describe('readJSON', () => {
  it('devolve o valor padrão quando a chave não existe', () => {
    expect(readJSON('chave-que-nao-existe', 7)).toBe(7);
  });

  it('devolve o valor padrão quando o JSON guardado está quebrado, sem lançar erro', () => {
    localStorage.setItem('k', '{');
    expect(readJSON('k', 'padrao')).toBe('padrao');
  });
});

describe('writeJSON e readJSON', () => {
  it('guarda um objeto e lê o mesmo objeto de volta', () => {
    writeJSON('o', { a: 1 });
    expect(readJSON('o', null)).toEqual({ a: 1 });
  });
});

describe('newId', () => {
  it('devolve um texto não vazio', () => {
    expect(newId()).not.toBe('');
  });

  it('devolve valores diferentes a cada chamada', () => {
    expect(newId()).not.toBe(newId());
  });
});
