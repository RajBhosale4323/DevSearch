// All paths refer to an in-memory selection, never a URL or an OS path.
export const supported = /\.(?:[cm]?js|jsx|tsx?|py)$/i;
export const limits = { files: 40, bytes: 512 * 1024, single: 96 * 1024 };
export function safePath(path) {
    return path.length <= 260 && supported.test(path) && !/[\\:]/.test(path) && !Array.from(path).some(c => c.charCodeAt(0) < 32) &&
        !path.split('/').some(part => !part || part.startsWith('.') || /^(node_modules|dist|build|vendor|venv|__pycache__|coverage|secrets?|credentials?|private[_-]?key|tokens?|passwords?)(?:\.|$)/i.test(part));
}

export async function collectFiles(selection, existing, expected = null) {
    const files = { ...existing };
    const skipped = [];
    let total = Object.values(files).reduce((sum, text) => sum + new Blob([text]).size, 0);
    for (const file of selection) {
        // The file picker strips directories. Restore a requested relative path only on a matching basename.
        const requested = expected && selection.length === 1 && expected.split('/').at(-1) === file.name;
        const path = file.webkitRelativePath || (requested ? expected : file.name);
        if (!safePath(path) || file.size > limits.single || file.size + total > limits.bytes ||
            Object.keys(files).length >= limits.files || Object.hasOwn(files, path)) {
            skipped.push(path);
            continue;
        }
        const source = await file.text();
        if (source.includes('\0') || /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(source)) {
            skipped.push(path);
            continue;
        }
        files[path] = source;
        total += file.size;
    }
    return { files, skipped };
}

function candidates(path, source) {
    const py = path.endsWith('.py');
    const parent = path.split('/').slice(0, -1);
    if (!py && !source.startsWith('.')) return [];
    const root = py && !source.startsWith('.') ? [] : parent;
    const dots = source.match(/^\.+/)?.[0].length || 0;
    if (py && dots > 1) root.splice(Math.max(0, root.length - dots + 1));
    const parts = py ? source.slice(dots).split('.') : source.split('/');
    for (const part of parts) {
        if (part === '..') { if (!root.length) return []; root.pop(); }
        else if (part && part !== '.') root.push(part);
    }
    const base = root.join('/');
    if (py) return [base + '.py', base + '/__init__.py'];
    if (supported.test(base)) return [base];
    return ['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs'].flatMap(ext => [`${base}.${ext}`, `${base}/index.${ext}`]);
}

export function connect(files) {
    const paths = Object.keys(files);
    const modules = new Map();
    for (const [path, info] of Object.entries(files)) {
        const imports = info.imports.map(entry => {
            const names = candidates(path, entry.source);
            const exact = names.filter(name => paths.includes(name));
            const possible = exact.length ? exact : paths.filter(p => names.some(n => p.endsWith('/' + n)));
            const target = possible.length === 1 ? possible[0] : null;
            return { ...entry, target, possible, hint: names[0],
                state: target ? 'linked' : possible.length ? 'ambiguous' : entry.source.startsWith('.') ? 'missing' : 'external or unresolved' };
        });
        modules.set(path, { ...info, path, imports, incoming: [], edges: [] });
    }
    for (const mod of modules.values()) {
        const local = new Map();
        const owners = new Map();
        for (const fn of mod.functions) {
            if (!local.has(fn.name)) local.set(fn.name, []);
            local.get(fn.name).push(fn);
            for (const call of fn.calls ?? []) owners.set(call, fn);
        }
        for (const call of mod.calls) {
            const owner = owners.get(call);
            const here = local.get(call.name) ?? [];
            const options = here.map(fn => ({ fn, path: mod.path }));
            if (!here.length) for (const link of mod.imports) {
                if (!link.target || !link.names.includes(call.name)) continue;
                for (const fn of modules.get(link.target).functions) {
                    if (fn.name === call.name) options.push({ fn, path: link.target });
                }
            }
            const match = options.length === 1 ? options[0] : null;
            const edge = { ...call, from: mod.path, owner, caller: owner?.name || 'module', to: match?.path,
                definition: match?.fn, ambiguous: options.length > 1 };
            mod.edges.push(edge);
            if (match) modules.get(match.path).incoming.push(edge);
        }
    }
    return modules;
}
