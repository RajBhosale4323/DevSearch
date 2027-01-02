export const names = {py:'Python',js:'JavaScript',jsx:'JSX',ts:'TypeScript',tsx:'TSX',mjs:'JavaScript',cjs:'JavaScript'};
export const fileType = path => path.split('.').at(-1).toLowerCase();
export const language = path => ({py:'python',ts:'typescript',tsx:'typescript'})[fileType(path)] || 'javascript';
export function detectCode(input) {
    const code = input.slice(0,12000).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm,'');
    if (/^\s*(?:(?:async\s+)?def\s+\w+\s*\(|class\s+\w+[^\n{]*:|from\s+[.\w]+\s+import\s|import\s+[.\w]+(?:\s+as\s+\w+)?\s*(?:#.*)?$|(?:if|for|while|elif|except)\s+[^\n]+:\s*$|print\s*\(|#!.*python|Traceback \()|^\s*\w+\s*=\s*(?:True|None|False)\b/m.test(code)) return 'py';
    if (/^\s*(?:public\s+class\s|#include\s|package\s+\w+|<\?php|fn\s+\w+\s*\()/m.test(code)) return '';
    const typed = /\b(?:interface|enum|type)\s+\w+\s*(?:[={]|extends)|(?:\b\w+\??|\))\s*:\s*(?:string|number|boolean|void|unknown|any|never|[A-Z]\w*)\b|\bimport\s+type\b/.test(code);
    const jsx = /<\/\w+\s*>|<[\w.]+[^<>]*\/>|<>/.test(code);
    if (jsx) return typed ? 'tsx':'jsx';
    if (typed) return 'ts';
    if (/\b(?:const|let|var|function|export|require|document|console|window|localStorage|sessionStorage|fetch)\b|=>|===|\bimport\s+.+\s+from\s+['"]/.test(code)) return 'js';
    return '';
}