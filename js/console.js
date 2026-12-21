// A single greeting for curious visitors. Commands only print to DevTools.
(() => {
    if ('wc' in window) return;

    const cyan = 'color:#60deff;background:#060b19';
    const label = cyan + ';font:600 12px monospace;padding:4px 8px';
    const mark = [
        '  ██    ██    ██   ▄█████▄  ',
        '  ██   ████  ██   ██    ▀   ',
        '   ██ ██  ████   ██     ●   ',
        '   ████   ███    ▀██    ▄   ',
        '    ██    ██       ▀█████▀  '
    ].join('\n');

    function catalog() {
        const data = document.getElementById('collection');
        if (data) return JSON.parse(data.textContent);
        return Array.from(document.querySelectorAll('.directory details'), entry => ({
            name: entry.querySelector('strong').textContent,
            slug: entry.querySelector('.report').dataset.gallery,
            types: entry.dataset.type.split(' '),
            stack: entry.querySelector('h4 + p').textContent
        }));
    }

    function find(query = '') {
        const terms = String(query).toLowerCase().replace(/full[ -]?stack/g, 'full-stack').trim().split(/\s+/);
        const matches = catalog().filter(({name, types, stack}) => {
            const text = [name, ...types, stack].join(' ').toLowerCase();
            return terms.every(term => term === 'ai' || term === 'ml'
                ? types.includes('ai') : text.includes(term));
        });
        if (!matches.length) {
            console.info('No matches. Try wc.find("react") or wc.find() for the full index.');
            return;
        }
        console.log(matches.map(({name, slug}) =>
            name + '  ' + new URL('/projects/' + slug + '/', location.href).href
        ).join('\n'));
    }

    function source() {
        const project = document.querySelector('main#viewer, dialog#viewer[open]');
        const repo = project?.querySelector('.case-head a[href^="https://github.com/"]');
        console.log(repo?.href || 'https://github.com/walidchy/Walid-Chyboub');
    }

    function signal(answer = '') {
        if (String(answer).trim().toUpperCase() !== 'ORBIT') {
            console.log('%c INCOMING SIGNAL %c\n---  .-.  -...  ..  -\nFive letters in Morse. Reply with wc.signal("your answer").',
                label, '');
            return;
        }
        console.log('%c   ✦    .    ◎ ──── ●    .    ✦   %c\n' +
            'Signal received. You found the project you’re standing inside.\n' +
            'I built this sky with WebGL. Here’s how the rings move.\n' +
            'https://github.com/walidchy/Walid-Chyboub/blob/main/js/reactor.js\n' +
            'Thanks for looking under the hood. — Walid', label, '');
    }

    function help() {
        console.log([
            'wc.find()           Browse all projects',
            'wc.find("python")   Search by name, stack or category',
            'wc.source()         Get the GitHub link for this project',
            'wc.signal()         Listen for a hidden transmission'
        ].join('\n'));
    }

    Object.defineProperty(window, 'wc', {value:Object.freeze({help, find, source, signal}), configurable:true});
    console.log('%c' + mark + '%c\nLooking for something? You found Walid’s flight deck.\n%c wc.help() %c  Browse projects   ·   wc.signal()  Decode a message',
        cyan + ';font:12px/1 monospace', '', label, '');
})();
