"""Offline contract and coverage checks; only Python's standard library required."""
from hashlib import sha256
import json
from pathlib import Path
import re
import unittest
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1]/'client/public/data/languages'
REPORT = json.loads((HERE/'coverage.json').read_bytes())['languages']
# Reviewed source occurrences, distinct names and search probes. Raw counts include
# repeated recaps (Java, C++) and separate alternatives (Swift).
EXPECTED = {
    'c': (201, 201, 'va-opt-replacement', '__VA_OPT__'),
    'cpp': (418, 412, 'template-declaration', 'template-head'),
    'csharp': (514, 514, 'switch_expression', 'switch_expression_arms'),
    'java': (341, 326, 'RecordDeclaration', 'record'),
    'go': (166, 166, 'ShortVarDecl', ':='),
    'rust': (343, 343, 'MatchExpression', 'Scrutinee'),
    'kotlin': (353, 353, 'whenExpression', 'whenEntry'),
    'swift': (635, 399, 'default-argument-clause', 'expression'),
    'php': (177, 177, 'match', 'match_arm_list'),
    'ruby': (237, 237, 'k_def', "'def'"),
}


class IndexTests(unittest.TestCase):
    def test_contract(self):
        self.assertEqual(set(EXPECTED), set(REPORT))
        seen = set()
        for k, (occurrences, count, probe, token) in EXPECTED.items():
            with self.subTest(k=k):
                d = json.loads((DATA/(k+'.json')).read_bytes())
                lang, rows, report = d['language'], d['results'], REPORT[k]
                self.assertEqual(lang['id'], k)
                self.assertEqual(lang['coverage_status'], 'partial-grammar-index')
                self.assertEqual(lang['version'], report['version'])
                self.assertEqual(d['documentation_version'], lang['version'])
                self.assertEqual(d['source_manifest']['sha256'], report['sha256'])
                self.assertEqual(len(rows), lang['count'])
                self.assertEqual(count + lang['recipe_count'] + lang['directory_count'], len(rows))
                rows = [row for row in rows if row['record_type'] == 'grammar_rule']
                self.assertEqual({count}, {len(rows), report['indexed'], report['distinct_names']})
                self.assertEqual(report['source_occurrences'], occurrences)
                self.assertEqual(sum(v['occurrences'] for v in report['rules'].values()), occurrences)
                self.assertEqual({r['title'] for r in rows}, set(report['rules']))
                self.assertEqual(sum(bool(r['example']) for r in rows), report['examples'])
                self.assertEqual(report['without_examples'], count-report['examples'])
                self.assertIn(token, next(r['syntax'] for r in rows if r['title']==probe))
                for r in rows:
                    item = report['rules'][r['title']]
                    self.assertNotIn(r['id'], seen)
                    seen.add(r['id'])
                    self.assertRegex(r['id'], r'^[a-z0-9-]+$')
                    self.assertEqual(item['id'], r['id'])
                    self.assertEqual(item['syntax_sha256'], sha256(r['syntax'].encode()).hexdigest())
                    self.assertEqual(item['example'], bool(r['example']))
                    self.assertEqual(r['technology_id'], k)
                    self.assertIn(k, r['tags'])
                    self.assertTrue(r['description'].strip())
                    self.assertEqual(r['source_version'], lang['version'])
                    self.assertEqual({r[p] for p in ('doc_url','docs_url','doc_link','source_url')}, {r['docs_url']})
                    self.assertTrue(urlparse(r['docs_url']).hostname)
                    self.assertEqual(urlparse(r['docs_url']).scheme, 'https')
                    self.assertIn(r['syntax'].lower(), r['search_text'])
                    self.assertIn(r['example'].lower(), r['search_text'])
                    self.assertTrue(r['syntax'].startswith(r['title']+' → '))
                    self.assertEqual(r['syntax'].count('→'), 1)
                    self.assertNotRegex(r['syntax'], r'\$\$|%%|@section|\[-6ex\]|\ufffd|%rule ')


if __name__ == '__main__':
    unittest.main()
