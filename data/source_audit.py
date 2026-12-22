"""Offline, scoped source comparisons. Never writes reviews or runs builders."""

import argparse
import ast
import hashlib
import io
import json
import re
import subprocess
import tarfile
import tempfile
import zipfile
import zlib
from collections import Counter
from pathlib import Path
from urllib.parse import urljoin

from lxml import html

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parent / "client/public/data/languages"
CACHE = Path(tempfile.gettempdir())
GRAMMARS = ["c", "cpp", "csharp", "java", "go", "rust", "kotlin", "swift", "php", "ruby"]
ROOTS = {
    "javascript": "https://tc39.es/ecma262/2025/",
    "typescript": "https://registry.npmjs.org/typescript/-/typescript-6.0.3.tgz",
    "html": "https://html.spec.whatwg.org/multipage/indices.html",
    "css": "https://registry.npmjs.org/@webref/css/-/css-8.8.4.tgz",
    "react": "https://react.dev/reference/react",
    "nodejs": "https://nodejs.org/docs/v26.12.1/api/all.html",
    "expressjs": "https://expressjs.com/en/5x/api/",
    "sql": "https://www.postgresql.org/docs/18/sql-commands.html",
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def clean(s):
    return " ".join(s.split())


def slug(s):
    return re.sub("[^a-z0-9]+", "-", s.lower()).strip("-")


def text(node):
    return clean(node.text_content())


def web(url):
    return (CACHE / "devsearch-webref" / sha(url.encode())).read_bytes()


def sources(topic):
    if topic in GRAMMARS:
        keys = [topic, "java-lex"] if topic == "java" else [topic]
        return {k: (HERE / "polyglot/cache" / k).read_bytes() for k in keys}
    if topic in ("numpy", "pandas"):
        with zipfile.ZipFile(CACHE / (topic + "-ds.zip")) as archive:
            return {"objects.inv": archive.read("objects.inv")}
    root = ROOTS[topic]
    files = {root: web(root)}
    if topic in ("react", "expressjs", "sql"):
        doc = html.fromstring(files[root].decode())
        paths = doc.xpath("//a/@href")
        if topic == "react":
            paths = [p for p in paths if p.startswith("/reference/") and "#" not in p]
        elif topic == "expressjs":
            paths = [p for p in paths if re.fullmatch("/en/5x/api/[^/]+/", p)]
        else:
            paths = doc.xpath('//*[@class="refentrytitle"]//a/@href')
        for url in sorted({urljoin(root, p) for p in paths}):
            files[url] = web(url)
    return files


def fingerprint(files):
    return sha(json.dumps({k: sha(v) for k, v in files.items()}, sort_keys=True).encode())


def grammar(topic, files):
    # Name discovery uses source markers, not the generated coverage checklist.
    if topic == "c":
        import pymupdf

        with pymupdf.open(stream=files[topic], filetype="pdf") as pdf:
            annex = "\n".join(pdf[i].get_text() for i in range(474, 489))
        return re.findall(r"(?m)^(?:\([\d.]+\)\s+)?([\w-]+):", annex)
    source = files[topic].decode()
    if topic == "swift":

        def flatten(item):
            return item.get("text", "") + "".join(map(flatten, item.get("inlineContent", [])))

        return [
            name
            for section in json.loads(source)["primaryContentSections"]
            for block in section.get("content", [])
            for para in block.get("content", [])
            for name in re.findall(r"([\w-]+)\s*→", flatten(para))
        ]
    if topic == "csharp":
        return [
            name
            for block in re.sub(r"(?m)^\s*//.*$", "", source).split("```ANTLR")[1:]
            for name in re.findall(r"(?m)^(?:fragment\s+)?(\w+)\s*:", block.split("```")[0])
        ]
    if topic in ("php", "ruby"):
        head, body, _ = re.split("(?m)^%%", source, maxsplit=2)
        if topic == "ruby":
            body = head[head.index("%rule ") :] + "\n" + body
        return re.findall(r"(?m)^(?:%rule (?:%inline )?)?(\w+(?:\([^)]*\))?)(?: <\w+>)?\s*:", body)
    selector = {
        "go": '//pre[@class="ebnf"]/a[@id]',
        "java": '//*[@class="lhs"]',
        "rust": '//*[starts-with(@id,"grammar-summary-")]/a[starts-with(@href,"#railroad-")]',
        "cpp": '//div[@class="bnf"]/a[1]',
        "kotlin": '//*[starts-with(@id,"grammar-rule-")]//dt',
    }[topic]
    return [
        text(n).rstrip(":")
        for data in files.values()
        for n in html.fromstring(data.decode()).xpath(selector)
    ]


def inventory(topic, data):
    *head, compressed = data.split(b"\n", 4)
    if head[0] != b"# Sphinx inventory version 2":
        raise ValueError("not a Sphinx v2 inventory")
    for line in zlib.decompress(compressed).decode().splitlines():
        name, sep, entry = line.partition(" py:")
        if sep:
            kind = entry.split()[0]
            yield (
                f"{topic}:api:{kind}:{name}",
                name,
                name if kind in {"attribute", "data", "module", "property", "type"} else name + "(",
            )


def member(archive, path):
    stream = archive.extractfile(path)
    if stream is None:
        raise ValueError(path)
    return stream.read()


def web_records(topic, files):
    root = ROOTS[topic]

    def record(kind, name, url, syntax=None, identity=""):
        digest = sha(f"{kind}|{url}|{identity}".encode())[:12]
        return f"{topic}-{slug(kind)}-{slug(name)[:55]}-{digest}", name, syntax

    if topic in ("css", "typescript"):
        with tarfile.open(fileobj=io.BytesIO(files[root])) as archive:
            if topic == "typescript":
                declaration = member(archive, "package/lib/typescript.d.ts").decode()
                (enum,) = re.findall(r"enum SyntaxKind\s*\{([^}]+)\}", declaration)
                link = "https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts"
                for name in re.findall(r"\b(\w+)\s*=\s*\d+", enum):
                    yield record("Compiler syntax kind", name, link, identity=name)
                return
            css = json.loads(member(archive, "package/css.json"))
        css["descriptors"] = [d for rule in css["atrules"] for d in rule["descriptors"]]
        for group, kind in [
            ("properties", "Property"),
            ("atrules", "At-rule"),
            ("types", "Value type"),
            ("descriptors", "Descriptor"),
            ("selectors", "Selector"),
            ("functions", "Function"),
        ]:
            for item in css[group]:
                name = item["name"] if group != "types" else "<" + item["name"] + ">"
                yield record(
                    kind, name, item["href"], item.get("syntax"), name + str(item.get("for", ""))
                )
        return
    doc = html.fromstring(files[root].decode())
    if topic == "html":
        for a in doc.xpath('//table[caption="List of elements"]/tbody/tr/th//a'):
            name = text(a)
            tag = "my-element" if name.startswith("autonomous") else name.split()[-1]
            yield record("Element", name, urljoin(root, a.get("href")), "<" + tag + ">")
    elif topic == "javascript":
        for node in doc.xpath("//emu-production[@id]"):
            name = node.get("name")
            alternatives = [clean(" ".join(n.itertext())) for n in node.findall("emu-rhs")]
            yield record(
                "Grammar production", name, root + "#" + node.get("id"), " | ".join(alternatives)
            )
    elif topic == "nodejs":
        for h in doc.xpath(
            '//*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6][.//a[@class="mark"]]'
        ):
            name = text(h).removesuffix("#").strip()
            kind = (
                "Module section"
                if h.tag == "h2"
                else ("API" if h.findall("code") else "Reference section")
            )
            yield record(kind, name, root + "#" + h.xpath(".//a/@id")[0], name)
    elif topic == "sql":
        for url, data in files.items():
            if url != root:
                page = html.fromstring(data.decode())
                name = text(page.xpath('//*[@class="refnamediv"]/h2')[0])
                syntax = " ".join(text(n) for n in page.xpath('//pre[@class="synopsis"]'))
                yield record("SQL command", name, url, syntax)
    else:
        for url, data in files.items():
            if topic == "expressjs" and url == root:
                continue
            section = ""
            for h in html.fromstring(data.decode()).xpath(
                "//article//*[self::h1 or (@id and (self::h2 or self::h3 or self::h4 or self::h5 or self::h6))]"
            ):
                name = text(h).strip(" #")
                if h.tag == "h2":
                    section = name
                kind = "Reference section"
                if h.tag == "h1":
                    kind = "React reference" if topic == "react" else "Reference page"
                elif (topic == "expressjs" and "." in name) or (section == "Reference" and "(" in name):
                    kind = "API"
                link = url + ("#" + h.get("id") if h.get("id") else "")
                yield record(kind, name, link)


def grammar_records(topic, files):
    names = sorted(set(grammar(topic, files)))
    bodies = {}
    if topic == "go":
        for pre in html.fromstring(files[topic].decode()).xpath('//pre[@class="ebnf"]'):
            for anchor in pre.xpath("./a[@id]"):
                body = anchor.tail
                for sibling in anchor.itersiblings():
                    if sibling.get("id"):
                        break
                    body += sibling.text_content() + (sibling.tail or "")
                bodies[text(anchor)] = clean(body).removeprefix("=").strip()
    if topic == "rust":
        doc = html.fromstring(files[topic].decode())
        # A subscript is a qualifier, not part of the preceding identifier.
        for sub in doc.xpath('//sub[@class="grammar-text"]'):
            sub.text = " " + (sub.text or "")
        for p in doc.xpath('//p[span[starts-with(@id,"grammar-summary-")]]'):
            name = text(p.xpath('./span[starts-with(@id,"grammar-summary-")]')[0])
            bodies[name] = text(p).split("→", 1)[1].strip()
    for name in names:
        prefix = name + " → "
        yield (
            f"{topic}-grammar-{slug(name)}-{sha(name.encode())[:8]}",
            name,
            prefix + (bodies[name] if topic in ("rust", "go") else ""),
        )


def parameters(title, syntax):
    # Parse, never evaluate, catalogue defaults.
    if not syntax.startswith(title + "("):
        return None
    try:
        args = ast.parse("def probe" + syntax[len(title) :] + ": pass").body[0].args
    except SyntaxError:
        return None
    params = []
    required = len(args.posonlyargs) + len(args.args) - len(args.defaults)
    for kind, group in [("POSITIONAL_ONLY", args.posonlyargs), ("POSITIONAL_OR_KEYWORD", args.args)]:
        for arg in group:
            params.append([arg.arg, kind, len(params) >= required])
    if args.vararg:
        params.append([args.vararg.arg, "VAR_POSITIONAL", False])
    for arg, default in zip(args.kwonlyargs, args.kw_defaults):
        params.append([arg.arg, "KEYWORD_ONLY", default is not None])
    if args.kwarg:
        params.append([args.kwarg.arg, "VAR_KEYWORD", False])
    return params


def compare(topic, rows, expected, files):
    actual = {r["id"]: r for r in rows}
    if len(actual) != len(rows):
        raise ValueError(f"{topic}: duplicate export IDs")
    report = {
        "rows": len(rows),
        "blank": dict(Counter(r["record_type"] for r in rows if not (r.get("syntax") or "").strip())),
        "link_only": sum(r.get("signature_status") == "link-only" for r in rows),
    }
    if topic == "python":
        return report | {"scope": "no local 3.15.3 source"}
    if not expected:
        raise ValueError(f"{topic}: empty source scope")
    if topic in ("numpy", "pandas"):
        scope = {k for k in actual if k.startswith(topic + ":api:")}
    elif topic in ("typescript", "sql", "javascript", "html"):
        kind = {
            "typescript": "compiler_syntax_kind",
            "sql": "sql_command",
            "javascript": "grammar_production",
            "html": "element",
        }[topic]
        scope = {k for k, row in actual.items() if row["record_type"] == kind}
    elif not files:
        scope = None  # Runtime samples have no reverse completeness claim.
    else:
        scope = set(actual)
    mismatch = []
    unparseable = []
    for key in sorted(actual.keys() & expected.keys()):
        title, target = expected[key]
        row = actual[key]
        syntax = (row.get("syntax") or "").strip()
        valid = row["title"] == title and bool(syntax)
        if not files:
            parsed = parameters(title, syntax)
            if parsed is None:
                unparseable.append(key)
            else:
                valid &= parsed == target
        elif topic in ("nodejs", "sql", "go", "rust"):
            valid &= clean(syntax) == clean(target)
        elif topic in ("css", "javascript"):
            valid &= not target or clean(target) in clean(syntax)
        elif target:
            valid &= syntax.startswith(target)
        if topic == "expressjs" and title == "app.listen()":
            section = html.fromstring(
                files[urljoin(ROOTS[topic], "application/")].decode()
            ).get_element_by_id("applisten")
            if "as an alternative to host and port" in text(section.getnext()):
                valid &= not re.search(r"\bport\b[^)]*\bpath\b", syntax)
        if not valid:
            mismatch.append(key)
    return report | {
        "expected": len(expected),
        "missing": sorted(expected.keys() - actual.keys()),
        "extra": sorted(scope - expected.keys()) if scope is not None else None,
        "mismatch": mismatch,
        "unparseable": unparseable,
    }


def audit(topic, pins, runtime):
    files = {}
    expected = {}
    if topic in runtime:
        expected = runtime[topic]
    elif topic != "python":
        files = sources(topic)
        if fingerprint(files) != pins[topic]:
            raise ValueError(f"{topic}: local source differs from audit pin")
        if topic in GRAMMARS:
            records = grammar_records(topic, files)
        elif topic in ROOTS:
            records = web_records(topic, files)
        else:
            records = inventory(topic, files["objects.inv"])
        for key, name, syntax in records:
            if key in expected:
                raise ValueError(f"{topic}: duplicate source ID {key}")
            expected[key] = (name, syntax)
    payload = json.loads((PUBLIC / (topic + ".json")).read_bytes())
    if files:
        if topic in ("numpy", "pandas"):
            recorded = {"objects.inv": payload["language"]["inventory_sha256"]}
        elif topic in GRAMMARS:
            urls = json.loads((HERE / "polyglot/sources.json").read_bytes())
            recorded = {k: payload["source_manifest"]["sha256"].get(urls[k]) for k in files}
        else:
            recorded = payload["source_manifest"]["source_sha256"]
        if any(recorded.get(k) != sha(data) for k, data in files.items()):
            raise ValueError(f"{topic}: export source hash mismatch")
    return compare(topic, payload["results"], expected, files)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--runtime", type=Path, default=CACHE / "devsearch-ref/bin/python")
    args = parser.parse_args()
    pins = json.loads((HERE / "source_audit_pins.json").read_bytes())
    runtime = json.loads(
        subprocess.check_output([args.runtime, "-IB", HERE / "source_audit_runtime.py"])
    )
    results: dict[str, dict] = {}
    for topic in [
        "python",
        "numpy",
        "pandas",
        "web-scraping",
        "matplotlib",
        "seaborn",
        *GRAMMARS,
        *ROOTS,
    ]:
        try:
            results[topic] = audit(topic, pins, runtime)
        except (OSError, ValueError, zipfile.BadZipFile, tarfile.TarError) as error:
            results[topic] = {"error": str(error)}
    if args.json:
        print(json.dumps(results, indent=2))
    else:
        print("topic rows expected missing extra mismatch unparseable blank link-only")
        for topic, item in results.items():
            if "error" in item:
                print(topic, item["error"])
                continue
            print(
                topic,
                item["rows"],
                item.get("expected", "-"),
                *(
                    len(item[k]) if item.get(k) is not None else "-"
                    for k in ("missing", "extra", "mismatch", "unparseable")
                ),
                sum(item["blank"].values()),
                item["link_only"],
            )
    # A clean comparison would still not certify full syntax coverage.
    return int(
        any(
            any(
                row.get(k)
                for k in (
                    "error",
                    "scope",
                    "missing",
                    "extra",
                    "mismatch",
                    "unparseable",
                    "blank",
                    "link_only",
                )
            )
            for row in results.values()
        )
    )


if __name__ == "__main__":
    raise SystemExit(main())
