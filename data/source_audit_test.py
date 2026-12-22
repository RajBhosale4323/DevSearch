"""Negative controls for source_audit. No caches or catalogue writes."""

import unittest

from source_audit import compare, fingerprint, grammar_records, parameters


class AuditTests(unittest.TestCase):
    def test_source_identity_and_body(self):
        files = {"go": b'<pre class="ebnf"><a id="digit">digit</a> = "0" .</pre>'}
        expected = {i: (n, s) for i, n, s in grammar_records("go", files)}
        (key,) = expected
        row = {"id": key, "title": "digit", "syntax": 'digit → "0" .'}

        def check(rows):
            return compare("go", rows, expected, files)

        self.assertFalse(check([row])["mismatch"])
        self.assertEqual(check([row | {"syntax": 'digit → "1" .'}])["mismatch"], [key])
        changed = check([row | {"id": "replacement"}])
        self.assertEqual(changed["missing"], [key])
        self.assertEqual(changed["extra"], ["replacement"])
        with self.assertRaises(ValueError):
            check([row, row])
        self.assertNotEqual(fingerprint(files), fingerprint({"go": files["go"] + b" "}))

    def test_subscript_is_not_an_identifier_suffix(self):
        files = {
            "rust": (
                '<p><span id="grammar-summary-X"><a href="#railroad-X">X</a>'
                '</span> → Token<sub class="grammar-text">except $</sub></p>'
            ).encode()
        }
        (record,) = grammar_records("rust", files)
        self.assertEqual(record[2], "X → Token except $")

    def test_parameter_modes(self):
        self.assertEqual(
            parameters("mod.f", "mod.f(a, /, b=1, *, c, **kw)"),
            [
                ["a", "POSITIONAL_ONLY", False],
                ["b", "POSITIONAL_OR_KEYWORD", True],
                ["c", "KEYWORD_ONLY", False],
                ["kw", "VAR_KEYWORD", False],
            ],
        )
        self.assertIsNone(parameters("f", "f(a=<deprecated>)"))


if __name__ == "__main__":
    unittest.main()
