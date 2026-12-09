import { Link, Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { initials } from '../api.js';

export function Monogram({ text, accent = '#0a0a0b', small = false }) {
  return (
    <div
      className="monogram"
      style={{ background: accent, width: small ? 40 : undefined, height: small ? 40 : undefined }}
      aria-hidden="true"
    >
      {text}
    </div>
  );
}

export function Badge({ premium, children }) {
  if (children) {
    return <span className={premium ? 'badge badge-premium' : 'badge badge-free'}>{children}</span>;
  }
  return premium ? (
    <span className="badge badge-premium">Premium</span>
  ) : (
    <span className="badge badge-free">Gratuit</span>
  );
}

export function ProgressBar({ value = 0, large = false }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={`progress${large ? ' progress-lg' : ''}`} role="progressbar" aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${safe}%` }} />
    </div>
  );
}

export function Avatar({ name = '', color = '#0a0a0b', large = false }) {
  return (
    <span className={`avatar${large ? ' avatar-lg' : ''}`} style={{ background: color }} aria-hidden="true">
      {initials(name) || 'N'}
    </span>
  );
}

export function Alert({ kind = 'error', children }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
    </div>
  );
}

export function Loading({ label = 'Chargement…' }) {
  return (
    <div className="loading-screen">
      <div>
        <div className="spinner" />
        {label}
      </div>
    </div>
  );
}

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to={`/connexion?next=${encodeURIComponent(location.pathname)}`} replace />;
  return children;
}

export function NotFound() {
  return (
    <div className="container page" style={{ textAlign: 'center' }}>
      <span className="eyebrow">Erreur 404</span>
      <h1 style={{ fontSize: '2.4rem', margin: '18px 0 12px' }}>Cette page n’existe pas.</h1>
      <p className="lead" style={{ maxWidth: 460, margin: '0 auto 28px' }}>
        Le lien est peut-être obsolète. Retournez à l’accueil ou explorez nos parcours.
      </p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Link className="btn btn-primary" to="/">
          Retour à l’accueil
        </Link>
        <Link className="btn btn-outline" to="/cours">
          Voir les cours
        </Link>
      </div>
    </div>
  );
}

export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, [pathname]);
  return null;
}

export function useToast() {
  const [message, setMessage] = useState(null);
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), 3600);
    return () => clearTimeout(timer);
  }, [message]);
  const node = message ? (
    <div className="toast" role="status">
      {message}
    </div>
  ) : null;
  return [node, setMessage];
}
