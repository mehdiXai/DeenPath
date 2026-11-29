**English** | [العربية](README.ar.md)

# DeenPath

**Find the right Islamic resources for your everyday life.**
**اكتشف المصادر الإسلامية المناسبة لحياتك اليومية**

DeenPath is a bilingual (Arabic / English) website that helps you find **Quranic verses, supplications (duas)
and hadith** that fit your situation. You describe what you need in your own words, for example
_"I am traveling tomorrow, what can I read?"_. DeenPath then shows related texts from documented sources,
with their original Arabic, an English translation and their references.

**Try it online:** <https://deenpath.onrender.com/>
_(The site runs on free hosting. If it has not been used for a while, the first page can take up to a minute to load.)_

![DeenPath home page](docs/screenshots/home-en.png)

---

## Contents

- [What you can do](#what-you-can-do)
- [Good to know](#good-to-know)
- [Your privacy](#your-privacy)
- [Run DeenPath on your own computer](#run-deenpath-on-your-own-computer)
- [Put your own copy online](#put-your-own-copy-online)
- [Frequently asked questions](#frequently-asked-questions)
- [For developers](#for-developers)
- [Sources and credits](#sources-and-credits)

---

## What you can do

### Describe your situation, in Arabic or English

Type a question or a situation in the search box. You don't need to know the name of a verse or a dua.

| English                                                 | العربية                                             |
| ------------------------------------------------------- | --------------------------------------------------- |
| I am traveling tomorrow. What supplications can I read? | سأذهب في رحلة غداً، ما الأدعية التي يمكنني قراءتها؟ |
| I want to learn more about patience in Islam.           | أريد معرفة المزيد عن الصبر في الإسلام.              |
| I am looking for Quranic verses about gratitude.        | أبحث عن آيات قرآنية تتحدث عن الشكر.                 |
| I want to find supplications before sleeping.           | أريد معرفة الأدعية قبل النوم.                       |

Results are grouped in three tabs: **Quran**, **Duas** and **Hadith**. Each result shows:

- the **original Arabic text**, exactly as published by the source;
- the **English translation** when the source provides one;
- the **reference** (surah and verse, hadith collection and number, source of the dua);
- a small label explaining **why it was suggested**, for example "Matching topic".

At the top of the results, DeenPath shows how it understood your request and which words it searched for.

![Search results in English](docs/screenshots/search-en.png)

![Search results in Arabic](docs/screenshots/search-ar.png)

### Read a resource in detail

Open **View details** on any result to:

- listen to the **recitation** of a verse;
- read a **tafsir** (commentary) from four sources, in English or Arabic, with its author;
- go to the **previous or next verse**, or the next hadith in the same collection;
- see **related resources**;
- **copy** or **share** the text with its reference.

![A verse with its tafsir](docs/screenshots/verse-tafsir-en.png)

### Browse by topic

The **Categories** page offers 16 topics (patience, gratitude, travel, sleep, parents, forgiveness…). Each
topic opens a page with related verses, duas and hadith.

![Categories in Arabic](docs/screenshots/categories-ar.png)

### Daily discovery

The home page shows a verse, a dua and a hadith that change every day.

### Create a free account (optional)

Searching never requires an account. With an account you can also:

- save resources to your **favorites**;
- organise them into your own **collections** (for example "Morning duas");
- find your previous searches in your **search history**, then repeat or delete them;
- choose your preferred language, switch off the history, or **delete your account** at any time.

### Arabic and English

Use the language button at the top of the page. The whole site switches language, and in Arabic the layout
reads from right to left. Your choice is remembered. The site works on phones, tablets and computers.

<img src="docs/screenshots/mobile-home-ar.png" alt="DeenPath on a phone, in Arabic" width="300">

---

## Good to know

- **DeenPath is not a fatwa service.** It helps you _find_ texts; it does not give religious rulings or
  personal advice. If you ask whether something is permitted or forbidden, DeenPath reminds you to consult a
  qualified scholar.
- **The texts come from documented sources**, never from artificial intelligence. Verses, duas and hadith
  are retrieved from [UmmahAPI](https://ummahapi.com). An AI model (Google Gemini) is only used to understand
  your question and choose search words. It never writes, changes or translates religious texts.
- **If the AI is temporarily unavailable**, DeenPath automatically uses a simpler keyword search and tells
  you so. Results may then be a little less precise.
- **Translations are in English.** The interface is in Arabic and English. When a source has no
  translation for a text, DeenPath says so rather than inventing one.
- **Hadith grades** (such as _Sahih_) are shown only when the source provides them.
- **Categories are a navigation aid** chosen for this site, not an official religious classification.

---

## Your privacy

- You can search **without an account**, and those searches are not saved.
- With an account, DeenPath stores your username, email, a securely encrypted password, your favorites
  and collections, and, if you leave it on, your recent search history (at most 200 searches).
- To understand your question, its text is sent to Google Gemini **without** your name, email or account details.
- There are no advertising or tracking cookies.

The full policy is on the **Privacy Policy** page of the site.

---

## Run DeenPath on your own computer

You can run DeenPath on Windows, macOS or Linux. Choose **one** of the two methods below.

### Step 1 — Get the code

- **Download:** on this GitHub page, click the green **Code** button, then **Download ZIP**, and unzip it.
  On Windows, unzip it in a simple folder such as `C:\Projects\deenpath`. Avoid OneDrive-synchronised
  folders such as the Desktop or Documents.
- **Or with Git:**

  ```bash
  git clone https://github.com/mehdiXai/deenpath.git
  ```

### Step 2 — Create your settings file

In the `deenpath` folder, make a copy of **`.env.example`** and name it **`.env`**.

**It works as it is.** If you want the AI search assistant, open `.env` with a text editor and paste a
free Google Gemini key after `GEMINI_API_KEY=`. You can create one at
<https://aistudio.google.com/apikey>. Without a key, DeenPath uses keyword search.

> On Windows, files starting with a dot may be hidden. In File Explorer, open **View** and tick
> **Hidden items**.

### Method A — with Docker (easiest)

1. Install **Docker Desktop** from <https://www.docker.com/products/docker-desktop/>.
2. **Open Docker Desktop** and wait until it shows **"Engine running"**.
3. Open a terminal in the `deenpath` folder (on Windows: PowerShell) and run:

   ```bash
   docker compose up --build
   ```

   The first start takes a few minutes.

4. Open <http://localhost:8000> in your browser.

To stop DeenPath, press `Ctrl + C` in the terminal. To start it again later, run `docker compose up`.

### Method B — without Docker

Install **Python 3.12 or newer** from <https://www.python.org/downloads/>; on Windows, tick
**"Add python.exe to PATH"** during installation. Then install **Node.js 22 LTS** from <https://nodejs.org/>.

Open **two terminals** in the `deenpath` folder.

**Terminal 1 — the server.** On Windows (PowerShell):

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m alembic upgrade head
python -m app.database.seed
python -m uvicorn app.main:app --port 8000
```

On macOS / Linux:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m alembic upgrade head
python -m app.database.seed
python -m uvicorn app.main:app --port 8000
```

**Terminal 2 — the website:**

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173> in your browser.

Next time, you only need the last command of each terminal. In terminal 1, first go into the `backend`
folder and activate the environment again with `.venv\Scripts\activate` on Windows, or
`source .venv/bin/activate` on macOS / Linux.

---

## Put your own copy online

DeenPath includes everything needed to publish it on [Render](https://render.com), which has a free plan:

1. Put the code in your own GitHub repository.
2. On Render, choose **New → Blueprint** and select your repository. The included `render.yaml` creates
   the website and its PostgreSQL database.
3. Paste your Gemini key (and, optionally, your UmmahAPI key) when Render asks for them.

A detailed step-by-step guide, in French, is in **[docs/GUIDE-HEBERGEMENT.md](docs/GUIDE-HEBERGEMENT.md)**.
Any other host that accepts a `Dockerfile` also works.

---

## Frequently asked questions

**The online site takes a long time to open.**
Free hosting puts the site to sleep when nobody uses it. The first visit wakes it up, which can take up to
a minute; after that it is fast.

**I see "Keyword search" instead of "AI interpretation".**
The AI assistant is busy or not configured. DeenPath still works, with simpler keyword matching.

**My search found nothing.**
Try other words, or name the topic directly (for example "patience", "travel", "sleep"). You can also
browse the **Categories** page.

**Do I need an account?**
No. An account is only needed to save favorites, create collections and keep a search history.

**Docker says it cannot connect, or mentions `dockerDesktopLinuxEngine`.**
Docker Desktop is not running. Open it and wait for "Engine running". On Windows, Docker Desktop also
needs WSL: run `wsl --install` in an administrator PowerShell, then restart the computer.

**"Port already in use".**
Another program is using port 8000 or 5173. Close it, or restart your computer.

**I logged out unexpectedly after restarting DeenPath on my computer.**
That is expected when `JWT_SECRET_KEY` is empty in `.env`: a temporary key is used, so sessions reset on
restart. Put a long random value there to stay logged in.

---

## For developers

| Part             | Technologies                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------ |
| Website          | React 19, TypeScript, Vite, Tailwind CSS, React Router, i18next (Arabic RTL / English LTR) |
| Server           | Python, FastAPI, Pydantic, SQLAlchemy (async), Alembic, HTTPX                              |
| Database         | PostgreSQL (SQLite for a quick local run)                                                  |
| Content          | UmmahAPI (Quran, duas, hadith, tafsir)                                                     |
| Search assistant | Google Gemini (structured JSON), keyword fallback, explainable ranking                     |
| Security         | Argon2 password hashing, JWT sessions, rate limiting, strict security headers              |

```
deenpath/
├── backend/      FastAPI server: app/ (api, core, models, schemas, services, prompts), alembic/, tests/
├── frontend/     React website: src/ (components, pages, contexts, i18n, services), e2e/ (Playwright)
├── docs/         technical documentation and screenshots
├── Dockerfile    production image (server + built website)
├── docker-compose.yml   local stack: PostgreSQL + DeenPath
└── render.yaml   one-click deployment on Render
```

**Tests**

```bash
cd backend && pip install -r requirements-dev.txt && pytest --cov
```

```bash
cd frontend && npm run test:coverage
```

```bash
cd frontend && npm run test:e2e
```

**Technical documentation**

| Document                                                   | Content                                                          |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| [docs/implementation-plan.md](docs/implementation-plan.md) | Architecture and design decisions                                |
| [docs/api-integration.md](docs/api-integration.md)         | How UmmahAPI is used, verified endpoints and limits              |
| [docs/ai-integration.md](docs/ai-integration.md)           | The AI search assistant, its safeguards and the keyword fallback |
| [docs/database.md](docs/database.md)                       | Database schema (entity-relationship diagram)                    |
| [docs/testing.md](docs/testing.md)                         | Testing methodology and results                                  |
| [docs/security.md](docs/security.md)                       | Security and privacy measures                                    |
| [docs/GUIDE-HEBERGEMENT.md](docs/GUIDE-HEBERGEMENT.md)     | Step-by-step installation and hosting guide (French)             |

---

## Sources and credits

- Islamic content served by **[UmmahAPI](https://ummahapi.com)**, offered as sadaqah jariah.
- Quran text: **[Tanzil.net](https://tanzil.net)** (CC BY 3.0). Translations: **[quran.com](https://quran.com)**.
- Hadith data: **fawazahmed0/hadith-api**.
- Request interpretation: **Google Gemini**.
- Fonts: Inter, Noto Sans Arabic and Amiri Quran (Google Fonts). Icons: Lucide.

DeenPath was developed as a university software engineering project.
