import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import AuthShell, { AuthSwitch, PasswordField } from '../components/AuthShell.jsx';
import { Alert } from '../components/ui.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    if (form.password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/tableau-de-bord', { replace: true });
    } catch (err) {
      setError(err.message || 'Inscription impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Créez votre compte."
      subtitle="Accès immédiat aux quatre parcours gratuits. Aucune carte bancaire requise."
      asideTitle="Un compte, toute votre progression."
      asideText="Vos cours, vos scores de quiz et vos prochaines leçons réunis dans un espace membre personnel."
      footer={<AuthSwitch text="Déjà inscrit ?" linkText="Se connecter" to="/connexion" />}
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <Alert kind="error">{error}</Alert>

        <div className="field">
          <label htmlFor="name">Nom complet</label>
          <input
            id="name"
            className="input"
            type="text"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            autoComplete="name"
            placeholder="Alex Martin"
            minLength={2}
            maxLength={60}
            required
          />
        </div>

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
          autoComplete="new-password"
          hint="8 caractères minimum, avec au moins une lettre et un chiffre."
        />

        <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={busy}>
          {busy ? 'Création du compte…' : 'Créer mon compte'}
        </button>

        <p className="small" style={{ textAlign: 'center', lineHeight: 1.5 }}>
          Mot de passe protégé par hachage scrypt, sessions sécurisées. En créant un compte, vous acceptez nos
          conditions d’utilisation.
        </p>
      </form>
    </AuthShell>
  );
}
