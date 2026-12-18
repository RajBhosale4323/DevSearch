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

// Return only additions so the same enrichment can be materialized offline.
export function enrich(item, topicId = item.technology_id) {
    const additions = new Set(intentTags(item, topicId));
    const name = item.title.replace(/^Grammar: /, '').split('(')[0].trim();
    if (/^[a-zA-Z_$][\w$.-]*$/.test(name)) {
        const member = name.split('.').at(-1);
        additions.add(name.toLowerCase());
        additions.add(words(name));
        additions.add(member.toLowerCase());
        additions.add(words(member));
        if (name.includes('.prototype.')) additions.add(name.replace('.prototype.', '.').toLowerCase());
        if (name.startsWith('pandas.DataFrame.')) additions.add(`df.${member.toLowerCase()}`);
    }
    additions.delete('');
    for (const tag of item.tags ?? []) additions.delete(tag.toLowerCase());
    return [...additions];
}

export function prepare(entries, topicId) {
    return entries.map(item => {
        const topic = topicId ?? item.technology_id;
        const title = item.title.toLowerCase();
        const tags = [...(item.tags ?? []).map(tag => tag.toLowerCase()), ...enrich(item, topic)];
        const aliases = [item.aliases ?? []].flat().filter(alias => typeof alias === 'string')
            .map(alias => alias.toLowerCase());
        const text = [title, ...tags, ...aliases, item.syntax, item.description, item.example,
            item.output, item.search_text, item.practice_prompt, item.dialect,
            item.record_type, item.source_version].join(' ').toLowerCase();
        return { item, title, tags, text, aliases, topic, intent: intentTags(item, topic) };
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
    const filter = tag.toLowerCase();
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
            score = rank(row, raw, q, tokens);
        }
        matches.push({ item, score });
    }
    if (raw) matches.sort((a, b) => b.score - a.score);
    return matches.map(match => match.item);
}
