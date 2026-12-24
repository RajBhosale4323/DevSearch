const storageKey = 'devsearch_languages_v2';
const indexLifetime = 60_000;
let indexRequest;
let refreshAfter = 0;

function validLanguages(list) {
    return Array.isArray(list) && list.every(topic =>
        typeof topic?.id === 'string' && /^[a-z0-9_-]+$/.test(topic.id) &&
        typeof topic.name === 'string' && Number.isInteger(topic.count) &&
        (topic.scope_note == null || typeof topic.scope_note === 'string') &&
        (topic.aliases == null || (Array.isArray(topic.aliases) && topic.aliases.every(a => typeof a === 'string'))) &&
        (topic.folder == null || typeof topic.folder === 'string') &&
        (topic.sections == null || (Array.isArray(topic.sections) && topic.sections.every(s => typeof s === 'string')))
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

export class CatalogueError extends Error {
    constructor(kind, message) {
        super(message);
        this.kind = kind;
    }
}

async function download(url, label) {
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
        if (!response.ok) throw new CatalogueError('download', `Failed to load ${label} (HTTP ${response.status}).`);
        return await response.json();
    } catch (error) {
        if (error instanceof CatalogueError) throw error;
        if (error instanceof SyntaxError) throw new CatalogueError('invalid', `Invalid ${label} data.`);
        if (error.name === 'TimeoutError') throw new CatalogueError('timeout', 'Download timed out. Please retry.');
        throw new CatalogueError('network', 'Could not reach the catalogue. Check your connection.');
    }
}

async function fetchIndex() {
    const { version, languages, tasks = {}, guides } = await download('/data/index.json', 'topics') ?? {};
    if (typeof version !== 'string' || !validLanguages(languages)
        || (guides != null && !languages.every(topic => {
            const guide = guides[topic.id];
            return isSourceLink(guide?.learn) && ['intro', 'pitfall', 'example', 'try'].every(key =>
                typeof guide[key] === 'string' && guide[key].trim());
        })) || !tasks || typeof tasks !== 'object'
        || !Object.values(tasks).every(group => Array.isArray(group) && group.every(task =>
            Array.isArray(task) && task.length && task.every(text => typeof text === 'string')))) {
        throw new CatalogueError('invalid', 'Invalid topic index.');
    }
    try {
        window.localStorage.setItem(storageKey, JSON.stringify({ schema: 2, version, languages }));
    } catch { /* Keep using the in-memory index. */ }
    return { version, languages, tasks, guides: guides ?? {} };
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
    const data = await download(url, 'reference');
    if (data?.language?.id !== id || !Array.isArray(data.results) || !data.results.every(row =>
        typeof row?.id === 'string' && typeof row.title === 'string' && Array.isArray(row.tags) &&
        row.tags.every(tag => typeof tag === 'string'))) {
        throw new CatalogueError('invalid', 'Invalid topic data.');
    }
    return data.results;
}

export async function loadTopic(id, signal) {
    const index = await loadIndex();
    signal?.throwIfAborted();
    const meta = index.languages.find(topic => topic.id === id);
    if (!meta) throw new CatalogueError('missing', 'Topic not found.');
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
    return { meta, entries, guide: index.guides[id] };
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
    if (typeof url !== 'string' || !url.startsWith('https://')) return false;
    try {
        const parsed = new URL(url);
        return Boolean(parsed.hostname) && !parsed.username && !parsed.password;
    } catch { return false; }
}
// Only use URLs from a validated live manifest; never from cached topic labels.
export function topicResources(meta, guide) {
    if (!guide) return [];
    return [[`Learn ${meta.name}`, guide.learn], [`${meta.name} manual`, meta.docs_url]]
        .filter(([, url]) => isSourceLink(url))
        .map(([label, url]) => ({ label, url, host: new URL(url).hostname }));
}
