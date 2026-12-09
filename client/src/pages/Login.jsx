import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import AuthShell, { AuthSwitch, PasswordField } from '../components/AuthShell.jsx';
import { Alert } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const next = params.get('next');

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate(next && next.startsWith('/') ? next : '/tableau-de-bord', { replace: true });
    } catch (err) {
      setError(err.message || 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Bon retour."
      subtitle="Connectez-vous pour reprendre vos parcours là où vous les avez laissés."
      asideTitle="Reprendre là où vous vous êtes arrêté."
      asideText="Votre progression, vos scores de quiz et votre historique vous attendent."
      footer={<AuthSwitch text="Pas encore de compte ?" linkText="Créer un compte" to="/inscription" />}
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <Alert kind="error">{error}</Alert>

        <div className="field">
          <label htmlFor="email">Adresse e-mail</label>
          <input
            id="email"
            className="input"
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            autoComplete="email"
            placeholder="vous@exemple.com"
            required
          />
        </div>

        <PasswordField
          id="password"
          label="Mot de passe"
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
        />

        <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={busy}>
          {busy ? 'Connexion…' : 'Se connecter'}
        </button>

        <p className="small" style={{ textAlign: 'center' }}>
          <Link to="/inscription">Créer un compte gratuitement</Link>
        </p>
      </form>
    </AuthShell>
  );
}
