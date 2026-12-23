"""Coverage, searchability and executable-example tests for topic references."""

import importlib.util
import io
import json
import os
import unittest
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "client/public/data"
TOPICS = ["numpy", "pandas"]
OPTIONAL_MODULES = ("numpy", "pandas", "matplotlib")


class TopicDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = json.loads((ROOT / "index.json").read_text())
        cls.data = {
            topic: json.loads((ROOT / "languages" / f"{topic}.json").read_text())
            for topic in TOPICS
        }

    def test_only_selected_topics_are_published_and_python_is_preserved(self):
        self.assertEqual(
            [topic["id"] for topic in self.index["topics"]][: len(TOPICS)], TOPICS
        )
        self.assertEqual(
            [language["id"] for language in self.index["languages"]][: 1 + len(TOPICS)],
            ["python", *TOPICS],
        )
        self.assertTrue((ROOT / "languages/python.json").exists())
        python = self.index["languages"][0]
        self.assertEqual(python["count"] - python["directory_count"] - python["recipe_count"], 1004)

    def test_record_schema_unique_ids_sources_and_coverage(self):
        minimum_counts = {"numpy": 20, "pandas": 25}
        for topic, dataset in self.data.items():
            records = dataset["results"]
            meta = dataset["language"]
            self.assertEqual(meta["count"], len(records))
            self.assertEqual(meta["coverage_status"], "inventory")
            self.assertEqual(
                meta["api_symbols"], sum("signature_status" in row for row in records)
            )
            self.assertGreaterEqual(
                sum("example" in row for row in records), minimum_counts[topic]
            )
            self.assertEqual(len({record["id"] for record in records}), len(records))
            for record in records:
                self.assertEqual(record["technology_id"], topic)
                self.assertTrue(record["doc_link"].startswith("https://"))
                self.assertTrue(record["tags"])
                if "signature_status" in record:
                    self.assertTrue(record["syntax"])
                    continue
                if record["id"].startswith(f"{topic}:recipe:"):
                    self.assertEqual(record["record_type"], "recipe")
                    self.assertTrue(record["description"] and record["search_phrases"] and record["example"])
                    self.assertRegex(record["example"], r"\bassert(?: |_[a-z_]+\()")
                    continue
                self.assertTrue(record["search_text"])
                self.assertTrue(
                    record["description"]
                    and record["example"]
                    and record["output"]
                    and record["practice_prompt"]
                )

    def test_all_supplied_numpy_and_pandas_areas_are_tagged(self):
        tags = {
            topic: {
                tag.lower() for record in dataset["results"] for tag in record["tags"]
            }
            for topic, dataset in self.data.items()
        }
        numpy_coverage = {
            "array",
            "zeros",
            "ones",
            "full",
            "eye",
            "arange",
            "linspace",
            "shape",
            "dtype",
            "astype",
            "indexing",
            "slicing",
            "view",
            "copy",
            "fancy-indexing",
            "boolean-indexing",
            "axis",
            "broadcasting",
            "vectorization",
            "nbytes",
            "aggregation",
            "normalization",
        }
        pandas_coverage = {
            "series",
            "dataframe",
            "read_csv",
            "to_csv",
            "read_json",
            "to_json",
            "head",
            "tail",
            "sample",
            "info",
            "describe",
            "nunique",
            "loc",
            "iloc",
            "at",
            "iat",
            "query",
            "missing-values",
            "drop_duplicates",
            "to_datetime",
            "str.lower",
            "apply",
            "map",
            "assign",
            "replace",
            "rename",
            "sort_values",
            "rank",
            "groupby",
            "agg",
            "melt",
            "pivot",
            "pivot_table",
            "merge",
            "join",
            "concat",
            "plot",
            "settingwithcopywarning",
        }
        self.assertTrue(numpy_coverage <= tags["numpy"], numpy_coverage - tags["numpy"])
        self.assertTrue(
            pandas_coverage <= tags["pandas"], pandas_coverage - tags["pandas"]
        )

    def test_common_search_terms_and_corrected_pivot_variable(self):
        rows = [
            record for dataset in self.data.values() for record in dataset["results"]
        ]
        searchable = " ".join(record.get("search_text", "") for record in rows)
        for term in (
            "broadcasting",
            "nbytes",
            "vectorization",
            "missing-values",
            "pivot",
            "pivot_table",
            "merge",
            "concat",
            "groupby",
            "settingwithcopywarning",
        ):
            self.assertIn(term.lower(), searchable)
        pivot = next(
            record
            for record in self.data["pandas"]["results"]
            if record["title"] == "Melt then pivot"
        )
        self.assertIn("wide = long.pivot", pivot["example"])
        self.assertIn("print(wide.", pivot["example"])

    def test_examples_are_syntactically_valid_and_standalone(self):
        required_imports = {
            "numpy": "import numpy as np",
            "pandas": "import pandas as pd",
        }
        for topic, dataset in self.data.items():
            for record in dataset["results"]:
                if "signature_status" in record:
                    continue
                compile(record["example"], record["id"], "exec")
                self.assertIn(required_imports[topic], record["example"], record["id"])

    @unittest.skipUnless(
        all(importlib.util.find_spec(module) for module in OPTIONAL_MODULES),
        "NumPy/pandas/Matplotlib are not installed in this test interpreter",
    )
    def test_every_python_topic_example_matches_its_output(self):
        os.environ["MPLBACKEND"] = "Agg"
        for dataset in self.data.values():
            for record in dataset["results"]:
                if "signature_status" in record:
                    continue
                output = io.StringIO()
                with redirect_stdout(output):
                    exec(compile(record["example"], record["id"], "exec"), {})
                self.assertEqual(
                    output.getvalue().strip(), record.get("output", "").strip(), record["id"]
                )


if __name__ == "__main__":
    unittest.main()
