"""Verify the pinned Python reference separately from its editorial supplements."""

from __future__ import annotations

import contextlib
import io
import json
import os
import sys
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = Path(
    os.environ.get("DEVSEARCH_REFERENCE_DATA", ROOT / "client" / "public" / "data")
)
INDEX_PATH = DATA_DIR / "index.json"
PYTHON_PATH = DATA_DIR / "languages" / "python.json"


class PythonReferenceDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
        cls.dataset = json.loads(PYTHON_PATH.read_text(encoding="utf-8"))
        cls.all_rows = cls.dataset["results"]
        cls.records = [r for r in cls.all_rows if not r["id"].startswith(("python:docs:", "python:recipe:"))]
        cls.by_id = {record["id"]: record for record in cls.records}

    def test_index_contains_only_selected_topics_and_counts_match(self):
        ids = [language["id"] for language in self.index["languages"]]
        self.assertEqual(ids[:3], ["python", "numpy", "pandas"])
        self.assertEqual([topic["id"] for topic in self.index["topics"]], ids[1:])
        meta = self.dataset["language"]
        self.assertEqual(len(self.records), 1004)
        self.assertEqual(len(self.all_rows), len({r["id"] for r in self.all_rows}))
        self.assertEqual(meta["count"], len(self.all_rows))
        self.assertEqual(self.index["languages"][0]["count"], len(self.all_rows))
        for prefix, kind, key in (("docs", "documentation", "directory_count"), ("recipe", "recipe", "recipe_count")):
            rows = [r for r in self.all_rows if r["id"].startswith(f"python:{prefix}:")]
            self.assertEqual(len(rows), meta[key])
            for row in rows:
                self.assertEqual(row["record_type"], kind)
                self.assertEqual(row["technology_id"], "python")
                self.assertTrue(row["doc_link"].startswith("https://"))
                self.assertTrue(row["description"] and row["tags"] and row["title"])
                if kind == "recipe":
                    self.assertTrue(row["search_phrases"] and row["syntax"] and row["example"])
                    compile(row["example"], row["id"], "exec")
        self.assertEqual(self.dataset["documentation_version"], "3.15.3")

    def test_public_language_directory_has_only_selected_topics(self):
        files = sorted(path.name for path in (DATA_DIR / "languages").glob("*.json"))
        self.assertEqual(
            files, sorted(row["id"] + ".json" for row in self.index["languages"])
        )

    def test_complete_record_schema_and_official_provenance(self):
        required = {
            "id",
            "technology_id",
            "title",
            "syntax",
            "description",
            "example",
            "output",
            "returns",
            "difficulty",
            "tags",
            "doc_link",
            "doc_url",
            "parameters",
            "alternatives",
            "related_syntax",
            "search_text",
            "record_type",
            "source_version",
            "version_notes",
            "category",
            "source_url",
            "provenance",
        }
        self.assertEqual(len(self.records), len(self.by_id))
        for record in self.records:
            with self.subTest(record=record["id"]):
                self.assertFalse(required - record.keys())
                self.assertEqual(record["technology_id"], "python")
                self.assertEqual(record["source_version"], "3.15.3")
                self.assertTrue(record["tags"])
                self.assertTrue(
                    record["doc_url"].startswith("https://docs.python.org/3.15/")
                )

    def test_required_coverage_families_exist(self):
        counts = Counter(record["record_type"] for record in self.records)
        self.assertEqual(counts["grammar_production"], 208)
        self.assertGreaterEqual(counts["language_reference_section"], 250)
        self.assertGreaterEqual(counts["built_in_function"], 60)
        self.assertGreaterEqual(counts["built_in_type"], 21)
        self.assertGreaterEqual(counts["built_in_type_member"], 200)
        self.assertGreaterEqual(counts["built_in_exception"], 70)
        self.assertGreaterEqual(counts["operator_reference"], 20)

        for record in self.records:
            self.assertTrue(record["tags"])
            self.assertTrue(
                all(tag.lower() in record["search_text"] for tag in record["tags"])
            )
        all_tags = {tag for record in self.records for tag in record["tags"]}
        self.assertEqual(len(all_tags), 952)
        grammar = [
            record
            for record in self.records
            if record["record_type"] == "grammar_production"
        ]
        self.assertEqual(len(grammar), 208)
        self.assertTrue(all(record["syntax"] for record in grammar))
        syntax_records = grammar + [
            record
            for record in self.records
            if record["record_type"] == "operator_reference"
        ]
        self.assertEqual(len(syntax_records), 228)
        self.assertTrue(all(record["syntax"] for record in syntax_records))
        self.assertTrue(
            all(
                "syntax rule is included in full here" in record["description"]
                for record in grammar
            )
        )

        functions = {
            r["title"] for r in self.records if r["record_type"] == "built_in_function"
        }
        self.assertTrue(
            {
                "abs",
                "len",
                "map",
                "max",
                "open",
                "print",
                "sorted",
                "sum",
                "zip",
            }.issubset(functions)
        )
        types = {
            r["title"] for r in self.records if r["record_type"] == "built_in_type"
        }
        self.assertTrue(
            {
                "bool",
                "bytes",
                "dict",
                "frozendict",
                "int",
                "list",
                "set",
                "str",
                "tuple",
                "type",
            }.issubset(types)
        )
        exceptions = {
            r["title"] for r in self.records if r["record_type"] == "built_in_exception"
        }
        self.assertTrue(
            {
                "BaseException",
                "Exception",
                "TypeError",
                "ValueError",
                "ZeroDivisionError",
            }.issubset(exceptions)
        )

    def test_python_315_bool_inversion_deprecation_is_visible(self):
        rows = [
            r
            for r in self.records
            if r["record_type"] == "operator_reference"
            and r["title"].startswith("Unary")
        ]
        self.assertEqual(len(rows), 1)
        self.assertTrue(
            any(
                "deprecated since Python 3.12" in note
                for note in rows[0]["version_notes"]
            )
        )
        self.assertTrue(any("Python 3.16" in note for note in rows[0]["version_notes"]))
        self.assertIn("deprecated", rows[0]["tags"])

    def test_curated_examples_compile_on_the_build_host(self):
        for record in self.records:
            example = record["example"]
            if not example:
                continue
            # Template strings are a newer grammar feature than this Python 3.13 host.
            if "t'Hello, {name}'" in example and sys.version_info < (3, 14):
                continue
            with self.subTest(record=record["id"]):
                compile(example, f"<example:{record['id']}>", "exec")

    def test_curated_examples_match_expected_output(self):
        skipped_future_syntax = 0
        checked = 0
        for record in self.records:
            if not record["example"] or record["output"] in (None, ""):
                continue
            # Template strings are part of the 3.15 docs but this build host runs 3.13.
            if "t'Hello, {name}'" in record["example"]:
                skipped_future_syntax += 1
                continue
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                exec(record["example"], {})
            self.assertEqual(
                output.getvalue().strip(), record["output"].strip(), record["id"]
            )
            checked += 1
        self.assertGreaterEqual(checked, 50)
        self.assertEqual(skipped_future_syntax, 0)


if __name__ == "__main__":
    unittest.main()
