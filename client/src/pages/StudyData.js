export const languages = ['Python', 'JavaScript', 'Java', 'C++'];

function lesson(task, output, python, javascript, java, cpp) {
    return { task, output, examples: { Python: python, JavaScript: javascript, Java: java, 'C++': cpp } };
}

export const lessons = [
    lesson('Print a message', 'Hello!',
        ['print("Hello!")', 'print adds a newline by default.'],
        ['console.log("Hello!");', 'Look in the console, not on the web page.'],
        ['System.out.println("Hello!");', 'println ends the line; print leaves it open.'],
        ['std::cout << "Hello!" << std::endl;', 'Each << sends another value to the output stream.']),
    lesson('Update a variable', '5',
        ['score = 3\nscore += 2\nprint(score)', 'Assignment creates the name. += adds to its current value.'],
        ['let score = 3;\nscore += 2;\nconsole.log(score);', 'Use let rather than const when you reassign a variable.'],
        ['int score = 3;\nscore += 2;\nSystem.out.println(score);', 'Declare the type only once. int stores whole numbers.'],
        ['int score = 3;\nscore += 2;\nstd::cout << score;', 'The initializer gives score a value before += reads it.']),
    lesson('Choose a branch · if / else', 'Pass',
        ['score = 60\nif score >= 60:\n    print("Pass")\nelse:\n    print("Retry")', 'End each branch header with a colon. Indent its body.'],
        ['const score = 60;\nif (score >= 60) {\n  console.log("Pass");\n} else {\n  console.log("Retry");\n}', 'Parentheses hold the test; braces group the statements.'],
        ['int score = 60;\nif (score >= 60) {\n    System.out.println("Pass");\n} else {\n    System.out.println("Retry");\n}', 'The test must produce a boolean. >= includes equality.'],
        ['int score = 60;\nif (score >= 60) {\n    std::cout << "Pass";\n} else {\n    std::cout << "Retry";\n}', 'Do not put a semicolon between the test and its block.']),
    lesson('Repeat three times · for loop', '1\n2\n3',
        ['for i in range(1, 4):\n    print(i)', 'range stops before 4, so the last value is 3.'],
        ['for (let i = 1; i <= 3; i++) {\n  console.log(i);\n}', 'i++ adds one after each pass through the loop.'],
        ['for (int i = 1; i <= 3; i++) {\n    System.out.println(i);\n}', 'Read the header as start, keep going while true, then update.'],
        ['for (int i = 1; i <= 3; ++i) {\n    std::cout << i << std::endl;\n}', '++i advances the counter after the body runs.']),
    lesson('Read the first item', '8',
        ['scores = [8, 5, 9]\nprint(scores[0])', 'List positions start at 0, so [1] would give 5.'],
        ['const scores = [8, 5, 9];\nconsole.log(scores[0]);', 'Array indexes start at 0. Here scores[3] is undefined.'],
        ['int[] scores = {8, 5, 9};\nSystem.out.println(scores[0]);', 'The brackets in int[] declare an array. [0] reads its first item.'],
        ['std::vector<int> scores{8, 5, 9};\nstd::cout << scores.at(0);', 'at checks the index and throws if it is out of range.']),
    lesson('Count items · length', '3',
        ['scores = [8, 5, 9]\nprint(len(scores))', 'Pass the list to the built-in len function.'],
        ['const scores = [8, 5, 9];\nconsole.log(scores.length);', 'length is a property, not a function. Leave off the parentheses.'],
        ['int[] scores = {8, 5, 9};\nSystem.out.println(scores.length);', 'Arrays use .length; a String uses .length().'],
        ['std::vector<int> scores{8, 5, 9};\nstd::cout << scores.size();', 'size() counts elements, not bytes.']),
    lesson('Add up a collection', '22',
        ['scores = [8, 5, 9]\ntotal = 0\nfor score in scores:\n    total += score\nprint(total)', 'Print after the loop. You can also use sum(scores).'],
        ['const scores = [8, 5, 9];\nlet total = 0;\nfor (const score of scores) {\n  total += score;\n}\nconsole.log(total);', 'for…of reads values. for…in would give property names.'],
        ['int[] scores = {8, 5, 9};\nint total = 0;\nfor (int score : scores) {\n    total += score;\n}\nSystem.out.println(total);', 'The enhanced for loop assigns each value to score in turn.'],
        ['std::vector<int> scores{8, 5, 9};\nint total = 0;\nfor (int score : scores) {\n    total += score;\n}\nstd::cout << total;', 'The range-based loop visits every element without a counter.']),
    lesson('Define and call a function', '12',
        ['def twice(n):\n    return n * 2\n\nprint(twice(6))', 'def names the function. return sends the result to the caller.'],
        ['function twice(n) {\n  return n * 2;\n}\nconsole.log(twice(6));', 'Without a return statement this call would give undefined.'],
        ['static int twice(int n) {\n    return n * 2;\n}\n\nSystem.out.println(twice(6));', 'Put the static method in the class, outside main. The first int is the return type.'],
        ['int twice(int n) {\n    return n * 2;\n}\n\nstd::cout << twice(6);', 'Define twice before main so the compiler knows its signature.']),
];

// Keep declarations outside main while the comparison shows only the relevant lines.
export function program(language, snippet) {
    if (language !== 'Java' && language !== 'C++') return snippet;
    const blocks = snippet.split('\n\n');
    const body = blocks.pop();
    const indent = text => text.replace(/^./gm, '    $&');
    const helper = blocks.length ? `${blocks.join('\n\n')}\n\n` : '';
    if (language === 'Java') {
        return `public class Main {\n${indent(`${helper}public static void main(String[] args) {\n${indent(body)}\n}`)}\n}`;
    }
    const vector = body.includes('std::vector') ? '#include <vector>\n' : '';
    return `#include <iostream>\n${vector}\n${helper}int main() {\n${indent(body)}\n}`;
}
