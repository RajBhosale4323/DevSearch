# Offline source audit — not a release review

From the repository root, with the existing local caches:

```sh
PYTHONPATH="data/polyglot/.deps:$TMPDIR/webrefdeps" python3.14 -B data/source_audit_test.py
PYTHONPATH="data/polyglot/.deps:$TMPDIR/webrefdeps" python3.14 -B data/source_audit.py --json
```

Omit `--json` for counts. Exit 1 indicates findings, missing evidence or source errors. The audit does not fetch documents, generate reviews, import builders or modify the catalogue. [The separate release check](VERIFICATION.md) remains mandatory.

## Findings from the local snapshot

**Corrections applied after the first audit:** the Express card now separates TCP and socket calls. The Rust parser now preserves textual qualifier boundaries; the 19 affected cards, their search text and coverage hashes were regenerated. Rechecking both scopes found no remaining mismatches. The following notes describe the original defects and review limits.

All 24 exports were scanned. In **20 bounded source scopes**, all **17,697** source-derived IDs matched, with no extra IDs in those scopes. This does **not** imply correct syntax. The other four topics were runtime samples or export-only diagnostics.

- **Express 5.x** — `expressjs-api-app-listen-8f828f611eba` combines `port, host, backlog, path, callback` into one argument list. The cached [Application reference](https://expressjs.com/en/5x/api/application/#applisten) describes `path` as an alternative to host and port. Show separate TCP and Unix socket forms, not a single call containing both. The automated check targets this specific collision, not all overloads.
- **Rust 1.95.0** — 19 production bodies lost the boundary before a qualifier. For example, in `polyglot/cache/rust` at `#grammar-summary-TokenTree`, `Token` precedes a separate `sub.grammar-text`; the export reads `Tokenexcept delimiters`. Preserve the qualifier boundary in the grammar parser. The probe inserts a space before textual subscripts, not repetition superscripts, then compares whitespace-normalized bodies. `--json` lists every affected ID.
- **Python 3.15.3** — no matching upstream reference pages available in the audit inputs. 233 language-reference and 65 built-in-type section cards have blank syntax. This is an export diagnostic, not 298 proven missing constructs. Do not substitute the system interpreter or SQLite catalogue for the pinned documentation.
- **Runtime samples** — 255 package-owned, non-underscore Python function bindings across Requests, BeautifulSoup's directly defined methods, pyplot and Seaborn. 29 lacked corresponding IDs: 3 web-scraping, 24 Matplotlib, 2 Seaborn. Examples: `requests.options`, `matplotlib.pyplot.viridis`, `seaborn.palplot`. These are candidates for scope review, not proof of missing official inventory entries. Aliases, re-exports and helpers may be intentional exclusions. 218 matched parameter names, order, kinds and default presence. Eight signatures could not be parsed as Python declarations: `pyplot.figure`, `pyplot.ginput` and six Seaborn functions with display-only defaults such as `<deprecated>`. No default values were evaluated or certified.
- **Link-only callables** — use the live audit counts and [coverage report](COVERAGE.md); signature work changes these independently. A NumPy/pandas callable without a call prefix also appears under `mismatch`; don't add these columns together.

## Scope and inputs

`source_audit_pins.json` locks the actual local inputs independently of exports: SHA-256 of the sorted JSON mapping of source key to file SHA-256. Export provenance is checked against those bytes **after** deriving the expected IDs. The lock detects local drift; it does not authenticate publishers. Local caches are not shipped. Missing or changed inputs are not replaced by exported IDs.

| Source | Comparison and limits |
|---|---|
| `polyglot/cache`, URLs in `polyglot/sources.json` | Distinct production names for C (N3096 PDF pages 475–489), C++, C#, Java (both chapters), Go, Rust, Kotlin, Swift, PHP and Ruby. Check IDs, titles and production prefixes; only Go and Rust compare normalized bodies. No claim about prose restrictions, examples or language completeness. |
| `$TMPDIR/{numpy,pandas}-ds.zip` | Sphinx `objects.inv`, all `py:` identities, title and symbol/call prefix. No lesson or full parameter review. |
| `$TMPDIR/devsearch-webref`, URL keys in `source_audit.py` | JavaScript addressable ECMAScript grammar RHS, TypeScript `SyntaxKind` names, HTML element opening tags, WebRef CSS names and provided grammar strings, PostgreSQL command synopses. Other categories in these exports are outside the comparison. |
| Same web cache | Node.js permalink headings and heading-as-syntax; React and Express article headings discovered from navigation, checking titles and nonempty syntax. A heading is not evidence of a usable call form. |
| `--runtime` (default `$TMPDIR/devsearch-ref/bin/python`) | Isolated interpreter matching `reference-requirements.txt`. Runtime samples only, no reverse inventory comparison. `-` in the count table means not checked. |

The main interpreter uses local `lxml` and PyMuPDF. The negative controls cover same-count ID replacement, duplicate IDs, changed source bytes, changed Go syntax, Rust qualifier boundaries and parameter modes. No `data/reviews` files are produced.
