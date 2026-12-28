import { isSourceLink, topicResources } from './catalogue.js';
import { lessonFor } from './cardLessons.js';

export function resourceLinks(meta, guide, item) {
    const candidates = [
        ['Card reference', item?.doc_link], ['Source material', item?.source_url],
        ['Documentation', item?.docs_url], ['Reference', item?.doc_url],
        ...(item ? lessonFor(item)?.resources ?? [] : []),
        ...topicResources(meta, guide).map(({ label, url }) => [label, url]),
    ];
    const links = [];
    const seen = new Set();
    for (const [label, url] of candidates) {
        if (!isSourceLink(url)) continue;
        const parsed = new URL(url);
        if (seen.has(parsed.href)) continue;
        seen.add(parsed.href);
        links.push({ label, url, host: parsed.hostname });
    }
    return links;
}

// Only built when a reader opens. No per-result scans, extra downloads or network calls.
export function detailIndex(entries, guide) {
    const titles = new Map();
    const examples = [];
    let practice;
    for (const row of entries) {
        if (row.id === guide?.example) practice = row;
        if (!titles.has(row.title)) titles.set(row.title, row);
        if (row.record_type === 'recipe' && row.example) examples.push(row);
    }
    return { titles, examples, practice: practice ?? examples[0] };
}

export function moreToRead(item, index) {
    const result = [];
    function offer(row) {
        if (row && row.id !== item.id && !result.includes(row) && result.length < 4) result.push(row);
    }
    for (const title of lessonFor(item)?.related ?? []) offer(index.titles.get(title));
    // Link directory pointers to exact worked child commands, when available.
    const prefix = item.title.toLowerCase() + ' ';
    for (const row of index.examples) if (row.title.toLowerCase().startsWith(prefix)) offer(row);
    return result;
}

export function availableExample(item, index) {
    const authored = lessonFor(item);
    if (authored?.example || item.example) return { row: item, code: authored?.example || item.example, direct: true };
    const other = moreToRead(item, index).find(row => row.example || lessonFor(row)?.example) ?? index.practice;
    if (!other) return null;
    return { row: other, code: lessonFor(other)?.example || other.example, direct: false };
}
