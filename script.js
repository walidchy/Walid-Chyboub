// Preserve direct links to individual entries, including the original project anchors.
function revealEntry() {
    const target = document.getElementById(location.hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
}

window.addEventListener('hashchange', revealEntry);
revealEntry();

// Map real section positions to the continuous flight path.
const scenes = [...document.querySelectorAll('.scene')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const state = { x: 0, y: 0, time: 0, pull: 0, budget: 1250000 };
let stops;

function measure() {
    state.width = innerWidth;
    state.height = innerHeight;
    stops = scenes.map(scene => scene.offsetTop);
    state.radius = Math.min(state.width * .267, state.height * .18);
    state.cx = state.width / 2;
    state.cy = state.height * (innerWidth <= 650 ? .33 : .385);
}

function position() {
    const next = stops.findIndex(top => top > scrollY);
    if (next < 0) return stops.length - 1;
    if (next === 0) return 0;
    return next - 1 + (scrollY - stops[next-1]) / (stops[next] - stops[next-1]);
}

function draw() {
    state.journey = position();
    window.drawCosmos?.(state);
}

const observer = new ResizeObserver(() => { measure(); draw(); });
scenes.forEach(scene => observer.observe(scene));
window.addEventListener('resize', () => { measure(); draw(); });
window.addEventListener('scroll', draw, { passive: true });
measure();
draw();
