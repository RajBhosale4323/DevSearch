"""Cross-topic checks independent of the individual builders."""

import json
import unittest
from data.build_catalogue import PUBLIC, ROOT, TOPICS, catalogue


class CatalogueTests(unittest.TestCase):
    def test_exact_topic_set_and_index(self):
        index, checklist, _ = catalogue()
        self.assertEqual([t["id"] for t in index["languages"]], TOPICS)
        self.assertEqual(
            {p.stem for p in (PUBLIC / "languages").glob("*.json")}, set(TOPICS)
        )
        self.assertEqual(index, json.loads((PUBLIC / "index.json").read_text()))
        self.assertEqual(checklist, (ROOT / "COVERAGE.md").read_text())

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
