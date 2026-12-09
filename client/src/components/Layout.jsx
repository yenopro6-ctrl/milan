import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Avatar, ScrollToTop } from './ui.jsx';

const LINKS = [
  { to: '/cours', label: 'Cours' },
  { to: '/premium', label: 'Premium' },
];

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="NOX ACADEMY — accueil">
      <span className="brand-mark">N</span>
      <span className="brand-text">
        <strong>NOX</strong>
        <span>Academy</span>
      </span>
    </Link>
  );
}

export default function Layout() {
  const { user, premium, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const links = user ? [...LINKS, { to: '/tableau-de-bord', label: 'Tableau de bord' }] : LINKS;

  async function handleLogout() {
    await logout();
    setOpen(false);
    navigate('/');
  }

  return (
    <>
      <ScrollToTop />
      <header className="nav">
        <div className="container nav-inner">
          <Brand />
          <nav className="nav-links" aria-label="Navigation principale">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="nav-actions">
            {user ? (
              <>
                {premium ? <span className="badge badge-premium">Premium</span> : null}
                <Link className="nav-user" to="/profil">
                  <Avatar name={user.name} color={user.avatarColor} />
                  <span>{user.name.split(' ')[0]}</span>
                </Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <Link className="btn btn-ghost btn-sm" to="/connexion">
                  Se connecter
                </Link>
                <Link className="btn btn-primary btn-sm" to="/inscription">
                  Commencer gratuitement
                </Link>
              </>
            )}
          </div>
          <button
            type="button"
            className={`nav-burger${open ? ' open' : ''}`}
            aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>

      <div className={`mobile-menu${open ? ' open' : ''}`}>
        <div className="container">
          <nav aria-label="Navigation mobile">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
            {user ? (
              <>
                <NavLink to="/profil" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                  Mon profil
                </NavLink>
                <button type="button" className="btn btn-outline" onClick={handleLogout}>
                  Se déconnecter
                </button>
              </>
            ) : (
              <>
                <NavLink to="/connexion" className="nav-link">
                  Se connecter
                </NavLink>
                <Link className="btn btn-primary" to="/inscription">
                  Créer mon compte
                </Link>
              </>
            )}
          </nav>
        </div>
      </div>

      <main>
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <Brand />
              <p className="small" style={{ marginTop: 16, maxWidth: '30ch' }}>
                La plateforme premium pour apprendre le code, créer des jeux et maîtriser le design 3D.
              </p>
            </div>
            <div>
              <h4>Plateforme</h4>
              <ul>
                <li>
                  <Link to="/cours">Tous les cours</Link>
                </li>
                <li>
                  <Link to="/premium">Abonnement Premium</Link>
                </li>
                <li>
                  <Link to={user ? '/tableau-de-bord' : '/inscription'}>
                    {user ? 'Tableau de bord' : 'Créer un compte'}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>Parcours</h4>
              <ul>
                <li>
                  <Link to="/cours/python">Python</Link>
                </li>
                <li>
                  <Link to="/cours/html-css">HTML &amp; CSS</Link>
                </li>
                <li>
                  <Link to="/cours/javascript">JavaScript</Link>
                </li>
                <li>
                  <Link to="/cours/roblox">Roblox Studio</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>Compte</h4>
              <ul>
                <li>
                  <Link to="/connexion">Connexion</Link>
                </li>
                <li>
                  <Link to="/inscription">Inscription</Link>
                </li>
                <li>
                  <Link to={user ? '/profil' : '/connexion'}>Profil</Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} NOX ACADEMY. Tous droits réservés.</span>
            <span>Apprendre en profondeur, pas en surface.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
