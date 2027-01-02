import { useState } from 'react';
import { names,fileType } from './detectCode';
import './flowMap.css';

function Node({title,caption,onClick,kind,tip}) {
    return <button type="button" className={'flow-node '+kind} title={tip || caption} onClick={onClick}>
        <strong>{title}</strong><small>{caption}</small>
    </button>;
}
function Lane({items,left}) {
    const [more,setMore]=useState(false);
    const visible=more?items.slice(0,40):items.slice(0,4);
    return <div className={'flow-lane '+(left?'before':'after')}>
        <h4>{left?'Called by':'Calls'} · {items.length}</h4>
        {!items.length && <span className="flow-empty">{left?'No known callers':'No direct calls'}</span>}
        {visible.map((item,i)=><Node key={i} {...item}/>)}
        {items.length>4 && <button className="trace-link" onClick={()=>setMore(!more)}>{more?'Show less':`Show ${Math.min(items.length,40)} of ${items.length}`}</button>}
    </div>;
}
export default function FlowMap({file,graph,files,jump}) {
    const [index,setIndex] = useState(0);
    const fn=file.functions[index];
    const list=Array.from(graph.values());
    const [filter,setFilter]=useState('');
    if(files) return <div className="flow-files">
        <label>Filter files <input type="search" value={filter} onChange={e=>setFilter(e.target.value)} /></label>
        <div>{list.filter(m=>m.path.toLowerCase().includes(filter.toLowerCase())).map(m=><article key={m.path}>
            <Node title={m.path} caption={`${names[fileType(m.path)]} · ${m.functions.length} functions · ${m.issues.length} issues`} kind={file===m?'core':'known'} onClick={()=>jump(m.path)}/>
            {m.imports.map((imp,i)=><div key={i} className="file-edge">↳ {imp.target?<button className="trace-link" onClick={()=>jump(imp.target)}>{imp.target}</button>:<span>{imp.source} · {imp.state}</span>}</div>)}
        </article>)}</div>
    </div>;
    const go=(path,def,line)=>{
        if(path===file.path && def && def!==fn) setIndex(file.functions.indexOf(def));
        else jump(path,line);
    };
    const incoming=file.incoming.filter(e=>e.definition===fn).map(e=>({title:e.caller,caption:`${e.from}:${e.line}`,kind:'known',onClick:()=>go(e.from,e.owner,e.line)}));
    const outgoing=file.edges.filter(e=>e.owner===fn).map(e=>({title:e.name,caption:e.definition?`${e.to}:${e.definition.line}`:`L${e.line} · ${e.ambiguous?'ambiguous':'unresolved'}`,kind:e.definition?'known':'unknown',onClick:()=>go(e.to || e.from,e.definition,e.definition?.line || e.line)}));
    return <section className="flow-map" aria-label="Function graph">
        <div className="flow-tools">
            <label>Focus <select value={fn?index:-1} onChange={e=>setIndex(Number(e.target.value))}>
                <option value={-1}>Module scope</option>{file.functions.map((f,i)=><option key={i} value={i}>{f.name} · L{f.line}</option>)}
            </select></label>
            <span>{names[fileType(file.path)]} / {file.path}</span>
        </div>
        <div className="flow-grid">
            <Lane key={'in'+index} items={incoming} left/>
            <div className="flow-center">
                <h4>Selected</h4>
                <Node title={fn?.name || 'Module scope'} caption={`Open source ↗ L${fn?.line || 1}`} kind="core" onClick={()=>jump(file.path,fn?.line||1)}/>
            </div>
            <Lane key={'out'+index} items={outgoing}/>
        </div>
        {fn && <div className="flow-io"><div><b>Inputs</b>{fn.params.length?fn.params.map((v,i)=><code key={i}>{v}</code>):'None'}</div><div><b>Returns</b>{fn.returns.length?fn.returns.slice(0,4).map((v,i)=><code key={i}>{v.slice(0,140)}</code>):'No expression detected'}</div></div>}
        <small>Choose a node to explore it. Dashed outlines mean the definition could not be resolved.</small>
    </section>;
}
