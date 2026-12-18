import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare, search } from './referenceSearch.js';

const rows = prepare([
    { title: 'Tutorial', example: 'np.array([1])', tags: ['array'], output: '42' },
    { title: 'numpy.array', syntax: 'numpy.array(object)', tags: ['np.array'], difficulty: 'advanced' },
    { title: 'Floor division', syntax: 'a // b', record_type: 'operator_reference', tags: ['math'] },
]);
test('alias outranks examples', () => assert.equal(search(rows, 'NP.array')[0].title, 'numpy.array'));
test('matches across fields and handles punctuation literally', () => {
    assert.equal(search(rows, 'array 42').length, 1);
    assert.equal(search(rows, '//')[0].title, 'Floor division');
    assert.equal(search(rows, '[(').length, 0);
});
test('filters combine with queries', () => {
    assert.equal(search(rows, 'array', 'advanced', 'np.array').length, 1);
    assert.equal(search(rows, '', 'all', 'array', true).length, 0);
    assert.equal(search(rows, '', 'all', '', true).length, 1);
});
