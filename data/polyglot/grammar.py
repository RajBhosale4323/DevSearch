"""Normalize named productions, not semantic rules or library APIs."""
import json
import re
from urllib.parse import urljoin
from bs4 import BeautifulSoup
from fetch import CACHE, URLS


def text(key):
    return (CACHE / key).read_text(encoding='utf8')


def clean(s):
    return ' '.join(s.replace('\u200b', '').split())


def lines(s):
    return '\n'.join(clean(l) for l in s.splitlines() if clean(l))


def blocks(pattern, s):
    matches = list(re.finditer(pattern, s, re.M))
    for i, m in enumerate(matches):
        yield m, s[m.end():matches[i+1].start() if i+1 < len(matches) else None]


def html(k):
    doc = BeautifulSoup(text(k), 'html.parser')
    base = URLS[k]
    for br in doc.find_all('br'):
        br.replace_with('⏎')
    if k == 'go':
        for section in doc.select('pre.ebnf'):
            for m, body in blocks(r'^(\w+)\s*=', section.text):
                yield m[1], clean(body), base+'#'+m[1]
    if k == 'java':
        yield from html('java-lex')
    if k in ('java', 'java-lex'):
        for p in doc.select('.production'):
            name = p.select_one('.lhs').text.strip().rstrip(':')
            anchor = p.find('a', attrs={'name': True}) or p.find_parent(id=True)
            url = base+'#'+(anchor.get('name') or anchor['id']) if anchor else base
            yield name, lines(clean(p.select_one('.rhs').text).replace('⏎', '\n')), url
    if k == 'kotlin':
        for p in doc.select('.grammar-rule'):
            yield p.dt.text.strip().rstrip(':'), clean(p.dd.text.replace('⏎', ' ')), base+'#'+p['id']
    if k == 'cpp':
        for p in doc.select('.bnf'):
            name, body = p.text.split(':', 1)
            body = re.sub(r'(?<!-)opt\b', ' (optional)', body)
            yield clean(name), lines(body.replace('⏎', '\n')), urljoin(base, p.a['href'])
    if k == 'rust':
        # Keep textual qualifiers separate without splitting repetition superscripts.
        for sub in doc.select('sub.grammar-text'):
            sub.insert_before(' ')
        for p in doc.select('.grammar-production'):
            body = p.parent.text.split('→', 1)[1]
            yield p.text, lines(body.replace('⏎', '\n')), base+'#'+p['id']


def c():
    import pymupdf
    with pymupdf.open(CACHE/'c') as doc:
        src = ''
        for page in doc.pages(474, 489):
            for line in page.get_text().splitlines()[3:-3]:
                if re.fullmatch(r'A\.\d+(?:\.\d+)*', line):
                    src += '@section\n'
                elif (re.match(r'^\([\d.]+\)', line) or
                      (re.match(r'^[\w-]+:', line) and not re.search(r'\([\d.]+\)\n$', src))):
                    src += '@%d %s\n' % (page.number+1, line)
                else:
                    src += line+'\n'
        for m, body in blocks(r'^@(\d+) (?:\([\d.]+\)\s+)?([\w-]+):', src):
            body = re.sub(r'(?<!-)opt\b', ' (optional)', body.split('@section')[0].replace('[-6ex]', ''))
            yield m[2], lines(body), URLS['c']+'#page='+m[1]


def github(k):
    return URLS[k].replace('raw.githubusercontent.com', 'github.com').replace(
        '/draft-v8/', '/blob/draft-v8/').replace('/php-8.', '/blob/php-8.').replace('/v3_', '/blob/v3_')


def csharp():
    src = text('csharp')
    for fence in re.finditer(r'```ANTLR\n(.*?)```', src, re.S):
        code = re.sub(r'(?m)(^|\s)//[^\n]*', r'\1', fence[1])
        for m, body in blocks(r'^(?:fragment )?(\w+)\s*:', code):
            line = src.count('\n', 0, fence.start(1))+code.count('\n', 0, m.start())+1
            yield m[1], lines(body).removesuffix(';').strip(), github('csharp')+f'#L{line}'


def inline(node):
    if node['type'] == 'codeVoice':
        return '`'+node['code']+'`'
    return node.get('text', '')+''.join(map(inline, node.get('inlineContent', [])))


def swift():
    base = URLS['swift'].replace('/data/', '/').removesuffix('.json')+'/'
    for block in json.loads(text('swift'))['primaryContentSections'][0]['content']:
        if block['type'] == 'heading':
            section = block['anchor']
        else:
            for p in block['content']:
                # DocC occasionally folds two productions onto one line.
                paragraph = re.sub(r'\s+(?=[\w-]+ →)', '\n', inline(p))
                for value in paragraph.splitlines():
                    if value.strip():
                        name, body = value.split('→', 1)
                        yield clean(name), clean(body).removeprefix('> '), base+'#'+section


# Keep literals (including quoted braces); remove nested parser implementation actions.
TOKEN = re.compile(r"'([^'\\]|\\.)*'|\"([^\"\\]|\\.)*\"|/\*.*?\*/|//[^\n]*|[{}]|[^/'\"{}]+|.", re.S)


def yacc(k):
    src = text(k)
    start, end = list(re.finditer('^%%', src, re.M))[:2]
    tokens = dict(re.findall(r'''\b(T_[A-Z_]+|keyword_\w+)\s+"'([^'\s]+)'"''', src[:start.start()]))
    grammar = src[src.index('%rule ') if k == 'ruby' else start.end():end.start()]
    offset = src.count('\n', 0, src.index(grammar))+1
    pattern = r'^(?:%rule (?:%inline )?)?(\w+(?:\([^\n)]*\))?)(?: <\w+>)?\s*:'
    for m, body in blocks(pattern, grammar):
        depth, out = 0, []
        for token in TOKEN.finditer(body):
            tok = token[0]
            if tok == '{':
                depth += 1
            elif tok == '}':
                depth -= 1
            elif not depth and not tok.startswith(('/*', '//')):
                out.append(tok)
        if depth:
            raise ValueError((k, m[1], depth))
        rhs = clean(''.join(out)).removesuffix('%%').strip().removesuffix(';').strip()
        rhs = re.sub(r'(^|\|)\s*(?=\||$)', r'\1 ε ', rhs).strip()
        rhs = re.sub(r'\b(?:T_[A-Z_]+|keyword_\w+)\b',
                     lambda t: repr(tokens[t[0]]) if t[0] in tokens else t[0], rhs)
        yield m[1], rhs, github(k)+'#L'+str(offset+grammar.count('\n', 0, m.start()))


def rules(k):
    if k in ('ruby', 'php'):
        return yacc(k)
    if k in ('c', 'csharp', 'swift'):
        return {'c': c, 'csharp': csharp, 'swift': swift}[k]()
    return html(k)
