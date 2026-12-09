import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatPrice } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Loading, Monogram, ProgressBar } from '../components/ui.jsx';

function Stat({ label, value, suffix }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className="value">
        {value}
        {suffix ? <span>{suffix}</span> : null}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: null, data: null });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const payload = await api.dashboard();
        if (alive) setState({ loading: false, error: null, data: payload });
      } catch (error) {
        if (alive) setState({ loading: false, error: error.message, data: null });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (state.loading) return <Loading label="Préparation de votre tableau de bord…" />;
  if (state.error) {
    return (
      <div className="container page">
        <div className="alert alert-error">{state.error}</div>
      </div>
    );
  }

  const { stats, courses, activity, nextLesson, subscription } = state.data;
  const active = courses.filter((course) => course.started && course.percent < 100);
  const firstName = (user?.name || '').split(' ')[0] || 'vous';
  const globalPercent = stats.lessonsTotal ? Math.round((stats.lessonsCompleted / stats.lessonsTotal) * 100) : 0;

  return (
    <div className="container page">
      <header className="dash-head">
        <div>
          <span className="eyebrow">Espace membre</span>
          <h1>Bonjour {firstName}.</h1>
          <p className="lead">
            {stats.lessonsCompleted === 0
              ? 'Votre parcours commence ici : choisissez une leçon et lancez-vous.'
              : `${stats.lessonsCompleted} leçon${stats.lessonsCompleted > 1 ? 's' : ''} validée${
                  stats.lessonsCompleted > 1 ? 's' : ''
                } sur ${stats.lessonsTotal}. Continuez sur votre lancée.`}
          </p>
        </div>
        <div className="row">
          {state.data.premium ? (
            <span className="badge badge-premium">Premium actif</span>
          ) : (
            <Link className="btn btn-primary" to="/premium">
              Passer Premium
            </Link>
          )}
        </div>
      </header>

      <section className="stat-grid">
        <Stat label="Leçons terminées" value={stats.lessonsCompleted} suffix={`/${stats.lessonsTotal}`} />
        <Stat label="Progression globale" value={globalPercent} suffix="%" />
        <Stat label="Temps d’apprentissage" value={Math.round(stats.minutesLearned / 60)} suffix=" h" />
        <Stat label="Moyenne aux quiz" value={stats.quizAverage} suffix="%" />
        <Stat label="Série en cours" value={stats.streak} suffix=" j" />
      </section>

      <div className="dash-grid">
        <div>
          {nextLesson ? (
            <div className="continue-card">
              <div>
                <span className="eyebrow">Reprendre maintenant</span>
                <h2>{nextLesson.lessonTitle}</h2>
                <p className="small">{nextLesson.courseTitle}</p>
              </div>
              <Link className="btn btn-light" to={`/lecons/${nextLesson.lessonId}`}>
                Continuer la leçon →
              </Link>
            </div>
          ) : (
            <div className="continue-card">
              <div>
                <span className="eyebrow">Catalogue</span>
                <h2>Tous vos parcours sont terminés</h2>
                <p className="small">Explorez un nouveau cours pour continuer à progresser.</p>
              </div>
              <Link className="btn btn-light" to="/cours">
                Voir les cours
              </Link>
            </div>
          )}

          <div className="panel" style={{ marginTop: 22 }}>
            <div className="panel-head">
              <h2>Mes cours en cours</h2>
              <Link className="small" to="/cours">
                Tout le catalogue →
              </Link>
            </div>
            {active.length === 0 ? (
              <div className="empty">
                Aucun cours démarré.{' '}
                <Link to="/cours">Choisissez votre premier parcours</Link> pour voir votre progression ici.
              </div>
            ) : (
              <ul className="mini-courses">
                {active.map((course) => (
                  <li key={course.id}>
                    <Link to={`/cours/${course.slug}`} className="mini-course">
                      <Monogram text={course.monogram} accent={course.accent} small />
                      <div className="info">
                        <div className="row between">
                          <strong>{course.title}</strong>
                          <span className="small">
                            {course.completedCount}/{course.lessonCount}
                          </span>
                        </div>
                        <ProgressBar value={course.percent} />
                      </div>
                      <span className="small">{course.percent}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <aside>
          <div className="panel">
            <div className="panel-head">
              <h2>Activité récente</h2>
            </div>
            {activity.length === 0 ? (
              <div className="empty">Vos leçons terminées apparaîtront ici.</div>
            ) : (
              <ul className="activity">
                {activity.map((item, index) => (
                  <li key={`${item.lessonTitle}-${index}`}>
                    <Monogram text={item.monogram} accent={item.accent} small />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ display: 'block', fontSize: 14 }}>{item.lessonTitle}</strong>
                      <span className="small">
                        {item.courseTitle} · {formatDate(item.completedAt)}
                      </span>
                    </div>
                    {item.quizTotal ? (
                      <span className="badge badge-soft">
                        {item.quizScore}/{item.quizTotal}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="panel" style={{ marginTop: 22 }}>
            <div className="panel-head">
              <h2>Abonnement</h2>
            </div>
            {state.data.premium ? (
              <div className="stack">
                <span className="badge badge-premium">Premium actif</span>
                <p className="small">
                  {subscription?.planName ? `${subscription.planName} · ` : ''}
                  {subscription?.renewsAt ? `renouvellement le ${formatDate(subscription.renewsAt)}` : 'Accès complet'}
                </p>
                <Link className="btn btn-outline btn-sm" to="/premium">
                  Gérer mon abonnement
                </Link>
              </div>
            ) : subscription && subscription.status === 'pending' ? (
              <div className="stack">
                <span className="badge badge-soft">Demande enregistrée</span>
                <p className="small">
                  {subscription.planName} — {formatPrice(subscription.priceCents)} / {subscription.period}. Le paiement
                  sécurisé sera activé prochainement.
                </p>
                <Link className="btn btn-outline btn-sm" to="/premium">
                  Voir l’offre Premium
                </Link>
              </div>
            ) : (
              <div className="stack">
                <p className="small">
                  Accès gratuit actif. Passez Premium pour débloquer les parcours Roblox, Unreal Engine, design et 3D.
                </p>
                <Link className="btn btn-primary btn-sm" to="/premium">
                  Découvrir Premium
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
