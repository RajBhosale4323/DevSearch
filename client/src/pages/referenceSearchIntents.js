// Exact topic/title pairs prevent examples and similarly named APIs from inheriting intent.
const loop = ['for loop', 'iterate over collection'];
const fn = ['define function', 'create function', 'function declaration'];
const condition = ['if else', 'conditional statement'];
const iteration = ['for loop', 'while loop', 'do while loop'];
const duplicates = ['remove duplicates', 'deduplicate', 'unique values'];

export const intents = {
    c: {
        'iteration-statement': iteration,
        'selection-statement': [...condition, 'switch case'],
        'function-definition': fn,
        pointer: ['declare pointer', 'pointer declaration'],
        'array-declarator': ['declare array'],
    },
    cpp: {
        'iteration-statement': [...iteration, 'range based for loop'],
        'function-definition': fn,
        'class-specifier': ['define class', 'create class'],
        'lambda-expression': ['anonymous function'],
    },
    csharp: {
        for_statement: ['for loop'], foreach_statement: [...loop, 'foreach loop'],
        while_statement: ['while loop'], method_declaration: ['define method', 'create method'],
        array_creation_expression: ['create array'],
    },
    css: {
        'place-items': ['center div', 'center element', 'center horizontally and vertically', 'grid centering'],
        'align-items': ['center div vertically', 'flexbox cross axis'],
        'justify-content': ['center div horizontally', 'flexbox main axis', 'space between'],
        'text-align': ['center text'], 'border-radius': ['rounded corners', 'round corners'],
        display: ['hide element', 'display flex', 'grid layout'],
    },
    expressjs: {
        'app.get()': ['get route', 'handle get request'],
        'app.post()': ['post route', 'handle post request'],
        'app.use()': ['add middleware', 'mount router'],
        'res.json()': ['send json response', 'return json'],
        'express.json()': ['parse json request body'],
    },
    go: {
        ForStmt: [...loop, 'while loop'], RangeClause: ['range loop', 'iterate map', 'loop over slice'],
        FunctionDecl: fn, GoStmt: ['start goroutine', 'run concurrently'],
        StructType: ['define struct'], IfStmt: condition,
    },
    html: {
        img: ['add image', 'insert image', 'display picture'], a: ['create link', 'hyperlink', 'anchor tag'],
        form: ['create form', 'submit form'], video: ['embed video'],
        table: ['create table'], button: ['create button'],
    },
    java: {
        ForStatement: ['for loop'], EnhancedForStatement: [...loop, 'for each loop', 'iterate array'],
        MethodDeclaration: ['define method', 'create method'],
        ClassDeclaration: ['define class'], ArrayCreationExpression: ['create array'],
    },
    javascript: {
        'Set ( [ iterable ] )': [...duplicates, 'new set', 'dedupe array', 'remove duplicate elements from array', 'remove duplicates from array'],
        'Array.prototype.filter()': ['filter array', 'keep matching elements'],
        'Array.prototype.map()': ['transform array', 'map array'],
        'Array.prototype.sort()': ['sort array', 'sort numbers'],
        'Array.prototype.reduce()': ['sum array', 'reduce array'],
        'Array.prototype.push()': ['append to array', 'add element to array'],
        'Array.prototype.find()': ['find first matching element'],
        'Array.prototype.includes()': ['array contains', 'check if array includes value'],
        'JSON.parse ( text [ , reviver ] )': ['parse json', 'json string to object'],
        'JSON.stringify ( value [ , replacer [ , space ] ] )': ['object to json string', 'serialize json'],
        'fetch()': ['http request', 'fetch data from api'], 'setTimeout()': ['delay execution', 'run later'],
        ForStatement: ['for loop'], ForInOfStatement: ['for of loop', 'for in loop', 'iterate array'],
    },
    kotlin: { forStatement: loop, whileStatement: ['while loop'], functionDeclaration: fn, ifExpression: condition },
    matplotlib: {
        'Line chart with labels': ['plot line', 'line graph', 'axis labels'],
        'Save a figure': ['save plot', 'export image', 'save chart as png'],
        Subplots: ['multiple plots', 'side by side charts'],
        'matplotlib.pyplot.scatter': ['scatter plot'], 'matplotlib.pyplot.hist': ['histogram'],
    },
    nodejs: {
        'fs.readFile(path[, options], callback)': ['read file', 'load text file', 'async file read'],
        'fs.writeFile(file, data[, options], callback)': ['write file', 'save text file'],
        'http.createServer([options][, requestListener])': ['create http server', 'start web server'],
    },
    numpy: {
        'numpy.mean': ['average array', 'calculate mean'], 'numpy.unique': [...duplicates, 'dedupe array'],
        'numpy.reshape': ['reshape array', 'change array dimensions'],
        'numpy.concatenate': ['join arrays', 'combine two arrays', 'merge arrays'],
        'numpy.zeros': ['create array of zeros'], 'Select by mask': ['filter array', 'boolean indexing'],
    },
    pandas: {
        'Count missing values': ['missing values', 'missing data', 'count nulls', 'count nan values'],
        'pandas.DataFrame.isna': ['detect missing values', 'find null values', 'check for nan'],
        'pandas.DataFrame.dropna': ['remove missing values', 'drop rows with missing values', 'drop columns with missing data', 'drop nulls', 'remove nan rows'],
        'pandas.DataFrame.fillna': ['fill missing values', 'fill missing data', 'replace missing data', 'replace nan with zero', 'fill nulls'],
        'pandas.DataFrame.drop_duplicates': [...duplicates.slice(0, 2), 'remove duplicate rows'],
        'pandas.read_csv': ['read csv file', 'load csv', 'import csv'],
        'pandas.DataFrame.to_csv': ['export csv', 'save dataframe to csv'],
        'pandas.DataFrame.sort_values': ['sort rows by column'],
        'Join on a key': ['combine tables', 'merge two dataframes', 'join dataframes'],
        'Group and aggregate': ['group by column', 'groupby aggregation'],
    },
    php: {
        for_statement: ['for loop'], foreach_statement: [...loop, 'foreach loop', 'iterate array'],
        while_statement: ['while loop'], function_declaration_statement: fn, if_stmt: condition,
    },
    python: {
        'Grammar: for_stmt': [...loop, 'iterate over sequence', 'loop through list', 'iterate over list', 'for in loop'],
        'Grammar: while_stmt': ['while loop'], 'Grammar: if_stmt': condition,
        'Grammar: function_def': fn, 'Grammar: listcomp': ['list comprehension'],
        'Grammar: try_stmt': ['handle exceptions', 'try except', 'catch error'],
        enumerate: ['loop with index', 'iterate list with index'], range: ['sequence of numbers', 'for loop range'],
        set: [...duplicates, 'remove duplicates from list'], sorted: ['sort list'],
        open: ['open file', 'read file', 'write file'], len: ['list length', 'string length'],
    },
    react: {
        'useState(initialState)': ['manage state', 'update component state', 'state hook'],
        'useEffect(setup, dependencies?)': ['side effects', 'effect cleanup', 'run after render'],
        'useRef(initialValue)': ['dom reference', 'store mutable value'],
        'useMemo(calculateValue, dependencies)': ['cache calculation', 'memoize value'],
    },
    ruby: { lambda: ['anonymous function'], defn_head: ['define method'], method_call: ['call method'] },
    rust: {
        IteratorLoopExpression: loop, PredicateLoopExpression: ['while loop'],
        InfiniteLoopExpression: ['infinite loop'], Function: fn, MatchExpression: ['pattern matching'],
        Struct: ['define struct'], ClosureExpression: ['anonymous function'],
    },
    seaborn: {
        'seaborn.boxplot': ['box plot', 'box and whisker plot'],
        'seaborn.heatmap': ['correlation matrix', 'heat map'],
        Histogram: ['plot distribution', 'frequency distribution'],
        'Scatterplot from a DataFrame': ['scatter plot', 'plot two columns'],
    },
    sql: {
        'Joined Tables': ['join', 'combine tables', 'combine rows from two tables', 'join two tables', 'merge two tables', 'join multiple tables', 'inner join', 'left join', 'outer join'],
        DISTINCT: ['remove duplicates', 'unique rows'], 'The WHERE Clause': ['filter rows'],
        'Sorting Rows (ORDER BY)': ['sort rows', 'sort results', 'order by'],
        'The GROUP BY and HAVING Clauses': ['group by', 'aggregate rows', 'filter groups'],
        'LIMIT and OFFSET': ['pagination', 'limit rows'],
        INSERT: ['add row'], UPDATE: ['modify rows'], DELETE: ['remove rows'],
    },
    swift: {
        'for-in-statement': loop, 'while-statement': ['while loop'], 'function-declaration': fn,
        'if-statement': condition, 'closure-expression': ['anonymous function'],
    },
    typescript: {
        Interfaces: ['define interface', 'object shape'], 'Union Types': ['multiple types', 'either type'],
        'Partial<Type>': ['make properties optional'], 'Omit<Type, Keys>': ['remove properties from type'],
        'Record<Keys, Type>': ['typed dictionary'], ForStatement: ['for loop'],
    },
    'web-scraping': {
        'Step 1 — Request with timeout': ['download web page', 'http request timeout'],
        'Step 2 — Check response status': ['check status code'],
        'Step 3 — Parse HTML': ['parse html', 'beautifulsoup parser'],
        'Step 4 — Select and check elements': ['select elements', 'css selector'],
        'Step 7 — Paginate politely': ['pagination', 'scrape multiple pages'],
    },
};
