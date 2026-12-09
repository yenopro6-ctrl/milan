import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatPrice } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Badge, Monogram, ProgressBar } from '../components/ui.jsx';

const HIGHLIGHTS = [
  {
    title: 'Une pédagogie par la pratique',
    text: 'Chaque leçon combine explication courte, exemple commenté et exercice interactif. Vous écrivez du code dès la première séance.',
  },
  {
    title: 'Des parcours qui vont au bout',
    text: 'Du premier « Bonjour » en Python jusqu’au jeu jouable sur Roblox ou Unreal Engine, avec des objectifs clairs à chaque étape.',
  },
  {
    title: 'Une progression mesurée',
    text: 'Leçons terminées, scores de quiz, temps d’apprentissage : votre tableau de bord reflète réellement votre travail.',
  },
  {
    title: 'Quiz et exercices corrigés',
    text: 'Les réponses sont évaluées côté serveur, avec explication à chaque question pour comprendre vos erreurs.',
  },
  {
    title: 'Gratuit pour commencer',
    text: 'Quatre parcours complets sont accessibles gratuitement, sans carte bancaire. Passez Premium quand vous voulez aller plus loin.',
  },
  {
    title: 'Conçu pour tous les écrans',
    text: 'Une interface nette, lisible et rapide sur ordinateur comme sur téléphone, y compris pour écrire du code.',
  },
];

const DISCIPLINES = [
  { code: 'PY', label: 'Python' },
  { code: 'H', label: 'HTML' },
  { code: 'CSS', label: 'CSS' },
  { code: 'JS', label: 'JavaScript' },
  { code: 'RB', label: 'Roblox' },
  { code: 'UE', label: 'Unreal Engine' },
  { code: 'DG', label: 'Design graphique' },
  { code: '3D', label: 'Modélisation 3D' },
];

export default function Landing() {
  const { user, premium } = useAuth();
  const [data, setData] = useState({ courses: [], plans: [] });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [coursesPayload, plansPayload] = await Promise.all([api.courses(), api.plans()]);
        if (!alive) return;
        setData({ courses: coursesPayload.courses ?? [], plans: plansPayload.plans ?? [] });
      } catch {
        /* la page reste utilisable sans les données distantes */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const featured = data.courses.filter((course) => !course.isPremium).slice(0, 4);
  const premiumCourses = data.courses.filter((course) => course.isPremium);
  const monthly = data.plans.find((plan) => plan.code === 'premium-mensuel') ?? data.plans[0];
  const yearly = data.plans.find((plan) => plan.code === 'premium-annuel');

  const previewCourses = (featured.length ? featured : DISCIPLINES.slice(0, 4).map((d, i) => ({
    id: `d-${i}`,
    slug: 'cours',
    title: d.label,
    monogram: d.code,
    accent: '#0a0a0b',
    isPremium: false,
    percent: [75, 40, 20, 0][i] ?? 0,
    lessonCount: 4,
  }))).slice(0, 3);

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">Plateforme d’apprentissage · Édition 2026</span>
            <h1 className="display hero-title">
              Apprenez à coder.
              <br />
              <em>Créez des mondes.</em>
            </h1>
            <p className="hero-sub">
              Python, HTML, CSS, JavaScript, création de jeux Roblox et Unreal Engine, design graphique et 3D.
              Une seule plateforme, des parcours structurés, des exercices corrigés et un suivi réel de votre
              progression.
            </p>
            <div className="hero-cta">
              <Link className="btn btn-primary btn-lg" to={user ? '/tableau-de-bord' : '/inscription'}>
                {user ? 'Reprendre mon parcours' : 'Commencer gratuitement'}
              </Link>
              <Link className="btn btn-outline btn-lg" to="/cours">
                Explorer les cours
              </Link>
            </div>
            <p className="hero-note">
              <span aria-hidden="true">●</span> 4 parcours gratuits · sans carte bancaire · accès immédiat
            </p>

            <div className="hero-stats">
              <div>
                <div className="num">{data.courses.length || 8}</div>
                <div className="lbl">parcours structurés</div>
              </div>
              <div>
                <div className="num">
                  {data.courses.reduce((sum, course) => sum + (course.lessonCount || 0), 0) || 32}
                </div>
                <div className="lbl">leçons et ateliers</div>
              </div>
              <div>
                <div className="num">100%</div>
                <div className="lbl">exercices interactifs</div>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="preview-stack">
              <div className="preview-head">
                <div>
                  <div className="preview-title">Votre progression</div>
                  <div className="small" style={{ fontSize: '0.76rem' }}>
                    {user ? `Bonjour ${user.name.split(' ')[0]}` : 'Aperçu de l’espace membre'}
                  </div>
                </div>
                {premium ? <span className="badge badge-premium">Premium</span> : <span className="badge badge-free">Gratuit</span>}
              </div>

              {previewCourses.map((course) => (
                <div className="preview-row" key={course.id}>
                  <Monogram text={course.monogram} accent={course.accent} />
                  <div className="meta">
                    <strong>{course.title}</strong>
                    <span>
                      {course.lessonCount} leçons · {course.percent ?? 0}% complété
                    </span>
                  </div>
                  <div className="preview-bar">
                    <i style={{ width: `${Math.max(4, course.percent ?? 0)}%` }} />
                  </div>
                </div>
              ))}

              <div className="preview-row">
                <div
                  className="monogram"
                  style={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)' }}
                  aria-hidden="true"
                >
                  ✦
                </div>
                <div className="meta">
                  <strong>Quiz &amp; exercices</strong>
                  <span>Correction immédiate et explications</span>
                </div>
                <span className="badge badge-soft">Actif</span>
              </div>
            </div>
            <div className="floating-badge">
              <strong>{premiumCourses.length || 4}</strong>
              parcours Premium
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="hero-mini-grid">
            {DISCIPLINES.map((discipline) => (
              <div className="mini-tile" key={discipline.label}>
                <div className="t">{discipline.label}</div>
                <div className="s">{discipline.code}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <div className="section-title-wrap">
              <span className="eyebrow">Catalogue</span>
              <h2 className="h2">Des parcours pensés pour progresser, pas pour survoler.</h2>
              <p className="lead">
                Chaque cours suit une progression logique : notions, exemples, exercices, quiz de validation. Les
                quatre premiers parcours sont accessibles gratuitement.
              </p>
            </div>
            <Link className="btn btn-outline" to="/cours">
              Voir les {data.courses.length || 8} parcours
            </Link>
          </div>

          <div className="grid-cards">
            {(featured.length ? featured : []).map((course) => (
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
                </div>
                {user && course.percent > 0 ? <ProgressBar value={course.percent} /> : null}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-title-wrap" style={{ marginBottom: 40 }}>
            <span className="eyebrow">La méthode NOX</span>
            <h2 className="h2">Un apprentissage exigeant, sans jargon inutile.</h2>
          </div>
          <div className="features">
            {HIGHLIGHTS.map((item) => (
              <div className="feature" key={item.title}>
                <div className="feature-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M5 12l4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt" id="premium">
        <div className="container">
          <div className="section-head">
            <div className="section-title-wrap">
              <span className="eyebrow">Premium</span>
              <h2 className="h2">Passez à la vitesse supérieure.</h2>
              <p className="lead">
                L’abonnement Premium débloque les parcours avancés : création de jeux Roblox et Unreal Engine,
                design graphique, modélisation 3D, et l’ensemble des quiz et ateliers.
              </p>
            </div>
            <Link className="btn btn-primary" to="/premium">
              Découvrir Premium
            </Link>
          </div>

          <div className="pricing">
            <div className="plan">
              <div>
                <h3 className="h3">Découverte</h3>
                <p className="plan-tagline">Pour commencer sans engagement.</p>
              </div>
              <div className="price">
                0 € <small>/ pour toujours</small>
              </div>
              <ul>
                <li>4 parcours fondamentaux complets</li>
                <li>Leçons, quiz et exercices corrigés</li>
                <li>Tableau de bord et suivi de progression</li>
                <li>Espace membre personnel</li>
              </ul>
              <Link className="btn btn-outline btn-block" to={user ? '/cours' : '/inscription'}>
                {user ? 'Continuer gratuitement' : 'Créer un compte gratuit'}
              </Link>
            </div>

            <div className="plan plan-highlight">
              <span className="plan-flag">Recommandé</span>
              <div>
                <h3 className="h3">{monthly?.name ?? 'Premium Mensuel'}</h3>
                <p className="plan-tagline">{monthly?.tagline ?? 'Toute la plateforme, sans engagement.'}</p>
              </div>
              <div className="price">
                {monthly ? formatPrice(monthly.priceCents) : '19 €'} <small>/ mois</small>
              </div>
              <ul>
                {(monthly?.features ?? [
                  'Accès aux 8 parcours, y compris Premium',
                  'Création de jeux Roblox & Unreal Engine',
                  'Design graphique et modélisation 3D',
                  'Quiz avancés et projets guidés',
                  'Progression détaillée et suivi des scores',
                ]).map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <Link className="btn btn-primary btn-block" to="/premium">
                {premium ? 'Gérer mon abonnement' : 'Préparer mon abonnement'}
              </Link>
            </div>
          </div>

          {yearly ? (
            <p className="small" style={{ marginTop: 20 }}>
              Également disponible : {yearly.name} à {formatPrice(yearly.priceCents)} par an — deux mois offerts.
            </p>
          ) : null}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div
            style={{
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-xl)',
              padding: 'clamp(32px, 5vw, 60px)',
              display: 'grid',
              gridTemplateColumns: '1.3fr 0.7fr',
              gap: 32,
              alignItems: 'center',
              background: 'var(--white)',
              boxShadow: 'var(--shadow)',
            }}
            className="cta-band"
          >
            <div>
              <span className="eyebrow">Prêt à commencer ?</span>
              <h2 className="h2" style={{ margin: '14px 0 12px' }}>
                Votre première leçon vous attend.
              </h2>
              <p className="lead" style={{ maxWidth: '48ch' }}>
                Créez votre compte en moins d’une minute et suivez votre progression leçon après leçon.
              </p>
            </div>
            <div className="stack" style={{ alignItems: 'stretch' }}>
              <Link className="btn btn-primary btn-lg" to={user ? '/tableau-de-bord' : '/inscription'}>
                {user ? 'Mon tableau de bord' : 'Créer mon compte'}
              </Link>
              <Link className="btn btn-outline btn-lg" to="/cours">
                Parcourir le catalogue
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
