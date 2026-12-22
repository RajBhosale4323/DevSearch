import { useEffect, useRef, useState } from 'react';
import { preferences } from '../preferences';

// Keep feedback local so copying a snippet never redraws the whole results list.
export default function CodeBlock({ text, example = false, compact = false, label = 'quick answer' }) {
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

    const scrollable = preferences().wrap === 'Scroll';
    return (
        <div className={`code-block-wrapper${example ? ' flex-grow-1' : ''}`}>
            <button type="button" onClick={copy} aria-label={`Copy ${label}`}
                className={`copy-code-btn ${feedback.includes('Copied') ? 'copied' : ''}`}>
                {feedback || (compact ? 'Copy' : '📋 Copy')}
            </button>
            <span role="status" className="visually-hidden">{feedback}</span>
            <pre className="m-0 h-100" tabIndex={scrollable ? 0 : undefined}><code>{text}</code></pre>
        </div>
    );
}
