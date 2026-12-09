# NOX ACADEMY

Plateforme éducative premium, responsive (PC et mobile), pour apprendre Python, HTML, CSS, JavaScript,
la création de jeux Roblox et Unreal Engine, le design graphique et la 3D.

Design blanc minimaliste et professionnel, contenu pédagogique réel, quiz et exercices notés côté serveur,
suivi de progression et préparation d'abonnement Premium.

## Fonctionnalités

- **Inscription et connexion** — mots de passe hachés avec `scrypt` + sel, sessions opaques stockées en base,
  cookie `httpOnly` / `SameSite=Lax` (durée 30 jours), limitation des tentatives de connexion.
- **Profil et tableau de bord** — édition du profil (nom, bio, objectif, niveau, couleur d'avatar),
  changement de mot de passe, statistiques réelles (leçons terminées, minutes, moyenne aux quiz, série de jours).
- **Catalogue** — 8 parcours : 4 gratuits (Python, HTML, CSS, JavaScript) et 4 Premium
  (Roblox / Luau, Unreal Engine 5, design graphique, design 3D).
- **Leçons** — contenu structuré (paragraphes, sous-titres, blocs de code, listes, encadrés).
- **Quiz et exercices interactifs** — corrigés et notés côté serveur ; les bonnes réponses ne sont jamais
  envoyées au navigateur avant la soumission.
- **Suivi de progression** — progression par cours, leçons terminées, historique d'activité, prochaine leçon.
- **Espace membre** — toutes les pages authentifiées (`/tableau-de-bord`, `/profil`, `/premium`).
- **Premium** — la première leçon de chaque parcours Premium est offerte en aperçu ; les suivantes sont
  verrouillées côté serveur (HTTP 403) jusqu'à l'activation de l'abonnement.
- **Préparation de l'abonnement** — offres mensuelle / annuelle, demande d'abonnement enregistrée en base
  avec le statut `pending`, annulation possible. Aucun encaissement n'est simulé : le paiement réel
  reste à brancher (voir ci-dessous).

## Stack

- **Serveur** : Node.js + Express 5, rendu du client compilé et API sur le même port (`0.0.0.0:$PORT`).
- **Base de données** : SQLite via `sql.js` (WASM, aucune compilation native), fichier persistant
  `data/nox-academy.db`, schéma créé au démarrage et catalogue injecté de façon idempotente.
- **Client** : React 19 + Vite 8 + React Router 7, CSS personnalisé (aucun framework UI).

## Démarrage local

```bash
npm install
npm run build     # compile le client dans dist/
npm start         # serveur sur http://localhost:3000
```

Développement avec rechargement du client :

```bash
npm start         # API sur :3000
npm run dev       # client Vite sur :5173 avec proxy /api
```

Variables d'environnement :

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `PORT` | `3000` | Port d'écoute du serveur |
| `NOX_DATA_DIR` | `./data` | Dossier du fichier SQLite |

## Tests

```bash
npm test
```

Le script démarre le serveur sur une base temporaire et vérifie le parcours complet :
catalogue, inscription, session, quiz, progression, verrou Premium, abonnement, profil, déconnexion.

## API

| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Inscription (nom, email, mot de passe) |
| `POST` | `/api/auth/login` | Connexion |
| `POST` | `/api/auth/logout` | Déconnexion (session révoquée en base) |
| `GET` | `/api/auth/me` | Session courante |
| `PATCH` | `/api/me` | Mise à jour du profil |
| `POST` | `/api/me/password` | Changement de mot de passe |
| `GET` | `/api/courses` | Catalogue avec progression |
| `GET` | `/api/courses/:slug` | Cours et programme |
| `GET` | `/api/lessons/:id` | Leçon, quiz et exercices |
| `POST` | `/api/lessons/:id/quiz` | Soumission du quiz (correction serveur) |
| `POST` | `/api/lessons/:id/exercises` | Soumission des exercices |
| `POST` | `/api/lessons/:id/complete` | Marquer la leçon terminée |
| `GET` | `/api/dashboard` | Statistiques, activité, prochaine leçon |
| `GET` | `/api/plans` | Offres Premium |
| `GET` / `POST` | `/api/subscription` | Abonnement courant / demande d'abonnement |
| `POST` | `/api/subscription/cancel` | Annulation |

## Brancher le paiement réel

`POST /api/subscription` enregistre une demande avec le statut `pending` et n'ouvre **pas** l'accès Premium.
Pour activer un abonnement après paiement confirmé (Stripe, Mollie, etc.) :

1. ajouter la clé secrète du prestataire dans les variables d'environnement du projet ;
2. créer la session de paiement à partir de `plans.code` et `plans.price_cents` ;
3. dans le webhook signé du prestataire, passer `subscriptions.status` à `active` et renseigner
   `started_at` / `renews_at` — la vérification d'accès Premium lit ce statut en base.

## Sécurité

- Mots de passe : `scrypt` (N par défaut de Node, 64 octets), sel aléatoire de 16 octets, comparaison à temps constant.
- Sessions : 32 octets aléatoires, seul le SHA-256 du jeton est stocké ; révocation en base à la déconnexion.
- Cookies `httpOnly`, `SameSite=Lax`, `Secure` en production derrière HTTPS.
- Contrôle d'accès Premium effectué côté serveur sur chaque leçon, exercice et quiz.
- Requêtes SQL entièrement paramétrées, validation des entrées, limite de 64 ko par corps JSON.
