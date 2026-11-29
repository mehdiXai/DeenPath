# Guide : récupérer DeenPath, le mettre sur GitHub et l'héberger

Ce guide te permet de tout faire **seule**, sur un autre ordinateur, étape par étape.
Durée totale : environ 1 h la première fois.

---

## Étape 0 — Protéger tes clés API

1. Les clés **Gemini** (<https://aistudio.google.com/apikey>) et **UmmahAPI** (<https://www.ummahapi.com>)
   sont personnelles. Si une clé a été partagée par erreur (message, capture d'écran…), supprime-la et
   crées-en une nouvelle.
2. Ne mets **jamais** ces clés dans un fichier envoyé sur GitHub. Elles vont uniquement dans le fichier
   `.env` (sur ton PC) ou dans les « Environment variables » de l'hébergeur.

> Le projet est fourni **sans** fichier `.env`, justement pour que les clés ne voyagent jamais avec le code.

---

## Étape 1 — Transférer le projet

1. Télécharge `deenpath-projet.zip` sur ce PC.
2. Copie-le sur l'autre PC (clé USB, Google Drive, e-mail…).
3. Décompresse-le dans un dossier **hors de OneDrive**, par exemple `C:\Projets\deenpath` (Windows) ou
   `~/deenpath` (Mac/Linux). Le Bureau et les Documents de Windows sont souvent synchronisés par OneDrive.
   OneDrive essaierait alors d'envoyer des dizaines de milliers de petits fichiers (`node_modules`, `.venv`),
   ce qui ralentit tout et peut bloquer l'installation.

Tu dois voir : `backend/`, `frontend/`, `docs/`, `Dockerfile`, `docker-compose.yml`, `render.yaml`,
`README.md`, `.env.example`, `.gitignore`.

> Les fichiers qui commencent par un point (`.env.example`, `.gitignore`) peuvent être cachés.
> Windows : Explorateur → Affichage → cocher « Éléments masqués ». Mac : `Cmd + Maj + .`

---

## Étape 2 — Installer les outils sur le nouveau PC

| Outil | Pour quoi | Téléchargement |
|---|---|---|
| **Git** | envoyer le code sur GitHub | <https://git-scm.com/downloads> (garde les options par défaut) |
| **Python 3.12 ou 3.13** | le backend | <https://www.python.org/downloads/>. Sous Windows, **coche « Add python.exe to PATH »** |
| **Node.js 22 LTS** | le frontend | <https://nodejs.org/> |
| *(optionnel)* **Docker Desktop** | tout lancer en une commande | <https://www.docker.com/products/docker-desktop/> |
| *(optionnel)* **GitHub Desktop** | GitHub sans ligne de commande | <https://desktop.github.com/> |

Vérifie dans un terminal (Windows : « PowerShell » ; Mac : « Terminal ») :

```bash
git --version
```

```bash
python --version
```

```bash
node --version
```

(Sur Mac/Linux, la commande Python peut être `python3`.)

---

## Étape 3 — Créer ton fichier `.env`

Dans le dossier du projet, fais une copie de `.env.example` et nomme-la `.env`.
**Ce fichier fonctionne tel quel** pour un essai. Optionnellement, ouvre-le avec un éditeur de texte et :

- colle ta clé Gemini après `GEMINI_API_KEY=`. Sans clé, la recherche fonctionne quand même, avec la
  recherche par mots-clés ;
- colle ta clé UmmahAPI après `UMMAH_API_KEY=`. C'est facultatif : elle augmente seulement la limite de requêtes.

Les autres lignes peuvent rester telles quelles :

- `DATABASE_URL` : sans Docker, la base est un simple fichier `backend/deenpath.db`, créé automatiquement ;
- `POSTGRES_PASSWORD` : avec Docker, c'est le mot de passe de la base PostgreSQL que Docker crée sur ton PC.
  Tu peux garder la valeur proposée, ou écrire n'importe quel mot de passe (lettres et chiffres) : il n'y a
  aucun compte à créer ailleurs ;
- `JWT_SECRET_KEY` : vide pour un essai local (un secret temporaire est généré). Pour l'hébergement en
  ligne, Render en génère un automatiquement.

---

## Étape 4 — Lancer DeenPath sur ton PC (pour vérifier que tout marche)

### Option A — avec Docker (une seule commande)

1. **Démarre l'application Docker Desktop** (menu Démarrer → « Docker Desktop ») et attends que le bas de
   sa fenêtre indique **« Engine running »** (point vert). Docker ne fonctionne pas tant que Docker Desktop
   n'est pas lancé.
2. Vérifie dans PowerShell : la commande suivante doit afficher une section **Server** sans erreur.

   ```bash
   docker version
   ```

3. Lance DeenPath depuis le dossier du projet :

   ```bash
   docker compose up --build
   ```

Ouvre <http://localhost:8000>. Pour arrêter : `Ctrl + C`.

### Option B — sans Docker (2 terminaux)

**Terminal 1 — backend**

Windows (PowerShell) :

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m alembic upgrade head
python -m app.database.seed
python -m uvicorn app.main:app --reload --port 8000
```

Mac / Linux :

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m alembic upgrade head
python -m app.database.seed
python -m uvicorn app.main:app --reload --port 8000
```

> Si PowerShell refuse `activate` : lance une fois
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, puis réessaie.

**Terminal 2 — frontend**

```bash
cd frontend
npm install
npm run dev
```

Ouvre <http://localhost:5173>. Essaie une recherche en arabe et en anglais, crée un compte, enregistre un favori.

---

## Étape 5 — Mettre le projet sur GitHub

### 5.1 Créer le dépôt (sur le site)

1. Crée un compte sur <https://github.com> (si tu n'en as pas).
2. En haut à droite : **+** → **New repository**.
3. Nom : `deenpath`. Visibilité : **Private** (conseillé) ou Public.
4. **Ne coche rien** (pas de README, pas de .gitignore, pas de licence) → **Create repository**.
5. Garde la page ouverte : elle affiche l'adresse du dépôt, du type
   `https://github.com/TON-PSEUDO/deenpath.git`.

### 5.2 Envoyer le code

**Avec GitHub Desktop (sans commandes)** : File → Add local repository → choisis le dossier du projet →
« create a repository » s'il le propose → vérifie que `.env` **n'apparaît pas** dans la liste des fichiers →
écris un message (« Version initiale ») → **Commit to main** → **Publish repository**.

**Avec la ligne de commande** (dans le dossier du projet) :

1. Ton identité (une seule fois par PC) :

   ```bash
   git config --global user.name "Ton Nom"
   ```

   ```bash
   git config --global user.email "ton-email@exemple.com"
   ```

2. Initialiser le dépôt :

   ```bash
   git init -b main
   ```

   ```bash
   git add .
   ```

3. **Vérification importante** : la commande suivante ne doit **pas** afficher `.env`
   (seulement `.env.example`), ni `node_modules`, ni `.venv` :

   ```bash
   git status
   ```

4. Enregistrer et envoyer :

   ```bash
   git commit -m "DeenPath : version initiale"
   ```

   ```bash
   git remote add origin https://github.com/TON-PSEUDO/deenpath.git
   ```

   ```bash
   git push -u origin main
   ```

   Au premier `push`, une fenêtre de connexion GitHub s'ouvre (Windows) : connecte-toi dans le navigateur.
   Sur Mac/Linux, si on te demande un mot de passe, utilise un **token** et non ton mot de passe :
   GitHub → Settings → Developer settings → Personal access tokens.

Recharge la page GitHub : ton code est en ligne.

**Pour les modifications suivantes** :

```bash
git add .
```

```bash
git commit -m "Décris ta modification"
```

```bash
git push
```

---

## Étape 6 — Héberger DeenPath en ligne (Render)

Le projet contient un `Dockerfile` (le site et l'API dans un seul conteneur) et un `render.yaml`
(il crée automatiquement le site **et** la base PostgreSQL sur Render).

1. Crée un compte sur <https://render.com> avec **« Sign in with GitHub »**.
2. **New** → **Blueprint** → autorise Render à accéder à ton dépôt `deenpath` → sélectionne-le.
3. Render lit `render.yaml` et propose de créer :
   - `deenpath` (Web Service, Docker),
   - `deenpath-db` (PostgreSQL).
4. Il te demande les valeurs secrètes : colle ta clé **GEMINI_API_KEY** et ta clé **UMMAH_API_KEY**.
   `JWT_SECRET_KEY` est générée automatiquement, et `DATABASE_URL` est reliée automatiquement à la base.
5. Clique sur **Apply / Deploy**. La première construction prend environ 5 à 10 minutes (onglet « Logs »).
6. Une fois « Live », ton site est à une adresse du type `https://deenpath-xxxx.onrender.com`.

**Vérifier** : ouvre `https://TON-ADRESSE.onrender.com/api/health`. Tu dois voir `"status":"ok"` et
`"database":"ok"`. Puis teste une recherche sur la page d'accueil.

**Mises à jour** : chaque `git push` sur `main` redéploie automatiquement le site.

### À savoir sur l'offre gratuite de Render (vérifie les conditions actuelles sur leur site)

- Le service **s'endort** après une période d'inactivité. Le premier chargement suivant peut prendre
  environ 1 minute. C'est normal, et suffisant pour une démonstration.
- La base PostgreSQL gratuite a une **durée de vie limitée**. Pour une base qui dure, crée une base
  gratuite sur <https://neon.tech>, copie son adresse de connexion (`postgresql://…`) et colle-la dans
  Render → service `deenpath` → **Environment** → `DATABASE_URL`.
- Avant la soutenance, ouvre le site quelques minutes à l'avance pour le « réveiller ».

### Autres hébergeurs possibles

Tout hébergeur qui accepte un **Dockerfile** fonctionne (Railway, Fly.io, Koyeb, un VPS avec Docker…).
Il suffit de fournir les variables : `DATABASE_URL`, `JWT_SECRET_KEY`, `GEMINI_API_KEY`, `UMMAH_API_KEY`
(et `ENVIRONMENT=production`, déjà inclus dans l'image).

---

## Étape 7 — Lancer les tests (optionnel, utile pour le rapport)

```bash
cd backend
pip install -r requirements-dev.txt
python -m pytest --cov
```

```bash
cd frontend
npm run test:coverage
```

Les tests de bout en bout (`npm run test:e2e`) demandent Playwright :
`npx playwright install chromium`, puis la commande. Ils sont décrits dans `docs/testing.md`.

---

## Problèmes fréquents

| Symptôme | Solution |
|---|---|
| `open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified` | Docker Desktop n'est pas démarré : lance-le et attends « Engine running ». S'il ne démarre pas, voir la ligne suivante, ou utilise l'option B (sans Docker) |
| Docker Desktop demande WSL ou affiche une erreur au démarrage | PowerShell **en administrateur** : `wsl --install`, puis redémarre le PC. Si l'erreur parle de virtualisation, active-la dans le BIOS (« Intel VT-x » ou « AMD-V / SVM ») |
| `localhost:8000` affiche `{"error": {"code": "http_error", "message": "Not Found"}}` | Dans `.env`, supprime la ligne `FRONTEND_DIST_DIR=` (ou mets un `#` devant), puis `docker compose up --build --force-recreate` |
| `POSTGRES_PASSWORD` manquant au lancement de Docker | Le fichier `.env` n'existe pas ou la ligne `POSTGRES_PASSWORD=` est vide (voir étape 3) |
| Installation très lente ou erreurs de fichiers verrouillés | Le projet est dans OneDrive : déplace-le dans `C:\Projets\deenpath` |
| `python` n'est pas reconnu | Réinstalle Python en cochant « Add to PATH », ou utilise `py` (Windows) / `python3` (Mac) |
| `npm` n'est pas reconnu | Réinstalle Node.js, puis ferme et rouvre le terminal |
| Port 8000 ou 5173 déjà utilisé | Ferme l'autre programme, ou change le port (`--port 8001`) |
| Le site s'affiche mais les recherches échouent | Le backend (terminal 1) doit tourner ; regarde ses messages d'erreur |
| « Advanced interpretation is temporarily unavailable » | Gemini est occupé ou la clé est invalide : la recherche par mots-clés prend le relais, c'est prévu |
| `git push` refusé (authentication) | Connecte-toi via la fenêtre du navigateur, ou utilise un token GitHub |
| `.env` apparaît dans `git status` | **Ne commit pas.** Vérifie que `.gitignore` est bien présent à la racine du projet |
| Le build Render échoue | Onglet « Logs » sur Render ; vérifie que le dépôt contient bien `Dockerfile` et `render.yaml` à la racine |
| `/api/health` indique `"database":"unavailable"` | Vérifie la variable `DATABASE_URL` sur Render |

---

## Où trouver quoi dans le projet

| Document | Contenu |
|---|---|
| `README.md` | Présentation et commandes |
| `docs/implementation-plan.md` | Architecture, phases et écarts justifiés par rapport au cahier des charges |
| `docs/api-integration.md` | Tests réels de l'API UmmahAPI et limites découvertes |
| `docs/ai-integration.md` | Fonctionnement de l'assistant de recherche IA et du mode de secours |
| `docs/database.md` | Schéma de la base (diagramme entité-relation) |
| `docs/testing.md` | Méthodologie de test et résultats |
| `docs/security.md` | Revue de sécurité et vie privée |
