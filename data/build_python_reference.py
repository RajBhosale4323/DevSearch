#!/usr/bin/env python3
"""Build DevSearch's Python-only reference data from official Python docs.

Target: Python 3.15.3. Sources are fetched from the versioned Python docs,
whose page titles are checked before data is written. The existing SQLite
reference database is intentionally read-only and is not touched.

Run from the repository root:
    python3 data/build_python_reference.py

For a safe draft build elsewhere:
    python3 data/build_python_reference.py --output-dir /path/to/draft
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import NotRequired, TypedDict

ROOT = Path(__file__).resolve().parents[1]
VERSION = "3.15.3"
DOCS_ROOT = "https://docs.python.org/3.15"
USER_AGENT = "DevSearch-Python-reference-builder/1.0 (official-docs indexing)"

REFERENCE_PAGES = [
    ("reference/introduction.html", "Language reference"),
    ("reference/lexical_analysis.html", "Lexical analysis"),
    ("reference/datamodel.html", "Data model"),
    ("reference/executionmodel.html", "Execution model"),
    ("reference/import.html", "Import system"),
    ("reference/expressions.html", "Expressions and operators"),
    ("reference/simple_stmts.html", "Simple statements"),
    ("reference/compound_stmts.html", "Compound statements"),
    ("reference/toplevel_components.html", "Top-level components"),
    ("builtins/stdtypes.html", "Built-in types and core protocols"),
]
DEFINITION_PAGES = [
    ("builtins/functions.html", "Built-in functions and constructors"),
    ("builtins/stdtypes.html", "Built-in types, methods, and protocols"),
    ("builtins/exceptions.html", "Built-in exceptions and members"),
]
GRAMMAR_PAGE = "reference/grammar.html"

# Language Reference section IDs mapped to the corresponding exact grammar
# production. Entries without a direct production retain the prose example and
# link to the official section; the full formal grammar is indexed separately.
SECTION_RULES = {
    "assignment-statements": "assignment",
    "augmented-assignment-statements": "augassign",
    "annotated-assignment-statements": "assignment",
    "the-if-statement": "if_stmt",
    "the-while-statement": "while_stmt",
    "the-for-statement": "for_stmt",
    "the-try-statement": "try_stmt",
    "the-with-statement": "with_stmt",
    "function-definitions": "function_def",
    "coroutine-functions": "function_def",
    "class-definitions": "class_def",
    "the-match-statement": "match_stmt",
    "type-aliases": "type_alias",
    "type-parameter-lists": "type_params",
    "conditional-expressions": "if_expression",
    "assignment-expressions": "assignment_expression",
    "lambda-expressions": "lambdef",
    "the-assert-statement": "assert_stmt",
    "the-pass-statement": "pass_stmt",
    "the-del-statement": "del_stmt",
    "the-return-statement": "return_stmt",
    "the-yield-statement": "yield_stmt",
    "the-raise-statement": "raise_stmt",
    "the-break-statement": "break_stmt",
    "the-continue-statement": "continue_stmt",
    "the-import-statement": "import_stmt",
    "the-global-statement": "global_stmt",
    "the-nonlocal-statement": "nonlocal_stmt",
    "coroutine-function-definition": "function_def",
    "the-async-for-statement": "for_stmt",
    "the-async-with-statement": "with_stmt",
    "except-clause": "except_block",
    "except-star": "except_star_block",
    "the-type-statement": "type_alias",
    "or-patterns": "or_pattern",
    "as-patterns": "as_pattern",
    "literal-patterns": "literal_pattern",
    "capture-patterns": "capture_pattern",
    "wildcard-patterns": "wildcard_pattern",
    "value-patterns": "value_pattern",
    "sequence-patterns": "sequence_pattern",
    "mapping-patterns": "mapping_pattern",
    "class-patterns": "class_pattern",
    "list-displays": "list",
    "set-displays": "set",
    "tuple-displays": "tuple",
    "dictionary-displays": "dict",
    "generator-expressions": "genexp",
    "formatted-string-literals": "fstring",
    "template-string-literals": "tstring",
}

CURATED_SECTION_EXAMPLES = {
    "assignment-statements": ("first, *rest = [1, 2, 3]\nprint(first, rest)", "1 [2, 3]"),
    "the-if-statement": ("score = 82\nif score >= 60:\n    result = 'pass'\nelse:\n    result = 'retry'\nprint(result)", "pass"),
    "the-while-statement": ("n = 3\nwhile n:\n    print(n)\n    n -= 1", "3\n2\n1"),
    "the-for-statement": ("for name in ['Ada', 'Lin']:\n    print(name)", "Ada\nLin"),
    "the-try-statement": ("try:\n    int('x')\nexcept ValueError:\n    print('invalid')", "invalid"),
    "the-match-statement": ("point = (0, 4)\nmatch point:\n    case (0, y): print(y)", "4"),
    "function-definitions": ("def square(n):\n    return n * n\nprint(square(4))", "16"),
    "class-definitions": ("class Greeter:\n    def greet(self, name):\n        return f'Hi, {name}'\nprint(Greeter().greet('Raj'))", "Hi, Raj"),
    "list-displays": ("print([n * n for n in range(4)])", "[0, 1, 4, 9]"),
    "set-displays": ("print(sorted({n % 3 for n in range(6)}))", "[0, 1, 2]"),
    "dictionary-displays": ("print({n: n * n for n in range(3)})", "{0: 0, 1: 1, 2: 4}"),
    "generator-expressions": ("total = sum(n * n for n in range(4))\nprint(total)", "14"),
    "assignment-expressions": ("if (size := len('python')) > 3:\n    print(size)", "6"),
    "conditional-expressions": ("age = 20\nprint('adult' if age >= 18 else 'minor')", "adult"),
    "lambda": ("double = lambda n: n * 2\nprint(double(5))", "10"),
    "formatted-string-literals": ("name = 'Raj'\nprint(f'Hello, {name}!')", "Hello, Raj!"),
    "triple-quoted-strings": ("text = '''two\nlines'''\nprint(text)", "two\nlines"),
    "raw-string-literals": ("path = r'C:\\new\\folder'\nprint(path)", "C:\\new\\folder"),
    "numeric-literals": ("print(0b1010, 0o12, 0xA, 1_000)", "10 10 10 1000"),
    "the-assert-statement": ("value = 4\nassert value > 0\nprint('ok')", "ok"),
    "the-type-statement": ("type Pair = tuple[int, int]", ""),
    "type-parameter-lists": ("def first[T](items: list[T]) -> T:\n    return items[0]", ""),
    "template-string-literals": ("name = 'Raj'\nmessage = t'Hello, {name}'", ""),
}

CURATED_BUILTIN_EXAMPLES = {
    "abs": ("print(abs(-7))", "7"),
    "all": ("print(all([True, 1, 'yes']))", "True"),
    "any": ("print(any([0, '', 'yes']))", "True"),
    "bool": ("print(bool([]), bool([0]))", "False True"),
    "dict": ("print(dict(name='Ada', year=1843))", "{'name': 'Ada', 'year': 1843}"),
    "enumerate": ("print(list(enumerate(['a', 'b'], start=1)))", "[(1, 'a'), (2, 'b')]"),
    "float": ("print(float('3.5'))", "3.5"),
    "int": ("print(int('42'))", "42"),
    "len": ("print(len('python'))", "6"),
    "list": ("print(list((1, 2, 3)))", "[1, 2, 3]"),
    "map": ("print(list(map(str, [1, 2])))", "['1', '2']"),
    "max": ("print(max([3, 8, 2]))", "8"),
    "min": ("print(min([3, 8, 2]))", "2"),
    "pow": ("print(pow(2, 5))", "32"),
    "print": ("print('Hello, Python')", "Hello, Python"),
    "range": ("print(list(range(4)))", "[0, 1, 2, 3]"),
    "set": ("print(sorted(set([2, 1, 2])))", "[1, 2]"),
    "sorted": ("print(sorted([3, 1, 2]))", "[1, 2, 3]"),
    "str": ("print(str(42))", "42"),
    "sum": ("print(sum([1, 2, 3]))", "6"),
    "tuple": ("print(tuple([1, 2]))", "(1, 2)"),
    "zip": ("print(list(zip([1, 2], ['a', 'b'])))", "[(1, 'a'), (2, 'b')]"),
    "frozenset": ("print(sorted(frozenset([2, 1, 2])))", "[1, 2]"),
}

class OperatorGroup(TypedDict):
    slug: str
    title: str
    tokens: list[str]
    syntax: str
    example: str
    output: str
    section: str
    tags: list[str]
    page: NotRequired[str]
    version_notes: NotRequired[list[str]]


OPERATOR_GROUPS: list[OperatorGroup] = [
    {
        "slug": "binary-arithmetic",
        "title": "Binary arithmetic operators",
        "tokens": ["+", "-", "*", "@", "/", "//", "%", "**"],
        "syntax": "x + y  |  x - y  |  x * y  |  x @ y  |  x / y  |  x // y  |  x % y  |  x ** y",
        "example": "print(7 + 2, 7 // 2, 7 % 2, 2 ** 3)",
        "output": "9 3 1 8",
        "section": "binary-arithmetic-operations",
        "tags": ["arithmetic", "addition", "subtraction", "multiplication", "division", "floor-division", "modulo", "exponentiation", "matrix-multiplication"],
    },
    {
        "slug": "unary-arithmetic",
        "title": "Unary arithmetic and inversion operators",
        "tokens": ["+x", "-x", "~x"],
        "syntax": "+x  |  -x  |  ~x",
        "example": "print(+3, -3, ~3)",
        "output": "3 -3 -4",
        "section": "unary-arithmetic-and-bitwise-operations",
        "tags": ["unary", "positive", "negative", "bitwise-inversion"],
        "version_notes": ["Bitwise inversion of bool values is deprecated since Python 3.12 and is planned to raise an error in Python 3.16."],
    },
    {
        "slug": "shifts",
        "title": "Shift operators",
        "tokens": ["<<", ">>"],
        "syntax": "x << n  |  x >> n",
        "example": "print(12 << 1, 12 >> 2)",
        "output": "24 3",
        "section": "shifting-operations",
        "tags": ["shift", "left-shift", "right-shift", "integer"],
    },
    {
        "slug": "bitwise-and",
        "title": "Bitwise AND operator",
        "tokens": ["&"],
        "syntax": "x & y",
        "example": "print(0b1100 & 0b1010)",
        "output": "8",
        "section": "binary-bitwise-operations",
        "tags": ["bitwise", "and", "integer"],
    },
    {
        "slug": "bitwise-xor",
        "title": "Bitwise XOR operator",
        "tokens": ["^"],
        "syntax": "x ^ y",
        "example": "print(0b1100 ^ 0b1010)",
        "output": "6",
        "section": "binary-bitwise-operations",
        "tags": ["bitwise", "xor", "exclusive-or", "integer"],
    },
    {
        "slug": "bitwise-or",
        "title": "Bitwise OR operator",
        "tokens": ["|"],
        "syntax": "x | y",
        "example": "print(0b1100 | 0b1010)",
        "output": "14",
        "section": "binary-bitwise-operations",
        "tags": ["bitwise", "or", "integer"],
    },
    {
        "slug": "comparisons",
        "title": "Comparison operators",
        "tokens": ["<", "<=", ">", ">=", "==", "!="],
        "syntax": "x < y  |  x <= y  |  x > y  |  x >= y  |  x == y  |  x != y",
        "example": "print(2 < 3, 3 == 3, 4 != 5)",
        "output": "True True True",
        "section": "comparisons",
        "tags": ["comparison", "ordering", "equality", "inequality", "chaining"],
    },
    {
        "slug": "membership",
        "title": "Membership operators",
        "tokens": ["in", "not in"],
        "syntax": "item in container  |  item not in container",
        "example": "print('py' in 'python', 4 not in [1, 2, 3])",
        "output": "True True",
        "section": "comparisons",
        "tags": ["membership", "container", "sequence"],
    },
    {
        "slug": "identity",
        "title": "Identity operators",
        "tokens": ["is", "is not"],
        "syntax": "left is right  |  left is not right",
        "example": "value = None\nprint(value is None, value is not False)",
        "output": "True True",
        "section": "comparisons",
        "tags": ["identity", "object-identity", "none"],
    },
    {
        "slug": "boolean-not",
        "title": "Boolean NOT operator",
        "tokens": ["not"],
        "syntax": "not x",
        "example": "print(not False)",
        "output": "True",
        "section": "boolean-operations",
        "tags": ["boolean", "logical-not", "truth-value"],
    },
    {
        "slug": "boolean-and",
        "title": "Boolean AND operator",
        "tokens": ["and"],
        "syntax": "x and y",
        "example": "print('ready' and 7)",
        "output": "7",
        "section": "boolean-operations",
        "tags": ["boolean", "logical-and", "short-circuit"],
    },
    {
        "slug": "boolean-or",
        "title": "Boolean OR operator",
        "tokens": ["or"],
        "syntax": "x or y",
        "example": "print('' or 'fallback')",
        "output": "fallback",
        "section": "boolean-operations",
        "tags": ["boolean", "logical-or", "short-circuit"],
    },
    {
        "slug": "assignment",
        "title": "Assignment operator",
        "tokens": ["="],
        "syntax": "target = expression",
        "example": "count = 2\ncount = count + 1\nprint(count)",
        "output": "3",
        "section": "assignment-statements",
        "page": "reference/simple_stmts.html",
        "tags": ["assignment", "binding", "name"],
    },
    {
        "slug": "augmented-assignment",
        "title": "Augmented assignment operators",
        "tokens": ["+=", "-=", "*=", "@=", "/=", "//=", "%=", "**=", "&=", "|=", "^=", ">>=", "<<="],
        "syntax": "target op= expression (op is one of + - * @ / // % ** & | ^ >> <<)",
        "example": "count = 4\ncount += 3\nprint(count)",
        "output": "7",
        "section": "augmented-assignment-statements",
        "page": "reference/simple_stmts.html",
        "tags": ["assignment", "in-place", "compound-assignment"],
    },
    {
        "slug": "assignment-expression",
        "title": "Assignment expression (walrus operator)",
        "tokens": [":="],
        "syntax": "name := expression",
        "example": "if (size := len('python')) > 3:\n    print(size)",
        "output": "6",
        "section": "assignment-expressions",
        "tags": ["assignment", "walrus", "named-expression"],
    },
    {
        "slug": "conditional-expression",
        "title": "Conditional expression",
        "tokens": ["if", "else"],
        "syntax": "value_if_true if condition else value_if_false",
        "example": "age = 20\nlabel = 'adult' if age >= 18 else 'minor'\nprint(label)",
        "output": "adult",
        "section": "conditional-expressions",
        "tags": ["conditional", "ternary", "expression"],
    },
    {
        "slug": "attribute-reference",
        "title": "Attribute reference operator",
        "tokens": ["."],
        "syntax": "object.attribute",
        "example": "text = 'python'\nprint(text.upper())",
        "output": "PYTHON",
        "section": "attribute-references",
        "tags": ["attribute", "primary", "member-access"],
    },
    {
        "slug": "subscription",
        "title": "Subscription operator",
        "tokens": ["[]"],
        "syntax": "container[key]",
        "example": "items = ['a', 'b']\nprint(items[1])",
        "output": "b",
        "section": "subscriptions-and-slicings",
        "tags": ["subscription", "indexing", "sequence", "mapping"],
    },
    {
        "slug": "slicing",
        "title": "Slicing operator",
        "tokens": [":"],
        "syntax": "sequence[start:stop:step]",
        "example": "print('python'[1:5:2])",
        "output": "yh",
        "section": "slicings",
        "tags": ["slice", "slicing", "sequence", "range"],
    },
    {
        "slug": "function-call",
        "title": "Call operator",
        "tokens": ["()"],
        "syntax": "callable(arguments)",
        "example": "print(len('python'))",
        "output": "6",
        "section": "calls",
        "tags": ["call", "function", "arguments", "primary"],
    },
]

class FirstPreParser(HTMLParser):
    """Extract the first preformatted block from the official grammar page."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.capture = False
        self.done = False
        self.parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "pre" and not self.done:
            self.capture = True

    def handle_endtag(self, tag: str) -> None:
        if tag == "pre" and self.capture:
            self.capture = False
            self.done = True

    def handle_data(self, data: str) -> None:
        if self.capture:
            self.parts.append(data)


class SectionParser(HTMLParser):
    """Collect nested Sphinx reference sections, prose, headings, and code."""

    BLOCK_TAGS = {"p", "li", "div", "blockquote", "dt", "dd", "ul", "ol", "tr", "h1", "h2", "h3", "h4", "h5", "h6"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.sections: list[dict] = []
        self.stack: list[dict] = []
        self.heading: tuple[str, dict] | None = None
        self.pre: dict | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attrs_map = dict(attrs)
        if tag == "section" and attrs_map.get("id"):
            section = {"id": attrs_map["id"], "heading": [], "body": [], "blocks": []}
            self.sections.append(section)
            self.stack.append(section)
        elif tag in {"h1", "h2", "h3", "h4", "h5", "h6"} and self.stack:
            self.heading = (tag, self.stack[-1])
        elif tag == "pre" and self.stack:
            self.pre = {"class": attrs_map.get("class", ""), "target": self.stack[-1], "parts": []}
        elif tag in self.BLOCK_TAGS and self.stack and self.pre is None:
            self.stack[-1]["body"].append(" ")

    def handle_endtag(self, tag: str) -> None:
        if self.pre is not None and tag == "pre":
            self.pre["target"]["blocks"].append({"class": self.pre["class"], "text": "".join(self.pre["parts"])})
            self.pre = None
        if self.heading is not None and tag == self.heading[0]:
            self.heading = None
        if tag == "section" and self.stack:
            self.stack.pop()
        elif tag in self.BLOCK_TAGS and self.stack and self.pre is None:
            self.stack[-1]["body"].append(" ")

    def handle_data(self, data: str) -> None:
        if self.pre is not None:
            self.pre["parts"].append(data)
        elif self.heading is not None:
            self.heading[1]["heading"].append(data)
        elif self.stack:
            self.stack[-1]["body"].append(data)


class DefinitionParser(HTMLParser):
    """Collect documented definitions from built-ins reference pages."""

    BLOCK_TAGS = {"p", "li", "div", "blockquote", "ul", "ol", "tr"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.records: list[dict] = []
        self.current: dict | None = None
        self.in_dt = False
        self.in_dd = False
        self.pre: dict | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attrs_map = dict(attrs)
        if tag == "dt" and attrs_map.get("id"):
            self.current = {"id": attrs_map["id"], "signature": [], "description": [], "blocks": []}
            self.records.append(self.current)
            self.in_dt = True
            self.in_dd = False
        elif tag == "dd" and self.current:
            self.in_dt = False
            self.in_dd = True
        elif tag == "pre" and self.current and self.in_dd:
            self.pre = {"class": attrs_map.get("class", ""), "parts": [], "target": self.current}
        elif tag in self.BLOCK_TAGS and self.current and self.in_dd and self.pre is None:
            self.current["description"].append(" ")

    def handle_endtag(self, tag: str) -> None:
        if self.pre is not None and tag == "pre":
            self.pre["target"]["blocks"].append({"class": self.pre["class"], "text": "".join(self.pre["parts"])})
            self.pre = None
        if tag == "dt":
            self.in_dt = False
        elif tag == "dd":
            self.in_dd = False
        elif tag in self.BLOCK_TAGS and self.current and self.in_dd and self.pre is None:
            self.current["description"].append(" ")

    def handle_data(self, data: str) -> None:
        if self.pre is not None:
            self.pre["parts"].append(data)
        elif self.current and self.in_dt:
            self.current["signature"].append(data)
        elif self.current and self.in_dd:
            self.current["description"].append(data)


def fetch_page(path: str) -> tuple[str, str]:
    url = f"{DOCS_ROOT}/{path}"
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status} while fetching {url}")
        content = response.read().decode("utf-8")
    title_match = re.search(r"<title>(.*?)</title>", content, re.I | re.S)
    title = html.unescape(re.sub(r"\s+", " ", title_match.group(1))).strip() if title_match else ""
    if f"Python {VERSION} documentation" not in title:
        raise RuntimeError(f"Expected Python {VERSION} docs at {url}; received title: {title!r}")
    return content, url


def clean_text(parts: list[str] | str) -> str:
    text = "".join(parts) if isinstance(parts, list) else parts
    text = html.unescape(text).replace("¶", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def concise_description(raw: str, limit: int = 700) -> str:
    text = clean_text(raw)
    if not text:
        return "Official Python reference entry; see the linked documentation for the complete definition and notes."
    # Keep a compact, readable summary while retaining an exact source link.
    chunks = re.split(r"(?<=[.!?])\s+(?=[A-Z`\"'(])", text)
    summary = " ".join(chunks[:2]).strip()
    if not summary:
        summary = text
    if len(summary) > limit:
        summary = summary[: limit - 1].rsplit(" ", 1)[0] + "…"
    return summary


def extract_version_notes(raw: str | list[str]) -> list[str]:
    """Keep concise version markers without copying whole documentation notes."""
    text = clean_text(raw)
    notes: list[str] = []
    pattern = re.compile(r"\b(Added|Changed|Deprecated|Removed)\s+(since|in)\s+version\s+(\d+\.\d+)(?:\.\d+)?", re.I)
    for match in pattern.finditer(text):
        verb = match.group(1).capitalize()
        relation = match.group(2).lower()
        note = f"{verb} {relation} Python {match.group(3)}."
        if note not in notes:
            notes.append(note)
    for match in re.finditer(r"(?:will|is planned to) raise an error in (?:version |Python )?(\d+\.\d+)(?:\.\d+)?", text, re.I):
        note = f"Planned to raise an error in Python {match.group(1)}."
        if note not in notes:
            notes.append(note)
    return notes


def reference_section_description(page_label: str, title: str) -> str:
    return f"{page_label} reference entry for {title}. Use the linked Python {VERSION} documentation for detailed rules, semantics, examples, and exceptions."


def definition_description(record_type: str, doc_id: str, root_type: str) -> str:
    if record_type == "built_in_function":
        return f"Built-in callable {doc_id}; the signature is listed above. See the official reference for accepted arguments, return behavior, side effects, and errors."
    if record_type == "built_in_type":
        return f"Built-in type {doc_id}; the signature is listed above. See the official reference for construction, value semantics, operations, and methods."
    if record_type == "built_in_type_member":
        return f"Documented member of the built-in {root_type} type. See the official reference for its behavior, return value, and side effects."
    if record_type == "built_in_exception":
        return f"Built-in exception class {doc_id}, part of Python's documented exception hierarchy. See the official entry for when it is raised."
    return f"Documented attribute or method of the built-in {root_type} exception class. See the official reference for its semantics."


def slugify(value: str) -> str:
    value = value.casefold().replace("+", "-plus-").replace("#", "-sharp-")
    return re.sub(r"[^a-z0-9]+", "-", value).strip("-")


def normalize_tags(values: list[str]) -> list[str]:
    out: list[str] = []
    for value in values:
        tag = slugify(value)
        if tag and tag not in out:
            out.append(tag)
    return out


def extract_example(blocks: list[dict]) -> tuple[str, str | None]:
    for block in blocks:
        code = block.get("text", "").strip()
        klass = block.get("class", "").casefold()
        if not code or "highlight" in klass or len(code) > 7000:
            continue
        if "doctest" not in klass and klass and "literal" not in klass:
            continue
        lines = code.splitlines()
        commands: list[str] = []
        outputs: list[str] = []
        saw_prompt = False
        for line in lines:
            stripped = line.lstrip()
            if stripped.startswith(">>>"):
                saw_prompt = True
                commands.append(stripped[3:].lstrip())
            elif stripped.startswith("...") and saw_prompt:
                commands.append(stripped[3:].lstrip())
            elif saw_prompt and stripped:
                outputs.append(line.rstrip())
        if saw_prompt:
            example = "\n".join(commands).strip()
            output = "\n".join(outputs).strip() or None
            if example:
                return example[:4000], output[:2000] if output else None
        # Sphinx leaves executable example blocks unclassed; grammar blocks use
        # the 'highlight' class and were skipped above.
        if not klass:
            return code[:4000], None
    return "", None


def parse_parameters(signature: str) -> list[str]:
    """Extract the first balanced argument list without parsing Python syntax."""
    start = signature.find("(")
    if start < 0:
        return []
    depth = 0
    quote: str | None = None
    escaped = False
    end = -1
    for index in range(start, len(signature)):
        char = signature[index]
        if quote:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                quote = None
            continue
        if char in {"'", '"'}:
            quote = char
        elif char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
            if depth == 0:
                end = index
                break
    if end < 0:
        return []
    body = signature[start + 1:end]
    parts: list[str] = []
    segment: list[str] = []
    round_depth = square_depth = curly_depth = 0
    quote = None
    escaped = False
    for char in body:
        if quote:
            segment.append(char)
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                quote = None
            continue
        if char in {"'", '"'}:
            quote = char
            segment.append(char)
        elif char == "(":
            round_depth += 1
            segment.append(char)
        elif char == ")":
            round_depth -= 1
            segment.append(char)
        elif char == "[":
            square_depth += 1
            segment.append(char)
        elif char == "]":
            square_depth -= 1
            segment.append(char)
        elif char == "{":
            curly_depth += 1
            segment.append(char)
        elif char == "}":
            curly_depth -= 1
            segment.append(char)
        elif char == "," and not (round_depth or square_depth or curly_depth):
            part = "".join(segment).strip()
            if part:
                parts.append(part)
            segment = []
        else:
            segment.append(char)
    part = "".join(segment).strip()
    if part:
        parts.append(part)
    return parts


def grammar_rules(grammar_text: str) -> dict[str, str]:
    pattern = re.compile(r"^([A-Za-z_][A-Za-z0-9_]*)(?:\[[^\]\n]+\])?\s*:", re.M)
    matches = list(pattern.finditer(grammar_text))
    result: dict[str, str] = {}
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(grammar_text)
        name = match.group(1)
        production = grammar_text[match.start():end].strip()
        production = "\n".join(line.rstrip() for line in production.splitlines()).strip()
        if name.startswith("invalid_"):
            continue
        if name in result:
            raise ValueError(f"Duplicate grammar production: {name}")
        result[name] = production
    if not result:
        raise ValueError("No grammar productions found in the official grammar page")
    return result


def grammar_tags(name: str, production: str) -> list[str]:
    tags = ["python", "grammar", "syntax", name]
    if "stmt" in name:
        tags.append("statement")
    if "expr" in name or name in {"expression", "expressions", "lambdef"}:
        tags.append("expression")
    if "pattern" in name or "match" in name:
        tags.append("pattern-matching")
    if "type" in name or "annotation" in name:
        tags.append("typing-syntax")
    if "import" in name:
        tags.append("imports")
    if "async" in production or "await" in production:
        tags.append("async")
    if "yield" in production or "yield" in name:
        tags.append("generator")
    terminals = re.findall(r"'([^']+)'|\"([^\"]+)\"", production)
    for pair in terminals:
        token = pair[0] or pair[1]
        if token and token.isidentifier() and len(token) > 1:
            tags.append(token)
    return normalize_tags(tags)[:24]


def related_section_for_rule(rule_name: str) -> str | None:
    for section_id, mapped_rule in SECTION_RULES.items():
        if mapped_rule == rule_name:
            return section_id
    return None


def build_section_records(page_path: str, page_label: str, source_hashes: dict[str, str]) -> list[dict]:
    content, page_url = fetch_page(page_path)
    source_hashes[page_path] = hashlib.sha256(content.encode("utf-8")).hexdigest()
    parser = SectionParser()
    parser.feed(content)
    page_key = slugify(Path(page_path).stem)
    page_records: list[dict] = []
    for section in parser.sections:
        title = clean_text(section["heading"])
        if not title:
            continue
        section_id = section["id"]
        source_url = f"{page_url}#{section_id}"
        description = reference_section_description(page_label, title)
        example, output = CURATED_SECTION_EXAMPLES.get(section["id"], ("", None))
        version_notes = extract_version_notes(section["body"])
        rule = SECTION_RULES.get(section_id)
        is_builtin_page = page_path == "builtins/stdtypes.html"
        record_type = "built_in_type_section" if is_builtin_page else "language_reference_section"
        section_kind = "built-ins" if is_builtin_page else "language-reference"
        page_records.append(make_record(
            record_id=f"python-reference-{page_key}-{slugify(section_id)}",
            title=title,
            syntax="",
            description=description,
            example=example,
            output=output,
            returns=None,
            difficulty=section_difficulty(section_id, page_label),
            tags=["python", section_kind, page_label, section_id],
            doc_url=source_url,
            record_type=record_type,
            category=page_label,
            parameters=[],
            version_compatibility=VERSION,
            source_url=source_url,
            provenance=f"Indexed from the Python {VERSION} {'Built-in Types' if is_builtin_page else 'Language Reference'} section {section_id!r}.",
            version_notes=version_notes,
        ))
        if rule:
            page_records[-1]["syntax"] = rule
            page_records[-1]["search_text"] = make_search_text(page_records[-1])
    return page_records


def section_difficulty(section_id: str, page_label: str) -> str:
    beginner_ids = {
        "expressions", "assignment-statements", "the-if-statement", "the-while-statement",
        "the-for-statement", "the-function-definition", "function-definitions", "class-definitions",
        "the-import-statement", "the-return-statement", "the-pass-statement", "the-break-statement",
        "the-continue-statement", "the-print-statement", "boolean-operations", "comparisons",
    }
    if section_id in beginner_ids:
        return "beginner"
    return "intermediate"


def make_record(*, record_id: str, title: str, syntax: str, description: str,
                example: str, output: str | None, returns: str | None,
                difficulty: str, tags: list[str], doc_url: str,
                record_type: str, category: str, parameters: list[str],
                version_compatibility: str, source_url: str, provenance: str,
                version_notes: list[str] | None = None) -> dict:
    notes = version_notes or []
    enriched_tags = ["python", *tags]
    if any("deprecated" in note.casefold() for note in notes):
        enriched_tags.append("deprecated")
    if any("added" in note.casefold() for note in notes):
        enriched_tags.append("version-added")
    if any("changed" in note.casefold() for note in notes):
        enriched_tags.append("version-changed")
    record = {
        "id": record_id,
        "technology_id": "python",
        "title": title,
        "syntax": syntax,
        "description": description,
        "example": example,
        "output": output,
        "returns": returns,
        "difficulty": difficulty,
        "tags": normalize_tags(enriched_tags),
        "doc_link": doc_url,
        "doc_url": doc_url,
        "parameters": parameters,
        "alternatives": [],
        "related_syntax": [],
        "search_text": "",
        "record_type": record_type,
        "category": category,
        "source_kind": "official-python-documentation",
        "source_version": VERSION,
        "version_notes": notes,
        "version_compatibility": version_compatibility,
        "active_in_version": VERSION,
        "introduced_in": None,
        "removed_in": None,
        "source_url": source_url,
        "provenance": provenance,
        "limitations": "Versioned documentation entry; version metadata does not infer the feature's original introduction date.",
    }
    record["search_text"] = make_search_text(record)
    return record


def make_search_text(record: dict) -> str:
    values = [record.get("title", ""), record.get("syntax", ""), record.get("description", ""),
              record.get("example", ""), record.get("returns") or "", " ".join(record.get("tags", [])),
              " ".join(record.get("version_notes", []))]
    return " ".join(value for value in values if value).casefold()


def build_definition_records(page_path: str, page_label: str, source_hashes: dict[str, str]) -> list[dict]:
    content, page_url = fetch_page(page_path)
    source_hashes[page_path] = hashlib.sha256(content.encode("utf-8")).hexdigest()
    parser = DefinitionParser()
    parser.feed(content)
    page_records: list[dict] = []
    for raw in parser.records:
        doc_id = raw["id"]
        signature = clean_text(raw["signature"])
        version_notes = extract_version_notes(raw["description"])
        if page_path.endswith("functions.html"):
            is_type = bool(re.search(r"\bclass\s+" + re.escape(doc_id) + r"\b", signature))
            record_type = "built_in_type" if is_type else "built_in_function"
            category = "Built-in type" if is_type else "Built-in function"
            tags = ["built-ins", "type-constructor" if is_type else "function", doc_id]
            root_type = doc_id
        elif page_path.endswith("stdtypes.html"):
            root_type = doc_id.split(".", 1)[0]
            if "." not in doc_id:
                record_type = "built_in_type"
                category = "Built-in type"
                tags = ["built-in-types", "type-constructor", root_type]
            else:
                record_type = "built_in_type_member"
                category = "Built-in type method or protocol"
                tags = ["built-in-types", "type-method", root_type, doc_id.rsplit(".", 1)[-1]]
        else:
            record_type = "built_in_exception" if "." not in doc_id else "exception_member"
            category = "Built-in exception" if "." not in doc_id else "Exception attribute or method"
            root_type = doc_id.split(".", 1)[0]
            tags = ["built-in-exceptions", "exception", root_type]
            if "." in doc_id:
                tags.append(doc_id.rsplit(".", 1)[-1])
        description = definition_description(record_type, doc_id, root_type)
        example, output = CURATED_BUILTIN_EXAMPLES.get(doc_id, ("", None))
        title = "__import__" if doc_id == "import__" else doc_id
        record = make_record(
            record_id=f"python-{slugify(record_type)}-{slugify(doc_id)}",
            title=title,
            syntax=signature,
            description=description,
            example=example,
            output=output,
            returns=None,
            difficulty="beginner" if doc_id in {"abs", "all", "any", "bool", "dict", "enumerate", "float", "int", "len", "list", "max", "min", "print", "range", "set", "sorted", "str", "sum", "tuple", "zip"} else "intermediate",
            tags=[*tags, page_label],
            doc_url=f"{page_url}#{doc_id}",
            record_type=record_type,
            category=category,
            parameters=parse_parameters(signature),
            version_compatibility=VERSION,
            source_url=f"{page_url}#{doc_id}",
            provenance=f"Indexed from the Python {VERSION} {page_label} entry {doc_id!r}.",
            version_notes=version_notes,
        )
        page_records.append(record)
    return page_records


def build_grammar_records(source_hashes: dict[str, str]) -> tuple[list[dict], dict[str, str]]:
    content, page_url = fetch_page(GRAMMAR_PAGE)
    source_hashes[GRAMMAR_PAGE] = hashlib.sha256(content.encode("utf-8")).hexdigest()
    parser = FirstPreParser()
    parser.feed(content)
    rules = grammar_rules("".join(parser.parts))
    records: list[dict] = []
    for name, production in rules.items():
        section_id = related_section_for_rule(name)
        doc_url = f"{DOCS_ROOT}/reference/grammar.html"
        if section_id:
            for page_path, _ in REFERENCE_PAGES:
                if page_path.endswith("simple_stmts.html") and section_id in {"assignment-statements", "augmented-assignment-statements"}:
                    doc_url = f"{DOCS_ROOT}/{page_path}#{section_id}"
                elif page_path.endswith("compound_stmts.html") and section_id not in {"assignment-statements", "augmented-assignment-statements"}:
                    doc_url = f"{DOCS_ROOT}/{page_path}#{section_id}"
                elif page_path.endswith("expressions.html") and section_id in {"conditional-expressions", "assignment-expressions", "lambda-expressions"}:
                    doc_url = f"{DOCS_ROOT}/{page_path}#{section_id}"
        records.append(make_record(
            record_id=f"python-grammar-{slugify(name)}",
            title=f"Grammar: {name}",
            syntax=production,
            description=f"Formal PEG production from the Python {VERSION} grammar. The syntax rule is included in full here; the official source link is optional provenance.",
            example="",
            output=None,
            returns=None,
            difficulty="intermediate",
            tags=grammar_tags(name, production),
            doc_url=doc_url,
            record_type="grammar_production",
            category="Formal grammar",
            parameters=[],
            version_compatibility=f"Python {VERSION} grammar snapshot",
            source_url=f"{page_url}#full-grammar-specification",
            provenance=f"Exact production extracted from the official Python {VERSION} full grammar page; parser error-recovery rules are not included in that published listing.",
        ))
    return records, rules


def build_operator_records(section_by_id: dict[tuple[str, str], dict]) -> list[dict]:
    records: list[dict] = []
    for item in OPERATOR_GROUPS:
        page_path = item.get("page", "reference/expressions.html")
        source_section = section_by_id.get((page_path, item["section"]))
        url = f"{DOCS_ROOT}/{page_path}#{item['section']}"
        tokens = ", ".join(item["tokens"])
        description = f"{item['title']} covers the operators {tokens}. The linked official reference explains their operand semantics and precedence."
        version_notes = list(item.get("version_notes", []))
        if source_section:
            for note in source_section.get("version_notes", []):
                if note not in version_notes:
                    version_notes.append(note)
        records.append(make_record(
            record_id=f"python-operator-{item['slug']}",
            title=item["title"],
            syntax=item["syntax"],
            description=description,
            example=item["example"],
            output=item["output"],
            returns=None,
            difficulty="beginner" if item["slug"] in {"binary-arithmetic", "comparisons", "boolean-not", "boolean-and", "boolean-or", "assignment"} else "intermediate",
            tags=["operators", "operator-reference", *item["tokens"], *item["tags"]],
            doc_url=url,
            record_type="operator_reference",
            category="Operators",
            parameters=[],
            version_compatibility=VERSION,
            source_url=url,
            provenance=f"Operator forms are documented in the Python {VERSION} Language Reference; examples are short DevSearch examples for the documented forms.",
            version_notes=version_notes,
        ))
    return records


def validate(records: list[dict], language: dict) -> dict:
    ids = [record["id"] for record in records]
    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate record IDs found")
    if not records:
        raise ValueError("Refusing to write an empty Python reference")
    required = {"id", "technology_id", "title", "syntax", "description", "example", "output", "difficulty", "tags", "doc_link", "doc_url", "parameters", "alternatives", "related_syntax", "search_text", "record_type", "source_version", "version_notes", "category", "source_url", "provenance"}
    for record in records:
        missing = required - record.keys()
        if missing:
            raise ValueError(f"{record.get('id')} is missing fields {sorted(missing)}")
        if record["technology_id"] != "python":
            raise ValueError(f"Non-Python technology in output: {record['id']}")
        if not record["title"] or not record["tags"] or not record["doc_url"].startswith("https://docs.python.org/3.15/"):
            raise ValueError(f"Invalid title, tags, or source URL in {record['id']}")
        if record["source_version"] != VERSION:
            raise ValueError(f"Unexpected source version in {record['id']}")
    counts: dict[str, int] = {}
    for record in records:
        counts[record["record_type"]] = counts.get(record["record_type"], 0) + 1
    if counts.get("grammar_production", 0) != 208:
        raise ValueError(f"Grammar coverage unexpectedly low: {counts.get('grammar_production', 0)}")
    if counts.get("built_in_function", 0) < 50:
        raise ValueError(f"Built-in function coverage unexpectedly low: {counts.get('built_in_function', 0)}")
    builtin_type_names = {record["title"] for record in records if record["record_type"] == "built_in_type"}
    required_types = {"bool", "bytearray", "bytes", "complex", "dict", "float", "frozendict", "frozenset", "int", "list", "memoryview", "object", "property", "range", "sentinel", "set", "slice", "str", "super", "tuple", "type"}
    if not required_types.issubset(builtin_type_names):
        raise ValueError(f"Missing built-in types: {sorted(required_types - builtin_type_names)}")
    if counts.get("built_in_type_section", 0) < 60:
        raise ValueError(f"Built-in type section coverage unexpectedly low: {counts.get('built_in_type_section', 0)}")
    if counts.get("built_in_exception", 0) < 30:
        raise ValueError(f"Built-in exception coverage unexpectedly low: {counts.get('built_in_exception', 0)}")
    if counts.get("operator_reference", 0) != len(OPERATOR_GROUPS):
        raise ValueError("Operator reference group count mismatch")
    language["count"] = len(records)
    return counts


def build(output_dir: Path) -> dict:
    source_hashes: dict[str, str] = {}
    section_records: list[dict] = []
    section_by_id: dict[tuple[str, str], dict] = {}
    for page_path, label in REFERENCE_PAGES:
        for record in build_section_records(page_path, label, source_hashes):
            section_records.append(record)
            # Keep plain section metadata for operator-summary composition.
            source_id = record["doc_url"].split("#", 1)[-1]
            source_path = record["doc_url"].split("/3.15/", 1)[-1].split("#", 1)[0]
            section_by_id[(source_path, source_id)] = record

    grammar_records, rules = build_grammar_records(source_hashes)
    # Fill direct syntax forms on readable Language Reference entries.
    for record in section_records:
        section_id = record["doc_url"].split("#", 1)[-1]
        rule_name = SECTION_RULES.get(section_id)
        if rule_name and rule_name in rules:
            record["syntax"] = rules[rule_name]
            record["search_text"] = make_search_text(record)

    definition_records: list[dict] = []
    for page_path, label in DEFINITION_PAGES:
        definition_records.extend(build_definition_records(page_path, label, source_hashes))
    operator_records = build_operator_records(section_by_id)

    records = [*section_records, *grammar_records, *definition_records, *operator_records]
    records.sort(key=lambda r: (r["category"].casefold(), r["title"].casefold(), r["id"]))

    source_manifest = {
        "documentation_version": VERSION,
        "documentation_root": DOCS_ROOT,
        "attribution": "Python Software Foundation, Python 3.15.3 documentation; source pages are linked per record.",
        "source_pages": [f"{DOCS_ROOT}/{path}" for path, _ in REFERENCE_PAGES]
            + [f"{DOCS_ROOT}/{path}" for path, _ in DEFINITION_PAGES]
            + [f"{DOCS_ROOT}/{GRAMMAR_PAGE}"],
        "source_sha256": source_hashes,
        "scope": [
            "Python language-reference sections and formal grammar",
            "built-in functions and constructors",
            "built-in types, their documented methods, and core protocols",
            "built-in exceptions and documented members",
            "operator forms and examples",
        ],
        "excluded": ["standard-library module APIs beyond built-in types", "third-party packages", "CPython C API"],
    }
    version_hash = hashlib.sha256(json.dumps({"version": VERSION, "sources": source_hashes, "ids": [r["id"] for r in records]}, sort_keys=True).encode()).hexdigest()[:20]
    language = {
        "id": "python",
        "name": "Python",
        "docs_url": f"{DOCS_ROOT}/reference/",
        "docs_home": f"{DOCS_ROOT}/",
        "scope_note": "Python 3.15.3 Language Reference, formal grammar, built-in functions/types/methods, exceptions, and operators. Standard-library module APIs and third-party packages are excluded.",
        "coverage_status": "versioned-official-reference-index",
        "source_snapshot": f"python-docs-{VERSION}-sha256:{version_hash}",
        "aliases": ["py"],
    }
    counts = validate(records, language)
    timestamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    language_file = {
        "version": version_hash,
        "generated_at": timestamp,
        "documentation_version": VERSION,
        "source_manifest": source_manifest,
        "language": language,
        "results": records,
    }
    index_file = {
        "version": version_hash,
        "generated_at": timestamp,
        "documentation_version": VERSION,
        "notice": "Python-only, version-pinned reference index. Records are indexed from the official Python documentation; the full standard library and third-party packages are out of scope.",
        "coverage": counts,
        "languages": [language],
    }
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "languages").mkdir(parents=True, exist_ok=True)
    (output_dir / "index.json").write_text(json.dumps(index_file, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (output_dir / "languages" / "python.json").write_text(json.dumps(language_file, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return {"version": VERSION, "records": len(records), "record_types": counts, "language_file": str(output_dir / "languages" / "python.json"), "index_file": str(output_dir / "index.json"), "snapshot": version_hash}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", default=str(ROOT / "client/public/data"), help="output data directory (default: client/public/data)")
    args = parser.parse_args()
    try:
        result = build(Path(args.output_dir).expanduser().resolve())
    except Exception as exc:
        print(f"Python reference build failed: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
