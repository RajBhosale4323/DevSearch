import { intents, referenceRoutes } from './referenceSearchIntents.js';
import { errorIntent, fixSpelling } from './queryWords.js';
import { inSection } from './topicFolders.js';

const filler = new Set('how can could would do does i please a an the my this is are in of with for using'.split(' '));
function terms(text) {
    return text.toLowerCase().replace(/([a-z0-9])\?$/, '$1').trim().split(/\s+/)
        .filter(word => !filler.has(word) || (word === 'for' && /\bfor loop\b/i.test(text)));
}

// This is a map of public titles and task phrases, not the full API inventories.
// Prepare once per manifest. Loading a topic is still an explicit user action.
export function taskIndex(languages, tasks = {}) {
    const entries = [];
    for (const topic of languages) {
        const names = [topic.id, topic.name.toLowerCase(), ...(topic.aliases ?? []).map(a => a.toLowerCase())];
        const titles = new Map(Object.entries(intents[topic.id] ?? {}));
        const recipeByPhrase = new Map();
        for (const [title, ...phrases] of tasks[topic.id] ?? []) {
            titles.set(title, [...(titles.get(title) ?? []), ...phrases]);
            for (const phrase of phrases) recipeByPhrase.set(phrase.toLowerCase(), title);
        }
        const references = referenceRoutes[topic.id] ?? {};
        for (const [title, routes] of Object.entries(references)) {
            // A recipe can claim a directory name such as venv. Jump to its real
            // title, not a pointer that the topic search would immediately outrank.
            const target = titles.has(title) ? title : recipeByPhrase.get(title.toLowerCase()) ?? title;
            titles.set(target, [...(titles.get(target) ?? []), ...routes]);
        }
        for (const [title, phrases] of titles) {
            const choices = [title, ...phrases].map(text => terms(text).join(' ')).filter(Boolean);
            entries.push({ topic, title, names, choices, reference: Object.hasOwn(references, title) });
        }
    }
    return entries;
}

export function findTasks(index, text, section = 'All topics') {
    const query = errorIntent(fixSpelling(text.slice(0, 160).trim().toLowerCase().replace(/\s+/g, ' ').replace(/([a-z0-9])\?$/, '$1')
        .replace(/^(?:please )?(?:how (?:to|can i|do i|should i|would i)|show me how to) /, '')));
    if (query.length < 3 || query.includes('/') || !/[a-z]/.test(query)) return [];
    const words = terms(query);
    if (!words.length || words.length > 16) return [];
    const whole = words.join(' ');
    const matches = [];
    let previous, requested, needle, tokens, allowReorder;
    for (const entry of index) {
        const { topic, names, choices } = entry;
        if (topic !== previous) {
            previous = topic;
            if (!inSection(topic, section) || names.includes(query)) { needle = ''; continue; }
            // Keep compound topic names intact. Never strip C or R from arbitrary words.
            const prefix = names.find(name => query.startsWith(name + ' '));
            const suffix = names.find(name => query.endsWith(' in ' + name));
            requested = Boolean(prefix || suffix);
            tokens = requested ? terms(prefix ? query.slice(prefix.length) : query.slice(0, -suffix.length - 4)) : words;
            needle = tokens.join(' ');
            // An unordered match could reverse conversions or ignore a negation.
            allowReorder = tokens.length > 1 && !/\b(?:to|into|from|not|without)\b/.test(needle);
        }
        if (!needle) continue;
        let best = 0;
        for (const choice of choices) {
            // Keep the original CLI too: a Docker prefix is part of `docker logs`.
            if (choice === needle || choice === whole) { best = 100; break; }
            if (choice.startsWith(needle) && needle.length >= 3) best = Math.max(best, 70);
            else if (tokens.length > 1 && choice.includes(needle)) best = Math.max(best, 60);
            else if (allowReorder && tokens.every(w => (' ' + choice + ' ').includes(' ' + w + ' '))) {
                best = Math.max(best, 40);
            }
        }
        if (best) matches.push({ topic, title: entry.title, score: best + (requested ? 30 : 0) - (entry.reference ? 1 : 0) });
    }
    return matches.sort((a, b) => b.score - a.score).slice(0, 5);
}
