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
- `source-signature`: a pinned source declaration, including explicitly verified forwarding, fixture declarations and the two Cython constructors below. Fixture declarations describe dependency injection, not direct calls. Optional GUI, Tornado, notebook and Sphinx dependencies were not executed.
- `stub-signature`: the installed pandas `.pyi` declaration for the runtime constructor owner. `...` indicates an unspecified default, not a value to pass. The pinned test calls the compiled constructor with the named parameters. The stub is not evidence of concrete defaults.
- `symbol` is a non-callable inventory category. `link-only` is a callable without a verified signature and blocks release.

## Evidence for the 93 former link-only entries

The offline regression tests verify the exported forms and notes for NumPy (7), pandas (47), Requests (2) and Matplotlib (37). They also exercise extension calls, keyword restrictions, inheritance and missing-key behavior. This is **not** an independent inventory audit. Multiple lines on a card are alternative call forms; `/` separates positional-only inputs and brackets on the OSError forms indicate optional arguments.

- **58 exception and warning records:** check both the constructor and allocator against specific built-ins, not merely `issubclass`. The first positional value is conventionally a message, **not** a named parameter; the zero-argument and nonempty forms describe the [Python 3.13 exception argument tuple](https://docs.python.org/3.13/library/exceptions.html#BaseException.args). `OptionError` combines `AttributeError` initialization with `KeyError` allocation. `NumExprClobberingError` accepts `name`, and `DatabaseError` uses the [OSError overloads](https://docs.python.org/3.13/library/exceptions.html#OSError). For the unavailable Sphinx extension, check the exact `PlotError(RuntimeError)` class body in `sphinxext/plot_directive.py`. A custom constructor or unrelated exception family is not sufficient evidence.
- **NumPy and Requests:** verify that `c_intp` is the installed [ctypes signed size type](https://docs.python.org/3.13/library/ctypes.html#ctypes.c_ssize_t), and exercise zero and nonzero initialization. Check `RequestsCookieJar.pop` against `MutableMapping.pop` by identity; omission raises on a missing key, unlike an explicit `None`. Its two forms avoid printing an opaque sentinel.
- **pandas 3.1.2:** both public and internal paths resolve to the same compiled classes. The [tagged Cython source](https://raw.githubusercontent.com/pandas-dev/pandas/v3.1.2/pandas/_libs/tslibs/offsets.pyx) declares `Day` at lines 1445–1451 and `QuarterEnd` at 4131–4141. The former rejects normalization; the latter distinguishes the declared `None` from the effective month 3.
- **Matplotlib 3.11.2:** match local class bases and absent constructor overrides against the [WebAgg handlers](https://matplotlib.org/3.11.2/api/backend_webagg_api.html), [figure directives and nodes](https://matplotlib.org/3.11.2/api/sphinxext_figmpl_directive_api.html) and [plot directive](https://matplotlib.org/3.11.2/api/sphinxext_plot_directive_api.html). The pinned `MathDirective` shares the same `Directive` base and no override. Check `backend_cairo.py` for `print_rgba`, `_save` and each alias or partial binding; `backend_ps` partial methods are inspected on the class. Check the WebAgg canvas forwarding path, the Tk canvas source, and the notebook toolbar base separately. `legend_elements` uses its source lambda. The two dict constructors retain mapping and keyword forms; `FontMetricsHeader` lists its actual optional fields. The compiled glyph renderer requires keyword-only `antialiased` despite the less restrictive stub; the test renders a glyph and rejects the extra positional argument.

## Remaining review work

No callable remains link-only in these inventories. This does not prove completeness, the usability of all previously exported forms, or that optional backends run. Keep the release check separate from signature counts.

No topic has a review file in this snapshot. For each topic independently derive expected IDs from the pinned source, compare them with the exported IDs, and review the syntax itself. In particular, the Python payload includes 233 language-reference and 65 built-in-type section cards without syntax; section links are not executable forms. Do not derive the expected list from the output or treat search phrases as coverage evidence.

Only after review, `data/reviews/<topic>.json` must contain `full_syntax_verified: true`, an HTTPS `source_url`, exact `version` (index version label), payload `sha256` and a duplicate-free `expected_ids` list. Review evidence is bound to payload bytes, not just record counts. Matching local runtime versions do not independently establish the completeness of upstream inventories.
