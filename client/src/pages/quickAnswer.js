// Small, reviewed examples for common tasks. Never execute queries or render HTML.
// Keys must match a top-ranked, filtered catalogue record.
const recipes = {
    'python-built-in-type-int': ['Parse a decimal string as an integer.', 'text = "42"\nnumber = int(text)  # 42'],
    'python-built-in-type-str': ['Convert an integer to text.', 'number = 42\ntext = str(number)  # "42"'],
    'python-built-in-type-member-dict-fromkeys': ['Keep the first occurrence of each hashable item in its original order.', 'items = [3, 1, 3, 2, 1]\nunique = list(dict.fromkeys(items))  # [3, 1, 2]'],
    'react-api-usestate-initialstate-df2f8dc1e7f8': ['Use the setter with the previous count when the next value depends on it.', `import { useState } from 'react';

function Counter() {
    const [count, setCount] = useState(0);
    return <button onClick={() => setCount(prev => prev + 1)}>{count}</button>;
}`],
    'javascript-browser-api-console-log-edcbca834154': ['Write a message to the console.', 'console.log("Hello!");'],
    'javascript-specification-clause-set-iterable-5971c75a0b29': ['Keep one copy of each value in insertion order.', 'const items = [2, 1, 2];\nconst unique = [...new Set(items)];'],
    'nodejs-api-fs-readfile-path-options-callback-726b8f16c67a': ['Read an existing UTF-8 text file in Node.js (ES module).', "import { readFile } from 'node:fs/promises';\nconst text = await readFile('notes.txt', 'utf8');"],
    'nodejs-api-fs-writefile-file-data-options-callback-d5226532a30b': ['Create a text file without overwriting an existing file (ES module).', "import { writeFile } from 'node:fs/promises';\nawait writeFile('notes.txt', 'Hello', { flag: 'wx' });"],
    'matplotlib-001': ['Draw a line through three points.', 'import matplotlib.pyplot as plt\nplt.plot([1, 2, 3], [2, 4, 3])\nplt.show()'],
    'matplotlib-004': ['Save your existing figure to a PNG file.', 'fig.savefig("plot.png", bbox_inches="tight")'],
    'matplotlib:api:method:matplotlib.axes.Axes.scatter': ['Plot paired coordinates on an existing Axes.', 'ax.scatter([1, 2, 3], [2, 4, 3])'],
    'numpy:api:function:numpy.concatenate': ['Join two arrays end to end.', 'import numpy as np\njoined = np.concatenate(([1, 2], [3, 4]))'],
    'python-built-in-function-len': ['Count the items in a collection with len().', 'items = [10, 20, 30]\nprint(len(items))  # 3'],
    'python-built-in-function-print': ['Write a message to standard output.', 'print("Hello!")'],
    'python-built-in-function-reversed': ['Create a reversed list without changing the original.', 'items = [1, 2, 3]\nresult = list(reversed(items))'],
    'python-built-in-type-member-sequence-reverse': ['Reverse the original list in place.', 'items = [1, 2, 3]\nitems.reverse()'],
    'python-built-in-type-member-sequence-append': ['Add one item at the end of a list.', 'items = [1, 2]\nitems.append(3)'],
    'python-built-in-type-member-str-split': ['Split text at whitespace to get a list of words.', 'words = "one two three".split()'],
    'python-built-in-type-set': ['Remove duplicate hashable values. Use dict.fromkeys to keep the original order.', 'items = [2, 1, 2]\nunique = list(dict.fromkeys(items))'],
    'javascript-specification-clause-length-36be443fbc87': ['Read the array’s length property.', 'const items = [10, 20, 30];\nconsole.log(items.length); // 3'],
    'javascript-specification-clause-json-parse-text-reviver-85f8635d66bc': ['Parse valid JSON text into a JavaScript value.', `const value = JSON.parse('{"ok":true}');`],
    'javascript-specification-clause-json-stringify-value-replacer-space-fb06d67310bb': ['Convert a JavaScript object to JSON text.', 'const text = JSON.stringify({ ok: true });'],
    'javascript-specification-clause-array-prototype-push-b3435f3ecbae': ['Append an item to the original array.', 'const items = [1, 2];\nitems.push(3);'],
    'numpy:api:function:numpy.size': ['Count all elements across all dimensions.', 'import numpy as np\na = np.array([[1, 2], [3, 4]])\nprint(np.size(a))  # 4'],
    'numpy:api:function:numpy.shape': ['Read the length of each dimension.', 'import numpy as np\na = np.array([[1, 2], [3, 4]])\nprint(np.shape(a))  # (2, 2)'],
    'sql-function-or-operator-cardinality-7d581127ca30': ['Count all elements of a PostgreSQL array.', 'SELECT cardinality(ARRAY[10, 20, 30]); -- 3'],
    'cpp-grammar-postfix-expression-149bbf8b': ['Call size() on your C++ vector or list.', 'std::vector<int> values{3, 5, 8};\nauto count = values.size(); // 3'],
    'pandas:api:function:pandas.read_csv': ['Load a CSV file into a pandas DataFrame.', 'import pandas as pd\ndf = pd.read_csv("data.csv")'],
    'matplotlib:api:method:matplotlib.figure.Figure.set_size_inches': ['Set the width and height of an existing figure in inches.', 'fig.set_size_inches(8, 5)'],
};

export function quickAnswer(item, query) {
    if (!item?.strongMatch || !query.trim()) return null;
    const q = query.toLowerCase();
    let recipe = recipes[item.id];
    if (item.id === 'sql-sql-section-the-group-by-and-having-clauses-004fed9e179d' && /\bduplicates?\b/.test(q)) {
        recipe = ['Group by all columns that define a duplicate. This example checks name and email.',
            'SELECT name, email, COUNT(*) AS copies\nFROM contacts\nGROUP BY name, email\nHAVING COUNT(*) > 1;'];
    }
    if (item.id === 'pandas:api:method:pandas.DataFrame.drop' && /\bcolumns?\b/.test(q)) {
        recipe = ['Return a new DataFrame without the named column.', 'result = df.drop(columns=["age"])'];
    }
    if (item.id === 'pandas:api:method:pandas.DataFrame.head') {
        const count = Number(q.match(/\b(?:first|top)\s+(\d{1,9})\s+rows?\b/)?.[1] ?? 5);
        recipe = ['Preview rows from the start of your DataFrame.', `preview = df.head(${count})`];
    }
    if (item.id === 'pandas:api:property:pandas.DataFrame.shape') {
        const rows = /\brows?\b/.test(q), columns = /\bcolumns?\b/.test(q);
        recipe = rows === columns ? ['Read both dimensions of your DataFrame.', 'rows, columns = df.shape']
            : columns ? ['Count columns in your DataFrame.', 'columns = df.shape[1]']
                : ['Count rows in your DataFrame.', 'rows = df.shape[0]'];
    }
    if (item.id === 'pandas:api:method:pandas.DataFrame.dropna') {
        recipe = /\bcolumns?\b/.test(q)
            ? ['Drop columns containing missing values.', 'clean = df.dropna(axis=1)']
            : ['Drop rows containing missing values.', 'clean = df.dropna()'];
    }
    if (item.id === 'pandas:api:method:pandas.DataFrame.fillna' && /\b(zero|0)\b/.test(q)) {
        recipe = ['Replace missing values with zero in compatible columns.', 'filled = df.fillna(0)'];
    }
    if (item.id === 'javascript-specification-clause-set-iterable-5971c75a0b29' && !/dup|unique/.test(q)) recipe = null;
    if (item.technology_id === 'cpp' && !/\b(size|length|count)\b/.test(q)) recipe = null;
    if (recipe) return { label: 'Quick example', explanation: recipe[0], code: recipe[1] };
    // Do not promote a placeholder signature over worked code. If the full
    // lesson is too long, the result card already shows it with its setup.
    const worked = item.record_type === 'recipe' || item.record_type === 'language_reference_section';
    const code = worked && item.example ? item.example : item.syntax || item.example;
    if (!code || code.length > 250 || code.split('\n').length > 5 || code === item.title) return null;
    return { label: 'Best match', explanation: item.title, code };
}