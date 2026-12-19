import {
  addressProblems,
  ageOn,
  birthDateProblem,
  emailProblem,
  hasControlChars,
  isValidCEP,
  isValidCPF,
  isValidCellphone,
  isValidEmail,
  isValidISODate,
  isValidUF,
  MAX_LENGTH,
  normalizeEmail,
  onlyDigits,
  passwordProblem,
  textProblem,
  UFS,
} from './validation';
import type { Address } from '../types';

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

  it('aceita CEP sem traço e com espaços nas pontas', () => {
    expect(isValidCEP('01001000')).toBe(true);
    expect(isValidCEP(' 01001-000 ')).toBe(true);
  });

  it('rejeita CEP com letras ou separador fora do lugar', () => {
    expect(isValidCEP('abc01001000')).toBe(false);
    expect(isValidCEP('0100-1000')).toBe(false);
    expect(isValidCEP('01.001-000')).toBe(false);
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

describe('isValidUF e UFS', () => {
  it('tem as 27 unidades da federação, sem repetição', () => {
    expect(UFS).toHaveLength(27);
    expect(new Set(UFS).size).toBe(27);
  });

  it('aceita sigla válida em maiúsculas ou minúsculas', () => {
    expect(isValidUF('SP')).toBe(true);
    expect(isValidUF(' rj ')).toBe(true);
  });

  it('rejeita sigla inexistente ou vazia', () => {
    expect(isValidUF('XX')).toBe(false);
    expect(isValidUF('')).toBe(false);
  });
});

describe('normalizeEmail', () => {
  it('tira espaços das pontas e passa para minúsculas', () => {
    expect(normalizeEmail('  Ana.Silva@Exemplo.COM ')).toBe('ana.silva@exemplo.com');
  });
});

describe('emailProblem', () => {
  it('aceita e-mail válido', () => {
    expect(emailProblem('ana@exemplo.com')).toBeNull();
  });

  it('rejeita e-mail inválido ou maior que o limite', () => {
    expect(emailProblem('ana@exemplo')).toBe('Informe um e-mail válido.');
    const longo = `${'a'.repeat(250)}@b.com`;
    expect(longo.length).toBeGreaterThan(MAX_LENGTH.email);
    expect(emailProblem(longo)).toBe('Informe um e-mail válido.');
  });

  it('mede o tamanho do e-mail já em minúsculas, como ele é guardado', () => {
    // 'İ' tem 1 caractere e vira 2 em minúsculas: 212 caracteres digitados seriam 412 no banco.
    const cresce = `${'İ'.repeat(200)}@exemplo.com`;
    expect(cresce.length).toBeLessThanOrEqual(MAX_LENGTH.email);
    expect(cresce.toLowerCase().length).toBeGreaterThan(MAX_LENGTH.email);
    expect(emailProblem(cresce)).toBe('Informe um e-mail válido.');
    expect(emailProblem(`  ${'a'.repeat(242)}@exemplo.com  `)).toBeNull();
  });
});

describe('MAX_LENGTH', () => {
  it('"Para mim" cabe em paraQuem mesmo com nome e sobrenome no limite', () => {
    expect(MAX_LENGTH.paraQuem).toBe(MAX_LENGTH.nome + 1 + MAX_LENGTH.sobrenome);
  });
});

describe('hasControlChars e textProblem', () => {
  it('detecta quebra de linha, tab e caractere nulo', () => {
    expect(hasControlChars('Ana\nSilva')).toBe(true);
    expect(hasControlChars('Ana\tSilva')).toBe(true);
    expect(hasControlChars('Ana\u0000')).toBe(true);
    expect(hasControlChars('Ana Silva, nº 10 (fundos)')).toBe(false);
  });

  it('pede o campo obrigatório vazio', () => {
    expect(textProblem('   ', 60, 'Informe o nome.')).toBe('Informe o nome.');
  });

  it('aceita campo opcional vazio', () => {
    expect(textProblem('', 60)).toBeNull();
  });

  it('rejeita texto maior que o limite e texto com caractere de controle', () => {
    expect(textProblem('a'.repeat(61), 60, 'Informe o nome.')).toBe('Use no máximo 60 caracteres.');
    expect(textProblem('Ana\nSilva', 60, 'Informe o nome.')).toBe('Use só letras, números e pontuação.');
  });

  it('conta o tamanho sem os espaços das pontas', () => {
    expect(textProblem(`  ${'a'.repeat(60)}  `, 60, 'Informe o nome.')).toBeNull();
  });
});

describe('isValidISODate', () => {
  it('aceita data real', () => {
    expect(isValidISODate('2026-12-17')).toBe(true);
    expect(isValidISODate('2028-02-29')).toBe(true);
  });

  it('rejeita data inexistente, formato errado e ano antes de 1900', () => {
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('17/12/2026')).toBe(false);
    expect(isValidISODate('1899-12-31')).toBe(false);
  });
});

describe('birthDateProblem', () => {
  const hoje = '2026-12-17';

  it('aceita quem faz 18 anos hoje', () => {
    expect(birthDateProblem('2008-12-17', hoje)).toBeNull();
  });

  it('recusa quem faz 18 anos amanhã', () => {
    expect(birthDateProblem('2008-12-18', hoje)).toBe('É preciso ter 18 anos ou mais.');
  });

  it('pede a data quando está vazia', () => {
    expect(birthDateProblem('', hoje)).toBe('Informe a data de nascimento.');
  });

  it('recusa data inválida, no futuro ou de mais de 120 anos', () => {
    expect(birthDateProblem('2000-02-30', hoje)).toBe('Data de nascimento inválida.');
    expect(birthDateProblem('2027-01-01', hoje)).toBe('Data de nascimento inválida.');
    expect(birthDateProblem('1905-01-01', hoje)).toBe('Data de nascimento inválida.');
  });
});

describe('addressProblems', () => {
  const valido: Address = {
    cep: '01001-000',
    logradouro: 'Praça da Sé',
    numero: '100',
    complemento: '',
    bairro: 'Sé',
    cidade: 'São Paulo',
    uf: 'SP',
  };

  it('não aponta nada num endereço completo', () => {
    expect(addressProblems(valido)).toEqual({});
  });

  it('aponta cada campo obrigatório vazio com a mensagem da tela', () => {
    const vazio: Address = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' };
    expect(addressProblems(vazio)).toEqual({
      cep: 'Informe um CEP válido.',
      logradouro: 'Informe a rua ou avenida.',
      numero: 'Informe o número.',
      bairro: 'Informe o bairro.',
      cidade: 'Informe a cidade.',
      uf: 'Informe a UF.',
    });
  });

  it('recusa UF inexistente e complemento longo demais', () => {
    expect(addressProblems({ ...valido, uf: 'XX', complemento: 'a'.repeat(61) })).toEqual({
      uf: 'Informe uma UF válida.',
      complemento: 'Use no máximo 60 caracteres.',
    });
  });
});
