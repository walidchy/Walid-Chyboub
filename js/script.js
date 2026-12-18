// The same normalized position drives the camera, the navigation rail and the stars.
const scenes = [...document.querySelectorAll('.scene')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pause = document.querySelector('#motion');
const portal = document.querySelector('.portal');
const readout = document.querySelector('.readout');
const navLinks = document.querySelectorAll('header nav a');
const rail = document.querySelector('.rail');
const markers = scenes.map((scene, index) => {
    const a = document.createElement('a');
    a.href = '#' + scene.id;
    a.setAttribute('aria-label', scene.dataset.name);
    a.dataset.label = '0' + index + '  /  ' + scene.dataset.name;
    rail.append(a);
    return a;
});

const state = { spin: 0, activation: 1, heroVisible: true, x: 0, y: 0, time: 0, probeTime: 0, journey: 0, pull: 0, budget: 1250000 };
let stops, active = -1, paused = motion.matches || navigator.connection?.saveData;
let pending = 0, last = 0, slow = 0, mx = 0, my = 0, velocity = 0;
const dust = document.querySelector('#dust');
const ctx = dust.getContext('2d');
const stars = Array.from({ length: 2400 }, () =>
    [Math.random() - .5, Math.random() - .5, Math.random(), Math.random()]);

function measure() {
    state.width = innerWidth;
    state.height = innerHeight;
    stops = scenes.map(scene => scene.offsetTop);
    const room = Math.max(48, headline.offsetTop-centerHeight()-18);
    state.radius = Math.min(state.width*.325,state.height*.211,room/.99);
    if (state.width < 800) state.budget = Math.min(state.budget,610000);
    const density = Math.min(state.width < 800 ? 1.15 : 1.5, devicePixelRatio);
    dust.width = state.width * density;
    dust.height = state.height * density;
    ctx.scale(density, density);
    portal.style.width = state.radius * 1.9 + 'px';
    portal.style.top = centerHeight() + 'px';
    schedule();
}

function centerHeight() {
    const aspect = state.width / state.height;
    return state.height * (aspect < .82 ? .345 : aspect > 2 ? .29 : .33);
}

function position() {
    const next = stops.findIndex(top => top > scrollY);
    if (next < 0) return stops.length - 1;
    if (next === 0) return 0;
    return next - 1 + (scrollY - stops[next-1]) / (stops[next] - stops[next-1]);
}

function indicate(index) {
    if (active === index) return;
    active = index;
    const scene = scenes[index];
    document.body.dataset.scene = scene.id;
    readout.querySelector('b').textContent = '0' + index;
    readout.querySelector('span').textContent = scene.dataset.name;
    const section = scene.classList.contains('feature') ? 'projects' : scene.id;
    [...markers, ...navLinks].forEach(link => {
        if (link === markers[index] || link.hash === '#' + section) {
            link.setAttribute('aria-current', 'location');
        } else {
            link.removeAttribute('aria-current');
        }
    });
    document.dispatchEvent(new CustomEvent('orbit:change', { detail: index }));
}

function drawStars() {
    const {width, height, cx, cy, radius, journey, time, pull} = state;
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#dce6ff';
    const warp = paused ? 0 : Math.min(1, velocity * .28);
    const limit = width < 650 ? 1100 : stars.length;
    const speed = time*.019 + (paused ? active : journey)*.96;
    const reach = Math.min(1, journey);
    const oy = cy + (height*.5-cy)*reach;
    const warpPosition = paused ? active : journey;
    const ground = Math.max(0,Math.min(1,(warpPosition-.48)*2,(3.-warpPosition)*1.5));
    const hole = warpPosition < .49 ? radius*.42 : 0;
    for (let i=0; i<limit; i++) {
        const [sx, sy, seed, intensity] = stars[i];
        const depth = 1-(seed+speed)%1;
        let dx = sx*width*1.17/depth, dy = sy*height*1.35/depth;
        if (Math.abs(dx)>width*.64 || Math.abs(dy)>height*.75) continue;
        const r2 = dx*dx+dy*dy;
        if (r2 < hole*hole) continue;
        const lens = pull*radius*radius/Math.max(r2, 1);
        const x = dx-dy*lens, y = dy+dx*lens;
        if (oy+y>height*.72 && ground>.45) continue;
        const trail = .21*warp+.045*lens;
        ctx.globalAlpha = (.12+.88*state.activation)*(1-.7*ground)*Math.min(1, intensity*(.91-depth*.61)+warp*.48);
        ctx.lineWidth = .45+intensity*intensity*1.26;
        ctx.beginPath();
        ctx.moveTo(cx+x,oy+y);
        ctx.lineTo(cx+x*(1+trail)+.2,oy+y*(1+trail));
        ctx.stroke();
    }
}

function schedule() {
    if (!pending && !document.hidden && !document.querySelector('dialog[open]')) {
        pending = requestAnimationFrame(frame);
    }
}

const timepieces = document.querySelectorAll('.clocks b');
function updateClocks() {
    const counter = seconds => [Math.floor(seconds/3600)%100,Math.floor(seconds/60)%60,Math.floor(seconds)%60]
        .map(n=>String(n).padStart(2,'0')).join(':');
    for (const [i,time] of [state.time*7+3759,state.probeTime+537].entries()) {
        const value=counter(time);
        if (timepieces[i].textContent!==value) timepieces[i].textContent=value;
    }
}
function drawProbe() {
    const {cx,cy,radius,probeTime:t,journey,width} = state;
    if (journey>.21) return;
    updateClocks();
    if (!window.drawCosmos || !state.heroVisible) return;
    const a=.76+t*.117;
    const depth=Math.sin(a);
    const scale=1/(1-.17*depth);
    const u=Math.cos(a)*Math.min(2.42,width*.40/radius)*scale;
    const v=.74*depth*scale-.093*u;
    if (depth<0 && Math.hypot(u,v)<1.13) return;
    ctx.save();
    ctx.globalAlpha=state.activation*(1-journey/.21)*Math.min(1,.81+.38*depth);
    habitat(ctx,cx+u*radius,cy+v*radius,Math.min(36,radius*.14)*scale,t*2,true);
    ctx.restore();
}

function drawClock() {
    if (paused || state.pull<.4 || state.journey>.12) return;
    const {cx,cy,radius,pull,probeTime,time} = state;
    ctx.save();
    ctx.translate(cx,cy);
    ctx.globalAlpha = (pull-.4)/.6*(1-state.journey/.12);
    ctx.strokeStyle = '#92ecff99';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i=0; i<60; i++) {
        ctx.rotate(Math.PI/30);
        ctx.moveTo(0,-radius*1.06);
        ctx.lineTo(0,-radius*1.06+(i%5===0 ? 8 : 3));
    }
    ctx.stroke();
    // The two indicators share an orbit, but only the probe's clock slows down.
    for (const [seconds, distance, color] of [[time,1.06,'#fff'],[probeTime,1.02,'#65dbff']]) {
        const angle = seconds*Math.PI/10;
        ctx.beginPath();
        ctx.arc(0,0,radius*distance,angle-.17,angle);
        ctx.lineWidth = 2;
        ctx.strokeStyle = color;
        ctx.stroke();
    }
    ctx.restore();
}

function drawMeteors() {
    if (paused || state.activation < 1 || state.journey>.2) return;
    const { time, width, height } = state;
    for (let i=0; i<2; i++) {
        const p = ((time+3.4*i+5.65)%7)/1.24;
        if (p>=1) continue;
        const length = Math.min(width*.21,194);
        const x = width*(i ? .36 : 1.07) - p*length*2.65;
        const y = height*(i ? .04 : .07) + p*length*.96;
        const streak = ctx.createLinearGradient(x,y,x+length,y-length*.36);
        streak.addColorStop(0,'#fff');
        streak.addColorStop(.13,'#94c2ff96');
        streak.addColorStop(1,'#5ca3ff00');
        ctx.globalAlpha = Math.sin(Math.PI*p)*.82;
        ctx.strokeStyle = streak;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x+length,y-length*.36);
        ctx.stroke();
    }
}

const modules = [...document.querySelectorAll('.modules a')];
state.selection = 0;
const features = [...document.querySelectorAll('.feature .stage')];
const headline = document.querySelector('.hero .stage');
function animateWork(journey) {
    headline.style.setProperty('--travel', Math.min(.5, journey));
    features.forEach((stage, i) => {
        const offset = i+1-journey;
        const phase = Math.max(0, Math.min(1, (Math.abs(offset)-.08)/.92));
        stage.style.setProperty('--phase', Math.sign(offset)*phase);
    });
}

function frame(now) {
    pending = 0;
    if (document.hidden) return;
    if (!paused && state.width < 800 && now-last < 30) return schedule();
    const dt = Math.min(.1, (now-last)/1000);
    last = now;
    // Step down resolution if the device consistently misses its frame budget.
    slow = dt > .042 && !paused ? slow+1 : Math.max(0, slow-1);
    if (slow >= 15 && state.budget > 340000) {
        state.budget = Math.round(state.budget*.62);
        slow = 0;
    }
    const blend = 1-Math.exp(-7*dt);
    const target = position();
    const speed = Math.abs(target-state.journey) / Math.max(.008,dt);
    velocity += (speed-velocity)*blend;
    if (target !== state.journey) {
        animateWork(target);
        document.body.classList.toggle('scrolling', Math.abs(target-Math.round(target))>.12);
    }
    state.journey = target;
    if (!paused) {
        state.time += dt;
        if (target < 2) {
            const selected = modules.findIndex(link => link.matches(':hover,:focus-visible'));
            state.selection += ((selected+1)-state.selection)*blend;
        }
        state.spin += dt*(1+.68*state.pull);
        state.activation = target > .02 ? 1 : Math.min(1,state.activation+dt/.98);
        state.x += (mx-state.x)*blend;
        state.y += (my-state.y)*blend;
        const hover = portal.matches(':hover, :focus-visible') && target < .1;
        const proximity = Math.max(0, 1-Math.hypot(mx*state.width*.5,
            (1-my)*state.height*.5-centerHeight())/(state.radius*2.2));
        const influence = hover ? 1 : Math.min(.37,proximity*.52);
        state.pull += ((target<.18 ? influence : 0)-state.pull)*blend;
        // Approaching the lens slows the craft while distant stars keep moving.
        state.probeTime += dt*(1-.94*state.pull);
    }
    state.cx = state.width*(.5+state.x*.023);
    state.cy = centerHeight()-state.height*state.y*.023;
    indicate(Math.round(target));
    window.drawCosmos?.(paused ? { ...state, journey: active } : state);
    drawStars();
    drawProbe();
    drawClock();
    drawMeteors();
    if (target > 4.2 && target < 5.9) {
        window.drawSkills?.(state.time, state.x, state.y);
    }
    if (!paused) schedule();
}

function syncMotion() {
    if (paused) {
        state.activation = 1;
        headline.classList.remove('arriving');
    }
    document.documentElement.classList.toggle('paused', Boolean(paused));
    pause.setAttribute('aria-label', paused ? 'Play animations' : 'Pause animations');
    pause.title = pause.getAttribute('aria-label');
    schedule();
}

pause.hidden = false;
pause.onclick = () => { paused = !paused; syncMotion(); };
motion.addEventListener('change', () => { paused = motion.matches; syncMotion(); });
window.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    mx = event.clientX/state.width*2-1;
    my = 1-event.clientY/state.height*2;
}, { passive: true });
window.addEventListener('resize', measure);
window.addEventListener('scroll', schedule, { passive: true });
document.addEventListener('visibilitychange', schedule);
document.addEventListener('close', schedule, true);
const observer = new ResizeObserver(measure);
scenes.forEach(scene => observer.observe(scene));
if (!paused && !location.hash && !scrollY) {
    state.activation = 0;
    headline.classList.add('arriving');
    headline.addEventListener('animationend', () => headline.classList.remove('arriving'), {once:true});
}
if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
        state.heroVisible = entry.isIntersecting;
        schedule();
    }).observe(scenes[0]);
}
measure();
syncMotion();

const copy = document.querySelector('#copy');
if (navigator.clipboard) {
    const result = document.querySelector('.copy-result');
    copy.hidden = false;
    let reset;
    copy.onclick = async () => {
        try {
            await navigator.clipboard.writeText(document.querySelector('.address').href.slice(7));
            result.textContent = 'Email copied';
        } catch {
            result.textContent = 'Select the email above to copy';
        }
        clearTimeout(reset);
        reset = setTimeout(() => { result.textContent = ''; }, 2600);
    };
}

// Keep native wheel momentum, then settle the camera after the wheel comes to rest.
// Touch uses native snap. Never pull users through taller sections or out of forms.
const mouse = matchMedia('(pointer: fine)');
let settle;
function cancelLanding() {
    clearTimeout(settle);
}
window.addEventListener('wheel', event => {
    cancelLanding();
    if (paused || !mouse.matches || event.ctrlKey || !event.deltaY ||
        event.target.closest?.('textarea, dialog') || document.querySelector('dialog[open]')) return;
    const direction = Math.sign(event.deltaY);
    settle = setTimeout(() => {
        const current = position();
        if (paused || current >= 4 || document.hidden) return;
        const i = Math.floor(current);
        const distance = stops[i+1]-stops[i];
        if (distance > state.height+2) return;
        const fraction = current-i;
        if (fraction < .04 || fraction > .96) return;
        const landing = direction > 0 ? Math.ceil(current) : Math.floor(current);
        window.scrollTo({ top: stops[landing], behavior: 'smooth' });
    }, 225);
}, { passive: true });
window.addEventListener('pointerdown', cancelLanding);
window.addEventListener('keydown', cancelLanding);

const contact = document.querySelector('#contact form');
const submit = contact.querySelector('button');
const statusMessage = contact.querySelector('.sending');
let resetForm;
function unlockForm() {
    clearTimeout(resetForm);
    submit.disabled = false;
    statusMessage.textContent = '';
}
contact.addEventListener('submit', () => {
    submit.disabled = true;
    statusMessage.textContent = 'Sending your message…';
    resetForm = setTimeout(unlockForm, 12000);
});
window.addEventListener('pageshow', unlockForm);
