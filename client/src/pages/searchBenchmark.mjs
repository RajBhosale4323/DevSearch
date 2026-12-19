// Local benchmark. No network or model calls. Run with node client/src/pages/searchBenchmark.mjs.
import { readFileSync } from 'node:fs';
import { prepare, search } from './referenceSearch.js';
const queries = {
    python: ['how to find size for array/list/vector', 'what is the length of my list?', 'how can I count the items in a list?', 'how do I add a new item to a list?', 'how can I get rid of duplicates in a list?', 'how to split a string into a list', 'how to reverse a list without modifying it'],
    numpy: ['get number of elements in my array', 'what is the shape of my array?', 'how to find size for array/list/vector', 'how can I combine two arrays'],
    pandas: ['how can I get rid of rows with missing values?', 'how do I load a csv file?', 'replace all missing values with zero', 'how many rows are in my dataframe'],
    javascript: ['how do I find the size of an array?', 'how do I convert a JSON string to an object?', 'how to remove duplicates from an array', 'how do I add an item to the end of an array?'],
    matplotlib: ['how do I create a line plot', 'how do I save my plot as an image?', 'how to draw a scatter plot', 'change the size of a figure'],
    nodejs: ['how do I read a file', 'create a web server', 'how do I write a text file'],
};
const times = [];
for (const [topic, prompts] of Object.entries(queries)) {
    const file = new URL(`../../public/data/languages/${topic}.json`, import.meta.url);
    const data = JSON.parse(readFileSync(file, 'utf8'));
    const start = performance.now();
    const rows = prepare(data.results, topic);
    console.log(topic, 'prepare ms', Math.round(performance.now() - start));
    for (const q of prompts) console.log(q, '=>', search(rows,q)[0]?.title);
    for (let i = 0; i < 10; i++) for (const q of prompts) {
        const t = performance.now();
        search(rows, q);
        times.push(performance.now() - t);
    }
}
times.sort((a,b) => a-b);
console.log('queries', times.length, 'median ms', times[Math.floor(times.length/2)].toFixed(2), 'p95 ms', times[Math.ceil(times.length*.95)-1].toFixed(2));
