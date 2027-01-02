"""Generate versioned search indexes. Requires requests, beautifulsoup4, lxml."""
from pathlib import Path
from urllib.parse import urljoin
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from bs4 import BeautifulSoup
import json, requests, re, tempfile, sys, datetime, time

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'client/public/data/languages'
CACHE = Path(tempfile.gettempdir()) / 'devsearch-webref'
CACHE.mkdir(exist_ok=True)
JS = 'https://tc39.es/ecma262/2026/'
HTML = 'https://html.spec.whatwg.org/multipage/indices.html'
REACT = 'https://react.dev/reference/react'
EXP = 'https://expressjs.com/en/5x/api/'
TS = 'https://www.typescriptlang.org/docs/handbook/intro.html'
NODE = 'https://nodejs.org/docs/v26.12.1/api/all.html'
SQL = 'https://www.postgresql.org/docs/18/sql-commands.html'

def digest(data):
    return sha256(data).hexdigest()

def fetch(url):
    dest = CACHE / digest(url.encode())
    if not dest.exists():
        for delay in (0, 1, 3):
            time.sleep(delay)
            r = requests.get(url, timeout=60)
            if r.ok:
                break
        r.raise_for_status()
        dest.write_bytes(r.content)
    return dest.read_bytes()

def soup(url):
    return BeautifulSoup(fetch(url).decode(), 'lxml')

def text(tag):
    return ' '.join(tag.get_text().split()) if tag else ''

def parallel(fn, urls):
    with ThreadPoolExecutor(8) as pool:
        return list(pool.map(fn, urls))
CSS = 'https://registry.npmjs.org/@webref/css/-/css-8.8.4.tgz'
TSC = 'https://registry.npmjs.org/typescript/-/typescript-6.0.3.tgz'

def pages(url):
    paths = [a['href'] for a in soup(url).select('a[href]')]
    if url == TS:
        paths = [x for x in paths if x.startswith('/docs/handbook/')]
        paths = paths[:paths.index('/docs/handbook/content-mappers/introduction.html')] + ['/docs/handbook/release-notes/typescript-6-0.html']
    elif url == REACT:
        paths = [x for x in paths if x.startswith('/reference/') and '#' not in x]
    elif url == SQL:
        paths = [a['href'] for a in soup(url).select('.refentrytitle a')]
    elif url == EXP:
        paths = [x for x in paths if re.fullmatch('/en/5x/api/[^/]+/', x)]
    return list(dict.fromkeys(urljoin(url, x) for x in paths))

import io, tarfile
from collections import Counter
from lxml import html as dom


def clean(s):
    return ' '.join(s.split())

def slug(s):
    return re.sub('[^a-z0-9]+', '-', s.lower()).strip('-')

def snippet(s, limit=300):
    if len(s) <= limit:
        return s
    return s[:limit].rsplit(' ', 1)[0] + '…'

def package(url, name, expected):
    data = fetch(url)
    assert digest(data) == expected
    with tarfile.open(fileobj=io.BytesIO(data)) as tar:
        return tar.extractfile('package/' + name).read().decode()

class Index:
    def __init__(self, key, name, aliases, version, root, scope, gaps):
        self.key, self.name, self.aliases = key, name, aliases
        self.version, self.root, self.scope, self.gaps = version, root, scope, gaps
        self.urls, self.results = {root}, {}

    def put(self, kind, title, syntax, desc, url, example='', tags=(), identity=''):
        title, desc = clean(title), clean(desc)
        assert title and syntax.strip() and desc and url.startswith('https://'), (title,syntax,desc,url)
        # Keep the original bookmark namespace across ECMAScript editions.
        stable = url.replace(JS, 'https://tc39.es/ecma262/2025/', 1) if self.key == 'javascript' else url
        ident = digest((kind + '|' + stable + '|' + identity).encode())[:12]
        rid = f'{self.key}-{slug(kind)}-{slug(title)[:55]}-{ident}'
        assert rid not in self.results, rid
        tags = list(dict.fromkeys(filter(None, map(slug, [self.key,kind,*tags]))))
        version = self.version
        self.results[rid] = dict(id=rid, technology_id=self.key, title=title, syntax=syntax.strip(),
            description=desc, example=example.strip(), output=None, returns=None, difficulty='intermediate',
            tags=tags, doc_link=url, doc_url=url, docs_url=url, parameters=[], alternatives=[], related_syntax=[],
            search_text=clean(' '.join([title,syntax,desc,*tags])).lower(), record_type=slug(kind).replace('-','_'),
            category=kind, source_kind='official-documentation', source_version=version, version_notes=[],
            version_compatibility=version, active_in_version=version, introduced_in=None, removed_in=None,
            source_url=url, provenance=f'{self.name} {version} · {kind} · {title}',
            limitations='Documentation inventory, not a guarantee of runtime support. Examples may require context.')

    def save(self):
        rows = sorted(self.results.values(),key=lambda r:r['id'])
        sources = {u:digest(fetch(u)) for u in sorted(self.urls)}
        fingerprint = digest(json.dumps(sources).encode())[:20]
        version = self.version
        manifest = dict(documentation_version=version, documentation_root=self.root,
            attribution=self.scope, source_pages=list(sources), source_sha256=sources,
            counts=dict(Counter(r['category'] for r in rows)), limitations=self.gaps)
        language = dict(id=self.key,name=self.name,docs_url=self.root,docs_home=self.root,scope_note=self.scope+' '+self.gaps,
            coverage_status='versioned-official-reference-index', version=version, source_snapshot=f'{self.key}-sha256:{fingerprint}',
            aliases=self.aliases,count=len(rows))
        data = dict(version=digest(json.dumps(rows).encode())[:20],generated_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
            documentation_version=version,source_manifest=manifest,language=language,results=rows)
        target = OUT / (self.key+'.json')
        target.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
        print(self.key,len(rows),manifest['counts'],sum(bool(r['example']) for r in rows),flush=True)

def css():
    source = json.loads(package(CSS,'css.json','2d330985efc64c2d5fd38086cbcfce38e9ced3b1d95a2567edb26d0dabe467de'))
    idx = Index('css','CSS',['css3'],'@webref/css 8.8.4','https://www.w3.org/Style/CSS/',
        'W3C WebRef CSS 8.8.4 properties, selectors, at-rules, descriptors, functions and types.',
        'Includes drafts and aliases. No browser support matrix or separate extension records.')
    idx.urls = {CSS}
    examples = {'display':'display: grid;', 'color':'color: #134;', 'margin':'margin: 0 auto;', 'padding':'padding: 1rem;',
        'background-color':'background-color: navy;', 'grid-template-columns':'grid-template-columns: repeat(3, 1fr);',
        'flex':'flex: 1 0 auto;', 'width':'width: 50%;','@media':'@media (width < 40rem) { main { padding: 0; } }',
        'calc()':'width: calc(100% - 2rem);',':hover':'a:hover { color: red; }'}
    source['descriptors'] = [d for rule in source['atrules'] for d in rule['descriptors']]
    for group, kind in zip(('properties','atrules','functions','selectors','types','descriptors'),('Property','At-rule','Function','Selector','Value type','Descriptor')):
        for item in source[group]:
            name = item['name']
            context = str(item.get('for',''))
            title = ('<'+name+'>' if group=='types' else name)
            grammar = item.get('syntax','')
            syntax = title
            if group in ('properties','descriptors'):
                syntax = name + ': ' + (grammar or '<value>') + ';'
            elif grammar:
                syntax = grammar if grammar.startswith(title) else title+' = '+grammar
            facts = [f'{k}: {item[k]}.' for k in ('initial','inherited','appliesTo','legacyAliasOf','for') if k in item]
            spec = item['href'].split('/')[3]
            desc = ' '.join(facts) or snippet(item.get('prose','')) or f'{kind} defined by {spec}. See the formal CSS grammar for accepted values.'
            idx.put(kind,title,syntax,desc,item['href'],examples.get(title,'') if group!='descriptors' else '',[spec,context],title+context)
    return idx

def html():
    d = soup(HTML)
    date = re.search(r'Last Updated (\d+ \w+ \d{4})',text(d))[1]
    idx = Index('html','HTML',['html5'],'Living Standard '+date,HTML,
        'WHATWG HTML index: conforming elements, attributes by target, handler attributes and events.',
        'Excludes obsolete markup, DOM interface members, HTTP and MIME inventories.')
    elements,_,attrs,handlers,_,events = d.select('table')
    void = set('area base br col embed hr img input link meta source track wbr'.split())
    examples = {'a':'<a href="/">Home</a>', 'img':'<img src="photo.jpg" alt="A lake">','button':'<button type="button">Save</button>',
        'input':'<input type="email" name="email">','div':'<div class="card">News</div>', 'p':'<p>Hello</p>', 'form':'<form method="post"><button>Send</button></form>'}
    for tr in elements.select('tbody tr'):
        cells = [text(x) for x in tr.select('td')]
        for a in tr.th.select('a'):
            name = text(a)
            tag = 'my-element' if name.startswith('autonomous') else name.split()[-1]
            syntax = '<'+tag+'>' + ('' if tag in void else '…</'+tag+'>')
            idx.put('Element',name,syntax,f'{cells[0]}. Content: {cells[3]}. Interface: {cells[-1]}.',urljoin(HTML,a['href']),examples.get(tag,''),[name,'tag'])
    for table,kind in ((attrs,'Attribute'),(handlers,'Event handler')):
        for tr in table.select('tbody tr'):
            name = text(tr.th)
            targets,desc,value = tr.select('td')
            for a in targets.select('a'):
                target = text(a)
                syntax = name if 'boolean attribute' in text(value).lower() else name+'="…"'
                idx.put(kind,name+' ('+target+')',syntax,f'{text(desc)}. Applies to {target}. Value: {text(value)}.',urljoin(HTML,a['href']),tags=[name,target],identity=name+target+text(targets))
    for tr in events.select('tbody tr'):
        event,interface,target,desc = tr.select('td')
        a = event.select_one('dfn[id],a[href]')
        name = text(a)
        idx.put('Event',name,f'target.addEventListener("{name}", handler)',text(desc)+'. Targets: '+text(target),urljoin(HTML,a.get('href') or '#'+a['id']),tags=[text(interface)])
    page = urljoin(HTML,'dom.html')
    idx.urls.add(page)
    assert 'id=attr-data-*' in fetch(page).decode() or soup(page).find(id='attr-data-*')
    idx.put('Attribute','data-* (HTML elements)','data-name="value"','Custom data associated with an element, accessible via its dataset property.',page+'#attr-data-*','<article data-id="42"></article>')
    return idx

def javascript():
    idx = Index('javascript','JavaScript',['js','ecmascript','es2026','es2025'],'ECMAScript 2026 + WHATWG snapshot 2026-12-29',JS,
        'Ecma International ECMA-262 17th edition: numbered clause and annex headings, addressable grammar productions, reserved words and punctuators.',
        'Includes specification internals and legacy annexes. Not a separate entry for every algorithm step or table row; Intl and host APIs excluded except three supplementary WHATWG browser APIs.')
    doc = dom.fromstring(fetch(JS).decode())
    examples = {'ArrowFunction':'x => x * 2', 'IfStatement':'if (ready) start();','ForOfStatement':'for (const item of items) visit(item);',
        'VariableStatement':'var total = 0;', 'LexicalDeclaration':'const count = 3;',
        'TryStatement':'try { parse(); } catch (err) { report(err); }',
        'Optional Chains':'user?.address?.city'}
    for h in doc.xpath('//emu-clause[@id]/h1 | //emu-annex[@id]/h1'):
        parent = h.getparent()
        number = h.findtext('span') or ''
        title = clean(h.text_content()).removeprefix(number).strip()
        context = parent.getparent().find('h1')
        section = clean(context.text_content()) if context is not None else 'ECMA-262'
        paras = parent.xpath('./p | ./emu-note/div/p')
        desc = snippet(clean(paras[0].text_content())) if paras else f'{title} in {section}, ECMAScript §{number}.'
        signature = title.replace(' ( ', '(').replace(' )', ')').replace(' ,', ',')
        name = signature.split('(')[0].strip()
        if '.prototype.' in name and '(' in signature:
            title = name + '()'
        idx.put('Specification clause',title,signature,desc,JS+'#'+parent.get('id'),examples.get(name,''),[section,name])
    for prod in doc.xpath('//emu-production[@id]'):
        name = prod.get('name')
        rules = [clean(' '.join(rhs.itertext())) for rhs in prod.findall('emu-rhs')]
        if 'oneof' in prod.attrib and prod.get('id') == f'prod-{name}' and name in (
            'AssignmentOperator', 'MultiplicativeOperator', 'SingleEscapeCharacter',
            'ZeroToThree', 'FourToSeven', 'NonOctalDecimalEscapeSequence',
            'DecimalDigit', 'NonZeroDigit', 'ExponentIndicator', 'BinaryDigit',
            'OctalDigit', 'NonOctalDigit', 'HexDigit',
        ):
            rules = ['one of ' + ' '.join(rules)]
        syntax = clean(prod.text_content()) if not rules else clean(prod.find('emu-nt').text_content())+' '+prod.findtext('emu-geq')+' '+' | '.join(rules)
        section = prod.xpath('ancestor::*[h1][1]/h1')[0]
        idx.put('Grammar production',name,syntax,f'Grammar alternatives for {name} in {clean(section.text_content())}.',JS+'#'+prod.get('id'),examples.get(name,''),[prod.get('type','syntax')])
        if name in ('ReservedWord','OptionalChainingPunctuator','OtherPunctuator','DivPunctuator','RightBracePunctuator'):
            for term in prod.xpath('.//emu-t'):
                token = term.text_content()
                kind = 'Reserved word' if name=='ReservedWord' else 'Punctuator'
                idx.put(kind,token,token,f'{kind} in ECMAScript lexical grammar ({name}).',JS+'#'+prod.get('id'),tags=[name],identity=token)
    # Match the full published signature before substituting a receiver call.
    calls = json.loads((HERE / 'js_calls.json').read_text())
    titles = {row['title'] for row in idx.results.values()}
    for row in idx.results.values():
        # Grammar lessons use the production anchor, never replace the published alternatives.
        grammar = row['record_type'] == 'grammar_production'
        key = row['source_url'].partition('#')[2] if grammar else row['syntax']
        # Identical titles (e.g. the function keyword and glossary entry)
        # need a single, explicit target independent of source order.
        if row['id'] in calls:
            key = row['id']
        if not grammar and row['record_type'] not in ('specification_clause', 'punctuator', 'reserved_word'):
            continue
        if key not in calls:
            continue
        call = calls.pop(key)
        # A glossary term may also be an old alias for another clause. Keep
        # those aliases searchable without routing grid tasks to both cards.
        if grammar and 'syntax' in call:
            raise ValueError(f'Cannot replace grammar for {key}')
        if 'task_phrases' in call:
            call['search_phrases'] = list(dict.fromkeys([*call['task_phrases'], *call.get('search_phrases', [])]))
        elif grammar:
            row['task_phrases'] = call['search_phrases']
        missing = set(call['related_syntax']) - titles
        if missing:
            raise ValueError(f'Unknown related JavaScript titles: {missing}')
        row.update(call)
        alias = slug(call['search_phrases'][0])
        if alias not in row['tags']:
            row['tags'].append(alias)
        row['search_text'] = clean(' '.join([row['title'], row['syntax'], row['description'],
                                            *row['tags'], *row['search_phrases']])).lower()
    if calls:
        raise ValueError(f'Unmatched JavaScript signatures: {list(calls)}')
    # Retain bookmarks even when an edition renames or reorganizes clauses.
    compat = json.loads((HERE / 'js_compat.json').read_text())
    for key, row in list(idx.results.items()):
        previous = compat['same_anchor'].get(row['source_url'].partition('#')[2])
        if previous and previous != key:
            assert previous not in idx.results
            row['id'] = previous
            idx.results[previous] = idx.results.pop(key)
    for row in compat['historical']:
        assert row['id'] not in idx.results
        idx.results[row['id']] = row
    idx.urls.add('https://tc39.es/ecma262/2025/')
    idx.gaps += ' Historical cards are labelled ES2025 archive and are not current clauses.'
    # Keep the previously searchable browser helpers separate from ECMA-262.
    for name,syntax,desc,url,example in [
        ('console.log()', 'console.log(...data)', 'Log values to the console.', 'https://console.spec.whatwg.org/#dom-console-log', 'console.log("Ready");'),
        ('fetch()', 'fetch(input, init?)', 'Request a resource and return a promise for its response.', 'https://fetch.spec.whatwg.org/#dom-global-fetch', 'const response = await fetch("/items");'),
        ('setTimeout()', 'setTimeout(handler, timeout, ...args)', 'Schedule a callback after a delay in milliseconds.', 'https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#dom-settimeout', 'setTimeout(() => console.log("Ready"), 500);')]:
        page,anchor = url.split('#')
        idx.urls.add(page)
        assert dom.fromstring(fetch(page).decode()).get_element_by_id(anchor) is not None
        idx.put('Browser API',name,syntax,desc,url,example,['whatwg','browser'])
    # Reviewed searches from the previous edition follow bookmarks, not renamed headings.
    phrases = json.loads((HERE / 'js_phrases.json').read_text())
    for key, terms in phrases.items():
        row = idx.results[key]
        row['search_phrases'] = list(dict.fromkeys([*row.get('search_phrases', []), *terms]))
    return idx

def nodejs():
    idx = Index('nodejs','Node.js',['node','node.js'],'26.12.1',NODE,
        'Node.js v26.12.1 API documentation, every permalink heading in all.html.',
        'Includes deprecated and experimental sections. Not all inline members, flags in tables, or npm packages are indexed separately.')
    doc = dom.fromstring(fetch(NODE).decode())
    assert idx.version in doc.find('head/title').text_content()
    module = ''
    for mark in doc.xpath('//a[@class="mark"]'):
        h = mark.getparent().getparent()
        title = clean(h.text_content()).removesuffix('#').strip()
        anchor = h.xpath('.//a/@id')[0]
        if h.tag == 'h2':
            module = title
        syntax = title
        desc, example = '', ''
        for sibling in h.itersiblings():
            if sibling.tag in ('section','h2','h3','h4','h5','h6'):
                break
            if sibling.tag=='p' and not desc:
                desc = snippet(clean(sibling.text_content()))
            if sibling.tag=='pre' and not example:
                code = ''.join(x.text_content() for x in sibling.xpath('./code')).strip()
                if len(code)<=1100:
                    example = code
        kind = 'Module section' if h.tag=='h2' else ('API' if h.find('code') is not None else 'Reference section')
        idx.put(kind,title,syntax,desc or f'{title} in the Node.js {module} reference.',NODE+'#'+anchor,example,[module,anchor.split('_')[0]])
    return idx

def article_pages(idx):
    root = idx.root
    urls = pages(root)
    idx.urls.update(urls)
    parallel(lambda url: len(fetch(url)),urls)
    for url in urls:
        doc = dom.fromstring(fetch(url).decode())
        article = doc.xpath('//*[@id="handbook-content"]' if root==TS else '//article')[0]
        section = ''
        entries = []
        for node in article.iter():
            if node.tag=='h1' or (node.tag in ('h2','h3','h4','h5','h6') and node.get('id')):
                title = clean(node.text_content()).strip(' #')
                if node.tag=='h2':
                    section = title
                entries.append(dict(title=title,anchor=node.get('id'),desc='',example='',args=[],section=section))
            elif entries:
                current = entries[-1]
                if node.tag=='p' and not current['desc'] and not node.xpath('ancestor::section[@class="signature"]'):
                    current['desc'] = snippet(clean(node.text_content()))
                if node.get('class')=='param__name' and not node.xpath('ancestor::*[contains(@class,"param__children")]'):
                    current['args'].append(clean(node.text_content()))
                if node.tag=='pre' and not current['example']:
                    lines = node.xpath('.//div[@class="line" or @class="ec-line" or starts-with(@class,"cm-line")]')
                    code = ('\n'.join(x.text_content() for x in lines) if lines else node.text_content()).strip()
                    if len(code)<=1000 and not re.search(r'\d{4}\b.*\d{4}\b|\bTry$|\bCannot find name',code):
                        current['example'] = code
        page = entries[0]['title']
        if root==EXP:
            for previous,current in zip(entries,entries[1:]):
                if current['title'] in ('Example','Examples') and not previous['example']:
                    previous['example'] = current['example']
        for i,r in enumerate(entries):
            title,example = r['title'],r['example']
            link = url + ('#'+r['anchor'] if r['anchor'] else '')
            kind = 'Reference page' if not i else 'Reference section'
            syntax = title
            if root==EXP:
                if r['args'] and title.endswith('()'):
                    syntax = title[:-2]+'('+', '.join(r['args'])+')'
                if '.' in title:
                    kind = 'API'
                if title=='Express Object':
                    syntax='const app = express()'
            elif root==REACT:
                if not i:
                    kind = 'React reference'
                    if example and len(example)<180:
                        syntax = example
                elif r['section']=='Reference' and '(' in title:
                    kind = 'API'
            elif root==TS:
                if example and len(example)<270:
                    syntax=example
                kind = 'Handbook section' if i else 'Handbook chapter'
            desc = r['desc'] or f'{title}: see {page} in the {idx.name} reference.'
            idx.put(kind,title,syntax,desc,link,example,[page,r['section'],url.rstrip('/').split('/')[-1]])
    return idx

def expressjs():
    return article_pages(Index('expressjs','Express.js',['express','express.js'],'5.x',EXP,
        'Express 5.x API: Express, Application, Request, Response and Router reference pages and anchored sections.',
        'Major-version documentation, not a patch release. Excludes guides and external middleware. Argument lists do not encode optionality.'))

def react():
    version = re.search(r'react@(\d+\.\d+)',text(soup(REACT)))[1]
    return article_pages(Index('react','React',['reactjs','react.js'],version,REACT,
        'React '+version+' reference navigation, including React DOM, compiler, lint rules, server components and legacy APIs.',
        'Rolling documentation includes Canary and experimental topics. Excludes Learn, blogs, and unlinked pages.'))

def typescript():
    idx = article_pages(Index('typescript','TypeScript',['ts'],'6.0.3',TS,
        'Microsoft TypeScript 6.0.3 compiler SyntaxKind enum plus the rolling Handbook core, reference, modules and 6.0 release notes.',
        'Handbook snapshot is not release-pinned. Includes internal tokens; excludes lib declarations, TSConfig catalog, other releases and integration guides.'))
    idx.urls.add(TSC)
    source = package(TSC,'lib/typescript.d.ts','33cd0ee1beaa8c9e9d15a9da836c62ddea4c34a42d7c2d349dbc80d94165d22a')
    enum = source.split('enum SyntaxKind {',1)[1].split('}',1)[0]
    link = 'https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts'
    compiler = package(TSC,'lib/typescript.js','33cd0ee1beaa8c9e9d15a9da836c62ddea4c34a42d7c2d349dbc80d94165d22a')
    tokens = compiler.split('var textToKeywordObj =',1)[1].split('var textToToken =',1)
    token_map = {name:token.strip('"') for token,name in re.findall(r'(?m)^  (\S+): \d+ /\* (\w+) \*/',tokens[0]+tokens[1].split('}));',1)[0])}
    assert token_map['EqualsGreaterThanToken']=='=>' and token_map['TypeOfKeyword']=='typeof'
    for name,value in re.findall(r'(\w+) = (\d+)',enum):
        syntax = token_map.get(name,'ts.SyntaxKind.'+name)
        desc = f'TypeScript compiler syntax kind {name} (enum value {value}).'
        idx.put('Compiler syntax kind',name,syntax,desc,link,tags=['compiler','ast',syntax],identity=name)
    return idx

def sql():
    idx = Index('sql','SQL',['postgres','postgresql'],'PostgreSQL 18',SQL,
        'PostgreSQL 18 SQL command synopses, chapters 4–9 section indexes, data type summary, and function/operator table signatures.',
        'PostgreSQL dialect, not ISO SQL or other vendors. Prose-only overloads, extensions and procedural languages are not enumerated.')
    commands = pages(SQL)
    idx.urls.update(commands)
    parallel(lambda url: len(fetch(url)),commands)
    for url in commands:
        d = dom.fromstring(fetch(url).decode())
        title = clean(d.xpath('//div[@class="refnamediv"]/h2')[0].text_content())
        desc = clean(d.xpath('//div[@class="refnamediv"]/p')[0].text_content())
        syntax = '\n'.join(x.text_content().strip() for x in d.xpath('//pre[@class="synopsis"]'))
        examples = d.xpath('//div[h2="Examples"]//pre[@class="programlisting"]')
        example = next((x.text_content().strip() for x in examples if len(x.text_content())<=1000),'')
        idx.put('SQL command',title,syntax,desc,url,example,[title.split()[0]])
    chapters = ['sql-syntax','ddl','dml','queries','datatype','functions']
    for chapter in chapters:
        root = urljoin(SQL,chapter+'.html')
        idx.urls.add(root)
        toc = soup(root)
        if chapter=='datatype':
            for row in toc.select_one('table.table').select('tbody tr'):
                name,aliases,desc = map(text,row.select('td'))
                idx.put('Data type',name,name,text(row.select('td')[-1])+('. Aliases: '+aliases if aliases else ''),root,tags=[aliases],identity=name)
        links = [x['href'] for x in toc.select('dt a') if '#' not in x['href']]
        for path in dict.fromkeys(links):
            url = urljoin(root,path)
            idx.urls.add(url)
            d = soup(url)
            for div in d.select('div.sect1,div.sect2,div.sect3,div.sect4'):
                h = div.select_one('.title')
                title = re.sub(r'^[0-9.]+ ', '',text(h).rstrip(' #'))
                link = url if 'sect1' in div['class'] else url+'#'+div['id']
                p = div.find('p',recursive=False)
                code = div.find('pre',recursive=False)
                example = code.get_text().strip() if code and len(code.get_text())<=900 else ''
                example = {'Joined Tables':'SELECT * FROM orders JOIN customers USING (customer_id);',
                    'The WHERE Clause':'SELECT * FROM orders WHERE total > 10;',
                    'The GROUP BY and HAVING Clauses':'SELECT customer_id, count(*) FROM orders GROUP BY customer_id HAVING count(*) > 1;',
                    'Sorting Rows (ORDER BY)':'SELECT * FROM orders ORDER BY total DESC;',
                    'LIMIT and OFFSET':'SELECT * FROM orders ORDER BY id LIMIT 10 OFFSET 20;'}.get(title,example)
                idx.put('SQL section',title,example or title,snippet(text(p)) or 'PostgreSQL 18: '+title,link,example,[chapter])
            for cell in d.select('td.func_table_entry'):
                table = cell.find_parent('div',id=True)
                link = url+'#'+table['id']
                for sig in filter(text,cell.select('p.func_signature, pre.synopsis')):
                    syntax = text(sig)
                    name = text(sig.select_one('code.function,code.literal')) or syntax.split('→')[0].strip()
                    notes = [x for x in cell.select('p') if 'func_signature' not in x.get('class',[])]
                    desc = snippet(text(notes[0])) if notes else 'PostgreSQL '+name
                    example = next((text(x).split('→')[0].strip() for x in notes[1:] if '→' in text(x)),'')
                    idx.put('Function or operator',name,syntax,desc,link,example,[chapter,path[:-5]],identity=syntax)
    return idx