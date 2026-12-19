from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
import json

HERE = Path(__file__).resolve().parent
URLS = json.loads((HERE / 'sources.json').read_text())
CACHE = HERE / 'cache'


def fetch(key):
    with urlopen(URLS[key], timeout=60) as response:
        data = response.read()
    (CACHE / key).write_bytes(data)
    print(key, len(data))


if __name__ == '__main__':
    CACHE.mkdir(exist_ok=True)
    with ThreadPoolExecutor(6) as pool:
        futures = {key: pool.submit(fetch, key) for key in URLS}
        for key, future in futures.items():
            if future.exception():
                print(key, future.exception())
    if any(f.exception() for f in futures.values()):
        raise SystemExit(1)
