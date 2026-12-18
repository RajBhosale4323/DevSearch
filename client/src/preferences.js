export const settings = {
    paper: ['Paper', 'Ruled', 'Grid', 'Dots', 'Plain'],
    tone: ['Page color', 'Ivory', 'White', 'Mint', 'Lilac'],
    ink: ['Ink', 'Indigo', 'Forest', 'Berry', 'Ocean'],
    type: ['Lettering', 'Mixed', 'Handwritten', 'Sans'],
    scale: ['Text size', 'Regular', 'Large', 'Extra large'],
    density: ['Spacing', 'Roomy', 'Compact'],
    layout: ['Topic layout', 'Cards', 'List'],
    order: ['Topic order', 'Notebook', 'A–Z', 'Most entries'],
    batch: ['Results per page', '30', '15', '60'],
    wrap: ['Long code lines', 'Wrap', 'Scroll'],
    motion: ['Page animations', 'System', 'Off'],
};
const key = 'devsearch.notebook.v1';
export function normalize(raw) {
    return Object.fromEntries(Object.entries(settings).map(([name, [, ...options]]) =>
        [name, options.includes(raw?.[name]) ? raw[name] : options[0]]));
}
let current;
export function preferences() {
    if (!current) {
        try { current = normalize(JSON.parse(localStorage.getItem(key))); }
        catch { current = normalize(); }
    }
    return current;
}
export function apply(values) {
    current = normalize(values);
    for (const [name, value] of Object.entries(current)) document.documentElement.dataset[name] = value;
}
export function save(values) {
    apply(values);
    try { localStorage.setItem(key, JSON.stringify(current)); return true; }
    catch { return false; }
}
