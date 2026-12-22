"""Selected practical examples, separate from the pinned syntax inventories."""


def cards():
    topics = {}

    def add(topic, slug, group, intent, title, syntax, description, example, url, *queries):
        topics.setdefault(topic, []).append(dict(
            id=f'{topic}:recipe:guide-{slug}', technology_id=topic, title=title,
            syntax=syntax, description=description, example=example,
            tags=[group, intent], search_phrases=list(queries), category=group,
            record_type='recipe', difficulty='intermediate' if intent == 'optimize' else 'beginner',
            doc_link=url, docs_url=url, source_url=url, source_kind='editorial-recipe',
        ))

    add('go', 'nil-map', 'maps', 'debug',
        'Initialize a map before assigning keys',
        'm := make(map[string]int)',
        'A nil map allows reads but not writes. Allocate the map before counting the first '
        'occurrence; missing integer values start at zero.',
        'package main\n'
        '\n'
        'import "fmt"\n'
        '\n'
        'func main() {\n'
        '    counts := make(map[string]int)\n'
        '    for _, s := range []string{"a", "b", "a"} {\n'
        '        counts[s]++\n'
        '    }\n'
        '    fmt.Println(counts["a"]) // 2\n'
        '}',
        'https://go.dev/blog/maps',
        'panic: assignment to entry in nil map',
        'initialize empty map',
        'count word occurrences',
    )
    add('go', 'map-ok', 'maps', 'understand',
        'Distinguish a missing key from zero',
        'value, ok := m[key]',
        'A one-value lookup gives zero in both cases. Use the second result to tell whether the key '
        'exists.',
        'package main\n'
        '\n'
        'import "fmt"\n'
        '\n'
        'func main() {\n'
        '    stock := map[string]int{"tea": 0}\n'
        '    n, ok := stock["tea"]\n'
        '    fmt.Println(n, ok) // 0 true\n'
        '    n, ok = stock["jam"]\n'
        '    fmt.Println(n, ok) // 0 false\n'
        '}',
        'https://go.dev/blog/maps',
        'check if key exists in map',
        'comma ok idiom',
        'map returns zero',
    )
    add('go', 'copy-slice', 'slices', 'debug',
        'Edit a slice without changing its source',
        'dst := make([]int, len(src)); copy(dst, src)',
        'Slicing alone shares the backing array. Copy the elements into new storage before editing. '
        'This is a shallow copy.',
        'package main\n'
        '\n'
        'import "fmt"\n'
        '\n'
        'func main() {\n'
        '    src := []int{1, 2}\n'
        '    dst := make([]int, len(src))\n'
        '    copy(dst, src)\n'
        '    dst[0] = 9\n'
        '    fmt.Println(src, dst) // [1 2] [9 2]\n'
        '}',
        'https://go.dev/blog/slices-intro',
        'slice changes original array',
        'clone slice',
        'copy slice without aliasing',
    )
    add('go', 'capacity', 'slices', 'optimize',
        'Reserve space for appended results',
        'make([]int, 0, len(src))',
        'Start at length zero and reserve an upper bound to avoid growth during append. A full '
        'initial length would leave unwanted zeros before the results.',
        'package main\n'
        '\n'
        'import "fmt"\n'
        '\n'
        'func main() {\n'
        '    src := []int{1, 2, 4}\n'
        '    even := make([]int, 0, len(src))\n'
        '    for _, n := range src {\n'
        '        if n%2 == 0 { even = append(even, n) }\n'
        '    }\n'
        '    fmt.Println(even) // [2 4]\n'
        '}',
        'https://go.dev/blog/slices-intro',
        'preallocate slice',
        'append adds extra zeros',
        'length vs capacity',
    )
    add('go', 'atoi', 'numbers', 'build',
        'Parse a decimal argument and handle errors',
        'n, err := strconv.Atoi(text)',
        'Check the error before using the integer. Invalid input is not the same as a valid zero.',
        'package main\n'
        '\n'
        'import "fmt"\n'
        'import "strconv"\n'
        '\n'
        'func main() {\n'
        '    n, err := strconv.Atoi("42")\n'
        '    if err != nil {\n'
        '        fmt.Println("expected an integer")\n'
        '        return\n'
        '    }\n'
        '    fmt.Println(n) // 42\n'
        '}',
        'https://pkg.go.dev/strconv#Atoi',
        'convert string to int',
        'strconv.Atoi: parsing',
        'invalid syntax parsing number',
    )

    add('php', 'strict-search', 'arrays', 'debug',
        'Keep a match at index zero',
        'array_search($value, $items, true) !== false',
        'Index 0 is falsey. Compare the returned key strictly with false; the third argument '
        'separately asks for a type-sensitive match.',
        '<?php\n'
        "$key = array_search('red', ['red', 'blue'], true);\n"
        'if ($key !== false) { echo $key; } // 0',
        'https://www.php.net/manual/en/function.array-search.php',
        'array_search returns false for first item',
        'find array index',
        'strict array search',
    )
    add('php', 'decode-json', 'json', 'debug',
        'Distinguish invalid JSON from JSON null',
        'json_decode($text, true, 512, JSON_THROW_ON_ERROR)',
        'Request associative arrays for JSON objects. With exceptions enabled, malformed input '
        'throws instead of looking like a valid null.',
        '<?php\n'
        'try {\n'
        '    $data = json_decode(\'{"id":7}\', true, 512, JSON_THROW_ON_ERROR);\n'
        "    echo $data['id'];\n"
        '} catch (JsonException $e) {\n'
        "    echo 'Invalid JSON';\n"
        '}',
        'https://www.php.net/manual/en/function.json-decode.php',
        'json_decode returns null',
        'parse json to associative array',
        'cannot use object of type stdClass as array',
    )
    add('php', 'index-column', 'arrays', 'build',
        'Index names by user ID',
        "array_column($rows, 'name', 'id')",
        'Choose a value column and a key column. Use unique IDs because later entries replace '
        'earlier values for a repeated key.',
        '<?php\n'
        "$rows = [['id' => 4, 'name' => 'Ana'], ['id' => 8, 'name' => 'Sam']];\n"
        "$names = array_column($rows, 'name', 'id');\n"
        'echo $names[8]; // Sam',
        'https://www.php.net/manual/en/function.array-column.php',
        'pluck values by key',
        'convert rows to lookup table',
        'array of objects to id name pairs',
    )
    add('php', 'yield', 'iteration', 'optimize',
        'Generate numbers without building an array',
        'yield $value;',
        'A generator pauses at yield. Iterate directly to avoid storing the full range, especially '
        'if the caller may stop early.',
        '<?php\n'
        'function numbers(int $limit): Generator {\n'
        '    for ($i = 1; $i <= $limit; $i++) { yield $i; }\n'
        '}\n'
        'foreach (numbers(1000000) as $n) {\n'
        '    echo $n;\n'
        '    if ($n === 3) { break; }\n'
        '}',
        'https://www.php.net/manual/en/language.generators.overview.php',
        'lazy iteration',
        'reduce array memory usage',
        'yield vs return',
    )
    add('php', 'json-objects', 'json', 'understand',
        'Read a decoded object property',
        'json_decode($text, false, 512, JSON_THROW_ON_ERROR)',
        'With associative mode off, a JSON object becomes a PHP object. Use the property arrow, '
        'while a JSON list still uses numeric indexes.',
        '<?php\n'
        '$result = json_decode(\'{"items":[{"id":9}]}\', false, 512, JSON_THROW_ON_ERROR);\n'
        'echo $result->items[0]->id; // 9',
        'https://www.php.net/manual/en/function.json-decode.php',
        'access nested json object',
        'object vs associative array',
        'read stdClass property',
    )

    add('ruby', 'fetch', 'hashes', 'debug',
        'Supply a default only for missing keys',
        'hash.fetch(key, default)',
        'Using || would also replace a stored false. fetch uses its fallback only when the key is '
        'absent.',
        'prefs = {sound: false}\n'
        'p prefs.fetch(:sound, true) # false\n'
        'p prefs.fetch(:tips, true)  # true',
        'https://docs.ruby-lang.org/en/3.4/Hash.html#method-i-fetch',
        'KeyError: key not found',
        'hash default for missing key',
        'preserve false value',
    )
    add('ruby', 'dig', 'hashes', 'understand',
        'Read nested keys through an array',
        'hash.dig(:items, 0, :name)',
        'Pass one key or index per level. A missing path can return nil, but an intermediate value '
        'that does not implement dig can raise TypeError.',
        "data = {items: [{name: 'tea'}]}\n"
        'p data.dig(:items, 0, :name) # "tea"\n'
        'p data.dig(:items, 1, :name) # nil',
        'https://docs.ruby-lang.org/en/3.4/Hash.html#method-i-dig',
        'nested hash lookup',
        'undefined method [] for nil',
        'safe array access',
    )
    add('ruby', 'tally', 'collections', 'build',
        'Count repeats in a list',
        'items.tally',
        'Build a frequency hash with one entry per distinct value. Read the count by the original '
        'value, not its position.',
        'counts = %w[tea jam tea].tally\n'
        "p counts['tea'] # 2",
        'https://docs.ruby-lang.org/en/3.4/Enumerable.html#method-i-tally',
        'frequency of each element',
        'count duplicate words',
        'counter equivalent',
    )
    add('ruby', 'lazy', 'collections', 'optimize',
        'Stop after the first three matches',
        'items.lazy.select { ... }.take(3).force',
        'Place lazy before select so taking three matches can stop the upstream scan. force '
        'collects the requested values into an array.',
        'p (1..1000000).lazy.select(&:even?).take(3).force # [2, 4, 6]',
        'https://docs.ruby-lang.org/en/3.4/Enumerable.html#method-i-lazy',
        'avoid filtering entire array',
        'lazy enumerable',
        'first three even numbers',
    )
    add('ruby', 'batches', 'collections', 'build',
        'Process an array in batches',
        'items.each_slice(2) { |batch| ... }',
        'Iterate over non-overlapping groups. The final batch can be shorter, so do not assume it '
        'contains a second element.',
        '[1, 2, 3, 4, 5].each_slice(2) { |batch| p batch } # last: [5]',
        'https://docs.ruby-lang.org/en/3.4/Enumerable.html#method-i-each_slice',
        'split array into chunks',
        'iterate in pairs',
        'batch processing',
    )

    add('c', 'read-line', 'input', 'build',
        'Read a line with spaces into a fixed buffer',
        'fgets(line, sizeof line, stdin)',
        'Check for a successful read before using the buffer. A newline is kept if it fits; a '
        'longer line may need several reads.',
        '#include <stdio.h>\n'
        'int main(void) {\n'
        '    char line[80];\n'
        '    if (fgets(line, sizeof line, stdin)) {\n'
        '        fputs(line, stdout);\n'
        '    }\n'
        '}',
        'https://learn.microsoft.com/en-us/cpp/c-runtime-library/reference/fgets-fgetws?view=msvc-170',
        'read string with spaces',
        'read user input safely',
        'why fgets includes newline',
    )
    add('c', 'parse-long', 'numbers', 'debug',
        'Reject trailing text after an integer',
        'strtol(text, &end, 10)',
        'Check for no digits, trailing characters and range errors separately. Clear errno first. '
        'This accepts leading whitespace but rejects a trailing newline.',
        '#include <errno.h>\n'
        '#include <stdio.h>\n'
        '#include <stdlib.h>\n'
        'int main(void) {\n'
        '    const char *text = "42px";\n'
        '    char *end;\n'
        '    errno = 0;\n'
        '    long n = strtol(text, &end, 10);\n'
        '    if (end == text || *end != 0 || errno == ERANGE)\n'
        '        puts("invalid integer");\n'
        '    else printf("%ld", n);\n'
        '}',
        'https://learn.microsoft.com/en-us/cpp/c-runtime-library/reference/strtol-wcstol-strtol-l-wcstol-l?view=msvc-170',
        'convert string to long',
        'atoi returns zero',
        'validate integer input',
    )
    add('c', 'array-count', 'arrays', 'understand',
        'Count elements before passing an array to a function',
        'sizeof a / sizeof a[0]',
        'Divide total array bytes by bytes per element while a is an actual array. An array '
        'parameter is adjusted to a pointer, so pass the count separately.',
        '#include <stdio.h>\n'
        'int main(void) {\n'
        '    int a[] = {7, 4, 1};\n'
        '    size_t count = sizeof a / sizeof a[0];\n'
        '    printf("%zu", count); /* 3 */\n'
        '}',
        'https://learn.microsoft.com/en-us/cpp/c-language/sizeof-operator-c?view=msvc-170',
        'find length of array',
        'sizeof on array function parameter',
        'array size vs pointer size',
    )
    add('c', 'truncation', 'strings', 'debug',
        'Detect a truncated formatted string',
        'snprintf(buf, sizeof buf, format, value)',
        'A negative return signals an error. Otherwise the result counts characters needed without '
        'the terminator. Equality with capacity already means the output did not fit.',
        '#include <stdio.h>\n'
        'int main(void) {\n'
        '    char buf[4];\n'
        '    int n = snprintf(buf, sizeof buf, "%s", "blue");\n'
        '    if (n < 0) puts("format error");\n'
        '    else if ((size_t)n >= sizeof buf) puts("truncated");\n'
        '    else puts(buf);\n'
        '}',
        'https://learn.microsoft.com/en-us/cpp/c-runtime-library/reference/snprintf-snprintf-snprintf-l-snwprintf-snwprintf-l?view=msvc-170',
        'snprintf return value',
        'string cut off',
        'check buffer too small',
    )
    add('c', 'overlap', 'memory', 'debug',
        'Shift overlapping bytes safely',
        'memmove(dst, src, count)',
        'Use memmove instead of memcpy when the source and destination overlap. Include the '
        'terminating zero when shifting a whole string suffix.',
        '#include <stdio.h>\n'
        '#include <string.h>\n'
        'int main(void) {\n'
        '    char text[] = "apple";\n'
        '    memmove(text, text + 1, strlen(text));\n'
        '    puts(text); /* pple */\n'
        '}',
        'https://learn.microsoft.com/en-us/cpp/c-runtime-library/reference/memmove-wmemmove?view=msvc-170',
        'remove first character from string',
        'memcpy overlapping memory',
        'shift array left',
    )

    add('cpp', 'reserve', 'vectors', 'optimize',
        'Reserve space without adding elements',
        'v.reserve(count)',
        'Reserve once when the final size is known. Capacity grows if necessary but size stays zero '
        'until elements are inserted. Use resize instead if you need existing elements to index.',
        '#include <vector>\n'
        '#include <iostream>\n'
        'int main() {\n'
        '    std::vector<int> v;\n'
        '    v.reserve(100);\n'
        '    for (int i = 0; i < 100; ++i) v.push_back(i);\n'
        '    std::cout << v.size(); // 100\n'
        '}',
        'https://eel.is/c++draft/vector.capacity',
        'reserve vs resize',
        'preallocate vector',
        'avoid vector reallocations',
    )
    add('cpp', 'erase-if', 'vectors', 'build',
        'Remove matching elements from a vector',
        'std::erase_if(v, predicate)',
        'In C++20 or later erase_if removes all matches in place and returns the number removed. '
        'You do not have to advance an invalidated iterator.',
        '#include <vector>\n'
        '#include <iostream>\n'
        'int main() {\n'
        '    std::vector<int> v{1, -2, 3, -4};\n'
        '    auto removed = std::erase_if(v, [](int n) { return n < 0; });\n'
        '    std::cout << removed; // 2\n'
        '}',
        'https://eel.is/c++draft/vector.erasure',
        'filter vector in place',
        'remove negative numbers',
        'erase while iterating',
    )
    add('cpp', 'map-read', 'maps', 'debug',
        'Read a map without inserting a default',
        'm.at(key)',
        'operator[] can insert a missing key. Use at for required keys and handle std::out_of_range '
        'if absence is recoverable.',
        '#include <iostream>\n'
        '#include <map>\n'
        '#include <stdexcept>\n'
        'int main() {\n'
        '    const std::map<int, int> stock{{1, 9}};\n'
        '    try { std::cout << stock.at(2); }\n'
        '    catch (const std::out_of_range&) { std::cout << "missing"; }\n'
        '}',
        'https://eel.is/c++draft/map.access',
        'map size increases on lookup',
        'map at throws out_of_range',
        'access const map',
    )
    add('cpp', 'lower-bound', 'search', 'understand',
        'Find the first value at least as large as a target',
        'std::lower_bound(v.begin(), v.end(), target)',
        'In an ascending sorted vector, lower_bound finds the first element not less than the '
        'target. Check against end before dereferencing; the result need not equal the target.',
        '#include <algorithm>\n'
        '#include <iostream>\n'
        '#include <vector>\n'
        'int main() {\n'
        '    std::vector<int> v{2, 4, 4, 9};\n'
        '    auto it = std::lower_bound(v.begin(), v.end(), 5);\n'
        '    if (it != v.end()) std::cout << *it; // 9\n'
        '}',
        'https://eel.is/c++draft/alg.binary.search',
        'binary search insertion point',
        'first element greater than or equal',
        'lower_bound returns end',
    )

    add('java', 'parse-int', 'numbers', 'debug',
        'Handle invalid decimal input',
        'Integer.parseInt(text)',
        'Malformed text and numbers outside the int range throw NumberFormatException. Strip '
        'surrounding whitespace first if the input policy allows it.',
        'class Demo {\n'
        '    public static void main(String[] args) {\n'
        '        try {\n'
        '            int count = Integer.parseInt(" 42 ".strip());\n'
        '            System.out.println(count); // 42\n'
        '        } catch (NumberFormatException ex) {\n'
        '            System.out.println("Enter a whole number in range");\n'
        '        }\n'
        '    }\n'
        '}',
        'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/Integer.html',
        'java.lang.NumberFormatException: For input string',
        'convert String to int',
        'parse number with spaces',
    )
    add('java', 'equals', 'strings', 'understand',
        'Compare string contents instead of references',
        '"ready".equals(status)',
        'Two String objects can contain the same characters without being the same object. Calling '
        'equals on a non-null literal also handles a null argument.',
        'class Demo {\n'
        '    public static void main(String[] args) {\n'
        '        String status = new String("ready");\n'
        '        System.out.println(status == "ready"); // false\n'
        '        System.out.println("ready".equals(status)); // true\n'
        '    }\n'
        '}',
        'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/String.html',
        'why double equals fails for strings',
        'compare strings by value',
        'null safe string comparison',
    )
    add('java', 'merge', 'maps', 'build',
        'Count repeated words with a map',
        'counts.merge(word, 1, Integer::sum)',
        'For a missing key, merge stores one. For an existing count it combines the old value and '
        'one using the supplied function.',
        'class Demo {\n'
        '    public static void main(String[] args) {\n'
        '        var counts = new java.util.HashMap<String, Integer>();\n'
        '        for (String word : new String[]{"tea", "jam", "tea"}) {\n'
        '            counts.merge(word, 1, Integer::sum);\n'
        '        }\n'
        '        System.out.println(counts.get("tea")); // 2\n'
        '    }\n'
        '}',
        'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/Map.html',
        'word frequency hashmap',
        'increment a map value',
        'count occurrences of each string',
    )
    add('java', 'builder', 'strings', 'optimize',
        'Build a string in a loop',
        'builder.append(part)',
        'Accumulate parts in a mutable StringBuilder rather than repeatedly copying a growing '
        'prefix. Convert to a String once after the loop.',
        'class Demo {\n'
        '    public static void main(String[] args) {\n'
        '        StringBuilder builder = new StringBuilder();\n'
        '        for (int i = 1; i <= 3; i++) {\n'
        "            builder.append('#').append(i);\n"
        '        }\n'
        '        System.out.println(builder.toString()); // #1#2#3\n'
        '    }\n'
        '}',
        'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/StringBuilder.html',
        'slow string concatenation in loop',
        'append multiple strings',
        'StringBuilder example',
    )
    add('java', 'split', 'strings', 'debug',
        'Keep empty fields at the end of a split',
        'line.split(",", -1)',
        'The one-argument split drops trailing empty strings. A negative limit preserves them. Use '
        'this for simple delimiters, not quoted CSV fields.',
        'class Demo {\n'
        '    public static void main(String[] args) {\n'
        '        String[] fields = "a,b,".split(",", -1);\n'
        '        System.out.println(fields.length); // 3\n'
        '        System.out.println(fields[2].isEmpty()); // true\n'
        '    }\n'
        '}',
        'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/String.html',
        'String.split missing last column',
        'split keep trailing empty strings',
        'negative split limit',
    )

    add('rust', 'borrow', 'ownership', 'debug',
        'Use a string again after a function call',
        'fn show(name: &str)',
        'Passing a String by value moves it. If the function only reads the text, borrow it so the '
        'caller can still use the original without cloning.',
        'fn show(name: &str) { println!("{}", name); }\n'
        'fn main() {\n'
        '    let name = String::from("Ana");\n'
        '    show(&name);\n'
        '    println!("{}", name);\n'
        '}',
        'https://doc.rust-lang.org/error_codes/E0382.html',
        'E0382',
        'borrow of moved value',
        'use of moved value',
        'pass string by reference',
    )
    add('rust', 'entry', 'maps', 'build',
        'Update a frequency table in place',
        '*counts.entry(word).or_insert(0) += 1;',
        'Get a mutable reference to the count, inserting zero on the first occurrence. Dereference '
        'it to update the stored number.',
        'use std::collections::HashMap;\n'
        'fn main() {\n'
        '    let mut counts = HashMap::new();\n'
        '    for word in "tea jam tea".split_whitespace() {\n'
        '        *counts.entry(word).or_insert(0) += 1;\n'
        '    }\n'
        '    assert_eq!(counts["tea"], 2);\n'
        '}',
        'https://doc.rust-lang.org/std/collections/struct.HashMap.html#method.entry',
        'word frequency hashmap',
        'increment value by key',
        'insert if absent',
    )
    add('rust', 'vec-capacity', 'vectors', 'optimize',
        'Allocate vector capacity before pushing',
        'Vec::with_capacity(n)',
        'Reserve space up front to avoid growth during a known number of pushes. Capacity is not '
        'length: indexing an empty vector still panics.',
        'fn main() {\n'
        '    let mut values = Vec::with_capacity(100);\n'
        '    assert!(values.is_empty());\n'
        '    for i in 0..100 { values.push(i); }\n'
        '    assert_eq!(values.len(), 100);\n'
        '}',
        'https://doc.rust-lang.org/std/vec/struct.Vec.html#method.with_capacity',
        'preallocate vec',
        'avoid reallocations',
        'capacity vs length',
    )
    add('rust', 'fallback', 'errors', 'understand',
        'Choose a fallback for a failed parse',
        'text.parse::<u16>().unwrap_or(8080)',
        'unwrap_or returns the successful value or the supplied default. It discards the error, so '
        'use it only when invalid input should really select a default.',
        'fn main() {\n'
        '    let port = "auto".parse::<u16>().unwrap_or(8080);\n'
        '    assert_eq!(port, 8080);\n'
        '}',
        'https://doc.rust-lang.org/std/result/enum.Result.html#method.unwrap_or',
        'called Result::unwrap() on an Err value',
        'parse integer with default',
        'avoid panic on invalid number',
    )

    add('kotlin', 'nullable', 'null safety', 'debug',
        'Read a property from a nullable value',
        'name?.length ?: 0',
        'A safe call produces null when its receiver is null. The Elvis operator replaces that '
        'result with zero without a non-null assertion.',
        'fun size(name: String?): Int = name?.length ?: 0\n'
        'fun main() {\n'
        '    println(size(null)) // 0\n'
        '    println(size("tea")) // 3\n'
        '}',
        'https://kotlinlang.org/docs/null-safety.html',
        'only safe or non-null asserted calls are allowed',
        'nullable String length',
        'Elvis operator default',
    )
    add('kotlin', 'group-count', 'collections', 'build',
        'Count items by category',
        'items.groupingBy { it }.eachCount()',
        'Select a key for each element and count each group. Unlike groupBy, the result maps keys '
        'to counts rather than lists of elements.',
        'fun main() {\n'
        '    val votes = listOf("yes", "no", "yes")\n'
        '    val counts = votes.groupingBy { it }.eachCount()\n'
        '    println(counts["yes"]) // 2\n'
        '}',
        'https://kotlinlang.org/docs/collection-grouping.html',
        'count occurrences in list',
        'groupBy vs groupingBy',
        'frequency map',
    )
    add('kotlin', 'sequence', 'collections', 'optimize',
        'Stop a filter chain after three matches',
        'items.asSequence().filter { ... }.take(3).toList()',
        'A sequence processes elements on demand, so take can stop the filter early. For short '
        'lists the overhead may outweigh the savings.',
        'fun main() {\n'
        '    val hits = (1..1000000).asSequence()\n'
        '        .filter { it % 2 == 0 }.take(3).toList()\n'
        '    println(hits) // [2, 4, 6]\n'
        '}',
        'https://kotlinlang.org/docs/sequences.html',
        'lazy list filtering',
        'first three even numbers',
        'sequence vs list performance',
    )
    add('kotlin', 'first-match', 'collections', 'understand',
        'Handle a search with no match',
        'items.firstOrNull { it > 10 }',
        'first throws when nothing matches. firstOrNull instead lets the caller decide what to show '
        'when the search fails.',
        'fun main() {\n'
        '    val hit = listOf(2, 5).firstOrNull { it > 10 }\n'
        '    println(hit ?: "no match")\n'
        '}',
        'https://kotlinlang.org/docs/collection-elements.html',
        'NoSuchElementException on empty list',
        'collection contains no element matching the predicate',
        'find first or null',
    )

    add('swift', 'unwrap', 'optionals', 'debug',
        'Unwrap a parsed integer safely',
        'if let n = Int(text)',
        'A failed conversion returns nil. Bind the value only in the success branch rather than '
        'force-unwrapping input that might be invalid.',
        'let text = "42px"\n'
        'if let n = Int(text) {\n'
        '    print(n)\n'
        '} else {\n'
        '    print("Not an integer")\n'
        '}',
        'https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/TheBasics.md',
        'unexpectedly found nil while unwrapping an Optional value',
        'convert String to Int',
        'if let optional binding',
    )
    add('swift', 'dict-update', 'dictionaries', 'build',
        'Insert or replace a dictionary entry',
        'scores.updateValue(value, forKey: key)',
        'updateValue returns the previous value as an optional. A nil previous value means this key '
        'was newly inserted here.',
        'var scores = ["Ana": 7]\n'
        'if let old = scores.updateValue(9, forKey: "Ana") {\n'
        '    print(old) // 7\n'
        '}',
        'https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/CollectionTypes.md',
        'get old dictionary value',
        'update dictionary by key',
        'replace existing entry',
    )
    add('swift', 'set-membership', 'sets', 'understand',
        'Keep only values common to two sets',
        'left.intersection(right)',
        'Intersection returns the distinct elements found in both sets. Sort the result before '
        'displaying it if order matters.',
        'let left: Set<Int> = [3, 2, 2, 1]\n'
        'let right: Set<Int> = [2, 3, 4]\n'
        'print(left.intersection(right).sorted()) // [2, 3]',
        'https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/CollectionTypes.md',
        'find common elements',
        'set intersection',
        'why set order changes',
    )
    add('swift', 'capacity', 'arrays', 'optimize',
        'Reserve array storage for known input',
        'items.reserveCapacity(count)',
        'Reserve enough space once before appending. This does not create elements or make index '
        'zero valid on an empty array.',
        'var items: [Int] = []\n'
        'items.reserveCapacity(100)\n'
        'for i in 0..<100 { items.append(i) }\n'
        'print(items.count) // 100',
        'https://developer.apple.com/documentation/swift/array/reservecapacity(_:)',
        'preallocate array',
        'reduce array reallocations',
        'reserve capacity before append',
    )

    add('csharp', 'try-parse', 'numbers', 'debug',
        'Validate an integer without throwing',
        'int.TryParse(text, out int number)',
        'Branch on the Boolean result, not on number. Zero is a valid input as well as the output '
        'of this overload on failure.',
        'using System;\n'
        '\n'
        'class Demo {\n'
        '    static void Main() {\n'
        '        string text = "0";\n'
        '        if (int.TryParse(text, out int number))\n'
        '            Console.WriteLine(number); // 0\n'
        '        else\n'
        '            Console.WriteLine("Invalid integer");\n'
        '    }\n'
        '}',
        'https://learn.microsoft.com/en-us/dotnet/api/system.int32.tryparse',
        'input string was not in a correct format',
        'System.FormatException',
        'convert string to int safely',
    )
    add('csharp', 'try-get', 'dictionaries', 'understand',
        'Tell a missing dictionary key from a stored zero',
        'stock.TryGetValue(key, out int count)',
        'The return value reports whether the key exists. Unlike reading with the indexer, a '
        'missing key does not throw; the output then holds the default value.',
        'using System;\n'
        '\n'
        'class Demo {\n'
        '    static void Main() {\n'
        '        var stock = new System.Collections.Generic.Dictionary<string, int> { ["tea"] = 0 };\n'
        '        if (stock.TryGetValue("tea", out int count))\n'
        '            Console.WriteLine(count); // 0\n'
        '    }\n'
        '}',
        'https://learn.microsoft.com/en-us/dotnet/api/system.collections.generic.dictionary-2.trygetvalue',
        'KeyNotFoundException',
        'the given key was not present in the dictionary',
        'check key and get value',
    )
    add('csharp', 'group-count', 'linq', 'build',
        'Count rows per category with LINQ',
        'items.GroupBy(item => item)',
        'Group equal values and count the members of each group. The Key property identifies the '
        'category, not its position.',
        'using System;\n'
        'using System.Linq;\n'
        '\n'
        'class Demo {\n'
        '    static void Main() {\n'
        '        var items = new[] { "tea", "jam", "tea" };\n'
        '        foreach (var group in items.GroupBy(item => item))\n'
        '            Console.WriteLine($"{group.Key}: {group.Count()}");\n'
        '    }\n'
        '}',
        'https://learn.microsoft.com/en-us/dotnet/api/system.linq.enumerable.groupby',
        'group by and count',
        'frequency of each string',
        'count duplicates with LINQ',
    )
    add('csharp', 'builder', 'strings', 'optimize',
        'Append many fragments before creating a string',
        'builder.Append(value)',
        'Use one mutable buffer for repeated appends. Call ToString once at the end rather than '
        'rebuilding the complete string inside the loop.',
        'using System;\n'
        '\n'
        'class Demo {\n'
        '    static void Main() {\n'
        '        var builder = new System.Text.StringBuilder();\n'
        '        for (int i = 1; i <= 3; i++)\n'
        "            builder.Append('#').Append(i);\n"
        '        Console.WriteLine(builder.ToString()); // #1#2#3\n'
        '    }\n'
        '}',
        'https://learn.microsoft.com/en-us/dotnet/api/system.text.stringbuilder',
        'string concatenation in a loop',
        'StringBuilder vs string',
        'append numbers to text',
    )

    add('expressjs', 'json-body', 'middleware', 'debug',
        'Parse a JSON request before reading its fields',
        'app.use(express.json())',
        'Register the parser before routes. Send Content-Type: application/json and validate field '
        'types before using the body; the client controls its contents.',
        "const express = require('express');\n"
        'const app = express();\n'
        'app.use(express.json());\n'
        "app.post('/notes', (req, res) => {\n"
        '  const text = req.body?.text;\n'
        "  if (typeof text !== 'string') return res.sendStatus(400);\n"
        '  res.json({ length: text.length });\n'
        '});\n'
        'module.exports = app;',
        'https://expressjs.com/en/5x/api/request/#reqbody',
        'req.body is undefined',
        'cannot read properties of undefined reading text',
        'parse post request body',
    )
    add('expressjs', 'route-param', 'routing', 'build',
        'Read an ID from a route segment',
        "app.get('/items/:id', handler)",
        'Name a path segment with a colon. Express exposes the matched text under that name in '
        'req.params. A GET request to /items/42 returns an id string, not a number.',
        "const express = require('express');\n"
        'const app = express();\n'
        "app.get('/items/:id', (req, res) => {\n"
        '  res.json({ id: req.params.id });\n'
        '});\n'
        'module.exports = app;',
        'https://expressjs.com/en/guide/routing.html#route-parameters',
        'get id from url',
        'dynamic route parameter',
        'req.params.id undefined',
    )
    add('expressjs', 'not-found', 'routing', 'understand',
        'Return JSON for unmatched routes',
        'app.use((req, res) => res.sendStatus(404))',
        'A missing route does not automatically call error middleware. Register a normal fallback '
        'after the routes so valid requests get a chance to match first.',
        "const express = require('express');\n"
        'const app = express();\n'
        "app.get('/health', (req, res) => res.json({ ok: true }));\n"
        'app.use((req, res) => {\n'
        "  res.status(404).json({ error: 'Not found' });\n"
        '});\n'
        'module.exports = app;',
        'https://expressjs.com/en/starter/faq.html#how-do-i-handle-404-responses',
        'custom 404 handler',
        'Cannot GET /',
        'catch unmatched routes',
    )
    add('expressjs', 'error-handler', 'middleware', 'debug',
        'Catch errors after route handlers',
        'app.use((err, req, res, next) => { ... })',
        'Keep all four parameters so Express recognizes error middleware. Install it last. Delegate '
        'if headers were already sent instead of attempting another response.',
        "const express = require('express');\n"
        'const app = express();\n'
        "app.get('/fail', (req, res, next) => next(new Error('failed')));\n"
        'app.use((err, req, res, next) => {\n'
        '  if (res.headersSent) return next(err);\n'
        "  res.status(500).json({ error: 'Request failed' });\n"
        '});\n'
        'module.exports = app;',
        'https://expressjs.com/en/guide/error-handling.html#writing-error-handlers',
        'error middleware not called',
        'cannot set headers after they are sent',
        'next err example',
    )

    add('seaborn', 'bar-count', 'bar charts', 'understand',
        'Plot totals instead of average bar heights',
        'sns.barplot(x=groups, y=values, estimator="sum", errorbar=None)',
        'A bar estimates the mean by default. For a total, switch to sum and disable uncertainty '
        'bars. The two A observations below give a height of five, not 2.5.',
        'import seaborn as sns\n'
        'ax = sns.barplot(x=["A", "A", "B"], y=[2, 3, 1],\n'
        '                 estimator="sum", errorbar=None)\n'
        'ax.set_ylabel("Total units")',
        'https://seaborn.pydata.org/generated/seaborn.barplot.html',
        'barplot wrong values',
        'sum instead of mean',
        'remove error bars',
    )
    add('seaborn', 'heat-labels', 'heatmaps', 'debug',
        'Format decimal values in heatmap cells',
        'sns.heatmap(matrix, annot=True, fmt=".2f")',
        'Integer format d is incompatible with floating-point cells. Use fixed-point formatting for '
        'the annotations without rounding the underlying matrix.',
        'import seaborn as sns\n'
        'ax = sns.heatmap([[1.0, 0.125], [0.125, 1.0]],\n'
        '                 annot=True, fmt=".2f", vmin=-1, vmax=1, center=0)',
        'https://seaborn.pydata.org/generated/seaborn.heatmap.html',
        'unknown format code d for object of type float',
        'show values on heatmap',
        'heatmap two decimal places',
    )
    add('seaborn', 'individual-lines', 'line charts', 'build',
        'Show one line per subject',
        'sns.lineplot(x=x, y=y, units=subject, estimator=None)',
        'Use units to identify repeated measurements and disable aggregation. The two subjects '
        'below get separate lines instead of a single average trajectory.',
        'import seaborn as sns\n'
        'ax = sns.lineplot(x=[1, 2, 1, 2], y=[3, 6, 4, 2],\n'
        '                  units=["A", "A", "B", "B"], estimator=None)',
        'https://seaborn.pydata.org/generated/seaborn.lineplot.html',
        'lineplot averaging duplicate x values',
        'plot individual trajectories',
        'disable aggregation',
    )
    add('seaborn', 'histogram', 'histograms', 'build',
        'Center histogram bars on integers',
        'sns.histplot(x=values, discrete=True)',
        'Use discrete bins for small integer counts. Each bar spans one unit and is centered on the '
        'observed integer rather than starting at it.',
        'import seaborn as sns\n'
        'ax = sns.histplot(x=[0, 1, 1, 2, 2, 2], discrete=True)\n'
        'ax.set_xlabel("Visits")',
        'https://seaborn.pydata.org/generated/seaborn.histplot.html',
        'one bin per integer',
        'histogram bars misaligned',
        'plot discrete counts',
    )
    add('seaborn', 'no-bootstrap', 'bar charts', 'optimize',
        'Skip bootstrap work for a quick mean plot',
        'sns.barplot(x=x, y=y, errorbar=None)',
        'If you only need point estimates during exploration, turn off the default confidence '
        'intervals to skip bootstrap resampling. Restore intervals when uncertainty matters.',
        'import seaborn as sns\n'
        'ax = sns.barplot(x=["A", "A", "B", "B"],\n'
        '                 y=[1, 3, 4, 6], errorbar=None)',
        'https://seaborn.pydata.org/generated/seaborn.barplot.html',
        'slow barplot',
        'disable bootstrapping',
        'plot mean without confidence interval',
    )

    add('sql', 'is-null', 'nulls', 'debug',
        'Find rows where a value is missing',
        'WHERE value IS NULL',
        'Equality with NULL yields unknown, which does not pass a WHERE filter. Use IS NULL for '
        'missing values and IS NOT NULL for present ones.',
        'WITH tasks(id, done) AS (VALUES (1, true), (2, NULL))\n'
        'SELECT id FROM tasks WHERE done IS NULL; -- 2',
        'https://www.postgresql.org/docs/18/functions-comparison.html',
        'equals null returns no rows',
        'check for null',
        'find missing values',
    )
    add('sql', 'latest-per-key', 'window functions', 'build',
        'Select the newest row per customer',
        'row_number() OVER (PARTITION BY customer ORDER BY day DESC, id DESC)',
        'Rank within each customer and filter in an outer query. Break equal dates with a unique ID '
        'so the winner is deterministic. Put null dates last in PostgreSQL.',
        'WITH orders(customer, day, id) AS (\n'
        "  VALUES ('A', DATE '2025-01-01', 1), ('A', DATE '2025-01-02', 2)\n"
        '), ranked AS (\n'
        '  SELECT *, row_number() OVER (\n'
        '    PARTITION BY customer ORDER BY day DESC NULLS LAST, id DESC\n'
        '  ) AS rn FROM orders\n'
        ')\n'
        'SELECT customer, id FROM ranked WHERE rn = 1;',
        'https://www.postgresql.org/docs/18/tutorial-window.html',
        'latest record per group',
        'top one per partition',
        'most recent order for each user',
    )
    add('sql', 'left-join', 'joins', 'understand',
        'Keep unmatched rows when filtering a left join',
        'LEFT JOIN orders o ON o.user_id = u.id AND o.paid',
        'A WHERE condition on the right side can remove rows with no match. Put the payment '
        'requirement in ON to retain users with no paid orders.',
        'WITH users(id) AS (VALUES (1), (2)),\n'
        'orders(user_id, paid) AS (VALUES (1, true), (2, false))\n'
        'SELECT u.id, o.paid FROM users u\n'
        'LEFT JOIN orders o ON o.user_id = u.id AND o.paid\n'
        'ORDER BY u.id; -- user 2 has NULL',
        'https://www.postgresql.org/docs/18/queries-table-expressions.html',
        'left join behaves like inner join',
        'where vs on',
        'include rows with no matches',
    )

    add('html', 'label', 'forms', 'build',
        'Connect a visible label to a field',
        '<label for="email">Email</label>',
        'Match the label’s for value to the input’s unique id, not its name. Activating the label '
        'can then focus the associated text field.',
        '<label for="email">Email address</label>\n'
        '<input id="email" name="contact" type="email">',
        'https://html.spec.whatwg.org/multipage/forms.html#the-label-element',
        'click label focus input',
        'associate label and input',
        'for vs name',
    )
    add('html', 'button-type', 'forms', 'debug',
        'Stop a secondary button from submitting a form',
        '<button type="button">Preview</button>',
        'A plain button inside a form can act as a submit button. Give non-submit controls an '
        'explicit type and reserve submit for the intended action.',
        '<form>\n'
        '  <button type="button">Preview</button>\n'
        '  <button type="submit">Save</button>\n'
        '</form>',
        'https://html.spec.whatwg.org/multipage/form-elements.html#the-button-element',
        'button reloads page',
        'prevent form submit on button click',
        'button type default',
    )

    add('css', 'flex-overflow', 'flexbox', 'debug',
        'Allow a flex item to shrink below its content width',
        'min-width: 0;',
        'In a horizontal flex row the automatic minimum width can keep a child as wide as its '
        'content. Set the minimum on the flex item and choose how to display clipped text.',
        '.row { display: flex; width: 12rem; }\n'
        '.row > .title {\n'
        '  min-width: 0;\n'
        '  white-space: nowrap;\n'
        '  overflow: hidden;\n'
        '  text-overflow: ellipsis;\n'
        '}',
        'https://drafts.csswg.org/css-flexbox-1/#min-size-auto',
        'flex child overflows parent',
        "flex item won't shrink",
        'ellipsis not working in flexbox',
    )
    add('css', 'responsive-grid', 'grid', 'build',
        'Fit responsive columns without breakpoints',
        'grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));',
        'Fit as many columns as the container allows. The nested minimum keeps the lower bound '
        'within narrow containers; auto-fit collapses unused tracks so occupied ones can expand.',
        '.cards {\n'
        '  display: grid;\n'
        '  gap: 1rem;\n'
        '  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));\n'
        '}',
        'https://drafts.csswg.org/css-grid-2/#repeat-notation',
        'responsive card layout',
        'auto fit columns without media queries',
        'grid minmax example',
    )

    add('typescript', 'union', 'narrowing', 'debug',
        'Call a string method on a union safely',
        'typeof value === "string"',
        'Check the runtime type before using a method that exists on only one member. In the other '
        'branch TypeScript knows the value is a number.',
        'function label(value: string | number): string {\n'
        '  if (typeof value === "string") return value.trim();\n'
        '  return value.toFixed(2);\n'
        '}\n'
        'console.log(label(3)); // 3.00',
        'https://www.typescriptlang.org/docs/handbook/2/narrowing.html',
        'property trim does not exist on type string or number',
        'TS2339',
        'narrow union type',
    )
    add('typescript', 'pick', 'utility types', 'build',
        'Derive a smaller object type',
        'Pick<User, "id" | "name">',
        'Pick selects properties at compile time. It does not strip additional properties at '
        'runtime, so construct a new object for the public view.',
        'type User = { id: number; name: string; note: string };\n'
        'type Summary = Pick<User, "id" | "name">;\n'
        'function summarize(user: User): Summary {\n'
        '  return { id: user.id, name: user.name };\n'
        '}',
        'https://www.typescriptlang.org/docs/handbook/utility-types.html',
        'select some properties from interface',
        'create subset of type',
        'pick keys from object type',
    )

    add('react', 'list-key', 'lists', 'debug',
        'Give each rendered list item a stable key',
        'items.map(item => <li key={item.id}>{item.name}</li>)',
        'Put the key on the element returned directly by map. Use an ID from the data that stays '
        'with the item when its position changes.',
        'function Menu() {\n'
        "  const items = [{ id: 7, name: 'Tea' }, { id: 8, name: 'Jam' }];\n"
        '  return <ul>{items.map(item => (\n'
        '    <li key={item.id}>{item.name}</li>\n'
        '  ))}</ul>;\n'
        '}',
        'https://react.dev/learn/rendering-lists',
        'each child in a list should have a unique key prop',
        'missing key warning',
        'render array of objects',
    )
    add('react', 'updater', 'state', 'understand',
        'Apply multiple increments in one event',
        'setCount(n => n + 1)',
        'The handler sees one render’s count. Queue updater functions so each increment receives '
        'the previous queued result instead of replacing state with the same value twice.',
        "import { useState } from 'react';\n"
        'function Counter() {\n'
        '  const [count, setCount] = useState(0);\n'
        '  function twice() {\n'
        '    setCount(n => n + 1);\n'
        '    setCount(n => n + 1);\n'
        '  }\n'
        '  return <button onClick={twice}>{count}</button>;\n'
        '}',
        'https://react.dev/learn/queueing-a-series-of-state-updates',
        'setState twice only increments once',
        'previous state callback',
        'batching state updates',
    )

    add('nodejs', 'join', 'paths', 'build',
        'Join file path segments for the host OS',
        'path.join(directory, filename)',
        'Let Node insert platform separators and normalize dot segments. This builds a filesystem '
        'path, not a URL or a check that untrusted paths stay inside a directory.',
        "const path = require('node:path');\n"
        "const file = path.join('reports', 'daily', '..', 'summary.txt');\n"
        'console.log(file); // reports/summary.txt on POSIX',
        'https://nodejs.org/api/path.html#pathjoinpaths',
        'combine folder and filename',
        'cross platform file path',
        'normalize relative path',
    )
    add('nodejs', 'promisify', 'async', 'understand',
        'Await an error-first callback API',
        'const run = promisify(original)',
        'Use promisify for functions whose last argument is a callback of the form (error, result). '
        'Do not wrap a function that already returns a promise.',
        "const { promisify } = require('node:util');\n"
        'function twice(n, done) { done(null, n * 2); }\n'
        'const run = promisify(twice);\n'
        'async function main() {\n'
        '  console.log(await run(4)); // 8\n'
        '}\n'
        'main().catch(console.error);',
        'https://nodejs.org/api/util.html#utilpromisifyoriginal',
        'convert callback to promise',
        'use async await with callbacks',
        'error first callback',
    )

    add('python', 'top-count', 'collections', 'build',
        'Find the two most frequent words',
        'Counter(words).most_common(2)',
        'Counter stores a count per distinct word. most_common returns pairs of words and counts, '
        'with ties in first-seen order.',
        'from collections import Counter\n'
        "words = 'tea jam tea tea jam pie'.split()\n"
        "assert Counter(words).most_common(2) == [('tea', 3), ('jam', 2)]",
        'https://docs.python.org/3/library/collections.html#collections.Counter',
        'top two most common elements',
        'word frequency table',
        'count repeated words',
    )
    add('python', 'mutable-default', 'functions', 'debug',
        'Avoid sharing a default list between calls',
        'def add(item, items=None):',
        'Default arguments are evaluated when the function is defined. Allocate a fresh list inside '
        'the function when none was supplied, preserving an explicitly passed empty list.',
        'def add(item, items=None):\n'
        '    if items is None:\n'
        '        items = []\n'
        '    items.append(item)\n'
        '    return items\n'
        '\n'
        'assert add(1) == [1]\n'
        'assert add(2) == [2]',
        'https://docs.python.org/3/tutorial/controlflow.html#default-argument-values',
        'mutable default argument',
        'list keeps values between function calls',
        'default list not reset',
    )

    add('numpy', 'masked-divide', 'arrays', 'debug',
        'Divide only where denominators are nonzero',
        'np.divide(a, b, out=out, where=b != 0)',
        'Initialize a floating-point output with the desired fallback. Masked positions retain that '
        'value instead of receiving uninitialized data or triggering division by zero.',
        'import numpy as np\n'
        'a = np.array([6, 7])\n'
        'b = np.array([2, 0])\n'
        'out = np.zeros_like(a, dtype=float)\n'
        'np.divide(a, b, out=out, where=b != 0)\n'
        'assert out.tolist() == [3.0, 0.0]',
        'https://numpy.org/doc/stable/reference/generated/numpy.divide.html',
        'RuntimeWarning: divide by zero encountered in divide',
        'safe division replace infinity with zero',
        'skip zero denominator',
    )
    add('numpy', 'reshape', 'arrays', 'understand',
        'Infer the row count from the number of columns',
        'a.reshape(-1, 3)',
        'Use a single -1 for the unknown dimension. The total number of elements must still fit '
        'exactly, so six values form two rows of three but cannot form rows of four.',
        'import numpy as np\n'
        'a = np.arange(6)\n'
        'rows = a.reshape(-1, 3)\n'
        'assert rows.shape == (2, 3)',
        'https://numpy.org/doc/stable/reference/generated/numpy.reshape.html',
        'cannot reshape array of size',
        'what does minus one mean in reshape',
        'convert flat array to matrix',
    )

    add('pandas', 'merge-check', 'joins', 'debug',
        'Detect duplicate lookup keys during a merge',
        'left.merge(right, on="id", how="left", validate="many_to_one")',
        'Repeated keys on both sides can multiply rows. Require one lookup row per key on the right '
        'so a duplicate raises MergeError instead of silently expanding the result.',
        'import pandas as pd\n'
        'orders = pd.DataFrame({"id": [1, 1, 2]})\n'
        'users = pd.DataFrame({"id": [1, 2], "name": ["Ana", "Sam"]})\n'
        'out = orders.merge(users, on="id", how="left", validate="many_to_one")\n'
        'assert out["name"].tolist() == ["Ana", "Ana", "Sam"]',
        'https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.merge.html',
        'merge duplicates rows',
        'merge keys are not unique in right dataset',
        'check many to one join',
    )
    add('pandas', 'invalid-numbers', 'data cleaning', 'build',
        'Locate invalid numeric text',
        'pd.to_numeric(values, errors="coerce")',
        'Coerce failed conversions to missing values. Compare with the original null mask to flag '
        'bad text separately from values that were already missing.',
        'import pandas as pd\n'
        'raw = pd.Series(["10", "oops", None])\n'
        'values = pd.to_numeric(raw, errors="coerce")\n'
        'bad = raw.notna() & values.isna()\n'
        'assert raw[bad].tolist() == ["oops"]',
        'https://pandas.pydata.org/docs/reference/api/pandas.to_numeric.html',
        'unable to parse string at position',
        'find non numeric rows',
        'convert column to numeric with errors',
    )

    add('matplotlib', 'axes-shape', 'subplots', 'debug',
        'Keep subplot indexing consistent with one panel',
        'fig, axes = plt.subplots(1, 1, squeeze=False)',
        'By default a single panel returns an Axes rather than an array. Disable squeezing to keep '
        'a two-dimensional array even when the grid has one row or column.',
        'import matplotlib.pyplot as plt\n'
        'fig, axes = plt.subplots(1, 1, squeeze=False)\n'
        'axes[0, 0].plot([1, 2], [3, 5])\n'
        'assert axes.shape == (1, 1)',
        'https://matplotlib.org/stable/api/_as_gen/matplotlib.pyplot.subplots.html',
        'Axes object is not subscriptable',
        'too many indices for array',
        'subplots single axis indexing',
    )
    add('matplotlib', 'save-first', 'figures', 'build',
        'Save a figure before opening a blocking window',
        'fig.savefig(path)',
        'A blocking show can close and unregister figures. Save before showing the window so a '
        'later pyplot call does not save a new empty figure. This writes trend.png in the current '
        'directory.',
        'import matplotlib.pyplot as plt\n'
        'fig, ax = plt.subplots()\n'
        'ax.plot([1, 2, 3], [2, 4, 3])\n'
        'fig.savefig("trend.png")\n'
        'plt.show()',
        'https://matplotlib.org/stable/api/_as_gen/matplotlib.pyplot.show.html',
        'savefig blank image',
        'save plot as png',
        'show and save same figure',
    )
    return topics
