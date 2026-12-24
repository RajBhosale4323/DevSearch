import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseFile } from './codeParser.js'

test('JS tracks nested scopes, separate call owners and later declarations', () => {
  const out = parseFile('app.js', `import { sum as add } from './lib'
run(2)
function run(x, y = 0) {
  // fake(1)
  const work = z => add(x, z)
  return work(y)
}
work(4)`)
  assert.deepEqual(out.imports, [{ source: './lib', names: ['add'], line: 1 }])
  assert.deepEqual(out.functions[0], { name: 'run', line: 3, endLine: 7, params: ['x', 'y'], required: 1, variadic: false, calls: [{ name: 'work', line: 6, args: 1 }], returns: ['work(y)'] })
  assert.deepEqual(out.functions[1].returns, ['add(x, z)'])
  assert.deepEqual(out.calls.map(c => c.name), ['run', 'add', 'work', 'work'])
  assert.equal(out.issues.length, 1)
  assert.equal(out.issues[0].line, 8)
  assert.match(out.issues[0].message, /work.*not defined/)
})

test('JSX, TS and TSX skip type names but check runtime names', () => {
  for (const ext of ['jsx', 'tsx']) {
    const out = parseFile(`app.${ext}`, `import Card from './Card'
export const View = ({label}${ext === 'tsx' ? ': Props' : ''}) => <Card>{label.trim()}</Card>
const other = <Missing/>`)
    assert.deepEqual(out.functions[0].params, ['{label}'])
    assert.deepEqual(out.functions[0].returns, ['<Card>{label.trim()}</Card>'])
    assert.deepEqual(out.calls, [{ name: 'label.trim', line: 2, args: 0 }])
    assert.equal(out.issues.length, 1)
    assert.match(out.issues[0].message, /Missing/)
  }
  const ts = parseFile('lib.ts', `const first = <T>(a: T, b?: T, ...others: T[]): T => a
first(1); first(); first(...[1, 2]);`)
  assert.deepEqual(ts.functions[0].params, ['a', 'b', 'others'])
  assert.equal(ts.functions[0].required, 1)
  assert.equal(ts.functions[0].variadic, true)
  assert.equal(ts.issues.length, 1)
  assert.equal(ts.issues[0].column, 11)
  assert.match(ts.issues[0].message, /first.*1.*0/)
})

test('Python uses AST list boundaries for aliases, annotations, defaults, calls and keyword-only parameters', () => {
  const out = parseFile('a.py', `from ..lib import (make as build, run)
import os.path as p, math
async def go(a: int, b=(1, 2), *args, k, **kwargs):
    return build(p.join(a, b), k) # fake()

go(1, k=2)
go(1, 2, 3)
go(*[1], **{})
`)
  assert.deepEqual(out.imports, [{ source: '..lib', names: ['build', 'run'], line: 1 }, { source: 'os.path', names: ['p'], line: 2 }, { source: 'math', names: ['math'], line: 2 }])
  assert.deepEqual(out.functions, [{ name: 'go', line: 3, endLine: 4, params: ['a', 'b', 'args', 'k', 'kwargs'], required: 2, variadic: true, calls: [{ name: 'build', line: 4, args: 2 }, { name: 'p.join', line: 4, args: 2 }], returns: ['build(p.join(a, b), k)'] }])
  assert.deepEqual(out.calls[2].keywords, ['k'])
  assert.equal(out.calls[4].spread, true)
  assert.equal(out.issues.length, 1)
  assert.equal(out.issues[0].line, 7)
  assert.match(out.issues[0].message, /missing.*k/)
})

test('Python resolves local names but not a sibling’s variables', () => {
  const out = parseFile('a.py', `def f(vals):
    twice = lambda x: x * 2
    return [twice(v) for v in vals]
def g():
    return twice(missing)
f([], 2)`)
  assert.deepEqual(out.issues.map(i => i.line), [5, 5, 6])
  assert.match(out.issues[0].message, /twice/)
  assert.match(out.issues[1].message, /missing/)
  assert.match(out.issues[2].message, /at most/)
})

test('syntax errors have one-based locations, not secondary unresolved-name noise', () => {
  for (const [path, source] of [['x.py', 'def f(a)\n    return bad(a)'], ['x.py', 'def f():\npass'], ['x.ts', 'let x: = 42'], ['x.jsx', '<span>'], ['x.js', 'function f( {']]) {
    const { issues } = parseFile(path, source)
    assert.ok(issues.length && issues.every(i => i.severity === 'error' && i.line > 0 && i.column > 0 && i.message), path)
  }
})

test('Python checks dedents and keyword binding without flagging multiline arguments', () => {
  const out = parseFile('a.py', `def f(a, /, b): return a+b
f(1, b=2)
f(a=1, b=2)
f(1, 2, b=3)
f(1,
    2)`)
  assert.deepEqual(out.issues.map(i => i.line), [3, 4])
  assert.match(out.issues[0].message, /keyword/)
  assert.match(out.issues[1].message, /multiple/)
  const bad = parseFile('x.py', 'def f():\n    pass\n  x=2')
  assert.match(bad.issues[0].message, /indentation/)
})

test('parsing cannot execute input; strings and comments are not calls', () => {
  const out = parseFile('main.cjs', `globalThis.__parserRan = true; const lib = require('./lib'); lib.go('hidden()'); // never()`)
  assert.equal(globalThis.__parserRan, undefined)
  assert.deepEqual(out.calls.map(c => c.name), ['require', 'lib.go'])
  assert.deepEqual(out.imports, [{ source: './lib', names: ['lib'], line: 1 }])
  assert.deepEqual(parseFile('a.py', `# fake()\nprint('danger()')`).calls, [{ name: 'print', line: 2, args: 1 }])
})
