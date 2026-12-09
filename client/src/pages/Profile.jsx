import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, formatDate, formatPrice } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Avatar } from '../components/ui.jsx';

const LEVELS = ['Débutant', 'Intermédiaire', 'Avancé'];
const COLORS = ['#0a0a0b', '#1d4ed8', '#0f766e', '#7c3aed', '#b45309', '#be123c', '#334155'];

export default function Profile() {
  const { user, premium, subscription, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: user?.name ?? '',
    bio: user?.bio ?? '',
    goal: user?.goal ?? '',
    level: user?.level ?? 'Débutant',
    avatarColor: user?.avatarColor ?? '#0a0a0b',
  });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);
  const [profileError, setProfileError] = useState(null);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState(null);
  const [passwordError, setPasswordError] = useState(null);

  async function saveProfile(event) {
    event.preventDefault();
    setProfileError(null);
    setProfileMessage(null);
    setProfileBusy(true);
    try {
      await api.updateProfile(form);
      await refresh();
      setProfileMessage('Profil mis à jour.');
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setProfileBusy(false);
    }
  }

  async function savePassword(event) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordMessage(null);
    if (passwords.newPassword !== passwords.confirm) {
      setPasswordError('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    setPasswordBusy(true);
    try {
      await api.changePassword(passwords.currentPassword, passwords.newPassword);
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      setPasswordMessage('Mot de passe modifié. Vos autres sessions ont été déconnectées.');
    } catch (error) {
      setPasswordError(error.message);
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/', { replace: true });
  }

  return (
    <div className="container page">
      <header className="dash-head">
        <div className="row" style={{ gap: 18 }}>
          <Avatar name={user?.name} color={form.avatarColor} large />
          <div>
            <h1 style={{ fontSize: '2rem' }}>{user?.name}</h1>
            <p className="small">
              {user?.email} · Membre depuis {formatDate(user?.createdAt)}
            </p>
          </div>
        </div>
        <div className="row">
          {premium ? <span className="badge badge-premium">Premium</span> : <span className="badge badge-free">Gratuit</span>}
          <button className="btn btn-outline btn-sm" type="button" onClick={handleLogout}>
            Se déconnecter
          </button>
        </div>
      </header>

      <div className="profile-grid">
        <form className="panel form" onSubmit={saveProfile}>
          <div className="panel-head">
            <h2>Informations personnelles</h2>
          </div>

          <Alert kind="error">{profileError}</Alert>
          {profileMessage ? (
            <div className="alert alert-success" role="status">
              {profileMessage}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="name">Nom complet</label>
            <input
              id="name"
              className="input"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              minLength={2}
              maxLength={60}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="email">Adresse e-mail</label>
            <input id="email" className="input" value={user?.email ?? ''} disabled />
            <span className="hint">L’adresse e-mail est utilisée pour la connexion et ne peut pas être modifiée ici.</span>
          </div>

          <div className="field">
            <label htmlFor="bio">Présentation</label>
            <textarea
              id="bio"
              className="input"
              rows={3}
              maxLength={280}
              value={form.bio}
              onChange={(event) => setForm({ ...form, bio: event.target.value })}
              placeholder="Quelques mots sur votre parcours et vos objectifs."
            />
            <span className="hint">{280 - form.bio.length} caractères restants.</span>
          </div>

          <div className="field">
            <label htmlFor="goal">Objectif d’apprentissage</label>
            <input
              id="goal"
              className="input"
              maxLength={120}
              value={form.goal}
              onChange={(event) => setForm({ ...form, goal: event.target.value })}
              placeholder="Ex. créer mon premier jeu Roblox"
            />
          </div>

          <div className="field">
            <label>Niveau actuel</label>
            <div className="row">
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`chip${form.level === level ? ' active' : ''}`}
                  onClick={() => setForm({ ...form, level })}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Couleur de l’avatar</label>
            <div className="row">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Couleur ${color}`}
                  onClick={() => setForm({ ...form, avatarColor: color })}
                  className={`swatch${form.avatarColor === color ? ' active' : ''}`}
                  style={{ background: color }}
                />
              ))}
            </div>
          </div>

          <button className="btn btn-primary" type="submit" disabled={profileBusy}>
            {profileBusy ? 'Enregistrement…' : 'Enregistrer les modifications'}
          </button>
        </form>

        <div>
          <div className="panel">
            <div className="panel-head">
              <h2>Abonnement</h2>
            </div>
            {premium ? (
              <div className="stack">
                <span className="badge badge-premium">Premium actif</span>
                <p className="small">
                  {subscription?.planName ? `${subscription.planName} · ` : ''}
                  {subscription?.renewsAt ? `renouvellement le ${formatDate(subscription.renewsAt)}` : 'Accès complet aux parcours'}
                </p>
                <Link className="btn btn-outline btn-sm" to="/premium">
                  Gérer mon abonnement
                </Link>
              </div>
            ) : subscription && subscription.status === 'pending' ? (
              <div className="stack">
                <span className="badge badge-soft">Demande enregistrée</span>
                <p className="small">
                  {subscription.planName} — {formatPrice(subscription.priceCents)} / {subscription.period}. Paiement
                  sécurisé en cours d’activation.
                </p>
                <Link className="btn btn-outline btn-sm" to="/premium">
                  Voir mon offre
                </Link>
              </div>
            ) : (
              <div className="stack">
                <p className="small">Accès gratuit. Passez Premium pour débloquer les 8 parcours.</p>
                <Link className="btn btn-primary btn-sm" to="/premium">
                  Découvrir Premium
                </Link>
              </div>
            )}
          </div>

          <form className="panel form" style={{ marginTop: 22 }} onSubmit={savePassword}>
            <div className="panel-head">
              <h2>Sécurité</h2>
            </div>

            <Alert kind="error">{passwordError}</Alert>
            {passwordMessage ? (
              <div className="alert alert-success" role="status">
                {passwordMessage}
              </div>
            ) : null}

            <div className="field">
              <label htmlFor="currentPassword">Mot de passe actuel</label>
              <input
                id="currentPassword"
                className="input"
                type="password"
                autoComplete="current-password"
                value={passwords.currentPassword}
                onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="newPassword">Nouveau mot de passe</label>
              <input
                id="newPassword"
                className="input"
                type="password"
                autoComplete="new-password"
                value={passwords.newPassword}
                onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}
                minLength={8}
                required
              />
              <span className="hint">8 caractères minimum, avec au moins une lettre et un chiffre.</span>
            </div>

            <div className="field">
              <label htmlFor="confirm">Confirmer le nouveau mot de passe</label>
              <input
                id="confirm"
                className="input"
                type="password"
                autoComplete="new-password"
                value={passwords.confirm}
                onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })}
                required
              />
            </div>

            <button className="btn btn-dark" type="submit" disabled={passwordBusy}>
              {passwordBusy ? 'Modification…' : 'Modifier le mot de passe'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
