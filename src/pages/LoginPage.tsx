import { useState, type FormEvent } from 'react';
import { Home, LogIn } from 'lucide-react';

export function LoginPage({ busy, error, onSubmit, onHome }: {
  busy: boolean;
  error: string;
  onSubmit: (email: string, password: string) => Promise<void>;
  onHome: () => void;
}) {
  const [email, setEmail] = useState('bibliotecario@bec.cl');
  const [password, setPassword] = useState('biblioteca');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onSubmit(email, password);
  }

  return (
    <main className="login-stage">
      <button className="button login-home" type="button" onClick={onHome}>
        <Home size={16} aria-hidden="true" /> Inicio
      </button>
      <section className="login-card" aria-labelledby="login-heading">
        <p className="eyebrow">Biblioteca Municipal · Estación Central</p>
        <h1 id="login-heading">Acceso de bibliotecario</h1>
        <p className="login-description">Ingresa tus credenciales de demostración para continuar.</p>
        <form className="login-form" onSubmit={submit}>
          <label className="field">
            <span>Perfil</span>
            <select defaultValue="Bibliotecario" aria-label="Perfil" disabled>
              <option>Bibliotecario</option>
            </select>
          </label>
          <label className="field">
            <span>Correo electrónico</span>
            <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="field">
            <span>Contraseña</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error ? <p className="inline-message error-message" role="alert">{error}</p> : null}
          <button className="button button-dark button-wide" type="submit" disabled={busy}>
            <LogIn size={17} aria-hidden="true" /> {busy ? 'Validando…' : 'Ingresar'}
          </button>
          <p className="login-help">Demo: <strong>bibliotecario@bec.cl</strong> · <strong>biblioteca</strong></p>
        </form>
      </section>
    </main>
  );
}
