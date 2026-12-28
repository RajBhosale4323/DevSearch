import { parser } from '@lezer/python'

export const pythonGlobals = new Set(`__name__ __file__ __package__ __doc__ __class__ __builtins__ __annotations__ NotImplemented Ellipsis abs aiter all any anext ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip __import__ exit quit BaseException Exception ExceptionGroup ArithmeticError AssertionError AttributeError EOFError ImportError IndexError KeyError KeyboardInterrupt LookupError MemoryError NameError NotImplementedError OSError OverflowError RuntimeError StopIteration SyntaxError SystemExit TypeError ValueError ZeroDivisionError FileNotFoundError PermissionError IOError TimeoutError UnicodeError Warning`.split(' '))

function children(node) {
  const list = []
  for (let child = node?.firstChild; child; child = child.nextSibling) {
    if (child.name !== 'Comment') list.push(child)
  }
  return list
}

// Only split at commas directly inside the list, never inside a default or nested call.
function groups(nodes) {
  const parts = [[]]
  for (const n of nodes) {
    if (n.name === ',') parts.push([])
    else if (n.name !== '(' && n.name !== ')') parts.at(-1).push(n)
  }
  return parts.filter(part => part.length)
}

export function parsePython(source, { result, issue, call, scope, refs }) {
  const starts = [0]
  for (const match of source.matchAll(/\r\n?|\n/g)) starts.push(match.index + match[0].length)
  function position(offset) {
    let low = 0, high = starts.length
    while (low + 1 < high) {
      const mid = (low + high) >>> 1
      if (starts[mid] <= offset) low = mid
      else high = mid
    }
    return { line: low + 1, column: offset - starts[low] + 1 }
  }
  const text = n => source.slice(n.from, n.to)
  const join = nodes => nodes.map(text).join('')
  function imports(nodes, env, line) {
    const index = nodes.findIndex(n => n.name === 'import')
    const from = index > 0 ? join(nodes.slice(1, index)) : ''
    const names = []
    for (const part of groups(nodes.slice(index + 1))) {
      const alias = part.findIndex(n => n.name === 'as')
      const name = text(alias < 0 ? part[0] : part.at(-1))
      if (name === '*') env.wildcard = true
      else env.bindings.set(name, null)
      if (from) names.push(name)
      else result.imports.push({ source: join(alias < 0 ? part : part.slice(0, alias)), names: [name], line })
    }
    if (from) result.imports.push({ source: from, names, line })
  }

  function define(node, nodes, env, line, parent) {
    const lambda = node.name === 'LambdaExpression'
    const id = lambda ? (parent?.name === 'AssignStatement' ? parent.firstChild : null) : node.getChild('VariableName')
    const name = id ? text(id) : `<lambda:${line}>`
    const endLine = position(Math.max(node.from, node.from + text(node).trimEnd().length - 1)).line
    const fn = { name, line, endLine, params: [], required: 0, variadic: false, calls: [], returns: [] }
    result.functions.push(fn)
    const signature = { requiredNames: [], positional: [], named: new Set(), varargs: false, kwargs: false }
    if (id) env.bindings.set(name, signature)
    const inner = scope(env, fn)
    let keywordOnly = false, defaultSeen = false
    const params = children(node.getChild('ParamList'))
    // Lezer omits the positional-only slash from the parameter tree.
    const slash = params.find((n, i) => i && n.name === ',' && params[i - 1].name === ',' && source.slice(params[i - 1].to, n.from).includes('/'))
    for (const part of groups(params)) {
      const star = ['*', '**'].includes(part[0].name)
      if (star) keywordOnly = true
      const param = part.find(n => n.name === 'VariableName')
      if (!param) continue
      const label = text(param)
      inner.bindings.set(label, null)
      fn.params.push(label)
      const eq = part.findIndex(n => n.name === 'AssignOp')
      if (star) {
        fn.variadic = true
        if (part[0].name === '*') signature.varargs = true
        else signature.kwargs = true
      } else {
        if (!keywordOnly) signature.positional.push(label)
        if (!slash || param.from > slash.from) signature.named.add(label)
        if (eq < 0) {
          if (defaultSeen && !keywordOnly) issue(position(param.from), 'Required parameter follows a default parameter.', 'error')
          signature.requiredNames.push(label)
        } else {
          defaultSeen = true
          for (const expr of part.slice(eq + 1)) visit(expr, env, node)
        }
      }
    }
    fn.required = signature.requiredNames.length
    const body = lambda ? nodes.at(-1) : node.getChild('Body')
    if (body) {
      if (lambda) fn.returns.push(text(body))
      visit(body, inner, node)
    }
  }

  function bindTarget(n, env) {
    if (n.name === 'VariableName') env.bindings.set(text(n), null)
    if (['TupleExpression', 'ArrayExpression', 'ParenthesizedExpression'].includes(n.name)) {
      for (const child of children(n)) bindTarget(child, env)
    }
  }

  function visit(node, env, parent) {
    const type = node.name
    const nodes = children(node)
    const at = position(node.from)
    // Lezer can recover a mismatched dedent as a normal sibling statement.
    if (type === 'Script' || type === 'Body') {
      let indent = type === 'Script' ? 0 : null
      for (const child of nodes) {
        if (child.name === ':' || child.type.isError) continue
        const pos = position(child.from)
        const prefix = source.slice(starts[pos.line - 1], child.from)
        if (!/^[ \t]*$/.test(prefix)) continue
        let width = 0
        for (const char of prefix) width += char === '\t' ? 8 - width % 8 : 1
        indent ??= width
        if (indent !== width) issue(pos, 'Unexpected indentation. Align statements in the same block.', 'error')
      }
    }
    if (type === 'ImportStatement') return imports(nodes, env, at.line)
    if (type === 'FunctionDefinition' || type === 'LambdaExpression') return define(node, nodes, env, at.line, parent)
    if (type === 'ClassDefinition') {
      const id = node.getChild('VariableName')
      if (id) bindTarget(id, env)
      env = scope(env)
    }
    if (type === 'AssignStatement' || type === 'NamedExpression') {
      const last = nodes.findLastIndex(n => n.name === 'AssignOp')
      for (const n of nodes.slice(0, last < 0 ? 1 : last)) bindTarget(n, env)
    }
    if (type === 'ForStatement' || type.includes('Comprehension') || type === 'ArgList') {
      if (type.includes('Comprehension') || (type === 'ArgList' && node.getChild('for'))) env = scope(env)
      let target = false
      for (const n of nodes) {
        if (n.name === 'for') target = true
        else if (n.name === 'in') target = false
        else if (target) bindTarget(n, env)
      }
    }
    if (type === 'WithStatement' || type === 'TryStatement') {
      nodes.forEach((n, i) => { if (nodes[i - 1]?.name === 'as') bindTarget(n, env) })
    }
    if (type === 'CallExpression' && nodes.length) {
      const callee = nodes[0]
      const args = children(node.getChild('ArgList'))
      const parts = groups(args)
      const keywords = parts.filter(part => part[1]?.name === 'AssignOp').map(part => text(part[0]))
      call(env, at, { name: text(callee), direct: callee.name === 'VariableName', args: args.some(n => n.name === 'for') ? 1 : parts.length, keywords, spread: parts.some(part => ['*', '**'].includes(part[0].name)) })
    }
    if (type === 'ReturnStatement') {
      if (env.owner) env.owner.returns.push(source.slice(node.firstChild.to, node.to).trim())
      else issue(at, 'Return outside a function.', 'error')
    }
    if (type === 'TypeDef') return
    if (type === 'VariableName') {
      if (parent.name === 'CallExpression' && parent.from === node.from) return
      if (parent.name === 'ArgList' && node.nextSibling?.name === 'AssignOp') return
      refs.push({ env, name: text(node), at })
    }
    for (const child of nodes) visit(child, env, node)
  }

  const tree = parser.parse(source)
  // Check recovery nodes even inside annotations and parameter lists we skip below.
  tree.iterate({ enter(n) {
    if (!n.type.isError) return
    const body = n.node.parent?.name === 'Body'
    const message = body ? (n.node.prevSibling ? 'Expected an indented block.' : 'Expected “:” before the block.') : 'Invalid or incomplete Python syntax.'
    issue(position(n.from), message, 'error')
  } })
  visit(tree.topNode, scope())
}
