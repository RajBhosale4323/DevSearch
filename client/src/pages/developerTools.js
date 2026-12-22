import { errors } from './StudyErrors.js';
import { search } from './referenceSearch.js';

export const tools = {
    fix: ['Fix my error', 'Error message and nearby code', 'Find a fix', 'IndexError: list index out of range'],
    explain: ['Explain my code', 'Code to walk through', 'Explain snippet', 'def double(values):\n    return [x * 2 for x in values]\nprint(double([3]))'],
    build: ['Build a feature', 'What should it do?', 'Make a plan', 'Remove duplicates from a list, keeping the first occurrence'],
    optimize: ['Optimize my code', 'Code to review', 'Review performance', 'for item in items:\n    if item in allowed:\n        print(item)'],
};

export const maxLength = 12000;
const families = {
    python: 'Python', pandas: 'Python', numpy: 'Python', matplotlib: 'Python', seaborn: 'Python', 'web-scraping': 'Python',
    javascript: 'JavaScript', react: 'JavaScript', nodejs: 'JavaScript', expressjs: 'JavaScript', typescript: 'JavaScript',
    java: 'Java', cpp: 'C++',
};

// Match the diagnostic, not just the exception class. Names and values can vary.
function diagnose(lines, family) {
    for (const { text, line } of lines.toReversed()) {
        const message = text.toLowerCase();
        const match = errors.find(error => {
            if (error.language !== family) return false;
            const [kind, detail] = error.title.toLowerCase().split(': ');
            return message.includes(kind) && (!detail || message.includes(detail.replace('name is not defined', 'is not defined')));
        });
        if (match) return {
            query: match.title.split(':')[0],
            notes: [{ line, title: match.title, body: `${match.cause} ${match.fix}`, before: match.before, example: match.after }],
            check: 'Reproduce the original failure with the smallest input, then test the change with that input and a normal case.',
        };
    }
    const rules = [
        [/\bModuleNotFoundError\b|Cannot find module/i, 'Missing module', 'Check the import spelling and path. Verify the dependency is installed in the environment running this file.', 'import'],
        [/\bZeroDivisionError\b|division by zero/i, 'Zero divisor', 'Trace the denominator back to its source. Decide how to handle zero before dividing; do not silently replace it with one.', 'division'],
        [/\bAttributeError\b.*has no attribute/i, 'Missing attribute', 'Inspect the type before the failing access. Check the attribute spelling and whether a previous call returned None.', 'AttributeError'],
        [/\b(?:\w+Error|\w+Exception|error)\b/i, 'Unrecognized diagnostic', 'Start at the first stack frame in your own code. Compare the failing operation’s expected arguments with the actual values and types.'],
    ];
    for (const [pattern, title, body, query] of rules) {
        const hit = lines.find(row => pattern.test(row.text));
        if (hit) return { notes: [{ line: hit.line, title, body }], query: query || hit.text.match(pattern)[0] };
    }
    return { notes: [], check: 'No known diagnostic found. Include the final error line and select the topic where the error occurred.' };
}

const features = [
    {
        pattern: /\b(?:dedup(?:e|licate)?|remove duplicates?|unique values?)\b/i,
        title: 'Keep the first copy', query: 'remove duplicates', pythonQuery: 'dict.fromkeys',
        body: 'Decide what counts as equal. For first-seen order, record each key as you go and emit an item only on its first visit.',
        python: 'def unique(items):\n    return list(dict.fromkeys(items))  # hashable items',
        javascript: 'const unique = items => Array.from(new Set(items));',
        pandas: "result = df.drop_duplicates(keep='first')",
        check: 'Try [3, 1, 3] → [3, 1], then an empty collection. For objects, decide whether identity or a field defines equality.',
    },
    {
        pattern: /\b(?:search|filter|find by name)\b/i,
        title: 'Filter as the query changes', query: 'filter',
        body: 'For a text list, keep the original items unchanged. Normalize the query once, then display only strings containing it. Show an empty state if none match.',
        python: 'def search(items, query):\n    key = query.strip().casefold()\n    return [s for s in items if key in s.casefold()]',
        javascript: 'function search(items, query) {\n  const key = query.trim().toLowerCase();\n  return items.filter(s => s.toLowerCase().includes(key));\n}',
        check: 'Search ["Cat", "Dog"] for " ca " → ["Cat"]. Check no matches and clear the query to restore the full list.',
    },
    {
        pattern: /\b(?:frequency|frequencies|count occurrences|word count|count words)\b/i,
        title: 'Count occurrences', query: 'count',
        body: 'Choose a token rule. For whitespace-separated words, split the text and increment a counter for each word, starting at zero.',
        python: 'counts = {}\nfor word in text.split():\n    counts[word] = counts.get(word, 0) + 1',
        javascript: 'const counts = new Map();\nfor (const word of text.match(/\\S+/g) ?? []) {\n  counts.set(word, (counts.get(word) ?? 0) + 1);\n}',
        check: 'For “red blue red”, expect red: 2 and blue: 1. Decide whether “Red” and “red” should share a counter.',
    },
];

function build(goal, topic) {
    const feature = features.find(item => item.pattern.test(goal));
    if (!feature) return {
        query: goal.slice(0, 100),
        notes: [{ title: 'No matching template', body: 'Write one sample input and the exact output you expect. Use the closest reference below to implement just that case before connecting the UI or data source.' }],
        check: 'Add a second example with missing or invalid input. If the matches are unrelated, search below for one operation or API name.',
    };
    const { title, body, check, query } = feature;
    const example = feature[topic] || (families[topic] === 'JavaScript' ? feature.javascript : undefined);
    return { query: topic === 'python' && feature.pythonQuery || query, notes: [{ title, body, example }], check };
}

const steps = [
    [/^(?:async )?(?:def|function|fn|func)\s+(\w+)/, 'Define a function', 'The body describes what happens when this function is called, not when it is defined.', 'function'],
    [/^(?:from|import|use)\s+([\w.]+)/, 'Import', 'Makes external definitions available here. Check the imported name or alias at its first use.', 'import'],
    [/^(?:for|while)\b/, 'Loop', 'Repeats a body over items or while a condition holds. Trace the first iteration and the stopping condition.', 'for'],
    [/^(?:if|elif|else)\b/, 'Branch', 'Chooses a path based on a condition. Compare what happens when the condition is true versus false.', 'if'],
    [/^return\s+\[.+\bfor\s+\w+\s+in\s+.+\]/, 'Return a list comprehension', 'Visits the input items, evaluates the leading expression for each included item, then returns the new list to the caller.', 'listcomp'],
    [/\breturn\b/, 'Return', 'When reached, exits the current function and hands the result back to the caller.', 'return'],
    [/\.(map)\s*\(/, 'Transform', 'For arrays, applies the callback to each present item to produce a new array.', null],
    [/\.(filter)\s*\(/, 'Filter', 'For arrays, creates a new array containing only items that pass the callback test.', null],
    [/\.(reduce)\s*\(/, 'Combine', 'For arrays, carries the callback result into the next iteration. Check the starting value and the empty-array case.', null],
    [/\b(console\.log|print|println|printf)\s*\(/, 'Output', 'Displays the arguments. Printing a value is different from returning it to a caller.', null],
    [/^(?:const |let |var )?(\w+)\s*=(?![=>])/, 'Assignment', 'Stores the right-hand result under this name. Look for the next place that reads or changes it.', 'assignment'],
    [/^select\b/i, 'Query', 'Selects columns or expressions. Check FROM for the source and WHERE for row restrictions.', 'select'],
    [/\b([\w.]+)\s*\(/, 'Possible call', 'Inspect the arguments and look up the definition to see what it returns or changes.', null],
];

function explain(lines) {
    const notes = [];
    let query;
    for (const { text, line } of lines) {
        if (/^(?:#|\/\/|--)/.test(text)) continue;
        for (const [pattern, label, body, term] of steps) {
            const match = text.match(pattern);
            if (!match) continue;
            query ||= match[0].startsWith('def ') ? 'function_def' : term || match[1];
            const title = match[1] ? `${label}: ${match[1]}` : label;
            notes.push({ line, title, body });
            break;
        }
        if (notes.length === 8) break;
    }
    return { notes, query, check: notes.length ? 'Trace one small input by hand. Record each changed value, printed message and return value separately.' : 'No familiar statements found. Try a short function with its call or look up a specific API below.' };
}

function optimize(lines, family) {
    const notes = [];
    let query;
    let loopIndent;
    for (const { text, line, indent } of lines) {
        if (/^(?:#|\/\/|--)/.test(text)) continue;
        if (indent <= loopIndent) loopIndent = undefined;
        if (/\bselect\s+\*/i.test(text)) {
            query ||= 'select';
            notes.push({ line, title: 'Check row width', body: 'If you only need a few fields, name them instead of fetching every column. Compare transferred bytes and confirm callers still get the fields they use.' });
        } else if ((family === 'Python' && /^(?:if|elif|while)\s+\w+\s+(?:not )?in\s+\w+/.test(text)) || (family === 'JavaScript' && /\.(?:includes|indexOf)\(/.test(text))) {
            query = 'set';
            notes.push({ line, title: 'Repeated membership checks?', body: 'If this scans the same list or array many times, build a set once outside the loop. Only use this for membership, not positions or substrings. Include the memory and setup cost in your comparison.', example: family === 'Python' ? 'lookup = set(allowed)  # hashable items only\n# Inside the loop:\nif item in lookup:\n    print(item)' : 'const lookup = new Set(allowed);\n// Inside the loop:\nif (lookup.has(item)) processItem(item);' });
        } else if (/\b(?:sorted|sort)\s*\(/.test(text)) {
            query ||= 'sort';
            notes.push({ line, title: 'Is full ordering needed?', body: 'If you only need a minimum or maximum, track it in one pass instead. Check empty inputs, ties and whether callers rely on the sorted collection.' });
        } else if (/\b(?:for|while)\b|\.forEach\(/.test(text)) {
            query ||= 'for';
            if (loopIndent !== undefined) {
                notes.push({ line, title: 'Possible nested scan', body: 'If every outer item scans every inner item, the comparison count multiplies. For equality joins, group the inner items by key once, then look up each group. Preserve duplicate matches and output order.' });
            } else {
                loopIndent = indent;
                notes.push({ line, title: 'Inspect the loop body', body: 'Count iterations and calls per iteration. If a calculation has no side effects and its inputs never change, consider doing it once before the loop.' });
            }
        }
        if (notes.length === 6) break;
    }
    return { notes, query, check: `${notes.length ? '' : 'No known hotspot pattern found. '}Compare outputs first. Time several runs on identical small and large inputs, then compare median time and peak memory.` };
}

// Use the longest specific catalogue phrase, never a broad word like "error".
function recipeFor(mode, text, rows) {
    const intent = { fix: 'debug', explain: 'understand', optimize: 'optimize', build: 'build' }[mode];
    const normalized = text.toLowerCase().replace(/\s+/g, ' ').trim();
    let winner;
    let length = 0;
    for (const { item } of rows) {
        if (item.record_type !== 'recipe' || !item.tags.includes(intent)) continue;
        for (const term of [item.title, ...(item.search_phrases ?? [])]) {
            const phrase = term.toLowerCase();
            if (phrase.length <= length) continue;
            if (normalized === phrase || (mode === 'fix' && phrase.length >= 14 && phrase.includes(' ') && normalized.includes(phrase))) {
                winner = item;
                length = phrase.length;
            }
        }
    }
    if (winner) return {
        query: winner.title,
        notes: [{ title: winner.title, body: winner.description, example: winner.example }],
        check: 'Compare the assumptions with your input, then test a normal case and an edge case.',
    };
}

export function analyze(mode, input, topic, rows = []) {
    const text = input.slice(0, maxLength);
    if (!text.trim()) return null;
    const recipe = recipeFor(mode, text, rows);
    if (recipe) return recipe;
    const lines = text.split(/\r?\n/).map((value, index) => ({
        line: index + 1, text: value.trim(), indent: value.search(/\S/),
    })).filter(row => row.text);
    const family = families[topic];
    if (mode === 'fix') return diagnose(lines, family);
    if (mode === 'build') return build(text.trim(), topic);
    if (mode === 'explain') return explain(lines);
    if (mode === 'optimize') return optimize(lines, family);
    return null;
}

export function references(rows, query) {
    return query.trim() ? search(rows, query.trim().slice(0, 100)).slice(0, 3) : [];
}
