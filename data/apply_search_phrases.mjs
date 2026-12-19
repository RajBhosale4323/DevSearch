// Offline-only: apply reviewed JSONL suggestions; no API keys or network calls.
// Input: one {hash, model, tags: string[]} per public title/syntax combination.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';

const file = process.argv[2];
if (!file) throw Error('Pass the path to the suggestions JSONL file');
const source = new URL('../client/public/data/', import.meta.url);
const { languages } = JSON.parse(fs.readFileSync(new URL('index.json', source)));
const proposals = new Map();
for await (const line of createInterface({input: fs.createReadStream(file)})) {
    if (!line.trim()) continue;
    const {hash, tags} = JSON.parse(line);
    if (!/^[a-f0-9]{64}$/.test(hash) || !Array.isArray(tags)) throw Error('Invalid suggestion');
    const safe = tags.filter(tag => typeof tag === 'string' && tag.length >= 3 && tag.length <= 58
        && !/https?:|www\.|[\p{C}{}<>@]|(?:ignore|disregard) .*instructions/iu.test(tag))
        .map(tag => tag.trim().toLowerCase()).filter(Boolean);
    if (safe.length) proposals.set(hash, [...new Set(safe)].slice(0, 3));
}
let count = 0, covered = 0, total = 0;
for (const {id} of languages) {
    const path = new URL(`languages/${id}.json`, source);
    const original = fs.readFileSync(path, 'utf8');
    const data = JSON.parse(original);
    let changed = false;
    for (const row of data.results) {
        total++;
        const input = [id, String(row.title).slice(0,100), String(row.syntax || '').replace(/\s+/g,' ').slice(0,100)];
        const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
        const tags = proposals.get(hash);
        if (tags && JSON.stringify(tags) !== JSON.stringify(row.search_phrases)) {
            row.search_phrases = tags;
            changed = true;
        }
        if (row.search_phrases?.length) { covered++; count += row.search_phrases.length; }
    }
    if (changed) {
        const indent = original.match(/\n( +)"/)?.[1];
        const temp = new URL(`languages/${id}.json.new`, source);
        fs.writeFileSync(temp, JSON.stringify(data, null, indent) + '\n', {flag:'wx'});
        fs.renameSync(temp,path);
    }
}
console.log({total,covered,phrases:count,remaining:total-covered});
