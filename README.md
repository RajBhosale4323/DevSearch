# DevSearch ⚡

DevSearch is a React/Vite programming reference app with an Express API for accounts. Syntax search uses public, versioned JSON; Supabase is not a content store. Submissions and review are disabled. See [coverage](data/COVERAGE.md) for current limits. The existing multi-language SQLite database is preserved unchanged as a local backup and is not used to regenerate these static references.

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

## Project layout

```text
DevSearch/
├── client/                 # React/Vite app and public static reference data
│   ├── public/data/        # topic catalogue and reference JSON
│   └── src/                # routes, auth context, pages, components, styles
├── data/
│   ├── build_python_reference.py  # source-driven Python reference generator
│   ├── build_topic_references.py  # data-science lessons and API inventories
│   ├── test_python_reference.py   # Python data/schema/example validation
│   ├── test_topic_references.py   # selected topic coverage and examples
│   └── reference.sqlite    # preserved legacy database; generators leave it alone
├── server/                 # Express API, auth, Supabase and email helpers
├── api/                    # Vercel API entry point
├── vercel.json
└── package.json
```

## Clone this project on another computer

The GitHub repository currently exposes `main` as its branch. From a terminal, use an actual destination folder (not a placeholder path):

```bash
cd ~/code
git clone --branch main https://github.com/RajBhosale4323/DevSearch.git DevSearch
cd ~/code/DevSearch
npm install
npm run dev
```

If `~/code/DevSearch` already exists, do not clone over it. Enter its real path and verify it first with `git rev-parse --show-toplevel` and `git remote -v`.

## Local setup

Requirements: Node.js/npm compatible with the package manifests and Python 3.12+ for the reference-data tests.

```bash
npm install
npm run dev
```

Open **http://localhost:5173**. Vite serves the client and proxies `/api` requests to Express on port `5000`. Stop both development processes with `Ctrl+C`.

Authentication and OTP email require the appropriate local `.env` values. The `.env` file is ignored by Git; never commit it or paste its values into source or logs. The static JSON itself is served by Vite without requiring the reference database.

## Rebuild and validate the reference catalogue

The checked-in public data is enough to run the app. To refresh Python and the data-science inventories, use a dedicated Python 3.13 environment. The official NumPy and pandas archives must match the documentation inventories. If their release changes, revalidate the packages and source versions rather than bypassing the fingerprint check.

```sh
python -m pip install -r data/reference-requirements.txt
export DEVSEARCH_DOCS="$HOME/.cache/devsearch-docs"
mkdir -p "$DEVSEARCH_DOCS"
curl -fL https://numpy.org/doc/2.5/numpy-html.zip -o "$DEVSEARCH_DOCS/numpy-ds.zip"
curl -fL https://pandas.pydata.org/docs/pandas.zip -o "$DEVSEARCH_DOCS/pandas-ds.zip"
python data/build_python_reference.py
python data/build_topic_references.py
python data/build_catalogue.py
python -m unittest data.test_topic_references data.test_python_reference data.test_catalogue
node --test client/src/pages/*.test.js
npm run lint --prefix client
npm run build
python data/build_catalogue.py --release-check
```

Run the builders offline from production traffic: the Python generator writes an intermediate index. The final catalogue builder regenerates the index and `data/COVERAGE.md`. Each topic is loaded only when opened. The API inventories include symbol-only entries where signatures are unavailable; these are **not** verified full coverage. Run the release check before merging or publishing. Review snapshots may contain open gaps; the check is not a Git hook. Independent reviews in `data/reviews/<topic>.json` must record the source URL, version, dataset SHA-256, source-derived expected IDs and `full_syntax_verified` decision. Never derive the expected list from the generated output itself.

## AI/ML tools

Open **AI/ML tools** after signing in to work with CSV files locally. The model suggestions are starting points, not trained models or accuracy estimates. Review cleaning choices and keep the original file. Never put private datasets in `client/public`.

## Backend configuration and deployment

The backend reads `AUTH_SUPABASE_URL`, `AUTH_SUPABASE_KEY`, `SECRET_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `ALLOWED_ORIGIN`, and optional `PORT`. Configure these through a local ignored `.env` or the hosting provider's secret manager; do not put secret values in the repository.

`vercel.json` contains deployment configuration, but public deployment and production auth/session behavior have not been validated. No deployment is performed by the data builder.