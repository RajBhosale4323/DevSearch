import { intents, referenceRoutes } from './referenceSearchIntents.js';
import { errorIntent, fixSpelling } from './queryWords.js';
import { inSection } from './topicFolders.js';

const filler = new Set('how can could would do does i please a an the my this is are in of with for using'.split(' '));
function terms(text, javascript = false) {
    // Keep the legacy keyword in syntax searches, not prose like “sort with a comparator”.
    const withKeyword = javascript && /^(?:with|the with statement)$|\bwith (?:statement|keyword|grammar|reserved word|method)\b/i.test(text.trim());
    // Treat loop heads as units: stripping filler would turn `for await of`
    // into `await` and discard `for in` and `for of` entirely.
    if (javascript) text = text.replace(/\bfor (await(?: of)?|in|of)\b/gi, head => head.replaceAll(' ', '-'));
    return text.toLowerCase().replace(/([a-z0-9])\?$/, '$1').trim().split(/\s+/)
        .filter(word => !filler.has(word) || (javascript && word === 'this') || (withKeyword && word === 'with')
            || (word === 'for' && /\bfor loop\b/i.test(text)));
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
            const choices = [title, ...phrases].map(text => terms(text, topic.id === 'javascript').join(' ')).filter(Boolean);
            // Accept empty call notation for a reviewed static method, not for
            // a bare keyword (import and import() have distinct meanings).
            if (topic.id === 'javascript') {
                const method = title.match(/^(\w+\.\w+) \(/)?.[1]?.toLowerCase();
                if (method && choices.includes(method) && !choices.includes(`${method}()`)) {
                    choices.push(`${method}()`);
                }
                // Only extend reviewed receiver aliases, never infer bare names
                // shared by different receivers (e.g. string vs array slice).
                const prototype = title.toLowerCase().match(/^(\w+)\.prototype\.(\w+)\(\)$/);
                if (prototype) {
                    const [, receiver, name] = prototype;
                    for (const alias of [name, `${receiver}.${name}`]) {
                        if (choices.includes(alias) && !choices.includes(`${alias}()`)) choices.push(`${alias}()`);
                    }
                }
            }
            entries.push({ topic, title, names, choices, reference: Object.hasOwn(references, title) });
        }
    }
    return entries;
}

export function findTasks(index, text, section = 'All topics') {
    const query = errorIntent(fixSpelling(text.slice(0, 160).trim().toLowerCase().replace(/\s+/g, ' ').replace(/([a-z0-9])\?$/, '$1')
        .replace(/^(?:please )?(?:how (?:to|can i|do i|should i|would i)|show me how to) /, '')));
    if (query.length < 3 && !/^(?:in|=>?|<<|>>|\+\+?|--?|\*\*?|!!?|&&?|\|\|?|\?[?.:]?|[(),:~%/^]|[<>]=?|[!=+*%/&|^-]=)$/.test(query)) return [];
    // Admit a standalone division token, never paths or repeated slashes.
    const division = query.includes('/');
    if (division && query.replace(/(?:^| )\/=?(?= |$)/, '').includes('/')) return [];
    // Keep a literal `in` intact. Dropping it from `python in` would match
    // unrelated cross-language aliases that start with `python`.
    const qualifier = query.startsWith('in in ') ? query.slice(6) : query.endsWith(' in') && query.slice(0, -3);
    const scopedIn = qualifier && index.some(entry => entry.names.includes(qualifier));
    if (query === 'in' || scopedIn || !/[a-z]/.test(query)) {
        // Only literal titles or reviewed operator aliases, never partial punctuation.
        return index.filter(entry => (entry.title === (scopedIn ? 'in' : query)
            || (['!!', '?:', '? :'].includes(query) && entry.choices.includes(query))) && inSection(entry.topic, section)
            && (!scopedIn || entry.names.includes(qualifier)))
            .slice(0, 5).map(({ topic, title }) => ({ topic, title, score: 100 }));
    }
    const words = terms(query);
    // In JS, dropping the receiver keyword conflates 'arrow function this'
    // with 'arrow function' and leaves no terms for the keyword itself.
    const jsWords = /\b(?:this|with|for (?:await|in|of))\b/.test(query) ? terms(query, true) : words;
    if (!jsWords.length) return [];
    // A qualified specification signature can exceed the prose limit.
    // Only admit literal titles here, never partial or reordered matches.
    if (jsWords.length > 16) {
        if (!query.includes(' ( ') || division) return [];
        return index.filter(({ topic, title, names }) => {
            if (!inSection(topic, section)) return false;
            const literal = title.toLowerCase();
            return query === literal || names.some(name => query === `${name} ${literal}` || query === `${literal} in ${name}`);
        }).slice(0, 5).map(({ topic, title }) => ({ topic, title, score: 100 }));
    }
    const plain = words.join(' ');
    const matches = [];
    let previous, requested, needle, tokens, allowReorder, whole;
    for (const entry of index) {
        if (division && entry.title !== '/' && entry.title !== '/=') continue;
        const { topic, names, choices } = entry;
        if (topic !== previous) {
            previous = topic;
            if (!inSection(topic, section) || names.includes(query)) { needle = ''; continue; }
            // Keep compound topic names intact. Never strip C or R from arbitrary words.
            const prefix = names.find(name => query.startsWith(name + ' '));
            const suffix = names.find(name => query.endsWith(' in ' + name));
            requested = Boolean(prefix || suffix);
            // A saved alias may already include the topic inside a scoped question.
            const jsSyntax = topic.id === 'javascript' && jsWords !== words;
            whole = jsSyntax ? jsWords.join(' ') : plain;
            // In “js shift in JavaScript”, keep the scoped alias alongside
            // the unqualified needle so a bit-shift prefix cannot win.
            if (topic.id === 'javascript' && prefix && suffix) {
                whole = terms(query.slice(0, -suffix.length - 4), jsSyntax).join(' ');
            }
            tokens = requested ? terms(query.slice(prefix?.length ?? 0, suffix ? -suffix.length - 4 : undefined), jsSyntax)
                : jsSyntax ? jsWords : words;
            needle = tokens.join(' ');
            // An unordered match could reverse conversions or ignore a negation.
            allowReorder = tokens.length > 1 && !/\b(?:to|into|from|not|without)\b/.test(needle);
        }
        if (!needle) continue;
        let best = 0;
        for (const choice of choices) {
            // Keep the original CLI too: a Docker prefix is part of `docker logs`.
            if (choice === needle || choice === whole) { best = 100; break; }
            if (division) continue;
            if (choice.startsWith(needle) && needle.length >= 3) best = Math.max(best, 70);
            else if (tokens.length > 1 && choice.includes(needle)) best = Math.max(best, 60);
            else if (allowReorder && tokens.every(w => (' ' + choice + ' ').includes(' ' + w + ' '))) {
                best = Math.max(best, 40);
            }
        }
        // Don't let a title that lost its leading article displace an exact
        // alias ("super keyword" vs "The super Keyword").
        if (best === 100 && entry.title.toLowerCase() === `the ${needle}`) {
            best += query.includes(`the ${needle}`) ? 1 : -1;
        }
        // A complete loop head beats matches reduced to just "loop".
        if (best === 100 && topic.id === 'javascript' && /\bfor-(?:in|of|await)\b/.test(needle)) best++;
        if (best) matches.push({ topic, title: entry.title, score: best + (requested ? 30 : 0) - (entry.reference ? 1 : 0) });
    }
    // Break equal scores in favor of a literal title over a cross-language alias.
    return matches.sort((a, b) => b.score - a.score
        || Number(b.title.toLowerCase() === query) - Number(a.title.toLowerCase() === query)).slice(0, 5);
}
