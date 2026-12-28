// Index by definition identity: identical names in different files are not interchangeable.
export function traceTree(graph, file, fn, reverse = false, limit = 80) {
    const byOwner = new Map();
    for (const mod of graph.values()) for (const edge of mod.edges) {
        const key = reverse ? edge.definition : edge.owner || mod;
        if (!key) continue;
        if (!byOwner.has(key)) byOwner.set(key, []);
        byOwner.get(key).push(edge);
    }
    let remaining = limit;
    function visit(mod, def, ancestors, via) {
        const key = def || mod;
        const node = { path: mod.path, fn: def, via, children: [] };
        if (ancestors.has(key)) return { ...node, cycle: true };
        const next = new Set(ancestors).add(key);
        const links = byOwner.get(key) || [];
        for (const edge of links) {
            if (remaining < 1 || next.size > 6) {
                node.hidden = links.length - node.children.length;
                break;
            }
            remaining--;
            const target = reverse ? edge.from : edge.to;
            node.children.push(target ? visit(graph.get(target), reverse ? edge.owner : edge.definition, next, edge)
                : { path: edge.from, via: edge, unresolved: true, children: [] });
        }
        return node;
    }
    return visit(file, fn, new Set());
}

export function walkthrough(file, notes) {
    const issue = file?.issues[0];
    if (issue) return [`Start at line ${issue.line}: ${issue.message}`, 'Check the marked expression and the line before it. Re-run the check after one change.'];
    const entry = file?.edges.find(e => !e.owner && e.definition);
    const fn = entry?.definition || file?.functions[0];
    if (!fn) return [notes?.notes[0]?.body || 'No local function definition was found.', notes?.check || 'Add the source file that defines the function to trace its callers.'];
    return [entry ? `Line ${entry.line} calls ${fn.name} from the top level. Its definition is in ${entry.to}:${fn.line}.` : `Start with ${fn.name} at line ${fn.line}. No top-level call to this function was resolved here.`,
        fn.params.length ? `Follow the inputs: ${fn.params.join(', ')}.` : 'This function declares no parameters.',
        fn.calls.length ? `Look inside for calls to ${[...new Set(fn.calls.map(c=>c.name))].slice(0,5).join(', ')}. Expand the tree to follow them.` : 'No nested calls were detected in this function.',
        fn.returns.length ? `Check what comes back: ${fn.returns[0].slice(0,180)}. Compare it with what the caller expects.` : 'No return expression was detected. Check whether the function changes state or produces output instead.'];
}
