import { parse } from '@babel/parser'
import { parsePython, pythonGlobals } from './codeParserPython.js'

const jsGlobals = new Set(`arguments undefined NaN Infinity globalThis window self global console document navigator location history screen performance crypto localStorage sessionStorage process require exports module __filename __dirname Buffer alert confirm prompt fetch atob btoa setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame queueMicrotask structuredClone addEventListener removeEventListener parseInt parseFloat isFinite isNaN encodeURI encodeURIComponent decodeURI decodeURIComponent eval Object Array String Boolean Number BigInt Symbol Function Date RegExp JSON Math Intl Map Set WeakMap WeakSet Promise Proxy Reflect Error TypeError SyntaxError RangeError ReferenceError URIError AggregateError EvalError URL URLSearchParams FormData Headers Request Response AbortController Blob File FileReader Event CustomEvent HTMLElement Image Audio WebSocket Worker ArrayBuffer DataView Uint8Array TextEncoder TextDecoder`.split(' '))

function scope(parent, owner = parent?.owner) {
  return { parent, owner, bindings: new Map() }
}

// Resolve after traversal so later declarations, recursion and shadowing work.
function checkReferences(refs, globals, issue) {
  for (const { env, name, at, call } of refs) {
    let target = env
    while (target && !target.bindings.has(name) && !target.wildcard) target = target.parent
    if (!target) {
      if (!globals.has(name)) issue(at, `“${name}” is not defined in this file. Check the spelling or import it.`)
      continue
    }
    const fn = target.bindings.get(name)
    if (!fn || !call || call.spread) continue
    if (fn.requiredNames) {
      const positional = call.args - (call.keywords?.length ?? 0)
      const supplied = new Set(fn.positional.slice(0, positional))
      const keywords = call.keywords ?? []
      const duplicate = keywords.find(k => supplied.has(k) && fn.named.has(k))
      const unexpected = keywords.find(k => !fn.named.has(k))
      for (const key of keywords) if (fn.named.has(key)) supplied.add(key)
      const missing = fn.requiredNames.filter(p => !supplied.has(p))
      if (duplicate) issue(at, `${name} received multiple values for ${duplicate}.`)
      else if (unexpected && !fn.kwargs) issue(at, `${name} has no keyword parameter named ${unexpected}.`)
      else if (missing.length) issue(at, `${name} is missing required arguments: ${missing.join(', ')}.`)
      else if (!fn.varargs && positional > fn.positional.length) issue(at, `${name} accepts at most ${fn.positional.length} positional arguments; received ${positional}.`)
    } else if (call.args < fn.required) {
      issue(at, `${name} requires at least ${fn.required} argument${fn.required === 1 ? '' : 's'}; received ${call.args}.`)
    } else if (!fn.variadic && call.args > fn.params.length) {
      issue(at, `${name} declares ${fn.params.length} parameters; received ${call.args} arguments.`)
    }
  }
}

/** Static analysis only. Locations are 1-based; file calls include nested calls. */
export function parseFile(path, source) {
  const result = { functions: [], imports: [], calls: [], issues: [] }
  const python = /\.py[iw]?$/i.test(path)
  const refs = []
  function issue({ line, column }, message, severity = 'warning') {
    result.issues.push({ line, column, message, severity })
  }
  function call(env, at, data) {
    const entry = { name: data.name, line: at.line, args: data.args }
    if (data.spread) entry.spread = true
    if (data.keywords?.length) entry.keywords = data.keywords
    result.calls.push(entry)
    env.owner?.calls.push(entry)
    if (data.direct) refs.push({ env, at, name: entry.name, call: entry })
  }
  const context = { result, issue, call, scope, refs }
  try {
    if (python) parsePython(source, context)
    else if (/\.(?:[cm]?[jt]s|[jt]sx)$/i.test(path)) parseJS(path, source, context)
    else issue({ line: 1, column: 1 }, 'Unsupported file extension.')
    if (!result.issues.some(i => i.severity === 'error')) checkReferences(refs, python ? pythonGlobals : jsGlobals, issue)
  } catch (error) {
    const at = error.loc ? position(error.loc) : { line: 1, column: 1 }
    issue(at, error instanceof RangeError ? 'Source nesting is too deep to analyze.' : error.message, 'error')
  }
  result.issues.sort((a, b) => a.line - b.line || a.column - b.column)
  return result
}

const position = loc => ({ line: loc.line, column: loc.column + 1 })
const functionTypes = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ClassMethod', 'ClassPrivateMethod', 'ObjectMethod'])
const wrappers = new Set(['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'TSTypeAssertion', 'TSInstantiationExpression'])

function bindings(node) {
  switch (node?.type) {
    case 'Identifier': return [node.name]
    case 'ObjectPattern': return node.properties.flatMap(p => bindings(p.value ?? p.argument))
    case 'ArrayPattern': return node.elements.flatMap(bindings)
    case 'AssignmentPattern': return bindings(node.left)
    case 'RestElement': return bindings(node.argument)
    case 'TSParameterProperty': return bindings(node.parameter)
    default: return []
  }
}

function parseJS(path, source, { result, issue, call, scope, refs }) {
  const plugins = ['decorators-legacy']
  if (/\.[cm]?tsx?$/i.test(path)) plugins.push('typescript')
  if (!/\.[cm]?ts$/i.test(path)) plugins.push('jsx')
  const ast = parse(source, { sourceType: 'unambiguous', plugins, errorRecovery: true, attachComment: false })
  for (const error of ast.errors) issue(position(error.loc), error.message, 'error')
  const text = node => source.slice(node.start, node.end)
  const bind = (env, node) => bindings(node).forEach(name => env.bindings.set(name, null))

  function visit(node, env, parent, key) {
    if (!node?.type) return
    const { type, loc } = node
    const at = position(loc.start)
    const line = at.line
    if (type === 'ImportDeclaration') {
      const names = node.specifiers.map(s => s.local.name)
      names.forEach(name => env.bindings.set(name, null))
      result.imports.push({ source: node.source.value, names, line })
      return
    }
    if (type === 'TSDeclareFunction' || type === 'TSEnumDeclaration' || type === 'TSModuleDeclaration') bind(env, node.id)
    if (type.startsWith('TS') && !wrappers.has(type) && type !== 'TSParameterProperty') return
    if (type === 'VariableDeclarator') {
      let dest = env
      if (parent.kind === 'var') while (dest.block) dest = dest.parent
      bind(dest, node.id)
      if (node.init?.callee?.name === 'require' && node.init.arguments[0]?.type === 'StringLiteral') {
        result.imports.push({ source: node.init.arguments[0].value, names: bindings(node.id), line })
      }
    }
    if (type === 'ClassDeclaration') bind(env, node.id)
    if (['BlockStatement', 'CatchClause', 'ForStatement', 'ForOfStatement', 'ForInStatement'].includes(type)) {
      env = scope(env)
      env.block = true
      if (node.param) bind(env, node.param)
    }
    if (functionTypes.has(type)) {
      const target = parent.type === 'VariableDeclarator' ? parent.id : parent.type === 'AssignmentExpression' ? parent.left : null
      const keyNode = node.key ?? (parent.type === 'ObjectProperty' || parent.type === 'ClassProperty' ? parent.key : null)
      const name = target?.name ?? node.id?.name ?? (keyNode && text(keyNode)) ?? (parent.type === 'ExportDefaultDeclaration' ? 'default' : `<anonymous:${line}>`)
      const fn = { name, line, endLine: loc.end.line, params: [], required: 0, variadic: false, calls: [], returns: [] }
      result.functions.push(fn)
      if (type === 'FunctionDeclaration' || target?.type === 'Identifier') {
        let dest = env
        while (dest.block && !dest.bindings.has(name) && parent.type === 'VariableDeclarator') dest = dest.parent
        dest.bindings.set(name, fn)
      }
      env = scope(env, fn)
      if (node.id) env.bindings.set(node.id.name, fn)
      for (const param of node.params) {
        const p = param.parameter ?? param
        if (p.name === 'this') continue
        bind(env, p)
        const base = p.left ?? p.argument ?? p
        fn.params.push(base.name ?? source.slice(base.start, base.typeAnnotation?.start ?? base.end))
        if (p.type === 'RestElement') fn.variadic = true
        else if (!p.optional && p.type !== 'AssignmentPattern') fn.required = fn.params.length
      }
      if (node.body.type !== 'BlockStatement') fn.returns.push(text(node.body))
    }
    if (type === 'ReturnStatement' && env.owner) env.owner.returns.push(node.argument ? text(node.argument) : '')
    if (['CallExpression', 'OptionalCallExpression', 'NewExpression'].includes(type)) {
      const { callee, arguments: args } = node
      call(env, at, { name: text(callee), args: args.length, direct: callee.type === 'Identifier', spread: args.some(a => a.type === 'SpreadElement') })
    }
    if (type === 'Identifier') {
      const skip = node.name === 'this' || ['id', 'label', 'meta', 'local', 'exported'].includes(key) ||
        (['property', 'key'].includes(key) && !parent.computed) || key === 'callee' ||
        (parent.type === 'UnaryExpression' && parent.operator === 'typeof') || parent.type === 'PrivateName'
      if (!skip) refs.push({ env, name: node.name, at })
      return
    }
    if (type === 'JSXIdentifier' && ((parent.type === 'JSXOpeningElement' && key === 'name' && /^[A-Z]/.test(node.name)) || key === 'object')) {
      refs.push({ env, name: node.name, at })
    }
    for (const [field, value] of Object.entries(node)) {
      if (Array.isArray(value)) value.forEach(child => visit(child, env, node, field))
      else if (value?.type) visit(value, env, node, field)
    }
  }
  visit(ast.program, scope())
}
