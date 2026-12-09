import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatPrice } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Loading } from '../components/ui.jsx';

const FAQ = [
  {
    q: 'Le paiement est-il déjà actif ?',
    a: 'L’infrastructure d’abonnement est prête et votre demande est enregistrée en base. L’encaissement par carte bancaire sera activé très prochainement : votre accès Premium démarrera à la confirmation du paiement.',
  },
  {
    q: 'Que se passe-t-il si je reste en gratuit ?',
    a: 'Vous conservez l’accès permanent aux quatre parcours gratuits (Python, HTML, CSS, JavaScript), aux quiz et au suivi de progression.',
  },
  {
    q: 'Puis-je arrêter mon abonnement ?',
    a: 'Oui. Depuis cette page ou votre espace membre, vous pouvez annuler à tout moment. L’accès Premium reste actif jusqu’à la fin de la période en cours.',
  },
  {
    q: 'Les cours sont-ils adaptés aux débutants ?',
    a: 'Chaque parcours indique son niveau. Les parcours Débutant ne supposent aucune connaissance préalable et commencent par l’installation des outils.',
  },
];

export default function Premium() {
  const { user, premium, subscription, apply } = useAuth();
  const [state, setState] = useState({ loading: true, error: null, plans: [] });
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const payload = await api.plans();
        if (alive) setState({ loading: false, error: null, plans: payload.plans ?? [] });
      } catch (err) {
        if (alive) setState({ loading: false, error: err.message, plans: [] });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function subscribe(planCode) {
    setError(null);
    setNotice(null);
    setBusy(planCode);
    try {
      const payload = await api.subscribe(planCode);
      setNotice(payload.message);
      await apply({ subscription: payload.subscription });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    setError(null);
    setNotice(null);
    setBusy('cancel');
    try {
      const payload = await api.cancelSubscription();
      setNotice(payload.message || 'Votre abonnement a été annulé.');
      await apply({ subscription: payload.subscription });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  if (state.loading) return <Loading label="Chargement des offres…" />;

  const status = subscription?.status;

  return (
    <div>
      <section className="premium-hero">
        <div className="container">
          <span className="eyebrow">NOX Premium</span>
          <h1>Apprenez sans limite.</h1>
          <p className="lead">
            L’accès complet aux huit parcours : programmation, création de jeux Roblox et Unreal Engine, design
            graphique et 3D. Exercices, quiz et suivi de progression inclus.
          </p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <span className="badge badge-premium">7 jours satisfait ou remboursé</span>
            <span className="badge badge-soft">Sans engagement</span>
            <span className="badge badge-soft">Paiement sécurisé</span>
          </div>
        </div>
      </section>

      <div className="container" style={{ paddingBottom: 80 }}>
        {premium ? (
          <div className="panel" style={{ maxWidth: 620, margin: '0 auto 32px', textAlign: 'center' }}>
            <span className="badge badge-premium" style={{ marginBottom: 12 }}>
              Premium actif
            </span>
            <h2>Votre accès Premium est actif</h2>
            <p className="small" style={{ marginTop: 8 }}>
              {subscription?.planName ? `${subscription.planName} · ${formatPrice(subscription.priceCents)} / ${subscription.period}` : ''}
              {subscription?.renewsAt ? ` · prochain renouvellement le ${formatDate(subscription.renewsAt)}` : ''}
            </p>
            <div className="row" style={{ justifyContent: 'center', marginTop: 18 }}>
              <Link className="btn btn-primary" to="/cours">
                Explorer les parcours
              </Link>
              <button className="btn btn-outline" type="button" onClick={cancel} disabled={busy === 'cancel'}>
                {busy === 'cancel' ? 'Annulation…' : 'Annuler l’abonnement'}
              </button>
            </div>
          </div>
        ) : null}

        <Alert kind="error">{error}</Alert>
        {notice ? (
          <div className="alert alert-success" role="status" style={{ marginBottom: 24 }}>
            {notice}
          </div>
        ) : null}

        {!premium && status === 'pending' ? (
          <div className="alert alert-info" role="status" style={{ marginBottom: 24 }}>
            Votre demande d’abonnement <strong>{subscription.planName}</strong> est enregistrée. Le paiement sécurisé
            sera activé prochainement — vous n’avez rien d’autre à faire.
          </div>
        ) : null}

        {state.error ? <div className="alert alert-error">{state.error}</div> : null}

        <div className="plan-grid">
          {state.plans.map((plan) => (
            <div className={`plan-card${plan.highlight ? ' highlight' : ''}`} key={plan.code}>
              {plan.highlight ? <span className="plan-flag">Le plus choisi</span> : null}
              <div>
                <h3>{plan.name}</h3>
                <p className="small" style={{ marginTop: 6 }}>
                  {plan.tagline}
                </p>
              </div>
              <div className="plan-price">
                {formatPrice(plan.priceCents)}
                <span>/ {plan.period}</span>
              </div>
              <ul className="plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <span aria-hidden="true">✓</span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              {premium ? (
                <button className="btn btn-outline btn-block" type="button" disabled>
                  Abonnement actif
                </button>
              ) : !user ? (
                <Link className="btn btn-primary btn-block" to={`/inscription?plan=${plan.code}`}>
                  Créer un compte
                </Link>
              ) : (
                <button
                  className={`btn ${plan.highlight ? 'btn-primary' : 'btn-dark'} btn-block`}
                  type="button"
                  onClick={() => subscribe(plan.code)}
                  disabled={busy !== null}
                >
                  {busy === plan.code ? 'Enregistrement…' : 'Choisir cette offre'}
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="premium-compare">
          <div className="panel">
            <div className="panel-head">
              <h2>Gratuit</h2>
              <span className="badge badge-free">0 €</span>
            </div>
            <ul className="plan-features">
              <li>
                <span aria-hidden="true">✓</span>
                <span>Python, HTML, CSS et JavaScript</span>
              </li>
              <li>
                <span aria-hidden="true">✓</span>
                <span>Quiz et exercices corrigés</span>
              </li>
              <li>
                <span aria-hidden="true">✓</span>
                <span>Suivi de progression et tableau de bord</span>
              </li>
              <li>
                <span aria-hidden="true">—</span>
                <span className="muted">Parcours Roblox, Unreal Engine, design et 3D</span>
              </li>
            </ul>
          </div>
          <div className="panel">
            <div className="panel-head">
              <h2>Premium</h2>
              <span className="badge badge-premium">Accès complet</span>
            </div>
            <ul className="plan-features">
              <li>
                <span aria-hidden="true">✓</span>
                <span>Les 8 parcours et toutes les leçons</span>
              </li>
              <li>
                <span aria-hidden="true">✓</span>
                <span>Création de jeux Roblox et Unreal Engine</span>
              </li>
              <li>
                <span aria-hidden="true">✓</span>
                <span>Design graphique et 3D</span>
              </li>
              <li>
                <span aria-hidden="true">✓</span>
                <span>Nouvelles leçons et ateliers en priorité</span>
              </li>
            </ul>
          </div>
        </div>

        <section className="faq">
          <h2>Questions fréquentes</h2>
          <div className="faq-list">
            {FAQ.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
