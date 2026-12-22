"""Index official Sphinx symbols; obtain call signatures from pinned packages."""

import ast
from collections.abc import MutableMapping
import ctypes
from functools import lru_cache
import hashlib
from pathlib import Path
import os
import zipfile
import inspect
import re
import sys
import zlib
from urllib.parse import urljoin, urlsplit

import bs4
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot

# Initialize the selected backend before inspecting pyplot's dynamic wrappers.
matplotlib.pyplot.switch_backend("Agg")

# Explicit imports make lazy modules discoverable without executing names from downloaded inventories.
import matplotlib.animation
import matplotlib.patheffects
import matplotlib.sankey
import matplotlib._type1font
import matplotlib.backends.backend_svg
import matplotlib.backends.backend_pdf
import matplotlib.backends.backend_ps
import matplotlib.backends.backend_webagg_core
import matplotlib.backends.backend_pgf
import matplotlib.backends.backend_template
import matplotlib.testing.compare
import matplotlib.testing.decorators
import matplotlib.testing.exceptions
import mpl_toolkits.axisartist.angle_helper
import mpl_toolkits.axes_grid1.anchored_artists
import mpl_toolkits.axes_grid1.axes_rgb
import mpl_toolkits.axes_grid1.inset_locator
import mpl_toolkits.axisartist
import mpl_toolkits.axes_grid1
import numpy
import numpy.char
import numpy.ctypeslib
import numpy.f2py
import numpy.fft
import numpy.matlib
import numpy.polynomial
import numpy.rec
import numpy.strings
import numpy.testing
import pandas
import pandas.io.formats.style
import requests
import seaborn
import seaborn.objects

SOURCES = {
    "numpy": (numpy, "2.5.5", "https://numpy.org/doc/2.5/", "np"),
    "pandas": (pandas, "3.1.2", "https://pandas.pydata.org/docs/", "pd"),
    "matplotlib": (matplotlib, "3.11.2", "https://matplotlib.org/stable/", "plt"),
    "seaborn": (seaborn, "0.13.2", "https://seaborn.pydata.org/", "sns"),
    "web-scraping": (
        requests,
        "2.34.2",
        "https://requests.readthedocs.io/en/latest/",
        "requests",
    ),
}


def symbols(base, version):
    response = requests.get(base + "objects.inv", timeout=30)
    response.raise_for_status()
    magic, _, release, _, payload = response.content.split(b"\n", 4)
    if not magic.endswith(b"version 2") or not (version + ".").startswith(
        release.decode().split(": ")[1] + "."
    ):
        raise ValueError(f"Unexpected inventory: {base} {release}")
    items = {}
    for line in zlib.decompress(payload).decode().splitlines():
        found = re.fullmatch(r"(.+?) py:(\w+) -?\d+ (\S+) .*", line)
        if not found:
            continue
        name, kind, path = found.groups()
        if path.endswith("$"):
            path = path[:-1] + name
        link = urljoin(base, path)
        if urlsplit(link).netloc != urlsplit(base).netloc or not link.startswith(
            "https://"
        ):
            raise ValueError(link)
        items[name, kind] = link
    return items, hashlib.sha256(response.content).hexdigest()


def resolve(name):
    # pandas exposes Series.str and plot via lazy class descriptors.
    for prefix, accessor in {
        "pandas.Series.str.": pandas.Series.str,
        "pandas.Series.dt.": pandas.Series.dt,
        "pandas.Series.cat.": pandas.Series.cat,
        "pandas.Series.plot.": pandas.Series.plot,
        "pandas.DataFrame.plot.": pandas.DataFrame.plot,
    }.items():
        if name.startswith(prefix):
            return inspect.getattr_static(accessor, name[len(prefix) :], None)
    parts = name.split(".")
    for i in range(len(parts), 0, -1):
        obj = sys.modules.get(".".join(parts[:i]))
        if obj is not None:
            for part in parts[i:]:
                obj = inspect.getattr_static(obj, part, None)
            return obj


# Parse only fixed files shipped with the pinned distributions. Optional GUI,
# notebook and Sphinx dependencies need not be installed or executed.
MPL_SOURCE = {
    "matplotlib." + mod: Path(matplotlib.__file__).parent / (mod.replace(".", "/") + ".py")
    for mod in (
        "backends.backend_cairo", "backends.backend_webagg", "backends.backend_nbagg",
        "backends.backend_tkagg", "backends.backend_tkcairo", "testing.conftest",
        "sphinxext.plot_directive", "sphinxext.figmpl_directive", "sphinxext.roles",
        "sphinxext.mathmpl",
    )
}


@lru_cache(None)
def declarations(path):
    return ast.parse(path.read_text(encoding="utf-8")).body


def declared_args(path, parts, constructor):
    body = declarations(path)
    for part in parts:
        matches = [n for n in body if isinstance(n, ast.ClassDef) and n.name == part]
        if len(matches) != 1 or matches[0].decorator_list or matches[0].keywords:
            return None
        body = matches[0].body
    if constructor and any(getattr(n, "name", None) == "__new__" for n in body):
        return None
    return body


def source_parameters(path, parts, constructor):
    body = declared_args(path, parts[:-1], constructor)
    methods = [n for n in body or [] if isinstance(n, ast.FunctionDef) and n.name == parts[-1]]
    if len(methods) != 1 or any(
        not isinstance(d, ast.Name) or d.id not in ("classmethod", "staticmethod")
        for d in methods[0].decorator_list
    ):
        return None
    args = methods[0].args
    if constructor:
        if args.posonlyargs or not args.args or args.args[0].arg != "self":
            return None
        args = ast.arguments(**{**vars(args), "args": args.args[1:]})
    return "(" + ast.unparse(args) + ")"


def local_signature(name, kind, obj):
    if kind == "class" and isinstance(obj, type) and name.startswith("pandas."):
        # Match the actual constructor owner, including re-exports and inherited
        # offsets. Never treat stub ellipses as concrete default values.
        owner = next(c for c in obj.__mro__ if "__init__" in vars(c))
        libs = Path(pandas.__file__).parent / "_libs"
        if obj is pandas.Interval:
            path = libs / "interval.pyi"
        elif owner.__module__ == "pandas._libs.tslibs.offsets":
            path = libs / "tslibs/offsets.pyi"
        else:
            return None
        params = source_parameters(path, [owner.__name__, "__init__"], True)
        if params:
            return name + params, "stub-signature"
    if kind == "class" and name.startswith("matplotlib.ft2font.") and obj is not None:
        first = (inspect.getdoc(obj.__init__) or "").splitlines()[:1]
        if first and first[0].startswith(f"__init__(self: {name}") and first[0].endswith(") -> None"):
            args = first[0].removeprefix(f"__init__(self: {name}").removesuffix(") -> None")
            if not args or args.startswith(", "):
                return name + "(" + args.removeprefix(", ") + ")", "doc-signature"
    for module, path in MPL_SOURCE.items():
        if name.startswith(module + ".") and path.is_file():
            parts = name.removeprefix(module + ".").split(".")
            if kind == "class":
                parts.append("__init__")
            params = source_parameters(path, parts, kind == "class")
            if params:
                return name + params, "source-signature"
    return None


# Exact inherited declarations from pinned source and the API pages in
# VERIFICATION.md. Never extrapolate to other subclasses or versions.
_DIRECTIVE = "(name, arguments, options, content, lineno, content_offset, block_text, state, state_machine)"
_MPL_DOCS = {
    "sphinxext.figmpl_directive.FigureMpl": (('Figure',), _DIRECTIVE),
    "sphinxext.figmpl_directive.figmplnode": (('nodes.General', 'nodes.Element'), "(rawsource='', *children, **attributes)"),
    "sphinxext.mathmpl.MathDirective": (('Directive',), _DIRECTIVE),
    "sphinxext.plot_directive.PlotDirective": (('Directive',), _DIRECTIVE),
    "backends.backend_cairo.FigureCanvasCairo": (('FigureCanvasBase',), "(figure=None)"),
    "backends.backend_nbagg.NavigationIPy": (('NavigationToolbar2WebAgg',), "(canvas)"),
    "backends.backend_tkagg.FigureCanvasTkAgg": (('FigureCanvasAgg', 'FigureCanvasTk'), "(figure=None, master=None)"),
    "backends.backend_tkcairo.FigureCanvasTkCairo": (('FigureCanvasCairo', 'FigureCanvasTk'), "(figure=None, master=None)"),
    "backends.backend_webagg.FigureManagerWebAgg": (('core.FigureManagerWebAgg',), "(canvas, num)"),
    **{
        "backends.backend_webagg.WebAggApplication." + handler: (
            ("tornado.websocket.WebSocketHandler" if handler == "WebSocket" else "tornado.web.RequestHandler",),
            "(application, request, **kwargs)",
        )
        for handler in ("Download", "FavIcon", "MplJs", "WebSocket")
    },
}


def inherits_without_constructor(name, bases):
    for module, path in MPL_SOURCE.items():
        if not name.startswith(module + "."):
            continue
        body = declarations(path)
        for part in name.removeprefix(module + ".").split("."):
            matches = [n for n in body if isinstance(n, ast.ClassDef) and n.name == part]
            if len(matches) != 1 or matches[0].decorator_list or matches[0].keywords:
                return False
            cls = matches[0]
            body = cls.body
        return (tuple(ast.unparse(b) for b in cls.bases) == bases
                and not any(getattr(n, "name", None) in {"__init__", "__new__"} for n in body))
    return False


def exception_forms(name, obj):
    """Describe positional call forms only for verified built-in constructor pairs."""
    if type(obj) is not type or not issubclass(obj, BaseException):
        return None
    owner = getattr(obj.__init__, "__objclass__", None)
    if owner not in {
        Exception, RuntimeError, TypeError, ValueError, KeyError, AssertionError,
        Warning, UserWarning, RuntimeWarning, FutureWarning, DeprecationWarning,
        PendingDeprecationWarning, NameError, AttributeError, OSError,
    } or obj.__init__ is not owner.__init__:
        return None
    # OptionError inherits AttributeError's initializer but KeyError's allocator.
    allocator = KeyError if obj is pandas.errors.OptionError else owner
    if obj.__new__ is not allocator.__new__:
        return None
    if owner is OSError:
        return (f"{name}([arg])\n{name}(errno, strerror[, filename[, winerror[, filename2]]], /)",
                "doc-signature", "Inherits OSError. Brackets mark optional positional arguments; winerror is Windows-specific.")
    keywords = {NameError: "name=None", AttributeError: "name=None, obj=None"}.get(owner)
    empty = f"(*, {keywords})" if keywords else "()"
    extra = f", {keywords}" if keywords else ""
    return (f"{name}{empty}\n{name}(message, /, *args{extra})", "doc-signature",
            f"Inherits {owner.__name__}.__init__. The first positional value is conventionally a message; "
            "all positional values are stored in .args. message is not a keyword.")


def reviewed_signature(name, kind, obj):
    """Return syntax, evidence category and usage note for reviewed exceptions to inspection."""
    if kind in {"class", "exception"}:
        forms = exception_forms(name, obj)
        if forms:
            return forms
    if kind == "class" and name == "numpy.ctypeslib.c_intp" and obj is ctypes.c_ssize_t:
        return name + "(value=0, /)", "doc-signature", "Signed pointer-sized ctypes integer; pass the initializer positionally."
    if kind == "class" and pandas.__version__ == "3.1.2" and name.startswith("pandas."):
        if obj is pandas.tseries.offsets.Day:
            return name + "(n=1, normalize=False)", "source-signature", "Day rejects normalize=True."
        if obj is pandas.tseries.offsets.QuarterEnd:
            return (name + "(n=1, normalize=False, startingMonth=None)", "source-signature",
                    "Omitting startingMonth or passing None selects March (3).")
    if name == "requests.cookies.RequestsCookieJar.pop" and obj is MutableMapping.pop:
        # Two real overloads rather than the address of MutableMapping's sentinel.
        return (f"{name}(self, key)\n{name}(self, key, default)", "doc-signature",
                "A missing key raises KeyError unless a default is supplied, including None.")
    if not name.startswith("matplotlib.") or matplotlib.__version__ != "3.11.2":
        return None
    key = name.removeprefix("matplotlib.")
    if kind == "class" and key in _MPL_DOCS:
        bases, params = _MPL_DOCS[key]
        if not inherits_without_constructor(name, bases):
            return None
        if bases[-1] == "FigureCanvasTk":
            path = Path(matplotlib.__file__).parent / "backends/_backend_tk.py"
            if source_parameters(path, ["FigureCanvasTk", "__init__"], True) != params:
                return None
            return name + params, "source-signature", "Inherits FigureCanvasTk's constructor."
        if bases == ("NavigationToolbar2WebAgg",):
            base = matplotlib.backends.backend_webagg_core.NavigationToolbar2WebAgg
            return name + str(inspect.signature(base)), "signature", "Inherits NavigationToolbar2WebAgg's constructor."
        return name + params, "doc-signature", "Inherited constructor documented by Matplotlib 3.11.2."
    if key in {"_afm.FontMetricsHeader", "units.Registry"} and obj is not None:
        if obj.__init__ is dict.__init__ and obj.__new__ is dict.__new__:
            note = "Accepts a mapping or iterable of key/value pairs, like dict."
            if key == "_afm.FontMetricsHeader":
                note = "TypedDict with optional fields: " + ", ".join(sorted(obj.__optional_keys__)) + "."
            return f"{name}(**kwargs)\n{name}(mapping_or_iterable, /, **kwargs)", "doc-signature", note
    if key == "sphinxext.plot_directive.PlotError":
        path = MPL_SOURCE["matplotlib.sphinxext.plot_directive"]
        if any(isinstance(n, ast.ClassDef) and ast.unparse(n) == "class PlotError(RuntimeError):\n    pass"
               for n in declarations(path)):
            return exception_forms(name, RuntimeError)
    if key in {"backends.backend_nbagg.FigureCanvasNbAgg", "backends.backend_webagg.FigureCanvasWebAgg"}:
        # Both inherit the unchanged WebAggCore forwarding constructor.
        core = matplotlib.backends.backend_webagg_core.FigureCanvasWebAggCore
        base = "core.FigureCanvasWebAggCore" if key.endswith("WebAgg") else "FigureCanvasWebAggCore"
        if (inherits_without_constructor(name, (base,))
                and "super().__init__(*args, **kwargs)" in inspect.getsource(core.__init__)
                and core.__mro__[1].__init__ is matplotlib.backend_bases.FigureCanvasBase.__init__):
            return (name + str(inspect.signature(core.__mro__[1])), "source-signature",
                    "Effective constructor: FigureCanvasWebAggCore forwards to FigureCanvasBase.")
    if key.startswith("backends.backend_cairo.FigureCanvasCairo.print_"):
        fmt = key.rsplit("_", 1)[1]
        path = MPL_SOURCE["matplotlib.backends.backend_cairo"]
        body = declared_args(path, ["FigureCanvasCairo"], False)
        binding = "print_rgba" if fmt == "raw" else f"functools.partialmethod(_save, '{fmt}')"
        if fmt in {"pdf", "ps", "svg", "svgz", "raw"} and any(
            isinstance(n, ast.Assign) and ast.unparse(n) == f"print_{fmt} = {binding}" for n in body or []
        ):
            params = "(self, fobj)" if fmt == "raw" else "(self, fobj, *, orientation='portrait')"
            return name + params, "doc-signature", "Cairo output method; the format is already bound."
    if key in {"backends.backend_ps.FigureCanvasPS.print_ps", "backends.backend_ps.FigureCanvasPS.print_eps"}:
        cls = matplotlib.backends.backend_ps.FigureCanvasPS
        method = getattr(cls, key.rsplit(".", 1)[1])
        return name + str(inspect.signature(method)), "signature", "PostScript format is bound by partialmethod."
    if key == "collections.PathCollection.legend_elements":
        path = Path(matplotlib.__file__).parent / "collections.py"
        params = source_parameters(path, ["PathCollection", "legend_elements"], False)
        if params:
            return name + params, "source-signature", "The default func is the identity function."
    if key == "ft2font.FT2Font.draw_glyph_to_bitmap":
        return (name + "(self, image, x, y, glyph, *, antialiased=True)", "doc-signature",
                "Pass antialiased by keyword. Use a two-dimensional uint8 buffer for image.")
    if key in {"testing.conftest.pd", "testing.conftest.xr", "testing.conftest.text_placeholders"}:
        path = MPL_SOURCE["matplotlib.testing.conftest"]
        for node in declarations(path):
            if (isinstance(node, ast.FunctionDef) and node.name == key.rsplit(".", 1)[1]
                    and [ast.unparse(d) for d in node.decorator_list] == ["pytest.fixture"]):
                return (name + "(" + ast.unparse(node.args) + ")", "source-signature",
                        "pytest fixture declaration. Request the fixture by name in a test; do not call it directly.")
    return None


def signature(name, kind):
    # The runtime repr of sys.stdout depends on the test runner's capture stream.
    if name == "matplotlib.cbook.print_cycles":
        path = Path(matplotlib.__file__).parent / "cbook.py"
        params = source_parameters(path, ["print_cycles"], False) if path.is_file() else None
        return (name + params, "source-signature") if params else (name, "link-only")
    if kind not in {
        "function",
        "class",
        "method",
        "classmethod",
        "staticmethod",
        "exception",
        "decorator",
    }:
        return name, "symbol"
    obj = resolve(name)
    if isinstance(obj, (staticmethod, classmethod)):
        obj = obj.__func__
    try:
        sig = inspect.signature(obj, eval_str=False)
        params = [
            p.replace(annotation=inspect.Parameter.empty)
            for p in sig.parameters.values()
        ]
        text = str(
            sig.replace(parameters=params, return_annotation=inspect.Signature.empty)
        )
        # Replace address-bearing function reprs only when their qualified
        # names resolve back to the very same callable. Skip anonymous defaults.
        for p in params:
            if inspect.isfunction(p.default) or p.default is numpy.mean:
                qualified = f"{p.default.__module__}.{p.default.__qualname__}"
                if resolve(qualified) is p.default:
                    text = text.replace(repr(p.default), qualified)
        if not re.search(r"0x[0-9a-f]+", text):
            return name + text, "signature"
    except (TypeError, ValueError):
        pass
    if obj is not None:
        first = (inspect.getdoc(obj) or "").split("\n")[0]
        if first.startswith(name.split(".")[-1] + "(") and ")" in first:
            return name + first[first.index("(") :], "doc-signature"
    reviewed = reviewed_signature(name, kind, obj)
    if reviewed:
        return reviewed[:2]
    return local_signature(name, kind, obj) or (name, "link-only")


def documentation_signatures(slug, base, digest, items):
    """Use local, inventory-matched official HTML archives, never extract to disk."""
    if slug not in ("numpy", "pandas"):
        return {}
    directory = Path(
        os.environ.get("DEVSEARCH_DOCS", Path.home() / ".cache/devsearch-docs")
    )
    archive = directory / f"{slug}-ds.zip"
    signatures = {}
    with zipfile.ZipFile(archive) as z:
        if hashlib.sha256(z.read("objects.inv")).hexdigest() != digest:
            raise ValueError(f"{slug}: archive differs from the official inventory")
        for (name, kind), link in items.items():
            if signature(name, kind)[1] != "link-only":
                continue
            page, _, anchor = link.removeprefix(base).partition("#")
            if (
                not anchor
                or page not in z.NameToInfo
                or z.getinfo(page).file_size > 5000000
            ):
                continue
            dt = bs4.BeautifulSoup(
                z.read(page), "html.parser", parse_only=bs4.SoupStrainer("dt")
            ).find("dt", id=anchor)
            if not dt:
                continue
            for child in dt.select("a.headerlink, .viewcode-link"):
                child.decompose()
            text = " ".join(dt.get_text().split())
            if (
                "(" in text
                and ")" in text
                and name.rsplit(".", 1)[-1] in text.partition("(")[0]
            ):
                signatures[name] = name + text[text.index("(") :]
    return signatures


def append_api(slug, dataset):
    module, version, base, alias = SOURCES[slug]
    if module.__version__ != version:
        raise ValueError(f"Install {module.__name__}=={version}")
    items, digest = symbols(base, version)
    if slug == "web-scraping":
        if bs4.__version__ != "4.15.0":
            raise ValueError("Install beautifulsoup4==4.15.0")
        version += " + Beautiful Soup " + bs4.__version__
        for cls in [bs4.BeautifulSoup, bs4.Tag, bs4.NavigableString, bs4.ResultSet]:
            prefix = "bs4." + cls.__name__
            items[prefix, "class"] = dataset["language"]["docs_url"]
            for key, obj in inspect.getmembers_static(cls):
                if key.startswith("_") or key in vars(str) or key in vars(list):
                    continue
                items[
                    prefix + "." + key, "method" if callable(obj) else "attribute"
                ] = dataset["language"]["docs_url"]
    records = dataset["results"]
    docs = documentation_signatures(slug, base, digest, items)
    missing = 0
    for (name, kind), link in sorted(items.items()):
        syntax, status = signature(name, kind)
        if status == "link-only" and name in docs:
            syntax, status = docs[name], "doc-signature"
        missing += status == "link-only"
        short = (
            name.replace("matplotlib.pyplot.", "plt.")
            if slug == "matplotlib"
            else name.replace(module.__name__ + ".", alias + ".", 1)
        )
        tags = sorted(
            {
                slug,
                kind,
                name.lower(),
                short.lower(),
                *filter(None, re.split("[._]", name.lower())),
            }
        )
        description = (
            f'{kind.capitalize()} in {name.rpartition(".")[0] or module.__name__}.'
        )
        if status == "link-only":
            description += " See linked documentation for parameters."
        elif status == "stub-signature":
            description += " From the pandas type stub; ... marks an unspecified default."
        elif status != "symbol":
            reviewed = reviewed_signature(name, kind, resolve(name))
            if reviewed and reviewed[:2] == (syntax, status):
                description += " " + reviewed[2]
        records.append(
            dict(
                id=f"{slug}:api:{kind}:{name}",
                title=name,
                technology_id=slug,
                record_type=kind,
                syntax=syntax,
                signature_status=status,
                description=description,
                tags=tags,
                doc_link=link,
                source_version=version,
            )
        )
    dataset["language"].update(
        version_label=version,
        count=len(records),
        inventory_sha256=digest,
        inventory_url=base + "objects.inv",
        api_symbols=len(items),
        unresolved_signatures=missing,
        coverage_status="inventory",
        coverage_note=f"{len(items)} API symbols plus curated lessons. {missing} callable signatures need review. Not an exhaustive usage guide.",
    )
    print(slug, len(items), missing)
