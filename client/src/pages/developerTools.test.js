import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, maxLength, references, tools } from './developerTools.js';
import { prepare } from './referenceSearch.js';

test('a full traceback and a feature request can use worked topic recipes', () => {
    const error = "Traceback (most recent call last):\nModuleNotFoundError: No module named 'bs4'";
    assert.equal(analyze('fix', error, 'web-scraping', rows('web-scraping')).query, 'Install beautifulsoup4');
    assert.equal(analyze('build', 'save theme after refresh', 'javascript', rows('javascript')).query, 'localStorage');
});

function rows(id) {
    const file = new URL(`../../public/data/languages/${id}.json`, import.meta.url);
    return prepare(JSON.parse(readFileSync(file, 'utf8')).results, id);
}

test('uses diagnostic detail and topic, not the first TypeError in the library', () => {
    const result = analyze('fix', 'app.js\nTypeError: items.map is not a function', 'javascript');
    assert.equal(result.notes[0].line, 2);
    assert.match(result.notes[0].title, /not a function/);
    assert.ok(result.notes[0].example);
    assert.equal(analyze('fix', 'TypeError: unrelated', 'python').notes[0].example, undefined);
    assert.equal(analyze('fix', 'IndexError: list index out of range', 'java').notes[0].example, undefined);
    assert.match(analyze('fix', "NameError: name 'test' is not defined", 'python').notes[0].title, /NameError/);
});

test('walkthrough keeps source positions and skips standalone comments', () => {
    const result = analyze('explain', '\n// print(x)\nconst items = values.filter(Boolean);\nconsole.log(items);', 'javascript');
    assert.deepEqual(result.notes.map(note => [note.line, note.title]), [[3, 'Filter: filter'], [4, 'Output: console.log']]);
    assert.equal(analyze('explain', 'print(1)\n'.repeat(100), 'python').notes.length, 8);
});

test('feature templates include a check and avoid cross-language code', () => {
    const goal = 'remove duplicates';
    assert.match(analyze('build', goal, 'python').notes[0].example, /dict.fromkeys/);
    assert.match(analyze('build', goal, 'javascript').notes[0].example, /new Set/);
    assert.equal(analyze('build', goal, 'sql').notes[0].example, undefined);
    assert.match(analyze('build', 'search names', 'python').check, /Cat/);
    assert.equal(analyze('build', 'unknown task', 'rust').query, 'unknown task');
});

test('suggests conditional improvements and abstains on unrelated snippets', () => {
    assert.match(analyze('optimize', 'if (ids.includes(id)) {}', 'javascript').notes[0].example, /lookup.has/);
    assert.match(analyze('optimize', 'SELECT * FROM users', 'sql').notes[0].body, /column/);
    assert.equal(analyze('optimize', 'print(42)', 'python').notes.length, 0);
    const loops = analyze('optimize', 'for x in xs:\n    for y in ys:\n        print(x,y)\nfor z in zs:', 'python');
    assert.deepEqual(loops.notes.map(n => n.title), ['Inspect the loop body', 'Possible nested scan', 'Inspect the loop body']);
});

test('empty or over-limit text and executable-looking strings', () => {
    for (const key of Object.keys(tools)) {
        assert.equal(analyze(key, ' '.repeat(maxLength) + 'tail', 'python'), null);
        assert.doesNotThrow(() => analyze(key, 'throw new Error("never evaluate")', 'javascript'));
    }
});

test('all four examples return relevant first matches from the real Python catalogue', () => {
    const index = rows('python');
    const first = { fix: 'IndexError', explain: 'Grammar: function_def', build: 'dict.fromkeys', optimize: 'set' };
    for (const [key, config] of Object.entries(tools)) {
        const result = analyze(key, config[3], 'python');
        assert.ok(result.notes.length);
        assert.equal(references(index, result.query)[0].title, first[key]);
    }
    assert.deepEqual(references(index, '  '), []);
    assert.equal(references(rows('javascript'), 'console.log')[0].title, 'console.log()');
});
