import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Badge, Loading, Monogram, ProgressBar } from '../components/ui.jsx';

export default function CourseDetail() {
  const { slug } = useParams();
  const { user, premium } = useAuth();
  const [state, setState] = useState({ loading: true, error: null, data: null });

  useEffect(() => {
    let alive = true;
    setState({ loading: true, error: null, data: null });
    (async () => {
      try {
        const payload = await api.course(slug);
        if (alive) setState({ loading: false, error: null, data: payload });
      } catch (error) {
        if (alive) setState({ loading: false, error: error.message, data: null });
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  if (state.loading) return <Loading label="Chargement du cours…" />;

  if (state.error) {
    return (
      <div className="container page">
        <div className="alert alert-error">{state.error}</div>
        <Link className="btn btn-outline" to="/cours" style={{ marginTop: 16 }}>
          Retour au catalogue
        </Link>
      </div>
    );
  }

  const { course, lessons, unlocked } = state.data;
  const done = lessons.filter((lesson) => lesson.completed).length;
  const nextLesson = lessons.find((lesson) => !lesson.completed && !lesson.locked) ?? lessons.find((l) => !l.locked);

  return (
    <>
      <section className="course-hero">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/cours">Catalogue</Link>
            <span aria-hidden="true">/</span>
            <span>{course.category}</span>
          </div>

          <div className="course-hero-grid">
            <div>
              <div className="row">
                <Monogram text={course.monogram} accent={course.accent} />
                <Badge premium={course.isPremium} />
                <span className="badge badge-free">{course.level}</span>
              </div>
              <h1>{course.title}</h1>
              <p className="lead">{course.description}</p>

              <div className="course-facts">
                <div className="fact">
                  <div className="k">Leçons</div>
                  <div className="v">{course.lessonCount}</div>
                </div>
                <div className="fact">
                  <div className="k">Durée estimée</div>
                  <div className="v">{course.hours} h</div>
                </div>
                <div className="fact">
                  <div className="k">Niveau</div>
                  <div className="v">{course.level}</div>
                </div>
                <div className="fact">
                  <div className="k">Accès</div>
                  <div className="v">{course.isPremium ? 'Premium' : 'Gratuit'}</div>
                </div>
              </div>
            </div>

            <div className="progress-panel">
              {user ? (
                <>
                  <div className="row between">
                    <span className="small">Votre progression</span>
                    <span className="small">
                      {done}/{lessons.length} leçons
                    </span>
                  </div>
                  <div className="big">{course.percent}%</div>
                  <ProgressBar value={course.percent} large />
                  <div style={{ marginTop: 20 }}>
                    {nextLesson ? (
                      <Link className="btn btn-primary btn-block" to={`/lecons/${nextLesson.id}`}>
                        {done ? 'Continuer le cours' : 'Commencer le cours'}
                      </Link>
                    ) : (
                      <Link className="btn btn-outline btn-block" to="/tableau-de-bord">
                        Cours terminé — voir mon bilan
                      </Link>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="small">Accès au cours</div>
                  <div className="big">{course.isPremium ? 'Premium' : 'Gratuit'}</div>
                  <p className="small" style={{ marginTop: 6 }}>
                    {course.isPremium
                      ? 'Ce parcours est inclus dans l’abonnement Premium. La première leçon reste consultable.'
                      : 'Créez un compte gratuit pour suivre votre progression et valider les quiz.'}
                  </p>
                  <div style={{ marginTop: 18 }}>
                    <Link className="btn btn-primary btn-block" to="/inscription">
                      Créer un compte gratuit
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="container page" style={{ paddingTop: 40 }}>
        {course.isPremium && !premium ? (
          <div className="locked-panel" style={{ marginBottom: 28 }}>
            <span className="badge badge-premium" style={{ marginBottom: 14 }}>
              Premium
            </span>
            <h2>Ce parcours fait partie de l’offre Premium</h2>
            <p>
              Débloquez l’intégralité des leçons, quiz et ateliers de ce cours — ainsi que les six autres parcours
              avancés — avec l’abonnement Premium.
            </p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link className="btn btn-primary" to="/premium">
                Découvrir Premium
              </Link>
              {!user ? (
                <Link className="btn btn-outline" to="/inscription">
                  Créer un compte
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="panel">
          <div className="panel-head">
            <h2>Programme du cours</h2>
            <span className="small">
              {lessons.length} leçons · {course.hours} h de contenu
            </span>
          </div>
          <ul className="lesson-list">
            {lessons.map((lesson) => {
              const content = (
                <>
                  <span className="lesson-num">
                    {lesson.completed ? (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <path d="M5 12l4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      String(lesson.position).padStart(2, '0')
                    )}
                  </span>
                  <span className="info">
                    <strong>{lesson.title}</strong>
                    <span>{lesson.summary}</span>
                  </span>
                  <span className="right">
                    {lesson.isPreview && lesson.locked ? <span className="badge badge-soft">Aperçu</span> : null}
                    {lesson.locked ? (
                      <span className="badge badge-free">Premium</span>
                    ) : lesson.completed ? (
                      <span className="badge badge-success">Terminé</span>
                    ) : null}
                    <span className="duration">{lesson.durationMin} min</span>
                    <span aria-hidden="true">{lesson.locked ? '🔒' : '→'}</span>
                  </span>
                </>
              );

              if (lesson.locked) {
                return (
                  <li className="lesson-row locked" key={lesson.id}>
                    {content}
                  </li>
                );
              }

              return (
                <li className="lesson-row" key={lesson.id}>
                  <Link
                    to={`/lecons/${lesson.id}`}
                    style={{ display: 'flex', alignItems: 'center', gap: 16, width: '100%' }}
                  >
                    {content}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {!unlocked ? (
          <p className="small" style={{ marginTop: 18 }}>
            Les leçons verrouillées s’ouvrent automatiquement dès que votre abonnement Premium est actif.
          </p>
        ) : null}
      </div>
    </>
  );
}
