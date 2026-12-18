"""Build a content-addressed index and fail closed on missing release evidence."""

import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT.parent / "client/public/data"
TOPICS = "python numpy pandas web-scraping matplotlib seaborn c cpp csharp java go rust kotlin swift php ruby javascript typescript html css react nodejs expressjs sql".split()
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
    "web-scraping": ["bs4", "beautiful soup", "requests"],
    "go": ["golang"],
}


def check_records(slug, rows):
    ids = set()
    tags = set()
    for row in rows:
        key = row["id"]
        if (
            not key
            or key in ids
            or not row.get("title")
            or not row.get("tags")
            or not all(isinstance(t, str) and t.strip() for t in row["tags"])
        ):
            raise ValueError(f"{slug}: bad id/title/tags: {key}")
        ids.add(key)
        tags.update(t.lower() for t in row["tags"])
        for field in ("doc_link", "docs_url", "source_url", "doc_url"):
            if row.get(field) and not row[field].startswith("https://"):
                raise ValueError(f"{slug}: non-HTTPS source for {key}")
    return len(tags)


def catalogue():
    languages = []
    issues = []
    checks = [
        "# DevSearch syntax coverage",
        "",
        "A symbol inventory is not proof of full syntax coverage. A checked release needs a pinned source, a verified list of expected constructs, a matching generated dataset and review of gaps.",
        "",
        "| Topic | Version / scope | Cards | Distinct tags | Release check |",
        "|---|---|---:|---:|---|",
    ]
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
        missing = meta.get("unresolved_signatures", 0)
        status = (
            f"{missing} signatures unresolved"
            if missing
            else "Needs source-to-syntax review"
        )
        review = ROOT / "reviews" / f"{slug}.json"
        if review.exists():
            evidence = json.loads(review.read_text())
            if (
                not missing
                and evidence.get("full_syntax_verified") is True
                and evidence.get("source_url", "").startswith("https://")
                and evidence.get("version") == str(version)
                and evidence.get("sha256") == meta["sha256"]
                and evidence.get("expected_ids")
                and set(evidence["expected_ids"]) == {r["id"] for r in rows}
            ):
                status = "Reviewed"
        if status != "Reviewed":
            issues.append(slug)
        checks.append(f"| {slug} | {version} | {len(rows)} | {tags} | {status} |")
    version = hashlib.sha256(
        json.dumps(languages, sort_keys=True).encode()
    ).hexdigest()[:20]
    return (
        dict(version=version, languages=languages, topics=languages[1:]),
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
