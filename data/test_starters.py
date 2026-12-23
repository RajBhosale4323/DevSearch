"""Contract for the starter catalogue and the survey selection, no network needed."""
import json
import unittest
from pathlib import Path

from data.build_catalogue import PUBLIC, STARTERS, TOPICS, https_source
from data.documentation import make_rows
from data.recipes import attach
from data.starters import generate, sync_starters
from tempfile import TemporaryDirectory

HERE = Path(__file__).with_name('starters')


class StarterTests(unittest.TestCase):
    def test_named_technologies_are_covered(self):
        index = json.loads((PUBLIC / 'index.json').read_bytes())['languages']
        topics = {topic['id'] for topic in index}
        selection = json.loads((HERE / 'selection.json').read_bytes())
        self.assertEqual({key: len(group) for key, group in selection.items()}, {
            'languages': 19, 'web-framework': 23, 'databases': 14, 'cloud-plat': 41, 'code-test': 22,
        })
        selected = {slug for group in selection.values() for value in group.values() for slug in value.split('+')}
        self.assertFalse(selected - topics, sorted(selected - topics))
        self.assertTrue({'scikit-learn', 'pytorch', 'tensorflow', 'git', 'github', 'tailwindcss',
                         'reactrouter', 'redux', 'axios', 'zod'} <= topics)

    def test_starter_sources_match_compiled_topics(self):
        reserved = {'login', 'register', 'study', 'profile', 'settings', 'languages', 'tools',
                    'developer-tools', 'verify_otp', 'change-password', 'forgot-password', 'reset-password'}
        self.assertEqual(len(TOPICS), len(set(TOPICS)))
        self.assertFalse(set(TOPICS) & reserved)
        sections = {'Libraries', 'Data & ML', 'Web', 'Languages', 'Tools', 'Databases'}
        for key, expected in generate(STARTERS, attach, make_rows):
            with self.subTest(topic=key):
                data = json.loads((PUBLIC / 'languages' / f'{key}.json').read_bytes())
                self.assertEqual(data, expected)
                meta, rows = data['language'], data['results']
                self.assertEqual(meta['coverage_status'], 'selected-recipes')
                self.assertTrue(meta['folder'] and meta['sections'] and set(meta['sections']) <= sections)
                self.assertTrue(https_source(meta['docs_url']))
                self.assertEqual(len(rows), meta['recipe_count'] + meta['directory_count'])
                self.assertEqual(len({r['id'] for r in rows}), len(rows))
                cards = [r for r in rows if r['record_type'] == 'recipe']
                self.assertEqual(len(cards), meta['recipe_count'])
                self.assertGreaterEqual(len(cards), 3)
                titles = {r['title'].casefold() for r in cards}
                for row in rows:
                    self.assertTrue(https_source(row['doc_link']))
                    self.assertEqual(row['technology_id'], key)
                    if row['record_type'] == 'documentation':
                        self.assertNotIn(row['title'].casefold(), titles)
                        self.assertNotIn('example', row)
                    else:
                        self.assertEqual(row['record_type'], 'recipe')
                        self.assertTrue(row['description'].strip() and row['example'].strip() and row['syntax'].strip())
                        self.assertNotEqual(row['example'], row['syntax'])
                        self.assertGreaterEqual(len(set(row['search_phrases'])), 4)

    def test_read_only_check_rejects_missing_starter_without_writing(self):
        with TemporaryDirectory() as folder:
            with self.assertRaisesRegex(SystemExit, 'Stale starter'):
                sync_starters(Path(folder), STARTERS, attach, make_rows, check=True)
            self.assertEqual(list(Path(folder).iterdir()), [])
