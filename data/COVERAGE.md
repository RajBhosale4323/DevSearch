# DevSearch syntax coverage

A symbol inventory is not proof of full syntax coverage. A checked release needs a pinned source, a verified list of expected constructs, a matching generated dataset and review of gaps.

| Topic | Version / scope | Cards | Distinct tags | Release check |
|---|---|---:|---:|---|
| python | 3.15.3 | 1004 | 952 | Needs source-to-syntax review |
| numpy | 2.5.5 | 2555 | 6262 | 7 signatures unresolved |
| pandas | 3.1.2 | 1828 | 4447 | 47 signatures unresolved |
| web-scraping | 2.34.2 + Beautiful Soup 4.15.0 | 458 | 717 | 2 signatures unresolved |
| matplotlib | 3.11.2 | 7167 | 9369 | 37 signatures unresolved |
| seaborn | 0.13.2 | 201 | 546 | Needs source-to-syntax review |
| c | C23 draft N3096 | 201 | 338 | Needs source-to-syntax review |
| cpp | working draft 52a6c452fec2 | 412 | 648 | Needs source-to-syntax review |
| csharp | 8.0 draft-v8 | 514 | 769 | Needs source-to-syntax review |
| java | SE 25 | 326 | 514 | Needs source-to-syntax review |
| go | 1.27 | 166 | 268 | Needs source-to-syntax review |
| rust | 1.95.0 | 343 | 556 | Needs source-to-syntax review |
| kotlin | 1.9-rfc+0.1 | 353 | 483 | Needs source-to-syntax review |
| swift | 6.4 beta | 399 | 601 | Needs source-to-syntax review |
| php | 8.5.0 | 177 | 284 | Needs source-to-syntax review |
| ruby | 3.4.0 | 237 | 361 | Needs source-to-syntax review |
| javascript | ECMAScript 2025 + WHATWG snapshot 2026-12-18 | 2758 | 2446 | Needs source-to-syntax review |
| typescript | 6.0.3 | 1000 | 651 | Needs source-to-syntax review |
| html | Living Standard 18 December 2026 | 555 | 367 | Needs source-to-syntax review |
| css | @webref/css 8.8.4 | 1876 | 237 | Needs source-to-syntax review |
| react | 19.3 | 1687 | 214 | Needs source-to-syntax review |
| nodejs | 26.12.1 | 5436 | 316 | Needs source-to-syntax review |
| expressjs | 5.x | 124 | 16 | Needs source-to-syntax review |
| sql | PostgreSQL 18 | 1616 | 101 | Needs source-to-syntax review |

## Link-only callables (93)

These also require source-to-syntax review. See [verification notes](VERIFICATION.md).

### numpy

- `numpy.ctypeslib.c_intp`
- `numpy.exceptions.ComplexWarning`
- `numpy.exceptions.DTypePromotionError`
- `numpy.exceptions.RankWarning`
- `numpy.exceptions.TooHardError`
- `numpy.exceptions.VisibleDeprecationWarning`
- `numpy.linalg.LinAlgError`

### pandas

- `pandas._libs.tslibs.offsets.Day`
- `pandas._libs.tslibs.offsets.QuarterEnd`
- `pandas.errors.AttributeConflictWarning`
- `pandas.errors.CSSWarning`
- `pandas.errors.CategoricalConversionWarning`
- `pandas.errors.ChainedAssignmentError`
- `pandas.errors.ClosedFileError`
- `pandas.errors.DataError`
- `pandas.errors.DatabaseError`
- `pandas.errors.DtypeWarning`
- `pandas.errors.DuplicateLabelError`
- `pandas.errors.EmptyDataError`
- `pandas.errors.IncompatibilityWarning`
- `pandas.errors.IncompatibleFrequency`
- `pandas.errors.IndexingError`
- `pandas.errors.IntCastingNaNError`
- `pandas.errors.InvalidColumnName`
- `pandas.errors.InvalidComparison`
- `pandas.errors.InvalidIndexError`
- `pandas.errors.InvalidVersion`
- `pandas.errors.LossySetitemError`
- `pandas.errors.MergeError`
- `pandas.errors.NoBufferPresent`
- `pandas.errors.NullFrequencyError`
- `pandas.errors.NumExprClobberingError`
- `pandas.errors.NumbaUtilError`
- `pandas.errors.OptionError`
- `pandas.errors.OutOfBoundsDatetime`
- `pandas.errors.OutOfBoundsTimedelta`
- `pandas.errors.Pandas4Warning`
- `pandas.errors.Pandas5Warning`
- `pandas.errors.PandasChangeWarning`
- `pandas.errors.PandasDeprecationWarning`
- `pandas.errors.PandasFutureWarning`
- `pandas.errors.PandasPendingDeprecationWarning`
- `pandas.errors.ParserError`
- `pandas.errors.ParserWarning`
- `pandas.errors.PerformanceWarning`
- `pandas.errors.PossibleDataLossError`
- `pandas.errors.PossiblePrecisionLoss`
- `pandas.errors.PyperclipException`
- `pandas.errors.SpecificationError`
- `pandas.errors.UnsortedIndexError`
- `pandas.errors.UnsupportedFunctionCall`
- `pandas.errors.ValueLabelTypeMismatch`
- `pandas.tseries.offsets.Day`
- `pandas.tseries.offsets.QuarterEnd`

### web-scraping

- `requests.cookies.CookieConflictError`
- `requests.cookies.RequestsCookieJar.pop`

### matplotlib

- `matplotlib.MatplotlibDeprecationWarning`
- `matplotlib._afm.FontMetricsHeader`
- `matplotlib._api.UnsupportedError`
- `matplotlib._api.deprecation.MatplotlibDeprecationWarning`
- `matplotlib.backend_bases.NonGuiException`
- `matplotlib.backends.backend_cairo.FigureCanvasCairo`
- `matplotlib.backends.backend_cairo.FigureCanvasCairo.print_pdf`
- `matplotlib.backends.backend_cairo.FigureCanvasCairo.print_ps`
- `matplotlib.backends.backend_cairo.FigureCanvasCairo.print_raw`
- `matplotlib.backends.backend_cairo.FigureCanvasCairo.print_svg`
- `matplotlib.backends.backend_cairo.FigureCanvasCairo.print_svgz`
- `matplotlib.backends.backend_nbagg.FigureCanvasNbAgg`
- `matplotlib.backends.backend_nbagg.NavigationIPy`
- `matplotlib.backends.backend_ps.FigureCanvasPS.print_eps`
- `matplotlib.backends.backend_ps.FigureCanvasPS.print_ps`
- `matplotlib.backends.backend_tkagg.FigureCanvasTkAgg`
- `matplotlib.backends.backend_tkcairo.FigureCanvasTkCairo`
- `matplotlib.backends.backend_webagg.FigureCanvasWebAgg`
- `matplotlib.backends.backend_webagg.FigureManagerWebAgg`
- `matplotlib.backends.backend_webagg.WebAggApplication.Download`
- `matplotlib.backends.backend_webagg.WebAggApplication.FavIcon`
- `matplotlib.backends.backend_webagg.WebAggApplication.MplJs`
- `matplotlib.backends.backend_webagg.WebAggApplication.WebSocket`
- `matplotlib.bezier.NonIntersectingPathException`
- `matplotlib.collections.PathCollection.legend_elements`
- `matplotlib.ft2font.FT2Font.draw_glyph_to_bitmap`
- `matplotlib.sphinxext.figmpl_directive.FigureMpl`
- `matplotlib.sphinxext.figmpl_directive.figmplnode`
- `matplotlib.sphinxext.mathmpl.MathDirective`
- `matplotlib.sphinxext.plot_directive.PlotDirective`
- `matplotlib.sphinxext.plot_directive.PlotError`
- `matplotlib.testing.conftest.pd`
- `matplotlib.testing.conftest.text_placeholders`
- `matplotlib.testing.conftest.xr`
- `matplotlib.testing.exceptions.ImageComparisonFailure`
- `matplotlib.units.ConversionError`
- `matplotlib.units.Registry`
