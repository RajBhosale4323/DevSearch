"""Build a content-addressed index and fail closed on missing release evidence."""

import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit

if __package__:
    from . import starters
else:
    import starters

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT.parent / "client/public/data"
TOPICS = "python numpy pandas web-scraping matplotlib seaborn c cpp csharp java go rust kotlin swift php ruby javascript typescript html css react nodejs expressjs sql".split()
STARTERS = starters.read_topics()
if set(TOPICS) & STARTERS.keys():
    raise ValueError('Starter id conflicts with an existing topic')
TOPICS.extend(STARTERS)
ALIASES = {
    "javascript": ["js", "ecmascript"],
    "typescript": ["ts"],
    "csharp": ["c#", "dotnet"],
    "cpp": ["c++"],
    "nodejs": ["node.js", "node"],
    "expressjs": ["express.js", "express"],
    "react": ["jsx", "reactjs"],
    "python": ["py"],
    "numpy": ["np"],
    "pandas": ["pd"],
    "matplotlib": ["plt", "pyplot"],
    "seaborn": ["sns"],
    "web-scraping": ["bs4", "beautiful soup", "beautifulsoup", "beautifulsoup4", "soup", "scraping", "requests"],
    "go": ["golang"],
}


INVENTORIES = {"numpy", "pandas", "web-scraping", "matplotlib", "seaborn"}
NON_CALLABLE = {"attribute", "property", "module", "data", "type"}
CALLABLE = {"function", "class", "method", "classmethod", "staticmethod", "exception", "decorator"}


def https_source(value):
    if not isinstance(value, str) or not value.startswith("https://"):
        return False
    parsed = urlsplit(value)
    return bool(parsed.hostname) and '@' not in parsed.netloc and not any(c.isspace() for c in parsed.netloc)


def check_api(row, slug):
    kind, title = row["record_type"], row["title"]
    status, syntax = row.get("signature_status"), row.get("syntax")
    if row["id"] != f"{slug}:api:{kind}:{title}" or not https_source(row.get("doc_link")):
        raise ValueError(f"{slug}: invalid API identity or link for {title}")
    if kind in NON_CALLABLE:
        valid = status == "symbol" and syntax == title
    elif status == "link-only":
        valid = kind in CALLABLE and syntax == title
    else:
        valid = (
            kind in CALLABLE
            and status in {"signature", "doc-signature", "stub-signature", "source-signature"}
            and isinstance(syntax, str) and syntax.startswith(title + "(")
            and syntax.count("(") == syntax.count(")") and " at 0x" not in syntax
        )
    if not valid:
        raise ValueError(f"{slug}: inconsistent signature for {title}")


def check_records(slug, rows):
    ids = set()
    tags = set()
    for row in rows:
        key = row["id"]
        if (
            not isinstance(key, str) or not key.strip()
            or key in ids
            or not isinstance(row.get("title"), str) or not row["title"].strip()
            or not isinstance(row.get("tags"), list)
            or not row.get("tags")
            or not all(isinstance(t, str) and t.strip() for t in row["tags"])
        ):
            raise ValueError(f"{slug}: bad id/title/tags: {key}")
        ids.add(key)
        tags.update(t.lower() for t in row["tags"])
        links = [row[f] for f in ("doc_link", "docs_url", "source_url", "doc_url") if row.get(f)]
        if not links or not all(map(https_source, links)):
            raise ValueError(f"{slug}: missing or invalid HTTPS source for {key}")
        if slug in INVENTORIES and (key.startswith(f"{slug}:api:") or "signature_status" in row):
            check_api(row, slug)
    return len(tags)


def check_inventory(meta, rows):
    api = [r for r in rows if "signature_status" in r]
    missing = sum(r["signature_status"] == "link-only" for r in api)
    if (not api or len(api) != meta.get("api_symbols")
            or missing != meta.get("unresolved_signatures")
            or any(r.get("source_version") != meta["version_label"] for r in api)):
        raise ValueError(f"{meta['id']}: stale inventory counts or versions")
    return missing


def check_guide(slug, guide, meta, rows):
    if not all(isinstance(guide.get(field), str) and guide[field].strip()
               for field in ('intro', 'pitfall', 'try', 'example')):
        raise ValueError(f'{slug}: missing learning notes')
    if not https_source(guide.get('learn')) or not https_source(meta.get('docs_url')) or guide['learn'] == meta['docs_url']:
        raise ValueError(f'{slug}: expected a guide and a distinct manual')
    example = next((row for row in rows if row['id'] == guide['example']), None)
    if not example or not example.get('example') or example.get('record_type') == 'documentation':
        raise ValueError(f'{slug}: missing practice example, expected a worked card')


def catalogue():
    guides = json.loads((ROOT / 'learning.json').read_bytes())
    if set(guides) != set(TOPICS):
        raise ValueError('The set of guides must match the published topics')
    languages = []
    tasks = {}
    issues = []
    checks = [
        "# DevSearch syntax coverage",
        "",
        "A symbol inventory is not proof of full syntax coverage. A checked release needs a pinned source, a verified list of expected constructs, a matching generated dataset and review of gaps.",
        "",
        "| Topic | Version / scope | Entries (including documentation) | Distinct tags | Release check |",
        "|---|---|---:|---:|---|",
    ]
    gaps = []
    for slug in TOPICS:
        path = PUBLIC / "languages" / f"{slug}.json"
        if not path.is_file():
            issues.append(slug)
            checks.append(f"| {slug} | — | 0 | 0 | Missing |")
            continue
        raw = path.read_bytes()
        payload = json.loads(raw)
        meta = payload["language"].copy()
        rows = payload["results"]
        if meta["id"] != slug or not rows or meta.get("count", len(rows)) != len(rows):
            raise ValueError(f"Invalid metadata for {slug}")
        tags = check_records(slug, rows)
        check_guide(slug, guides[slug], meta, rows)
        # A compact task finder: no snippets, examples or vendor inventories on the grid.
        tasks[slug] = [[row["title"], *row.get('task_phrases', row.get("search_phrases", []))] for row in rows
                       if row["id"].startswith(f"{slug}:recipe:") or
                       (slug == 'javascript' and row.get('record_type') in ('specification_clause', 'punctuator', 'reserved_word', 'grammar_production')
                        and row.get('example') and row.get('output') and row.get('search_phrases'))]
        version = (
            meta.get("version_label")
            or meta.get("version")
            or meta.get("documentation_version")
            or payload.get("documentation_version")
            or meta.get("source_version")
            or rows[0].get("source_version")
            or "Unverified version"
        )
        if slug == "python":
            meta["coverage_note"] = (
                "Language reference, grammar, operators and built-ins. Not the entire standard library."
            )
        meta.update(
            version_label=str(version),
            count=len(rows),
            tag_count=tags,
            sha256=hashlib.sha256(raw).hexdigest(),
            aliases=sorted(set(meta.get("aliases", []) + ALIASES.get(slug, []))),
        )
        languages.append(meta)
        missing = (check_inventory(meta, rows) if slug in INVENTORIES
                   else meta.get("unresolved_signatures", 0))
        status = (
            f"{missing} signatures unresolved"
            if missing
            else "Needs source-to-syntax review"
        )
        if missing:
            gaps.append((slug, [r["title"] for r in rows if r.get("signature_status") == "link-only"]))
        review = ROOT / "reviews" / f"{slug}.json"
        if review.exists():
            evidence = json.loads(review.read_text())
            if (
                not missing
                and evidence.get("full_syntax_verified") is True
                and version != "Unverified version"
                and https_source(evidence.get("source_url"))
                and evidence.get("version") == str(version)
                and evidence.get("sha256") == meta["sha256"]
                and isinstance(evidence.get("expected_ids"), list)
                and len(evidence["expected_ids"]) == len(rows)
                and set(evidence["expected_ids"]) == {r["id"] for r in rows}
            ):
                status = "Reviewed"
        if status != "Reviewed":
            issues.append(slug)
        checks.append(f"| {slug} | {version} | {len(rows)} | {tags} | {status} |")
    if gaps:
        total = sum(len(names) for _, names in gaps)
        checks.extend(["", f"## Link-only callables ({total})", "",
                       "These also require source-to-syntax review. See [verification notes](VERIFICATION.md)."])
        for slug, names in gaps:
            checks.extend(["", f"### {slug}", "", *(f"- `{name}`" for name in names)])
    version = hashlib.sha256(
        json.dumps([languages, guides, tasks], sort_keys=True).encode()
    ).hexdigest()[:20]
    return (
        dict(version=version, languages=languages, topics=languages[1:], tasks=tasks, guides=guides),
        "\n".join(checks) + "\n",
        issues,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--release-check",
        action="store_true",
        help="Read-only; fail for any unreviewed or stale data",
    )
    args = parser.parse_args()
    if __package__:
        from .documentation import make_rows
        from .recipes import attach, sync_recipes
    else:
        from documentation import make_rows
        from recipes import attach, sync_recipes
    sync_recipes(PUBLIC, check=args.release_check)
    starters.sync_starters(PUBLIC, STARTERS, attach, make_rows, check=args.release_check)
    index, report, issues = catalogue()
    target = PUBLIC / "index.json"
    checklist = ROOT / "COVERAGE.md"
    if args.release_check:
        if index != json.loads(target.read_text()) or checklist.read_text() != report:
            raise SystemExit("Stale catalogue or coverage report")
        if issues:
            raise SystemExit("Push blocked: " + ", ".join(issues))
    else:
        target.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n")
        checklist.write_text(report)
        print(
            len(index["languages"]),
            "topics;",
            sum(row["count"] for row in index["languages"]),
            "records;",
            len(issues),
            "unreviewed",
        )
