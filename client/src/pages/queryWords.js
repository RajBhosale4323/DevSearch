// Correct common transpositions in plain English, never a literal path, flag or API.
const corrections = new Map(Object.entries({
    lenght: 'length', lenth: 'length', legnth: 'length', arrary: 'array', arrray: 'array',
    duplciates: 'duplicates', duplictes: 'duplicates', dupliactes: 'duplicates', dulpicates: 'duplicates',
    fucntion: 'function', funciton: 'function', funtion: 'function', variabel: 'variable',
    dictonary: 'dictionary', dictionery: 'dictionary', interger: 'integer', stirng: 'string',
    strign: 'string', nubmer: 'number', elemnt: 'element', elemets: 'elements', retrun: 'return',
    converrt: 'convert', conert: 'convert', craete: 'create', creat: 'create',
    instlal: 'install', isntall: 'install', dependancies: 'dependencies', depedencies: 'dependencies',
    contianers: 'containers', containres: 'containers', contianer: 'container', brach: 'branch',
    comit: 'commit', commmit: 'commit', pakage: 'package', pacakge: 'package', componet: 'component',
    querry: 'query', serach: 'search', searh: 'search', colum: 'column', colums: 'columns',
    datafram: 'dataframe', databse: 'database', tnesor: 'tensor', dimentions: 'dimensions',
    trainning: 'training', tesnor: 'tensor', modle: 'model', visulize: 'visualize',
}));

export function fixSpelling(text) {
    if (!text.includes(' ') || !/^[a-z ]+\??$/.test(text)) return text;
    return text.replace(/[a-z]+/g, word => corrections.get(word) ?? word);
}

// Only generalize a complete import error. Never guess what to install.
export function errorIntent(text) {
    return /^(?:modulenotfounderror:\s*)?no module named (?:'[^' ]+'|"[^" ]+"|[\w.]+)$/.test(text)
        ? 'modulenotfounderror no module named' : text;
}

export const foldTopic = text => text.trim().toLowerCase().replace(/[\s._-]+/g, '');

// At most one insertion, deletion, substitution or adjacent transposition. Only
// used for names when the normal topic filter returned no matches.
export function nearTopic(input, name) {
    if (input.length < 5 || input.length > 40 || Math.abs(input.length - name.length) > 1
        || !/^[a-z]+$/.test(input) || !/^[a-z]+$/.test(name)) return false;
    if (name.length > input.length) [input, name] = [name, input];
    let i = 0;
    while (i < name.length && input[i] === name[i]) i++;
    if (name.length !== input.length) return input.slice(i + 1) === name.slice(i);
    return input.slice(i + 1) === name.slice(i + 1) ||
        (input[i] === name[i + 1] && input[i + 1] === name[i] && input.slice(i + 2) === name.slice(i + 2));
}
