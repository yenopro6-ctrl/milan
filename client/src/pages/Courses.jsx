import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Badge, Loading, Monogram, PageHead, ProgressBar } from '../components/ui.jsx';

export default function Courses() {
  const { user, premium } = useAuth();
  const [state, setState] = useState({ loading: true, error: null, courses: [], categories: [] });
  const [category, setCategory] = useState('Tous');
  const [access, setAccess] = useState('tous');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const payload = await api.courses();
        if (!alive) return;
        setState({
          loading: false,
          error: null,
          courses: payload.courses ?? [],
          categories: payload.categories ?? [],
        });
      } catch (error) {
        if (alive) setState({ loading: false, error: error.message, courses: [], categories: [] });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const visible = useMemo(() => {
    return state.courses.filter((course) => {
      if (category !== 'Tous' && course.category !== category) return false;
      if (access === 'gratuit' && course.isPremium) return false;
      if (access === 'premium' && !course.isPremium) return false;
      return true;
    });
  }, [state.courses, category, access]);

  if (state.loading) return <Loading label="Chargement du catalogue…" />;

  return (
    <div className="container page">
      <PageHead
        title="Le catalogue"
        subtitle="Huit parcours progressifs, du premier script Python au jeu jouable sur Unreal Engine."
      >
        {!user ? (
          <Link className="btn btn-primary" to="/inscription">
            Créer un compte gratuit
          </Link>
        ) : null}
      </PageHead>

      <div className="filters">
        {['Tous', ...state.categories].map((item) => (
          <button
            key={item}
            type="button"
            className={`chip${category === item ? ' active' : ''}`}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
        <span className="filters-sep" aria-hidden="true" />
        {[
          { key: 'tous', label: 'Tous les accès' },
          { key: 'gratuit', label: 'Gratuit' },
          { key: 'premium', label: 'Premium' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            className={`chip${access === item.key ? ' active' : ''}`}
            onClick={() => setAccess(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {state.error ? (
        <div className="alert alert-error">{state.error}</div>
      ) : visible.length === 0 ? (
        <div className="empty">Aucun cours ne correspond à ce filtre.</div>
      ) : (
        <div className="grid-cards">
          {visible.map((course) => {
            const locked = course.isPremium && !premium;
            return (
              <Link className="course-card" key={course.id} to={`/cours/${course.slug}`}>
                <div className="course-top">
                  <Monogram text={course.monogram} accent={course.accent} />
                  <Badge premium={course.isPremium} />
                </div>
                <div>
                  <h3>{course.title}</h3>
                  <p className="tagline" style={{ marginTop: 8 }}>
                    {course.tagline}
                  </p>
                </div>
                <div className="course-meta">
                  <span>{course.lessonCount} leçons</span>
                  <span className="dot" />
                  <span>{course.level}</span>
                  <span className="dot" />
                  <span>{course.hours} h</span>
                  <span className="dot" />
                  <span>{course.category}</span>
                </div>
                {user && course.started ? (
                  <div>
                    <div className="row between" style={{ marginBottom: 6 }}>
                      <span className="small">{course.percent}% complété</span>
                      <span className="small">
                        {course.completedCount}/{course.lessonCount}
                      </span>
                    </div>
                    <ProgressBar value={course.percent} />
                  </div>
                ) : (
                  <div className="row between">
                    <span className="small">{locked ? 'Réservé aux membres Premium' : 'Commencer dès maintenant'}</span>
                    <span className="small" aria-hidden="true">
                      →
                    </span>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
