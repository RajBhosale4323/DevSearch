import { useEffect, useRef } from 'react';

// Both the topic grid and the reference page use / or Ctrl+K to focus, Escape to clear.
export function useSearchShortcuts(setQuery) {
    const input = useRef(null);
    useEffect(() => {
        function handleKey(event) {
            if (!input.current || event.defaultPrevented || document.querySelector('dialog[open]')) return;
            const focused = document.activeElement === input.current;
            if (event.key === 'Escape' && focused) {
                input.current.value = '';
                setQuery('');
                input.current.blur();
                return;
            }
            if (event.key === '/' && event.target.matches?.('input, textarea, select, [contenteditable]')) return;
            if (!focused && (event.key === '/' || (event.ctrlKey && event.key === 'k'))) {
                event.preventDefault();
                input.current.focus();
            }
        }
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [setQuery]);
    return input;
}
