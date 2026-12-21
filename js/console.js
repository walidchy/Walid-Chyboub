// A console-only branching story. One transmission per choice, no timers or storage.
(() => {
    if ('wc' in window) return;

    const ink = 'background:#10060b;font:12px/1.2 monospace;';
    const red = ink + 'color:#ff405c;font-weight:bold';
    const bone = ink + 'color:#ffe1d9';
    const label = 'background:#ac1231;color:white;font:bold 12px monospace;padding:3px 6px';
    const skull = [
        '  ·     ▄▄▄██████▄▄▄     ·  ',
        '     ▄████████████████▄     ',
        '  + ▐██████████████████▌ +  ',
        '    ███▀▀▀████████▀▀▀███    ',
        ' ── ▐█      ▀██▀      █▌ ── ',
        '    ▐██  ▪   ██   ▪  ██▌    ',
        '  ·  ▀██▄▄▄█▀  ▀█▄▄▄██▀  ·  ',
        '       ▀▀███▄  ▄███▀▀       ',
        '   +     █▀██████▀█     +   ',
        '         ▀ ▀ ▀▀ ▀ ▀         '
    ].join('\n');

    const endings = {
        open: [
            '03:17:14   OUTER HATCH OPEN',
            '03:17:15   An empty suit drifts in.',
            '03:17:16   Your reflection fills its visor.',
            '03:17:17   IT BLINKS FIRST.'
        ],
        seal: [
            '03:17:14   OUTER HATCH SEALED',
            '03:17:15   [ two more knocks ]',
            '03:17:16   Locating sound source . . .',
            '03:17:17   INSIDE YOUR HELMET.'
        ]
    };
    let choice;
    function hatch(action) {
        if (choice) {
            const echo = choice === action ? 'You already did.' : 'Too late.';
            console.log('%c 03:17:17 %c  ' + echo + ' The clock stopped.\nTry wc.signal() to find the first recording.', label, '');
            return;
        }
        choice = action;
        const [status, first, second, last] = endings[action];
        console.log('%c' + status + '%c\n' + first + '\n' + second + '\n%c' + last +
            '%c\nA second recording predates the knocks.  wc.signal()', red, '', label, '');
    }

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
        console.log('%c 03:17:00   ORIGINAL RECORDING %c\n' +
            'WALID   “I came back alone.”\n' +
            '        “I took my helmet off an hour ago.”\n' +
            '%c        “Who’s breathing in it?”%c\n\n' +
            'Event Horizon  /  The code behind the rings\n' +
            'https://github.com/walidchy/Walid-Chyboub/blob/main/js/reactor.js', label, '', red, '');
    }

    function help() {
        console.log([
            'wc.open()  /  wc.seal()   Choose once per page load',
            'wc.signal()               Decode the lost recording',
            'wc.find()                 Browse all projects',
            'wc.find("python")         Search by name, stack or category',
            'wc.source()               Get the GitHub link for this project'
        ].join('\n'));
    }

    const commands = {open:() => hatch('open'), seal:() => hatch('seal'), signal, help, find, source};
    Object.defineProperty(window, 'wc', {value:Object.freeze(commands), configurable:true});
    console.log('%c WC  /  EVENT HORIZON  /  BLACK BOX 07 %c\n\n' + skull +
        '%c\n03:17:06   WALID   “If you hear me outside, keep it shut.”' +
        '\n03:17:12           [ two knocks on the outer hatch ]' +
        '%c\n03:17:13   WALID   “Please. It’s me. Let me in.”%c\n\n' +
        '%c wc.open() %c   or   %c wc.seal() %c     wc.help()',
        label, red, '', red, '', bone, '', bone, '');
})();
