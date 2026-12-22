"""Build deterministic DevSearch grammar indexes and per-production checklists."""
import argparse
from collections import defaultdict
from datetime import datetime, timezone
from hashlib import sha256
import json
import re
from fetch import CACHE, HERE, URLS
from grammar import github, rules, text

OUT = HERE.parents[1]/'client/public/data/languages'
LOCK = HERE/'coverage.json'
META = {
    'c': ('C', 'C23 draft N3096', [], 'WG14 N3096, Annex A (PDF pages 475–489)',
          'PDF line wraps and optional subscripts are normalized. Not the published ISO text.'),
    'cpp': ('C++', 'working draft 52a6c452fec2', ['c++', 'cxx'], 'WG21 working draft, Annex A (eel.is rendering)',
            'Not a published standard. Keyword tables and prose constraints outside the BNF are not indexed.'),
    'csharp': ('C#', '8.0 draft-v8', ['c#', 'cs'], 'dotnet/csharpstandard Annex A ANTLR blocks',
               'Includes lexer fragments and unsafe productions; later feature proposals are not included.'),
    'java': ('Java', 'SE 25', [], 'Oracle JLS chapters 3 and 19',
             'Excludes preview specifications and semantic constraints from other chapters.'),
    'go': ('Go', '1.27', ['golang'], 'Go specification, EBNF blocks',
           'Semicolon insertion, operator precedence tables and prose restrictions are not separate entries.'),
    'rust': ('Rust', '1.95.0', ['rs'], 'Rust Reference grammar summary',
             'Does not distinguish edition-specific behavior, railroad annotations or macro expansion constraints.'),
    'kotlin': ('Kotlin', '1.9-rfc+0.1', ['kt'], 'Kotlin language specification, Syntax and grammar',
               'Not the current compiler grammar. Platform-specific extensions and prose constraints excluded.'),
    'swift': ('Swift', '6.4 beta', [], 'The Swift Programming Language, Summary of the Grammar',
              'Beta documentation snapshot, not a release guarantee. Compiler-only productions excluded.'),
    'php': ('PHP', '8.5.0', [], 'PHP Group, Zend parser grammar',
            'Implementation rules include parser helpers; actions, precedence declarations and scanner excluded.'),
    'ruby': ('Ruby', '3.4.0', ['rb'], 'Ruby project, parse.y including %rule helpers',
             'Implementation rules, not Prism. Excludes lexer, action code and parser generator expansion.'),
}
STATUS = 'partial-grammar-index'
EXAMPLES = json.loads((HERE/'examples.json').read_text())


def digest(data):
    return sha256(data).hexdigest()


def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2)+'\n').encode()


def make(k, stamp):
    name, ver, aliases, source, gap = META[k]
    pages = {key: url for key, url in URLS.items() if key.split('-')[0] == k}
    hashes = {url: digest((CACHE/key).read_bytes()) for key, url in pages.items()}
    base = github(k) if k in ('php', 'ruby', 'csharp') else URLS[k]
    if k == 'swift':
        base = base.replace('/data/', '/').removesuffix('.json')+'/'
    groups = defaultdict(list)
    for title, rhs, url in rules(k):
        if not title or not rhs or not url.startswith('https://') or '→' in rhs:
            raise ValueError((k, title, rhs))
        groups[title].append((rhs, url))
    if unknown := set(EXAMPLES[k])-groups.keys():
        raise ValueError(unknown)
    # Reverse references give navigation context even for nonterminals without examples.
    parents = defaultdict(set)
    for title, rows in groups.items():
        for body, _ in rows:
            for token in re.findall(r'[\w-]+', re.sub(r'''`[^`]*`|'[^']*'|"[^"]*"''', ' ', body)):
                if token in groups and token != title:
                    parents[token].add(title)
    results, checklist = [], {}
    for title, rows in sorted(groups.items()):
        url = rows[0][1]
        variants = list(dict.fromkeys(body for body, _ in rows))
        syntax = title+' → '+'\n  | '.join(variants)
        words = re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', title).replace('-', ' ').replace('_', ' ').lower()
        stem = re.sub('[^a-z0-9]+', '-', title.lower()).strip('-')
        rid = k+'-grammar-'+stem+'-'+digest(title.encode())[:8]
        uses = sorted(parents[title])[:4]
        about = f'{name} grammar for {words}.'
        if uses:
            about += ' Referenced by '+', '.join(uses)+'.'
        desc, example = EXAMPLES[k].get(title, (about, ''))
        tags = list(dict.fromkeys([k, 'syntax', 'grammar', *aliases, title.lower(), *words.split()]))
        search = ' '.join([name, title, words, syntax, desc, example, *tags]).lower()
        results.append(dict(id=rid, technology_id=k, title=title, syntax=syntax,
            description=desc, example=example, output=None, returns=None, difficulty='intermediate',
            tags=tags, doc_link=url, doc_url=url, docs_url=url, parameters=[], alternatives=[],
            related_syntax=[], search_text=search, record_type='grammar_rule', category='Grammar rule',
            source_kind='implementation-grammar' if k in ('ruby','php') else 'specification-grammar',
            source_version=ver, version_notes=[], version_compatibility=ver, active_in_version=ver,
            introduced_in=None, removed_in=None, source_url=url,
            provenance=f'{source}: {title}.', limitations='Normalized grammar, not executable code. '+gap))
        checklist[title] = dict(id=rid, occurrences=len(rows), distinct_forms=len(variants),
                                example=bool(example), syntax_sha256=digest(syntax.encode()))
    snapshot = digest(encode(hashes))[:20]
    count = len(results)
    note = f'{name} {ver}: {source}. Named grammar rules only. {gap} Examples are selective; library APIs excluded.'
    language = dict(id=k, name=name, version=ver, docs_url=base, docs_home=base, scope_note=note,
                    coverage_status=STATUS, source_snapshot=f'{k}-sha256:{snapshot}', aliases=aliases, count=count)
    manifest = dict(documentation_version=ver, documentation_root=base, attribution=source,
                    source_pages=list(hashes), sha256=hashes)
    payload = dict(version=digest(encode([language, results]))[:20], generated_at=stamp,
                   documentation_version=ver, source_manifest=manifest, language=language, results=results)
    report = dict(version=ver, coverage_status=STATUS, source=source, sha256=hashes,
                  source_occurrences=sum(map(len, groups.values())), distinct_names=len(groups),
                  indexed=count, examples=len(EXAMPLES[k]), without_examples=count-len(EXAMPLES[k]),
                  scope_note=note, rules=checklist)
    return payload, report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--refresh', action='store_true', help='accept newly reviewed source snapshots')
    parser.add_argument('--check', action='store_true', help='compare files without writing')
    args = parser.parse_args()
    if args.refresh and args.check:
        parser.error('choose either --check or --refresh')
    for key, marker in [('go', 'Language version go1.27'), ('cpp','52a6c452fec27a8cc09f6930961ef26517006828'),
                        ('kotlin','1.9-rfc+0.1'), ('swift-version','6.4 beta')]:
        if marker not in text(key):
            raise ValueError(f'{key}: review upstream version')
    stamp = datetime.now(timezone.utc).isoformat() if args.refresh else json.loads(LOCK.read_bytes())['generated_at']
    report: dict = dict(generated_at=stamp, unit='Distinct named productions in selected sources; not language completeness.', languages={})
    import sys
    sys.path.insert(0, str(HERE.parent))
    from recipes import attach, supplements
    extras = supplements()
    phrases = json.loads((HERE/'search_phrases.json').read_bytes())
    files = {}
    for k in META:
        payload, summary = make(k, stamp)
        report['languages'][k] = summary
        for row in payload['results']:
            if row['id'] in phrases:
                row['search_phrases'] = phrases[row['id']]
        if k in extras:
            attach(payload, extras[k])
        files[OUT/(k+'.json')] = encode(payload)
        print(k, summary['source_occurrences'], 'occurrences;', summary['indexed'], 'rules')
    if args.refresh:
        files[LOCK] = encode(report)
    elif LOCK.read_bytes() != encode(report):
        raise ValueError('Coverage or upstream content changed; review before --refresh')
    for path, content in files.items():
        if args.check:
            if path.read_bytes() != content:
                raise ValueError(f'Out of date: {path}')
        else:
            path.write_bytes(content)


if __name__ == '__main__':
    main()
