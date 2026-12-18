export function prepare(entries) {
    return entries.map(item => {
        const title = item.title.toLowerCase();
        const tags = item.tags.map(tag => tag.toLowerCase());
        const text = [title, ...tags, item.syntax, item.description, item.example,
            item.output, item.search_text, item.practice_prompt, item.dialect,
            item.record_type, item.source_version, item.aliases].join(' ').toLowerCase();
        return { item, title, tags, text };
    });
}

export function search(rows, query, difficulty = 'all', tag = '', syntaxOnly = false) {
    const q = query.trim().toLowerCase();
    const tokens = q.split(/\s+/);
    const matches = [];
    for (const { item, title, tags, text } of rows) {
        if (syntaxOnly && !['grammar_production', 'operator_reference'].includes(item.record_type)) continue;
        if (difficulty !== 'all' && item.difficulty?.toLowerCase() !== difficulty) continue;
        if (tag && !tags.includes(tag.toLowerCase())) continue;
        if (q && !tokens.every(token => text.includes(token))) continue;
        let score = 0;
        if (q) {
            if (title === q) score = 100;
            else if (tags.includes(q)) score = 75;
            else if (title.startsWith(q)) score = 50;
            else if (title.includes(q)) score = 25;
            else if (text.includes(q)) score = 10;
        }
        matches.push({ item, score });
    }
    if (q) matches.sort((a, b) => b.score - a.score);
    return matches.map(match => match.item);
}
