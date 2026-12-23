// The moving bands of About, and the proof behind each technology.
// Without this script every row is a plain list and nothing moves.
(() => {
    const root = document.documentElement;
    const bands = [...document.querySelectorAll('#about :is(.ticker,.belt)')].map(el => {
        const track = el.querySelector('.track');
        return { el, track, item: track.firstElementChild, speed: el.matches('.ticker') ? 70 : 34 };
    });
    // Enough copies to cover the band while one of them slides away.
    function fill({ el, track, item, speed }) {
        const width = item.offsetWidth;
        if (!width) return;
        const copies = Math.ceil(el.clientWidth / width) + 1;
        while (track.children.length > copies) track.lastElementChild.remove();
        while (track.children.length < copies) {
            const copy = item.cloneNode(true);
            copy.setAttribute('aria-hidden', 'true');
            copy.querySelectorAll('button').forEach(b => { b.tabIndex = -1; });
            track.append(copy);
        }
        track.style.setProperty('--shift', -width + 'px');
        track.style.setProperty('--lap', width / speed + 's');
    }
    const resize = new ResizeObserver(entries => entries.forEach(e => fill(bands.find(b => b.el === e.target))));
    bands.forEach(band => { band.el.classList.add('rolling'); resize.observe(band.el); });
    document.fonts.ready.then(() => bands.forEach(fill));
    // Nothing runs while it is out of sight.
    const sight = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle('resting', !e.isIntersecting)));
    bands.forEach(band => sight.observe(band.el));
    // Scrolling pushes the headline along, then it settles back.
    const headline = bands[0];
    let lastY = scrollY, push = 0, raf = 0;
    function settle() {
        raf = 0;
        push *= .92;
        if (Math.abs(push) < .02) push = 0;
        headline.track.getAnimations()[0]?.updatePlaybackRate(1 + push);
        if (push) raf = requestAnimationFrame(settle);
    }
    addEventListener('scroll', () => {
        const moved = Math.abs(scrollY - lastY);
        lastY = scrollY;
        if (root.classList.contains('paused') || headline.el.classList.contains('resting')) return;
        push = Math.min(5, push + moved * .012);
        raf ||= requestAnimationFrame(settle);
    }, { passive: true });
    // The cards are lit from where the pointer is.
    document.querySelector('.practice').addEventListener('pointermove', e => {
        const card = e.target.closest('article');
        if (!card) return;
        const box = card.getBoundingClientRect();
        card.style.setProperty('--x', e.clientX - box.left + 'px');
        card.style.setProperty('--y', e.clientY - box.top + 'px');
    });
    // Tabbing reaches a tile that is still off to the side: bring its row back to it.
    document.querySelector('.belts').addEventListener('focusin', e => {
        const belt = e.target.closest('.belt'), roll = belt.querySelector('.track').getAnimations()[0];
        if (!roll || !e.target.matches(':focus-visible')) return;
        const box = e.target.getBoundingClientRect(), edge = innerWidth * .09;
        if (box.left < edge || box.right > innerWidth - edge) roll.currentTime = 0;
        belt.scrollLeft = 0;
        const now = e.target.getBoundingClientRect();
        if (now.right > innerWidth - edge) belt.scrollLeft = now.right - innerWidth + edge;
    });
    // The proof: which projects are built with a technology, from the project index.
    const projects = [...document.querySelectorAll('.directory details')].map(entry => ({
        name: entry.querySelector('strong').textContent,
        href: '/projects/' + entry.querySelector('.report').dataset.gallery + '/',
        stack: entry.querySelector('h4 + p').textContent.split(', ')
    }));
    const wall = document.getElementById('stack'), proof = wall.querySelector('.proof');
    const tiles = () => wall.querySelectorAll('.belt button');
    const invitation = proof.firstElementChild;
    let chosen = '';
    function choose(tile) {
        const { tech, use = tech, note } = tile.dataset;
        chosen = chosen === tech ? '' : tech;
        wall.classList.toggle('answered', !!chosen);
        tiles().forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tech === chosen)));
        if (!chosen) return proof.replaceChildren(invitation);
        const found = projects.filter(p => p.stack.includes(use) || p.name === tile.dataset.in);
        const title = document.createElement('h4'), text = document.createElement('p'), list = document.createElement('div');
        title.append(tile.querySelector('svg').cloneNode(true), tech);
        text.textContent = note || (found.length === 1 ? 'Used in one project.' : `Used in ${found.length} projects.`);
        list.className = 'found';
        list.append(...found.map(p => Object.assign(document.createElement('a'), { href: p.href, textContent: p.name })));
        proof.style.setProperty('--tint', tile.style.getPropertyValue('--tint'));
        proof.replaceChildren(title, text, list);
        if (found.length > 1) {
            const map = document.createElement('button');
            map.type = 'button';
            map.innerHTML = '<svg width="18" height="18" aria-hidden="true"><use href="/images/tech.svg#orbit"/></svg>Show them in Star Map';
            map.onclick = () => document.dispatchEvent(new CustomEvent('starmap', { detail: { technology: use, trigger: map } }));
            list.append(map);
        }
    }
    wall.querySelector('.belts').addEventListener('click', e => {
        const tile = e.target.closest('button');
        if (tile) choose(tile);
    });
})();
