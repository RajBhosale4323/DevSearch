import { useCallback, useState } from 'react';

function readList(key) {
    try {
        const list = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(list)) return list.filter(value => typeof value === 'string');
    } catch { /* Private browsing can block storage. */ }
    return [];
}

export function useList(key) {
    const [list, setList] = useState(() => readList(key));
    const [temporary, setTemporary] = useState(false);
    const save = useCallback(items => {
        setList(items);
        try {
            localStorage.setItem(key, JSON.stringify(items));
            setTemporary(false);
        } catch { setTemporary(true); }
    }, [key]);
    return [list, save, temporary];
}

export function useBookmarks(scope) {
    const [ids, save, temporary] = useList(`${scope}:saved`);
    const [onlySaved, setOnlySaved] = useState(false);
    const toggle = useCallback(id => {
        save(ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
    }, [ids, save]);
    return { ids, toggle, temporary, onlySaved, setOnlySaved };
}
