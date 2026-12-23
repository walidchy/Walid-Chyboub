// Refresh the NotebookCW demo from a local checkout, after `npm run build:demo` in its frontend folder.
const fs = require('node:fs');
const path = require('node:path');

const source = process.argv[2] && path.resolve(process.argv[2], 'frontend/dist-demo');
const demo = path.resolve(__dirname, '../demos/notebookcw');
if (!source || !fs.existsSync(path.join(source, 'index.html'))) {
    throw Error('Usage: node tools/notebookcw.cjs <path-to-NotebookCW>, after npm run build:demo');
}
const skipped = new Set(['404.html', 'robots.txt']);
fs.rmSync(demo, {recursive:true, force:true});
fs.cpSync(source, demo, {recursive:true, filter: file => !skipped.has(path.relative(source, file))});
console.log('Copied the demo to demos/notebookcw.');
