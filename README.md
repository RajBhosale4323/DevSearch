# DevSearch ⚡

DevSearch is a programming-language reference and syntax search app with a notebook-inspired interface. The latest snapshot serves versioned static reference data from the Vite client and uses an Express API with Supabase for authentication, user data, and syntax-submission workflows.

## Current features

- React + Vite single-page client with React Router and responsive notebook styling.
- Searchable language directory and language references loaded from `client/public/data/` JSON files; the browser does not need the Express service to fetch reference entries.
- Search across syntax titles, statements, descriptions, examples, and tags, plus difficulty/tag filters, copy buttons, and official-documentation links.
- Language launch animation preferences, including reduced-motion handling.
- Express authentication endpoints, registration OTP flow, profile/settings pages, user syntax submissions, and admin review routes.
- Supabase-backed account/content access and Nodemailer OTP delivery, configured via environment variables.

The static index currently contains 19 languages. Dataset counts and coverage vary by language; imported legacy entries are explicitly not an exhaustive or newly version-verified reference. See the metadata in `client/public/data/index.json` and each language JSON file.

## Project layout

```text
DevSearch/
├── client/                 # React/Vite app and public static reference JSON
│   ├── public/data/        # index.json and one JSON file per language
│   └── src/                # routes, auth context, pages, components, styles
├── data/
│   ├── build_static_reference.py  # regenerate SQLite + public JSON from preserved export
│   └── reference.sqlite    # editable/imported reference source database
├── server/                 # Express API, auth, Supabase and email helpers
├── api/                    # Vercel API entry point (when configured)
├── vercel.json
└── package.json            # root development/build/start scripts
```

## Local setup

Requirements: Node.js/npm compatible with the versions declared in the package manifests, plus Python 3 for regenerating the reference dataset.

1. Install dependencies from the repository root:

   ```bash
   npm install
   ```

   The root install script also installs the client and server dependencies.

2. Configure a local `.env` file (never commit it). The current server reads these variable names where needed:

   - `AUTH_SUPABASE_URL`, `AUTH_SUPABASE_KEY`
   - `CONTENT_SUPABASE_URL`, `CONTENT_SUPABASE_KEY`
   - `SECRET_KEY`
   - `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`
   - `ALLOWED_ORIGIN` (comma-separated allowed production frontend origins)
   - `PORT` (optional; defaults to `5000`)

   Keep credentials in your local environment or deployment secret manager. Do not paste them into source files, logs, or issues. Email and Supabase-backed account/admin features require valid configuration; the static public reference files can be served without account credentials.

3. Start the client and API together:

   ```bash
   npm run dev
   ```

   Open **http://localhost:5173** on this computer. Vite serves the client and proxies `/api` requests to the Express server at port `5000`. Stop the development server with `Ctrl+C`.

## Build and production-style local run

```bash
npm run build
npm start
```

The Express server serves the built client from `client/dist` on port `5000` (or the configured `PORT`). Open **http://localhost:5000**. Production mode requires `SECRET_KEY` and valid service configuration for the features that use those services.

## Reference-data generation

The generated static files are checked in so local browsing/builds do not require a database export. To regenerate them from the preserved export:

```bash
python3 data/build_static_reference.py
```

The script writes `data/reference.sqlite`, `client/public/data/index.json`, and `client/public/data/languages/*.json`. Review the generated diff and provenance before accepting regenerated data.

## Tests and validation

The client includes a Node test for the language-launch settings helper:

```bash
node --test client/src/pages/languageLaunchSettings.test.js
npm run build
```

The server package currently has no declared test script. Do not use real SMTP or production credentials in tests.

## Deployment note

`vercel.json` contains Vercel build and rewrite configuration, but the complete deployment topology and production auth/session behavior have not been validated by this README. Treat deployment as a separate verification and approval step; do not assume the local setup proves production readiness.
