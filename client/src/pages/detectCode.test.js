import {test} from 'node:test';
import assert from 'node:assert/strict';
import {detectCode,language} from './detectCode.js';

test('recognize snippets without running them',()=>{
    for(const [code,expected] of [ ['const x = "None";', 'js'], ['function say(){return <b>Hello</b>}', 'jsx'],
        ['interface User { name: string }','ts'],['const App = (x: number) => <View/>','tsx'],
        ['def name(x): return x', 'py'], ['import pandas as pd', 'py'], ['x = 1',''],['public class App {}',''] ])
        assert.equal(detectCode(code),expected,code);
});
test('paths in a mixed project select their own language',()=>{
    assert.deepEqual(['project/a.tsx','mod.PY','src/b.mjs'].map(language),['typescript','python','javascript']);
});
