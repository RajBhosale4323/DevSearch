"""The build needs no third-party packages. Exercise examples when bs4 is installed."""
import contextlib
import importlib.util
import io
import unittest

if __package__:
    from .soup_cards import cards
else:
    from soup_cards import cards


class SoupCardsTest(unittest.TestCase):
    def test_offline_recipes(self):
        rows = cards()
        self.assertEqual(rows, cards())
        self.assertEqual(len(rows), len({row['id'] for row in rows}))
        self.assertTrue({'BeautifulSoup', 'find', 'find_all', 'select', 'select_one', 'get_text'}
                        <= {row['title'] for row in rows})
        for row in rows:
            with self.subTest(card=row['id']):
                self.assertTrue(row['id'].startswith('web-scraping:recipe:soup-'))
                self.assertEqual(row['technology_id'], 'web-scraping')
                self.assertEqual(row['record_type'], 'recipe')
                self.assertNotIn('signature_status', row)
                self.assertTrue(row['search_phrases'])
                self.assertTrue(row['source_url'].startswith('https://www.crummy.com/software/BeautifulSoup/bs4/doc/#'))
                compile(row['example'], row['id'], 'exec')

    @unittest.skipUnless(importlib.util.find_spec('bs4'), 'optional beautifulsoup4 not installed')
    def test_standalone_examples(self):
        expected = {
            'BeautifulSoup': 'Field notes', 'SoupStrainer': 'Keep', 'find': '<p id="intro">Start</p>',
            'find_all': '/a\n/b', 'select': "['Ada', 'Bo']", 'select_one': '<p class="new item">Pen</p>',
            'get_text': 'Red kite', 'Guard a missing tag': 'Untitled', 'recursive=False': '1',
            'find_next_sibling': 'A C', 'decompose': 'Map', 'unwrap': '<p> Red kite </p>',
        }
        for row in cards():
            with self.subTest(card=row['id']):
                with contextlib.redirect_stdout(io.StringIO()) as output:
                    exec(row['example'], {})
                actual = output.getvalue().strip()
                self.assertTrue(actual)
                if row['title'] in expected:
                    self.assertEqual(actual, expected[row['title']])
