# DevSearch

DevSearch helps you debug errors, understand unfamiliar snippets, build features and find performance problems. Browse **188 topics** or open **Dev tools** from the navigation bar. Search runs in your browser.

The catalogue contains **83,381 searchable entries**: 32,182 reference and recipe cards plus 51,199 links to official documentation across 39 topics. Links open the original manual; they are not worked examples. [Coverage](data/COVERAGE.md) and [source audits](data/SOURCE_AUDIT.md) track gaps. All 188 topics still need independent review before release.

The **164 starter guides** add 642 example cards and 17,917 documentation links to the original 24 topics. They cover common tasks, not complete APIs. See the [selection criteria and refresh instructions](data/starters/README.md). These guides expand the catalogue, not the set of languages that Dev tools parses.

## Developer tools (`/developer-tools`)

Choose a topic, paste code or select local files. **Fix my error** combines error-message search with parser diagnostics and call-site arguments. **Transform** maps functions, imports, callers and potential optimizations in one view. Try `function add(a,b){return a+b}` followed by `add(10)` in JavaScript. Supplying fewer arguments is legal JavaScript, but can indicate a logic mistake.

The deep parser supports JS, JSX, TS, TSX and Python. Other topics retain text-based checks. Click a source location to highlight the definition or add a missing relative import to update the map. Only selected files are available. Dynamic calls, imports and aliases may not resolve; static analysis does not run code or measure performance. Pasted snippets are limited to 12,000 characters. Select up to 40 files (96 KiB each, 512 KiB total). Remove secrets before selecting files. Files stay in memory and are not uploaded to the app server.

**Auto** guesses the syntax of pasted JS, JSX, TS, TSX and Python. Use the parser override for ambiguous code. Each supported file in a mixed project uses its own extension. **Graph** shows callers → selected function → calls. **Files** filters modules and links imports. **Tree** expands nested calls in either direction. This is static analysis, not execution order. Cycles stop at repeated functions; trees are bounded to six levels of calls and 80 links.

**Settings → Browser model → Local guidance** adds a rule-based walkthrough even without browser AI. It defaults to off and does not start a download. On compatible devices, use **Generate locally** for optional AI guidance from a source excerpt and diagnostics. Model downloads require a separate action. No cloud fallback.

## AI / ML workspace (`/tools`)

Load a CSV or try the sample, then choose a prediction goal and target. Preview cleaning steps and apply or undo them. Auto clean trims cells and removes empty and duplicate rows. Choose missing-value and outlier policies separately. Export the cleaned CSV or Python recipe. Charts adapt to column types and can switch between applied edits and original data. Each chart offers PNG, SVG and Python code. Depending on the columns, you can get histograms, category counts, scatter plots, correlation heatmaps, date trends, box plots, missing-value counts and target distributions.

Model Lab generates a Python script and Jupyter notebook for classification, regression, clustering, text classification or forecasting. Training starts from the original CSV, not the cleaning preview. Inspect feature choices for leakage. Run the export in your own Python environment, then enter scores for optimization guidance. Training does not run on the DevSearch server.

## Browse the notebook

Open **Topics** and filter by Languages, Libraries, Tools, Databases, Web or Data & ML. Try `sklearn` → `split dataset`, `Docker` → `list containers`, or `Git` → `see staged changes`. Turn **Folders** off for a flat list. Searching opens matching folders. Search `bs4` to find Web Scraping, with 38 Beautiful Soup recipes for parsing, selecting elements and handling missing tags. JavaScript includes 30 browser recipes, including `localStorage`, DOM events and `fetch` error handling. Another 75 guides cover 22 topics.

You can also search across topics by task: try `list running containers`, `react unique key prop` or `python list index out of range`. **Jump to a result** opens a topic at a known reference title. The grid checks selected task phrases and error wording, not all 83,381 records. It does not prefetch every topic. The selected topic searches its own full data. Try the example buttons to learn useful queries. A small typo dictionary helps with English phrases like `lenght of list`; it leaves API paths and operators alone.

Try `how to find size for array/list/vector` in Python, then switch to JavaScript and try `log`. Use `/` or `Ctrl+K` to focus search and `Escape` to clear it. You can combine a tag with a difficulty filter, browse Python syntax, and change the page size, appearance or motion in Settings.

### Explore a card

Select a result’s title, its body, or **Explore**. **Basics** explains the entry. **Example** shows a practical snippet, expected result or verification step where available. **Advanced** lists details and related lessons. **Resources** keeps the original source and adds a learning guide and topic manual. A link-only result labels any other topic example as a separate lesson. Use the arrow keys to switch tabs and Escape to close without changing the query. Save, tags, Copy and source links still act independently.

Try `git remote add origin` in Git or GitHub. The example uses this repository’s HTTPS address. It is a local configuration example, not a push: inspect `git remote -v` before changing any remote. In CSS, try `button hover` and Tab to the example button. Compare `:hover` with `@media (hover: hover)` and `:focus-visible`. DevSearch only renders a fixed demonstration; it does not run pasted code.

Choose **Topics → Resources** to browse guides and manuals without opening each topic. The guide notes, pitfalls, practice IDs and URLs live in `data/learning.json`; run `python data/build_catalogue.py` after edits. `data/starters/git_basics.json` supplies Git commands under both Git and GitHub. Detailed annotations and live-demo associations are keyed by stable IDs in `client/src/pages/cardLessons.js` so they do not overwrite versioned reference data.

## Notebook tools

- **Compare & debug** (`/study`) shows side-by-side examples for Python, JavaScript, Java and C++, plus searchable error explanations. Examples are displayed, not executed.
- **Save** bookmarks a card. **Saved only** combines with your current filters. History is off by default: opt in on a topic to keep the last six paused searches. Clear history also turns recording off. These lists stay in this browser under your username and topic, not in Supabase. Logging out does not erase browser storage. Avoid sensitive searches on shared devices.
- **Local intent lab** is an optional nearest-centroid experiment for Python, pandas and JavaScript. It uses a small set of labeled phrases, not a language model. It suggests a search without changing normal ranking or sending text to an external service.
- **Settings → Motion studio** offers 12 heading styles, including Page turn, Flip, Spring, Stamp and Ink fade. Pick a style and replay it in the notebook miniature. Card movement, heading accents and button feedback are independent. The existing Instant topic-opening default remains; choosing another preset from Instant selects 230 ms. The preview still demonstrates a style at 460 ms while Instant is selected. Off and device reduced motion disable effects. No timed navigation or per-result entrance animations.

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
| Topics | `client/src/pages/catalogue.js`, `client/public/data/` | Reads the topic and task index and downloads only the selected topic. The JSON is public. |
| Search | `referenceSearch.js`, `sentenceSearch.js`, `quickAnswer.js` in `client/src/pages/` | Prepares an index once per open topic, ranks results in the browser and shows examples for clear matches. Typing does not call Supabase or an AI model. |
| Result cards | `client/src/components/ReferenceCard.jsx`, `CodeBlock.jsx` | Displays syntax, tags, examples, output and source links. Copy feedback belongs to each snippet. |
| Developer tools | `client/src/pages/DeveloperTools.jsx`, `ProjectInspector.jsx`, `codeParser.js`, `projectMap.js` | Checks syntax and arguments, maps selected files and highlights possible optimizations. |
| Browser model | `client/src/pages/BrowserModel.jsx`, `browserModel.js` | Optional on-device explanations using the browser’s `LanguageModel` API. |
| AI / ML workspace (`/tools`) | `client/src/pages/MLTools.jsx`, `dataPrep.js`, `DataCharts.jsx`, `ModelLab.jsx` | Profiles CSVs, previews cleaning, renders downloadable charts and exports training scripts and notebooks. |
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

### Password recovery and changes

- From **Login**, use **Forgot password** for a verified email. Enter the latest six-digit code and confirm the new password. A reset code expires in 10 minutes, allows five incorrect attempts, and is replaced by a resend. Requests for the same account have a 60-second cooldown and a five-email limit per 15-minute window. An unknown address receives the same on-screen response.
- From **Profile**, change a password by entering the current password and confirming a new one. Both flows require signing in again. Old cookies stop working when the stored password hash changes. Sessions issued before this update also need a fresh login. Authenticated session checks now read the account store.
- **Required before enabling recovery:** review `server/migrations/password_recovery.sql` and apply it as the database owner in a staging Supabase project first. It assumes a unique case-insensitive email, `users.email_verified` boolean, and a server-only service-role key. It adds a private challenge table and a restricted RPC; the app never runs migrations automatically. Verify SMTP delivery, service-role permissions and password changes in staging. Do not grant the RPC to public client roles. Reverting app code alone does not revert password changes.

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

`npm run start:server` runs `server/server.js` directly. The `require.main === module` guard starts a listener only in that case. Vercel imports the exported Express app through `api/index.js`, so it does not open a second listener. In development only, the API trusts `localhost` and `127.0.0.1` on ports 5173 and 5000. Production does not add those exceptions. Same-origin requests work without an extra `ALLOWED_ORIGIN` entry.

Build the client with `npm run build`. To serve the build and API from Express behind HTTPS, run `NODE_ENV=production npm run start:server` with the variables above. Keep both `client/dist` and `client/public/data` available. On Vercel, `vercel.json` routes API requests to `api/index.js` and other page routes to the SPA.

- Use HTTPS. Production cookies are `Secure`, `HttpOnly`, and `SameSite=Lax`. Sessions expire seven days after sign-in, not seven days after the last click. The server also checks the expiry timestamp. Registration codes expire after ten minutes. Account responses use `private, no-store`.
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

### Updating guides and documentation links

Edit `data/recipes.py`, `data/developer_guides.py` or `data/soup_cards.py` for worked examples. `data/documentation.py` defines the upstream indexes; `data/documentation_index.json` stores the extracted names and targets. To refresh those links, download each reviewed index into a separate directory using its topic ID as the filename, then pass that directory to `python data/documentation.py`. Skip that step for ordinary recipe changes.

Run `python data/build_catalogue.py` to merge supplements and rebuild the manifest. Run `python -m unittest data.test_soup_cards data.test_catalogue data.test_starters data.polyglot.test_polyglot` and `npm test`. Check that links, grammar rules and recipes are counted separately. Never edit `client/dist` directly.

## Python reference coverage

The generated static reference is pinned to **Python 3.15.3** and indexed from the official, versioned Python documentation. Its **1,004 base records** are listed below, before three supplemental recipes and 7,483 documentation links:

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

Base records link to the official Python documentation. The versioned sources include the [Language Reference](https://docs.python.org/3.15/reference/), [full grammar](https://docs.python.org/3.15/reference/grammar.html), [built-in functions](https://docs.python.org/3.15/builtins/functions.html), [built-in types](https://docs.python.org/3.15/builtins/stdtypes.html), and [built-in exceptions](https://docs.python.org/3.15/builtins/exceptions.html).