import { intents } from './referenceSearchIntents.js';

function words(name) {
    return name.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .replace(/([a-z\d])([A-Z])/g, '$1 $2')
        .replace(/[_.-]+/g, ' ').trim().toLowerCase();
}

function intentTags(item, topic) {
    const tags = intents[topic]?.[item.title];
    return Array.isArray(tags) ? tags : [];
}

// Expand action phrases, never raw operators or words buried in example code.
const actions = new Map([
    ['create', ['make', 'define']], ['define', ['declare', 'create']],
    ['remove', ['delete', 'drop']], ['delete', ['remove']], ['add', ['insert']],
    ['combine', ['merge', 'join']], ['merge', ['combine']], ['sort', ['order']],
    ['load', ['read', 'import']], ['read', ['load']], ['save', ['export']],
    ['export', ['save']], ['find', ['locate']], ['show', ['display']],
    ['display', ['show']], ['iterate', ['loop through']], ['change', ['modify']],
]);
const prefixes = [
    ['matplotlib.pyplot.', 'plt.'], ['pandas.DataFrame.', 'df.'],
    ['pandas.Series.', 'series.'], ['pandas.', 'pd.'], ['numpy.', 'np.'],
    ['seaborn.', 'sns.'], ['Array.prototype.', 'array.'], ['String.prototype.', 'string.'],
];

function addPhrase(set, value) {
    if (typeof value !== 'string') return;
    const term = value.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!term || term.length > 90) return;
    set.add(term);
    const [verb, ...rest] = term.split(' ');
    if (rest.length) for (const alt of actions.get(verb) ?? []) set.add([alt, ...rest].join(' '));
}

// Return only additions so the same enrichment can be materialized offline.
export function enrich(item, topicId = item.technology_id) {
    const additions = new Set();
    for (const term of [...intentTags(item, topicId), ...(item.search_phrases ?? []), ...[item.aliases ?? []].flat()]) {
        addPhrase(additions, term);
    }
    addPhrase(additions, item.title);
    if (topicId === 'nodejs' && item.record_type === 'module_section') {
        addPhrase(additions, `node ${item.title}`);
        const specifier = item.description?.match(/\bnode:[a-z_]+\b/i)?.[0];
        if (specifier) additions.add(specifier.toLowerCase());
    }
    const heading = item.title.replace(/^(?:Grammar: |(?:\d+\.)+\s+)/, '');
    if (/[a-zA-Z]/.test(heading)) addPhrase(additions, words(heading.split('(')[0]));
    const name = item.title.replace(/^Grammar: /, '').split('(')[0].trim();
    if (/^[a-zA-Z_$][\w$.-]*$/.test(name)) {
        const member = name.split('.').at(-1);
        additions.add(name.toLowerCase());
        additions.add(words(name));
        additions.add(member.toLowerCase());
        additions.add(words(member));
        if (name.includes('.prototype.')) additions.add(name.replace('.prototype.', '.').toLowerCase());
        for (const [prefix, short] of prefixes) {
            if (name.startsWith(prefix)) additions.add(short + name.slice(prefix.length).toLowerCase());
        }
        if (name.endsWith('_stmt')) additions.add(words(name).replace(/ stmt$/, ' statement'));
        if (name.endsWith('_def')) additions.add(words(name).replace(/ def$/, ' definition'));
    }
    additions.delete('');
    for (const tag of item.tags ?? []) additions.delete(tag.toLowerCase());
    return [...additions];
}

export function prepare(entries, topicId) {
    return entries.map(item => {
        const topic = topicId ?? item.technology_id;
        const title = item.title.toLowerCase();
        const tags = [...new Set([...enrich(item, topic), ...(item.tags ?? []).map(tag => tag.toLowerCase())])];
        const aliases = [item.aliases ?? []].flat().filter(alias => typeof alias === 'string')
            .map(alias => alias.toLowerCase());
        const text = [title, ...tags, ...aliases, item.syntax, item.description, item.example,
            item.output, item.search_text, item.practice_prompt, item.dialect,
            item.record_type, item.source_version].join(' ').toLowerCase();
        return { item: { ...item, tags }, title, tags, text, aliases, topic, intent: intentTags(item, topic) };
    });
}

// Preserve literal operators and programming keywords (notably "for", "in", "if").
function phrase(query, topic) {
    let q = query.replace(/^how (?:to|do i|can i) /, '').replace(/([a-z0-9])\?$/, '$1');
    const names = [topic, { javascript: 'js', typescript: 'ts', nodejs: 'node', cpp: 'c++', csharp: 'c#' }[topic]];
    for (const name of names) {
        if (!name) continue;
        if (q.startsWith(`${name} `)) q = q.slice(name.length + 1);
        if (q.endsWith(` in ${name}`)) q = q.slice(0, -name.length - 4);
    }
    q = q.replace(/([\w.!])\(\)$/, '$1');
    return q.replace(/ (?:a|an|the) (?=[a-z])/g, ' ').trim() || query;
}

function rank(row, query, q, tokens) {
    const { title, tags, aliases, intent, text } = row;
    if (title === query) return 120;
    if (title === q) return 110;
    if (intent.includes(q)) return 100;
    if (aliases.includes(q) || tags.includes(q)) return 90;
    if (title.startsWith(q)) return 80;
    if (title.includes(q)) return 70;
    if (intent.some(tag => tag.includes(q))) return 60;
    if (tokens.every(token => title.includes(token))) return 50;
    if (tokens.every(token => title.includes(token) || tags.some(tag => tag.includes(token)))) return 40;
    if (text.includes(q)) return 20;
    return 10;
}

export function search(rows, query, difficulty = 'all', tag = '', syntaxOnly = false) {
    const raw = query.trim().toLowerCase().replace(/\s+/g, ' ');
    const filter = tag.trim().toLowerCase().replace(/^#(?=\w)/, '');
    const matches = [];
    const phrases = new Map();
    for (const row of rows) {
        const { item, tags, text, topic } = row;
        if (syntaxOnly && !['grammar_production', 'operator_reference'].includes(item.record_type)) continue;
        if (difficulty !== 'all' && item.difficulty?.toLowerCase() !== difficulty) continue;
        if (filter && !tags.includes(filter)) continue;
        let score = 0;
        if (raw) {
            if (!phrases.has(topic)) {
                const q = phrase(raw, topic);
                phrases.set(topic, { q, tokens: q.split(' ') });
            }
            const { q, tokens } = phrases.get(topic);
            if (!tokens.every(token => text.includes(token))) continue;
            // Exclude unrelated substrings such as logical, catalog and dialog.
            if (q === 'log' && !/\blog(?:\b|[0-9]|arithm|ging|ger)/.test(text)) continue;
            score = rank(row, raw, q, tokens);
        }
        matches.push({ item, score });
    }
    if (raw) matches.sort((a, b) => b.score - a.score);
    return matches.map(match => match.item);
}