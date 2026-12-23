// The headline is made of stars. Text stays text: only where the pointer rests,
// where a finger lands or where the entrance sweeps by, the letters come apart
// into the points they are drawn from, drift around the pointer and settle back.
// Nothing runs while the hero is off screen, paused or left alone.
const title = document.querySelector('.hero h1');
const root = document.documentElement;
const MARGIN = 90, REACH = 96, BAND = 150, SWEEP = 1500;
let canvas, pen, points = [], width = 0, height = 0, ratio = 1;
let raf = 0, last = 0, near = 0, awake = 0, sweep = 0;
const pointer = { x: -999, y: -999, over: false };

// The points of every letter, wherever the browser has placed it.
function trace() {
    const box = title.getBoundingClientRect(), style = getComputedStyle(title);
    width = Math.ceil(title.offsetWidth + MARGIN * 2);
    height = Math.ceil(title.offsetHeight + MARGIN * 2);
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    Object.assign(canvas.style, { width: width + 'px', height: height + 'px', left: title.offsetLeft - MARGIN + 'px', top: title.offsetTop - MARGIN + 'px' });
    const sheet = document.createElement('canvas'), ink = sheet.getContext('2d', { willReadFrequently: true });
    sheet.width = width;
    sheet.height = height;
    ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const text = title.firstChild, range = document.createRange(), ascent = ink.measureText('H').fontBoundingBoxAscent;
    for (let i = 0; i < text.length; i++) {
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        const at = range.getBoundingClientRect();
        if (at.width) ink.fillText(text.data[i].toUpperCase(), at.left - box.left + MARGIN, at.top - box.top + MARGIN + ascent);
    }
    const lit = ink.getImageData(0, 0, width, height).data, step = title.offsetWidth > 900 ? 3 : 2;
    points = [];
    for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) {
        if (lit[(y * width + x) * 4 + 3] > 130) points.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, seed: Math.random() });
    }
}

const smooth = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
function mask() {
    const layers = [];
    if (near > .01) layers.push(`radial-gradient(circle ${REACH}px at ${pointer.x - MARGIN}px ${pointer.y - MARGIN}px,rgb(0 0 0/${1 - near}) 45%,#000)`);
    if (sweep) {
        const at = bandAt();
        layers.push(`linear-gradient(90deg,#000 ${at - BAND}px,transparent ${at - BAND * .45}px,transparent ${at + BAND * .1}px,#000 ${at + BAND * .5}px)`);
    }
    title.style.maskImage = title.style.webkitMaskImage = layers.join(',');
    title.style.maskComposite = 'intersect';
    title.style.webkitMaskComposite = 'source-in';
}
const bandAt = () => -BAND + (title.offsetWidth + BAND * 2) * smooth((performance.now() - sweep) / SWEEP);

function frame(now) {
    raf = 0;
    const still = root.classList.contains('paused') || document.hidden;
    if (still) return rest();
    const dt = Math.min(.04, last ? (now - last) / 1000 : .016);
    last = now;
    near += ((pointer.over ? 1 : 0) - near) * (1 - Math.exp(-dt * 7));
    if (sweep && now - sweep > SWEEP) sweep = 0;
    const band = sweep ? bandAt() + MARGIN : -999;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.globalCompositeOperation = 'lighter';
    let moving = 0;
    for (const p of points) {
        const dx = p.hx - pointer.x, dy = p.hy - pointer.y, d = Math.hypot(dx, dy);
        const held = near * smooth((REACH - d) / (REACH * .55));
        const swept = sweep ? Math.max(0, 1 - Math.abs(p.hx - band + BAND * .2) / (BAND * .6)) : 0;
        const loose = Math.max(held, swept);
        if (loose > .01) {
            // Points swirl around the pointer; a sweep lifts them like dust.
            const away = 1 / Math.max(d, 14), pull = held * 1500;
            p.vx += (dx * away * pull * .5 - dy * away * pull * .55 + swept * (p.seed - .3) * 900) * dt;
            p.vy += (dy * away * pull * .5 + dx * away * pull * .55 + swept * (p.seed - .65) * 1500) * dt;
        }
        p.vx += ((p.hx - p.x) * 38 - p.vx * 6.5) * dt;
        p.vy += ((p.hy - p.y) * 38 - p.vy * 6.5) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const off = Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy), show = Math.max(loose, Math.min(1, off / 7));
        if (off > .6) moving++;
        if (show < .03) continue;
        const warm = Math.min(1, off / 40), size = .9 + p.seed * .9 + warm * .7;
        pen.globalAlpha = show * (.55 + p.seed * .45);
        pen.fillStyle = warm > .62 && p.seed > .6 ? '#a98bff' : warm > .25 ? '#7edfff' : '#f4f8ff';
        pen.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    }
    mask();
    if (pointer.over || sweep || moving || near > .01) raf = requestAnimationFrame(frame);
    else rest();
}
function rest() {
    last = near = sweep = 0;
    pointer.over = false;
    pen?.clearRect(0, 0, width, height);
    title.style.maskImage = title.style.webkitMaskImage = '';
    for (const p of points) { p.x = p.hx; p.y = p.hy; p.vx = p.vy = 0; }
}
const run = () => { if (!raf && points.length && !root.classList.contains('paused')) raf = requestAnimationFrame(frame); };

function follow(event) {
    const box = title.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    pointer.over = x > -24 && y > -24 && x < box.width + 24 && y < box.height + 24;
    if (pointer.over) { pointer.x = x + MARGIN; pointer.y = y + MARGIN; run(); }
}

export function mount() {
    canvas = document.createElement('canvas');
    canvas.className = 'starname';
    canvas.setAttribute('aria-hidden', 'true');
    pen = canvas.getContext('2d');
    if (!pen || !('maskComposite' in title.style || 'webkitMaskComposite' in title.style)) return;
    title.after(canvas);
    trace();
    addEventListener('pointermove', e => { if (e.pointerType !== 'touch') follow(e); }, { passive: true });
    document.addEventListener('pointerleave', () => { pointer.over = false; });
    // A finger lets the letters go for a moment.
    title.addEventListener('pointerdown', e => {
        follow(e);
        if (e.pointerType === 'touch') { clearTimeout(awake); awake = setTimeout(() => { pointer.over = false; }, 650); }
    });
    let size = title.offsetWidth + '/' + title.offsetHeight;
    new ResizeObserver(() => {
        const next = title.offsetWidth + '/' + title.offsetHeight;
        if (next !== size) { size = next; rest(); trace(); }
    }).observe(title);
    if (!root.classList.contains('paused') && scrollY < innerHeight * .3) { sweep = performance.now(); run(); }
}
// Once the page has settled; the headline never waits for this.
document.fonts.ready.then(() => window.requestIdleCallback ? requestIdleCallback(mount,{timeout:2500}) : setTimeout(mount));
