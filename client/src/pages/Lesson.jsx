import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Loading } from '../components/ui.jsx';

function CodeBlock({ lang, value }) {
  return (
    <div className="code-block">
      <div className="code-head">
        <span>{lang || 'code'}</span>
        <span>exemple</span>
      </div>
      <pre>
        <code>{value}</code>
      </pre>
    </div>
  );
}

function Block({ block }) {
  if (block.type === 'h') return <h3>{block.value}</h3>;
  if (block.type === 'code') return <CodeBlock lang={block.lang} value={block.value} />;
  if (block.type === 'list') {
    return (
      <ul>
        {(block.items || []).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  if (block.type === 'note') return <div className="callout">{block.value}</div>;
  return <p>{block.value}</p>;
}

export default function Lesson() {
  const { id } = useParams();
  const { user, premium } = useAuth();
  const [state, setState] = useState({ loading: true, error: null, locked: false, data: null });
  const [siblings, setSiblings] = useState([]);
  const [answers, setAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [quizBusy, setQuizBusy] = useState(false);
  const [quizError, setQuizError] = useState(null);
  const [exAnswers, setExAnswers] = useState({});
  const [exResult, setExResult] = useState(null);
  const [exBusy, setExBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [completeBusy, setCompleteBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setState({ loading: true, error: null, locked: false, data: null });
    setAnswers({});
    setQuizResult(null);
    setQuizError(null);
    setExAnswers({});
    setExResult(null);
    setCompleted(false);

    (async () => {
      try {
        const payload = await api.lesson(id);
        if (!alive) return;
        setCompleted(Boolean(payload.progress?.completed));
        setState({ loading: false, error: null, locked: false, data: payload });
        try {
          const course = await api.course(payload.course.slug);
          if (alive) setSiblings(course.lessons ?? []);
        } catch {
          if (alive) setSiblings([]);
        }
      } catch (error) {
        if (!alive) return;
        setState({ loading: false, error: error.message, locked: Boolean(error.payload?.locked), data: null });
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, user?.id, premium]);

  const currentIndex = useMemo(() => siblings.findIndex((item) => String(item.id) === String(id)), [siblings, id]);
  const prev = currentIndex > 0 ? siblings[currentIndex - 1] : null;
  const next = currentIndex >= 0 && currentIndex < siblings.length - 1 ? siblings[currentIndex + 1] : null;

  if (state.loading) return <Loading label="Chargement de la leçon…" />;

  if (state.error) {
    return (
      <div className="container page">
        <div className="locked-panel" style={{ maxWidth: 620, margin: '0 auto' }}>
          <span className="badge badge-premium" style={{ marginBottom: 14 }}>
            {state.locked ? 'Premium' : 'Erreur'}
          </span>
          <h2>{state.locked ? 'Cette leçon est réservée aux membres Premium' : 'Leçon indisponible'}</h2>
          <p>{state.error}</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            {state.locked ? (
              <Link className="btn btn-primary" to="/premium">
                Découvrir Premium
              </Link>
            ) : null}
            <Link className="btn btn-outline" to="/cours">
              Retour au catalogue
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { lesson, course, quiz, exercises, progress } = state.data;
  const totalQuestions = quiz.length;

  async function handleQuizSubmit(event) {
    event.preventDefault();
    setQuizError(null);
    const payload = quiz.map((question, index) => {
      const value = answers[question.id];
      return value === undefined ? -1 : Number(value);
    });
    if (payload.some((value) => value < 0)) {
      setQuizError('Répondez à toutes les questions avant de valider.');
      return;
    }
    setQuizBusy(true);
    try {
      const result = await api.submitQuiz(lesson.id, payload);
      setQuizResult(result);
      if (result.progress?.completed) setCompleted(true);
    } catch (error) {
      setQuizError(error.message);
    } finally {
      setQuizBusy(false);
    }
  }

  async function handleExerciseSubmit(event) {
    event.preventDefault();
    setExBusy(true);
    try {
      const payload = exercises.map((exercise) => ({ value: exAnswers[exercise.id] ?? '' }));
      const result = await api.submitExercises(lesson.id, payload);
      setExResult(result);
      if (result.allCorrect) setCompleted(true);
    } catch (error) {
      setExResult({ error: error.message });
    } finally {
      setExBusy(false);
    }
  }

  async function handleComplete() {
    setCompleteBusy(true);
    try {
      await api.completeLesson(lesson.id);
      setCompleted(true);
    } catch {
      /* silencieux : l'utilisateur peut réessayer */
    } finally {
      setCompleteBusy(false);
    }
  }

  return (
    <div className="container">
      <div className="lesson-layout">
        <aside className="lesson-side">
          <div className="side-head">
            <strong>{course.title}</strong>
            <span>
              {siblings.length || lesson.position} leçons · {course.level}
            </span>
          </div>
          <ul className="side-list">
            {(siblings.length
              ? siblings
              : [
                  {
                    id: lesson.id,
                    position: lesson.position,
                    title: lesson.title,
                    completed,
                    locked: false,
                  },
                ]
            ).map((item) => {
              const isActive = String(item.id) === String(id);
              const inner = (
                <>
                  <span className="idx">{String(item.position).padStart(2, '0')}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>{item.title}</span>
                  {item.locked ? <span aria-hidden="true">🔒</span> : null}
                  {item.completed ? <span aria-hidden="true">✓</span> : null}
                </>
              );
              if (item.locked) {
                return (
                  <li key={item.id}>
                    <span className="side-link locked">{inner}</span>
                  </li>
                );
              }
              return (
                <li key={item.id}>
                  <Link
                    to={`/lecons/${item.id}`}
                    className={`side-link${isActive ? ' active' : ''}${item.completed ? ' done' : ''}`}
                  >
                    {inner}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="section-divider" />
          <Link className="btn btn-outline btn-sm btn-block" to={`/cours/${course.slug}`}>
            Vue du cours
          </Link>
        </aside>

        <article className="lesson-main">
          <div className="breadcrumb">
            <Link to="/cours">Catalogue</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/cours/${course.slug}`}>{course.title}</Link>
            <span aria-hidden="true">/</span>
            <span>Leçon {lesson.position}</span>
          </div>

          <header className="lesson-header">
            <div className="row">
              <span className="eyebrow">Leçon {String(lesson.position).padStart(2, '0')}</span>
              <span className="small">{lesson.durationMin} min de lecture</span>
              {completed ? <span className="badge badge-success">Terminée</span> : null}
            </div>
            <h1>{lesson.title}</h1>
            <p className="lead">{lesson.summary}</p>
          </header>

          {lesson.content.map((block, index) => (
            <div className="content-block" key={`${block.type}-${index}`}>
              <Block block={block} />
            </div>
          ))}

          {quiz.length > 0 ? (
            <section className="quiz-block">
              <h2>Quiz de validation</h2>
              <p className="block-sub">
                {totalQuestions} questions · 60 % de réponses justes pour valider la leçon.
                {progress?.quizScore != null ? ` Meilleur score : ${progress.quizScore}/${progress.quizTotal}.` : ''}
              </p>

              <form onSubmit={handleQuizSubmit}>
                {quiz.map((question, qIndex) => {
                  const correction = quizResult?.corrections?.find((item) => item.questionId === question.id);
                  return (
                    <div className="question" key={question.id}>
                      <div className="prompt">
                        {qIndex + 1}. {question.prompt}
                      </div>
                      <div className="options">
                        {question.options.map((option, oIndex) => {
                          let className = 'option';
                          if (correction) {
                            if (oIndex === correction.correctIndex) className += ' correct';
                            else if (Number(answers[question.id]) === oIndex) className += ' wrong';
                          } else if (Number(answers[question.id]) === oIndex) {
                            className += ' selected';
                          }
                          return (
                            <button
                              type="button"
                              key={option}
                              className={className}
                              disabled={Boolean(correction) || quizBusy || !user}
                              onClick={() => setAnswers((prevAnswers) => ({ ...prevAnswers, [question.id]: oIndex }))}
                            >
                              <span className="mark">{String.fromCharCode(65 + oIndex)}</span>
                              <span>{option}</span>
                            </button>
                          );
                        })}
                      </div>
                      {correction?.explanation ? <div className="explanation">{correction.explanation}</div> : null}
                    </div>
                  );
                })}

                {quizError ? (
                  <div className="alert alert-error" style={{ marginTop: 16 }}>
                    {quizError}
                  </div>
                ) : null}

                <div className="quiz-footer">
                  {!user ? (
                    <span className="small">
                      <Link to="/connexion">Connectez-vous</Link> pour valider le quiz et enregistrer votre score.
                    </span>
                  ) : quizResult ? (
                    <span className={`score-pill ${quizResult.passed ? 'pass' : 'fail'}`}>
                      {quizResult.score}/{quizResult.total} · {quizResult.passed ? 'Validé' : 'À retravailler'}
                    </span>
                  ) : (
                    <span className="small">Sélectionnez une réponse par question.</span>
                  )}

                  <div className="row">
                    {quizResult ? (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setQuizResult(null);
                          setAnswers({});
                        }}
                      >
                        Recommencer
                      </button>
                    ) : (
                      <button type="submit" className="btn btn-primary btn-sm" disabled={quizBusy || !user}>
                        {quizBusy ? 'Correction…' : 'Valider mes réponses'}
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </section>
          ) : null}

          {exercises.length > 0 ? (
            <section className="exercise-block">
              <h2>Exercices interactifs</h2>
              <p className="block-sub">
                Répondez précisément : la correction est automatique et compare votre réponse à la solution.
              </p>

              <form onSubmit={handleExerciseSubmit}>
                {exercises.map((exercise) => {
                  const result = exResult?.results?.find((item) => item.exerciseId === exercise.id);
                  return (
                    <div className="exercise" key={exercise.id}>
                      <div className="ex-title">{exercise.title}</div>
                      <p className="ex-instructions">{exercise.instructions}</p>
                      <input
                        className="input"
                        type="text"
                        placeholder="Votre réponse…"
                        value={exAnswers[exercise.id] ?? ''}
                        onChange={(event) =>
                          setExAnswers((prevAnswers) => ({ ...prevAnswers, [exercise.id]: event.target.value }))
                        }
                        disabled={Boolean(result) || exBusy || !user}
                      />
                      {result ? (
                        <div className={`exercise-feedback ${result.correct ? 'ok' : 'ko'}`}>
                          {result.correct ? '✓ Correct' : '✗ Réponse incorrecte — relisez la leçon et réessayez.'}
                        </div>
                      ) : null}
                      {exercise.hint ? <div className="hint">Indice : {exercise.hint}</div> : null}
                    </div>
                  );
                })}

                {exResult?.error ? (
                  <div className="alert alert-error" style={{ marginTop: 16 }}>
                    {exResult.error}
                  </div>
                ) : null}

                <div className="quiz-footer">
                  {exResult && !exResult.error ? (
                    <span className={`score-pill ${exResult.allCorrect ? 'pass' : 'fail'}`}>
                      {exResult.score}/{exResult.total} exercices réussis
                    </span>
                  ) : (
                    <span className="small">
                      {user ? 'Validez pour obtenir la correction immédiate.' : 'Connectez-vous pour être corrigé.'}
                    </span>
                  )}
                  <div className="row">
                    {exResult && !exResult.error ? (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setExResult(null);
                          setExAnswers({});
                        }}
                      >
                        Réessayer
                      </button>
                    ) : (
                      <button type="submit" className="btn btn-primary btn-sm" disabled={exBusy || !user}>
                        {exBusy ? 'Correction…' : 'Vérifier mes réponses'}
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </section>
          ) : null}

          <div className="lesson-actions">
            <div className="row">
              {prev && !prev.locked ? (
                <Link className="btn btn-outline" to={`/lecons/${prev.id}`}>
                  ← Leçon précédente
                </Link>
              ) : null}
              {next ? (
                next.locked ? (
                  <Link className="btn btn-outline" to="/premium">
                    Leçon suivante · Premium
                  </Link>
                ) : (
                  <Link className="btn btn-outline" to={`/lecons/${next.id}`}>
                    Leçon suivante →
                  </Link>
                )
              ) : null}
            </div>

            <div className="row">
              {user ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleComplete}
                  disabled={completed || completeBusy}
                >
                  {completed ? 'Leçon terminée ✓' : completeBusy ? 'Enregistrement…' : 'Marquer comme terminée'}
                </button>
              ) : (
                <Link className="btn btn-primary" to="/inscription">
                  Créer un compte pour suivre ma progression
                </Link>
              )}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
