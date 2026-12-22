// Event Horizon Easter egg. Everything happens in the console.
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

    // Fictional sci-fi takeover. No files, accounts or network access. Delays are relative to the preceding line.
    function playTakeover() {
        const frames = [
            [0,   label, ' WC  /  EVENT HORIZON   •   SIMULATION '],
            [420, bone,  '> station://airlock-07  •  session WC-07'],
            [580, bone,  ' [██········]   20%   opening /crew/manifest '],
            [390, bone,  ' [████······]   40%   crew count ........ 1 '],
            [320, red,   ' [██████····]   60%   active pilots ..... 2 '],
            [480, red,   ' [████████··]   80%   copying /crew/voice   '],
            [780, red,   ' [██████████]  100%   voice clone ready     '],
            [420, bone,  '> session owner   YOU  →  UNKNOWN'],
            [1250, red,  skull]
        ];
        const reveal = ' SESSION WC-07 TAKEN   /   IT SPEAKS WITH YOUR VOICE. ';
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            console.log('%c' + frames.map(([, , line]) => line).join('\n') + '\n%c' + reveal, red, label);
            return;
        }

        function play(index) {
            const [, style, line] = frames[index];
            const next = frames[index + 1];
            if (!next) {
                console.log('%c' + line + '\n\n%c' + reveal, style, label);
                return;
            }
            console.log('%c' + line, style);
            setTimeout(() => play(index + 1), next[0]);
        }
        play(0);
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
        console.log('%c SIGNAL DECODED %c\nEvent Horizon  /  The code behind the rings\n' +
            'https://github.com/walidchy/Walid-Chyboub/blob/main/js/reactor.js', label, '');
    }

    Object.defineProperty(window, 'wc', {value:Object.freeze({signal, find, source}), configurable:true});
    playTakeover();
})();
