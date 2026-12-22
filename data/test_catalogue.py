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

    @unittest.skipUnless(
        all(importlib.util.find_spec(mod) for mod in
            ("numpy", "pandas", "matplotlib", "seaborn", "bs4", "requests", "jinja2")),
        "Install the pinned reference requirements to verify local declarations",
    )
    def test_reviewed_call_forms(self):
        from data import api_inventory as api

        for slug, expected in {"numpy": 7, "pandas": 47, "web-scraping": 2, "matplotlib": 37}.items():
            data = json.loads((PUBLIC / "languages" / f"{slug}.json").read_text())
            module, pin, *_ = api.SOURCES[slug]
            self.assertEqual(module.__version__, pin)
            self.assertEqual(data["language"]["unresolved_signatures"], 0)
            seen = set()
            for row in data["results"]:
                if not row.get("signature_status"):
                    continue
                name, kind = row["title"], row["record_type"]
                obj = api.resolve(name)
                reviewed = api.reviewed_signature(name, kind, obj)
                if not reviewed:
                    continue
                with self.subTest(name=name):
                    seen.add(row["id"])
                    self.assertEqual(api.signature(name, kind), reviewed[:2])
                    self.assertEqual((row["syntax"], row["signature_status"]), reviewed[:2])
                    self.assertTrue(row["description"].endswith(reviewed[2]))
                    self.assertNotIn("(*args, **kwargs)", row["syntax"])
                    if isinstance(obj, type) and issubclass(obj, BaseException):
                        for args in ((), ("message",), (1, "details")):
                            self.assertEqual(obj(*args).args, args)
                        with self.assertRaises(TypeError):
                            obj(message="not a keyword")
            self.assertEqual(len(seen), expected, slug)

        class CustomError(ValueError):
            def __init__(self, *, code):
                self.code = code

        self.assertIsNone(api.exception_forms("CustomError", CustomError))
        self.assertIsNone(api.exception_forms("UnicodeDecodeError", UnicodeDecodeError))
        self.assertFalse(api.inherits_without_constructor(
            "matplotlib.backends.backend_webagg.WebAggApplication", ("tornado.web.Application",)
        ))
        self.assertIsNone(api.reviewed_signature("matplotlib.testing.conftest.unknown", "function", None))

    @unittest.skipUnless(
        all(importlib.util.find_spec(mod) for mod in
            ("numpy", "pandas", "matplotlib", "seaborn", "bs4", "requests", "jinja2")),
        "Install the pinned reference requirements to verify local declarations",
    )
    def test_extension_and_inherited_arguments(self):
        from data import api_inventory as api

        errors = api.pandas.errors
        self.assertEqual(errors.OptionError("invalid", name="k", obj=1).obj, 1)
        self.assertEqual(errors.NumExprClobberingError("invalid", name="k").name, "k")
        err = errors.DatabaseError(2, "missing", "src", None, "dest")
        self.assertEqual((err.errno, err.filename, err.filename2), (2, "src", "dest"))
        c_intp = api.numpy.ctypeslib.c_intp
        self.assertEqual((c_intp().value, c_intp(-3).value), (0, -3))
        with self.assertRaises(TypeError):
            c_intp(1, 2)
        day, quarter = api.pandas.tseries.offsets.Day, api.pandas.tseries.offsets.QuarterEnd
        self.assertEqual(day(), day(n=1, normalize=False))
        with self.assertRaises(ValueError):
            day(normalize=True)
        self.assertEqual(quarter(), quarter(n=1, normalize=False, startingMonth=None))
        self.assertEqual(quarter().startingMonth, 3)
        self.assertEqual(quarter(2, True, 4).startingMonth, 4)
        jar = api.requests.cookies.RequestsCookieJar()
        with self.assertRaises(KeyError):
            jar.pop("missing")
        self.assertIsNone(jar.pop(key="missing", default=None))
        jar["present"] = "value"
        self.assertEqual(jar.pop("present"), "value")
        self.assertNotIn("present", jar)
        mpl = api.matplotlib
        self.assertEqual(mpl.units.Registry([("key", 1)]), {"key": 1})
        self.assertEqual(mpl._afm.FontMetricsHeader(FontName="abc"), {"FontName": "abc"})
        font = mpl.ft2font.FT2Font(str(api.Path(mpl.get_data_path()) / "fonts/ttf/DejaVuSans.ttf"))
        glyph = font.load_char(65)
        image = api.numpy.zeros((48, 48), dtype=api.numpy.uint8)
        font.draw_glyph_to_bitmap(image, 1, 1, glyph, antialiased=True)
        self.assertTrue(image.any())
        with self.assertRaises(TypeError):
            font.draw_glyph_to_bitmap(image, 1, 1, glyph, False)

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
