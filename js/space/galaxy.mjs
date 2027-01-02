// The Star Map as a galaxy to explore: a traced black hole, spiral arms of real
// points and a world for each project. The visitor turns it, flies to a world,
// lights the worlds that share a technology, falls into the hole and comes out
// near a surprise project, or pilots a small ship. js/atlas.js opens it on a
// hardware GPU and keeps the 2D chart of planets.js for every other screen.
import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/controls/OrbitControls.js';
import { makeHole, LENS } from './hole.mjs';
import { makeGalaxy } from './stars.mjs';
import { makeWorlds } from './worlds.mjs';
import { makePilot, SCALE, WELL } from './pilot.mjs';
import { makeJump } from './jump.mjs';
import { makePainter, makeSkins, noiseBlock } from './surface.mjs';
import { makeOptics } from './optics.mjs';
import { makeRadar } from './radar.mjs';
import { makePace } from './pace.mjs';
import { postcard, hand } from './postcard.mjs';

const ICON = (path, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const LEFT = ICON('<path d="m11 3.5-5.5 5.5 5.5 5.5"/>'), RIGHT = ICON('<path d="m7 3.5 5.5 5.5-5.5 5.5"/>');
const MARKUP = `<div data-ui="stage"></div><nav data-ui="labels" class="ui" aria-label="Project worlds"></nav>
<header class="ui"><div class="who"><h2>Star Map</h2><div data-ui="bar" aria-hidden="true"></div><p data-ui="seen" role="status"></p></div>
<div data-ui="tools"><select data-ui="tech" class="btn" aria-label="Show worlds connected by a technology"></select>
<button data-ui="dive" class="btn" aria-keyshortcuts="J" title="Jump from the ship into the black hole and discover a project (J)">${ICON('<circle cx="9" cy="9" r="3.3"/><ellipse cx="9" cy="9" rx="8.2" ry="2.8" transform="rotate(-20 9 9)"/>')}Jump</button>
<button data-ui="fly" class="btn" title="Pilot a ship (P)">${ICON('<path d="M16 2 2 8l5.5 2.5L10 16z"/>')}Fly</button><button data-ui="leave" class="btn">Stop flying</button></div>
<div data-ui="frame"><button data-ui="photo" class="btn" type="button" title="Save this view as a picture" aria-label="Save this view as a picture">${ICON('<path d="M2 5.8h3.1l1.3-2h5.2l1.3 2H16v8.7H2z"/><circle cx="9" cy="9.9" r="2.7"/>')}</button><button data-ui="full" class="btn" aria-pressed="false" title="Full screen (F)">${ICON('<path class="grow" d="M2.5 6.5v-4h4M11.5 2.5h4v4M15.5 11.5v4h-4M6.5 15.5h-4v-4"/><path class="shrink" d="M6.5 2.5v4h-4M11.5 2.5v4h4M11.5 15.5v-4h4M6.5 15.5v-4h-4"/>')}<span>Full screen</span></button><span data-ui="exit"></span></div></header>
<div data-ui="facts" aria-hidden="true"></div><div data-ui="reticle"></div><div data-ui="hud" aria-hidden="true"><div class="dials"><p data-ui="time"><b></b><span>ship time</span></p><p data-ui="speed"><b>000</b><span>speed</span><i data-ui="gauge"></i></p></div><p data-ui="near"><b></b><span></span></p><div data-ui="marks"></div></div><p data-ui="alarm" role="status"></p><canvas data-ui="radar" aria-hidden="true"></canvas>
<div data-ui="pad"><div data-ui="stick"><i></i></div><button data-ui="slow" type="button">Brake</button><button data-ui="boost" type="button">Boost</button></div>
<button data-ui="land" class="btn" hidden></button><button data-ui="auto" class="btn" type="button" aria-keyshortcuts="T" hidden></button><button data-ui="skip" class="btn" type="button" hidden>Skip intro</button>
<section data-ui="eva" aria-label="Astronaut controls" hidden>
  <div class="dials" aria-hidden="true">
    <p data-ui="trajectory"></p><p><b data-ui="range"></b><span>from the core</span></p><p><b data-ui="velocity"></b><span>speed</span></p>
  </div>
  <div class="eva-controls">
    <p data-ui="jumpHelp" role="status"></p>
    <div data-ui="launchControls">
      <button type="button" data-ui="exterior" class="btn" aria-keyshortcuts="C">Outside</button>
      <button type="button" data-ui="push" class="btn" aria-keyshortcuts="Space"><span>Push off</span></button>
    </div>
    <div data-ui="jets" hidden>
      <button type="button" data-ui="camera" class="btn" aria-keyshortcuts="C" aria-pressed="false">Side view</button>
      <button type="button" data-ui="assist" class="btn" aria-keyshortcuts="G" aria-pressed="false" title="Fire the pack toward the black hole. Steer to cancel.">To core</button>
      <button type="button" data-ui="brake" class="btn" aria-keyshortcuts="S">Brake</button>
      <button type="button" data-ui="burn" class="btn" aria-keyshortcuts="W">Thrust</button>
    </div>
  </div>
  <button data-ui="skipJump" class="btn" type="button">Skip jump</button>
</section><p data-ui="coach" role="status" hidden></p><p data-ui="hint" class="ui"></p>
<section data-ui="panel" aria-live="polite"><img data-ui="shot" alt=""><p data-ui="topic"></p><h3 data-ui="name"></h3><p data-ui="sum"></p><div data-ui="stack"></div>
<div class="acts"><button type="button" data-ui="go" class="btn">Open project</button><a data-ui="study" class="btn" target="_blank" rel="noopener">Case study</a><a data-ui="live" class="btn" target="_blank" rel="noopener">Live demo</a><a data-ui="git" class="btn" target="_blank" rel="noopener">GitHub</a></div>
<div class="move"><button data-ui="back" class="btn">Back to galaxy</button><button data-ui="prev" class="btn" aria-label="Previous world">${LEFT}</button><button data-ui="next" class="btn" aria-label="Next world">${RIGHT}</button></div></section>`;

export function createGalaxy({ map, projects, filters, seen, guided, viewer, paused, level, arrive, notify, drawn, lost, signal, neurons, start = 0 }) {
const root = document.createElement('div'); root.className = 'deep'; root.tabIndex = -1; root.innerHTML = MARKUP; map.querySelector('.map-shell').append(root);
let selected = start;
const $ = id => root.querySelector(`[data-ui=${id}]`), touch = matchMedia('(pointer:coarse)').matches;
const { lerp, clamp, smoothstep } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2, still = () => !!paused();
let calm = still();
const listen = (target, type, handler, options = {}) => target.addEventListener(type, handler, { ...options, signal });

/* ---------- stage ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
// Asking how each program came out stops the page until the graphics card has answered: only ?mapInspect asks.
renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('mapInspect');
// The quality this screen settled on the last time the map was open in this session, if it had to give any up.
let kept = null; try { kept = JSON.parse(sessionStorage.getItem('map:quality')); } catch { }
const keep = () => { try { sessionStorage.setItem('map:quality', JSON.stringify({ ratio, bloom: bloom.enabled })); } catch { } };
const sharp = Math.min(devicePixelRatio, touch ? 1.4 : 1.6), pace = makePace({ top: sharp, ratio: kept?.ratio >= .5 ? Math.min(sharp, kept.ratio) : sharp, glow: kept?.bloom !== false }); let ratio = pace.ratio; renderer.setPixelRatio(sharp); renderer.toneMapping = THREE.ACESFilmicToneMapping; $('stage').append(renderer.domElement); renderer.domElement.setAttribute('aria-hidden', 'true'); const el = renderer.domElement;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .05, 600);
const painter = makePainter(renderer), optics = makeOptics(renderer, painter, touch || devicePixelRatio >= 1.2 ? 2 : 4), bloom = optics.glow, lens = optics.lens; if (kept?.bloom === false) bloom.enabled = false;
const U = { t: { value: 0 }, px: { value: ratio }, birth: { value: calm ? 1 : 0 }, glow: { value: 0 }, mouse: { value: V() }, view: { value: new THREE.Vector2(1, 1) }, warp: { value: 0 }, run: { value: 0 }, party: { value: 0 }, hush: { value: 1 }, trace: { value: 1 }, fill: { value: .1 }, close: { value: 0 }, noise: { value: noiseBlock() } };
const galaxy = makeGalaxy(U, touch), hole = makeHole(U, touch), worlds = makeWorlds(projects, U, touch), list = worlds.list, bySlug = Object.fromEntries(list.map((w, i) => [w.p.slug, i]));
scene.add(galaxy.sky, galaxy.root, galaxy.comets, hole, worlds); camera.add(galaxy.warp); scene.add(camera);

/* ---------- constellations: worlds that share a technology ---------- */
const common = (a, b) => a.p.stack.filter(s => b.p.stack.includes(s)), SEG = 44, pairs = []; list.forEach((a, i) => list.forEach((b, j) => { if (j > i) { const s = common(a, b); if (s.length || a.p.types.includes('ai') && b.p.types.includes('ai')) pairs.push({ i, j, s, on: 0 }); } }));
const lp = new Float32Array(pairs.length * SEG * 6), la = new Float32Array(pairs.length * SEG * 4), lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('m', new THREE.BufferAttribute(la, 2));
const links = new THREE.LineSegments(lg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec2 m;varying vec2 k;${LENS}void main(){k=m;gl_Position=projectionMatrix*lens(modelViewMatrix*vec4(position,1.));}`, fragmentShader: 'uniform float t;varying vec2 k;void main(){float h=fract(t*.32)*1.3,d=h-k.x;gl_FragColor=vec4((vec3(.35,.72,1.)*.55+vec3(1.)*(d>0.?exp(-d*14.):0.)*2.)*k.y*smoothstep(0.,.06,k.x)*smoothstep(1.,.94,k.x),1.);}' })); links.frustumCulled = false; links.renderOrder = 7; scene.add(links);
let wired = false;
function wireUp(dt) {
  // With nothing to connect there is nothing to work out, upload or draw.
  if (!tech && !(hover >= 0 && mode === 'map') && !wired) { links.visible = false; return; } wired = false;
  const a = V(), b = V(), c = V(), q = V(), r = V(); pairs.forEach((p, n) => {
    const want = tech ? inFilter(list[p.i].p) && inFilter(list[p.j].p) : hover >= 0 && mode === 'map' ? p.s.length > 0 && (p.i === hover || p.j === hover) : false; p.on = lerp(p.on, want ? 1 : 0, calm ? 1 : 1 - Math.exp(-dt * 6)); const o = n * SEG * 2; if (p.on < .004) { la.fill(0, o * 2, (o + SEG * 2) * 2); return; } wired = true;
    a.copy(list[p.i].pos); b.copy(list[p.j].pos); c.addVectors(a, b).multiplyScalar(.5); c.y += a.distanceTo(b) * .24 + 1; const f = k => r.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(c, 2 * k * (1 - k)).addScaledVector(b, k * k);
    for (let s = 0; s < SEG; s++) for (let e = 0; e < 2; e++) { const k = (s + e) / SEG; q.copy(f(k)).toArray(lp, (o + s * 2 + e) * 3); la[(o + s * 2 + e) * 2] = k; la[(o + s * 2 + e) * 2 + 1] = p.on * (tech ? 1 : .35 + .25 * Math.min(3, p.s.length || 1)); }
  }); links.visible = !fall; lg.attributes.position.needsUpdate = lg.attributes.m.needsUpdate = true;
}

/* ---------- the ship, its flight and its instruments (pilot.mjs) ---------- */
const flyer = makePilot({ scene, camera, U, list, touch, $, hint: s => hint(s) });
// Build the detailed cabin only when the visitor first jumps.
let jumper;
function clearFall() {
  if (fall?.boarding || fall?.captured) flyer.end();
  if (fall) { origin = down = null; stick.set(0,0); keys.clear(); }
  fall = null;
  jumper?.hide();
  worlds.visible = galaxy.comets.visible = true;
  $('eva').hidden = true;
  clearJets();
  links.visible = true;
}
const sun = new THREE.PointLight('#ffd9a8', 900, 0, 1.7); scene.add(sun, new THREE.HemisphereLight('#7f9be0', '#1b1230', .7));

/* ---------- state ---------- */
const inFilter = p => !tech || filters.get(tech).includes(projects.indexOf(p));
let mode = 'map', here = -1, hover = -1, tech = '', T = 0, orbitRate = 1, flight = null, shift = 0, raise = 0, idle = 0, spin = 0, top = 84, W, H; const anchor = V(), v = V(), q = V();
const ctl = new OrbitControls(camera, el); Object.assign(ctl, { enableDamping: true, dampingFactor: .05, enablePan: false, rotateSpeed: .5, zoomSpeed: .6, minDistance: 9, maxDistance: 90, minPolarAngle: .12, maxPolarAngle: 1.52, autoRotate: !calm, autoRotateSpeed: .16 });
const homeAt = () => { const a = W / H, d = clamp(72 / Math.min(1.45, a), 46, 74), e = a > 1 ? .52 : .78; return V(Math.sin(.5) * Math.cos(e), Math.sin(e), Math.cos(.5) * Math.cos(e)).multiplyScalar(d); };
// On a wide screen, and on a low one, the panel of a project stands beside its world; on a narrow one, under it.
let sided = true;
function size() { const was = W / H; W = root.clientWidth || 1; H = root.clientHeight || 1; sided = W > 820 || W > 640 && H <= 470; if (dock) { depth = Math.max(0, Math.round(root.getBoundingClientRect().bottom - dock.getBoundingClientRect().top)); root.style.setProperty('--deck', depth + 'px'); } camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.setSize(W, H); optics.size(el.width, el.height); U.view.value.set(W, H); fit(); if (mode === 'map' && !flight && !intro && !size.done) camera.position.copy(homeAt()); const turned = size.done && Math.abs(W / H - was) > .05; size.done = true; dirty = 3; measure(); placeCoach(); if (turned && mode === 'map' && !flight && !fall && !intro && !touched) rehome(); }
// As many points as the screen can keep up with, drawn in a part of the picture.
function fit() { optics.share(ratio / sharp); U.px.value = ratio * H / 800; }
// A screen that changes shape (a phone turned on its side) gets the whole galaxy back in view, from the side it was seen from.
let touched = false; ctl.addEventListener('start', () => { touched = true; });
function rehome() { const h = homeAt(), d = h.length(), e = Math.asin(h.y / d), az = Math.atan2(camera.position.x, camera.position.z), to = V(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(d); fly(() => q.copy(to), () => v.set(0, 0, 0), { time: .9, warp: 0, arch: 0, soft: true, done() { ctl.target.set(0, 0, 0); ctl.enabled = true; ctl.update(); } }); }

const labels = list.map((w, i) => { const b = document.createElement('button'); b.textContent = w.p.name; b.dataset.note = w.p.topic; b.style.setProperty('--c', w.L.c[1]); b.onclick = e => { if (mode !== 'pilot') return visit(i, { tell: true }); autopilot(i); if (e.detail) root.focus({ preventScroll: true }); }; b.onpointerenter = b.onfocus = () => { hover = i; if (mode === 'pilot') stick.set(0, 0); wake(); }; b.onpointerleave = b.onblur = () => { hover = -1; wake(); }; $('labels').append(b); b.setAttribute('aria-label', w.p.name); return b; });
// Orbit's question bar stands on the foot of a guided map, and what it says above that (on a phone the bar keeps the room for it).
// How far the bar reaches up is measured, and galaxy.css reads it as --deck; the galaxy is centred in what is left.
const dock = guided && map.querySelector('.flight-deck'); let depth = 0; const deck = () => depth, spoken = () => guided && W > 820 ? 92 : 0;
// What each label measures, the side of its world it stands on, and how long it waits out of sight after changing sides.
const tags = labels.map(() => ({ w: 0, h: 0, slot: 0, wait: 0, on: false }));
function measure() { labels.forEach((b, i) => { tags[i].w = b.offsetWidth; tags[i].h = b.offsetHeight; }); top = (root.querySelector('header')?.offsetHeight || 80) + 4; }
document.fonts?.ready.then(() => { if (!gone) { measure(); dirty = 3; run(); } });
for (const [key, items] of filters) { const o = document.createElement('option'); o.value = key; o.textContent = key ? `${key} · ${items.length} ${items.length === 1 ? 'world' : 'worlds'}` : 'Built with'; $('tech').append(o); }
function setTech(key, tell = true) { wake(); skipIntro(); tech = filters.has(key) ? key : ''; $('tech').value = tech; if (tech) { selected = route()[0]; fresh = true; } if (tech && mode !== 'map') home(); hint(tech ? `${filters.get(tech).length} ${filters.get(tech).length === 1 ? 'world is' : 'worlds are'} built with ${tech === 'AI & ML' ? 'AI' : tech}` : ''); if (tell) notify('filter'); }
listen($('tech'), 'change', () => { setTech($('tech').value); $('tech').blur(); });
// The letter printed on the key where W sits on a QWERTY keyboard: Z on a French one. Either works.
let go = 'W'; navigator.keyboard?.getLayoutMap?.().then(m => { const k = m.get('KeyW'); if (/^[a-z]$/i.test(k || '')) go = k.toUpperCase(); if (!gone && mode === 'pilot') hint(''); }).catch(() => { });
const HOW = () => touch ? 'Stick steers, hold Boost to go fast' : `Mouse steers. [${go}] or hold click to thrust, [Shift] to boost, [S] to brake, [T] for autopilot`;
// Text with its keys drawn as keys: say(node, 'Hold [Space] to thrust').
const say = (node, text) => node.replaceChildren(...text.split(/(\[[^\]]+\])/).filter(Boolean).map(part => { if (part[0] !== '[') return part; const k = document.createElement('kbd'); k.textContent = part.slice(1, -1); return k; }));
let hintId; function hint(s) { clearTimeout(hintId); say($('hint'), s || (mode === 'pilot' ? HOW() : touch ? 'Drag to turn, pinch to zoom, tap a world' : 'Drag to turn, scroll to zoom, pick a world. [P] to fly, [J] to jump')); if (s) hintId = setTimeout(() => hint(''), 6000); }
const view = () => mode === 'hole' ? 'hole' : here >= 0 ? 'planet' : 'system';
// Controls that a mode hides hand the keyboard focus on.
const setMode = m => { const from = document.activeElement, was = mode; mode = m; root.dataset.mode = m; measure(); if (was !== m && (was === 'pilot' || m === 'pilot')) hint(''); map.dataset.view = view(); if (from === document.body || $('labels').contains(from) && m !== 'map' || $('panel').contains(from) && m !== 'world' && m !== 'travel' || root.contains(from) && !from.getClientRects().length) (m === 'world' ? $('go') : root).focus({ preventScroll: true }); };
// One small mark for each world, in the order of their orbits. It takes the colour of its world once that has been explored.
const beads = list.map((w, i) => i).sort((a, b) => list[a].L.orbit - list[b].L.orbit).map(i => { const b = document.createElement('i'); b.style.setProperty('--c', list[i].L.c[1]); $('bar').append(b); return [i, b]; });
function count() { $('seen').textContent = seen.size ? `${seen.size} of ${list.length} worlds explored` : `${list.length} worlds to explore`; for (const [i, b] of beads) b.classList.toggle('on', seen.has(i)); }
count();

/* ---------- opening: out of the dark, the hole lights, then the worlds one by one ---------- */
let intro = null, coachId, novice = false; try { novice = !guided && !localStorage.getItem('map:flown'); } catch { }
const inner = list.map((_, i) => i).sort((a, b) => list[a].L.orbit - list[b].L.orbit), turn = list.map((_, i) => inner.indexOf(i));
function openIntro() {
  let quick = false; try { quick = !!sessionStorage.getItem('map:opened'); } catch { }
  intro = { t: 0, rate: 1, quick, len: quick ? 2.4 : 5.6, far: quick ? 1.3 : 2, swing: quick ? .35 : .95, lit: quick ? .1 : .9, first: quick ? .5 : 2.3, gap: quick ? .1 : .24 };
  list.forEach(w => { w.rise = 0; }); U.hush.value = 0; U.birth.value = 0; ctl.enabled = false; root.classList.add('opening'); $('skip').hidden = false;
}
// A key, a tap or the button runs the rest of it at once; a command ends it where it stands.
function skipIntro() { if (intro) intro.rate = 8; }
function endIntro() {
  if (!intro) return; intro = null; list.forEach(w => { w.rise = 1; }); U.hush.value = 1; ctl.enabled = !flight && !fall && mode !== 'pilot'; ctl.target.set(0, 0, 0); root.classList.remove('opening'); const b = $('skip'), held = document.activeElement === b; b.hidden = true; if (held) root.focus({ preventScroll: true });
  try { sessionStorage.setItem('map:opened', '1'); } catch { } invite();
}
function playIntro(dt) {
  const o = intro; o.t += dt * o.rate; const x = clamp(o.t / o.len, 0, 1), e = 1 - (1 - x) ** 3, at = homeAt();
  camera.position.copy(at).applyAxisAngle(UP, -(1 - e) * o.swing).multiplyScalar(lerp(o.far, 1, e)); camera.position.y *= lerp(.3, 1, e); camera.lookAt(0, 0, 0);
  U.hush.value = smoothstep(o.t, o.lit, o.lit + 1.3); U.birth.value = clamp((o.t - .3) / (o.quick ? 1.8 : 3.6), 0, 1);
  list.forEach((w, i) => { w.rise = clamp((o.t - o.first - turn[i] * o.gap) / .7, 0, 1); });
  if (x === 1) { endIntro(); ctl.update(); } return 1 - smoothstep(o.t, 0, o.quick ? .5 : 1.2);
}
// The first time, Fly is pointed out until the visitor has flown.
function invite() { if (!novice || mode !== 'map' || intro) return; root.classList.add('invite'); const c = $('coach'); c.textContent = touch ? 'New: tap Fly to pilot a ship' : 'New: press P or Fly to pilot a ship'; c.hidden = false; placeCoach(); clearTimeout(coachId); coachId = setTimeout(() => { c.hidden = true; }, 12000); }
// The note stays on the screen, and its tip points at the button.
function placeCoach() { const c = $('coach'); if (c.hidden) return; const r = $('fly').getBoundingClientRect(), o = root.getBoundingClientRect(), x = r.left + r.width / 2 - o.left, half = c.offsetWidth / 2 + 12, at = clamp(x, half, Math.max(half, W - half)); c.style.left = at + 'px'; c.style.top = r.bottom - o.top + 12 + 'px'; c.style.setProperty('--tip', x - at + 'px'); }
function flown() { if (!novice) return; novice = false; root.classList.remove('invite'); $('coach').hidden = true; clearTimeout(coachId); try { localStorage.setItem('map:flown', '1'); } catch { } }
$('skip').onclick = skipIntro;

/* ---------- travel ---------- */
// A path from the current view to a moving goal, arched away from the hole, with a warp in the middle.
function fly(goal, look, { time = 2.3, warp = 1, arch = .22, done, landing = false, soft = false } = {}) {
  wake(); endIntro();
  // What is left of a drag is spent before the flight, so it cannot nudge the view on arrival.
  if (!flight && ctl.enabled) { ctl.enableDamping = false; ctl.update(); ctl.enableDamping = !calm; }
  const p0 = camera.position.clone(), q0 = camera.quaternion.clone(); flight = { k: 0, time: calm ? .01 : time, p0, q0, goal, look, warp: calm ? 0 : warp, arch, done, landing, soft }; ctl.enabled = false;
}
// Where a path comes too near the hole or a world, its middle is pushed away from there, until all of it is clear. A path that starts or
// ends near the hole is asked for no more room than its ends have.
const along = (a, m, b, k) => v.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(m, 2 * k * (1 - k)).addScaledVector(b, k * k);
function bend(a, m, b) {
  const clear = Math.min(9, a.length() - .4, b.length() - .4);
  for (let n = 0; n < 24; n++) {
    let worst = 0, at = null, k = 0; const near = (need, from, i) => { if (need > worst) worst = need, at = from, k = i / 24; };
    for (let i = 1; i < 24; i++) { near(clear - along(a, m, b, i / 24).length(), centre, i); for (const w of list) near(w.r * 1.3 + .5 - v.distanceTo(w.pos), w.pos, i); }
    if (!at) return; along(a, m, b, k).sub(at); v.y += .2; m.addScaledVector(v.normalize(), (worst + .3) / Math.max(.3, 2 * k * (1 - k)));
  }
}
// How much room a view of a world has, from a place beside it: out of the glare of the hole's disk, and neither inside another world nor
// behind one.
function roomFrom(w, at) { let free = Math.min(9, v.copy(at).add(w.pos).length() - 8); for (const other of list) if (other !== w) for (const k of [1, .7, .45]) free = Math.min(free, v.copy(at).multiplyScalar(k).add(w.pos).distanceTo(other.pos) - other.r * (other.L.ring ? 1.3 : 1)); return free; }
// Where the camera stands to look at a world: a little sunward, on the side it comes from, unless a neighbour is in the way there.
function standFor(w) {
  const o = w.pos.clone().normalize(), s = V(-o.z, 0, o.x), far = w.r * (sided ? 4.3 : 5.6); if (s.dot(camera.position.clone().sub(w.pos)) < 0) s.negate();
  let best = null, room = -1e9; for (const [side, lift] of [[1, 1.25], [-1, 1.25], [.9, 2.6], [-.9, 2.6]]) {
    const at = s.clone().multiplyScalar(far * side).addScaledVector(o, -w.r * 1.9).add(V(0, w.r * lift, 0)), free = roomFrom(w, at); if (free > room) room = free, best = at; if (room > .7) break;
  }
  return best;
}
// During a stay the camera turns slowly round the world, and swings back before a neighbour comes too near or in front.
let swing = 1, glance = 0; const beside = V();
function sway(dt) {
  if ((glance -= dt) > 0) return; glance = .5; const w = list[here], ahead = way => roomFrom(w, beside.copy(camera.position).sub(w.pos).applyAxisAngle(UP, -.3 * way)), on = ahead(swing);
  if (on < .7 && ahead(-swing) > on + .3) swing = -swing;
}
function visit(i, how = {}) {
  const w = list[i]; endIntro(); const off = standFor(w); here = selected = i; worlds.focus(touch ? -1 : i); fresh = false; flyer.clearPuff(); if (!how.landing) flyer.depart(); $('land').hidden = true; clearFall(); hover = -1; if (tech && !inFilter(w.p)) { tech = ''; $('tech').value = ''; } setMode('travel'); present(w); if (how.tell) notify('select');
  fly(() => q.copy(w.pos).add(off), () => w.pos, { time: how.time || clamp(camera.position.distanceTo(w.pos) * .055 + 1, 1.5, 2.8), warp: how.warp ?? 1, arch: how.arch ?? .16, landing: !!how.landing, done() { setMode('world'); anchor.copy(w.pos); ctl.target.copy(w.pos); ctl.minDistance = w.r * 1.9; ctl.maxDistance = w.r * 11; ctl.enabled = true; ctl.update(); const first = !seen.has(i); seen.add(i); count(); if (first && seen.size === list.length) party(); if (how.landing) { flyer.touchdown(); launch(); } } });
}
function home() { skipIntro(); if (mode === 'map' && !flight && !fall) return; clearFall(); here = -1; flyer.clearPuff(); flyer.depart(); $('land').hidden = true; $('panel').classList.remove('on'); setMode('map'); const at = homeAt(); fly(() => q.copy(at), () => v.set(0, 0, 0), { time: 2.3, warp: .4, soft: true, done() { ctl.target.set(0, 0, 0); ctl.minDistance = 9; ctl.maxDistance = 90; ctl.enabled = true; ctl.update(); touched = false; invite(); } }); }
function present(w) {
  $('panel').style.setProperty('--c', w.L.c[1]); $('panel').style.setProperty('--l', w.L.c[2]); $('shot').src = w.p.preview; $('shot').alt = `${w.p.name} screenshot`; $('topic').textContent = w.p.topic; $('name').textContent = w.p.name; $('sum').textContent = w.p.summary;
  $('stack').replaceChildren(...w.p.stack.map(s => { const n = projects.filter(p => p.stack.includes(s)).length, b = document.createElement(n > 1 ? 'button' : 'span'); b.textContent = s; if (n > 1) { b.title = `Show the ${n} worlds built with ${s}`; b.onclick = () => setTech(s); } return b; }));
  for (const [key, href] of [['study', w.p.href], ['git', w.p.github], ['live', w.p.live]]) { $(key).hidden = !href; if (href) $(key).href = href; } $('panel').classList.add('on');
}
const route = () => filters.get(tech);
let fresh = true; // the selected world has not been shown yet: step to it, not past it
function step(d, tell = true) { const ids = route(), at = ids.indexOf(selected); visit(fresh && at >= 0 && d > 0 ? selected : ids[(at + d + ids.length) % ids.length], { tell }); }
// The side of the hole with no world standing in front of it.
function clearView(d) {
  let best = -1, at = V(); for (let i = 0; i < 24; i++) { const a = i * TAU / 24, p = V(Math.sin(a), .22, Math.cos(a)).setLength(d); let room = 1e9; for (const w of list) { const along = clamp(w.pos.dot(p) / (d * d), 0, 1.15); if (w.pos.dot(p) > 0) room = Math.min(room, w.pos.distanceTo(v.copy(p).multiplyScalar(along)) - w.r * (w.L.ring ? 2 : 1)); } if (room > best) best = room, at.copy(p); }
  return at;
}
// A close look at the hole, turning with a drag.
function gaze(tell = true) { clearFall(); endIntro(); here = -1; flyer.clearPuff(); flyer.depart(); $('panel').classList.remove('on'); $('land').hidden = true; setMode('hole'); const at = clearView(W / H < 1 ? 26 : 17); fly(() => q.copy(at), () => v.set(0, 0, 0), { time: 2.2, warp: .5, done() { ctl.target.set(0, 0, 0); ctl.minDistance = 8; ctl.maxDistance = 40; ctl.enabled = true; ctl.update(); } }); hint('Drag to change the angle, or press Jump'); if (tell) notify('select'); }
// A deliberate jump takes the visitor through the ship's airlock. Crossing
// the horizon while piloting keeps the continuous view from the moving ship.
let fall = null;
function plunge(captured = false) {
  if (fall || leaving) return;
  endIntro(); notify('jump');
  const rest = list.map((_, i) => i).filter(i => !seen.has(i) && i !== here);
  const pool = rest.length ? rest : list.map((_, i) => i).filter(i => i !== here);
  const to = pool[Math.floor(Math.random() * pool.length)];
  $('panel').classList.remove('on'); $('land').hidden = true;
  // Fly brings the camera to the real hatch before the cut to its interior.
  const boarding = mode === 'pilot' && !flyer.state.launching && !calm && !captured;
  flyer.clearPuff(); flyer.release();
  if (boarding) flyer.hud(null); else if (captured && !calm) flyer.swallow(0); else flyer.end();
  here = -1; hover = -1;
  origin = down = null; holding = false; stick.set(0, 0); U.mouse.value.z = 0;
  if (calm) return visit(to, { tell: true });
  flight = null; ctl.enabled = false;
  setMode('fall'); root.focus({ preventScroll: true }); wake();
  const p = camera.position;
  fall = { t: boarding ? -.8 : 0, boarding, p0: p.clone(), k: 0, r: p.length(), a: Math.atan2(p.z, p.x), e: Math.asin(clamp(p.y / p.length(), -1, 1)), q0: camera.quaternion.clone(), to, captured };
  if (!captured) {
    jumper ??= makeJump({scene,camera,flyer,list});
    jumper.start(boarding);
    keys.clear(); clearJets();
    $('eva').hidden = false;
    $('launchControls').hidden = false;
    $('exterior').textContent = 'Outside';
    $('jets').hidden = true;
    $('camera').setAttribute('aria-pressed','false');
    $('camera').textContent = 'Side view';
    say($('jumpHelp'), touch ? 'Hold and release to jump' : 'Hold [Space] or Push off, then release');
    links.visible = false;
    readSuit();
    U.hush.value = U.birth.value = 1;
    $('dive').classList.remove('hot');
    U.warp.value = shift = 0;
    el.style.cursor = '';
  }
}
function emerge(skip = false) {
  if (!fall) return;
  const i = fall.to, w = list[i], refocus = $('eva').contains(document.activeElement);
  clearFall();
  if (refocus) root.focus({ preventScroll: true });
  camera.position.copy(w.pos).add(V(8, 5, -9).applyAxisAngle(UP, i));
  camera.lookAt(w.pos); birthFlash = skip || calm ? 0 : .72;
  hint(`The hole let you out near ${w.p.name}`);
  visit(i, { time: skip ? .01 : 2, arch: 0, warp: skip ? 0 : .8, tell: true });
}
$('skipJump').onclick = () => emerge(true);
const jetInput = { boost:false, brake:false };
function clearJets() {
  jetInput.boost = jetInput.brake = false;
  for (const id of ['push','burn','brake']) $(id).classList.remove('held');
  jumper?.cancelHold();
}
function viewSuit() {
  if (!jumper || jumper.state.stage === 'off') return;
  jumper.changeView();
  syncView();
}
function syncView() {
  $('exterior').textContent = jumper.state.side ? 'Inside' : 'Outside';
  $('camera').setAttribute('aria-pressed',String(jumper.state.side));
  $('camera').textContent = jumper.state.side ? 'Chase view' : 'Side view';
}
// After a mouse click Space should launch the suit. Keep focus on the
// button for keyboard activation so tab navigation remains predictable.
$('camera').onclick = $('exterior').onclick = e => {
  viewSuit();
  if (e.detail) root.focus({preventScroll:true});
};
function guideSuit() {
  if (jumper?.state.stage !== 'space') return;
  jumper.homeBurn();
  syncView();
}
$('assist').onclick = e => {
  guideSuit();
  if (e.detail) root.focus({preventScroll:true});
};
for (const id of ['push','brake','burn']) {
  const button = $(id);
  const toggle = (on, cancel = false) => {
    button.classList.toggle('held', on);
    if (id === 'push') {
      if (cancel) jumper?.cancelHold();
      else if (on) jumper?.press();
      else jumper?.release();
    } else jetInput[id === 'burn' ? 'boost' : id] = on;
  };
  let pointer = null;
  listen(button,'pointerdown', e => {
    if (pointer !== null || e.button !== 0 || button.closest('[hidden]')) return;
    e.preventDefault(); pointer = e.pointerId;
    try { button.setPointerCapture(pointer); } catch { }
    toggle(true);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) listen(button,type,e=>{
    if (pointer !== e.pointerId) return;
    pointer = null; toggle(false,type !== 'pointerup');
  });
  listen(button,'contextmenu',e=>e.preventDefault());
  listen(button,'keydown',e=>{
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) toggle(true); }
  });
  listen(button,'keyup',e=>{ if (e.key === ' ' || e.key === 'Enter') toggle(false); });
  const reset = () => { pointer = null; toggle(false,true); };
  listen(button,'blur',reset);
  listen(window,'blur',reset);
  listen(document,'visibilitychange',reset);
  listen(button,'click',e=>{
    if (!e.detail && !pointer && id === 'push') { toggle(true); toggle(false); }
  });
}
function readSuit() {
  const {suit,stage,thrust,charge,assist} = jumper.state, flying = stage === 'space';
  if (flying && $('jets').hidden) {
    if ($('launchControls').contains(document.activeElement)) root.focus({preventScroll:true});
    $('launchControls').hidden = true; $('jets').hidden = false;
    say($('jumpHelp'), touch ? 'Drag to steer' : `Arrows or drag to steer, [${go}] thrust, [S] brake, [C] camera, [G] to core`);
  }
  if (!flying) $('push').style.setProperty('--charge',charge.toFixed(3));
  if ($('assist').getAttribute('aria-pressed') !== String(assist))
    $('assist').setAttribute('aria-pressed',String(assist));
  const status = flying ? (assist ? 'To core' : thrust > .02 ? 'Firing jets' : suit.path()) : 'Airlock';
  if ($('trajectory').textContent !== status) $('trajectory').textContent = status;
  // The same scale as in the ship.
  const speed = String(Math.round(suit.velocity.length() * 10)).padStart(3,'0'), range = `${suit.position.length().toFixed(1)} u`;
  if ($('velocity').textContent !== speed) $('velocity').textContent = speed;
  if ($('range').textContent !== range) $('range').textContent = range;
}
function chase(f, dt) {
  const t = f.t;
  if (f.boarding) {
    if (t < 0) {
      // The ship flies small beside the worlds; its airlock is built to the astronaut's size, so it grows as the camera closes in.
      const hull = flyer.ship, move = smoothstep(t, -.8, 0);
      hull.scale.setScalar(lerp(SCALE, 1, move));
      camera.position.copy(f.p0).lerp(v.set(0,.006,.61).applyQuaternion(hull.quaternion).add(hull.position), move);
      camera.quaternion.slerpQuaternions(f.q0,hull.quaternion,move);
      return { fov: 44, warp: 0, dark: smoothstep(t,-.32,0) };
    }
    flyer.end();
    f.boarding = false;
  }
  const key = name => Number(keys.has(name));
  const result = jumper.update(dt, {
    x: clamp(stick.x + key('arrowright') + key('d') - key('arrowleft') - key('a'), -1, 1),
    y: clamp(stick.y + key('arrowup') - key('arrowdown'), -1, 1),
    boost: jetInput.boost || key('w') || key('shift') || key(' '),
    brake: jetInput.brake || key('s')
  });
  if (!result.hit) { readSuit(); return result; }
  if (result.hit.type === 'world') visit(result.hit.index, {tell:true,warp:0,arch:0});
  else if (result.hit.type === 'escape') { home(); hint('You escaped the gravity well'); }
  else emerge();
  return {fov:42,warp:0,dark:0};
}
// The chart in the corner, from the pilot's seat and from the suit. The suit's way ahead is worked out anew eight times a second.
const radar = makeRadar($('radar'), list, WELL - 1.5); let ahead = null, stale = 0;
function chart(dt) {
  const suit = fall && !fall.captured && jumper?.state, on = suit ? !fall.boarding : mode === 'pilot' && !flyer.state.launching; $('radar').classList.toggle('on', !!on);
  if (!on) { ahead = null; return; }
  if (!suit) return radar({ at: flyer.nose.position, heading: flyer.nose.rotation.y, seen, target: flyer.state.course });
  if (suit.stage === 'space' && (!ahead || (stale += dt) > .125)) { ahead = suit.suit.foresee(); stale = 0; }
  radar({ at: suit.suit.position, heading: suit.heading, seen, path: ahead?.points, end: ahead?.end });
}
function party() { U.party.value = 1; U.glow.value = .001; hint(`You explored all ${list.length} worlds. The core is celebrating.`); }

/* ---------- pilot ---------- */
const keys = new Set(), stick = new THREE.Vector2(), bias = new THREE.Vector2(); let near = -1, holding = false, armed = false, lastAt = [0, 0], airtime = 0, nudge = 0;
function pilot() {
  if (mode === 'pilot') { home(); return notify('home'); } endIntro(); flown(); $('panel').classList.remove('on'); here = -1; tech = ''; $('tech').value = ''; clearFall(); flight = null; flyer.clearPuff(); worlds.focus(-1); setMode('pilot'); notify('fly'); ctl.enabled = false; stick.set(0, 0); keys.clear(); armed = false; holding = false; flyer.release(); airtime = 0; root.classList.remove('settled');
  flyer.begin(calm); root.focus({ preventScroll: true }); hint(calm ? '' : 'Engines starting');
}
function flyShip(dt) {
  const kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0), ky = (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0), f = flyer.pad, st = flyer.state;
  const input = { x: clamp(stick.x + kx * .7 + f.x, -1, 1), y: clamp(stick.y + ky * .6 + f.y, -1, 1), thrust: keys.has('w') || keys.has(' ') || holding, boost: keys.has('shift') || f.boost, brake: keys.has('s') || f.brake };
  // Any hand on the controls takes the ship back from the autopilot. A mouse that only rests off centre does not.
  if (st.course >= 0 && (kx || ky || f.x || f.y || input.thrust || input.boost || input.brake || nudge > 90)) { flyer.plot(-1); if (stick.lengthSq()) rebase(); hint('You have the ship'); }
  if (st.course >= 0) nudge = Math.max(0, nudge - dt * 60);
  const out = flyer.step(dt, input, calm);
  if (st.arrived >= 0) { hint(`Beside ${list[st.arrived].p.name}. ${touch ? 'Tap Land' : 'Press Enter to land'}`); st.arrived = -1; rebase(); }
  // The way down is offered once the ship is the visitor's to land.
  near = st.near; const close = st.close && st.course < 0, b = $('land'); b.hidden = !close; root.classList.toggle('landable', close); const say = close ? `Land on ${list[near].p.name}` : ''; if (close && b.textContent !== say) b.textContent = say; hover = st.course >= 0 ? st.course : close ? near : -1;
  // One button offers the next world to fly to by itself, and gives the ship back while it does.
  const a = $('auto'), next = st.course >= 0 ? st.course : nextWorld(), text = st.course >= 0 ? 'Autopilot on. Take over' : `Autopilot to ${list[next].p.name}`; a.hidden = st.launching; if (a.textContent !== text) a.textContent = text; a.classList.toggle('hot', st.course >= 0);
  $('reticle').style.setProperty('--x', (clamp(stick.x + f.x, -1, 1) * 26).toFixed(1) + 'px'); $('reticle').style.setProperty('--y', (-clamp(stick.y + f.y, -1, 1) * 26).toFixed(1) + 'px');
  // The controls are explained for a while, then leave the view to the flight.
  if (!st.launching && (airtime += dt) > 16) root.classList.add('settled');
  if (st.R < 2.1) plunge(true); return out;
}
// The nearest world still to see that the ship is not already beside; once all are seen, simply the nearest.
function nextWorld(skip = -1) { const at = flyer.nose.position, open = i => i !== skip && !(flyer.state.close && i === flyer.state.near), pool = list.map((_, i) => i).filter(open), rest = pool.filter(i => !seen.has(i)); return (rest.length ? rest : pool).reduce((a, i) => at.distanceTo(list[i].pos) < at.distanceTo(list[a].pos) ? i : a, (rest.length ? rest : pool)[0]); }
function autopilot(i = nextWorld()) { if (mode !== 'pilot' || flyer.state.launching) return; nudge = 0; stick.set(0, 0); flyer.plot(i); hint(`Autopilot to ${list[i].p.name}`); }
$('auto').onclick = e => { if (flyer.state.course >= 0) { flyer.plot(-1); rebase(); hint('You have the ship'); } else autopilot(); if (e.detail) root.focus({ preventScroll: true }); };
const q4 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), roll = new THREE.Quaternion();
// Down to the ground: the ship comes in on a curve, flares and touches down, and its project opens.
const land = () => { if (mode !== 'pilot' || near < 0 || !flyer.state.close) return; $('land').hidden = true; const i = near; flyer.approach(list[i], standFor(list[i]).normalize()); visit(i, { warp: 0, time: 2.8, arch: .08, tell: true, landing: true }); }; $('land').onclick = land;
flyer.bind(listen);

/* ---------- full screen, buttons, keys ---------- */
// The map opens on the whole screen (js/map.js asks for it in the click). The button leaves it, or asks for
// the stage alone: only then, with nothing but the map on the screen, does the interface fade when left alone.
const isFull = () => !!document.fullscreenElement, immersed = () => document.fullscreenElement === root;
async function full() { if (guided) return; try { if (document.fullscreenElement) await document.exitFullscreen(); else await root.requestFullscreen({ navigationUI: 'hide' }); } catch { hint('Full screen is not available in this browser'); } mark(); }
function mark() { root.classList.toggle('full', isFull()); $('full').setAttribute('aria-pressed', isFull()); $('full').querySelector('span').textContent = isFull() ? 'Exit full screen' : 'Full screen'; idle = 0; dirty = 3; }
listen(document, 'fullscreenchange', mark); setTimeout(() => { if (!gone) mark(); }); $('full').onclick = full; $('full').hidden = guided || !document.fullscreenEnabled;
// A picture to keep (postcard.mjs): the view is drawn once more, as sharp as this screen can show it, and read before the browser moves on.
let taking = false;
async function photo() {
  if (taking) return; taking = true;
  const world = mode === 'world' ? list[here] : null, title = world ? world.p.name : mode === 'hole' ? 'Event horizon' : 'Star Map';
  const file = (world ? 'star-map-' + world.p.slug : title.toLowerCase().replace(' ', '-')) + '.jpg', base = root.getBoundingClientRect(), was = ratio;
  const names = labels.filter(b => b.style.visibility === 'visible').map(b => { const r = b.getBoundingClientRect(); return { text: b.textContent, x: r.left + r.width / 2 - base.left, y: r.top + r.height / 2 - base.top, size: parseFloat(getComputedStyle(b).fontSize) * r.width / b.offsetWidth }; });
  // Without the panel beside it, a world stands in the middle.
  if (world) { camera.clearViewOffset(); camera.updateProjectionMatrix(); }
  ratio = sharp; fit(); paint();
  const picture = postcard(el, { title, names, tone: world ? world.L.c[1] : '#ffb45e', place: 'walidchyboub.com', note: $('seen').textContent, scale: el.width / W });
  ratio = was; fit(); if (!calm) birthFlash = .7; wake();
  try { if (await hand(await picture, file) === 'saved' && !gone) hint(`Saved as ${file}`); } catch { if (!gone) hint('This browser could not save the picture'); }
  taking = false;
}
$('photo').onclick = photo;
$('fly').onclick = pilot; $('dive').onclick = () => plunge(); $('back').onclick = $('leave').onclick = () => { home(); notify('home'); }; $('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('go').onclick = launch;
const wake = () => { idle = 0; root.classList.remove('quiet'); dirty = 3; run(); }; for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel']) listen(document, e, wake, { passive: true });
// Keys are read by where they sit as well as by what is printed on them, so W A S D fly on French and Arabic keyboards too.
const WASD = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' };
const keyOf = e => { const k = e.key.toLowerCase(), code = e.code || ''; return WASD[code] || (k.length === 1 && k > '~' && code.startsWith('Key') ? code[3].toLowerCase() : k); };
listen(document, 'keydown', e => {
  if (viewer?.open || document.querySelector('#consent[open]') ||
      e.target.closest?.('select,input,textarea,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = keyOf(e);
  if (k === 'j' && !fall) { if (!e.repeat) plunge(); return; }
  if (e.target.closest?.('button') && (k === 'enter' || k === ' ')) return;
  if (fall) {
    if (k.startsWith('arrow') || k === ' ') e.preventDefault();
    if (k === 'c' && !e.repeat) viewSuit();
    else if (k === 'g' && !e.repeat) guideSuit();
    else if ((k === ' ' || k === 'j') && jumper?.state.stage === 'deck') {
      if (!e.repeat) jumper.press();
    } else if (!e.repeat) keys.add(k);
    return;
  }
  keys.add(k);
  if (intro && !['tab','shift','p','f'].includes(k)) skipIntro();
  if (mode === 'pilot' && flyer.state.launching && k !== 'p') flyer.skip();
  if (k === 't' && mode === 'pilot' && !e.repeat) { autopilot(flyer.state.course >= 0 ? nextWorld(flyer.state.course) : undefined); return; }
  if (k === 'f') full();
  else if (k === 'p') pilot();
  else if (k === 'enter' && mode === 'pilot') { e.preventDefault(); land(); }
  else if (mode !== 'pilot' && (k === 'arrowright' || k === 'arrowleft')) {
    e.preventDefault(); step(k === 'arrowright' ? 1 : -1);
  } else if ((k === ' ' || k.startsWith('arrow')) && mode === 'pilot') e.preventDefault();
});
listen(document, 'keyup', e => {
  const k = keyOf(e);
  if (fall && (k === ' ' || k === 'j')) jumper?.release();
  keys.delete(k);
});
function clearInput() {
  keys.clear(); clearJets(); holding = false; origin = down = null; stick.set(0,0); flyer.release();
}
listen(window, 'blur', clearInput);
const ray = new THREE.Raycaster(), mp = new THREE.Vector2(); let down = null, origin = null;
const hit = e => { mp.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(mp, camera); const h = ray.intersectObjects(list.map(w => w.body), false)[0]; if (h) return h.object.userData.i; const d = ray.ray.distanceToPoint(v.set(0, 0, 0)); return d < 2.7 ? 'hole' : -1; };
// The stick and Boost appear for a thumb: on a touch screen, or from the first touch on any other.
if (touch) root.classList.add('thumbs'); listen(root, 'pointerdown', e => { if (e.pointerType === 'touch') root.classList.add('thumbs'); }, { capture: true, passive: true });
listen(el, 'pointerdown', e => { down = [e.clientX, e.clientY]; skipIntro(); if (fall) { origin = down; try { el.setPointerCapture(e.pointerId); } catch { } return; } if (mode === 'pilot') { if (flyer.state.launching) return flyer.skip(); origin = [e.clientX, e.clientY]; holding = true; try { el.setPointerCapture(e.pointerId); } catch { } } });
listen(el, 'wheel', skipIntro, { passive: true });
// The mouse steers from where it was when the ship was handed over, and settles on the centre of the screen as it moves.
function steer(e) {
  const ax = clamp((e.clientX / W - .5) * 2.4, -1, 1), ay = clamp((.5 - e.clientY / H) * 2.4, -1, 1);
  if (flyer.state.launching || !armed) { bias.set(ax, ay); armed = !flyer.state.launching; stick.set(0, 0); } else { bias.multiplyScalar(Math.max(0, 1 - Math.hypot(e.clientX - lastAt[0], e.clientY - lastAt[1]) / 260)); stick.set(clamp(ax - bias.x, -1, 1), clamp(ay - bias.y, -1, 1)); if (stick.length() < .04) stick.set(0, 0); }
  nudge += Math.hypot(e.clientX - lastAt[0], e.clientY - lastAt[1]); lastAt = [e.clientX, e.clientY];
}
// Steering starts again from wherever the mouse is now.
function rebase() { armed = false; nudge = 0; stick.set(0, 0); }
// Over a button or out of the window the mouse no longer steers: the ship holds its course instead of turning on.
listen(el, 'pointerleave', e => { if (mode === 'pilot' && e.pointerType === 'mouse' && !holding) { stick.set(0, 0); armed = false; } });
listen(el, 'pointermove', e => {
  if (fall) {
    if (origin) stick.set(clamp((e.clientX - origin[0]) / 95, -1, 1), clamp((origin[1] - e.clientY) / 95, -1, 1));
    return;
  }
  U.mouse.value.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2, e.pointerType === 'mouse' ? W / H : 0); if (mode === 'pilot') { if (e.pointerType === 'mouse') steer(e); else if (origin) stick.set(clamp((e.clientX - origin[0]) / 90, -1, 1), clamp((origin[1] - e.clientY) / 90, -1, 1)); return; } if (e.buttons || e.pointerType !== 'mouse' || (mode !== 'map' && mode !== 'hole')) return; const h = hit(e); hover = h === 'hole' ? -1 : h; $('dive').classList.toggle('hot', h === 'hole'); el.style.cursor = h !== -1 ? 'pointer' : ''; });
const lift = e => { holding = false; if (fall || e.pointerType !== 'mouse') stick.set(0, 0); origin = null; };
listen(el, 'pointercancel', lift);
listen(el, 'pointerup', e => { lift(e); if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || mode === 'pilot' || flight || fall || intro) return; const h = hit(e); if (h === 'hole') plunge(); else if (h >= 0 && h !== here) visit(h, { tell: true }); });

/* ---------- loop ---------- */
let built = false, ready = false, warm = 0, last = 0, dirty = 3, raf = 0, voice = 0, leaving = 0, gone = false;
// Where the instruments and controls of a flight stand on this screen, as left, top, right and bottom. Measured again when
// one of them changes, so that the names and the arrow keep clear of what is really there.
const PLACES = ['tools', 'frame', 'radar', 'time', 'speed', 'near', 'auto', 'land', 'hint', 'stick', 'slow', 'boost'].map($); let places = [], measured = '';
function taken() {
  const now = [W, H, mode, root.className, ...PLACES.slice(5, 9).map(n => n.hidden || n.firstChild?.textContent + n.childNodes.length)].join('|'); if (now === measured) return places; measured = now;
  const o = root.getBoundingClientRect(), mute = root.classList.contains('settled') || root.matches('.thumbs.landable');
  return places = [...PLACES.filter(n => !(mute && n === $('hint'))), ...dock ? [dock] : []].map(n => n.getBoundingClientRect()).filter(r => r.width).map(r => [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]);
}
// Whether a label with its middle at cx, cy lies over something: a world, with its ring or without, or the shadow of the hole.
const touches = (p, cx, cy, bw, bh, rx = p.rx, ry = p.ry) => (Math.max(Math.abs(p.x - cx) - bw, 0) / rx) ** 2 + (Math.max(Math.abs(p.y - cy) - bh, 0) / ry) ** 2 < 1.05;
// Where something stands on the screen and how far it reaches, sideways and up. A ring is a disk seen at an angle.
const tilt = V();
function spot(i, pos, r, hoop) {
  q.copy(pos).applyMatrix4(camera.matrixWorldInverse); const d = -q.z, scale = H / 2 / Math.tan(camera.fov * Math.PI / 360) / Math.max(d, .01), rad = r * scale; let rx = rad, ry = rad;
  if (hoop) { tilt.copy(hoop.n).transformDirection(camera.matrixWorldInverse); const R = rad * hoop.r * 1.04; rx = Math.max(rx, R * Math.sqrt(1 - Math.min(1, tilt.x * tilt.x))); ry = Math.max(ry, R * Math.sqrt(1 - Math.min(1, tilt.y * tilt.y))); }
  q.copy(pos).project(camera); return { i, d, x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, rad, rx, ry };
}
// The names keep clear of each other, of the worlds, of the hole and of the instruments. The one pointed at and the nearest choose a
// side first. A name with no free place may stand on a ring or on a world further off, never on a nearer world; failing that it waits
// out of sight.
const centre = V();
function names(dt) {
  const out = mode === 'pilot', show = U.birth.value > .7 && !flight && !fall && (mode === 'map' || out), roof = out ? 12 : top, floor = (out || guided ? 12 : 56) + deck(), far = camera.position.length();
  // What Orbit says has its place first, and in flight the ship, the instruments and the arrow on the rim.
  const placed = spoken() ? [[W / 2, H - deck() - spoken() / 2, Math.min(W * .46, 366), spoken() / 2]] : []; if (out) placed.push([W / 2, H * .62, W * .17, H * .13], ...taken().map(([x0, y0, x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + 8, (y1 - y0) / 2 + 6]), ...flyer.state.mark ? [flyer.state.mark] : []);
  const spots = list.map((w, i) => spot(i, w.pos, w.r, w.hoop)), solid = [...spots, spot(-1, centre, 2.7)];
  for (const o of spots.slice().sort((a, b) => (b.i === hover) - (a.i === hover) || a.d - b.d)) {
    const w = list[o.i], b = labels[o.i], g = tags[o.i], sc = clamp(38 / o.d, .86, 1.12), bw = g.w * sc / 2 + 3, bh = g.h * sc / 2 + 2, gx = Math.max(o.rad * 1.12, o.rx) + 5, gy = Math.max(o.rad * 1.12, o.ry) + 5; let at = null;
    // Out of sight behind the hole, or behind a nearer world.
    const cover = spots.some(p => p.d > 0 && p.d < o.d && Math.hypot(p.x - o.x, p.y - o.y) < p.rad - o.rad * .4) || v.copy(w.pos).sub(camera.position).normalize().cross(camera.position).length() < 2.8 && o.d > far;
    if (show && w.rise > .8 && o.d > 1 && !cover) {
      const mid = Math.abs(o.x - W / 2) < W / 2 ? clamp(o.x, 7 + bw, Math.max(7 + bw, W - 7 - bw)) : o.x, sides = [[mid, o.y + gy + bh], [mid, o.y - gy - bh], [o.x + gx + bw + 2, o.y], [o.x - gx - bw - 2, o.y]];
      for (let pass = 0; pass < 2 && !at; pass++) for (let n = 0; n < 4 && !at; n++) { const side = (g.slot + n) % 4, [cx, cy] = sides[side]; if (cx - bw < 6 || cx + bw > W - 6 || cy - bh < roof || cy + bh > H - floor || placed.some(r => Math.abs(r[0] - cx) < r[2] + bw && Math.abs(r[1] - cy) < r[3] + bh) || solid.some(p => p.i !== o.i && p.d > 1 && (pass ? (p.i < 0 || p.d < o.d) && touches(p, cx, cy, bw, bh, p.rad, p.rad) : touches(p, cx, cy, bw, bh)))) continue; at = [cx, cy, bw, bh, side]; }
    }
    if (at) { placed.push(at); if (at[4] !== g.slot && g.on && !calm) g.wait = .16; g.slot = at[4]; b.dataset.side = at[4]; b.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px) translate(-50%,-50%) scale(${sc.toFixed(3)})`; } g.wait = Math.max(0, g.wait - dt); g.on = !!at;
    const op = at && g.wait <= 0 ? (w.dim > .3 ? .28 : 1) : 0; b.style.opacity = op; b.style.visibility = op ? 'visible' : 'hidden'; b.classList.toggle('on', o.i === hover || (!!tech && inFilter(w.p))); b.classList.toggle('aim', o.i === hover); b.classList.toggle('seen', seen.has(o.i));
  }
}
/* ---------- what Orbit says of a world ---------- */
// The facts of the world on show come out beside it, each when Orbit names it: a line leaves the rim of the world, and the words open at
// its end. They stand on the four corners, and one that finds no room stays away.
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]], SVG = 'http://www.w3.org/2000/svg'; let told = null;
function tell(words, times) {
  $('facts').replaceChildren(); told = null; if (!words?.length || W <= 820 || here < 0) return;
  const sheet = document.createElementNS(SVG, 'svg'); $('facts').style.setProperty('--c', list[here].L.c[1]); $('facts').append(sheet);
  told = { i: here, times, last: -9, at: [], items: words.slice(0, 4).map((text, n) => {
    const ray = document.createElementNS(SVG, 'g'), path = document.createElementNS(SVG, 'path'), dot = document.createElementNS(SVG, 'circle'), note = document.createElement('span');
    path.setAttribute('pathLength', 1); dot.setAttribute('r', 2.5); ray.append(path, dot); sheet.append(ray); note.textContent = text; note.dataset.side = CORNERS[n][0]; $('facts').append(note); return { n, ray, path, dot, note, w: note.offsetWidth, on: false };
  }) };
}
// Whether a place on the screen lies on the ring of a world.
function onRing(w, x, y) {
  q.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(camera).sub(camera.position); const away = v.copy(w.pos).sub(camera.position).dot(w.hoop.n) / q.dot(w.hoop.n), d = q.multiplyScalar(away).add(camera.position).distanceTo(w.pos) / w.r;
  return away > 0 && d > 1.3 && d < w.hoop.r + .05;
}
// The ways a line can lean, and how far it goes: near the rim, further, or out beyond a ring. The first that leaves the words clear of the
// ring is taken, or else the last with room for them: between the edge of the screen and the panel, below the title, above what Orbit
// says and beside the world. On a ring they get a shade of their own.
const LEANS = [[.7, 1], [1, 1], [.45, 1], [1.25, 1], [1, 1.35], [.45, 1.35], [.7, 0]];
function place(f, w, o, { side, foot, edge, floor }) {
  const [sx, sy] = CORNERS[f.n]; let at = null, clear = false;
  for (const [lean, far] of f.lean ? [f.lean, ...LEANS] : LEANS) {
    const c = sx * Math.cos(lean), s = sy * Math.sin(lean), reach = far || !w.hoop ? (o.rad * 1.17 + 12) * (far || 1) : 1 / Math.hypot(c / o.rx, s / o.ry) + 16, x1 = o.x + c * reach, x2 = x1 + sx * 33, lo = Math.min(x2, x2 + sx * f.w), hi = lo + f.w;
    const y1 = clamp(o.y + s * reach, lo > side ? 36 : foot, floor);
    if (lo < 10 || hi > edge || Math.hypot(clamp(o.x, lo, hi) - o.x, Math.max(0, Math.abs(y1 - o.y) - 11)) < o.rad + 8) continue; at = [o.x + c * o.rad * 1.01, o.y + s * o.rad * 1.01, x1, y1, x2]; f.lean = [lean, far];
    clear = !w.hoop || ![0, .25, .5, .75, 1].some(k => onRing(w, lerp(lo, hi, k), y1 - 9) || onRing(w, lerp(lo, hi, k), y1 + 9)); if (clear) break;
  }
  f.note.classList.toggle('over', !clear); f.ray.style.visibility = f.note.style.visibility = at ? '' : 'hidden'; if (!at) return; const [x, y, x1, y1, x2] = at.map(n => +n.toFixed(1));
  f.path.setAttribute('d', `M${x} ${y}L${x1} ${y1}H${x2 - sx * 9}`); f.dot.setAttribute('cx', x); f.dot.setAttribute('cy', y); f.note.style.transform = `translate(${x2}px,${y1}px) translate(${sx < 0 ? '-100%' : '0'},-50%)`;
}
function facts() {
  if (!told) return; if (here !== told.i || mode !== 'world' && mode !== 'travel') return tell(); if (mode === 'travel') return;
  const w = list[here], o = spot(here, w.pos, w.r, w.hoop), at = [o.x, o.y, o.rad, W, H], moved = !told.at.length || at.some((n, i) => Math.abs(n - told.at[i]) > 1.5), now = told.times.clock();
  // What stands on the page is measured before anything is written, and only when a fact comes out or the world has moved.
  const due = told.items.filter(f => !f.on && (calm || now >= (told.times.at?.[f.n] ?? 1 + f.n * 1.4) && U.t.value - told.last > .3)).slice(0, calm ? 4 : 1); if (!due.length && !moved) return;
  const base = root.getBoundingClientRect(), title = root.querySelector('.who').getBoundingClientRect(), room = { side: title.right - base.left + 14, foot: title.bottom - base.top + 26, edge: $('panel').offsetLeft - 12, floor: H - deck() - spoken() - 14 };
  if (moved) { told.at = at; for (const f of told.items) if (f.on) place(f, w, o, room); }
  for (const f of due) {
    place(f, w, o, room);
    f.on = true; told.last = U.t.value; f.ray.classList.add('on'); f.note.classList.add('on', 'fresh'); setTimeout(() => f.note.classList.remove('fresh'), 1500);
  }
}
// Where on the page Orbit's light comes from: the world on show, or the hole.
function heart() { const r = root.getBoundingClientRect(), o = here >= 0 ? spot(here, list[here].pos, list[here].r) : spot(-1, centre, 2.7); return o.d > 0 && o.x > 0 && o.x < W && o.y > 0 && o.y < H ? [r.left + o.x, r.top + o.y + o.rad * .5] : [r.left + W / 2, r.top + H * .4]; }
// One step of the scene. Without draw it moves everything and paints nothing, which is how the tests run it.
function frame(dt, draw = true) {
  const k = r => calm ? 1 : 1 - Math.exp(-dt * r), live = calm ? 0 : dt; U.t.value += live; if (!intro) U.birth.value = calm ? 1 : Math.min(1, U.birth.value + dt / 3.6);
  // Orbit's voice, while it guides: the jets and the disk answer it.
  const loud = calm ? 0 : level?.() || 0; voice += (loud - voice) * k(loud > voice ? 18 : 6);
  orbitRate = lerp(orbitRate, calm ? 0 : mode === 'map' && hover < 0 ? 1 : mode === 'pilot' ? .35 / flyer.state.rate ** 2 : .12, k(3)); T += live * orbitRate; worlds.step(T, live); galaxy.root.rotation.y = -T * .006; if (U.glow.value > 0) { U.glow.value += dt / 5; if (U.glow.value >= 1) U.glow.value = 0; }
  if (sparks) { const x = sparks.material.uniforms.k; x.value += dt / 2.4; if (x.value >= 1) { scene.remove(sparks); sparks.geometry.dispose(); sparks.material.dispose(); sparks = null; } }
  let warp = 0, flash = 0, dark = 0, fov = 42;
  if (intro) dark = playIntro(dt);
  else if (flight) {
    const f = flight; f.k = Math.min(1, f.k + dt / f.time); const x = f.k, s = f.soft ? (x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2) : x < .5 ? 16 * x ** 5 : 1 - (2 - 2 * x) ** 5 / 2, end = f.goal().clone(), mid = V().addVectors(f.p0, end).multiplyScalar(.5), L = f.p0.distanceTo(end);
    // The way round is chosen once, so that it cannot change sides in the middle.
    if (!f.round) { const straight = mid.clone(); mid.y += L * f.arch; bend(f.p0, mid, end); f.round = mid.clone().sub(straight); } else mid.add(f.round);
    camera.position.copy(f.p0).multiplyScalar((1 - s) ** 2).addScaledVector(mid, 2 * s * (1 - s)).addScaledVector(end, s * s); m4.lookAt(camera.position, f.look(), UP); q4.setFromRotationMatrix(m4);
    // Passing close to what it looks at, the camera turns no faster than an eye would follow.
    const want = roll.slerpQuaternions(f.q0, q4, smoothstep(x, 0, .7)); if (f.time < .1) camera.quaternion.copy(want); else camera.quaternion.rotateTowards(want, dt * 5); warp = f.warp * Math.sin(clamp(x, 0, 1) * Math.PI) ** 3 * clamp(L / 22, .25, 1); fov += warp * 34;
    if (f.landing) flyer.descend(x, dt, calm);
    if (x === 1) { flight = null; spin = 0; f.done?.(); }
  } else if (fall && !fall.captured) {
    fall.t += dt;
    ({ fov, warp, dark } = chase(fall, dt));

  } else if (fall) {
    // Over the edge. The ship goes ahead and is gone; the camera follows it in on a spiral, then turns to look back,
    // and the whole galaxy closes into a circle of light above it before the dark.
    const f = fall; f.k = Math.min(1, f.k + dt / 4.2); const x = f.k; flyer.swallow(x * 4.2 || .001);
    const r = lerp(f.r, 1.14, 1 - (1 - x) ** 1.8), a = f.a + 3.2 * x ** 1.6, e = lerp(f.e, .2, x), back = smoothstep(x, .04, .44);
    camera.position.set(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    q.copy(camera.position).normalize(); v.set(-q.z, .12, q.x).normalize().multiplyScalar(Math.sin(back * 2.5)).addScaledVector(q, -Math.cos(back * 2.5)).multiplyScalar(4).add(camera.position); m4.lookAt(camera.position, v, UP); q4.setFromRotationMatrix(m4).multiply(roll.setFromAxisAngle(v.set(0, 0, 1), Math.sin(x * Math.PI) * .5)); camera.quaternion.slerpQuaternions(f.q0, q4, smoothstep(x, 0, .2)); fov += 44 * smoothstep(x, .2, .8); warp = smoothstep(x, .84, 1) * .7; dark = smoothstep(x, .9, .985);
    if (x === 1 || calm) { emerge(calm); dark = warp = 0; }
  } else if (mode === 'pilot') { const o = flyShip(dt); warp = o.warp; fov += o.fov; }
  else { if (here >= 0) { v.subVectors(list[here].pos, anchor); camera.position.add(v); ctl.target.add(v); anchor.copy(list[here].pos); sway(dt); } spin = lerp(spin, mode === 'world' ? .5 * swing : .16, k(1.4)); ctl.autoRotate = !calm && hover < 0; ctl.autoRotateSpeed = spin; ctl.minPolarAngle = .12; ctl.maxPolarAngle = mode === 'world' ? 2.7 : mode === 'hole' ? 2.6 : 1.52; ctl.update(dt); }
  // The light comes from the disk, not from the point in its middle: nearer than the disk it grows no stronger.
  sun.intensity = 900 * Math.min(1, camera.position.length() / 10) ** 1.7;
  flyer.tick(dt, calm);
  birthFlash = Math.max(0, birthFlash - dt * 1.3); flash = birthFlash ** 2; U.warp.value = lerp(U.warp.value, warp, k(9)); U.run.value += dt * (.15 + U.warp.value * 1.5); galaxy.warp.visible = U.warp.value > .01; lens.warp.value = U.warp.value; lens.flash.value = flash; lens.dark.value = dark;
  if (!flight && !fall && mode === 'map' && W / H < 1) fov += 6; if (leaving) { leaving = Math.min(1, leaving + dt / .55); fov -= 30 * leaving ** 2; lens.dark.value = leaving ** 3; } camera.fov = calm ? fov : lerp(camera.fov, fov, k(8)); shift = calm ? Number(here >= 0) : lerp(shift, mode === 'world' || (mode === 'travel' && here >= 0) ? 1 : 0, k(3)); raise = lerp(raise, mode === 'pilot' || mode === 'fall' ? 0 : (deck() + spoken()) * (sided ? .5 : .15), k(3)); sided ? camera.setViewOffset(W, H, W * .16 * shift, raise, W, H) : camera.setViewOffset(W, H, 0, H * .2 * shift + raise * (1 - shift), W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); hole.look(camera.position.length()); U.party.value = lerp(U.party.value, (seen.size === list.length ? .5 : 0) + voice * .9, k(seen.size === list.length && voice < .02 ? .5 : 9));
  galaxy.budget(ratio); galaxy.ink(calm ? 1 : dt);
  // The map, the ship and the suit show the same space: neither a flight nor a jump changes its light or its colours.
  const out = mode === 'pilot' || mode === 'fall'; U.fill.value = lerp(U.fill.value, mode === 'map' || out ? .16 : .022, k(3)); U.close.value = lerp(U.close.value, mode === 'map' ? 0 : 1, k(3));
  U.trace.value = lerp(U.trace.value, mode === 'map' ? 1 : out ? .5 : .18, k(3));
  galaxy.sky.position.copy(camera.position).multiplyScalar(.9);
  list.forEach((w, i) => { const m = tech ? inFilter(w.p) : true, kin = hover < 0 || mode !== 'map' || i === hover || common(w, list[hover]).length; w.lit = lerp(w.lit, i === hover ? (mode === 'pilot' ? .14 : 1) : tech && m ? .6 : 0, k(7)); w.dim = lerp(w.dim, !m ? .8 : !kin ? .45 : 0, k(6)); }); wireUp(dt);
  if (mode === 'pilot') flyer.hud({ W, H, seen, taken: taken() });
  chart(dt);
  names(dt);
  facts();
  idle += dt; if (immersed() && idle > 4 && mode !== 'pilot') root.classList.add('quiet'); if (draw) paint();
} let birthFlash = 0;
function paint() { worlds.grow(!intro); worlds.simplify(camera, H * ratio); optics.render(scene, camera); }
// One loop. Paused, it draws only what the visitor changes.
function tick(now) {
  raf = 0; if (gone || document.hidden || viewer?.open || document.querySelector('#consent[open]')) { last = 0; return; }
  const gap = last ? now - last : 16; last = now; calm = still(); ctl.enableDamping = !calm; if (calm) { endIntro(); flyer.skip(); if (fall) emerge(true); } frame(Math.min(.12, gap / 1000)); drawn?.(); drawn = null; root.classList.remove('waking');
  // What the frames say about this screen (pace.mjs) is kept for the session, so the map opens the next time as it ended.
  // The first moments are spent building programs and painting the worlds, and say nothing about this screen.
  // Nor does a frame a second, which is what a browser gives a window that is covered by another.
  if (warm < 24) { if (worlds.ready()) warm++; } else if (gap < 500 && !calm && pace.frame(gap)) { bloom.enabled = pace.glow; ratio = pace.ratio; fit(); dirty = 3; keep(); }
  if (leaving >= 1) { leaving = 0; lens.dark.value = 0; camera.fov = 42; last = 0; arrive?.(list[selected].p, selected); }
  dirty = Math.max(0, dirty - 1); if (!calm || dirty > 0) run();
}
function run() { if (!raf && !gone && built) raf = requestAnimationFrame(tick); }
// Into the world, then to its project.
function launch() { if (leaving) return; if (calm) return arrive?.(list[selected].p, selected); leaving = .001; run(); }
const resizer = new ResizeObserver(() => { size(); run(); }); resizer.observe(root); size();
// Sky, gas and the skins of the worlds are painted once, as sharp as this screen can show.
const room = Math.min(W, H) * sharp, skins = makeSkins(renderer, painter, room > 560 ? 1024 : room > 280 ? 512 : 256); worlds.dress(skins);
// The first picture waits for its programs, behind a ring of light where the hole will be, instead of stopping the page.
root.classList.add('waking'); optics.ready(scene, camera).then(() => { built = true; run(); });
const painted = Promise.all([galaxy.paint(renderer, painter, skins.width, () => !gone), skins.warm([4, ...list.map(w => w.L.kind)])]).then(() => { ready = true; dirty = 3; if (!gone) run(); });
listen(document, 'visibilitychange', () => { last = 0; dirty = 3; clearInput(); run(); }); if (viewer) listen(viewer, 'close', () => { last = 0; dirty = 3; run(); });
listen(el, 'webglcontextlost', e => { e.preventDefault(); if (!gone) lost(); });
// Orbit's neurons, handed over where they were on screen, scatter into the arms.
let sparks = null; if (neurons?.length && !calm) {
  const n = neurons.length, uv = new Float32Array(n * 3), to = new Float32Array(n * 3), tint = new Float32Array(n * 3), shade = new THREE.Color();
  neurons.forEach(([x, y, color], i) => { uv.set([x * 2 - 1, 1 - y * 2, i / n], i * 3); const a = i * 2.39996, d = 8 + 26 * Math.sqrt(i / n); to.set([Math.cos(a) * d, 0, Math.sin(a) * d], i * 3); shade.setStyle(color.startsWith('#') || color.startsWith('rgb') ? color : `rgb(${color})`).toArray(tint, i * 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(to, 3)); g.setAttribute('uv3', new THREE.BufferAttribute(uv, 3)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  sparks = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, k: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float k,px;attribute vec3 uv3,tint;varying vec3 c;void main(){float x=clamp(k*1.5-uv3.z*.5,0.,1.),e=x*x*(3.-2.*x);vec4 v=projectionMatrix*modelViewMatrix*vec4(position,1.);vec2 q=mix(uv3.xy,v.xy/max(v.w,.1),e);float a=e*(1.-e)*1.6;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;gl_Position=vec4(q,0.,1.);gl_PointSize=(5.-3.*e)*px;c=tint*(1.4-e)*(1.-smoothstep(.8,1.,x));}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*exp(-d*d*4.)*smoothstep(1.,.6,d),1.);}' })); sparks.frustumCulled = false; sparks.renderOrder = 20; scene.add(sparks);
}
setMode('map'); hint(''); mark();
// The opening plays when the map is opened by hand, with motion allowed; Orbit's journey has its own way in.
if (!calm && !guided && !neurons?.length) openIntro(); else invite();
run();
return {
  visit, home, step, gaze, plunge, pilot, land, setTech, launch, tell, heart, frame, camera, renderer, list, U, flyer, labels, skipIntro,
  painted, get ready() { return ready; }, get jumper() { return jumper?.state; }, get mode() { return mode; }, get selected() { return selected; }, get tech() { return tech; }, get seen() { return seen; }, get opening() { return !!intro; }, get flight() { return flight; }, get quality() { return { ratio, bloom: bloom.enabled }; },
  view, wake: () => { last = 0; dirty = 3; run(); },
  dispose() {
    gone = true; cancelAnimationFrame(raf); resizer.disconnect(); clearTimeout(hintId); clearTimeout(coachId); ctl.dispose(); if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); }); skins.dispose(); galaxy.dispose(); painter.dispose(); U.noise.value.dispose(); optics.dispose(); renderer.dispose(); renderer.forceContextLoss(); root.remove();
  }
};
}
