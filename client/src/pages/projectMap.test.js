import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectFiles, connect, safePath } from './projectMap.js';

test('ignore private paths, dependencies, non-source files and collisions before parsing', async () => {
    for (const name of ['../a.js', 'app/.env', 'app/.git/config.js', 'app/node_modules/a.js', 'secrets.py', 'keys.pem', '/a.js']) assert.equal(safePath(name),false);
    const input = [new File(['first'],'test.py'),new File(['again'],'test.py'),new File(['\0'],'bad.js')];
    const { files, skipped } = await collectFiles(input, {});
    assert.deepEqual(files, {'test.py':'first'});
    assert.equal(skipped.length, 2);
});

test('adding a linked file resolves imports and both directions of calls, not unrelated symbols', () => {
    const source = { imports: [{source:'./lib', names:['sum']}], functions: [{name:'run',line:2,endLine:5}], calls:[{name:'sum',line:3,args:1}] };
    source.functions[0].calls = source.calls;
    const lib = { imports:[], calls:[], functions:[{name:'sum',line:1,endLine:1,params:['a','b'],required:2}] };
    const files = {'src/app.jsx':source,'other.js':lib};
    assert.equal(connect(files).get('src/app.jsx').edges[0].to, undefined);
    const map = connect({...files,'src/lib.ts':lib});
    assert.equal(map.get('src/lib.ts').incoming[0].caller, 'run');
    assert.equal(map.get('src/app.jsx').edges[0].definition.required,2);
    assert.equal(connect({...files,'src/lib.ts':lib,'src/lib.js':lib}).get('src/app.jsx').imports[0].state,'ambiguous');
    const py = connect({'proj/app.py':{...source,imports:[{source:'lib', names:['sum']}]},'proj/lib.py':lib});
    assert.equal(py.get('proj/app.py').edges[0].to,'proj/lib.py');
});
