// The workshop in About: a developer's desk on a small island in space, with
// the three case studies on its monitors. Every visitor gets the rendered
// stills in images/workshop/. A hardware GPU also gets the live scene in
// js/workshop/, which opens on the same pose. ?workshopRenderer=webgl or
// ?workshopRenderer=still forces either one.
import {hardware} from './gpu.mjs';
import {makePace} from './space/pace.mjs';

const host = document.querySelector('#skills'), figure = host.querySelector('.workshop'), picture = figure.querySelector('img');
const links = [...host.querySelectorAll('a')], root = document.documentElement;
const PROJECTS = [['devbrain-ai','DevBrain AI','#7ea6ff'],['sentinel-ai','Sentinel AI','#4fe3b5'],['lifeos','LifeOS','#ffb68b']];
const LINES = ['Salam! I’m Walid.','Pick a screen, I’ll show you.','The tea is still hot.','Need a developer? I’m open to work.'];
// Where the still pictures place his head and the cat, as shares of the frame.
const HEAD = [.358,.244], CAT = [.633,.57];
const {min,max,abs,exp,PI} = Math, clamp = (x,a,b) => min(b,max(a,x));
const forced = new URLSearchParams(location.search).get('workshopRenderer');
const paused = () => root.classList.contains('paused');
// Nothing is drawn behind a dialog (Star Map, AI Mode, a gallery) or in a hidden tab.
const dialogs = document.getElementsByTagName('dialog');
const unseen = () => document.hidden || [...dialogs].some(dialog => dialog.open);
let active = 0, stage = null, said = 0;

// One button per project puts it on the big screen and shows its link.
const heading = host.querySelector('h3'), hint = document.createElement('p');
heading.classList.add('unseen');
hint.className = 'hint';
hint.textContent = 'Pick a project for the big screen';
figure.after(hint);
const buttons = PROJECTS.map(([,name,tone],i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.style.setProperty('--layer',tone);
    button.onclick = () => select(i);
    links[0].before(button);
    return button;
});
host.classList.add('workshop-ready');
host.setAttribute('aria-live','polite');

const source = i => 'images/workshop/'+PROJECTS[i][0]+'.webp';
async function select(i) {
    active = i;
    host.style.setProperty('--signal',PROJECTS[i][2]);
    links.forEach((link,j) => { link.hidden = j !== i; buttons[j].setAttribute('aria-pressed',String(j === i)); });
    if (stage) { stage.select(i); if (paused()) draw(); return; }
    // The first picture is in the page already and waits until the visitor comes near.
    if (picture.getAttribute('src') === source(i)) return;
    const next = new Image();
    next.src = source(i);
    await next.decode().catch(() => {});
    if (active === i && !stage) picture.src = source(i);
}
if (active === 0) select(0);

// A speech bubble over the developer, or over the cat.
const bubble = document.createElement('span');
bubble.className = 'bubble';
bubble.setAttribute('aria-hidden','true');
figure.append(bubble);
let speaker = 'dev', hush = 0;
function place() {
    const [x,y] = stage ? stage.above(speaker) : speaker === 'cat' ? CAT : HEAD;
    bubble.style.translate = x*figure.clientWidth+'px '+y*figure.clientHeight+'px';
}
function say(who,text) {
    speaker = who;
    bubble.textContent = text;
    place();
    bubble.classList.remove('out');
    void bubble.offsetWidth;
    bubble.classList.add('out');
    clearTimeout(hush);
    hush = setTimeout(() => bubble.classList.remove('out'),2900);
}
const speak = who => who === 'cat' ? say('cat','Zzz…') : say('dev',LINES[said++%LINES.length]);

// Live scene: he waves when he is met, types when he is left alone, and turns
// back round for a pointer that comes close.
let visible = false, frame = 0, last = 0, wave = 0, nap = 9, blink = 2.4, hover = null, moved = null, drag = null, idle = 0, spin = 0, turnTo = 0, tiltTo = 0, warm = 0;
const near = [0,0], pace = makePace({top:1,glow:null});
const point = e => { const box = figure.getBoundingClientRect(); return [(e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2]; };
function draw() { stage.render(); place(); }
function greet(who='dev') {
    if (stage && who === 'dev') wave = stage.state.time+3;
    if (stage && who === 'cat') stage.stir();
    speak(who);
}
function step(now) {
    frame = 0;
    if (!visible || paused() || unseen()) return;
    const gap = now-last, dt = min(.05,gap/1000 || .016), s = stage.state;
    last = now;
    s.time += dt;
    if (moved) { hover = stage.pick(...moved); figure.style.cursor = drag ? 'grabbing' : hover === null ? 'grab' : 'pointer'; moved = null; }
    const facing = s.time < wave || hover === 'dev';
    s.turn = clamp(s.turn+(facing ? 1 : -1)*dt/.95,0,1);
    s.greet = clamp(s.greet+(s.time < wave && s.turn > .6 ? 1 : -1)*dt/.4,0,1);
    if (facing) nap = s.time+16;
    else if (s.time > nap) wave = s.time+2.8;
    // Eyes and head follow the pointer; blinks come at uneven intervals.
    const [hx,hy] = stage.above('dev'), aim = [clamp(near[0]-(hx*2-1),-1,1),clamp(near[1]-(1-hy*2)+.25,-1,1)];
    s.look = s.look.map((v,i) => v+((s.turn > .5 && over ? aim[i] : 0)-v)*(1-exp(-7*dt)));
    s.blink = max(0,1-abs(s.time-blink)/.075);
    if (s.time > blink+.1) blink = s.time+1.8+Math.random()*3.4;
    // A drag turns the island. Left alone, it swings back to its best side.
    if (!drag) {
        turnTo += spin*dt; spin *= exp(-3*dt);
        if ((idle += dt) > 4) { const home = Math.round(turnTo/(2*PI))*2*PI, k = 1-exp(-1.6*dt); turnTo += (home-turnTo)*k; tiltTo -= tiltTo*k; }
    }
    const k = 1-exp(-9*dt);
    s.yaw += (turnTo+(over ? near[0]*.07 : 0)-s.yaw)*k; s.pitch += (tiltTo-(over ? near[1]*.03 : 0)-s.pitch)*k;
    draw();
    // A screen that cannot keep up gets fewer pixels, and has them back once it can. The first frames say nothing yet.
    if (warm < 40) warm++;
    else if (gap < 250 && pace.frame(gap)) fit();
    frame = requestAnimationFrame(step);
}
const run = () => { if (stage && visible && !paused() && !unseen() && !frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
const density = () => min(devicePixelRatio || 1,2);
const fit = () => stage?.size(figure.clientWidth,figure.clientHeight,max(min(.8,density()),density()*pace.ratio));
let over = false;

async function live() {
    const {createWorkshop} = await import('./workshop/scene.mjs');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    // A floor picture finer than the screen shows would only fill the memory of a phone.
    const made = await createWorkshop(canvas,{tiles:figure.clientWidth*density() < 900 ? 1024 : 2048,
        pictures:PROJECTS.map(([slug]) => document.querySelector('[data-gallery="'+slug+'"] img').getAttribute('src'))});
    await made.ready;
    made.size(figure.clientWidth,figure.clientHeight,density());
    made.select(active);
    await made.compile();
    figure.append(canvas,bubble);
    stage = made;
    draw();
    hint.textContent = 'Drag to look around, or pick a screen';
    figure.classList.add('live');
    wave = stage.state.time+2.6;
    new ResizeObserver(() => { fit(); if (paused()) draw(); }).observe(figure);
    new MutationObserver(() => paused() ? 0 : run()).observe(root,{attributes:true,attributeFilter:['class']});
    document.addEventListener('close',run,true);
    document.addEventListener('visibilitychange',run);
    figure.addEventListener('pointermove',e => {
        moved = point(e); [near[0],near[1]] = moved; over = e.pointerType !== 'touch';
        if (!drag || !e.isPrimary) return;
        if (!drag.moved && abs(e.clientX-drag.x) < 5) return;
        drag.moved = true;
        const next = drag.turn-(e.clientX-drag.x)/figure.clientWidth*4;
        spin = (next-turnTo)*30; turnTo = next;
        if (e.pointerType !== 'touch') tiltTo = clamp(drag.tilt+(e.clientY-drag.y)/figure.clientHeight*1.6,-.42,.8);
        idle = 0;
        if (paused()) { stage.state.yaw = turnTo; stage.state.pitch = tiltTo; draw(); }
    });
    figure.addEventListener('pointerdown',e => { if (e.isPrimary && e.button === 0) { figure.setPointerCapture(e.pointerId); drag = {x:e.clientX,y:e.clientY,turn:turnTo,tilt:tiltTo}; spin = 0; } });
    figure.addEventListener('lostpointercapture',() => { if (drag && !drag.moved) spin = 0; drag = null; });
    figure.addEventListener('pointerleave',() => { over = false; hover = null; });
    run();
}

figure.addEventListener('click',e => {
    if (stage) {
        if (drag?.moved || abs(spin) > .4) return;
        const hit = stage.pick(...point(e));
        if (typeof hit === 'number') select(hit); else if (hit) greet(hit);
        return;
    }
    const [x,y] = point(e).map((v,i) => (i ? 1-v : v+1)/2);
    if (abs(x-HEAD[0]) < .1 && y > HEAD[1] && y < .66) greet();
    else if (abs(x-CAT[0]) < .08 && y > CAT[1] && y < .72) greet('cat');
});

// The first good look at him gets a greeting. The scene loads a little earlier.
// A page that opens at About reports the desk twice at once, out of sight and then in sight: the last report counts.
let started = false;
new IntersectionObserver(seen => { visible = seen.at(-1).isIntersecting; run(); },{rootMargin:'80px'}).observe(figure);
const met = new IntersectionObserver(seen => { if (seen.at(-1).isIntersecting) { met.disconnect(); setTimeout(greet,500); } },{threshold:.7});
met.observe(figure);
const soon = new IntersectionObserver(seen => {
    if (!seen.at(-1).isIntersecting || started) return;
    started = true;
    soon.disconnect();
    if (forced === 'still' || !forced && navigator.connection?.saveData || !hardware({software:forced === 'webgl'})) return;
    const load = () => live().catch(error => console.warn('Keeping the workshop still',error));
    if ('requestIdleCallback' in window) requestIdleCallback(load,{timeout:1500}); else setTimeout(load,200);
},{rootMargin:'60% 0px'});
soon.observe(figure);
