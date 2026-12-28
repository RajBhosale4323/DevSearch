import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, search } from './referenceSearch.js';
import { findTasks, taskIndex } from './taskSearch.js';
import { isSourceLink, topicResources } from './catalogue.js';
import { detailIndex, resourceLinks, availableExample, moreToRead } from './cardDetails.js';
import { lessonFor } from './cardLessons.js';

const read = path => JSON.parse(readFileSync(new URL(`../../public/data/${path}.json`, import.meta.url)));
const { languages, tasks, guides } = read('index');
const repo = 'https://github.com/RajBhosale4323/DevSearch';

for (const topic of ['git', 'github']) {
    test(`${topic}: connect, verify and troubleshoot an existing remote`, () => {
        const rows = prepare(read(`languages/${topic}`).results, topic);
        for (const text of ['git remote add origin', 'connect local repo to github', 'add remote', `git remote add origin ${repo}`]) {
            const [card] = search(rows, text);
            assert.equal(card?.title, 'git remote add origin', text);
            assert.ok(card.example.includes(`git remote add origin ${repo}`));
            assert.ok(!card.example.includes('@url:'));
            assert.equal(card.difficulty, 'beginner');
        }
        assert.equal(search(rows, 'remote origin already exists')[0]?.title, 'git remote set-url origin');
        assert.equal(search(rows, 'git remote -v')[0]?.title, 'git remote -v');
        assert.equal(search(rows, 'git remote get-url origin')[0]?.title, 'git remote get-url origin');
    });
}

test('CSS: button hover, input capability and keyboard focus are distinct', () => {
    const rows = prepare(read('languages/css').results, 'css');
    for (const q of [':hover', 'button:hover', 'change button color on hover', 'mouse over button', 'css hover effect']) {
        assert.equal(search(rows, q)[0]?.title, ':hover', q);
    }
    assert.equal(search(rows, 'hover')[0]?.record_type, 'descriptor');
    assert.equal(search(rows, '@media (hover: hover)')[0]?.title, 'hover');
    assert.equal(search(rows, 'keyboard focus ring')[0]?.title, ':focus-visible');
    const index = taskIndex(languages, tasks);
    for (const [q, title] of [['css :hover', ':hover'], ['change button color on hover', ':hover'],
        ['git remote add origin', 'git remote add origin'], ['github remote origin already exists', 'git remote set-url origin']]) {
        assert.equal(findTasks(index, q)[0]?.title, title, q);
    }
});

test('every topic has a distinct teaching link, lesson, named example and practice prompt', () => {
    assert.deepEqual(Object.keys(guides).sort(), languages.map(t => t.id).sort());
    for (const topic of languages) {
        const guide = guides[topic.id];
        assert.ok(guide.intro && guide.pitfall && guide.try, topic.id);
        assert.ok(isSourceLink(guide.learn) && isSourceLink(topic.docs_url));
        assert.notEqual(guide.learn, topic.docs_url, topic.id);
        const { results } = read(`languages/${topic.id}`);
        const practice = results.find(row => row.id === guide.example);
        assert.ok(practice?.example && practice.description, topic.id);
        for (const item of results) assert.ok(isSourceLink(item.doc_link), item.id);
    }
});

test('only valid secure links are offered in the reader', () => {
    for (const bad of [null, 'https://', 'https://@', 'http://example.com', 'https://user:pass@example.com', 'javascript:alert(1)']) {
        assert.equal(isSourceLink(bad), false, bad);
    }
    assert.equal(isSourceLink(repo), true);
});

test('a link-only card never claims a borrowed example; every entry retains its own source', () => {
    for (const meta of languages) {
        const guide = guides[meta.id];
        const { results } = read(`languages/${meta.id}`);
        const index = detailIndex(results, guide);
        const topic = topicResources(meta, guide);
        assert.equal(topic.length, 2, meta.id);
        assert.deepEqual(topicResources(meta, undefined), []);
        for (const item of results) {
            const links = resourceLinks(meta, guide, item);
            assert.equal(new Set(links.map(link => link.url)).size, links.length);
            assert.ok(links.some(link => link.url === item.doc_link), item.id);
            assert.ok(links.length >= 2, item.id);
            const example = availableExample(item, index);
            assert.ok(example.code && example.row.technology_id === meta.id, item.id);
            assert.equal(example.direct, example.row.id === item.id);
            if (item.record_type === 'documentation') assert.equal(example.direct, false, item.id);
            for (const title of lessonFor(item)?.related ?? []) {
                assert.ok(moreToRead(item, index).some(row => row.title === title), `${item.title} → ${title}`);
            }
        }
    }
});
