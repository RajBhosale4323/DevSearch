const folders = [
    ['Web & UI', ['html', 'css', 'javascript', 'typescript', 'react']],
    ['Backend & databases', ['nodejs', 'expressjs', 'php', 'ruby', 'sql']],
    ['Python, data & ML', ['python', 'web-scraping', 'numpy', 'pandas', 'seaborn', 'matplotlib']],
    ['Systems', ['c', 'cpp', 'go', 'rust']],
    ['Applications & mobile', ['java', 'csharp', 'kotlin', 'swift']],
];

export function groupTopics(topics) {
    const byId = new Map(folders.flatMap(([name, ids]) => ids.map(id => [id, name])));
    const groups = new Map(folders.map(([name]) => [name, []]));
    groups.set('Other topics', []);
    for (const topic of topics) groups.get(byId.get(topic.id) ?? 'Other topics').push(topic);
    return [...groups].filter(([, items]) => items.length);
}
