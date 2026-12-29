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

const state = { approach: 0, selection: 0, spin: 0, activation: 1, heroVisible: true, x: 0, y: 0, time: 0, probeTime: 0, journey: 0, pull: 0, sharp: 1, budget: 1250000, waveAge: 4, waveRadius: 0, waveLevel: 0 };
// Where each scene stands on the road the sky is painted along: 1 is the plain at dawn, 2 the ice, 3 the ringed
// world, and the index starts at 4. The first three featured projects share the plain and its sun, lower at each
// one. A new project takes a place between two others.
const ROAD = [0, 1, 1.25, 1.6, 2, 3, 4, 5, 6];
function skyAt(journey) {
    const from = Math.min(ROAD.length-2, Math.floor(journey));
    return ROAD[from] + (ROAD[from+1]-ROAD[from])*(journey-from);
}
// An energy pulse leaves the core every few seconds, more often while the lens
// is hovered, and crosses the lattice and then each rail in turn (reactor.js);
// the 3D emblem flares as it leaves (emblem-scene.mjs). Seconds.
const PULSE_EVERY = 6.5, PULSE = 1.8;
let stops, active = -1, paused = motion.matches || navigator.connection?.saveData;
let pending = 0, last = 0, mx = 0, my = 0, velocity = 0;
// How sharp the sky and the emblem are drawn. A screen that falls behind gets fewer pixels, and has them back once it
// keeps up (space/pace.mjs). The first seconds are busy with loading and say nothing about it.
let pace, settled = Infinity;
function judge(gap) {
    // A phone draws every other frame of its screen.
    if (pace && last > settled && gap < 250 && pace.frame(state.width < 800 ? gap-16.7 : gap)) sharpen();
}
function sharpen() {
    state.sharp = pace?.ratio ?? 1;
    // On a phone the sky keeps at least 234,000 pixels: fewer look coarse.
    state.budget = state.width < 800 ? 610000*Math.max(.62,state.sharp)**2 : 1250000*state.sharp**2;
}
// The stars, the station and the meteors are drawn on the graphics card (starlight.mjs). This 2D canvas carries them
// until that is ready, and where there is none; after that it only has the clock around the lens.
const dust = document.querySelector('#dust');
let ctx, starlight, awake = false;
// Give the branded HTML a paint before drawing any canvas.
function afterHeroPaint(start) {
    if (!window.PerformanceObserver?.supportedEntryTypes?.includes('paint')) {
        requestAnimationFrame(() => requestAnimationFrame(start));
        return;
    }
    let started = false;
    const paints = new PerformanceObserver(list => {
        if (list.getEntriesByName('first-contentful-paint').length) run();
    });
    function run() {
        if (started) return;
        started = true;
        paints.disconnect();
        clearTimeout(backup);
        start();
    }
    // Embedded documents and restored tabs may omit paint entries.
    const backup = setTimeout(run, 1000);
    paints.observe({type:'paint', buffered:true});
}
afterHeroPaint(() => {
    window.dispatchEvent(new Event('orbit:hero-painted'));
    awake = true;
    schedule();
    import('./starlight.mjs').then(({createStarlight}) => { starlight = createStarlight(document.querySelector('#stars')); })
        .catch(error => console.warn('Drawing the stars on a 2D canvas',error));
    import('./space/pace.mjs').then(({makePace}) => { pace = makePace({top:1,glow:null}); }).catch(() => {});
});
const stars = [];

function measure() {
    state.width = innerWidth;
    state.height = innerHeight;
    stops = scenes.map(scene => scene.offsetTop);
    const room = Math.max(48, headline.offsetTop-centerHeight()-18);
    state.radius = Math.min(state.width*.323,state.height*.207,room/1.19);
    sharpen();
    portal.style.width = state.radius * 1.9 + 'px';
    portal.style.top = centerHeight() + 'px';
    schedule();
}

// How fine the small things are drawn: pixels for each CSS pixel.
function grain() {
    return Math.min(state.width < 800 ? 1.15 : 1.5, devicePixelRatio);
}
// The 2D canvas, wiped, or out of the way while nothing is drawn on it.
function sheet(needed) {
    if (dust.hidden === needed) dust.hidden = !needed;
    if (!needed) return;
    const density = grain(), w = Math.floor(state.width*density), h = Math.floor(state.height*density);
    ctx ??= dust.getContext('2d');
    if (dust.width !== w || dust.height !== h) {
        dust.width = w;
        dust.height = h;
        ctx.setTransform(density,0,0,density,0,0);
    }
    ctx.clearRect(0, 0, state.width, state.height);
    ctx.lineCap = 'round';
}

function centerHeight() {
    const aspect = state.width / state.height;
    return state.height * (aspect < .82 && state.height>670 ? .37 : aspect > 2 ? .29 : .33);
}

function position() {
    const next = stops.findIndex(top => top > scrollY);
    if (next < 0) return stops.length - 1;
    if (next === 0) return 0;
    // Keep the index selected until the following scene enters the viewport.
    const span = stops[next] - stops[next-1];
    const transition = span > state.height * 1.5 ? Math.min(span, state.height) : span;
    return next - 1 + Math.max(0, 1 - (stops[next] - scrollY) / transition);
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
}

// What all stars have in common at this moment. starlight.mjs does the sum of drawStars() with it on the graphics card.
function starfield() {
    const {width, height, cx, cy, radius, journey, time, pull, activation} = state;
    const place = paused ? active : journey, sky = skyAt(place);
    const count = width < 650 ? 740 : width < 980 ? 1100 : 1750;
    while (stars.length < count) {
        stars.push([Math.random() - .5, Math.random() - .5, Math.random(), Math.random()]);
    }
    return {
        width, height, stars, count,
        cx, cy: cy + (height*.5-cy)*Math.min(1, journey),
        travel: time*.019 + place*.96,
        warp: paused ? 0 : Math.min(.62, velocity * .14),
        pull: pull*radius*radius,
        hole: sky < .49 ? radius*.42 : 0,
        ground: Math.max(0,Math.min(1,(sky-.48)*2,(3.-sky)*1.5)),
        strength: .12+.88*activation
    };
}

function drawStars({width, height, count, cx, cy, travel, warp, pull, hole, ground, strength}) {
    ctx.strokeStyle = '#dce6ff';
    for (let i=0; i<count; i++) {
        const [sx, sy, seed, intensity] = stars[i];
        const depth = 1-(seed+travel)%1;
        const dx = sx*width*1.17/depth, dy = sy*height*1.35/depth;
        if (Math.abs(dx)>width*.64 || Math.abs(dy)>height*.75) continue;
        const r2 = dx*dx+dy*dy;
        if (r2 < hole*hole) continue;
        const lens = pull/Math.max(r2, 1);
        const x = dx-dy*lens, y = dy+dx*lens;
        if (cy+y>height*.72 && ground>.45) continue;
        const trail = .21*warp+.045*lens;
        ctx.globalAlpha = strength*(1-.7*ground)*Math.min(1, intensity*(.91-depth*.61)+warp*.48);
        ctx.lineWidth = .45+intensity*intensity*1.26;
        ctx.beginPath();
        ctx.moveTo(cx+x,cy+y);
        ctx.lineTo(cx+x*(1+trail)+.2,cy+y*(1+trail));
        ctx.stroke();
    }
}

function schedule() {
    if (!pending && !document.hidden) {
        pending = requestAnimationFrame(frame);
    }
}
// After a frame: a phone draws every other one of its screen, and need not be woken for the one between.
function carryOn() {
    if (state.width < 800) pending = setTimeout(() => { pending = 0; schedule(); }, 17);
    else schedule();
}

// The time where Walid is, whatever the visitor's own zone.
const localTime = document.querySelector('.clocks b');
const rabat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit', second: '2-digit' });
let lastSecond = -1;
function updateClocks() {
    const second = Math.floor(Date.now() / 1000);
    if (second === lastSecond) return;
    lastSecond = second;
    localTime.textContent = rabat.format();
}
// The station on its way around the lens, or nothing while it is behind it.
function probe() {
    const {cx,cy,radius,probeTime:t,journey,width} = state;
    if (journey>.21) return;
    updateClocks();
    if (!state.skyReady || !state.heroVisible) return;
    const a=.76+t*.117;
    const depth=Math.sin(a);
    const scale=1/(1-.17*depth);
    // On narrow screens keep the craft on a nearly circular outer orbit.
    const compact = width < 650 && state.height > 670;
    const u=Math.cos(a)*Math.min(2.42,width*.40/radius)*(compact ? 1 : scale);
    const v=compact ? 1.18*depth : .74*depth*scale-.093*u;
    if (depth<0 && Math.hypot(u,v)<1.13) return;
    return {
        x:cx+u*radius, y:cy+v*radius, time:t*2,
        radius:Math.min(52,radius*(compact ? .145 : .23))*scale,
        strength:state.activation*(1-journey/.21)*Math.min(1,.81+.38*depth)
    };
}
function drawProbe({x,y,radius,time,strength}) {
    ctx.globalAlpha = strength;
    habitat.draw(ctx,x,y,radius,time);
}

function clockShows() {
    return !paused && state.pull>=.4 && state.journey<=.12;
}
function drawClock() {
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

function meteors() {
    if (paused || state.activation < 1 || state.journey>.2) return [];
    const { time, width, height } = state, length = Math.min(width*.21,194);
    return [0,1].flatMap(i => {
        const p = ((time+3.4*i+5.65)%7)/1.24;
        if (p>=1) return [];
        const x = width*(i ? .36 : 1.07) - p*length*2.65;
        const y = height*(i ? .04 : .07) + p*length*.96;
        return {x, y, u:x+length, v:y-length*.36, width:1.45, strength:Math.sin(Math.PI*p)*.82};
    });
}
function drawMeteor({x,y,u,v,width,strength}) {
    const streak = ctx.createLinearGradient(x,y,u,v);
    streak.addColorStop(0,'#fff');
    streak.addColorStop(.13,'#94c2ff96');
    streak.addColorStop(1,'#5ca3ff00');
    ctx.globalAlpha = strength;
    ctx.strokeStyle = streak;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.stroke();
}

// Everything small over the sky, in this order: stars, station, clock, meteors.
function drawDust() {
    const field = starfield(), station = probe(), streaks = meteors(), clock = clockShows();
    if (starlight?.ready) {
        starlight.draw({...field, station, meteors:streaks, density:grain()});
        sheet(clock);
        if (clock) drawClock();
        return;
    }
    sheet(true);
    drawStars(field);
    if (station) drawProbe(station);
    if (clock) drawClock();
    streaks.forEach(drawMeteor);
}

const modules = [...document.querySelectorAll('.modules a')];
let selectedModule = 0;
modules.forEach((link,index) => {
    const select = () => { selectedModule = index+1; };
    const clear = () => { selectedModule = 0; };
    link.addEventListener('pointerenter', select);
    link.addEventListener('focus', select);
    link.addEventListener('pointerleave', clear);
    link.addEventListener('blur', clear);
});
const features = [...document.querySelectorAll('.feature .stage')];
const headline = document.querySelector('.hero .stage');
function animateWork(journey) {
    scenes[0].classList.toggle('departed',journey>.19);
    headline.style.setProperty('--travel', Math.min(.5, journey));
    features.forEach((stage, i) => {
        const offset = i+1-journey;
        const progress = Math.max(0, Math.min(1, (Math.abs(offset)-.12)/.88));
        const phase = progress*progress*(3-2*progress);
        stage.style.setProperty('--phase', Math.sign(offset)*phase);
    });
}

// Nothing is drawn behind a dialog. This list follows the page by itself, so asking it costs no search.
const dialogs = document.getElementsByTagName('dialog');
function frame(now) {
    pending = 0;
    if (document.hidden || [...dialogs].some(dialog => dialog.open)) return;
    if (!paused && now-last < (state.width < 800 ? 30 : 14)) return schedule();
    const dt = Math.min(.1, (now-last)/1000);
    if (!paused) judge(now-last);
    last = now;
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
        state.selection += (selectedModule-state.selection)*blend;
        state.spin += dt*(1+.68*state.pull);
        state.activation = target > .02 ? 1 : Math.min(1,state.activation+dt/.84);
        state.x += (mx-state.x)*blend;
        state.y += (my-state.y)*blend;
        const hover = target < .1 && portal.matches(':hover, :focus-visible');
        const proximity = Math.max(0, 1-Math.hypot(mx*state.width*.5,
            (1-my)*state.height*.5-centerHeight())/(state.radius*2.2));
        const influence = hover ? 1 : Math.min(.37,proximity*.52);
        state.pull += ((target<.18 ? influence : 0)-state.pull)*blend;
        state.waveAge += dt;
        if (state.activation >= 1 && target < .1 && (state.waveAge > PULSE_EVERY || (hover && state.waveAge > 2.4))) state.waveAge = 0;
        // Approaching the lens slows the craft while distant stars keep moving.
        state.probeTime += dt*(1-.94*state.pull);
    }
    // The pulse front, in reactor radii, and its strength, which fades with the core.
    const wave = Math.min(1, state.waveAge/PULSE);
    state.waveRadius = .3+1.05*(1-(1-wave)**2);
    state.waveLevel = paused ? 0 : (1-wave)**1.4*Math.max(0, 1-target/.15);
    const approach = Math.min(1,target/.42);
    state.approach = paused ? 0 : approach*approach*(3-2*approach)*(state.width < 980 ? .55 : 1);
    state.cx = state.width*(.5+state.x*.023);
    state.cy = centerHeight()-state.height*state.y*.012;
    if (paused && target < .5) state.cy -= scrollY;
    // The sky is fixed to the viewport while the portal scrolls with the document.
    portal.style.setProperty('--core-opacity', paused ? 1 : Math.max(0, 1 - target / .15));
    if (target < .15) {
        const dx = state.cx - state.width / 2;
        const dy = -state.height * state.y * .012 + (paused ? 0 : scrollY);
        portal.style.setProperty('--core-offset', `translate(${dx}px, ${dy}px)`);
    }
    indicate(Math.round(target));
    // The 3D emblem says how much of the reactor it covers, and the sky leaves that out.
    const view = paused ? { ...state, journey: active } : state;
    view.emblem = window.drawEmblem?.(view, paused) || 0;
    view.sky = skyAt(view.journey);
    window.drawCosmos?.(view);
    if (awake) drawDust();
    if (awake && !state.painted) {
        state.painted = true;
        window.dispatchEvent(new Event('orbit:paint'));
    }
    if (!paused) carryOn();
}

function syncMotion() {
    if (paused) {
        state.activation = 1;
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
window.addEventListener('pointerout', event => {
    if (!event.relatedTarget) mx = my = 0;
});
window.addEventListener('resize', measure);
window.addEventListener('orbit:lost', () => { state.skyReady = false; schedule(); });
window.addEventListener('orbit:ready', () => {
    state.skyReady = true;
    settled = performance.now()+2500;
    schedule();
});
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('orbit:emblem', () => {
    // The 3D emblem lights with a pulse of its own.
    if (document.documentElement.classList.contains('emblem') && state.waveAge > 1.5) state.waveAge = Math.max(state.waveAge, PULSE_EVERY-.3);
    schedule();
});
document.addEventListener('visibilitychange', schedule);
document.addEventListener('close', schedule, true);
const observer = new ResizeObserver(measure);
scenes.forEach(scene => observer.observe(scene));
if (!paused && !location.hash && !scrollY) {
    state.activation = 0;
}
if ('IntersectionObserver' in window) {
    new IntersectionObserver(seen => {
        state.heroVisible = seen.at(-1).isIntersecting;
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

const contact = document.querySelector('#contact form');
for (const field of contact.querySelectorAll('[required]')) {
    function validate() {
        field.setCustomValidity(field.value && !field.value.trim() ? 'Enter text other than spaces.' : '');
    }
    field.addEventListener('input', validate);
    field.addEventListener('change', validate);
}
const submit = contact.querySelector('button');
const statusMessage = contact.querySelector('.sending');
let resetForm;
function unlockForm() {
    clearTimeout(resetForm);
    submit.disabled = false;
    statusMessage.textContent = '';
}
contact.addEventListener('submit', event => {
    if (!navigator.onLine) {
        event.preventDefault();
        statusMessage.textContent = 'You’re offline. Your message is still here. Reconnect and press Send again.';
        return;
    }
    submit.disabled = true;
    statusMessage.textContent = 'Sending your message…';
    resetForm = setTimeout(() => {
        unlockForm();
        statusMessage.textContent = 'Delivery is unconfirmed. Try again or use the email address above.';
    }, 12000);
});
window.addEventListener('pageshow', unlockForm);
