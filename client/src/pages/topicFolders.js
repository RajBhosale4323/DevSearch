import { foldTopic as normalize, nearTopic } from './queryWords.js';

const folders = [
    ['Web & UI', ['html', 'css', 'javascript', 'typescript', 'react']],
    ['Backend & databases', ['nodejs', 'expressjs', 'php', 'ruby', 'sql']],
    ['Python, data & ML', ['python', 'web-scraping', 'numpy', 'pandas', 'seaborn', 'matplotlib']],
    ['Systems', ['c', 'cpp', 'go', 'rust']],
    ['Applications & mobile', ['java', 'csharp', 'kotlin', 'swift']],
];

const baseSections = {
    'All topics': [],
    'Data & ML': ['python', 'numpy', 'pandas', 'web-scraping', 'matplotlib', 'seaborn', 'sql'],
    'Libraries': ['react', 'expressjs', 'numpy', 'pandas', 'matplotlib', 'seaborn', 'web-scraping'],
    'Tools': [],
    'Databases': ['sql'],
    'Web': ['html', 'css', 'javascript', 'typescript', 'react', 'nodejs', 'expressjs', 'php', 'web-scraping'],
    'Languages': ['python', 'javascript', 'typescript', 'c', 'cpp', 'csharp', 'go', 'java', 'kotlin', 'swift', 'rust', 'ruby', 'php', 'sql'],
};

export const sections = Object.keys(baseSections);
const byId = new Map(folders.flatMap(([name, ids]) => ids.map(id => [id, name])));

export function groupTopics(topics, searching = false) {
    // In search mode show the group with the best match first, not the first notebook chapter.
    const groups = new Map(searching ? [] : folders.map(([name]) => [name, []]));
    for (const topic of topics) {
        const name = topic.folder || byId.get(topic.id) || 'Other topics';
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(topic);
    }
    return [...groups].filter(([, items]) => items.length);
}

// Ignore punctuation in Next.js / next js, but never collapse C++, C# or C.
export function inSection(topic, section) {
    return section === 'All topics' || baseSections[section]?.includes(topic.id) || topic.sections?.includes(section);
}

export function filterTopics(topics, section, query, order = 'Notebook') {
    const needle = normalize(query);
    const direct = [], aliases = [], partial = [];
    for (const topic of topics) {
        if (!inSection(topic, section)) continue;
        if (!needle) {
            partial.push(topic);
            continue;
        }
        const names = [topic.name, topic.id, ...(topic.aliases ?? [])].map(normalize);
        if (names[0] === needle || names[1] === needle) direct.push(topic);
        else if (names.includes(needle)) aliases.push(topic);
        else if (names.some(name => name.includes(needle)) || (needle.length >= 3 &&
            topic.scope_note?.toLowerCase().includes(query.trim().toLowerCase()))) partial.push(topic);
    }
    // With short aliases like R or JS, matching every substring hides the intended topic.
    const exact = direct.concat(aliases);
    const result = exact.length && needle.length <= 2 ? exact : exact.concat(partial);
    if (!result.length && needle.length >= 5) {
        for (const topic of topics) {
            if (inSection(topic, section) && [topic.name, topic.id, ...(topic.aliases ?? [])]
                .some(name => nearTopic(needle, normalize(name)))) result.push(topic);
        }
    }
    if (order === 'A–Z') result.sort((a, b) => a.name.localeCompare(b.name));
    if (order === 'Most entries') result.sort((a, b) => b.count - a.count);
    return result;
}