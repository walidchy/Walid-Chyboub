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
    // next step
})();
