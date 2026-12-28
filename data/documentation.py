"""Offline documentation directory. Refresh explicitly with a local folder of reviewed source indexes.

Use filenames matching the topic IDs, downloaded from SOURCES. Only symbol names,
link targets and source identifiers are retained, never third-party manual prose.
"""
from hashlib import sha256
from html import unescape
from pathlib import Path
from urllib.parse import urljoin, urlsplit
import json
import re
import zlib

SOURCES = {'c': 'https://learn.microsoft.com/en-us/cpp/c-runtime-library/toc.json?view=msvc-170',
 'cpp': 'https://learn.microsoft.com/en-us/cpp/standard-library/toc.json?view=msvc-170',
 'csharp': 'https://learn.microsoft.com/en-us/dotnet/csharp/toc.json',
 'go': 'https://pkg.go.dev/std',
 'java': 'https://docs.oracle.com/en/java/javase/25/docs/api/allclasses-index.html',
 'kotlin': 'https://kotlinlang.org/api/core/kotlin-stdlib/navigation.html',
 'php': 'https://www.php.net/manual/en/indexes.functions.php',
 'python': 'https://docs.python.org/3.15/objects.inv',
 'ruby': 'https://docs.ruby-lang.org/en/3.4/table_of_contents.html',
 'rust': 'https://doc.rust-lang.org/std/all.html',
 'swift': 'https://developer.apple.com/tutorials/data/documentation/swift.json'}
DIRECTORY = Path(__file__).with_name('documentation_index.json')
LABELS = {
    'python': 'Python 3.15 library', 'php': 'PHP manual', 'go': 'Go standard library',
    'java': 'Java SE 25', 'ruby': 'Ruby 3.4', 'kotlin': 'Kotlin standard library',
    'swift': 'Apple Swift documentation', 'rust': 'Rust standard library',
    'cpp': 'Microsoft C++ standard library', 'c': 'Microsoft C runtime', 'csharp': 'Microsoft C# guide',
}


def ms_links(nodes):
    for node in nodes:
        if 'href' in node and 'toc_title' in node and not node['href'].startswith(('http', '/', '../', '#')):
            yield node['toc_title'], node['href']
        yield from ms_links(node.get('children', []))


def links(key, raw):
    if key == 'python':
        body = zlib.decompress(raw.split(b'\n', 4)[4]).decode()
        for line in body.splitlines():
            name, kind, _, uri, _ = line.split(' ', 4)
            if kind in {'py:function', 'py:class', 'py:method', 'py:exception', 'py:module'} and uri.startswith('library/'):
                yield name, uri.removesuffix('$') + (name if uri.endswith('$') else '')
        return
    text = raw.decode()
    if key in {'c', 'cpp', 'csharp'}:
        yield from ms_links(json.loads(text)['items'])
    elif key == 'swift':
        for ref in json.loads(text)['references'].values():
            if ref.get('url', '').startswith('/documentation/swift/') and ref.get('title'):
                yield ref['title'], ref['url']
    elif key == 'php':
        for href, title in re.findall(r'<a href="(function\.[^"/]+\.php)" class="index">([^<]+)</a>', text):
            yield title, href
    elif key == 'go':
        for path in re.findall(r'<a href="/([\w./-]+@go[\d.]+)"', text):
            if 'internal' not in path.split('@')[0].split('/'):
                yield path.split('@')[0], '/' + path
    elif key == 'java':
        for href, pkg, name in re.findall(r'<a href="([\w./-]+\.html)" title="[^"]+ in ([\w.]+)">([^<]+)</a>', text):
            yield pkg + '.' + name.split('&lt;')[0], href
    elif key == 'rust':
        for href, name in re.findall(r'<a href="([\w/-]*(?:struct|enum|fn|constant|trait|type|macro|union)\.[^"/]+\.html)">([^<]+)</a>', text):
            yield 'std::' + name, href
    elif key == 'ruby':
        for href, name, owner in re.findall(r'<a href="([^"#]+\.html#method-[ic]-[^"]+)">([^<]+)</a>\s*&mdash;\s*<span class="container">([^<]+)</span>', text):
            yield owner + name, href
    elif key == 'kotlin':
        for href, html in re.findall(r'<a href="(\.\./kotlin-stdlib/[^"#]+\.html)" class="toc--link">(.*?)</a>', text):
            name = re.sub('<[^>]+>', '', html).strip()
            if href.count('/') < 3:
                continue
            package = href.split('/')[2]
            yield name if name.startswith('kotlin') else package + '.' + name, href


def refresh(folder):
    index = {}
    for key, url in SOURCES.items():
        raw = (folder / key).read_bytes()
        pairs = sorted({(unescape(title).strip(), unescape(href)) for title, href in links(key, raw)})
        if not pairs or any(not name or urlsplit(urljoin(url, href)).netloc != urlsplit(url).netloc for name, href in pairs):
            raise ValueError(key)
        print(key, len(pairs), pairs[0])
        index[key] = dict(url=url, digest=sha256(raw).hexdigest(), entries=pairs)
    DIRECTORY.write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')) + '\n')


def directory_rows():
    data = json.loads(DIRECTORY.read_bytes())
    if set(data) != set(SOURCES):
        raise ValueError('Incomplete documentation directory')
    for key, source in data.items():
        if source['url'] != SOURCES[key]:
            raise ValueError(key)
        yield key, make_rows(key, source, LABELS[key])


def make_rows(key, source, label):
    rows = []
    for title, href in source['entries']:
        identity = sha256((title + '|' + href).encode()).hexdigest()[:16]
        url = urljoin(source['url'], href)
        if urlsplit(url).netloc != urlsplit(source['url']).netloc:
            raise ValueError(url)
        short = re.split(r'::|[.#]', title)[-1]
        rows.append(dict(id=f'{key}:docs:{identity}', technology_id=key, title=title,
                         tags=['documentation', key], aliases=[short] if short and short != title else [],
                         record_type='documentation', doc_link=url,
                         description=f'{label} · Open the reference for details and examples.'))
    return rows


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('source_folder', type=Path)
    refresh(parser.parse_args().source_folder)
