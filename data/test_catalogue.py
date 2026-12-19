"""Cross-topic checks independent of the individual builders."""

import ast
import importlib.util
import json
import unittest
from data.build_catalogue import PUBLIC, ROOT, TOPICS, catalogue, check_records, check_inventory


class CatalogueTests(unittest.TestCase):
    def test_exact_topic_set_and_index(self):
        index, checklist, _ = catalogue()
        self.assertEqual([t["id"] for t in index["languages"]], TOPICS)
        self.assertEqual(
            {p.stem for p in (PUBLIC / "languages").glob("*.json")}, set(TOPICS)
        )
        self.assertEqual(index, json.loads((PUBLIC / "index.json").read_text()))
        self.assertEqual(checklist, (ROOT / "COVERAGE.md").read_text())

    def test_reject_malformed_rows_and_unreported_gaps(self):
        data = json.loads((PUBLIC / "languages/pandas.json").read_text())
        row = next(r for r in data["results"] if r.get("signature_status") == "signature")
        for change in ({"tags": "pandas"}, {"title": " "}, {"doc_link": "https://"},
                       {"doc_link": ""}, {"signature_status": "symbol"},
                       {"signature_status": "unknown"}, {"syntax": row["title"]}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                check_records("pandas", [row | change])

    def test_stale_gap_count_blocks_release(self):
        data = json.loads((PUBLIC / "languages/pandas.json").read_text())
        with self.assertRaisesRegex(ValueError, "stale inventory"):
            check_inventory(data["language"] | {"unresolved_signatures": -1}, data["results"])

    @unittest.skipUnless(
        all(importlib.util.find_spec(mod) for mod in
            ("numpy", "pandas", "matplotlib", "seaborn", "bs4", "requests", "jinja2")),
        "Install the pinned reference requirements to verify local declarations",
    )
    def test_pinned_declarations(self):
        from data import api_inventory as api

        for slug in ("matplotlib", "pandas"):
            data = json.loads((PUBLIC / "languages" / f"{slug}.json").read_text())
            self.assertEqual(api.SOURCES[slug][0].__version__, data["language"]["version_label"])
            for row in data["results"]:
                status = row.get("signature_status")
                if not status:
                    continue
                name = row["title"]
                if status in {"source-signature", "stub-signature", "link-only"} or (
                    slug == "matplotlib" and status in {"signature", "doc-signature"}
                ):
                    self.assertEqual(api.signature(name, row["record_type"]), (row["syntax"], status), name)
                if status == "stub-signature":
                    # Exercise all listed named parameters against the compiled class.
                    cls = api.resolve(name)
                    sample = cls(1, 2) if cls is api.pandas.Interval else cls()
                    params = ast.parse("def f" + row["syntax"][len(name):] + ": pass").body[0].args
                    cls(**{arg.arg: getattr(sample, arg.arg) for arg in params.args})

    def test_inventory_counts_and_gaps(self):
        for name in ("numpy", "pandas", "matplotlib", "seaborn", "web-scraping"):
            with self.subTest(topic=name):
                data = json.loads((PUBLIC / "languages" / f"{name}.json").read_text())
                meta = data["language"]
                inventory = [r for r in data["results"] if r.get("signature_status")]
                self.assertEqual(len(inventory), meta["api_symbols"])
                self.assertEqual(
                    sum(r["signature_status"] == "link-only" for r in inventory),
                    meta["unresolved_signatures"],
                )
                for row in inventory:
                    self.assertTrue(
                        row["syntax"] and row["title"].lower() in row["tags"]
                    )
                    self.assertEqual(row["source_version"], meta["version_label"])
                for row in data["results"]:
                    if row.get("example"):
                        compile(row["example"], row["id"], "exec")
