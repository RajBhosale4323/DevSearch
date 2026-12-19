# DevSearch

DevSearch is a searchable notebook for programming. Pick a topic, type a question or a piece of syntax, and copy an example or open its source. The checked-in catalogue has **31,393 entries across 24 topics**. These are reference cards, not a claim of complete coverage. See [the coverage report](data/COVERAGE.md) for gaps.

Try `how to find size for array/list/vector` in Python, then switch to JavaScript and try `log`. Use `/` or `Ctrl+K` to focus search and `Escape` to clear it. You can combine a tag with a difficulty filter, browse Python syntax, and change the page size, appearance or motion in Settings.

## Notebook tools

- **Compare & debug** (`/study`) shows side-by-side examples for Python, JavaScript, Java and C++, plus searchable error explanations. Examples are displayed, not executed.
- **Save** bookmarks a card. **Saved only** combines with your current filters. History is off by default: opt in on a topic to keep the last six paused searches. Clear history also turns recording off. These lists stay in this browser under your username and topic, not in Supabase. Logging out does not erase browser storage. Avoid sensitive searches on shared devices.
- **Local intent lab** is an optional nearest-centroid experiment for Python, pandas and JavaScript. It uses a small set of labeled phrases, not a language model. It suggests a search without changing normal ranking or sending text to an external service.
- Page turns follow the launch setting. System reduced motion and Motion Off override animation. Results appear without a stagger.

For the catalogue evidence and outstanding release requirements, see [verification notes](data/VERIFICATION.md).

## Run locally

Use Node.js 22.12 or newer with npm. You do not need Python or SQLite to run the app. In a new directory, clone the repository once:

```sh
set -e
git clone https://github.com/RajBhosale4323/DevSearch.git DevSearch
cd DevSearch
```

If you already have a checkout, open its root instead. Check `git status -sb` before editing. From the root:

```sh
set -e
npm install
# Create a local config only if you don't already have one.
test -e .env || cp .env.example .env
npm run dev
```

Open **http://localhost:5173**. Vite serves the client and forwards `/api` to Express on port 5000. `npm start` is also a development shortcut. Stop both with `Ctrl+C`. If you change `PORT`, update the Vite proxy target to match.

You can build, run tests and inspect `/data/index.json` without credentials. The app's topic, profile, settings and tools screens require a signed-in account. Login needs a configured account database. Registration also needs working email delivery.

## What runs where

| Area | Start here | What it does |
| --- | --- | --- |
| Pages and sign-in | `client/src/App.jsx`, `client/src/context/AuthContext.jsx`, `client/src/accountApi.js` | Loads pages on demand, checks the session, and handles account requests. |
| Topics | `client/src/pages/catalogue.js`, `client/public/data/` | Reads the index and downloads only the selected topic. The JSON is public. |
| Search | `referenceSearch.js`, `sentenceSearch.js`, `quickAnswer.js` in `client/src/pages/` | Prepares an index once per open topic, ranks results in the browser and shows examples for clear matches. Typing does not call Supabase or an AI model. |
| Result cards | `client/src/components/ReferenceCard.jsx`, `CodeBlock.jsx` | Displays syntax, tags, examples, output and source links. Copy feedback belongs to each snippet. |
| CSV and model guidance | `client/src/pages/MLTools.jsx`, `mlTools.js` | Cleans CSVs and suggests starting models locally. No dataset upload, training or accuracy prediction. |
| Server | `server/server.js`, `server/accounts.js`, `server/security.js`, `server/publicFiles.js` | Connects the account API, browser protections and static files. `api/index.js` exports the same app for Vercel. |
| Data maintenance | `data/` | Builds and checks references offline. The legacy `data/reference.sqlite` backup is not used by the app. |

CSV files must be UTF-8, at most 2 MiB, with unique headers, up to 10,000 rows, 100 columns and 200,000 data cells. Keep your original. Export prefixes formula-like cells with an apostrophe. Never put private files in `client/public/`.

Submission and admin review were already disabled. Their page files remain in the repository. The account API does not accept syntax submissions.

## Account configuration

See [`.env.example`](.env.example) for variable names. Keep credentials in an ignored `.env` or your host's secret manager. Never put them in `VITE_*`, screenshots, logs or Git.

| Variable | Purpose |
| --- | --- |
| `AUTH_SUPABASE_URL`, `AUTH_SUPABASE_KEY` | Server-only access to the Supabase `users` table. Login reads `username`, `email` and `password_hash`. Registration also writes `email_verified`. Enforce unique usernames and emails in the database, consistent with case-insensitive lookup. |
| `SECRET_KEY` | Use one stable, randomly generated secret across instances. Production rejects values shorter than 32 bytes. Without it, development generates a temporary key. Changing it ends existing sessions and pending registrations. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | Verification email. Port 465 uses TLS immediately. Other ports (default 587) require STARTTLS in production. `MAIL_FROM` defaults to `SMTP_USER`. |
| `ALLOWED_ORIGIN` | Optional comma-separated list of additional trusted frontend origins, including scheme and port if needed, without a trailing slash. Do not use `*`. The bundled client uses same-origin `/api`. |
| `TRUST_PROXY_HOPS` | Defaults to zero for direct Express and one when `VERCEL=1`. Set a hop count only when every request passes through that many trusted proxies and they replace forwarded headers. |
| `PORT`, `NODE_ENV` | Express port (default 5000) and runtime mode. Set `NODE_ENV=production` on the host, not when installing development tools. |

## Test and measure

```sh
set -e
npm test
npm run lint
npm run build
npm run bench:search
npm run check:traffic
git diff --check
```

- `npm test` covers search, settings, CSV tools and the account API. Server tests use local fixtures instead of a real database or SMTP account.
- `bench:search` prints index preparation times, top results and warm query median and p95. It does not measure browser rendering.
- `check:traffic` starts a temporary loopback server, verifies a compressed topic byte for byte, then runs 120 requests across eight clients. It checks session status, index revalidation and compressed Python data. It never targets a live site or creates accounts. This is a smoke test, not a capacity figure.

For a manual check, try registration, email verification, login, profile and logout with a dedicated test account. Check search, tags, copy, paging and settings at desktop and mobile widths. Try the sample CSV and download the cleaned result.

## Before hosting

Build the client with `npm run build`. To serve the build and API from Express behind HTTPS, run `NODE_ENV=production npm run start:server` with the variables above. Keep both `client/dist` and `client/public/data` available. On Vercel, `vercel.json` routes API requests to `api/index.js` and other page routes to the SPA.

- Use HTTPS. Production cookies are `Secure`, `HttpOnly`, and `SameSite=Lax`. Sessions expire after seven days. Registration codes expire after ten minutes. Account responses use `private, no-store`.
- Express compresses public responses. It revalidates the index and unversioned data and caches matching per-topic revisions and fingerprinted assets for a year. Vercel static data uses revalidation. Publish data and its matching index together.
- The built-in request limits are **per process**. Before running multiple instances, configure shared rate limiting and shared verification state for consistent attempt limits and one-time code consumption. Check the real proxy chain, cookie behavior, database constraints, email delivery and expected traffic in staging.
- Run the catalogue release check below. An unreviewed topic or stale manifest fails the check even if app tests pass. Nothing in these commands deploys the app.

## Rebuild and validate the reference catalogue

The checked-in public data is enough to run the app. To refresh Python and the data-science inventories, use a dedicated Python 3.13 environment. The official NumPy and pandas archives must match the documentation inventories. If their release changes, revalidate the packages and source versions rather than bypassing the fingerprint check.

```sh
set -e
python -m pip install -r data/reference-requirements.txt
export DEVSEARCH_DOCS="$HOME/.cache/devsearch-docs"
mkdir -p "$DEVSEARCH_DOCS"
curl -fL https://numpy.org/doc/2.5/numpy-html.zip -o "$DEVSEARCH_DOCS/numpy-ds.zip"
curl -fL https://pandas.pydata.org/docs/pandas.zip -o "$DEVSEARCH_DOCS/pandas-ds.zip"
python data/build_python_reference.py
python data/build_topic_references.py
python data/build_catalogue.py
python -m unittest data.test_topic_references data.test_python_reference data.test_catalogue data.polyglot.test_polyglot
npm test
npm run lint
npm run build
python data/build_catalogue.py --release-check
```

Run the builders offline from production traffic: the Python generator writes an intermediate index. The final catalogue builder regenerates the index and `data/COVERAGE.md`. Each topic is loaded only when opened. The API inventories include symbol-only entries where signatures are unavailable; these are **not** verified full coverage. Run the release check before merging or publishing. Review snapshots may contain open gaps; the check is not a Git hook. Independent reviews in `data/reviews/<topic>.json` must record the source URL, version, dataset SHA-256, source-derived expected IDs and `full_syntax_verified` decision. Never derive the expected list from the generated output itself.

## Python reference coverage

The generated static reference is pinned to **Python 3.15.3** and indexed from the official, versioned Python documentation. It contains **1,004 records**:

| Record family | Count |
|---|---:|
| Formal grammar productions | 208 |
| Language Reference sections | 281 |
| Built-in type reference sections | 65 |
| Built-in function entries | 61 |
| Built-in type constructors | 21 |
| Built-in type methods and protocols | 239 |
| Built-in exception classes | 72 |
| Exception attributes and methods | 37 |
| Operator groups with tested examples | 20 |

Records carry tags, stable IDs, Python version metadata, source links, signatures, and version/deprecation notes where documented. Selected examples and expected output are included; the formal grammar and source links cover forms for which a short example would be misleading. The full standard library module APIs, third-party packages, and CPython C API are out of scope. This is a versioned reference index, not a claim that every standard-library API is included.

Each data record links directly to its official Python documentation page. The versioned sources include the [Language Reference](https://docs.python.org/3.15/reference/), [full grammar](https://docs.python.org/3.15/reference/grammar.html), [built-in functions](https://docs.python.org/3.15/builtins/functions.html), [built-in types](https://docs.python.org/3.15/builtins/stdtypes.html), and [built-in exceptions](https://docs.python.org/3.15/builtins/exceptions.html).
