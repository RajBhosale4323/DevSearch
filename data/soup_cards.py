"""Runnable Beautiful Soup recipes alongside (not part of) the pinned API inventory.

Only example strings import bs4; catalogue generation is offline and stdlib-only.
"""

_DOC = 'https://www.crummy.com/software/BeautifulSoup/bs4/doc/#'
_LINKS = '<a href="/a">Ada</a><a href="/b">Bo</a><a>Draft</a>'
_TEXT = '<p> Red <b>kite</b> </p>'
_LIST = '<ul><li>A</li> <li id="mid">B</li> <li>C</li></ul>'


def cards():
    rows = []

    def add(key, title, anchor, syntax, description, html, code, *queries,
            group='search', intent='build', setup='', parser='"html.parser"'):
        url = _DOC + anchor
        lines = ['from bs4 import BeautifulSoup']
        if setup:
            lines.append(setup)
        lines.extend([f'html = {html!r}', f'soup = BeautifulSoup(html, {parser})', code])
        rows.append(dict(
            id='web-scraping:recipe:soup-' + key, technology_id='web-scraping',
            title=title, syntax=syntax, description=description, example='\n'.join(lines),
            tags=['beautifulsoup', 'bs4', group, intent], search_phrases=list(queries),
            category=group, record_type='recipe',
            difficulty='intermediate' if intent == 'optimize' else 'beginner',
            doc_link=url, docs_url=url, source_url=url, source_kind='editorial-recipe',
        ))

    add('constructor', 'BeautifulSoup', 'making-the-soup',
        'soup = BeautifulSoup(html, "html.parser")',
        'Pass markup, bytes or an open file, not a URL. The constructor builds a searchable tree. Naming the parser makes the choice explicit.',
        '<title>Field notes</title>', 'print(soup.title.string)',
        'BeautifulSoup()', 'beautiful soup', 'bs4', 'beautifulsoup4', 'BeautifulSoup constructor',
        'from bs4 import BeautifulSoup', 'initialize soup', 'parse HTML string', 'html.parser',
        'BeautifulSoup(response.content, "html.parser")', group='parsing')
    add('install', 'Install beautifulsoup4', 'installing-beautiful-soup',
        'python -m pip install beautifulsoup4',
        'Run the install command in a terminal using the interpreter that runs your script. The package is beautifulsoup4 but the import name is bs4. Restart an open notebook kernel after installing.',
        '<p>Ready</p>', 'print(soup.p.string)', 'pip install bs4', 'install beautiful soup',
        "ModuleNotFoundError: No module named 'bs4'", 'No module named bs4', group='parsing', intent='debug')
    add('parser', 'FeatureNotFound', 'installing-a-parser',
        'BeautifulSoup(html, features="html.parser")',
        'For HTML, use Python’s built-in parser or install the requested backend in the same environment. For XML install lxml and request "xml"; an HTML parser is not an XML substitute.',
        '<p>Ready</p>', 'print(soup.p.name)', 'bs4.exceptions.FeatureNotFound',
        "Couldn't find a tree builder with the features you requested: lxml",
        'Do you need to install a parser library', 'html5lib', 'GuessedAtParserWarning',
        group='parsing', intent='debug', parser='features="html.parser"')
    add('encoding', 'from_encoding', 'encodings',
        'BeautifulSoup(data, "html.parser", from_encoding="latin-1")',
        'If you know the source encoding, supply it with the original bytes before decoding. Inspect original_encoding to see which encoding was used.',
        b'<p>caf\xe9</p>', 'print(soup.original_encoding, soup.p.string)',
        'mojibake', 'wrong encoding', 'soup.original_encoding', 'response.content vs response.text',
        group='parsing', parser='"html.parser", from_encoding="latin-1"')
    add('strainer', 'SoupStrainer', 'parsing-only-part-of-a-document',
        'BeautifulSoup(html, "html.parser", parse_only=SoupStrainer("a"))',
        'Build just the matching subtrees when the rest of the document is unnecessary. This can save memory but loses surrounding context. html5lib does not support partial parsing.',
        '<p>Skip</p><nav><a>Keep</a></nav>', 'print(soup.get_text())',
        'parse_only', 'parse only links', 'reduce memory usage', group='parsing', intent='optimize',
        setup='from bs4 import SoupStrainer', parser='"html.parser", parse_only=SoupStrainer("a")')

    add('find', 'find', 'find', 'soup.find("p", id="intro")',
        'Return the first matching descendant or None. Pass the tag name and attribute filters separately, not a CSS selector.',
        '<p>Note</p><p id="intro">Start</p>', 'print(soup.find("p", id="intro"))',
        'soup.find', 'BeautifulSoup.find', 'find by id', 'find first tag', 'find vs find_all')
    add('find-all', 'find_all', 'find-all', 'soup.find_all("a", href=True)',
        'Return a list-like ResultSet in document order. True requires the attribute to exist. No matches gives an empty result, not None.',
        _LINKS, 'for link in soup.find_all("a", href=True):\n    print(link["href"])',
        'soup.find_all', 'findAll', 'soup.findAll', 'BeautifulSoup.find_all', 'find all links', 'extract links')
    add('class', 'class_', 'searching-by-css-class', 'soup.find_all("p", class_="note")',
        'Use a trailing underscore because class is a Python keyword. One class token matches even when other classes are present. For both classes use .note.hot.',
        '<p class="hot note">Read</p><p>Skip</p>', 'print(soup.find_all("p", class_="note"))',
        'find by class', 'find_all class', 'class syntax error', 'search by CSS class')
    add('attrs', 'Find by data attribute', 'attrs', 'soup.find(attrs={"data-id": "42"})',
        'Pass a dictionary for hyphenated attributes or for an HTML name attribute that would conflict with the tag-name argument.',
        '<input name="qty" data-id="42">', 'print(soup.find(attrs={"data-id": "42", "name": "qty"}))',
        'attrs', 'find by name attribute', 'data-*', 'custom attributes')
    add('filters', 'Filter multiple tag names', 'a-list', 'soup.find_all(["h1", "h2"])',
        'A list matches any of the named tags. Keep headings in page order rather than doing one pass per level.',
        '<h1>Map</h1><p>Key</p><h2>Routes</h2>', 'print([h.string for h in soup.find_all(["h1", "h2"])])',
        'find multiple tags', 'extract headings', 'find_all list')
    add('regex', 'Find text with a regex', 'the-string-argument', 'soup.find_all(string=re.compile("sale", re.I))',
        'With only a string filter the matches are text nodes. Use .parent for the containing tag. Prefer string= over the deprecated text= argument.',
        '<p>Sale today</p><p>Regular</p>', 'for node in soup.find_all(string=re.compile("sale", re.I)):\n    print(node.parent)',
        'find by text', 'contains text', 'regular expression', 'text argument is deprecated', 'find string', setup='import re')
    add('predicate', 'Filter links with a function', 'a-function', 'soup.find_all("a", href=is_local)',
        'An attribute callback receives the attribute value, possibly None. A function passed as the first positional argument instead receives a tag.',
        _LINKS, 'def is_local(value):\n    return value is not None and value.startswith("/a")\nprint(soup.find_all("a", href=is_local))',
        'find_all lambda', 'callable filter', 'href starts with')
    add('recursive', 'recursive=False', 'recursive', 'soup.ul.find_all("li", recursive=False)',
        'Limit find or find_all to direct children. Start at the parent tag, not the document root.',
        '<ul><li>A<ul><li>B</li></ul></li></ul>', 'print(len(soup.ul.find_all("li", recursive=False)))',
        'find direct children only', 'ignore nested tags', 'non recursive search')
    add('limit', 'Limit search results', 'limit', 'soup.find_all("li", limit=2)',
        'Stop searching after the requested number of matches instead of collecting all of them and slicing.',
        _LIST, 'print([li.string for li in soup.find_all("li", limit=2)])',
        'find first two elements', 'find_all limit', intent='optimize')
    add('select', 'select', 'css-selectors', 'soup.select("nav > a[href]")',
        'Use CSS selectors to get all matching tags. Here > requires a direct child and [href] requires an attribute. A space instead of > also searches deeper.',
        '<nav>' + _LINKS + '</nav>', 'print([a.string for a in soup.select("nav > a[href]")])',
        'soup.select', 'BeautifulSoup.select', 'css selectors', 'querySelectorAll', 'find_all vs select', 'SoupSieve')
    add('select-one', 'select_one', 'css-selectors', 'soup.select_one("#stock .item.new")',
        'Get the first tag matching a CSS selector or None. Adjacent class selectors require both classes on the same tag, regardless of order.',
        '<div id="stock"><p class="new item">Pen</p></div>', 'print(soup.select_one("#stock .item.new"))',
        'soup.select_one', 'BeautifulSoup.select_one', 'querySelector', 'find multiple classes', 'find vs select_one')
    add('missing', 'Guard a missing tag', 'miscellaneous', 'tag.get_text(strip=True) if tag is not None else ""',
        'Check a single result before reading it. If the field is required, inspect the input markup and selector rather than silently accepting the fallback.',
        '<article>Draft</article>', 'tag = soup.find("h1")\nprint(tag.get_text(strip=True) if tag is not None else "Untitled")',
        "AttributeError: 'NoneType' object has no attribute 'text'", "'NoneType' object has no attribute 'get_text'",
        'NoneType object has no attribute get_text', 'find returns None', 'select_one returns None', intent='debug')
    add('resultset', 'ResultSet has no attribute', 'miscellaneous', 'for tag in soup.find_all("a"): print(tag.get_text())',
        'find_all and select return collections, not individual tags. Loop over the matches or use find for one optional result.',
        _LINKS, 'print([a.get_text() for a in soup.find_all("a")])',
        'ResultSet object has no attribute text', 'ResultSet object has no attribute find_all',
        'You’re probably treating a list of elements like a single element', intent='debug')

    add('get-text', 'get_text', 'get-text', 'soup.get_text(" ", strip=True)',
        'Join descendant text with a separator. strip=True trims each piece and skips empty pieces; .text uses the default settings.',
        _TEXT, 'print(soup.p.get_text(" ", strip=True))', 'soup.get_text', 'getText', 'extract text from HTML',
        'remove html tags', 'soup.text', 'innerText', group='text')
    add('string', 'Tag.string', 'string', 'soup.p.string',
        'A single text child, even through a chain of single nested tags, can supply .string. Mixed children give None. Use get_text for combined text.',
        _TEXT, 'print(soup.p.string, soup.b.string)', '.string is None', 'text vs string', 'NavigableString',
        group='text', intent='understand')
    add('strings', 'stripped_strings', 'strings-and-stripped-strings', 'list(soup.stripped_strings)',
        'Iterate trimmed, nonempty chunks without joining them. Use .strings if you need the original whitespace.',
        _TEXT, 'print(list(soup.p.stripped_strings))', 'soup.stripped_strings', 'split text nodes', 'remove whitespace', group='text')
    add('comment', 'Find HTML comments', 'Comment', 'soup.find_all(string=lambda s: isinstance(s, Comment))',
        'Comments are special string nodes. Filter by type to distinguish them from visible paragraph text.',
        '<p>Map<!--revision 2--></p>', 'print([str(c) for c in soup.find_all(string=lambda s: isinstance(s, Comment))])',
        'bs4.Comment', 'extract comments', group='text', setup='from bs4 import Comment')
    add('get', 'Tag.get', 'Tag.attrs', 'tag.get("href", "")',
        'Indexing an absent attribute raises KeyError. Use get for a fallback or has_attr to distinguish absence from an empty value.',
        _LINKS, 'for a in soup.find_all("a"):\n    print(a.has_attr("href"), a.get("href", "missing"))',
        'get href', 'a.get', 'has_attr', "KeyError: 'href'", 'missing attribute', group='attributes', intent='debug')
    add('classes', 'Tag.attrs', 'multi-valued-attributes', 'tag.get_attribute_list("class")',
        'Inspect .attrs for the attribute mapping. HTML class values normally form a list; get_attribute_list also wraps a single value such as id in a list.',
        '<p id="one" class="note hot">Read</p>', 'print(soup.p.attrs)\nprint(soup.p.get_attribute_list("id"))',
        'get all attributes', 'get classes', 'get_attribute_list', 'class list', group='attributes')
    add('images', 'Extract image URLs', 'css-selectors', 'soup.select("img[src]")',
        'Read src and optional alt text as a pair from each image. Relative paths remain relative. This does not fetch the images.',
        '<img src="pen.jpg" alt="Pen"><img src="map.jpg">', 'for image in soup.select("img[src]"):\n    print(image["src"], image.get("alt", ""))',
        'scrape images', 'get img src', 'extract alt text', group='attributes')
    add('table', 'Extract HTML table rows', 'find-all', 'row.find_all(["th", "td"], recursive=False)',
        'Read header and data cells within each row of a simple table. This preserves empty cells but does not expand rowspan or colspan.',
        '<table><tr><th>Item</th><th>Qty</th></tr><tr><td>Pen</td><td>2</td></tr></table>',
        'for row in soup.select("table tr"):\n    cells = row.find_all(["th", "td"], recursive=False)\n    print([cell.get_text(" ", strip=True) for cell in cells])',
        'scrape table', 'parse html table', 'tr td th', group='extraction')

    add('children', 'contents and children', 'contents-and-children', 'list(soup.p.children)',
        'contents is a list of direct children; children is an iterator over them. Both include text nodes, including whitespace.',
        _TEXT, 'print(soup.p.contents[0])\nprint(list(soup.p.children))', 'tag.contents', 'tag.children', 'iterate children', group='navigation')
    add('descendants', 'descendants', 'descendants', 'for node in soup.p.descendants: print(node)',
        'Walk the whole subtree, including strings. Filter by Tag when only elements are useful.',
        '<p><b>Hot <i>tea</i></b></p>', 'print([n.name for n in soup.p.descendants if isinstance(n, Tag)])',
        'children vs descendants', 'walk tree', 'nested tags', group='navigation', setup='from bs4 import Tag')
    add('parent', 'find_parent', 'find-parents-and-find-parent', 'soup.a.find_parent("article")',
        'Use parent for one level, parents to iterate ancestors, or find_parent to locate the nearest matching ancestor. find_parents collects all matches.',
        '<article><p><a>Read</a></p></article>', 'print(soup.a.parent.name)\nprint(soup.a.find_parent("article").name)',
        'tag.parent', 'tag.parents', 'find_parents', 'closest ancestor', group='navigation')
    add('siblings', 'find_next_sibling', 'find-next-siblings-and-find-next-sibling', 'tag.find_next_sibling("li")',
        'Raw next_sibling and previous_sibling can be whitespace. Search sideways for a matching tag without leaving the parent.',
        _LIST, 'tag = soup.find(id="mid")\nprint(tag.find_previous_sibling("li").string, tag.find_next_sibling("li").string)',
        'find_previous_sibling', 'next_sibling', 'previous_sibling', 'skip whitespace siblings', group='navigation')
    add('order', 'find_next', 'find-all-next-and-find-next', 'tag.find_next("p")',
        'Search forward in document order, including descendants and other branches. Use find_previous to move backward. Unlike siblings these matches need not share a parent.',
        '<h2>Map</h2><div><p>West</p></div>', 'print(soup.h2.find_next("p").string, soup.p.find_previous("h2").string)',
        'find_previous', 'document order', 'next element after heading', group='navigation')

    add('remove', 'decompose', 'decompose', 'tag.decompose()',
        'Remove and destroy an unwanted subtree before extracting text. Do not reuse the removed node.',
        '<main>Map<aside>Ad</aside></main>', 'for ad in soup.select("aside"):\n    ad.decompose()\nprint(soup.get_text())',
        'remove tag and contents', 'remove ads', 'delete element', group='editing')
    add('extract', 'extract', 'extract', 'saved = tag.extract()',
        'Detach a subtree and keep the returned object for reuse. Unlike decompose, extract leaves the detached tag intact.',
        _TEXT, 'saved = soup.b.extract()\nprint(saved, soup.p)', 'extract vs decompose', 'detach tag', group='editing')
    add('unwrap', 'unwrap', 'unwrap', 'tag.unwrap()',
        'Remove the surrounding tag but leave its children in place. smooth merges adjacent text nodes left by edits.',
        _TEXT, 'soup.b.unwrap()\nsoup.p.smooth()\nprint(soup.p)', 'remove tag keep text', 'smooth', group='editing')
    add('replace', 'replace_with', 'replace-with', 'tag.replace_with("new text")',
        'Replace a node with plain text or a new tag. A string containing angle brackets is text, not parsed markup.',
        _TEXT, 'soup.b.replace_with("balloon")\nprint(soup.p)', 'replace HTML element', 'replace text', group='editing')
    add('new', 'new_tag', 'navigablestring-and-new-tag', 'link = soup.new_tag("a", href="/map")',
        'Create a detached tag, set its text, then append it to a parent. Creating it alone does not change the document.',
        '<nav></nav>', 'link = soup.new_tag("a", href="/map")\nlink.string = "Map"\nsoup.nav.append(link)\nprint(soup.nav)',
        'soup.new_tag', 'append tag', 'create link', group='editing')
    add('pretty', 'prettify', 'pretty-printing', 'soup.prettify()',
        'Indent the tree for inspection. The added whitespace can change text layout; use str(soup) for compact serialization.',
        _TEXT, 'print(soup.prettify())', 'soup.prettify', 'format HTML', 'pretty print', group='output')
    add('inner', 'decode_contents', 'non-pretty-printing', 'soup.p.decode_contents()',
        'Serialize the markup inside a tag without its wrapper. Use str(tag) to keep the wrapper or get_text to discard markup.',
        _TEXT, 'print(soup.p.decode_contents())\nprint(str(soup.p))', 'innerHTML', 'outerHTML', 'get inner html', group='output')
    return rows
