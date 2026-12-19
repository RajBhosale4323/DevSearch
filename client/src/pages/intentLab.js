// A tiny nearest-centroid text classifier. Labels are catalogue searches, not
// generated answers. Never substitute a prediction for a ranked result.
const examples = {
    python: {
        int: ['parse numeric text', 'turn digits into a number', 'cast a string to integer'],
        len: ['count items in a list', 'length of collection', 'how many elements'],
        'str.split': ['break text into words', 'split a sentence', 'separate a string by delimiter'],
        sorted: ['arrange values in order', 'sort list ascending', 'alphabetize names'],
    },
    pandas: {
        'DataFrame.head': ['preview first records', 'show top rows', 'peek at beginning of table'],
        'DataFrame.drop': ['remove unwanted columns', 'delete a column', 'discard fields'],
        'DataFrame.fillna': ['replace missing values', 'fill empty cells', 'substitute null data'],
        'DataFrame.to_csv': ['export table to csv', 'save spreadsheet as csv', 'write dataframe to disk'],
        read_csv: ['import csv file', 'open spreadsheet from disk', 'load table from csv'],
    },
    javascript: {
        'JSON.parse': ['decode json text', 'convert string into object', 'deserialize json'],
        'JSON.stringify': ['encode object as text', 'serialize json', 'convert object into string'],
        'Array.prototype.push': ['append item to array', 'add value at end', 'insert last element'],
        'Array.prototype.pop': ['remove last item', 'delete final element', 'take value off end'],
    },
};

function features(text) {
    const words = text.toLowerCase().match(/[a-z]+/g) || [];
    return new Set([...words, ...words.slice(1).map((word, i) => `${words[i]} ${word}`)]);
}

function train(labels) {
    const documents = Object.entries(labels).map(([label, phrases]) =>
        [label, phrases.map(features)]);
    const samples = documents.flatMap(([, sets]) => sets);
    const weights = new Map();
    for (const sample of samples) for (const token of sample) weights.set(token, (weights.get(token) || 0) + 1);
    for (const [token, count] of weights) weights.set(token, Math.log((samples.length + 1) / count));
    function vector(sets) {
        const values = new Map();
        for (const set of sets) for (const token of set) {
            if (weights.has(token)) values.set(token, (values.get(token) || 0) + weights.get(token));
        }
        const norm = Math.hypot(...values.values());
        for (const [token, value] of values) values.set(token, value / norm);
        return values;
    }
    const centers = documents.map(([label, sets]) => [label, vector(sets)]);
    return text => {
        const input = vector([features(text)]);
        if (input.size < 2) return null;
        const scores = centers.map(([label, center]) => {
            let score = 0;
            for (const [token, value] of input) score += value * (center.get(token) || 0);
            return { label, score };
        }).sort((a, b) => b.score - a.score);
        const [best, next] = scores;
        return best.score > 0.28 && best.score - next.score > 0.1 ? best.label : null;
    };
}

const models = new Map();
export const hasExperiment = topic => Object.hasOwn(examples, topic);
export function suggestIntent(topic, text) {
    if (!hasExperiment(topic) || !text.trim()) return null;
    if (!models.has(topic)) models.set(topic, train(examples[topic]));
    return models.get(topic)(text);
}
