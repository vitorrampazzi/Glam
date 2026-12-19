import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { DemoNotice } from '../components/DemoNotice';
import { avisoDaNavegacao } from '../components/Layout';
import { usePageTitle } from '../components/PageTitle';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { isValidEmail } from '../lib/validation';
import './AuthPages.css';

/** Aceita só caminhos internos do próprio site; qualquer outra coisa vai para a minha conta. */
function destinoSeguro(voltar: string | null): string {
  const padrao = '/minha-conta';
  if (voltar === null) return padrao;
  // eslint-disable-next-line no-control-regex -- bloqueia caracteres de controle (tabulação, quebra de linha etc.)
  if (/[\u0000-\u001F\u007F]/.test(voltar) || !voltar.startsWith('/')) return padrao;
  try {
    const url = new URL(voltar, window.location.origin);
    const destino = url.pathname + url.search + url.hash;
    // Depois de resolver "." e "..", "//site" ou "/\site" no começo seria lido como outro site.
    if (url.origin === window.location.origin && /^\/(?![/\\])/.test(destino)) return destino;
  } catch {
    // Endereço malformado: cai no padrão abaixo.
  }
  return padrao;
}

export default function LoginPage() {
  usePageTitle('Entrar');
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const voltar = params.get('voltar');
  // O Layout já mostra o aviso da navegação (ex.: sessão expirada); não repete "Entre para continuar."
  const temAviso = avisoDaNavegacao(location.state) !== null;
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erroEmail, setErroEmail] = useState<string | null>(null);
  const [erroSenha, setErroSenha] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const novoErroEmail = isValidEmail(email) ? null : 'Informe um e-mail válido.';
    const novoErroSenha = senha === '' ? 'Informe a senha.' : null;
    setErroEmail(novoErroEmail);
    setErroSenha(novoErroSenha);
    if (novoErroEmail || novoErroSenha) {
      document.getElementById(novoErroEmail ? 'login-email' : 'login-senha')?.focus();
      return;
    }

    setEnviando(true);
    setFormError(null);
    try {
      await signIn(email.trim(), senha);
      await navigate(destinoSeguro(voltar), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.mensagem);
        if (err.campos.email) setErroEmail(err.campos.email);
        if (err.campos.senha) setErroSenha(err.campos.senha);
      } else {
        setFormError('Não foi possível entrar agora. Tente novamente.');
      }
      setSenha('');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="container section auth">
      <h1 className="section-title">Faça seu login</h1>
      {voltar && !temAviso && <p className="alert alert--info">Entre para continuar.</p>}
      <DemoNotice>
        Sua conta e seus agendamentos ficam guardados no servidor da Glam. Os profissionais são fictícios e não recebem
        pedidos.
      </DemoNotice>

      <form className="card auth__card" noValidate onSubmit={enviar}>
        {formError && (
          <p className="alert alert--error" role="alert">
            {formError}
          </p>
        )}

        <div className="field">
          <label className="field__label" htmlFor="login-email">
            E-mail
          </label>
          <input
            className="input"
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErroEmail(null);
            }}
            aria-invalid={erroEmail ? true : undefined}
            aria-describedby={erroEmail ? 'login-email-erro' : undefined}
          />
          {erroEmail && (
            <p className="field__error" id="login-email-erro" role="alert">
              {erroEmail}
            </p>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="login-senha">
            Senha
          </label>
          <input
            className="input"
            id="login-senha"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => {
              setSenha(e.target.value);
              setErroSenha(null);
            }}
            aria-invalid={erroSenha ? true : undefined}
            aria-describedby={erroSenha ? 'login-senha-erro' : undefined}
          />
          {erroSenha && (
            <p className="field__error" id="login-senha-erro" role="alert">
              {erroSenha}
            </p>
          )}
        </div>

        <button type="submit" className="btn btn--primary btn--block" disabled={enviando}>
          {enviando ? 'Entrando...' : 'Fazer login'}
        </button>
      </form>

      <p className="auth__links">
        Ainda não tem conta? <Link to="/criar-conta">Criar conta</Link>
      </p>
    </section>
  );
}
