"""Emit a bounded runtime probe using the isolated reference interpreter."""

import inspect
import json
from importlib.metadata import version
from pathlib import Path

for line in Path(__file__).with_name("reference-requirements.txt").read_text().splitlines():
    package, pin = line.split("==")
    if version(package) != pin:
        raise SystemExit(f"Expected {line}, found {version(package)}")

import bs4
import matplotlib
import requests

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn

plt.switch_backend("Agg")
probes = {"web-scraping": {}, "matplotlib": {}, "seaborn": {}}
for topic, owner, prefix in [
    ("web-scraping", requests, "requests"),
    ("web-scraping", bs4.BeautifulSoup, "bs4.BeautifulSoup"),
    ("matplotlib", plt, "matplotlib.pyplot"),
    ("seaborn", seaborn, "seaborn"),
]:
    kind = "method" if inspect.isclass(owner) else "function"
    for name, fn in vars(owner).items():
        if (
            name.startswith("_")
            or not inspect.isfunction(fn)
            or fn.__module__.split(".")[0] != prefix.split(".")[0]
        ):
            continue
        title = prefix + "." + name
        parameters = [
            [p.name, p.kind.name, p.default is not inspect.Parameter.empty]
            for p in inspect.signature(fn).parameters.values()
        ]
        probes[topic][f"{topic}:api:{kind}:{title}"] = [title, parameters]
print(json.dumps(probes))
