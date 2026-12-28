import { useState, useMemo } from 'react';
import { traceTree } from './traceTree.js';

function Branch({ node, jump, reverse, level = 0 }) {
    const { fn, path, via, unresolved, cycle, children, hidden } = node;
    const label = unresolved ? via.name : fn ? `${fn.name}(${fn.params.join(', ')})` : 'Module scope';
    const content = <>
        <div className="map-location">
            {via && <button className="trace-link" onClick={()=>jump(via.from,via.line)}>{via.from}:{via.line} · {via.spread || !Number.isInteger(via.args) || via.args < 0 ? 'argument count uncertain' : `${via.args} supplied`}</button>}
            {fn && <button className="trace-link" onClick={()=>jump(path,fn.line)}>{path}:{fn.line} · {label}</button>}
            {unresolved && <span>{via.ambiguous ? 'Multiple matches' : 'Definition not found locally'}</span>}
            {cycle && <span>Cycle · already shown above</span>}
        </div>
        {children.length > 0 && <ul>{children.map((child,i)=><Branch key={i} node={child} jump={jump} reverse={reverse} level={level+1}/>)}</ul>}
        {!!hidden && <small>{hidden} more links. Select a closer function to continue.</small>}
    </>;
    const title = <><code>{label}</code> {children.length > 0 && <span className="map-count">{children.length} {reverse ? 'incoming' : 'outgoing'}</span>}</>;
    return <li>{children.length ? <details open={level<2}><summary>{title}</summary>{content}</details> : <div className="map-leaf">{title}{content}</div>}</li>;
}

export default function TraceTree({ graph, file, jump, advanced }) {
    const [index, setIndex] = useState(file.functions.length ? 0 : -1);
    const [reverse, setReverse] = useState(false);
    const fn = file.functions[index];
    const tree = useMemo(()=>traceTree(graph,file,fn,reverse),[graph,file,fn,reverse]);
    const callers = file.incoming.filter(edge=>edge.definition===fn);
    return <section className="map-panel" aria-label="Function relationships">
        <div className="map-heading"><h3>Function explorer</h3>
            <div className="map-switch" role="group" aria-label="Trace direction">
                <button aria-pressed={!reverse} onClick={()=>setReverse(false)}>Calls</button>
                <button aria-pressed={reverse} disabled={!fn} onClick={()=>setReverse(true)}>Called by</button>
            </div>
        </div>
        <label className="map-select">Start at
            <select value={index} onChange={e=>{setIndex(Number(e.target.value));if(e.target.value==='-1') setReverse(false);}}>
                <option value="-1">Module scope</option>
                {file.functions.map((f,i)=><option key={i} value={i}>{f.name} · line {f.line}</option>)}
            </select>
        </label>
        <p>{reverse ? 'Expand a branch to see who uses this function.' : 'Expand a branch to follow calls. Select a source link to highlight the line.'}</p>
        <div className="map-body">
            <ul className="trace-tree" key={`${index}-${reverse}`}><Branch node={tree} jump={jump} reverse={reverse}/></ul>
            <aside>{fn ? <>
                <strong>Inputs</strong><p>{fn.params.join(', ') || 'None declared'}</p>
                <strong>Returns</strong><p>{fn.returns.join(' · ') || 'No return expression found'}</p>
                <strong>Used by</strong>
                {callers.length ? callers.slice(0,15).map((edge,i)=><button key={i} className="trace-link" onClick={()=>jump(edge.from,edge.line)}>{edge.caller} · {edge.from}:{edge.line}</button>) : <p>No direct caller resolved</p>}
                {advanced && <p>Lines {fn.line}–{fn.endLine} · {fn.required} required · {fn.variadic ? 'variadic' : 'fixed signature'}</p>}
            </> : <p>Calls outside functions in this file. Select a function to inspect its inputs and returns.</p>}</aside>
        </div>
        {!tree.children.length && <small>{reverse ? 'No callers resolved in the selected files.' : 'No direct calls found here.'}</small>}
    </section>;
}
