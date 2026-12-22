import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { generateGuidance, modelAvailability, modelEnabled, setModelEnabled, subscribeModel } from './browserModel.js';

const messages = {
    checking: 'Checking for a local model…',
    unsupported: 'This browser does not expose the built-in LanguageModel API. Use a supported browser on HTTPS or localhost.',
    unavailable: 'The browser model is unavailable on this device or blocked by browser settings.',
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
    const [status] = useModelStatus();
    return (
        <fieldset>
            <legend>Browser model</legend>
            <label>
                Local guidance in Developer tools
                <input type="checkbox" checked={enabled} disabled={!enabled && status === 'unsupported'}
                    onChange={event => { const saved = setModelEnabled(event.target.checked); onSave?.(saved); }} />
            </label>
            <small>Off by default. Only the preference is saved. Prompts stay on this device, with no cloud fallback. Turning this on does not download a model.</small>
            <p role="status" className="mt-2 mb-0">{messages[status]}</p>
        </fieldset>
    );
}

export default function BrowserModel({ prompt }) {
    const enabled = useSyncExternalStore(subscribeModel, modelEnabled, () => false);
    if (!enabled || !prompt?.trim()) return null;
    return <Guidance key={prompt} prompt={prompt} />;
}

function Guidance({ prompt }) {
    const [status, setStatus] = useModelStatus();
    const [progress, setProgress] = useState('');
    const [notice, setNotice] = useState('');
    const [text, setText] = useState('');
    const request = useRef(null);
    useEffect(() => () => request.current?.abort(), []);

    const download = status === 'downloadable' || status === 'downloading';
    async function generate() {
        if (request.current) return;
        const controller = new AbortController();
        request.current = controller;
        setProgress(download ? 'Waiting for the model download…' : 'Starting local model…');
        setNotice('');
        setText('');
        try {
            const result = await generateGuidance(prompt, {
                signal: controller.signal, allowDownload: download, onStatus: setProgress,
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

    return (
        <section className="card p-3 mt-3">
            <h2 className="h5">Local guidance</h2>
            <small>Runs in your browser. No cloud fallback. Check suggestions before using them.</small>
            <p role="status" className="my-2">{progress || (text ? 'Guidance ready.' : messages[status])} {notice}</p>
            {text && <div className="mb-2" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{text}</div>}
            <div>
                {progress ? <button type="button" className="paper-btn" onClick={cancel}>Cancel request</button>
                    : (download || status === 'available') && (
                        <button type="button" className="paper-btn" onClick={generate}>
                            {download ? 'Allow download and generate' : 'Generate locally'}
                        </button>
                    )}
            </div>
        </section>
    );
}
