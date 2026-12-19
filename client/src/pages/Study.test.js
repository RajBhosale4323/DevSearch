import test from 'node:test';
import assert from 'node:assert/strict';
import { languages, lessons, program } from './StudyData.js';
import { errors, findErrors } from './StudyErrors.js';

test('each task offers equivalent examples and guidance in every language', () => {
    assert.equal(new Set(lessons.map(item => item.task)).size, lessons.length);
    for (const lesson of lessons) {
        assert.deepEqual(Object.keys(lesson.examples), languages);
        assert.ok(lesson.output.trim());
        for (const language of languages) {
            const [code, hint] = lesson.examples[language];
            assert.ok(code.trim() && hint.trim());
            const source = program(language, code);
            if (language === 'Java') assert.match(source, /public class Main [\s\S]*public static void main/);
            if (language === 'C++') {
                assert.match(source, /#include <iostream>[\s\S]*int main\(\)/);
                assert.equal(source.includes('#include <vector>'), code.includes('std::vector'));
            }
        }
    }
});

test('functions are defined outside main before use', () => {
    const { examples } = lessons.find(item => item.task.includes('function'));
    for (const language of ['Java', 'C++']) {
        const source = program(language, examples[language][0]);
        assert.match(source, /int twice\(int n\)[\s\S]*\}[\s\S]*main\([\s\S]*twice\(6\)/);
    }
});

test('every diagnostic finds its own explanation first and has a correction', () => {
    assert.deepEqual(findErrors('   '), errors);
    for (const item of errors) {
        assert.equal(findErrors(item.title)[0], item);
        assert.ok(item.cause && item.fix && item.before && item.after);
        assert.notEqual(item.before, item.after);
    }
    for (const language of languages) {
        const matches = findErrors('', language);
        assert.ok(matches.length && matches.every(item => item.language === language));
    }
});

test('pasted diagnostics, aliases and partial names rank the intended explanation first', () => {
    for (const [query, expected] of [
        ["NameError: name 'points' is not defined", 'NameError'],
        ["Uncaught TypeError: Cannot read properties of null (reading 'name')", 'TypeError: Cannot read'],
        ['TypeError: scores.length is not a function', 'TypeError: is not a function'],
        ['java.lang.ArrayIndexOutOfBoundsException: Index 2 out of bounds for length 2', 'ArrayIndex'],
        ['  MISSING   semicolon ', 'Expected'],
        ['segfault', 'Segmentation'],
        ['indenta', 'IndentationError'],
    ]) assert.ok(findErrors(query)[0]?.title.startsWith(expected), query);
});

test('language filter composes with free text and unknown searches stay empty', () => {
    assert.equal(findErrors('not defined', 'JavaScript')[0].title, 'ReferenceError: is not defined');
    assert.equal(findErrors('not defined', 'Python')[0].title, 'NameError: name is not defined');
    assert.deepEqual(findErrors('NullPointerException', 'C++'), []);
    assert.deepEqual(findErrors('nonexistentdiagnostic'), []);
});
