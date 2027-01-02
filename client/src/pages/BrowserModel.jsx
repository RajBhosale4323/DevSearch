import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { generateGuidance, modelAvailability, modelEnabled, setModelEnabled, subscribeModel } from './browserModel.js';

const messages = {
    timeout: 'Browser did not answer. Recheck availability.',
    checking: 'Checking for a local model…',
    unsupported: 'Rule-based guidance available. This browser does not provide built-in AI here.',
    unavailable: 'Rule-based guidance available. Built-in AI is unavailable on this device.',
    downloadable: 'Your browser needs to download a model. This may use several GB of data and disk space.',
    downloading: 'Your browser is already downloading the model. You can wait for it here.',
    available: 'The local model is ready.',
    off: 'Local guidance is off.',
};

function useModelStatus() {
    const [status, setStatus] = useState('checking');
    useEffect(() => {
        let active = true;
        modelAvailability().then(value => { if (active) setStatus(value); });
        return () => { active = false; };
    }, []);
    return [status, setStatus];
}

export function BrowserModelSettings({ onSave }) {
    const enabled = useSyncExternalStore(subscribeModel, modelEnabled, () => false);
    const [status, setStatus] = useModelStatus();
    const [failed, setFailed] = useState(false);
    return (
        <fieldset>
            <legend>Browser model</legend>
            <label>
                Local guidance in Developer tools
                <input type="checkbox" checked={enabled} className="form-check-input flex-shrink-0" aria-describedby="guidance-description"
                    onChange={event => { const saved = setModelEnabled(event.target.checked); setFailed(!saved); onSave?.(saved); }} />
            </label>
            <small id="guidance-description">{enabled ? 'On' : 'Off'} · Get a step-by-step walkthrough from the code parser. Browser AI is optional. Only this preference is saved; switching it on does not download a model.</small>
            {failed && <p role="alert">Could not save this preference. Check site storage permissions.</p>}
            <p role="status" className="mt-2 mb-0">{messages[status]}</p>
            <button className="btn btn-sm btn-outline-secondary mt-2" disabled={status==='checking'} type="button"
                onClick={async ()=>{setStatus('checking');setStatus(await modelAvailability());}}>Check AI availability</button>
        </fieldset>
    );
}

export default function BrowserModel({ prompt, steps }) {
    const enabled = useSyncExternalStore(subscribeModel, modelEnabled, () => false);
    if (!enabled || !prompt?.trim()) return null;
    return <div className="trace-guide">
        <h3>Local walkthrough</h3>
        <small>Rule-based · Not AI-generated</small>
        <ol>{steps?.map((step,i)=><li key={i}>{step}</li>)}</ol>
        <Guidance key={prompt} prompt={prompt} />
    </div>;
}

function Guidance({ prompt }) {
    const [status, setStatus] = useModelStatus();
    const [progress, setProgress] = useState('');
    const [notice, setNotice] = useState('');
    const [text, setText] = useState('');
    const request = useRef(null);
    const [fraction,setFraction] = useState(null);
    const [elapsed,setElapsed] = useState(0);
    const [idle,setIdle] = useState(0);
    const [check,setCheck] = useState('');
    const busy = Boolean(progress);
    useEffect(()=>{
        if (!busy) return;
        const timer = setInterval(()=>{
            const task = request.current;
            if (!task) return;
            const seconds = Math.floor((Date.now()-task.last)/1000);
            setElapsed(Math.floor((Date.now()-task.start)/1000));
            setIdle(seconds);
            if (seconds>=180) {
                task.abort(); request.current=null; setProgress('');
                setNotice('No updates for 3 minutes. Stopped waiting. Your browser may still be downloading. Recheck before retrying.');
            }
        },1000);
        return ()=>clearInterval(timer);
    },[busy]);
    useEffect(() => () => request.current?.abort(), []);

    const download = status === 'downloadable' || status === 'downloading';
    async function generate() {
        if (request.current) return;
        const controller = new AbortController();
        request.current = controller;
        controller.start=controller.last=Date.now();
        setElapsed(0);setIdle(0);setFraction(null);setCheck('');
        setProgress(download ? 'Requesting model · no progress reported yet' : 'Starting local model…');
        setNotice('');
        setText('');
        try {
            const result = await generateGuidance(prompt, {
                signal: controller.signal, allowDownload: download, onProgress: n=>{
                    if(request.current!==controller) return;
                    if(n!==controller.fraction){controller.last=Date.now();controller.fraction=n;setIdle(0);}
                    setFraction(n);
                },
                onStatus: message=>{
                    if (request.current!==controller) return;
                    if (message.startsWith('Generating')) setCheck('');
                    if (controller.message!==message) {controller.last=Date.now();setIdle(0);controller.message=message;}
                    if (message.startsWith('Generating')) setFraction(null);
                    setProgress(message);
                },
            });
            if (!controller.signal.aborted) {
                setStatus(result.status);
                setText(result.text || '');
            }
        } catch (error) {
            if (!controller.signal.aborted) setNotice(error.name === 'QuotaExceededError'
                ? 'The input is too long for the local model. Try a shorter excerpt.'
                : 'Local generation failed. Check browser permissions and try again.');
        } finally {
            if (!controller.signal.aborted) {
                request.current = null;
                setProgress('');
            }
        }
    }

    function cancel() {
        request.current?.abort();
        request.current = null;
        setProgress('');
        setNotice('Request cancelled.');
    }

    if (!busy && (status === 'unsupported' || status === 'unavailable')) return <small>Built-in AI unavailable. No code was sent to a server.</small>;
    return (
        <section className="card p-3 mt-3">
            <h2 className="h5">Optional browser AI</h2>
            <small>Runs in your browser. No cloud fallback. Check suggestions before using them.</small>
            <p role="status" className="my-2">{progress || (text ? 'Guidance ready.' : messages[status])} {notice}</p>
            {busy && <>
                <progress aria-label="Model progress" style={{width:'100%'}} value={fraction ?? undefined} max="1"/>
                <small>{elapsed}s elapsed · {idle}s since last update</small>
                {idle>=20 && <p className="trace-warning">No recent progress. Check Chrome’s chrome://on-device-internals → Event Logs, free space and unmetered network. You can keep using the map.</p>}
            </>}
            {text && <div className="mb-2" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{text}</div>}
            <div>
                {progress ? <button type="button" className="paper-btn" onClick={cancel}>Cancel request</button>
                    : (download || status === 'available') && (
                        <button type="button" className="paper-btn" onClick={generate}>
                            {download ? 'Allow download and generate' : 'Generate locally'}
                        </button>
                    )}
                <button type="button" className="btn btn-outline-secondary btn-sm ms-1" disabled={check==='Checking…'} onClick={async()=>{
                    const active=request.current;
                    setCheck('Checking…');
                    const next=await modelAvailability();
                    if (!active && !request.current) setStatus(next);
                    setCheck(messages[next]);
                }}>Recheck status</button>
                {check && <small role="status" className="d-block">{check}</small>}
            </div>
        </section>
    );
}