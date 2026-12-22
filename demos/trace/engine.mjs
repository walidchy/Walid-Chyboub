import {files} from './cases.mjs';
function tokens(text) {
    return new Set(text.toLowerCase().match(/[a-z]+|\d+/g) || []);
}
// Rank examples by distinct matching terms. Ranking never determines correctness.
export function retrieve(question) {
    const terms = tokens(question);
    return files.map(file=>{
        const code = tokens(file.lines.join(' '));
        return {file, matches:[...terms].filter(term=>code.has(term))};
    }).sort((a,b)=>b.matches.length-a.matches.length);
}
export function inspect(example) {
    const ranking = retrieve(example.query);
    const file = ranking[0].file;
    const cited = example.file === file.name && Boolean(file.lines[example.line-1]);
    return {file,ranking,cited};
}
