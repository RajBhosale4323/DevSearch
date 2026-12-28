import test from 'node:test';
import assert from 'node:assert/strict';
import { traceTree, walkthrough } from './traceTree.js';
import { connect } from './projectMap.js';
import { parseFile } from './codeParser.js';
const graph = connect({'a.js':parseFile('a.js','function a(){ b(); external(); } function b(){ a(); } a();')});
const file = graph.get('a.js');
const [a,b] = file.functions;
test('trace stops at recursion and preserves unresolved calls',()=>{
    const tree = traceTree(graph,file,a);
    assert.equal(tree.children[0].children[0].cycle,true);
    assert.equal(tree.children[1].unresolved,true);
    assert.equal(traceTree(graph,file,a,false,1).hidden,1);
});
test('incoming tree traces owners back to module scope',()=>{
    const tree = traceTree(graph,file,b,true);
    assert.equal(tree.children[0].fn,a);
    assert.ok(tree.children[0].children.some(child=>!child.fn));
    assert.match(walkthrough(file)[0], /external/);
    const valid = connect({'b.js':parseFile('b.js','function a(){} a();')});
    assert.match(walkthrough(valid.get('b.js'))[0],/calls a from the top level/);
});
