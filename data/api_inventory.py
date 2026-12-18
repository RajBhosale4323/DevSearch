"""Index official Sphinx symbols; obtain call signatures from pinned packages."""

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

# Explicit imports make lazy modules discoverable without executing names from downloaded inventories.
import matplotlib.animation
import matplotlib.patheffects
import matplotlib.sankey
import matplotlib._type1font
import matplotlib.backends.backend_svg
import matplotlib.backends.backend_pdf
import matplotlib.backends.backend_ps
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


def signature(name, kind):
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
        if not re.search(r"0x[0-9a-f]+", text):
            return name + text, "signature"
    except (TypeError, ValueError):
        pass
    if obj is not None:
        first = (inspect.getdoc(obj) or "").split("\n")[0]
        if first.startswith(name.split(".")[-1] + "(") and ")" in first:
            return name + first[first.index("(") :], "doc-signature"
    return name, "link-only"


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
