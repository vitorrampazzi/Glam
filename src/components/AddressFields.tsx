import { useEffect, useRef, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { maskCEP } from '../lib/masks';
import { MAX_LENGTH } from '../lib/validation';
import { CepError, lookupCep } from '../services/cep';
import type { Address } from '../types';
import './AddressFields.css';

export type AddressErrors = Partial<Record<keyof Address, string>>;

export const EMPTY_ADDRESS: Address = {
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
};

interface AddressFieldsProps {
  value: Address;
  onChange: (next: Address) => void;
  errors?: AddressErrors;
  /** Prefixo dos ids, para não repetir id na página. */
  idPrefix?: string;
}

type MensagemBusca = { tipo: 'ok' | 'erro'; texto: string } | null;

interface CampoEnderecoProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange'> {
  id: string;
  label: string;
  valor: string;
  erro?: string;
  wide?: boolean;
  onValor: (valor: string) => void;
}

function CampoEndereco({ id, label, valor, erro, wide = false, onValor, ...resto }: CampoEnderecoProps) {
  const erroId = `${id}-erro`;
  return (
    <div className={wide ? 'field address-fields__wide' : 'field'}>
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input
        {...resto}
        id={id}
        className="input"
        value={valor}
        onChange={(e) => onValor(e.target.value)}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? erroId : undefined}
      />
      {erro && (
        <p className="field__error" id={erroId} role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

export function AddressFields({ value, onChange, errors = {}, idPrefix = 'endereco' }: AddressFieldsProps) {
  const latest = useRef<Address>(value);
  useEffect(() => {
    latest.current = value;
  });

  const [buscando, setBuscando] = useState(false);
  const [mensagemBusca, setMensagemBusca] = useState<MensagemBusca>(null);

  const cepId = `${idPrefix}-cep`;
  const cepErroId = `${cepId}-erro`;
  const erroBuscaCep = mensagemBusca?.tipo === 'erro' ? mensagemBusca.texto : undefined;
  const erroCep = erroBuscaCep ?? errors.cep;

  async function buscar() {
    setBuscando(true);
    setMensagemBusca(null);
    try {
      const result = await lookupCep(value.cep);
      onChange({
        ...latest.current,
        logradouro: result.logradouro,
        bairro: result.bairro,
        cidade: result.cidade,
        uf: result.uf,
      });
      setMensagemBusca({ tipo: 'ok', texto: 'Endereço preenchido. Confira o número e o complemento.' });
    } catch (err) {
      setMensagemBusca({
        tipo: 'erro',
        texto:
          err instanceof CepError
            ? err.message
            : 'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.',
      });
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className="address-fields">
      <div className="field">
        <label className="field__label" htmlFor={cepId}>
          CEP
        </label>
        <div className="address-fields__cep">
          <input
            id={cepId}
            className="input"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={9}
            placeholder="00000-000"
            value={value.cep}
            onChange={(e) => {
              setMensagemBusca(null);
              onChange({ ...value, cep: maskCEP(e.target.value) });
            }}
            aria-invalid={erroCep ? true : undefined}
            aria-describedby={erroCep ? cepErroId : undefined}
          />
          <button
            type="button"
            className="btn btn--outline"
            onClick={buscar}
            disabled={buscando}
          >
            {buscando ? 'Buscando...' : 'Buscar CEP'}
          </button>
        </div>
        {mensagemBusca?.tipo === 'ok' && (
          <p className="field__hint" role="status">
            {mensagemBusca.texto}
          </p>
        )}
        {erroBuscaCep && (
          <>
            <p className="field__error" id={cepErroId} role="alert">
              {erroBuscaCep}
            </p>
            <p className="field__hint">Você também pode preencher o endereço manualmente.</p>
          </>
        )}
        {!erroBuscaCep && errors.cep && (
          <p className="field__error" id={cepErroId} role="alert">
            {errors.cep}
          </p>
        )}
      </div>

      <CampoEndereco
        id={`${idPrefix}-logradouro`}
        label="Rua ou avenida"
        wide
        autoComplete="address-line1"
        maxLength={MAX_LENGTH.logradouro}
        valor={value.logradouro}
        erro={errors.logradouro}
        onValor={(v) => onChange({ ...value, logradouro: v })}
      />
      <CampoEndereco
        id={`${idPrefix}-numero`}
        label="Número"
        autoComplete="off"
        maxLength={MAX_LENGTH.numero}
        valor={value.numero}
        erro={errors.numero}
        onValor={(v) => onChange({ ...value, numero: v })}
      />
      <CampoEndereco
        id={`${idPrefix}-complemento`}
        label="Complemento (opcional)"
        autoComplete="off"
        maxLength={MAX_LENGTH.complemento}
        valor={value.complemento}
        erro={errors.complemento}
        onValor={(v) => onChange({ ...value, complemento: v })}
      />
      <CampoEndereco
        id={`${idPrefix}-bairro`}
        label="Bairro"
        autoComplete="off"
        maxLength={MAX_LENGTH.bairro}
        valor={value.bairro}
        erro={errors.bairro}
        onValor={(v) => onChange({ ...value, bairro: v })}
      />
      <CampoEndereco
        id={`${idPrefix}-cidade`}
        label="Cidade"
        autoComplete="off"
        maxLength={MAX_LENGTH.cidade}
        valor={value.cidade}
        erro={errors.cidade}
        onValor={(v) => onChange({ ...value, cidade: v })}
      />
      <CampoEndereco
        id={`${idPrefix}-uf`}
        label="UF"
        maxLength={2}
        autoComplete="off"
        valor={value.uf}
        erro={errors.uf}
        onValor={(v) => onChange({ ...value, uf: v.toUpperCase().slice(0, 2) })}
      />
    </div>
  );
}
