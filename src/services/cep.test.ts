import { CepError, lookupCep } from './cep';

const falso = (corpo: unknown, ok = true): typeof fetch =>
  vi.fn(async () => ({ ok, json: async () => corpo }) as Response) as unknown as typeof fetch;

describe('lookupCep', () => {
  it('rejeita CEP curto sem chamar a API', async () => {
    const fetcher = falso({});
    await expect(lookupCep('123', fetcher)).rejects.toMatchObject({ kind: 'invalido' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('devolve o endereço e consulta a ViaCEP com os 8 dígitos', async () => {
    const fetcher = falso({ logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' });
    const resultado = await lookupCep('01001-000', fetcher);
    expect(resultado).toEqual({ logradouro: 'Praça da Sé', bairro: 'Sé', cidade: 'São Paulo', uf: 'SP' });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('https://viacep.com.br/ws/01001000/json/');
  });

  it('rejeita CEP inexistente com mensagem própria', async () => {
    const promessa = lookupCep('99999999', falso({ erro: true }));
    await expect(promessa).rejects.toBeInstanceOf(CepError);
    await expect(promessa).rejects.toMatchObject({ kind: 'nao-encontrado', message: 'CEP não encontrado.' });
  });

  it('trata falha de rede lançada pelo fetch como erro de rede', async () => {
    const fetcher = vi.fn(async () => {
      throw new Error('x');
    }) as unknown as typeof fetch;
    await expect(lookupCep('01001-000', fetcher)).rejects.toMatchObject({ kind: 'rede' });
  });

  it('trata resposta com status de erro como erro de rede', async () => {
    await expect(lookupCep('01001-000', falso({}, false))).rejects.toMatchObject({ kind: 'rede' });
  });

  it('devolve strings vazias quando a resposta não traz os campos', async () => {
    expect(await lookupCep('01001-000', falso({}))).toEqual({ logradouro: '', bairro: '', cidade: '', uf: '' });
  });
});
