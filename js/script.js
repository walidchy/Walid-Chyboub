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

const state = { x: 0, y: 0, time: 0, probeTime: 0, journey: 0, pull: 0, budget: 1250000 };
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
    state.radius = Math.min(state.width * .293, state.height * .19);
    const density = Math.min(1.5, devicePixelRatio);
    dust.width = state.width * density;
    dust.height = state.height * density;
    ctx.scale(density, density);
    portal.style.width = state.radius * 1.9 + 'px';
    portal.style.top = centerHeight() + 'px';
    schedule();
}

function centerHeight() {
    const aspect = state.width / state.height;
    return state.height * (aspect < .82 ? .336 : aspect > 2 ? .34 : .365);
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
    // Lens excludes background stars from the black hole as the camera approaches.
    const warpPosition = paused ? active : journey;
    const hole = warpPosition < .49 ? radius * (1 + warpPosition*warpPosition*16) : 0;
    for (let i=0; i<limit; i++) {
        const [sx, sy, seed, intensity] = stars[i];
        const depth = 1-(seed+speed)%1;
        let dx = sx*width*1.17/depth, dy = sy*height*1.35/depth;
        if (Math.abs(dx)>width*.64 || Math.abs(dy)>height*.75) continue;
        const r2 = dx*dx+dy*dy;
        if (r2 < hole*hole) continue;
        const lens = pull*radius*radius/Math.max(r2, 1);
        const x = dx-dy*lens, y = dy+dx*lens;
        const trail = .21*warp+.045*lens;
        ctx.globalAlpha = Math.min(1, intensity*(.91-depth*.61)+warp*.48);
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

// Luminous matter spirals along the inclined disk. Omit the hidden arc behind the lens.
const wisps = Array.from({length:170}, (_,i) => ({
    phase: i*2.399963, orbit: 1.2+2.2*Math.random(),
    speed: .31+Math.random()*.39, width: .4+1.1*Math.random(),
    height: .15*(Math.random()-.5)
}));
function drawAccretion() {
    const {journey,radius,cx,cy,time,x,y,pull} = state;
    if (journey>.32 || !window.drawCosmos || paused) return;
    const slope = .082+.013*Math.sin(time*.34)+.036*y;
    const angle = .065+.033*Math.sin(.25*time)+x*.09+pull*.115;
    const r = radius*(1+journey*journey*22);
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(-angle);
    ctx.globalCompositeOperation = 'lighter';
    for (const particle of wisps) {
        const a = particle.phase+time*particle.speed*1.55/particle.orbit+pull*1.65;
        const distance = particle.orbit-.12*pull;
        const fade = (.29+pull*.63)*(1-journey/.32);
        ctx.strokeStyle = Math.cos(a) < 0 ? '#ffb16a' : '#fff4d5';
        ctx.lineWidth = particle.width;
        ctx.globalAlpha = Math.max(0,fade*(.55+.4*Math.cos(a*5)));
        ctx.beginPath();
        let visible = false;
        for (let i=0; i<6; i++) {
            const theta = a-i*(.002+.016*pull);
            const u = Math.cos(theta)*distance;
            const v = Math.sin(theta)*distance*slope+.14*Math.exp(-u*u*.46)+particle.height;
            if (u*u+v*v<1 && Math.sin(theta)<0) { visible=false; continue; }
            if (visible) ctx.lineTo(r*u,r*v);
            else ctx.moveTo(r*u,r*v);
            visible = true;
        }
        ctx.stroke();
    }
    ctx.restore();
}

// Moving glints in the distance, separate from the camera's scroll trails.
// Project the survey craft onto an inclined orbit, hiding its far pass in shadow.
function drawProbe() {
    const {cx,cy,radius,probeTime:t,journey,width} = state;
    if (journey>.21 || !window.drawCosmos) return;
    const a = .76+t*.135;
    const z = Math.sin(a);
    const scale = 1/(1-.17*z);
    const u = Math.cos(a)*Math.min(2.42,width*.41/radius)*scale;
    const v = .74*z*scale-.093*u;
    if (z<0 && Math.hypot(u,v)<1.12) return;

    ctx.save();
    ctx.translate(cx+u*radius,cy+v*radius);
    const size = Math.min(1.4,radius/155)*scale;
    ctx.scale(size,size);
    ctx.rotate(-.42+.34*Math.sin(a*2.3)+.18*state.x);
    ctx.globalAlpha = (1-journey/.21)*Math.min(1,.81+.38*z);
    const roll = .59+.34*Math.sin(t*.68+.52);
    const sun = Math.cos(a)>0 ? -1 : 1;
    const rect = (x,y,w,h,color) => { ctx.fillStyle=color; ctx.fillRect(x,y,w,h); };
    rect(-19,-1,38,2,'#18151a');
    rect(-19,-1,38,.6,'#dbad7a');
    for (const side of [-1,1]) {
        ctx.save();
        ctx.scale(side,roll);
        rect(8,-6,19,12,'#120f13');
        rect(8,-6,19,.85,'#f4cf9a');
        rect(8,-5,.7,10,'#aba6a1');
        for (let i=0;i<4;i++) {
            const x=9+i*4.5;
            rect(x,-4.8,3.9,9.5,side===sun ? '#485463' : '#262637');
            rect(x,-.4,4,.6,'#090912');
        }
        ctx.restore();
    }
    rect(-4,-8,8,17,'#0e0c11');
    rect(-3,-9,6,2,'#ebd6bc');
    rect(-5,-4,10,7,'#3b3027');
    rect(-5,-4,10,1,'#fff6dc');
    rect(sun<0?-5:3,-4,2,7,'#e89f5a');
    rect(-2,4,4,4,'#514742');
    rect(-.4,-16,.8,7,'#eddac3');
    const blink = Math.pow(.5+.5*Math.cos(t*3.2),14);
    ctx.shadowColor = '#ffa34a';
    ctx.shadowBlur = 8+blink*12;
    rect(-1,-16,2,2,blink>.3 ? '#fffce6' : '#d88752');
    ctx.fillStyle = 'rgba(255,200,120,'+blink*.48+')';
    ctx.fillRect(-9,-15.4,18,.8);
    ctx.restore();
}

function drawClock() {
    if (paused || state.pull<.4 || state.journey>.12) return;
    const {cx,cy,radius,pull,probeTime,time} = state;
    ctx.save();
    ctx.translate(cx,cy);
    ctx.globalAlpha = (pull-.4)/.6*(1-state.journey/.12);
    ctx.strokeStyle = '#ffe6bc99';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i=0; i<60; i++) {
        ctx.rotate(Math.PI/30);
        ctx.moveTo(0,-radius*1.41);
        ctx.lineTo(0,-radius*1.41+(i%5===0 ? 8 : 3));
    }
    ctx.stroke();
    // The two indicators share an orbit, but only the probe's clock slows down.
    for (const [seconds, distance, color] of [[time,1.41,'#fff'],[probeTime,1.32,'#ffa34a']]) {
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
    if (paused || state.journey>.2) return;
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
    drawAccretion();
    drawProbe();
    drawClock();
    drawMeteors();
    if (target > 4.2 && target < 5.9) {
        window.drawSkills?.(state.time, state.x, state.y, paused ? 1 : blend);
    }
    if (!paused) schedule();
}

function syncMotion() {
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
