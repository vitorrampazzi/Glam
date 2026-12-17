import { ageOn, isValidCEP, isValidCPF, isValidCellphone, isValidEmail, onlyDigits, passwordProblem } from './validation';

describe('isValidCPF', () => {
  it('aceita CPFs com dígitos verificadores corretos', () => {
    expect(isValidCPF('529.982.247-25')).toBe(true);
    expect(isValidCPF('111.444.777-35')).toBe(true);
    expect(isValidCPF('123.456.789-09')).toBe(true);
  });

  it('rejeita CPF com todos os dígitos iguais', () => {
    expect(isValidCPF('111.111.111-11')).toBe(false);
  });

  it('rejeita CPF com dígito verificador errado', () => {
    expect(isValidCPF('529.982.247-24')).toBe(false);
  });

  it('rejeita entrada curta demais', () => {
    expect(isValidCPF('123')).toBe(false);
  });
});

describe('isValidEmail', () => {
  it('aceita e-mail simples e aceita espaços nas pontas', () => {
    expect(isValidEmail('a@b.co')).toBe(true);
    expect(isValidEmail(' a@b.com ')).toBe(true);
  });

  it('rejeita e-mail sem domínio com ponto', () => {
    expect(isValidEmail('a@b')).toBe(false);
  });

  it('rejeita e-mail com espaço no meio', () => {
    expect(isValidEmail('a b@c.com')).toBe(false);
  });
});

describe('isValidCellphone', () => {
  it('aceita celular com DDD e nono dígito 9', () => {
    expect(isValidCellphone('(11) 91234-5678')).toBe(true);
  });

  it('rejeita telefone fixo com 10 dígitos', () => {
    expect(isValidCellphone('(11) 3123-4567')).toBe(false);
  });

  it('rejeita celular cujo terceiro dígito não é 9', () => {
    expect(isValidCellphone('11812345678')).toBe(false);
  });
});

describe('isValidCEP', () => {
  it('aceita CEP com 8 dígitos, com ou sem traço', () => {
    expect(isValidCEP('01001-000')).toBe(true);
  });

  it('rejeita CEP incompleto', () => {
    expect(isValidCEP('0100')).toBe(false);
  });
});

describe('passwordProblem', () => {
  it('pede pelo menos 8 caracteres', () => {
    expect(passwordProblem('abc')).toBe('A senha precisa ter pelo menos 8 caracteres.');
  });

  it('exige letra e número, rejeitando só letras', () => {
    expect(passwordProblem('abcdefgh')).toBe('Use letras e números na senha.');
  });

  it('exige letra e número, rejeitando só números', () => {
    expect(passwordProblem('12345678')).toBe('Use letras e números na senha.');
  });

  it('aceita senha com letra e número', () => {
    expect(passwordProblem('abc12345')).toBeNull();
  });

  it('limita a 64 caracteres', () => {
    expect(passwordProblem('a1'.repeat(33))).toBe('A senha pode ter no máximo 64 caracteres.');
  });
});

describe('ageOn', () => {
  const referencia = new Date(2026, 11, 17);

  it('calcula a idade completa na data de referência', () => {
    expect(ageOn('2000-06-15', referencia)).toBe(26);
  });

  it('conta 18 anos no dia do aniversário de 18 anos', () => {
    expect(ageOn('2008-12-17', referencia)).toBe(18);
  });

  it('ainda não conta o aniversário no dia seguinte', () => {
    expect(ageOn('2008-12-18', referencia)).toBe(17);
  });

  it('devolve null para data de nascimento inválida', () => {
    expect(ageOn('lixo')).toBeNull();
  });
});

describe('onlyDigits', () => {
  it('mantém só os dígitos', () => {
    expect(onlyDigits('(11) 9-1234')).toBe('1191234');
  });
});
