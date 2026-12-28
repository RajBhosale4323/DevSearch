"""Extract selected symbol links from reviewed local copies of official indexes.

Run only on refresh, with Beautiful Soup installed. The normal build is offline
and needs only the checked-in directory file and Python's standard library.
"""
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit
import zlib

DIRECTORY = Path(__file__).with_name('directory_index.json')
SOURCES = {
    "scikit-learn": "https://scikit-learn.org/stable/objects.inv",
    "pytorch": "https://docs.pytorch.org/docs/stable/objects.inv",
    "scipy": "https://docs.scipy.org/doc/scipy/objects.inv",
    "flask": "https://flask.palletsprojects.com/en/stable/objects.inv",
    "django": "https://docs.djangoproject.com/en/6.1/objects.inv",
    "sqlalchemy": "https://docs.sqlalchemy.org/en/20/objects.inv",
    "requests": "https://requests.readthedocs.io/en/latest/objects.inv",
    "polars": "https://docs.polars.io/api/python/stable/objects.inv",
    "pillow": "https://pillow.readthedocs.io/en/stable/objects.inv",
    "pytest": "https://docs.pytest.org/en/stable/objects.inv",
    "plotly": "https://plotly.com/python-api-reference/objects.inv",
    "git": "https://git-scm.com/docs",
    "npm": "https://docs.npmjs.com/cli/v11/commands/",
    "docker": "https://docs.docker.com/reference/cli/docker/",
    "vue": "https://vuejs.org/api/",
    "angular": "https://angular.dev/api",
    "lodash": "https://lodash.com/docs/4.18.1",
    "tailwindcss": "https://tailwindcss.com/docs/installation/using-vite",
    "bootstrap": "https://getbootstrap.com/docs/5.3/getting-started/introduction/",
    "jquery": "https://api.jquery.com/",
    "reactrouter": "https://reactrouter.com/api/hooks/useNavigate",
    "redis": "https://redis.io/docs/latest/commands/",
    "sqlite": "https://www.sqlite.org/lang.html",
    "kubernetes": "https://kubernetes.io/docs/reference/kubectl/generated/",
    "github": "https://cli.github.com/manual/gh",
    "pip": "https://pip.pypa.io/en/stable/cli/",
    "vite": "https://vite.dev/guide/",
    "yarn": "https://yarnpkg.com/cli"
}


def symbols(key, raw):
    # Sphinx inventory v2: retain only selected public Python API kinds.
    prefix = {'scikit-learn': 'sklearn', 'pytorch': 'torch', 'pillow': 'PIL'}.get(key, key)
    for line in zlib.decompress(raw.split(b'\n', 4)[4]).decode().splitlines():
        name, kind, _, path, _ = line.split(' ', 4)
        if not name.startswith(prefix + '.') or '._' in name:
            continue
        if kind in {'py:function', 'py:class', 'py:module', 'py:exception'} or (
            kind == 'py:method' and (key in {'flask', 'requests', 'pytest', 'pillow', 'polars'}
                                     or name.startswith(('torch.Tensor.', 'sklearn.pipeline.Pipeline.')))
        ):
            yield name, path.removesuffix('$') + (name if path.endswith('$') else '')


def page_links(key, raw):
    from bs4 import BeautifulSoup
    page = BeautifulSoup(raw, 'html.parser')
    if key == 'redis':
        for item in page.select('article[data-name]'):
            link = item.select_one('a[href^="/docs/latest/commands/"]:not([href*="#"])')
            if link:
                yield item['data-name'], link['href']
        return
    for link in page.select('a[href]'):
        href = link['href']
        title = link.get_text(' ', strip=True)
        if key == 'git' and re.fullmatch(r'/docs/git-[a-z0-9-]+', href):
            yield 'git ' + href.removeprefix('/docs/git-'), href
        elif key == 'npm' and href.startswith('/cli/v11/commands/npm-'):
            yield 'npm ' + href.removeprefix('/cli/v11/commands/npm-'), href
        elif key == 'pip' and href.startswith('pip_') and title.startswith('pip '):
            yield title, href
        elif key == 'docker' and re.fullmatch(r'/reference/cli/docker/([a-z0-9-]+/)+', href):
            yield 'docker ' + href.removeprefix('/reference/cli/docker/').strip('/').replace('/', ' '), href
        elif key == 'github' and href.startswith('/manual/gh_'):
            yield href.removeprefix('/manual/').replace('_', ' '), href
        elif key == 'kubernetes' and href.startswith('/docs/reference/kubectl/generated/kubectl_'):
            yield href.rstrip('/').split('/')[-1].replace('_', ' '), href
        elif key == 'yarn' and href.startswith('/cli/') and href.endswith('/') and title.startswith('yarn '):
            yield title, href
        elif key == 'jquery' and re.fullmatch(r'https://api.jquery.com/[\w.-]+/', href) and '(' in title:
            yield title, href
        elif key == 'lodash' and href.startswith('#') and title.startswith('_.'):
            yield title, href
        elif key in {'reactrouter', 'angular'} and re.fullmatch(r'/api/[\w/-]+', href):
            yield href.split('/')[-1], href
        elif key == 'vue' and href.startswith('/api/') and '#' in href and title:
            yield title, href
        elif key == 'bootstrap' and re.fullmatch(r'/docs/5.3/(components|utilities|forms|helpers|layout)/[\w-]+/?', href):
            yield title, href
        elif key == 'tailwindcss' and re.fullmatch(r'/docs/[a-z-]+', href) and title:
            yield title, href
        elif key == 'vite' and re.fullmatch(r'/(guide|config)/[a-z-]+', href) and not title.startswith('Next page'):
            yield title, href
        elif key == 'sqlite' and re.fullmatch(r'lang_\w+.html', href):
            yield title, href


def refresh(folder):
    index = {}
    for key, url in SOURCES.items():
        raw = (folder / key).read_bytes()
        extract = symbols if url.endswith('.inv') else page_links
        entries = sorted(set(extract(key, raw)))
        if not entries or any(not name or urlsplit(urljoin(url, href)).netloc != urlsplit(url).netloc
                              for name, href in entries):
            raise ValueError(f'Invalid source index: {key}')
        print(key, len(entries), entries[0])
        index[key] = dict(url=url, digest=sha256(raw).hexdigest(), entries=entries)
    DIRECTORY.write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path)
    refresh(parser.parse_args().folder)
