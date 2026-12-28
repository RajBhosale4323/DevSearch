import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { availableExample, detailIndex, moreToRead, resourceLinks } from '../pages/cardDetails';
import { lessonFor } from '../pages/cardLessons';
import CodeBlock from './CodeBlock';
import TopicIcon from '../TopicIcon';
import './referenceReader.css';

const tabs = ['Basics', 'Example', 'Advanced', 'Resources'];

function Code({ text, label }) {
    return text ? <CodeBlock text={text} label={label} compact /> : null;
}

function Callout({ title, children }) {
    return children ? <div className="reader-callout"><h4>{title}</h4>{children}</div> : null;
}

function Resources({ meta, guide, item }) {
    const links = resourceLinks(meta, guide, item);
    return <>
        <h3>Keep learning</h3>
        <p>Reference pages open in a new tab.</p>
        <ul className="reader-links">
            {links.map(({ url, label, host }) => <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                    <span><strong>{label}</strong><small>{host}</small></span>
                    <span aria-hidden="true">↗</span>
                </a>
            </li>)}
        </ul>
    </>;
}

function Example({ item, index, guide, meta, open }) {
    const example = availableExample(item, index);
    if (!example) return <p>No worked example is available. See Resources for the original reference.</p>;
    const { row, code, direct } = example;
    const lesson = lessonFor(row);
    const expected = lesson?.expected ?? row.output;
    return <>
        <h3>{direct ? 'In practice' : `Another example in ${meta.name}`}</h3>
        {!direct && <>
            <p>This entry has no worked example. The following is a separate lesson, not an example of <strong>{item.title}</strong>.</p>
            <button className="reader-jump" type="button" onClick={() => open(row)}>{row.title} →</button>
        </>}
        <p>{lesson?.setup || lesson?.use || row.description}</p>
        {lesson?.demo === 'hover' && (
            <div className="hover-lab">
                <span>Hover or Tab to this button</span>
                <button type="button" className="save">Save note</button>
            </div>
        )}
        <Code text={code} label={`example for ${row.title}`} />
        {lesson?.check && <><h4>Verify it</h4><Code text={lesson.check} label={`check for ${row.title}`} /></>}
        {expected && <Callout title={lesson?.check ? 'Expected check' : 'Expected result'}><samp>{expected}</samp></Callout>}
        {row.returns && <p><strong>Returns:</strong> {row.returns}</p>}
        {lesson?.example && row.example && lesson.example !== row.example && (
            <details className="reader-original"><summary>Original reference example</summary><Code text={row.example} label="original example" /></details>
        )}
        <Callout title="Your turn">{row.practice_prompt || (row.id === guide?.example ? guide.try : null)}</Callout>
    </>;
}

function Basics({ item, meta, guide, index, open, select }) {
    const lesson = item && lessonFor(item);
    const isPractice = item && item.id === guide?.example;
    const pointer = item?.record_type === 'documentation';
    return <>
        <h3>{item ? 'What it does' : `What is ${meta.name}?`}</h3>
        <p>{!item ? guide?.intro || meta.scope_note : pointer
            ? `This is a documentation entry for ${item.title}. Open its exact reference under Resources.`
            : lesson?.summary || item.description}</p>
        {lesson?.use && <Callout title="When to use it">{lesson.use}</Callout>}
        {item?.syntax && <><h4>{item.record_type.includes('grammar') ? 'Grammar rule' : 'Syntax'}</h4>
            <Code text={item.syntax} label={`syntax for ${item.title}`} /></>}
        {lesson?.parts && <dl className="reader-parts">{lesson.parts.map(([part, explanation]) => (
            <div key={part}><dt><code>{part}</code></dt><dd>{explanation}</dd></div>
        ))}</dl>}
        {item && !isPractice && guide?.intro && !lesson?.parts && <Callout title={`About ${meta.name}`}>{guide.intro}</Callout>}
        {!item && index.practice && <>
            <h4>First exercise</h4><p>{lessonFor(index.practice)?.summary || index.practice.description}</p>
            <button className="reader-jump" type="button" onClick={() => select('Example')}>{index.practice.title} →</button>
        </>}
        {item && (item.example || lesson?.example) && <button className="reader-jump" type="button" onClick={() => select('Example')}>See the example →</button>}
        {pointer && moreToRead(item, index).map(row => <button className="reader-jump" key={row.id} type="button" onClick={() => open(row)}>{row.title} →</button>)}
    </>;
}

function Advanced({ item, meta, guide, index, open }) {
    const lesson = item && lessonFor(item);
    const related = item ? moreToRead(item, index) : [];
    const params = item?.parameters?.filter(p => typeof p === 'string' && p !== '/' && p !== '*');
    const examples = index.examples.filter(row => row.id !== item?.id && !related.includes(row));
    const info = [
        ['Topic', meta.name], ['Scope', item?.source_version || meta.version_label],
        ['Kind', item?.record_type?.replaceAll('_', ' ')], ['Dialect', item?.dialect],
        ['Parameters', params?.join(', ')], ['Other names', (item?.aliases?.length ? item.aliases : !item ? meta.aliases : [])?.join?.(', ')],
        ['Signature', item?.signature_status], ['Look up', item?.search_phrases?.slice(0, 3).join(' · ')],
    ];
    return <>
        <h3>{lesson?.advanced ? 'Going further' : 'Reference notes'}</h3>
        {lesson?.advanced && <p>{lesson.advanced}</p>}
        <Code text={lesson?.advancedCode} label="advanced usage" />
        {lesson?.pitfall ? <Callout title="Watch out">{lesson.pitfall}</Callout> : <Callout title={`${meta.name} tip`}>{guide?.pitfall}</Callout>}
        {item?.limitations && <p className="reader-limit">{item.limitations}</p>}
        {item?.version_notes?.length > 0 && <p>{item.version_notes.join(' ')}</p>}
        <dl className="reader-parts">{info.filter(([, value]) => value).map(([name, value]) => (
            <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
        ))}</dl>
        {related.length > 0 && <><h4>Related entries</h4>
            {related.map(row => <button className="reader-jump" key={row.id} type="button" onClick={() => open(row)}>{row.title} →</button>)}
        </>}
        {examples.length > 0 && <><h4>Practice in {meta.name}</h4>
            {examples.slice(0, 4).map(row => <button className="reader-jump" key={row.id} type="button" onClick={() => open(row)}>{row.title} →</button>)}
        </>}
    </>;
}

// Mount a single native dialog, only on request. Keep the current search, page,
// filters and bookmark state in the parent; drilling into another card is local.
export default function ReferenceReader({ initial, entries, guide, meta, onDismiss }) {
    const dialog = useRef(null);
    const content = useRef(null);
    const heading = useRef(null);
    const id = useId();
    const [item, setItem] = useState(initial.item);
    const [tab, setTab] = useState(initial.tab);
    const index = useMemo(() => detailIndex(entries, guide), [entries, guide]);
    useEffect(() => {
        const el = dialog.current;
        const opener = initial.opener;
        el.showModal();
        heading.current.focus({ preventScroll: true });
        return () => {
            el.close();
            if (opener?.isConnected) opener.focus({ preventScroll: true });
        };
    }, [initial]);
    function select(next) {
        setTab(next);
        content.current.scrollTop = 0;
        document.getElementById(`${id}-${next}`)?.focus({ preventScroll: true });
    }
    function open(row) {
        setItem(row);
        setTab('Basics');
        content.current.scrollTop = 0;
        heading.current.focus({ preventScroll: true });
    }
    function move(event) {
        const pos = tabs.indexOf(tab);
        const target = { ArrowRight: (pos + 1) % tabs.length, ArrowLeft: (pos + tabs.length - 1) % tabs.length,
            Home: 0, End: tabs.length - 1 }[event.key];
        if (typeof target === 'number') { event.preventDefault(); select(tabs[target]); }
    }
    return (
        <dialog className="reader" ref={dialog} aria-labelledby={`${id}-title`}
            onCancel={event => { event.preventDefault(); onDismiss(null); }}
            onClick={event => { if (event.target === event.currentTarget) onDismiss(null); }}>
            <div className="reader-sheet">
                <header>
                    <span className="reader-label"><TopicIcon id={meta.id} size={24} />{meta.name} · {item ? 'Reference' : 'Start here'}</span>
                    <button type="button" className="reader-close" aria-label="Close details" onClick={() => onDismiss(null)}>×</button>
                    <h2 ref={heading} tabIndex={-1} id={`${id}-title`}>{item?.title || meta.name}</h2>
                    {item !== initial.item && <button type="button" className="reader-back" onClick={() => open(initial.item)}>← Back to {initial.item?.title || meta.name}</button>}
                </header>
                <div role="tablist" aria-label="Card details" onKeyDown={move}>
                    {tabs.map(name => <button type="button" key={name} role="tab" id={`${id}-${name}`}
                        aria-selected={tab === name} tabIndex={tab === name ? 0 : -1}
                        aria-controls={`${id}-panel`} onClick={() => select(name)}>{name}</button>)}
                </div>
                <div className="reader-page" ref={content} role="tabpanel" tabIndex={0} id={`${id}-panel`} aria-labelledby={`${id}-${tab}`}>
                    {tab === 'Basics' && <Basics {...{item, meta, guide, index, open, select}} />}
                    {tab === 'Example' && (item || index.practice) && <Example item={item || index.practice} {...{index, guide, meta, open}} />}
                    {tab === 'Advanced' && <Advanced {...{item, meta, guide, index, open}} />}
                    {tab === 'Resources' && <Resources {...{item, meta, guide}} />}
                </div>
            </div>
        </dialog>
    );
}
