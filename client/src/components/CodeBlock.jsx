import { useEffect, useRef, useState } from 'react';

// Keep feedback local so copying a snippet never redraws the whole results list.
export default function CodeBlock({ text, example = false, compact = false }) {
    const [feedback, setFeedback] = useState('');
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
            setFeedback(compact ? 'Copied!' : '✓ Copied!');
        } catch {
            setFeedback('Copy failed');
        }
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setFeedback(''), 2000);
    }

    const height = example ? ' h-100' : '';
    return (
        <div className={`code-block-wrapper${height}`}>
            <button type="button" onClick={copy} aria-live="polite"
                className={`copy-code-btn ${feedback.includes('Copied') ? 'copied' : ''}`}>
                {feedback || (compact ? 'Copy' : '📋 Copy')}
            </button>
            <pre className={`m-0${height}`}><code>{text}</code></pre>
        </div>
    );
}
