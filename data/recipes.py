"""Original task cards. Layer these on the pinned inventories, never into their source counts."""
import hashlib
import json
import re


def cards():
    topics = {key: [] for key in ('javascript', 'numpy', 'pandas', 'python')}

    def add(group, intent, title, syntax, description, example, source, *queries, topic='javascript'):
        slug = re.sub('[^a-z0-9]+', '-', title.lower()).strip('-')
        url = 'https://developer.mozilla.org/en-US/docs/Web/API/' + source if topic == 'javascript' else source
        topics[topic].append(dict(
            id=f'{topic}:recipe:{slug}', technology_id=topic, title=title, syntax=syntax,
            description=description, example=example, tags=[group, intent], search_phrases=list(queries),
            category=group, record_type='recipe', difficulty='intermediate' if intent == 'optimize' else 'beginner',
            doc_link=url, docs_url=url, source_url=url, source_kind='editorial-recipe',
        ))

    add('web storage', 'build', 'localStorage',
        'window.localStorage',
        'Keep a non-sensitive preference across reloads on this origin. Read it on startup. If storage is blocked or full, keep using the in-memory value.',
        'let theme = "light";\ntry {\n  theme = localStorage.getItem("theme") ?? theme;\n} catch { /* use the default */ }\nfunction chooseTheme(next) {\n  theme = next;\n  try { localStorage.setItem("theme", next); }\n  catch { /* current page only */ }\n}\nchooseTheme("dark");',
        'Window/localStorage',
        'save theme after refresh',
        'persist settings',
        'local storage',
        'window.localStorage')
    add('web storage', 'build', 'sessionStorage',
        'window.sessionStorage',
        'Keep a draft through reloads in this tab, not as permanent storage.',
        'sessionStorage.setItem("step", "2");\nconsole.log(sessionStorage.getItem("step"));',
        'Window/sessionStorage',
        'session storage',
        'remember current tab')
    add('web storage', 'debug', 'localStorage.setItem()',
        'localStorage.setItem(key, value)',
        'Seeing [object Object]? Storage holds strings. Serialize a plain object on write and parse it on read.',
        'const prefs = { compact: true };\nlocalStorage.setItem("prefs", JSON.stringify(prefs));\nconsole.log(JSON.parse(localStorage.getItem("prefs")));',
        'Storage/setItem',
        'save object in localStorage',
        '[object Object]',
        'setItem')
    add('web storage', 'debug', 'localStorage.getItem()',
        'localStorage.getItem(key)',
        'A missing key returns null. Check spelling and origin. Catch invalid saved JSON and verify the shape before using it.',
        'let saved = [];\ntry {\n  const value = JSON.parse(localStorage.getItem("saved"));\n  if (Array.isArray(value)) saved = value;\n} catch { /* invalid JSON or storage unavailable */ }',
        'Storage/getItem',
        'getItem returns null',
        'read saved array')
    add('web storage', 'build', 'localStorage.removeItem()',
        'localStorage.removeItem(key)',
        'Reset one preference without clearing unrelated keys.',
        'localStorage.removeItem("theme");',
        'Storage/removeItem',
        'remove saved theme')
    add('dom', 'debug', 'document.querySelector()',
        'document.querySelector(selector)',
        'No match returns null. Check the selector and run after the markup exists, for example with a deferred script. Confirm the element before binding.',
        'const save = document.querySelector("#save");\nif (!save) throw new Error("Missing #save");\nsave.addEventListener("click", () => console.log("save"));',
        'Document/querySelector',
        "Cannot read properties of null (reading 'addEventListener')",
        'querySelector returns null',
        'find element')
    add('dom', 'build', 'document.querySelectorAll()',
        'document.querySelectorAll(selector)',
        'Select all current matches. This list does not update when new nodes appear.',
        'document.querySelectorAll(".error").forEach(el => { el.hidden = true; });',
        'Document/querySelectorAll',
        'select multiple elements')
    add('dom', 'build', 'element.classList',
        'element.classList.toggle(name)',
        'Toggle one class while preserving the rest. Toggle twice to check that the starting state returns.',
        'document.body.classList.toggle("dark");',
        'Element/classList',
        'toggle dark mode',
        'classList.toggle')
    add('dom', 'debug', 'element.innerHTML',
        'element.innerHTML = trustedMarkup',
        'This parses markup and replaces descendants, including nodes with handlers. Never insert untrusted input here. Use textContent for plain text.',
        'const box = document.createElement("div");\nbox.innerHTML = "<strong>Ready</strong>";',
        'Element/innerHTML',
        'innerHTML removes listeners')
    add('dom', 'build', 'node.textContent',
        'node.textContent = text',
        'Show literal text instead of interpreting it as HTML.',
        'const label = document.createElement("span");\nlabel.textContent = "<draft>";\ndocument.body.append(label);',
        'Node/textContent',
        'display user input safely')
    add('dom', 'build', 'document.createElement()',
        'document.createElement(tagName)',
        'A new element starts detached. Append it to make it visible.',
        'const item = document.createElement("p");\nitem.textContent = "Saved";\ndocument.body.append(item);',
        'Document/createElement',
        'add element')
    add('events', 'build', 'addEventListener()',
        'target.addEventListener(type, listener, options)',
        'Pass a function, not the result of calling it. Here only the first click triggers the callback.',
        'document.addEventListener("click", () => console.log("Clicked"), { once: true });',
        'EventTarget/addEventListener',
        'click',
        'onclick',
        'handle button click')
    add('events', 'debug', 'removeEventListener()',
        'target.removeEventListener(type, listener, capture)',
        'For cleanup use the same target, event, function reference and capture flag. A new arrow function will not match.',
        'const onResize = () => console.log(window.innerWidth);\nwindow.addEventListener("resize", onResize);\n// When the view closes:\nwindow.removeEventListener("resize", onResize);',
        'EventTarget/removeEventListener',
        'handler runs twice',
        'cleanup listener')
    add('events', 'build', 'keydown',
        'document.addEventListener("keydown", handler)',
        'Check the key and skip repeated presses for a one-shot shortcut.',
        'document.addEventListener("keydown", e => {\n  if (e.key === "Escape" && !e.repeat) console.log("Close");\n});',
        'Element/keydown_event',
        'keyboard shortcut')
    add('events', 'understand', 'Trace an event handler',
        'event.target → event.currentTarget',
        'Search the codebase for the selector and listener registration. Pause inside the callback, inspect the clicked node and listener host, then step into the state update.',
        'document.addEventListener("click", event => {\n  console.log(event.target, event.currentTarget);\n  debugger; // inspect the call stack in DevTools\n});',
        'Event/currentTarget',
        'trace click handler',
        'understand event delegation',
        'target vs currentTarget')
    add('events', 'optimize', 'Debounce search input',
        'clearTimeout(timer); timer = setTimeout(callback, delay);',
        'Keep the input responsive but wait for a pause before searching. Type quickly and count calls. This does not cancel requests already in flight.',
        'let timer;\ndocument.querySelector("#search").addEventListener("input", e => {\n  const query = e.target.value;\n  clearTimeout(timer);\n  timer = setTimeout(() => console.log("Search", query), 250);\n});',
        'Window/clearTimeout',
        'too many search requests',
        'debounce',
        'slow search')
    add('forms', 'debug', 'event.preventDefault()',
        'event.preventDefault()',
        'Handle submit on the form, not just the button. Cancel navigation before awaiting anything. Test with both Enter and a click.',
        'document.querySelector("form").addEventListener("submit", event => {\n  event.preventDefault();\n  console.log("Handled without reloading");\n});',
        'Event/preventDefault',
        'submit',
        'form reloads on submit',
        'stop page refresh')
    add('forms', 'build', 'FormData',
        'new FormData(form)',
        'Use name attributes, not just ids. Disabled fields are omitted. Use getAll for repeated names.',
        'const data = new FormData(document.querySelector("form"));\nconsole.log(data.getAll("tag"));',
        'FormData',
        'read form fields')
    add('forms', 'build', 'form.reportValidity()',
        'form.reportValidity()',
        'Set constraints such as required in HTML. Show native errors before continuing a custom action. Validate again on the server.',
        'const form = document.querySelector("form");\nif (form.reportValidity()) console.log("Valid");',
        'HTMLFormElement/reportValidity',
        'form validation')
    add('networking', 'debug', 'Response.ok',
        'if (!response.ok) throw new Error(String(response.status));',
        'A completed HTTP request can still return an error status. Check before parsing the body. Try a missing endpoint and inspect the status.',
        'async function load(url) {\n  const response = await fetch(url);\n  if (!response.ok) throw new Error(`HTTP ${response.status}`);\n  return response.json();\n}\nload("/items").catch(console.error);',
        'Response/ok',
        'fetch 404 not caught',
        'fetch failed',
        'handle http errors')
    add('networking', 'understand', 'XMLHttpRequest',
        'new XMLHttpRequest()',
        'Trace older requests from open to send. Inspect status in the load handler; error covers network failures.',
        'const req = new XMLHttpRequest();\nreq.open("GET", "/items");\nreq.onload = () => console.log(req.status);\nreq.onerror = () => console.warn("Network error");\nreq.send();',
        'XMLHttpRequest',
        'xhr',
        'ajax')
    add('networking', 'build', 'WebSocket',
        'new WebSocket(url)',
        'Use a WebSocket server, wait for open before sending, and close when the view unmounts.',
        'function connect(url) {\n  const socket = new WebSocket(url);\n  socket.onopen = () => socket.send("hello");\n  socket.onmessage = e => console.log(e.data);\n  return () => socket.close();\n}',
        'WebSocket',
        'live updates')
    add('networking', 'optimize', 'AbortController',
        'controller.abort()',
        'Cancel stale fetch work when leaving a view. Ignore intentional aborts but surface other failures.',
        'const controller = new AbortController();\nfetch("/items", { signal: controller.signal })\n  .catch(e => { if (e.name !== "AbortError") console.error(e); });\n// On cleanup:\ncontroller.abort();',
        'AbortController',
        'cancel fetch')
    add('browser', 'understand', 'window',
        'window.innerWidth',
        'Window is the browser page context. If server rendering complains, move browser work to client initialization.',
        'if (typeof window !== "undefined") console.log(window.innerWidth);',
        'Window',
        'window is not defined',
        'localStorage is not defined')
    add('browser', 'understand', 'navigator',
        'navigator.onLine',
        'Treat connectivity as a hint, not proof the server is reachable. Handle request failures too.',
        'console.log(navigator.onLine);',
        'Navigator/onLine',
        'offline status')
    add('browser', 'build', 'window.location',
        'window.location.search',
        'Read the current URL and parse a query parameter without splitting the string manually.',
        'const params = new URLSearchParams(window.location.search);\nconsole.log(params.get("q"));',
        'Window/location',
        'read query string')
    add('browser', 'build', 'history.pushState()',
        'history.pushState(state, "", url)',
        'Change the same-origin URL without reloading. Render the new view yourself and handle Back and Forward via popstate.',
        'window.addEventListener("popstate", () => console.log(location.search));\nhistory.pushState({}, "", "?page=2");\nconsole.log(location.search);',
        'History/pushState',
        'history',
        'change url without reload')
    add('modern apis', 'build', 'navigator.clipboard.writeText()',
        'await navigator.clipboard.writeText(text)',
        'Run on HTTPS from a user click. Report success only after the promise resolves.',
        'document.querySelector("#copy").onclick = async () => {\n  try { await navigator.clipboard.writeText("Hello"); }\n  catch { console.warn("Copy manually"); }\n};',
        'Clipboard/writeText',
        'copy to clipboard')
    add('modern apis', 'build', 'navigator.geolocation.getCurrentPosition()',
        'navigator.geolocation.getCurrentPosition(success, error)',
        'Use HTTPS and ask only after a user requests location. Offer manual input if unavailable or denied.',
        'function locate(onPosition) {\n  const fallback = () => console.warn("Enter city manually");\n  if (!navigator.geolocation) return fallback();\n  navigator.geolocation.getCurrentPosition(onPosition, fallback);\n}',
        'Geolocation/getCurrentPosition',
        'geolocation',
        'get current position')
    add('modern apis', 'optimize', 'IntersectionObserver',
        'new IntersectionObserver(callback)',
        'Defer work until a section enters the viewport instead of checking on every scroll. Stop observing after the first reveal.',
        'const observer = new IntersectionObserver(entries => {\n  for (const entry of entries) {\n    if (!entry.isIntersecting) continue;\n    entry.target.classList.add("visible");\n    observer.unobserve(entry.target);\n  }\n});\ndocument.querySelectorAll(".panel").forEach(el => observer.observe(el));',
        'IntersectionObserver',
        'lazy load',
        'scroll performance')
    add('arrays', 'debug', 'Fix a shape mismatch',
        'matrix + offsets[:, None]',
        'Compare shapes from the right. Dimensions must match or one must be 1. For one offset per row, turn (2,) into (2, 1) before adding to (2, 3).',
        'import numpy as np\nx = np.zeros((2, 3))\noffsets = np.array([4, 7])\ny = x + offsets[:, None]\nassert y.tolist() == [[4, 4, 4], [7, 7, 7]]',
        'https://numpy.org/doc/stable/user/basics.broadcasting.html',
        'operands could not be broadcast together',
        'broadcasting error', topic='numpy')
    add('arrays', 'optimize', 'Replace a numerical loop',
        'squares = x ** 2',
        'Square a numeric array in one vectorized operation. Compare outputs first, then time both paths on realistic data. Check dtype for overflow.',
        'import numpy as np\nx = np.arange(5, dtype=float)\nsquares = x ** 2\nnp.testing.assert_allclose(squares, [v*v for v in x])',
        'https://numpy.org/doc/stable/user/basics.ufuncs.html',
        'slow python loop',
        'vectorization', topic='numpy')
    add('data cleaning', 'debug', 'Keep rows with optional gaps',
        'df.dropna(subset=["price"])',
        'By default a missing optional field can discard a whole row. Specify required columns and check which records survive.',
        'import pandas as pd\ndf = pd.DataFrame({"price": [8, None], "note": [None, "ok"]})\nclean = df.dropna(subset=["price"])\nassert clean.index.tolist() == [0]',
        'https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.dropna.html',
        'dropna removed too many rows', topic='pandas')
    add('machine learning', 'debug', 'Split before fitting',
        'pipeline.fit(X_train, y_train)',
        'With independent samples, split before learning preprocessing statistics. A scikit-learn pipeline fits the scaler on training data only. This tiny example checks wiring, not model quality.',
        'from sklearn.model_selection import train_test_split\nfrom sklearn.pipeline import make_pipeline\nfrom sklearn.preprocessing import StandardScaler\nfrom sklearn.linear_model import LinearRegression\nX = [[1], [2], [3], [4], [5], [6]]\ny = [2, 4, 5, 8, 10, 11]\nX_train, X_test, y_train, y_test = train_test_split(\n    X, y, test_size=2, random_state=7)\nmodel = make_pipeline(StandardScaler(), LinearRegression())\nmodel.fit(X_train, y_train)\nassert len(model.predict(X_test)) == len(y_test)',
        'https://scikit-learn.org/stable/common_pitfalls.html',
        'data leakage',
        'train_test_split',
        'linear regression', topic='python')
    return topics


def supplements():
    if __package__:
        from .documentation import directory_rows
        from . import soup_cards, developer_guides
    else:
        from documentation import directory_rows
        import soup_cards, developer_guides
    by_topic = cards()
    by_topic['web-scraping'] = soup_cards.cards()
    for topic, guides in developer_guides.cards().items():
        by_topic.setdefault(topic, []).extend(guides)
    for topic, links in directory_rows():
        by_topic.setdefault(topic, []).extend(links)
    return by_topic


def attach(payload, additions):
    meta = payload['language']
    topic = meta['id']
    prefixes = (f'{topic}:recipe:', f'{topic}:docs:')
    base = [row for row in payload['results'] if not row['id'].startswith(prefixes)]
    if not all(row['id'].startswith(prefixes) and row['technology_id'] == topic for row in additions):
        raise ValueError(f'Incorrect supplemental row identity: {topic}')
    existing = {row['title'].casefold() for row in base + additions if row.get('record_type') != 'documentation'}
    # Prefer existing worked cards over duplicate directory links.
    rows = [row for row in additions if row.get('record_type') != 'documentation'
            or row['title'].casefold() not in existing]
    payload['results'] = base + rows
    meta['count'] = len(payload['results'])
    meta['directory_count'] = sum(row['record_type'] == 'documentation' for row in rows)
    meta['recipe_count'] = len(rows) - meta['directory_count']
    if topic == 'javascript':
        meta['scope_note'] = payload['source_manifest']['attribution'] + ' Selected browser APIs and practical recipes; not exhaustive.'
    elif topic == 'python' and 'Includes selected ML recipes.' not in meta['scope_note']:
        meta['scope_note'] += ' Includes selected ML recipes.'
    payload['version'] = hashlib.sha256(json.dumps(payload['results'], sort_keys=True).encode()).hexdigest()[:20]


def sync_recipes(public, *, check=False):
    for topic, additions in supplements().items():
        path = public / 'languages' / f'{topic}.json'
        original = path.read_text()
        payload = json.loads(original)
        attach(payload, additions)
        compact = original.startswith('{"')
        updated = json.dumps(payload, ensure_ascii=False, indent=None if compact else 2,
                             separators=(',', ':') if compact else None) + '\n'
        if updated != original:
            if check:
                raise SystemExit(f'Stale supplements: {topic}')
            path.write_text(updated)
