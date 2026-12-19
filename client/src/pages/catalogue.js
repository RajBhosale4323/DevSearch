const storageKey = 'devsearch_languages_v2';
const indexLifetime = 60_000;
let indexRequest;
let refreshAfter = 0;

function validLanguages(list) {
    return Array.isArray(list) && list.every(topic =>
        typeof topic?.id === 'string' && /^[a-z0-9_-]+$/.test(topic.id) &&
        typeof topic.name === 'string' && Number.isInteger(topic.count) &&
        (topic.scope_note == null || typeof topic.scope_note === 'string') &&
        (topic.aliases == null || Array.isArray(topic.aliases))
    );
}

// Saved labels are only a fallback for the topic grid, never a source of URLs.
export function savedLanguages() {
    try {
        const saved = JSON.parse(window.localStorage.getItem(storageKey));
        if (saved?.schema === 2 && validLanguages(saved.languages)) return saved.languages;
    } catch { /* Storage may be unavailable. */ }
    return [];
}

async function fetchIndex() {
    const response = await fetch('/data/index.json');
    if (!response.ok) throw new Error('Failed to load topics.');
    const { version, languages } = await response.json();
    if (typeof version !== 'string' || !validLanguages(languages)) {
        throw new Error('Invalid topic index.');
    }
    try {
        window.localStorage.setItem(storageKey, JSON.stringify({ schema: 2, version, languages }));
    } catch { /* Keep using the in-memory index. */ }
    return { version, languages };
}

// Navigating from the grid to a topic should not fetch the same index twice.
export function loadIndex() {
    if (!indexRequest || Date.now() >= refreshAfter) {
        refreshAfter = Date.now() + indexLifetime;
        indexRequest = fetchIndex().catch(error => {
            indexRequest = null;
            throw error;
        });
    }
    return indexRequest;
}

// Only retain the last selected public topic. One reader leaving must not
// cancel a download shared by the grid and the search route.
let lastTopic;

async function fetchEntries(url, id) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Could not load reference.');
    const data = await response.json();
    if (data.language?.id !== id || !Array.isArray(data.results)) throw new Error('Invalid topic data.');
    return data.results;
}

export async function loadTopic(id, signal) {
    const index = await loadIndex();
    signal?.throwIfAborted();
    const meta = index.languages.find(topic => topic.id === id);
    if (!meta) throw new Error('Topic not found.');
    const version = encodeURIComponent(meta.sha256 || index.version);
    const url = `/data/languages/${id}.json?v=${version}`;
    if (lastTopic?.url !== url) {
        const pending = fetchEntries(url, id).catch(error => {
            if (lastTopic?.pending === pending) lastTopic = null;
            throw error;
        });
        lastTopic = { url, pending };
    }
    const entries = await lastTopic.pending;
    signal?.throwIfAborted();
    return { meta, entries };
}

export function suggestTags(tags, query, limit = 100) {
    if (!query) return tags.slice(0, limit);
    const prefixes = [];
    const others = [];
    for (const tag of tags) {
        if (tag.startsWith(query)) prefixes.push(tag);
        else if (others.length < limit && tag.includes(query)) others.push(tag);
        if (prefixes.length === limit) break;
    }
    return prefixes.concat(others).slice(0, limit);
}

export function isSourceLink(url) {
    return typeof url === 'string' && url.startsWith('https://');
}
