// Score contiguous word spans, not arbitrary character fragments (e.g. "is" in "list").
// Keep queries bounded, and never build every permutation of slash alternatives.
const filler = new Set('a an the of for my this that is are i do can please to in on with using'.split(' '));
const alternatives = /^[\p{L}\d_]+(?:\/[\p{L}\d_]+)+$/u;
export function compileSentence(phrase) {
    const cleaned = phrase.replace(/^(?:please )?(?:how (?:to|do i|can i|would i|should i)|what is|can you) /, '')
        .replace(/^(?:find|get|check|calculate|determine|show me|tell me) (?:the )?(?=\S+\s)/, '')
        .replace(/^how many (?:items|elements|values)\b/, 'count')
        .replace(/^how many /, 'count ')
        .replace(/^convert (.+) into /, 'convert $1 to ')
        .replace(/\bdata frame\b/g, 'dataframe')
        .replace(/\s+\/\s+/g, '/').replace(/,\s+|\s+or\s+/g, '/')
        .replace(/\/or /g, '/').replace(/([a-z\d])[?.!]$/, '$1');
    const parts = cleaned.split(' ').slice(0, 32);
    // Literal values are constraints, not optional keywords (e.g. array 42).
    if (parts.some(term => /^\d+$/.test(term))) return null;
    const groups = [];
    for (const part of parts) {
        if (filler.has(part) && !(part === 'for' && parts.includes('loop'))) continue;
        if (alternatives.test(part)) groups.push([...new Set(part.split('/'))]);
        else if (/^[\p{L}\d_]+$/u.test(part)) groups.push([part]);
        else return null; // Operators, paths and qualified API names use literal search.
    }
    if (!groups.length || (groups.length === 1 && groups[0].length === 1 && parts.length === 1)) return null;
    const positions = new Map();
    groups.forEach((group, index) => {
        for (const word of group) {
            if (!positions.has(word)) positions.set(word, []);
            positions.get(word).push(index);
        }
    });
    // Each alternative passed the letters/digits/underscore check above. Compile once
    // per query, not per field, and preserve word boundaries on Unicode text.
    const pattern = new RegExp(`(?<![\\p{L}\\d_])(?:${[...positions.keys()].join('|')})(?![\\p{L}\\d_])`, 'gu');
    return { groups, positions, pattern };
}

// A run of n matching words ends n substrings. Count the strongest run at each
// query position once, so repeated tags or long examples cannot inflate scores.
export function matchSentence(row, plan) {
    const { groups, positions, pattern } = plan;
    let strengths, spans, matched;
    // Adjacent hits extend a run only within one field or tag. No token arrays
    // or maps are allocated for words that do not occur in this query.
    for (let weight = 5; weight >= 1; weight--) {
        const field = row.fields[weight];
        if (!field) continue;
        let previousEnd = -1;
        let previousRuns;
        let hit;
        while ((hit = pattern.exec(field)) !== null) {
            if (!strengths) {
                strengths = new Uint8Array(groups.length);
                spans = new Uint8Array(groups.length);
                matched = new Array(groups.length);
            }
            const adjacent = hit.index === previousEnd + 1 && field[previousEnd] === ' ';
            const runs = [];
            for (const i of positions.get(hit[0])) {
                const length = 1 + (adjacent ? previousRuns[i - 1] || 0 : 0);
                runs[i] = length;
                spans[i] = Math.max(spans[i], length);
                if (!strengths[i]) {
                    strengths[i] = weight;
                    matched[i] = hit[0];
                }
            }
            previousRuns = runs;
            previousEnd = pattern.lastIndex;
        }
    }
    if (!strengths) return null;
    let hits = 0, quality = 0, consecutive = 0;
    for (let i = 0; i < groups.length; i++) {
        if (!strengths[i]) continue;
        hits++;
        quality += strengths[i];
        consecutive += spans[i] - 1;
    }
    // A single incidental mention in a description is not a useful partial hit.
    if (!hits || (hits === 1 && quality < 3)) return null;
    return { hits, consecutive, quality, terms: matched.filter(Boolean), total: groups.length };
}