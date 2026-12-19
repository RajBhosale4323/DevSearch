function entry(language, title, aliases, cause, fix, before, after) {
    return { language, title, aliases, cause, fix, before, after };
}

export const errors = [
    entry('Python', 'IndexError: list index out of range', 'bad index bounds',
        'There is no item at that position. A list of two items ends at index 1.',
        'Use a valid index. For a nonempty list, -1 gets the last item.',
        'scores = [8, 5]\nprint(scores[2])', 'scores = [8, 5]\nprint(scores[-1])'),
    entry('Python', 'NameError: name is not defined', 'undefined variable typo',
        'Python cannot find a value for this name in the current scope.',
        'Check spelling and capitalization, then make sure the assignment runs before the first use.',
        'score = 8\nprint(Score)', 'score = 8\nprint(score)'),
    entry('Python', 'TypeError: unsupported operand type(s) for +', 'int str concatenate string number',
        'The + operator cannot add a number and a string directly.',
        'For arithmetic, convert numeric text to a number. To join text instead, convert the number to a string.',
        'print(2 + "3")', 'print(2 + int("3"))'),
    entry('Python', 'ValueError: invalid literal for int()', 'base 10 conversion parse number',
        'The text does not represent a whole number in the chosen base.',
        'Use float for decimal input. Handle invalid input separately rather than assuming every string is numeric.',
        'price = int("2.50")', 'price = float("2.50")'),
    entry('Python', 'IndentationError: expected an indented block', 'tabs spaces unexpected indent',
        'A statement ending in a colon needs a body, but the next statement starts too far left.',
        'Indent the body consistently, conventionally by four spaces.',
        'if ready:\nprint("Go")', 'if ready:\n    print("Go")'),
    entry('Python', 'SyntaxError: invalid syntax', 'expected colon missing punctuation',
        'Python cannot parse the statement. The mistake may be just before the highlighted token.',
        'Check the previous line for open quotes or brackets. Here the if header needs a colon.',
        'if ready\n    print("Go")', 'if ready:\n    print("Go")'),
    entry('Python', 'KeyError', 'missing dictionary key dict',
        'The requested key is absent from the dictionary.',
        'Check the key spelling. If the field is optional, use get with a meaningful default.',
        'user = {}\nprint(user["name"])', 'user = {}\nprint(user.get("name", "Guest"))'),
    entry('JavaScript', 'TypeError: Cannot read properties of undefined', 'cannot read property null reading length',
        'The value before the dot is undefined or null, often because data has not arrived yet.',
        'Check where the value comes from. For optional data, ?. stops the lookup and ?? supplies a fallback.',
        'const user = undefined;\nconsole.log(user.name);', 'const user = undefined;\nconsole.log(user?.name ?? "Guest");'),
    entry('JavaScript', 'ReferenceError: is not defined', 'undeclared variable scope',
        'No declaration for this name is visible here. A block can hide a variable from code outside it.',
        'Declare it in a scope shared by its uses, or move the use inside the block.',
        '{ const n = 3; }\nconsole.log(n);', 'const n = 3;\nconsole.log(n);'),
    entry('JavaScript', 'TypeError: is not a function', 'not callable length method',
        'Parentheses try to call a value. Here length is a number, not a method.',
        'Check the value and its type. Read a property without calling it.',
        'console.log([8, 5].length());', 'console.log([8, 5].length);'),
    entry('JavaScript', 'SyntaxError: Unexpected token', 'missing bracket comma unexpected end of input',
        'The parser found something that cannot go here. Two adjacent values often mean a missing separator.',
        'Check the token just before the error. Separate array elements with commas and match the brackets.',
        'const items = [1 2];', 'const items = [1, 2];'),
    entry('JavaScript', 'TypeError: Assignment to constant variable', 'const reassign let',
        'A const binding cannot be assigned a new value.',
        'If the variable must change, declare it with let.',
        'const n = 1;\nn++;', 'let n = 1;\nn++;'),
    entry('Java', 'NullPointerException', 'null cannot invoke npe',
        'A reference is null, so there is no object on which to call a method.',
        'Initialize the reference before use, or check for null if absence is expected.',
        'String name = null;\nSystem.out.println(name.length());', 'String name = "Ada";\nSystem.out.println(name.length());'),
    entry('Java', 'ArrayIndexOutOfBoundsException', 'index out of bounds for length',
        'The index is negative or at least as large as the array length.',
        'Use indexes from 0 through length - 1. In a loop, test i < a.length.',
        'int[] a = {8};\nSystem.out.println(a[1]);', 'int[] a = {8};\nSystem.out.println(a[0]);'),
    entry('Java', 'Cannot find symbol', 'symbol variable method import',
        'The compiler cannot resolve a name. Identifiers are case-sensitive.',
        'Match the declaration exactly. For a class, also check its import.',
        'int n = 5;\nSystem.out.println(N);', 'int n = 5;\nSystem.out.println(n);'),
    entry('Java', 'Incompatible types', 'string cannot be converted to int',
        'The value does not match the declared type.',
        'Parse numeric text explicitly. Handle NumberFormatException if the input might not be a valid integer.',
        'int n = "5";', 'int n = Integer.parseInt("5");'),
    entry('C++', 'Was not declared in this scope', 'undeclared identifier cout namespace',
        'The compiler cannot find the name where you used it.',
        'Check spelling and scope. For cout, include <iostream> and use the std namespace prefix.',
        'cout << 5;', 'std::cout << 5;'),
    entry('C++', "Expected ';' before", 'missing semicolon syntax error',
        'The compiler reached another token before the previous statement ended.',
        'Check the end of the preceding statement, not just the line named by the compiler.',
        'int n = 5\nstd::cout << n;', 'int n = 5;\nstd::cout << n;'),
    entry('C++', 'Undefined reference to', 'linker error ld collect2',
        'The linker cannot find a matching definition for a function you called.',
        'Supply the function body with the declared signature, or link the file containing it.',
        'int twice(int n);\nint main() { return twice(0); }', 'int twice(int n) { return 2 * n; }\nint main() { return twice(0); }'),
    entry('C++', 'Segmentation fault', 'segfault invalid memory access pointer',
        'The program accessed memory it was not allowed to use. A null pointer is one possible cause.',
        'Check pointer lifetimes and array bounds. Here the pointer needs to point to a live object before dereferencing.',
        'int* p = nullptr;\n*p = 5;', 'int n = 0;\nint* p = &n;\n*p = 5;'),
];

const words = text => text.toLowerCase().match(/[a-z0-9]+(?:\+\+)?/g) ?? [];
const index = errors.map(error => ({
    error,
    title: words(error.title),
    keywords: words(`${error.language} ${error.aliases}`),
    explanation: words(`${error.cause} ${error.fix}`),
}));

// A pasted diagnostic may include user identifiers and line numbers. Prefer the
// longest matching title, and never return a result on a stop word alone.
const noise = new Set('a an the to is of in at for on it my i how do can why error uncaught'.split(' '));
export function findErrors(query, language = '') {
    const terms = [...new Set(words(query).filter(term => !noise.has(term)))];
    const candidates = index.filter(row => !language || row.error.language === language);
    if (!query.trim()) return candidates.map(row => row.error);
    return candidates.map(({ error, title, keywords, explanation }) => {
        let score = 0;
        for (const term of terms) {
            if (title.includes(term)) score += 10;
            else if (keywords.includes(term)) score += 5;
            else if (term.length >= 3 && title.some(word => word.startsWith(term))) score += 3;
            else if (explanation.includes(term)) score += 1;
        }
        return { error, score };
    }).filter(row => row.score > 0)
        .sort((a, b) => b.score - a.score).map(row => row.error);
}
