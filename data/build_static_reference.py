#!/usr/bin/env python3
"""Build SQLite source and Vercel-ready JSON from the preserved Supabase export.

The imported rows are legacy coverage, not an exhaustive language reference.
Run from the repository root: python3 data/build_static_reference.py
"""
from __future__ import annotations

import hashlib
import json
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXPORT = ROOT / ".hermes/exports/supabase-syntax-export-2026-12-05T06-53-51-379Z.json"
DB_PATH = ROOT / "data/reference.sqlite"
PUBLIC = ROOT / "client/public/data/languages"
INDEX_PATH = ROOT / "client/public/data/index.json"

# Authoritative entry points and scope guides. These are navigation/provenance
# metadata, not proof that every section has been imported as a syntax record.
TARGETS = [
    ("python", "Python", "https://docs.python.org/3/reference/", "Reference manual: lexical analysis, data model, expressions, statements, imports, and execution model.", "https://docs.python.org/3/"),
    ("nodejs", "Node.js", "https://nodejs.org/docs/latest/api/", "Node.js runtime APIs; this is not the ECMAScript language grammar.", "https://nodejs.org/docs/latest/api/"),
    ("expressjs", "Express.js", "https://expressjs.com/en/5x/api.html", "Express 5 API reference. Verify the API page and release target before adding records.", "https://expressjs.com/en/"),
    ("html", "HTML", "https://html.spec.whatwg.org/multipage/", "WHATWG HTML Living Standard; continuously updated, not a frozen edition.", "https://html.spec.whatwg.org/"),
    ("css", "CSS", "https://www.w3.org/TR/CSS/", "W3C CSS Snapshot is an overview of separately versioned modules, not one CSS release.", "https://www.w3.org/Style/CSS/"),
    ("react", "React.js", "https://react.dev/reference/react", "React reference index; distinguish stable, legacy, and experimental APIs.", "https://react.dev/"),
    ("javascript", "JavaScript", "https://tc39.es/ecma262/", "ECMAScript language specification; runtime APIs are documented separately.", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference"),
    ("java", "Java", "https://docs.oracle.com/javase/specs/", "Java Language Specification and JVM Specification; APIs are a separate scope.", "https://docs.oracle.com/en/java/"),
    ("c", "C", "https://www.open-std.org/jtc1/sc22/wg14/", "WG14 identifies C23 as current; public drafts must be labeled drafts, not normative ISO text.", "https://www.open-std.org/jtc1/sc22/wg14/"),
    ("cpp", "C++", "https://www.open-std.org/jtc1/sc22/wg21/", "WG21 standards/project index; live working drafts are not finalized ISO editions.", "https://isocpp.org/"),
]

# Existing inventory and reference URLs are retained for rows outside the new
# ten-technology scope. Their old version strings are not treated as current.
LEGACY_EXTRA = {
    "sql": ("SQL (SQLite)", "https://www.sqlite.org/lang.html"),
    "go": ("Go", "https://go.dev/ref/spec"),
    "csharp": ("C#", "https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/"),
    "typescript": ("TypeScript", "https://www.typescriptlang.org/docs/"),
    "rust": ("Rust", "https://doc.rust-lang.org/reference/"),
    "ruby": ("Ruby", "https://docs.ruby-lang.org/en/"),
    "php": ("PHP", "https://www.php.net/manual/en/"),
    "swift": ("Swift", "https://docs.swift.org/swift-book/documentation/the-swift-programming-language/"),
    "kotlin": ("Kotlin", "https://kotlinlang.org/docs/"),
}

ALIASES = {
    "node": "nodejs", "node.js": "nodejs", "express": "expressjs",
    "express.js": "expressjs", "react.js": "react", "c++": "cpp",
    "js": "javascript", "py": "python",
}

SYNONYMS = {
    "print": ["output", "display", "write", "console", "stdout", "log"],
    "output": ["print", "display", "write", "console", "stdout"],
    "filter": ["where", "select matching", "predicate", "condition"],
    "loop": ["iteration", "iterate", "for", "while", "repeat"],
    "iteration": ["loop", "iterate", "for", "while"],
    "array": ["list", "sequence", "collection", "vector"],
    "list": ["array", "sequence", "collection"],
    "function": ["method", "callable", "procedure", "lambda"],
    "method": ["function", "member function", "callable"],
    "async": ["asynchronous", "promise", "await", "concurrency"],
    "asynchronous": ["async", "promise", "await"],
    "object": ["instance", "class", "property", "member"],
    "string": ["text", "character sequence", "str"],
    "error": ["exception", "throw", "catch", "failure"],
    "comparison": ["compare", "equality", "inequality", "relational"],
    "search": ["find", "lookup", "match", "filter"],
}

SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS technologies (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, docs_url TEXT NOT NULL,
  docs_home TEXT NOT NULL, scope_note TEXT NOT NULL,
  coverage_status TEXT NOT NULL DEFAULT 'incomplete',
  source_snapshot TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY, technology_id TEXT NOT NULL REFERENCES technologies(id),
  title TEXT NOT NULL, syntax TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
  example TEXT NOT NULL DEFAULT '', output TEXT, returns TEXT,
  difficulty TEXT NOT NULL DEFAULT 'beginner', doc_url TEXT NOT NULL DEFAULT '',
  version_compatibility TEXT NOT NULL DEFAULT 'Not yet verified',
  parameters_json TEXT NOT NULL DEFAULT '[]', alternatives_json TEXT NOT NULL DEFAULT '[]',
  related_syntax_json TEXT NOT NULL DEFAULT '[]', tags_json TEXT NOT NULL DEFAULT '[]',
  search_text TEXT NOT NULL DEFAULT '', source_kind TEXT NOT NULL DEFAULT 'legacy-import'
);
CREATE TABLE IF NOT EXISTS source_refs (
  technology_id TEXT NOT NULL REFERENCES technologies(id), url TEXT NOT NULL,
  label TEXT NOT NULL, status_note TEXT NOT NULL,
  PRIMARY KEY (technology_id, url)
);
CREATE INDEX IF NOT EXISTS entries_technology ON entries(technology_id);
CREATE INDEX IF NOT EXISTS entries_title ON entries(title);
"""


def clean_tags(raw):
    if isinstance(raw, list):
        values = raw
    elif isinstance(raw, str):
        values = re.split(r"[,;|]", raw)
    else:
        values = []
    return sorted({re.sub(r"\s+", " ", str(value)).strip().lower() for value in values if str(value).strip()})


def extra_search_terms(tags):
    additions = set()
    for tag in tags:
        additions.update(SYNONYMS.get(tag, []))
    return sorted(additions)


def main():
    if not EXPORT.exists():
        raise SystemExit(f"Missing preserved export: {EXPORT}")
    source = json.loads(EXPORT.read_text(encoding="utf-8"))
    timestamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    digest = hashlib.sha256(EXPORT.read_bytes()).hexdigest()
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.executescript(SCHEMA)
        techs = {tech_id: (name, url, note, home) for tech_id, name, url, note, home in TARGETS}
        for lang in source.get("languages", []):
            if lang["id"] in LEGACY_EXTRA:
                name, url = LEGACY_EXTRA[lang["id"]]
                techs[lang["id"]] = (name, url, "Retained from the legacy inventory; coverage is incomplete.", url)
        for tech_id, (name, url, note, home) in techs.items():
            conn.execute("INSERT OR IGNORE INTO technologies VALUES (?, ?, ?, ?, ?, 'incomplete', ?)",
                         (tech_id, name, url, home, note, f"source-export-sha256:{digest}"))
            conn.execute("INSERT OR IGNORE INTO source_refs VALUES (?, ?, ?, ?)", (tech_id, url, "Official reference/index", note))

        imported = 0
        for table, rows in source.get("syntaxTables", {}).items():
            tech_id = table.removesuffix("_syntax")
            if tech_id not in techs:
                continue
            for old in rows:
                tags = clean_tags(old.get("tags"))
                title = str(old.get("title") or "Untitled").strip()
                syntax = str(old.get("syntax") or "")
                description = str(old.get("description") or "")
                example = str(old.get("example") or "")
                searchable = " ".join([title, syntax, description, example, *tags, *extra_search_terms(tags)]).lower()
                entry_id = f"legacy-{tech_id}-{old.get('id', imported + 1)}"
                conn.execute("""INSERT OR IGNORE INTO entries
                    (id,technology_id,title,syntax,description,example,output,returns,difficulty,doc_url,
                     tags_json,search_text,source_kind,version_compatibility)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (entry_id, tech_id, title, syntax, description, example,
                     None if old.get("output") is None else str(old.get("output")),
                     None if old.get("returns") is None else str(old.get("returns")),
                     str(old.get("difficulty") or "beginner").lower(), str(old.get("doc_link") or ""),
                     json.dumps(tags, ensure_ascii=False), searchable, "legacy-supabase-export",
                     "Imported as existing content; compatibility/version not revalidated."))
                imported += 1
        conn.commit()

        rows = conn.execute("SELECT * FROM technologies ORDER BY name COLLATE NOCASE").fetchall()
        columns = [c[1] for c in conn.execute("PRAGMA table_info(technologies)")]
        languages = []
        for row in rows:
            item = dict(zip(columns, row))
            item["aliases"] = [alias for alias, canonical in ALIASES.items() if canonical == item["id"]]
            item["count"] = conn.execute("SELECT COUNT(*) FROM entries WHERE technology_id=?", (item["id"],)).fetchone()[0]
            languages.append(item)
        INDEX_PATH.parent.mkdir(parents=True, exist_ok=True)
        INDEX_PATH.write_text(json.dumps({"version": digest[:16], "generated_at": timestamp,
                                          "languages": languages,
                                          "notice": "Imported reference entries are a legacy seed, not exhaustive syntax coverage."},
                                         ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        PUBLIC.mkdir(parents=True, exist_ok=True)
        entry_cols = [c[1] for c in conn.execute("PRAGMA table_info(entries)")]
        for lang in languages:
            records = []
            for record in conn.execute("SELECT * FROM entries WHERE technology_id=? ORDER BY title COLLATE NOCASE", (lang["id"],)):
                item = dict(zip(entry_cols, record))
                for key, target in (("parameters_json", "parameters"), ("alternatives_json", "alternatives"),
                                    ("related_syntax_json", "related_syntax"), ("tags_json", "tags")):
                    item[target] = json.loads(item.pop(key))
                records.append(item)
            (PUBLIC / f"{lang['id']}.json").write_text(json.dumps({"version": digest[:16], "language": lang,
                "results": records}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Built {DB_PATH.relative_to(ROOT)} and {len(languages)} static language files; imported {imported} legacy entries.")
        print(f"Export SHA-256: {digest}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
