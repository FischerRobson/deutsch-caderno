import { login } from '../auth'

export function LoginScreen({ error }: { error: string | null }) {
  return (
    <div className="login">
      <div className="flag-strip" aria-hidden="true" />
      <div className="login-card">
        <span className="login-title">Deutsch</span>
        <span className="login-sub">Caderno de estudos de alemão</span>
        {error && <p className="error-text">{error}</p>}
        <button type="button" className="button primary login-button" onClick={() => login()}>
          Entrar
        </button>
      </div>
    </div>
  )
}
