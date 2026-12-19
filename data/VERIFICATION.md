# Offline catalogue verification

From the repository root, use the environment matching `data/reference-requirements.txt`:

```sh
python -m unittest discover -s data -p 'test_*.py'
python data/build_catalogue.py --release-check
```

`--release-check` does not fetch documentation or write files. Run `python data/build_catalogue.py` after intentional payload changes to regenerate the index and [coverage report](COVERAGE.md). The report lists the exact remaining link-only titles. The topic builder itself is **not** offline: it fetches inventories, requires matching documentation archives and does not restore search phrases.

## Evidence and limits

- `signature`: runtime inspection. Initialize Agg before inspecting backend-dependent pyplot wrappers (`show`, `draw_if_interactive`, `new_figure_manager`); other backends may differ. Address-bearing function defaults are printed by qualified name only when lookup returns the same object. Anonymous functions and opaque sentinels are not substitutes for known defaults.
- `doc-signature`: documentation or runtime docstring, including explicit `ft2font` constructor declarations.
- `source-signature`: a direct declaration in a fixed Matplotlib source file. Optional backends are not executed; this does not verify that a GUI or notebook backend works. Missing constructors, indirect method assignments and unsupported decorators are not inferred.
- `stub-signature`: the installed pandas `.pyi` declaration for the runtime constructor owner. `...` indicates an unspecified default, not a value to pass. The pinned test calls the compiled constructor with the named parameters. The stub is not evidence of concrete defaults.
- `symbol` is a non-callable inventory category. `link-only` is a callable without a verified signature and blocks release.

## Remaining review work

NumPy still needs `c_intp` and exception constructors. pandas needs its exception constructors and explicit evidence for `Day` and `QuarterEnd` under both inventory paths. Requests needs `CookieConflictError` and `RequestsCookieJar.pop` (an opaque inherited default). Matplotlib still has inherited or indirect definitions, decorated fixtures, exceptions and extension or anonymous defaults. Do not replace them with generic `*args, **kwargs`.

No topic has a review file in this snapshot. For each topic independently derive expected IDs from the pinned source, compare them with the exported IDs, and review the syntax itself. In particular, the Python payload includes 233 language-reference and 65 built-in-type section cards without syntax; section links are not executable forms. Do not derive the expected list from the output or treat search phrases as coverage evidence.

Only after review, `data/reviews/<topic>.json` must contain `full_syntax_verified: true`, an HTTPS `source_url`, exact `version` (index version label), payload `sha256` and a duplicate-free `expected_ids` list. Review evidence is bound to payload bytes, not just record counts. Matching local runtime versions do not independently establish the completeness of upstream inventories.
