/**
 * Test fonctionnel de bout en bout de l'API NOX ACADEMY.
 * Démarre le serveur sur une base temporaire, puis vérifie le parcours réel :
 * catalogue → inscription → leçon → quiz → progression → verrou Premium → abonnement.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3987;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nox-test-'));

let cookie = '';
let passed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function call(pathname, { method = 'GET', body } = {}) {
  const response = await fetch(`${BASE}${pathname}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = response.headers.getSetCookie?.() ?? [];
  if (setCookie.length) cookie = setCookie.map((item) => item.split(';')[0]).join('; ');
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, json, text };
}

async function waitForServer(timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Le serveur ne répond pas.');
}

const server = spawn(process.execPath, ['server/index.js'], {
  env: { ...process.env, PORT: String(PORT), NOX_DATA_DIR: DATA_DIR, NODE_ENV: 'production' },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let serverLog = '';
server.stdout.on('data', (chunk) => {
  serverLog += chunk.toString();
});
server.stderr.on('data', (chunk) => {
  serverLog += chunk.toString();
});

function cleanup() {
  server.kill('SIGTERM');
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
}

try {
  await waitForServer();
  console.log('NOX ACADEMY — test fonctionnel API\n');

  console.log('Catalogue');
  const courses = await call('/api/courses');
  check('GET /api/courses répond 200', courses.status === 200, `statut ${courses.status}`);
  const list = courses.json?.courses ?? [];
  check('8 parcours en base', list.length === 8, `${list.length} parcours`);
  check('4 parcours gratuits', list.filter((c) => !c.isPremium).length === 4);
  check('4 parcours Premium', list.filter((c) => c.isPremium).length === 4);
  const categories = new Set(list.map((c) => c.category));
  check(
    'catégories Programmation / Web / Jeux / Design',
    ['Programmation', 'Web', 'Jeux', 'Design'].every((c) => categories.has(c)),
    [...categories].join(', '),
  );

  const python = list.find((c) => c.slug === 'python-fondamentaux');
  const premiumCourse = list.find((c) => c.isPremium);
  check('cours Python présent', Boolean(python));
  check('cours Premium présent', Boolean(premiumCourse));

  const pythonDetail = await call(`/api/courses/${python.slug}`);
  check('détail du cours Python', pythonDetail.status === 200);
  const lessons = pythonDetail.json?.lessons ?? [];
  check('4 leçons dans Python', lessons.length === 4, `${lessons.length} leçons`);
  check('leçons gratuites déverrouillées', lessons.every((l) => !l.locked));

  const premiumDetail = await call(`/api/courses/${premiumCourse.slug}`);
  const premiumLessons = premiumDetail.json?.lessons ?? [];
  check('cours Premium partiellement verrouillé', premiumLessons.some((l) => l.locked));
  check('aperçu de la première leçon Premium', premiumLessons[0] && !premiumLessons[0].locked);

  console.log('\nAuthentification');
  const email = `test-${Date.now()}@nox.academy`;
  const weak = await call('/api/auth/register', { method: 'POST', body: { name: 'Test', email, password: 'abc' } });
  check('mot de passe faible refusé (400)', weak.status === 400, `statut ${weak.status}`);

  const register = await call('/api/auth/register', {
    method: 'POST',
    body: { name: 'Lina Test', email, password: 'NoxAcademy2026' },
  });
  check('inscription acceptée (201)', register.status === 201, `statut ${register.status}`);
  check('cookie de session posé', Boolean(cookie), cookie || 'aucun cookie');
  check('utilisateur retourné', register.json?.user?.email === email);

  const me = await call('/api/auth/me');
  check('session valide sur /api/auth/me', me.json?.user?.email === email);
  check('compte gratuit par défaut', me.json?.premium === false);
  check('mot de passe jamais exposé', !JSON.stringify(me.json).toLowerCase().includes('scrypt'));

  const wrongLogin = await call('/api/auth/login', {
    method: 'POST',
    body: { email, password: 'MauvaisMotDePasse1' },
  });
  check('mauvais mot de passe refusé (401)', wrongLogin.status === 401, `statut ${wrongLogin.status}`);

  console.log('\nLeçon, quiz et progression');
  const firstLessonId = lessons[0].id;
  const lesson = await call(`/api/lessons/${firstLessonId}`);
  check('leçon accessible', lesson.status === 200, `statut ${lesson.status}`);
  const quiz = lesson.json?.quiz ?? [];
  check('leçon contient un quiz', quiz.length > 0, `${quiz.length} questions`);
  check('leçon contient des exercices', (lesson.json?.exercises ?? []).length > 0);
  check('contenu pédagogique non vide', (lesson.json?.lesson?.content ?? []).length >= 3);

  const quizResult = await call(`/api/lessons/${firstLessonId}/quiz`, {
    method: 'POST',
    body: { answers: quiz.map(() => 0) },
  });
  check('quiz corrigé côté serveur', quizResult.status === 200, `statut ${quizResult.status}`);
  check('score calculé', typeof quizResult.json?.score === 'number' && quizResult.json?.total === quiz.length);
  check('corrections détaillées', (quizResult.json?.corrections ?? []).length === quiz.length);
  check(
    'bonnes réponses non divulguées avant soumission',
    quiz.every((q) => q.correctIndex === undefined),
  );

  const complete = await call(`/api/lessons/${firstLessonId}/complete`, { method: 'POST' });
  check('leçon marquée terminée', complete.status === 200 && complete.json?.progress?.completed === true);

  const dashboard = await call('/api/dashboard');
  check('tableau de bord accessible', dashboard.status === 200);
  check('progression enregistrée', dashboard.json?.stats?.lessonsCompleted >= 1);
  check('total de leçons calculé', dashboard.json?.stats?.lessonsTotal === 32, String(dashboard.json?.stats?.lessonsTotal));
  check('prochaine leçon proposée', Boolean(dashboard.json?.nextLesson?.lessonId));

  console.log('\nContrôle d’accès Premium');
  const lockedLesson = premiumLessons.find((l) => l.locked);
  const locked = await call(`/api/lessons/${lockedLesson.id}`);
  check('leçon Premium bloquée sans abonnement (403)', locked.status === 403, `statut ${locked.status}`);
  check('réponse marquée locked', locked.json?.locked === true);

  console.log('\nAbonnement Premium');
  const plans = await call('/api/plans');
  check('offres Premium disponibles', (plans.json?.plans ?? []).length >= 2);
  const planCode = plans.json.plans[0].code;

  const subscribe = await call('/api/subscription', { method: 'POST', body: { planCode } });
  check('demande d’abonnement enregistrée (201)', subscribe.status === 201, `statut ${subscribe.status}`);
  check('statut en attente de paiement', subscribe.json?.subscription?.status === 'pending');
  check('accès Premium non activé sans paiement', subscribe.json?.premium !== true);

  const subscription = await call('/api/subscription');
  check('abonnement relu depuis la base', subscription.json?.subscription?.planCode === planCode);

  const cancel = await call('/api/subscription/cancel', { method: 'POST' });
  check('annulation enregistrée', cancel.json?.subscription?.status === 'canceled');

  const relogin = await call('/api/auth/login', { method: 'POST', body: { email, password: 'NoxAcademy2026' } });
  check('connexion avec le bon mot de passe', relogin.status === 200, `statut ${relogin.status}`);

  console.log('\nProfil et déconnexion');
  const profile = await call('/api/me', {
    method: 'PATCH',
    body: { name: 'Lina Nox', goal: 'Créer un jeu Roblox', level: 'Intermédiaire' },
  });
  check('profil modifié', profile.status === 200 && profile.json?.user?.name === 'Lina Nox');

  const logout = await call('/api/auth/logout', { method: 'POST' });
  check('déconnexion acceptée', logout.status === 200);
  const afterLogout = await call('/api/auth/me');
  check('session révoquée après déconnexion', afterLogout.json?.user === null);

  const protectedCall = await call('/api/dashboard');
  check('tableau de bord protégé (401)', protectedCall.status === 401, `statut ${protectedCall.status}`);
} catch (error) {
  failures.push(`Erreur d'exécution : ${error.message}`);
  console.error(error);
  if (serverLog) console.error('\nJournal serveur :\n', serverLog.slice(-2000));
} finally {
  cleanup();
}

console.log(`\n${passed} vérifications réussies, ${failures.length} échec(s).`);
if (failures.length) {
  failures.forEach((item) => console.error(` - ${item}`));
  process.exit(1);
}
process.exit(0);
