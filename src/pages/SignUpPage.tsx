import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { DemoNotice } from '../components/DemoNotice';
import { usePageTitle } from '../components/PageTitle';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { businessNow } from '../lib/calendar';
import { toISODate } from '../lib/format';
import { maskCPF, maskCellphone } from '../lib/masks';
import {
  birthDateProblem,
  emailProblem,
  isValidCPF,
  isValidCellphone,
  MAX_LENGTH,
  normalizeEmail,
  passwordProblem,
  textProblem,
} from '../lib/validation';
import './AuthPages.css';

type Campo = 'nome' | 'sobrenome' | 'nascimento' | 'celular' | 'cpf' | 'email' | 'emailConfirm' | 'senha' | 'senhaConfirm';

interface Valores {
  nome: string;
  sobrenome: string;
  nascimento: string;
  celular: string;
  cpf: string;
  email: string;
  emailConfirm: string;
  senha: string;
  senhaConfirm: string;
}

type Erros = Partial<Record<Campo, string>>;

const VAZIO: Valores = {
  nome: '',
  sobrenome: '',
  nascimento: '',
  celular: '',
  cpf: '',
  email: '',
  emailConfirm: '',
  senha: '',
  senhaConfirm: '',
};

const IDS: Record<Campo, string> = {
  nome: 'cadastro-nome',
  sobrenome: 'cadastro-sobrenome',
  nascimento: 'cadastro-nascimento',
  celular: 'cadastro-celular',
  cpf: 'cadastro-cpf',
  email: 'cadastro-email',
  emailConfirm: 'cadastro-email-confirmacao',
  senha: 'cadastro-senha',
  senhaConfirm: 'cadastro-senha-confirmacao',
};

/** Ordem em que os campos são conferidos e recebem o foco. */
const ORDEM: Campo[] = ['nome', 'sobrenome', 'nascimento', 'celular', 'cpf', 'email', 'emailConfirm', 'senha', 'senhaConfirm'];

/** Campos do formulário que a API pode apontar em `campos` no erro 400. */
const CAMPOS_DA_API: readonly Campo[] = ['nome', 'sobrenome', 'nascimento', 'celular', 'cpf', 'email', 'senha'];

function validar(v: Valores, hoje: Date): Erros {
  const erros: Erros = {};
  const problemaNome = textProblem(v.nome, MAX_LENGTH.nome, 'Informe o nome.');
  if (problemaNome) erros.nome = problemaNome;
  const problemaSobrenome = textProblem(v.sobrenome, MAX_LENGTH.sobrenome, 'Informe o sobrenome.');
  if (problemaSobrenome) erros.sobrenome = problemaSobrenome;
  const problemaNascimento = birthDateProblem(v.nascimento, businessNow(hoje).date);
  if (problemaNascimento) erros.nascimento = problemaNascimento;
  if (!isValidCellphone(v.celular)) erros.celular = 'Informe um celular válido com DDD.';
  if (!isValidCPF(v.cpf)) erros.cpf = 'CPF inválido.';
  const problemaEmail = emailProblem(v.email);
  if (problemaEmail) erros.email = problemaEmail;
  if (!v.emailConfirm.trim()) erros.emailConfirm = 'Confirme o e-mail.';
  else if (normalizeEmail(v.email) !== normalizeEmail(v.emailConfirm)) erros.emailConfirm = 'Os e-mails não são iguais.';
  const problemaSenha = passwordProblem(v.senha);
  if (problemaSenha !== null) erros.senha = problemaSenha;
  if (!v.senhaConfirm) erros.senhaConfirm = 'Confirme a senha.';
  else if (v.senhaConfirm !== v.senha) erros.senhaConfirm = 'As senhas não são iguais.';
  return erros;
}

/** Erros de campo que a API devolveu, só dos campos que existem no formulário. */
function errosDaApi(campos: Record<string, string>): Erros {
  const erros: Erros = {};
  for (const campo of CAMPOS_DA_API) {
    const mensagem = campos[campo];
    if (mensagem) erros[campo] = mensagem;
  }
  return erros;
}

export default function SignUpPage() {
  usePageTitle('Criar conta');
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [hoje] = useState(() => new Date());
  const [valores, setValores] = useState<Valores>(VAZIO);
  const [errors, setErrors] = useState<Erros>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function alterar(campo: Campo, valor: string) {
    setValores((prev) => ({ ...prev, [campo]: valor }));
    setErrors((prev) => ({ ...prev, [campo]: undefined }));
  }

  function atributosErro(campo: Campo) {
    const erro = errors[campo];
    return {
      'aria-invalid': erro ? true : undefined,
      'aria-describedby': erro ? `${IDS[campo]}-erro` : undefined,
    };
  }

  function mensagemErro(campo: Campo) {
    const erro = errors[campo];
    if (!erro) return null;
    return (
      <p className="field__error" id={`${IDS[campo]}-erro`} role="alert">
        {erro}
      </p>
    );
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const erros = validar(valores, hoje);
    const primeiro = ORDEM.find((campo) => erros[campo]);
    if (primeiro) {
      setErrors(erros);
      document.getElementById(IDS[primeiro])?.focus();
      return;
    }
    setEnviando(true);
    setFormError(null);
    try {
      await signUp({
        nome: valores.nome.trim(),
        sobrenome: valores.sobrenome.trim(),
        email: valores.email.trim(),
        celular: valores.celular,
        cpf: valores.cpf,
        nascimento: valores.nascimento,
        senha: valores.senha,
        endereco: null,
      });
      navigate('/minha-conta', { replace: true });
    } catch (err) {
      if (!(err instanceof ApiError)) {
        setFormError('Não foi possível criar a conta agora. Tente novamente.');
      } else if (err.codigo === 'email_em_uso') {
        setErrors({ email: err.mensagem });
        document.getElementById(IDS.email)?.focus();
      } else {
        const erros = errosDaApi(err.campos);
        const primeiro = ORDEM.find((campo) => erros[campo]);
        if (primeiro) {
          setErrors(erros);
          document.getElementById(IDS[primeiro])?.focus();
        } else {
          setFormError(err.mensagem);
        }
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="container section auth">
      <h1 className="section-title">Criar conta</h1>
      <DemoNotice>
        Sua conta fica guardada no servidor da Glam. A senha é guardada com criptografia, nunca em texto, e o CPF é só
        conferido, nunca guardado.
      </DemoNotice>

      <form className="card auth__card" noValidate onSubmit={enviar}>
        {formError && (
          <p className="alert alert--error" role="alert">
            {formError}
          </p>
        )}

        <fieldset className="fieldset">
          <legend>Dados pessoais</legend>

          <div className="auth__row">
            <div className="field">
              <label className="field__label" htmlFor={IDS.nome}>
                Nome
              </label>
              <input
                className="input"
                id={IDS.nome}
                type="text"
                autoComplete="given-name"
                maxLength={MAX_LENGTH.nome}
                value={valores.nome}
                onChange={(e: ChangeEvent<HTMLInputElement>) => alterar('nome', e.target.value)}
                {...atributosErro('nome')}
              />
              {mensagemErro('nome')}
            </div>

            <div className="field">
              <label className="field__label" htmlFor={IDS.sobrenome}>
                Sobrenome
              </label>
              <input
                className="input"
                id={IDS.sobrenome}
                type="text"
                autoComplete="family-name"
                maxLength={MAX_LENGTH.sobrenome}
                value={valores.sobrenome}
                onChange={(e) => alterar('sobrenome', e.target.value)}
                {...atributosErro('sobrenome')}
              />
              {mensagemErro('sobrenome')}
            </div>
          </div>

          <div className="auth__row">
            <div className="field">
              <label className="field__label" htmlFor={IDS.nascimento}>
                Data de nascimento
              </label>
              <input
                className="input"
                id={IDS.nascimento}
                type="date"
                autoComplete="bday"
                max={toISODate(hoje)}
                value={valores.nascimento}
                onChange={(e) => alterar('nascimento', e.target.value)}
                {...atributosErro('nascimento')}
              />
              {mensagemErro('nascimento')}
            </div>

            <div className="field">
              <label className="field__label" htmlFor={IDS.celular}>
                Celular
              </label>
              <input
                className="input"
                id={IDS.celular}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(11) 91234-5678"
                maxLength={15}
                value={valores.celular}
                onChange={(e) => alterar('celular', maskCellphone(e.target.value))}
                {...atributosErro('celular')}
              />
              {mensagemErro('celular')}
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor={IDS.cpf}>
              CPF
            </label>
            <input
              className="input"
              id={IDS.cpf}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000.000.000-00"
              maxLength={14}
              value={valores.cpf}
              onChange={(e) => alterar('cpf', maskCPF(e.target.value))}
              {...atributosErro('cpf')}
            />
            <p className="field__hint">Usado só para conferir o número. Não é guardado.</p>
            {mensagemErro('cpf')}
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend>Dados da conta</legend>

          <div className="field">
            <label className="field__label" htmlFor={IDS.email}>
              E-mail
            </label>
            <input
              className="input"
              id={IDS.email}
              type="email"
              autoComplete="email"
              maxLength={MAX_LENGTH.email}
              value={valores.email}
              onChange={(e) => alterar('email', e.target.value)}
              {...atributosErro('email')}
            />
            {mensagemErro('email')}
          </div>

          <div className="field">
            <label className="field__label" htmlFor={IDS.emailConfirm}>
              Confirmar e-mail
            </label>
            <input
              className="input"
              id={IDS.emailConfirm}
              type="email"
              autoComplete="off"
              maxLength={MAX_LENGTH.email}
              value={valores.emailConfirm}
              onChange={(e) => alterar('emailConfirm', e.target.value)}
              {...atributosErro('emailConfirm')}
            />
            {mensagemErro('emailConfirm')}
          </div>

          <div className="field">
            <label className="field__label" htmlFor={IDS.senha}>
              Senha
            </label>
            <input
              className="input"
              id={IDS.senha}
              type="password"
              autoComplete="new-password"
              maxLength={64}
              value={valores.senha}
              onChange={(e) => alterar('senha', e.target.value)}
              {...atributosErro('senha')}
            />
            <p className="field__hint">Mínimo de 8 caracteres, com letras e números.</p>
            {mensagemErro('senha')}
          </div>

          <div className="field">
            <label className="field__label" htmlFor={IDS.senhaConfirm}>
              Confirmar senha
            </label>
            <input
              className="input"
              id={IDS.senhaConfirm}
              type="password"
              autoComplete="new-password"
              maxLength={64}
              value={valores.senhaConfirm}
              onChange={(e) => alterar('senhaConfirm', e.target.value)}
              {...atributosErro('senhaConfirm')}
            />
            {mensagemErro('senhaConfirm')}
          </div>
        </fieldset>

        <button type="submit" className="btn btn--primary btn--block" disabled={enviando}>
          {enviando ? 'Criando conta...' : 'Criar sua conta'}
        </button>
      </form>

      <p className="auth__links">
        Já tem conta? <Link to="/entrar">Entrar</Link>
      </p>
    </section>
  );
}
