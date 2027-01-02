import { compileSentence, matchSentence } from './sentenceSearch.js';
import { intents, referenceRoutes } from './referenceSearchIntents.js';
import { errorIntent, fixSpelling } from './queryWords.js';

function words(name) {
    return name.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .replace(/([a-z\d])([A-Z])/g, '$1 $2')
        .replace(/[_.-]+/g, ' ').trim().toLowerCase();
}

// Scope by stable identity: the JS catalogue also has function and string length cards.
const sizeTerms = ['size array', 'array size', 'length array', 'array length', 'number of elements', 'count elements'];
const collectionSizes = {
    'python-built-in-function-len': [...sizeTerms, 'size list', 'list size', 'count list', 'length list', 'list length', 'size vector'],
    'javascript-specification-clause-length-36be443fbc87': [...sizeTerms, 'array.length', 'size list'],
    'numpy:api:function:numpy.size': [...sizeTerms, 'size vector', 'size list', 'total elements'],
    'sql-function-or-operator-cardinality-7d581127ca30': [...sizeTerms, 'total elements'],
    'cpp-grammar-postfix-expression-149bbf8b': ['vector.size', 'vector size', 'size vector', 'length vector', 'list size', 'size list'],
};

function intentTags(item, topic) {
    const extra = collectionSizes[item.id];
    const tags = intents[topic]?.[item.title];
    const base = Array.isArray(tags) ? tags : [];
    return Array.isArray(extra) ? [...base, ...extra] : base;
}

// Expand action phrases, never raw operators or words buried in example code.
const actions = new Map([
    ['create', ['make', 'define']], ['define', ['declare', 'create']],
    ['remove', ['delete', 'drop']], ['delete', ['remove']], ['add', ['insert']],
    ['combine', ['merge', 'join']], ['merge', ['combine']], ['sort', ['order']],
    ['load', ['read', 'import']], ['read', ['load']], ['save', ['export']],
    ['export', ['save']], ['find', ['locate']], ['show', ['display']],
    ['display', ['show']], ['iterate', ['loop through']], ['change', ['modify']],
    ['list', ['show', 'view']], ['check', ['inspect', 'verify']], ['view', ['show', 'see']],
    ['build', ['make']], ['parse', ['decode']], ['validate', ['check']], ['count', ['number of']],
    ['filter', ['select matching']], ['split', ['divide']], ['update', ['change']],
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
    const space = term.indexOf(' ');
    if (space < 0) return;
    const alternatives = actions.get(term.slice(0, space));
    if (alternatives) {
        for (const verb of alternatives) set.add(verb + term.slice(space));
    }
}

function aliasesFor(item) {
    if (Array.isArray(item.aliases)) return item.aliases;
    return typeof item.aliases === 'string' ? [item.aliases] : [];
}

// Return only additions so the same enrichment can be materialized offline.
export function enrich(item, topicId = item.technology_id) {
    const additions = new Set();
    for (const term of intentTags(item, topicId)) addPhrase(additions, term);
    for (const term of item.search_phrases ?? []) addPhrase(additions, term);
    for (const term of aliasesFor(item)) addPhrase(additions, term);
    addPhrase(additions, item.title);
    if (item.id === 'python-grammar-for-stmt') addPhrase(additions, 'for loop');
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
    return entries.map(source => {
        // A short usage example for the member-call grammar, not a new library entry.
        const item = source.id === 'cpp-grammar-postfix-expression-149bbf8b' && !source.example
            ? { ...source, example: '#include <vector>\nint main() {\n    std::vector<int> values{3, 5, 8};\n    auto count = values.size(); // 3 elements\n}' }
            : source;
        const topic = topicId ?? item.technology_id;
        const title = item.title.toLowerCase();
        const tags = [...new Set([...enrich(item, topic), ...(item.tags ?? []).map(tag => tag.toLowerCase())])];
        const aliases = aliasesFor(item).filter(alias => typeof alias === 'string')
            .map(alias => alias.toLowerCase());
        const references = referenceRoutes[topic];
        const routes = references && Object.hasOwn(references, item.title) ? references[item.title] : null;
        const text = [title, ...tags, ...aliases, item.syntax, item.description, item.example,
            item.output, item.search_text, item.practice_prompt, item.dialect,
            item.record_type, item.source_version].join(' ').toLowerCase();
        // A curated public call should beat a generated abstract-operation tag.
        const curatedCall = topic === 'javascript' && item.example && item.output && (
            item.record_type === 'grammar_production' ? item.task_phrases
                : ['specification_clause', 'punctuator', 'reserved_word'].includes(item.record_type)
                    && (item.task_phrases ?? item.search_phrases));
        const intent = curatedCall
            ? [...intentTags(item, topic), ...curatedCall.map(term => term.toLowerCase())]
            : intentTags(item, topic);
        // Match article-stripped questions without turning a read into a write
        // (e.g. 'replace an empty string' vs 'replace empty string with default').
        if (curatedCall && (item.task_phrases || ['punctuator', 'reserved_word'].includes(item.record_type))) {
            // A scoped title may lose an article too (Properties of the Function Constructor).
            for (const term of [title, ...curatedCall]) {
                const normalized = term.toLowerCase().replace(/ (?:a|an|the) (?=[a-z])/g, ' ');
                if (!intent.includes(normalized)) intent.push(normalized);
            }
        }
        // Fields are ordered by relevance. Newlines prevent matches spanning two tags.
        const fields = ['', item.description?.toLowerCase(), item.syntax?.toLowerCase(),
            tags.join('\n'), title, intent.join('\n')];
        return { item: { ...item, tags }, title, tags, text, aliases, topic, intent, fields, routes };
    });
}

// Preserve literal operators and programming keywords (notably "for", "in", "if").
function phrase(query, topic) {
    let q = fixSpelling(query).replace(/^(?:please )?(?:how (?:to|do i|can i|would i|should i)|can you|show me how to) /, '')
        .replace(/([a-z0-9])\?$/, '$1');
    q = q.replace(/^(?:get rid of|take out) /, 'remove ')
        .replace(/^count (?:the )?(?:items|elements|values) (?:in|of) (?:my |a |the )?/, 'count ')
        .replace(/^add (?:a |an )?new item /, 'add item ')
        .replace(/^replace all missing values /, 'replace missing values ');
    const names = [topic, { javascript: 'js', typescript: 'ts', nodejs: 'node', cpp: 'c++', csharp: 'c#',
        python: 'py', numpy: 'np', pandas: 'pd', kubernetes: 'k8s', 'scikit-learn': 'sklearn',
        pytorch: 'torch', tensorflow: 'tf', reactrouter: 'react router' }[topic]];
    for (const name of names) {
        if (!name) continue;
        if (q.startsWith(`${name} `)) q = q.slice(name.length + 1);
        if (q.endsWith(` in ${name}`)) q = q.slice(0, -name.length - 4);
    }
    if (topic === 'python') q = errorIntent(q);
    // Keep calls distinct from bare keywords and global-object directory entries.
    if (topic !== 'javascript' || !['super()', 'import()', 'function()', 'array()'].includes(q)) q = q.replace(/([\w.!])\(\)$/, '$1');
    q = q.replace(/ (?:a|an|the) (?=[a-z])/g, ' ')
        .replace(/^how many (rows|columns) (?:are in|does) (?:my |the )?(?:dataframe|data frame|df)(?: have)?$/, 'count $1 dataframe')
        .replace(/^convert (.+) into /, 'convert $1 to ')
        .trim() || query;
    // Only parameterize row counts in a complete preview request. Other numbers stay literal.
    if (topic === 'pandas' && /^(?:(?:select|show|get|display|view) )?(?:first|top) (?:\d{1,9}|five) rows?(?: (?:of|from|in) (?:dataframe|df))?$/.test(q)) {
        return 'select first n rows';
    }
    return q;
}

function rank(row, query, q, tokens) {
    const { title, tags, aliases, intent, text } = row;
    // Documentation pointers must not displace a worked answer to a curated task.
    if (row.item.record_type === 'documentation' && (title === query || title === q)) return 95;
    // ECMA-262 illustrates its notation with simplified versions of real rules.
    // Keep those examples searchable behind the actual lexical production.
    if ((title === query || title === q) && row.topic === 'javascript'
        && row.item.source_url?.includes('#prod-grammar-notation-')) return 109;
    // A grid task opens by title. Prefer the worked JS clause when multiple
    // sections have the same heading (e.g. array, string and function length).
    const workedTitle = row.topic === 'javascript' && row.item.record_type === 'specification_clause'
        && row.item.output && row.item.task_phrases ? 1 : 0;
    if (title === query) return 120 + workedTitle;
    // A scoped operator alias can name a clause after stripping the topic.
    // Keep the literal clause title above it when requested directly.
    if (row.topic === 'javascript' && row.item.record_type === 'punctuator'
        && row.item.example && (row.item.task_phrases ?? row.item.search_phrases)?.includes(query)) return 115;
    if (title === q) return 110 + workedTitle;
    if (row.item.source_kind === 'editorial-recipe' && title === `${q}()`) return 105;
    // Keep the original words too: removing a topic prefix or article can turn
    // a command like 'docker images' into an ambiguous directory lookup.
    if (intent.includes(q) || intent.includes(query) || (row.item.record_type === 'recipe'
        && (row.item.search_phrases?.includes(query) || row.item.search_phrases?.includes(q)))) return 100;
    if (row.routes?.includes(query) || row.routes?.includes(q)) return 96;
    if (aliases.includes(q) || tags.includes(q)) return exactScore;
    if (title.startsWith(q)) return 80;
    if (title.includes(q)) return 70;
    if (intent.some(tag => tag.includes(q))) return 60;
    if (tokens.every(token => title.includes(token))) return 50;
    if (tokens.every(token => title.includes(token) || tags.some(tag => tag.includes(token)))) return 40;
    if (text.includes(q)) return 20;
    return 10;
}

const exactScore = 90;

function compileQuery(raw, topic) {
    const q = phrase(raw, topic);
    const plan = compileSentence(q);
    // Compile the alternatives once, instead of checking nested groups for every card.
    const alternatives = plan ? [...plan.positions.keys()] : [];
    const action = /^(insert|update|delete|change|enable|disable|sign|push|undo|create|write|sort|stop|remove|install|uninstall) /.exec(q)?.[1];
    const dockerAction = topic === 'docker' && /^(?:run(?: -p)?|start|stop|exec|rm|rmi|pull|push)$/.test(q);
    return { raw, q, tokens: q.split(' '), plan, alternatives, action, dockerAction };
}

function matchRow(row, { raw, q, tokens, plan, alternatives, action, dockerAction }) {
    const { item, text } = row;
    if (row.topic === 'javascript' && item.record_type === 'punctuator'
        && row.title.startsWith('/') && q.includes('/') && q !== row.title && !row.intent.includes(q)) return null;
    if (row.topic === 'docker' && /\bprune\b/.test(row.title) && !/\bprune\b/.test(q)) return null;
    const full = row.title === raw || row.routes?.includes(raw) || row.routes?.includes(q)
        || tokens.every(token => text.includes(token))
        || (q !== raw && item.record_type === 'recipe' && item.search_phrases?.includes(raw));
    if (!full && !alternatives.some(word => text.includes(word))) return null;
    // Exclude unrelated substrings such as logical, catalog and dialog.
    if (q === 'log' && !/\blog(?:\b|[0-9]|arithm|ging|ger)/.test(text)) return null;

    const score = full ? rank(row, raw, q, tokens) : 0;
    const sentence = plan && score < exactScore ? matchSentence(row, plan) : null;
    // A matching noun alone cannot turn an update into a read or a run into cleanup.
    if (dockerAction && score < exactScore) return null;
    if (!full && action && !sentence?.terms.includes(action)) return null;
    if (!full && sentence?.hits === 1 && sentence.total > 1 && item.record_type === 'recipe') return null;
    return score || sentence ? { item, score, sentence } : null;
}

function isStrongMatch({ score, sentence }) {
    if (score >= exactScore) return true;
    if (!sentence || sentence.total <= 1) return false;
    return sentence.hits === sentence.total && sentence.quality >= 3 * sentence.total;
}

export function search(rows, query, difficulty = 'all', tag = '', syntaxOnly = false) {
    const raw = query.slice(0, 320).trim().toLowerCase().replace(/\s+/g, ' ');
    const filter = tag.trim().toLowerCase().replace(/^#(?=\w)/, '');
    const matches = [];
    const queries = new Map();
    for (const row of rows) {
        const { item, tags, topic } = row;
        if (syntaxOnly && !['grammar_production', 'operator_reference'].includes(item.record_type)) continue;
        if (difficulty !== 'all' && item.difficulty?.toLowerCase() !== difficulty) continue;
        if (filter && !tags.includes(filter)) continue;
        if (!raw) {
            matches.push(item);
            continue;
        }
        let compiled = queries.get(topic);
        if (!compiled) {
            compiled = compileQuery(raw, topic);
            queries.set(topic, compiled);
        }
        const match = matchRow(row, compiled);
        if (match) matches.push(match);
    }
    // Browsing with filters alone needs neither scores nor a sort.
    if (!raw) return matches;
    matches.sort(compareMatches);
    const clearWinner = matches.length < 2 || compareMatches(matches[0], matches[1]) !== 0;
    return matches.map((match, index) => {
        const { item, sentence } = match;
        const strongMatch = index === 0 && clearWinner && isStrongMatch(match);
        if (!sentence && !strongMatch) return item;
        return { ...item, matchedTerms: sentence?.terms, termCount: sentence?.total, strongMatch };
    });
}

// Ties retain the order of the source catalogue. Longer spans break coverage ties.
function compareMatches(a, b) {
    if (a.score >= exactScore || b.score >= exactScore) return b.score - a.score;
    return (b.sentence?.hits ?? 0) - (a.sentence?.hits ?? 0)
        || (b.sentence?.consecutive ?? 0) - (a.sentence?.consecutive ?? 0)
        || (b.sentence?.quality ?? 0) - (a.sentence?.quality ?? 0)
        || b.score - a.score;
}
