import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { openDatabase, all, get, run, lastId, transaction } from './db.js';
import { seedDatabase } from './seed.js';
import {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  destroyAllSessions,
  userFromToken,
  setSessionCookie,
  clearSessionCookie,
  readSessionToken,
  tooManyAttempts,
  clearAttempts,
  purgeExpiredSessions,
} from './auth.js';

const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.join(process.cwd(), 'dist');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

await openDatabase();
const seedStats = seedDatabase();
purgeExpiredSessions();
console.log('[nox] catalogue prêt :', seedStats);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

/* ------------------------------ utilitaires ------------------------------ */

function fail(res, status, message, extra = {}) {
  return res.status(status).json({ error: message, ...extra });
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function validatePassword(password) {
  if (typeof password !== 'string') return 'Mot de passe invalide.';
  if (password.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.';
  if (password.length > 200) return 'Le mot de passe est trop long.';
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  }
  return null;
}

function currentUser(req) {
  if (req.user !== undefined) return req.user;
  req.user = userFromToken(readSessionToken(req));
  return req.user;
}

function hasPremium(userId) {
  if (!userId) return false;
  const now = new Date().toISOString();
  return Boolean(
    get(
      `SELECT id FROM subscriptions
       WHERE user_id = ? AND status = 'active' AND (renews_at IS NULL OR renews_at > ?)
       ORDER BY id DESC LIMIT 1`,
      [userId, now],
    ),
  );
}

function latestSubscription(userId) {
  if (!userId) return null;
  return get('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC LIMIT 1', [userId]);
}

function serializeSubscription(row) {
  if (!row) return null;
  return {
    id: row.id,
    planCode: row.plan_code,
    status: row.status,
    createdAt: row.created_at,
    startedAt: row.started_at,
    renewsAt: row.renews_at,
    note: row.note,
  };
}

function serializeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    bio: user.bio,
    goal: user.goal,
    level: user.level,
    avatarColor: user.avatarColor,
    createdAt: user.createdAt,
  };
}

function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return fail(res, 401, 'Authentification requise.');
  next();
}

function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function courseRowToDto(row, userId) {
  const total = Number(row.lesson_count || 0);
  const done = userId ? Number(row.completed_count || 0) : 0;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    category: row.category,
    level: row.level,
    isPremium: Boolean(row.is_premium),
    accent: row.accent,
    monogram: row.monogram,
    hours: row.hours,
    lessonCount: total,
    completedCount: done,
    percent: total ? Math.round((done / total) * 100) : 0,
    started: Boolean(row.started),
  };
}

const COURSE_SELECT = `
  SELECT c.*,
    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
    (SELECT COUNT(*) FROM lessons l JOIN progress p ON p.lesson_id = l.id AND p.user_id = ? WHERE l.course_id = c.id) AS completed_count,
    (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.user_id = ?) AS started
  FROM courses c
`;

/* -------------------------------- routes --------------------------------- */

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'nox-academy', ...seedStats });
});

/* --- authentification --- */

app.post('/api/auth/register', (req, res) => {
  const ip = req.ip || 'unknown';
  if (tooManyAttempts(`register:${ip}`)) return fail(res, 429, 'Trop de tentatives. Réessayez dans quelques minutes.');

  const name = String(req.body?.name || '').trim();
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (name.length < 2 || name.length > 60) return fail(res, 400, 'Indiquez un prénom ou un nom valide (2 à 60 caractères).');
  if (!EMAIL_RE.test(email) || email.length > 190) return fail(res, 400, 'Adresse e-mail invalide.');
  const passwordError = validatePassword(password);
  if (passwordError) return fail(res, 400, passwordError);

  if (get('SELECT id FROM users WHERE email = ?', [email])) {
    return fail(res, 409, 'Un compte existe déjà avec cette adresse e-mail.');
  }

  const now = new Date().toISOString();
  const colors = ['#0a0a0a', '#1d4ed8', '#7c3aed', '#0891b2', '#16a34a', '#dc2626', '#ca8a04'];
  const color = colors[Math.floor(Math.random() * colors.length)];

  let userId;
  try {
    transaction(() => {
      run(
        `INSERT INTO users (name, email, password_hash, bio, goal, level, avatar_color, created_at)
         VALUES (?, ?, ?, '', '', 'Débutant', ?, ?)`,
        [name, email, hashPassword(password), color, now],
      );
      userId = lastId();
    });
  } catch {
    return fail(res, 409, 'Un compte existe déjà avec cette adresse e-mail.');
  }

  const { token, expires } = createSession(userId, req.headers['user-agent']);
  setSessionCookie(res, token, expires);
  clearAttempts(`register:${ip}`);
  const user = currentUser({ headers: { cookie: `nox_session=${token}` }, user: undefined });
  res.status(201).json({
    user: serializeUser(user),
    premium: false,
    subscription: null,
  });
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  const key = `login:${ip}`;
  if (tooManyAttempts(key)) return fail(res, 429, 'Trop de tentatives de connexion. Réessayez dans quelques minutes.');

  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!EMAIL_RE.test(email) || typeof password !== 'string') {
    return fail(res, 400, 'Adresse e-mail ou mot de passe invalide.');
  }

  const row = get('SELECT * FROM users WHERE email = ?', [email]);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return fail(res, 401, 'Identifiants incorrects.');
  }

  clearAttempts(key);
  const { token, expires } = createSession(row.id, req.headers['user-agent']);
  setSessionCookie(res, token, expires);
  res.json({
    user: serializeUser({
      id: row.id,
      name: row.name,
      email: row.email,
      bio: row.bio,
      goal: row.goal,
      level: row.level,
      avatarColor: row.avatar_color,
      createdAt: row.created_at,
    }),
    premium: hasPremium(row.id),
    subscription: serializeSubscription(latestSubscription(row.id)),
  });
});

app.post('/api/auth/logout', (req, res) => {
  destroySession(readSessionToken(req));
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = currentUser(req);
  if (!user) return res.json({ user: null, premium: false, subscription: null });
  res.json({
    user: serializeUser(user),
    premium: hasPremium(user.id),
    subscription: serializeSubscription(latestSubscription(user.id)),
  });
});

/* --- profil --- */

app.patch('/api/me', requireAuth, (req, res) => {
  const user = currentUser(req);
  const updates = [];
  const values = [];

  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 2 || name.length > 60) return fail(res, 400, 'Nom invalide (2 à 60 caractères).');
    updates.push('name = ?');
    values.push(name);
  }
  if (req.body?.bio !== undefined) {
    const bio = String(req.body.bio).slice(0, 280);
    updates.push('bio = ?');
    values.push(bio);
  }
  if (req.body?.goal !== undefined) {
    const goal = String(req.body.goal).slice(0, 120);
    updates.push('goal = ?');
    values.push(goal);
  }
  if (req.body?.level !== undefined) {
    const level = String(req.body.level);
    if (!['Débutant', 'Intermédiaire', 'Avancé'].includes(level)) return fail(res, 400, 'Niveau invalide.');
    updates.push('level = ?');
    values.push(level);
  }
  if (req.body?.avatarColor !== undefined) {
    const color = String(req.body.avatarColor);
    if (!/^#[0-9a-f]{6}$/i.test(color)) return fail(res, 400, 'Couleur invalide.');
    updates.push('avatar_color = ?');
    values.push(color);
  }

  if (!updates.length) return fail(res, 400, 'Aucune modification fournie.');

  values.push(user.id);
  run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);
  const updated = get('SELECT * FROM users WHERE id = ?', [user.id]);
  res.json({
    user: serializeUser({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      bio: updated.bio,
      goal: updated.goal,
      level: updated.level,
      avatarColor: updated.avatar_color,
      createdAt: updated.created_at,
    }),
  });
});

app.post('/api/me/password', requireAuth, (req, res) => {
  const user = currentUser(req);
  const currentPassword = req.body?.currentPassword;
  const newPassword = req.body?.newPassword;
  const row = get('SELECT password_hash FROM users WHERE id = ?', [user.id]);
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    return fail(res, 401, 'Mot de passe actuel incorrect.');
  }
  const passwordError = validatePassword(newPassword);
  if (passwordError) return fail(res, 400, passwordError);

  run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(newPassword), user.id]);
  destroyAllSessions(user.id);
  const { token, expires } = createSession(user.id, req.headers['user-agent']);
  setSessionCookie(res, token, expires);
  res.json({ ok: true });
});

/* --- cours --- */

app.get('/api/courses', (req, res) => {
  const user = currentUser(req);
  const rows = all(`${COURSE_SELECT} ORDER BY c.position ASC`, [user?.id ?? -1, user?.id ?? -1]);
  let courses = rows.map((row) => courseRowToDto(row, user?.id));

  const category = req.query.category;
  if (category && category !== 'Tous') courses = courses.filter((c) => c.category === category);
  const access = req.query.access;
  if (access === 'gratuit') courses = courses.filter((c) => !c.isPremium);
  if (access === 'premium') courses = courses.filter((c) => c.isPremium);

  res.json({
    courses,
    categories: [...new Set(rows.map((r) => r.category))],
    premium: hasPremium(user?.id),
  });
});

app.get('/api/courses/:slug', (req, res) => {
  const user = currentUser(req);
  const row = get(`${COURSE_SELECT} WHERE c.slug = ?`, [user?.id ?? -1, user?.id ?? -1, req.params.slug]);
  if (!row) return fail(res, 404, 'Cours introuvable.');

  const premium = hasPremium(user?.id);
  const lessons = all(
    `SELECT l.id, l.position, l.title, l.summary, l.duration_min, l.is_preview,
            p.completed_at, p.quiz_score, p.quiz_total
     FROM lessons l
     LEFT JOIN progress p ON p.lesson_id = l.id AND p.user_id = ?
     WHERE l.course_id = ? ORDER BY l.position ASC`,
    [user?.id ?? -1, row.id],
  );

  const course = courseRowToDto(row, user?.id);
  res.json({
    course,
    premium,
    unlocked: !course.isPremium || premium,
    lessons: lessons.map((lesson) => ({
      id: lesson.id,
      position: lesson.position,
      title: lesson.title,
      summary: lesson.summary,
      durationMin: lesson.duration_min,
      isPreview: Boolean(lesson.is_preview),
      locked: course.isPremium && !premium && !lesson.is_preview,
      completed: Boolean(lesson.completed_at),
      quizScore: lesson.quiz_score ?? null,
      quizTotal: lesson.quiz_total ?? null,
    })),
  });
});

/* --- leçons --- */

function loadLesson(req) {
  const user = currentUser(req);
  const lesson = get(
    `SELECT l.*, c.slug AS course_slug, c.title AS course_title, c.monogram, c.accent,
            c.is_premium, c.level AS course_level
     FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?`,
    [req.params.id],
  );
  if (!lesson) return { error: [404, 'Leçon introuvable.'] };
  const premium = hasPremium(user?.id);
  const allowed = !lesson.is_premium || premium || Boolean(lesson.is_preview);
  if (!allowed) return { error: [403, 'Cette leçon fait partie de l’offre Premium.'], lesson, user, premium };
  return { lesson, user, premium };
}

app.get('/api/lessons/:id', (req, res) => {
  const { error, lesson, user, premium } = loadLesson(req);
  if (error) return fail(res, error[0], error[1], { locked: true });

  const quiz = all(
    'SELECT id, position, prompt, options FROM quiz_questions WHERE lesson_id = ? ORDER BY position',
    [lesson.id],
  ).map((q) => ({ id: q.id, position: q.position, prompt: q.prompt, options: parseJson(q.options, []) }));

  const exercises = all(
    'SELECT id, position, title, instructions, kind, options, hint FROM exercises WHERE lesson_id = ? ORDER BY position',
    [lesson.id],
  ).map((e) => ({
    id: e.id,
    position: e.position,
    title: e.title,
    instructions: e.instructions,
    kind: e.kind,
    options: parseJson(e.options, []),
    hint: e.hint,
  }));

  const progress = user
    ? get('SELECT completed_at, quiz_score, quiz_total FROM progress WHERE user_id = ? AND lesson_id = ?', [
        user.id,
        lesson.id,
      ])
    : null;

  if (user) {
    run('INSERT OR IGNORE INTO enrollments (user_id, course_id, started_at) VALUES (?, ?, ?)', [
      user.id,
      lesson.course_id,
      new Date().toISOString(),
    ]);
  }

  res.json({
    lesson: {
      id: lesson.id,
      courseId: lesson.course_id,
      position: lesson.position,
      title: lesson.title,
      summary: lesson.summary,
      durationMin: lesson.duration_min,
      isPreview: Boolean(lesson.is_preview),
      content: parseJson(lesson.content, []),
    },
    course: {
      slug: lesson.course_slug,
      title: lesson.course_title,
      monogram: lesson.monogram,
      accent: lesson.accent,
      isPremium: Boolean(lesson.is_premium),
      level: lesson.course_level,
    },
    quiz,
    exercises,
    progress: {
      completed: Boolean(progress?.completed_at),
      completedAt: progress?.completed_at ?? null,
      quizScore: progress?.quiz_score ?? null,
      quizTotal: progress?.quiz_total ?? null,
    },
    premium,
  });
});

app.post('/api/lessons/:id/quiz', requireAuth, (req, res) => {
  const { error, lesson, user } = loadLesson(req);
  if (error) return fail(res, error[0], error[1], { locked: true });

  const answers = Array.isArray(req.body?.answers) ? req.body.answers : null;
  if (!answers) return fail(res, 400, 'Réponses manquantes.');

  const questions = all(
    'SELECT id, correct_index, explanation, options FROM quiz_questions WHERE lesson_id = ? ORDER BY position',
    [lesson.id],
  );
  if (!questions.length) return fail(res, 400, 'Cette leçon ne contient pas de quiz.');

  let score = 0;
  const corrections = questions.map((question, index) => {
    const given = Number(answers[index]);
    const correct = given === Number(question.correct_index);
    if (correct) score += 1;
    return {
      questionId: question.id,
      correct,
      correctIndex: Number(question.correct_index),
      explanation: question.explanation,
    };
  });

  const total = questions.length;
  const passed = score >= Math.ceil(total * 0.6);
  const now = new Date().toISOString();

  run('INSERT INTO quiz_attempts (user_id, lesson_id, score, total, created_at) VALUES (?, ?, ?, ?, ?)', [
    user.id,
    lesson.id,
    score,
    total,
    now,
  ]);

  const existing = get('SELECT quiz_score, quiz_total, completed_at FROM progress WHERE user_id = ? AND lesson_id = ?', [
    user.id,
    lesson.id,
  ]);
  const bestScore = Math.max(score, existing?.quiz_score ?? 0);
  const bestTotal = Math.max(total, existing?.quiz_total ?? 0);

  if (passed || existing) {
    run(
      `INSERT INTO progress (user_id, lesson_id, completed_at, quiz_score, quiz_total)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, lesson_id) DO UPDATE SET quiz_score = ?, quiz_total = ?`,
      [
        user.id,
        lesson.id,
        existing?.completed_at ?? (passed ? now : now),
        bestScore,
        bestTotal,
        bestScore,
        bestTotal,
      ],
    );
  }

  res.json({
    score,
    total,
    passed,
    corrections,
    progress: { completed: Boolean(passed || existing), quizScore: bestScore, quizTotal: bestTotal },
  });
});

app.post('/api/lessons/:id/exercises', requireAuth, (req, res) => {
  const { error, lesson, user } = loadLesson(req);
  if (error) return fail(res, error[0], error[1], { locked: true });

  const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
  const exercises = all('SELECT id, answer, kind FROM exercises WHERE lesson_id = ? ORDER BY position', [lesson.id]);
  if (!exercises.length) return fail(res, 400, 'Cette leçon ne contient pas d’exercice.');

  const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const results = exercises.map((exercise, index) => {
    const submitted = answers[index]?.value ?? answers[index] ?? '';
    const correct = normalize(submitted) === normalize(exercise.answer);
    return { exerciseId: exercise.id, correct };
  });

  const score = results.filter((r) => r.correct).length;
  if (score === results.length) {
    const now = new Date().toISOString();
    run(
      `INSERT INTO progress (user_id, lesson_id, completed_at, quiz_score, quiz_total)
       VALUES (?, ?, ?, 0, 0)
       ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed_at = COALESCE(progress.completed_at, excluded.completed_at)`,
      [user.id, lesson.id, now],
    );
  }

  res.json({ score, total: results.length, results, allCorrect: score === results.length });
});

app.post('/api/lessons/:id/complete', requireAuth, (req, res) => {
  const { error, lesson, user } = loadLesson(req);
  if (error) return fail(res, error[0], error[1], { locked: true });

  const now = new Date().toISOString();
  run(
    `INSERT INTO progress (user_id, lesson_id, completed_at, quiz_score, quiz_total)
     VALUES (?, ?, ?, 0, 0)
     ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed_at = COALESCE(progress.completed_at, excluded.completed_at)`,
    [user.id, lesson.id, now],
  );
  run('INSERT OR IGNORE INTO enrollments (user_id, course_id, started_at) VALUES (?, ?, ?)', [
    user.id,
    lesson.course_id,
    now,
  ]);

  const courseProgress = get(
    `SELECT COUNT(*) AS total,
            (SELECT COUNT(*) FROM lessons l2 JOIN progress p2 ON p2.lesson_id = l2.id AND p2.user_id = ?
             WHERE l2.course_id = ?) AS done
     FROM lessons l WHERE l.course_id = ?`,
    [user.id, lesson.course_id, lesson.course_id],
  );

  res.json({
    completed: true,
    completedAt: now,
    courseProgress: {
      total: Number(courseProgress?.total || 0),
      done: Number(courseProgress?.done || 0),
    },
  });
});

/* --- tableau de bord --- */

app.get('/api/dashboard', requireAuth, (req, res) => {
  const user = currentUser(req);
  const rows = all(`${COURSE_SELECT} ORDER BY c.position ASC`, [user.id, user.id]);
  const courses = rows.map((row) => courseRowToDto(row, user.id));

  const totals = get(
    `SELECT COUNT(*) AS total FROM lessons`,
  );
  const completed = get('SELECT COUNT(*) AS n FROM progress WHERE user_id = ?', [user.id]);
  const minutes = get(
    `SELECT COALESCE(SUM(l.duration_min), 0) AS n FROM progress p JOIN lessons l ON l.id = p.lesson_id WHERE p.user_id = ?`,
    [user.id],
  );
  const quizAvg = get(
    `SELECT COALESCE(SUM(quiz_score), 0) AS score, COALESCE(SUM(quiz_total), 0) AS total
     FROM progress WHERE user_id = ? AND quiz_total > 0`,
    [user.id],
  );
  const started = get('SELECT COUNT(*) AS n FROM enrollments WHERE user_id = ?', [user.id]);

  const activity = all(
    `SELECT p.completed_at, l.title AS lesson_title, c.slug AS course_slug, c.title AS course_title,
            c.monogram, c.accent, p.quiz_score, p.quiz_total
     FROM progress p
     JOIN lessons l ON l.id = p.lesson_id
     JOIN courses c ON c.id = l.course_id
     WHERE p.user_id = ? ORDER BY p.completed_at DESC LIMIT 8`,
    [user.id],
  ).map((row) => ({
    completedAt: row.completed_at,
    lessonTitle: row.lesson_title,
    courseSlug: row.course_slug,
    courseTitle: row.course_title,
    monogram: row.monogram,
    accent: row.accent,
    quizScore: row.quiz_score,
    quizTotal: row.quiz_total,
  }));

  // Série de jours consécutifs d'activité
  const days = all(
    `SELECT DISTINCT substr(completed_at, 1, 10) AS jour FROM progress WHERE user_id = ? ORDER BY jour DESC`,
    [user.id],
  ).map((r) => r.jour);
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 400; i += 1) {
    const key = cursor.toISOString().slice(0, 10);
    if (days.includes(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Prochaine leçon à reprendre
  let nextLesson = null;
  const active = courses
    .filter((c) => c.percent < 100)
    .sort((a, b) => Number(b.started) - Number(a.started) || a.percent - b.percent);
  for (const course of active) {
    const candidate = get(
      `SELECT l.id, l.title, l.position, c.slug AS course_slug, c.title AS course_title, c.monogram, c.accent, c.is_premium
       FROM lessons l JOIN courses c ON c.id = l.course_id
       WHERE l.course_id = ? AND l.id NOT IN (SELECT lesson_id FROM progress WHERE user_id = ?)
       ORDER BY l.position ASC LIMIT 1`,
      [course.id, user.id],
    );
    if (candidate) {
      const premium = hasPremium(user.id);
      if (!candidate.is_premium || premium || get('SELECT is_preview FROM lessons WHERE id = ?', [candidate.id])?.is_preview) {
        nextLesson = {
          lessonId: candidate.id,
          lessonTitle: candidate.title,
          courseSlug: candidate.course_slug,
          courseTitle: candidate.course_title,
          monogram: candidate.monogram,
          accent: candidate.accent,
        };
        break;
      }
    }
  }

  res.json({
    user: serializeUser(user),
    premium: hasPremium(user.id),
    subscription: serializeSubscription(latestSubscription(user.id)),
    stats: {
      lessonsCompleted: Number(completed?.n || 0),
      lessonsTotal: Number(totals?.total || 0),
      minutesLearned: Number(minutes?.n || 0),
      coursesStarted: Number(started?.n || 0),
      coursesCompleted: courses.filter((c) => c.percent === 100).length,
      quizAverage: Number(quizAvg?.total || 0) ? Math.round((Number(quizAvg.score) / Number(quizAvg.total)) * 100) : 0,
      streak,
    },
    courses,
    activity,
    nextLesson,
  });
});

/* --- premium --- */

app.get('/api/plans', (req, res) => {
  const rows = all('SELECT * FROM plans ORDER BY position ASC');
  res.json({
    plans: rows.map((row) => ({
      code: row.code,
      name: row.name,
      priceCents: row.price_cents,
      period: row.period,
      tagline: row.tagline,
      features: parseJson(row.features, []),
      highlight: Boolean(row.highlight),
    })),
  });
});

app.get('/api/subscription', requireAuth, (req, res) => {
  const user = currentUser(req);
  res.json({
    subscription: serializeSubscription(latestSubscription(user.id)),
    premium: hasPremium(user.id),
  });
});

app.post('/api/subscription', requireAuth, (req, res) => {
  const user = currentUser(req);
  const planCode = String(req.body?.planCode || '');
  const plan = get('SELECT * FROM plans WHERE code = ?', [planCode]);
  if (!plan) return fail(res, 400, 'Offre inconnue.');

  const existing = latestSubscription(user.id);
  if (existing && existing.status === 'active') {
    return fail(res, 409, 'Votre abonnement Premium est déjà actif.');
  }
  if (existing && existing.status === 'pending' && existing.plan_code === planCode) {
    return res.json({
      subscription: serializeSubscription(existing),
      message: 'Votre demande est déjà enregistrée. Le paiement sécurisé sera activé prochainement.',
    });
  }

  const now = new Date().toISOString();
  transaction(() => {
    run(`UPDATE subscriptions SET status = 'canceled' WHERE user_id = ? AND status = 'pending'`, [user.id]);
    run(
      `INSERT INTO subscriptions (user_id, plan_code, status, created_at, started_at, renews_at, note)
       VALUES (?, ?, 'pending', ?, NULL, NULL, ?)`,
      [user.id, planCode, now, 'Demande d’abonnement enregistrée — paiement sécurisé en préparation.'],
    );
  });

  res.status(201).json({
    subscription: serializeSubscription(latestSubscription(user.id)),
    message:
      'Votre demande d’abonnement est enregistrée. Le paiement sécurisé (carte bancaire) sera activé très prochainement : votre accès Premium démarrera dès la confirmation.',
  });
});

app.post('/api/subscription/cancel', requireAuth, (req, res) => {
  const user = currentUser(req);
  const existing = latestSubscription(user.id);
  if (!existing || existing.status !== 'pending') {
    return fail(res, 400, 'Aucune demande en attente à annuler.');
  }
  run(`UPDATE subscriptions SET status = 'canceled' WHERE id = ?`, [existing.id]);
  res.json({ subscription: serializeSubscription(latestSubscription(user.id)) });
});

/* --- fichiers statiques --- */

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return fail(res, 404, 'Ressource introuvable.');
  res.status(404).send('Not found');
});

app.use((error, req, res, next) => {
  console.error('[nox] erreur serveur :', error?.message);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: 'Une erreur interne est survenue.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[nox] NOX ACADEMY disponible sur http://0.0.0.0:${PORT}`);
});
