"""Original starter recipes, with optional directories of official API names.

These are selected usage examples, never version-pinned syntax inventories.
"""
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

from .directories import DIRECTORY, SOURCES

HERE = Path(__file__).resolve().parent
GROUPS = {
    'languages': ('More languages', ['Languages']),
    'shell': ('Shell scripting', ['Languages', 'Tools']),
    'formats': ('Formats & patterns', ['Languages', 'Web']),
    'libraries': ('JavaScript & UI libraries', ['Libraries', 'Web']),
    'frameworks': ('Web & app frameworks', ['Libraries', 'Web']),
    'backend': ('Server frameworks & APIs', ['Libraries', 'Web']),
    'databases': ('Databases & storage', ['Databases']),
    'ml': ('Data science & AI', ['Libraries', 'Data & ML']),
    'cli': ('Developer tools', ['Tools']),
    'build': ('Build & package managers', ['Tools']),
    'testing': ('Testing & quality', ['Tools']),
    'cloud': ('Cloud & containers', ['Tools']),
}


def valid_source(url):
    parts = urlsplit(url)
    return parts.scheme == 'https' and parts.hostname and not parts.username


def read_topics():
    result = {}
    git_basics = json.loads((HERE / 'git_basics.json').read_bytes())
    for group, (folder, sections) in GROUPS.items():
        data = json.loads((HERE / f'{group}.json').read_bytes())
        for key, topic in data.items():
            if key in result or not re.fullmatch('[a-z0-9-]+', key):
                raise ValueError(f'Invalid or duplicate starter topic: {key}')
            if not valid_source(topic['docs']) or not topic['aliases'] or len(topic['cards']) < 3:
                raise ValueError(f'Incomplete starter: {key}')
            # Git commands for GitHub workflows are not GitHub CLI (gh) subcommands.
            if key in {'git', 'github'}:
                topic['cards'] = git_basics + topic['cards']
            result[key] = dict(topic, folder=folder, sections=topic.get('sections', sections))
    return result


def recipes(key, topic):
    seen = set()
    for card in topic['cards']:
        slug, title = card['id'], card['title']
        url = card.get('source', topic['docs'])
        if not re.fullmatch('[a-z0-9-]+', slug) or title.casefold() in seen or not valid_source(url):
            raise ValueError(f'Invalid starter card in {key}: {slug}')
        seen.add(title.casefold())
        yield dict(id=f'{key}:recipe:{slug}', technology_id=key, title=title,
                   syntax=card['syntax'], description=card['detail'], example=card['example'],
                   tags=[key, 'recipe'], search_phrases=card['queries'],
                   category=topic['folder'], record_type='recipe', difficulty=card.get('difficulty', 'beginner'),
                   doc_link=url, source_kind='editorial-recipe')


def generate(topics, attach, make_rows):
    directories = json.loads(DIRECTORY.read_bytes())
    if set(directories) != set(SOURCES) or not set(directories) <= topics.keys():
        raise ValueError('Starter directory or topic is missing')
    for key, topic in topics.items():
        meta = dict(id=key, name=topic['name'], aliases=topic['aliases'], docs_url=topic['docs'],
                    folder=topic['folder'], sections=topic['sections'], version_label='Starter guide',
                    scope_note=topic['about'], coverage_status='selected-recipes')
        rows = list(recipes(key, topic))
        if key in directories:
            source = directories[key]
            if source['url'] != SOURCES[key]:
                raise ValueError(f'Unexpected directory URL for {key}')
            meta['source_snapshot'] = source['digest']
            rows.extend(make_rows(key, source, topic['name']))
        payload = dict(language=meta, results=[])
        attach(payload, rows)
        yield key, payload


def sync_starters(public, topics, attach, make_rows, *, check):
    for key, payload in generate(topics, attach, make_rows):
        path = public / 'languages' / f'{key}.json'
        text = json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n'
        if not path.exists() or path.read_text() != text:
            if check:
                raise SystemExit(f'Stale starter: {key}')
            path.write_text(text)
