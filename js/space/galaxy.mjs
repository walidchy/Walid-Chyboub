// The Star Map as a galaxy to explore: a traced black hole, spiral arms of real
// points and a world for each project. The visitor turns it, flies to a world,
// lights the worlds that share a technology, falls into the hole and comes out
// near a surprise project, or pilots a small ship. js/atlas.js opens it on a
// hardware GPU and keeps the 2D chart of planets.js for every other screen.
import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/controls/OrbitControls.js';
import { EffectComposer } from '../vendor/three/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/postprocessing/RenderPass.js';
import { ShaderPass } from '../vendor/three/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../vendor/three/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/postprocessing/OutputPass.js';
import { makeHole, LENS } from './hole.mjs';
import { makeGalaxy } from './stars.mjs';
import { makeWorlds } from './worlds.mjs';

const MARKUP = `<div data-ui="stage"></div><nav data-ui="labels" class="ui" aria-label="Project worlds"></nav>
<header class="ui"><div class="who"><h2>Star Map</h2><p data-ui="seen" role="status"></p><div class="track"><div data-ui="bar"></div></div></div>
<select data-ui="tech" class="btn nav" aria-label="Show worlds connected by a technology"></select>
<button data-ui="dive" class="btn nav" title="Fall in and come out near a surprise project"><svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="9" r="3.4"/><ellipse cx="9" cy="9" rx="8.2" ry="2.8" transform="rotate(-20 9 9)"/></svg>Fall in</button>
<button data-ui="fly" class="btn" title="Pilot a ship (P)"><svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M16 2 2 8l5.500 2.500L10 16z"/></svg>Fly</button><button data-ui="leave" class="btn">Stop flying</button>
<button data-ui="full" class="btn ic" aria-pressed="false" title="Full screen (F)"><svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 6V2h4M12 2h4v4M16 12v4h-4M6 16H2v-4"/></svg><span>Full screen</span></button><span data-ui="exit"></span></header>
<div data-ui="reticle"></div><button data-ui="land" class="btn" hidden></button><p data-ui="hint" class="ui"></p>
<section data-ui="panel" aria-live="polite"><img data-ui="shot" alt=""><p data-ui="topic"></p><h3 data-ui="name"></h3><p data-ui="sum"></p><div data-ui="stack"></div>
<div class="acts"><button type="button" data-ui="go" class="btn">Open project</button><a data-ui="study" class="btn" target="_blank" rel="noopener">Case study</a><a data-ui="live" class="btn" target="_blank" rel="noopener">Live demo</a><a data-ui="git" class="btn" target="_blank" rel="noopener">GitHub</a></div>
<div class="move"><button data-ui="back" class="btn">Back to galaxy</button><button data-ui="prev" class="btn" aria-label="Previous world">←</button><button data-ui="next" class="btn" aria-label="Next world">→</button></div></section>`;

export function createGalaxy({ map, projects, filters, seen, guided, viewer, paused, level, arrive, notify, drawn, lost, signal, neurons, start = 0 }) {
const root = document.createElement('div'); root.className = 'deep'; root.tabIndex = -1; root.innerHTML = MARKUP; map.querySelector('.map-shell').append(root);
let selected = start;
const $ = id => root.querySelector(`[data-ui=${id}]`), touch = matchMedia('(pointer:coarse)').matches;
const { lerp, clamp, smoothstep } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2, still = () => !!paused();
let calm = still();
const listen = (target, type, handler, options = {}) => target.addEventListener(type, handler, { ...options, signal });

/* ---------- stage ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, touch ? 1.4 : 1.6); renderer.setPixelRatio(ratio); renderer.toneMapping = THREE.ACESFilmicToneMapping; $('stage').append(renderer.domElement); renderer.domElement.setAttribute('aria-hidden', 'true'); const el = renderer.domElement;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .05, 600);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: touch ? 2 : 4 }));
composer.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .26, .5, 1.); composer.addPass(bloom);
const lensPass = new ShaderPass({ uniforms: { tDiffuse: { value: null }, warp: { value: 0 }, flash: { value: 0 }, dark: { value: 0 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse;uniform float warp,flash,dark;varying vec2 q;void main(){vec2 d=q-.5;float r=dot(d,d);vec2 o=d*(r*.004+warp*.016);vec3 c=vec3(texture2D(tDiffuse,q-o).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q+o).b);c*=1.-smoothstep(.12,.62,r)*.75;c=mix(c,vec3(1.6,1.35,1.05),flash);gl_FragColor=vec4(c*(1.-dark),1.);}' }); composer.addPass(lensPass); composer.addPass(new OutputPass());
const U = { t: { value: 0 }, px: { value: ratio }, birth: { value: calm ? 1 : 0 }, glow: { value: 0 }, mouse: { value: V() }, view: { value: new THREE.Vector2(1, 1) }, warp: { value: 0 }, run: { value: 0 }, party: { value: 0 }, hush: { value: 1 } };
const galaxy = makeGalaxy(U, touch), hole = makeHole(U, touch), worlds = makeWorlds(projects, U), list = worlds.list, bySlug = Object.fromEntries(list.map((w, i) => [w.p.slug, i]));
scene.add(galaxy.sky, galaxy.root, galaxy.comets, hole, worlds); camera.add(galaxy.warp); scene.add(camera);

/* ---------- constellations: worlds that share a technology ---------- */
const common = (a, b) => a.p.stack.filter(s => b.p.stack.includes(s)), SEG = 44, pairs = []; list.forEach((a, i) => list.forEach((b, j) => { if (j > i) { const s = common(a, b); if (s.length || a.p.types.includes('ai') && b.p.types.includes('ai')) pairs.push({ i, j, s, on: 0 }); } }));
const lp = new Float32Array(pairs.length * SEG * 6), la = new Float32Array(pairs.length * SEG * 4), lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('m', new THREE.BufferAttribute(la, 2));
const links = new THREE.LineSegments(lg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec2 m;varying vec2 k;${LENS}void main(){k=m;gl_Position=projectionMatrix*lens(modelViewMatrix*vec4(position,1.));}`, fragmentShader: 'uniform float t;varying vec2 k;void main(){float h=fract(t*.32)*1.3,d=h-k.x;gl_FragColor=vec4((vec3(.35,.72,1.)*.55+vec3(1.)*(d>0.?exp(-d*14.):0.)*2.)*k.y*smoothstep(0.,.06,k.x)*smoothstep(1.,.94,k.x),1.);}' })); links.frustumCulled = false; links.renderOrder = 7; scene.add(links);
function wireUp(dt) {
  const a = V(), b = V(), c = V(), q = V(), r = V(); pairs.forEach((p, n) => {
    const want = tech ? inFilter(list[p.i].p) && inFilter(list[p.j].p) : hover >= 0 && mode === 'map' ? p.s.length > 0 && (p.i === hover || p.j === hover) : false; p.on = lerp(p.on, want ? 1 : 0, calm ? 1 : 1 - Math.exp(-dt * 6)); const o = n * SEG * 2; if (p.on < .004) { la.fill(0, o * 2, (o + SEG * 2) * 2); return; }
    a.copy(list[p.i].pos); b.copy(list[p.j].pos); c.addVectors(a, b).multiplyScalar(.5); c.y += a.distanceTo(b) * .24 + 1; const f = k => r.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(c, 2 * k * (1 - k)).addScaledVector(b, k * k);
    for (let s = 0; s < SEG; s++) for (let e = 0; e < 2; e++) { const k = (s + e) / SEG; q.copy(f(k)).toArray(lp, (o + s * 2 + e) * 3); la[(o + s * 2 + e) * 2] = k; la[(o + s * 2 + e) * 2 + 1] = p.on * (tech ? 1 : .35 + .25 * Math.min(3, p.s.length || 1)); }
  }); lg.attributes.position.needsUpdate = lg.attributes.m.needsUpdate = true;
}

/* ---------- a small ship ---------- */
const ship = new THREE.Group(); {
  const hull = new THREE.MeshStandardMaterial({ color: '#c9d6ee', metalness: .5, roughness: .35, flatShading: true }), dark = new THREE.MeshStandardMaterial({ color: '#23314f', metalness: .4, roughness: .5, flatShading: true }), tri = (pts, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); const x = new THREE.Mesh(g, m); m.side = THREE.DoubleSide; ship.add(x); };
  const n = [0, 0, -.62], t = [0, .13, .18], b = [0, -.06, .2]; for (const s of [-1, 1]) { const w = [s * .5, -.02, .34], r = [s * .13, .02, .22]; tri([n, t, r], hull); tri([n, r, w], hull); tri([n, w, b], dark); tri([r, w, b], dark); tri([t, r, b], dark); tri([[s * .13, .02, .3], [s * .2, .22, .4], [s * .13, .02, .08]], hull); }
  const fire = new THREE.Mesh(new THREE.ConeGeometry(.075, 1, 20, 1, true).rotateX(Math.PI / 2).translate(0, .03, .7), new THREE.ShaderMaterial({ uniforms: { ...U, push: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float k;uniform float push;void main(){vec3 p=position;k=clamp(p.z-.2,0.,1.);p.z=.2+k*(.15+push*1.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float t,push;varying float k;void main(){gl_FragColor=vec4(mix(vec3(1.4,1.6,2.),vec3(.1,.4,1.8),k)*pow(clamp(1.-k,0.,1.),1.5)*(.5+push)*(.85+.15*sin(t*60.)),1.);}' })); ship.add(fire); ship.fire = fire.material.uniforms.push;
  ship.add(new THREE.PointLight('#bcd3ff', 1.2, 4)); ship.children.at(-1).position.set(.4, 1, 1); ship.visible = false; scene.add(ship);
} const sun = new THREE.PointLight('#ffd9a8', 900, 0, 1.7); scene.add(sun, new THREE.HemisphereLight('#7f9be0', '#1b1230', .7));

/* ---------- state ---------- */
const inFilter = p => !tech || filters.get(tech).includes(projects.indexOf(p));
let mode = 'map', here = -1, hover = -1, tech = '', T = 0, orbitRate = 1, flight = null, shift = 0, idle = 0, W, H; const anchor = V(), v = V(), q = V();
const ctl = new OrbitControls(camera, el); Object.assign(ctl, { enableDamping: true, dampingFactor: .05, enablePan: false, rotateSpeed: .5, zoomSpeed: .6, minDistance: 9, maxDistance: 90, minPolarAngle: .12, maxPolarAngle: 1.52, autoRotate: !calm, autoRotateSpeed: .16 });
const homeAt = () => { const a = W / H, d = clamp(64 / Math.min(1.45, a), 40, 74), e = a > 1 ? .42 : .72; return V(Math.sin(.5) * Math.cos(e), Math.sin(e), Math.cos(.5) * Math.cos(e)).multiplyScalar(d); };
function size() { W = root.clientWidth || 1; H = root.clientHeight || 1; camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.setSize(W, H); composer.setPixelRatio(ratio); composer.setSize(W, H); U.view.value.set(W, H); U.px.value = ratio * H / 800; if (mode === 'map' && !flight && !size.done) camera.position.copy(homeAt()); size.done = true; dirty = 3; }

const labels = list.map((w, i) => { const b = document.createElement('button'); b.textContent = w.p.name; b.style.setProperty('--c', w.L.c[1]); b.onclick = () => visit(i, { tell: true }); b.onpointerenter = b.onfocus = () => { hover = i; wake(); }; b.onpointerleave = b.onblur = () => { hover = -1; wake(); }; $('labels').append(b); b.setAttribute('aria-label', w.p.name); return b; });
for (const [key, items] of filters) { const o = document.createElement('option'); o.value = key; o.textContent = key ? `${key} · ${items.length} ${items.length === 1 ? 'world' : 'worlds'}` : 'Show connections'; $('tech').append(o); }
function setTech(key, tell = true) { wake(); tech = filters.has(key) ? key : ''; $('tech').value = tech; if (tech) { selected = route()[0]; fresh = true; } if (tech && mode !== 'map') home(); hint(tech ? `${filters.get(tech).length} ${filters.get(tech).length === 1 ? 'world is' : 'worlds are'} built with ${tech === 'AI & ML' ? 'AI' : tech}` : ''); if (tell) notify('filter'); }
listen($('tech'), 'change', () => { setTech($('tech').value); $('tech').blur(); });
let hintId; function hint(s) { clearTimeout(hintId); $('hint').textContent = s || (touch ? 'Drag to turn, pinch to zoom, tap a world' : 'Drag to turn, scroll to zoom, pick a world'); if (s) hintId = setTimeout(() => hint(''), 6000); } hint('');
const view = () => mode === 'hole' ? 'hole' : here >= 0 ? 'planet' : 'system';
// Controls that a mode hides hand the keyboard focus on.
const setMode = m => { const from = document.activeElement; mode = m; root.dataset.mode = m; map.dataset.view = view(); if (from === document.body || $('labels').contains(from) && m !== 'map' || $('panel').contains(from) && m !== 'world' && m !== 'travel') (m === 'world' ? $('go') : root).focus({ preventScroll: true }); };
function count() { $('seen').textContent = seen.size ? `${seen.size} of ${list.length} worlds explored` : `${list.length} worlds to explore`; $('bar').style.width = seen.size / list.length * 100 + '%'; }
count();

/* ---------- travel ---------- */
// A path from the current view to a moving goal, arched away from the hole, with a warp in the middle.
function fly(goal, look, { time = 2.3, warp = 1, arch = .22, done } = {}) { wake(); const p0 = camera.position.clone(), q0 = camera.quaternion.clone(); flight = { k: 0, time: calm ? .01 : time, p0, q0, goal, look, warp: calm ? 0 : warp, arch, done }; ctl.enabled = false; }
function standFor(w) { const o = w.pos.clone().normalize(), s = V(-o.z, 0, o.x), narrow = W < 820; if (s.dot(camera.position.clone().sub(w.pos)) < 0) s.negate(); return s.multiplyScalar(w.r * (narrow ? 5.6 : 4.3)).addScaledVector(o, -w.r * 1.9).add(V(0, w.r * 1.25, 0)); }
function visit(i, how = {}) {
  const w = list[i], off = standFor(w); here = selected = i; fresh = false; ship.visible = false; $('land').hidden = true; fall = null; hover = -1; if (tech && !inFilter(w.p)) { tech = ''; $('tech').value = ''; } setMode('travel'); present(w); if (how.tell) notify('select');
  fly(() => q.copy(w.pos).add(off), () => w.pos, { time: how.time || clamp(camera.position.distanceTo(w.pos) * .055 + 1, 1.5, 2.8), warp: how.warp ?? 1, arch: how.arch ?? .16, done() { setMode('world'); anchor.copy(w.pos); ctl.target.copy(w.pos); ctl.minDistance = w.r * 1.9; ctl.maxDistance = w.r * 11; ctl.enabled = true; ctl.update(); const first = !seen.has(i); seen.add(i); count(); if (first && seen.size === list.length) party(); } });
}
function home() { if (mode === 'map' && !flight && !fall) return; fall = null; here = -1; ship.visible = false; $('panel').classList.remove('on'); setMode('map'); const at = homeAt(); fly(() => q.copy(at), () => v.set(0, 0, 0), { time: 2, warp: .55, done() { ctl.target.set(0, 0, 0); ctl.minDistance = 9; ctl.maxDistance = 90; ctl.enabled = true; ctl.update(); } }); }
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
function gaze(tell = true) { here = -1; ship.visible = false; $('panel').classList.remove('on'); $('land').hidden = true; setMode('hole'); const at = clearView(W / H < 1 ? 26 : 17); fly(() => q.copy(at), () => v.set(0, 0, 0), { time: 2.2, warp: .5, done() { ctl.target.set(0, 0, 0); ctl.minDistance = 8; ctl.maxDistance = 40; ctl.enabled = true; ctl.update(); } }); hint('Drag to change the angle, or fall in'); if (tell) notify('select'); }
// Falling in: down the funnel, through the dark, out beside a world not seen yet.
function plunge() {
  if (mode === 'fall') return; const rest = list.map((_, i) => i).filter(i => !seen.has(i) && i !== here), pool = rest.length ? rest : list.map((_, i) => i).filter(i => i !== here), to = pool[Math.random() * pool.length | 0];
  $('panel').classList.remove('on'); ship.visible = false; here = -1; if (calm) return visit(to, { tell: true }); setMode('fall'); ctl.enabled = false; flight = null; const p = camera.position; fall = { k: 0, r: p.length(), a: Math.atan2(p.z, p.x), e: Math.asin(clamp(p.y / p.length(), -1, 1)), q0: camera.quaternion.clone(), to };
} let fall = null;
function party() { U.party.value = 1; U.glow.value = .001; hint(`You explored all ${list.length} worlds. The core is celebrating.`); }

/* ---------- pilot ---------- */
const keys = new Set(), stick = new THREE.Vector2(), vel = V(); let thrust = 0, near = -1, holding = false; const nose = new THREE.Object3D(); nose.rotation.order = 'YXZ';
function pilot() { if (mode === 'pilot') return home(); $('panel').classList.remove('on'); here = -1; tech = ''; $('tech').value = ''; setMode('pilot'); ctl.enabled = false; flight = null; const p = camera.position.clone(); nose.position.copy(p).addScaledVector(camera.getWorldDirection(v), 2.4); nose.rotation.set(Math.asin(clamp(v.y, -1, 1)), Math.atan2(-v.x, -v.z), 0); vel.set(0, 0, 0); stick.set(0, 0); ship.visible = true; root.focus({ preventScroll: true }); hint(touch ? 'Drag to steer, hold to thrust' : 'Mouse steers. W or hold click to thrust, Shift to boost'); }
function flyShip(dt) {
  const boost = keys.has('shift') ? 2.1 : 1, k = r => 1 - Math.exp(-dt * r), kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0), ky = (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0), sx = clamp(stick.x + kx * .7, -1, 1), sy = clamp(stick.y + ky * .6, -1, 1);
  thrust = lerp(thrust, keys.has('w') || keys.has(' ') || holding ? boost : .22, k(2.2)); if (keys.has('s')) thrust = lerp(thrust, 0, k(5)); nose.rotation.y -= sx * Math.abs(sx) * 1.5 * dt; nose.rotation.x = clamp(nose.rotation.x + sy * Math.abs(sy) * 1.2 * dt, -1.35, 1.35); nose.rotation.z = lerp(nose.rotation.z, -sx * .75, k(4)); nose.updateMatrix();
  v.set(0, 0, -1).applyQuaternion(q4.setFromEuler(nose.rotation)); vel.lerp(v.multiplyScalar(thrust * 10), k(1.8)); const R = nose.position.length(); if (R < 13) vel.addScaledVector(nose.position, -dt * 46 / R ** 2.6); if (R > 58) vel.addScaledVector(nose.position, -dt * (R - 58) * .06);
  nose.position.addScaledVector(vel, dt); near = -1; let best = 1e9; list.forEach((w, i) => { const d = nose.position.distanceTo(w.pos) - w.r; if (d < best) best = d, near = i; if (d < w.r * .35) { v.subVectors(nose.position, w.pos).setLength(w.r * 1.35); nose.position.copy(w.pos).add(v); } });
  ship.position.copy(nose.position); ship.quaternion.slerp(q4.setFromEuler(nose.rotation), k(9)); ship.fire.value = thrust; const w = list[near], close = best < w.r * 2.6 + 1.4; $('land').hidden = !close; if (close) $('land').textContent = `Land on ${w.p.name}`; else hover = -1; if (close) hover = near;
  const back = V(0, .62, 2.7 + thrust * .35).applyQuaternion(q4.setFromEuler(e3.set(nose.rotation.x, nose.rotation.y, nose.rotation.z * .25, 'YXZ'))); camera.position.lerp(back.add(nose.position), k(7)); camera.quaternion.slerp(q4, k(6)); if (R < 2.1) plunge();
  return Math.max(0, thrust - 1.05) * .55;
} const q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), m4 = new THREE.Matrix4(), roll = new THREE.Quaternion();
const land = () => { if (mode === 'pilot' && near >= 0) { ship.visible = false; $('land').hidden = true; visit(near, { warp: .25, time: 1.5, arch: 0, tell: true }); } }; $('land').onclick = land;

/* ---------- full screen, buttons, keys ---------- */
const isFull = () => document.fullscreenElement === root;
async function full() { if (guided) return; try { if (document.fullscreenElement) await document.exitFullscreen(); else await root.requestFullscreen({ navigationUI: 'hide' }); } catch { hint('Full screen is not available in this browser'); } mark(); }
function mark() { root.classList.toggle('full', isFull()); $('full').setAttribute('aria-pressed', isFull()); $('full').querySelector('span').textContent = isFull() ? 'Exit full screen' : 'Full screen'; idle = 0; dirty = 3; }
listen(document, 'fullscreenchange', mark); $('full').onclick = full; $('full').hidden = guided || !document.fullscreenEnabled;
$('fly').onclick = pilot; $('dive').onclick = plunge; $('back').onclick = home; $('leave').onclick = home; $('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('go').onclick = launch;
const wake = () => { idle = 0; root.classList.remove('quiet'); dirty = 3; run(); }; for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel']) listen(document, e, wake, { passive: true });
listen(document, 'keydown', e => { if (viewer?.open || document.querySelector('#consent[open]') || e.target.closest('select,input,textarea') || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); keys.add(k); if (k === 'f') full(); else if (k === 'p') pilot(); else if (k === 'enter' && mode === 'pilot') { e.preventDefault(); land(); } else if (mode !== 'pilot' && (k === 'arrowright' || k === 'arrowleft')) { e.preventDefault(); step(k === 'arrowright' ? 1 : -1); } else if (k === ' ' && mode === 'pilot') e.preventDefault(); });
listen(document, 'keyup', e => keys.delete(e.key.toLowerCase())); listen(window, 'blur', () => { keys.clear(); holding = false; });
const ray = new THREE.Raycaster(), mp = new THREE.Vector2(); let down = null, origin = null;
const hit = e => { mp.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(mp, camera); const h = ray.intersectObjects(list.map(w => w.body), false)[0]; if (h) return h.object.userData.i; const d = ray.ray.distanceToPoint(v.set(0, 0, 0)); return d < 2.7 ? 'hole' : -1; };
listen(el, 'pointerdown', e => { down = [e.clientX, e.clientY]; if (mode === 'pilot') { origin = [e.clientX, e.clientY]; holding = true; el.setPointerCapture(e.pointerId); } });
listen(el, 'pointermove', e => { U.mouse.value.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2, e.pointerType === 'mouse' ? W / H : 0); if (mode === 'pilot') { if (e.pointerType === 'mouse') stick.set(clamp((e.clientX / W - .5) * 2.4, -1, 1), clamp((.5 - e.clientY / H) * 2.4, -1, 1)); else if (origin) stick.set(clamp((e.clientX - origin[0]) / 90, -1, 1), clamp((origin[1] - e.clientY) / 90, -1, 1)); return; } if (e.buttons || e.pointerType !== 'mouse' || (mode !== 'map' && mode !== 'hole')) return; const h = hit(e); hover = h === 'hole' ? -1 : h; $('dive').classList.toggle('hot', h === 'hole'); el.style.cursor = h !== -1 ? 'pointer' : ''; });
listen(el, 'pointerup', e => { holding = false; if (e.pointerType !== 'mouse') stick.set(0, 0); origin = null; if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || mode === 'pilot' || flight || fall) return; const h = hit(e); if (h === 'hole') plunge(); else if (h >= 0 && h !== here) visit(h, { tell: true }); });

/* ---------- loop ---------- */
let last = 0, slow = 0, dirty = 3, raf = 0, voice = 0, leaving = 0, gone = false;
function frame(dt) {
  const k = r => calm ? 1 : 1 - Math.exp(-dt * r), live = calm ? 0 : dt; U.t.value += live; U.birth.value = calm ? 1 : Math.min(1, U.birth.value + dt / 3.6);
  // Orbit's voice, while it guides: the jets and the disk answer it.
  const loud = calm ? 0 : level?.() || 0; voice += (loud - voice) * k(loud > voice ? 18 : 6);
  orbitRate = lerp(orbitRate, calm ? 0 : mode === 'map' && hover < 0 ? 1 : mode === 'pilot' ? .35 : .12, k(3)); T += live * orbitRate; worlds.step(T, live); galaxy.root.rotation.y = -T * .006; if (U.glow.value > 0) { U.glow.value += dt / 5; if (U.glow.value >= 1) U.glow.value = 0; }
  if (sparks) { const x = sparks.material.uniforms.k; x.value += dt / 2.4; if (x.value >= 1) { scene.remove(sparks); sparks.geometry.dispose(); sparks.material.dispose(); sparks = null; } }
  let warp = 0, flash = 0, dark = 0, fov = 42;
  if (flight) {
    const f = flight; f.k = Math.min(1, f.k + dt / f.time); const x = f.k, s = x < .5 ? 16 * x ** 5 : 1 - (2 - 2 * x) ** 5 / 2, end = f.goal().clone(), mid = V().addVectors(f.p0, end).multiplyScalar(.5), L = f.p0.distanceTo(end); mid.y += L * f.arch; if (mid.length() < 9) mid.setLength(9 + L * .1);
    camera.position.copy(f.p0).multiplyScalar((1 - s) ** 2).addScaledVector(mid, 2 * s * (1 - s)).addScaledVector(end, s * s); m4.lookAt(camera.position, f.look(), UP); camera.quaternion.slerpQuaternions(f.q0, q4.setFromRotationMatrix(m4), smoothstep(x, 0, .62)); warp = f.warp * Math.sin(clamp(x, 0, 1) * Math.PI) ** 3 * clamp(L / 22, .25, 1); fov += warp * 34;
    if (x === 1) { flight = null; f.done?.(); }
  } else if (fall) {
    const f = fall; f.k = Math.min(1, f.k + dt / 4.2); const x = f.k, r = lerp(f.r, 1.22, 1 - (1 - x) ** 2.4), a = f.a + 5.2 * x ** 2.2, e = lerp(f.e, .1, x); camera.position.set(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); m4.lookAt(camera.position, v.set(0, 0, 0), UP); q4.setFromRotationMatrix(m4).multiply(roll.setFromAxisAngle(v.set(0, 0, 1), Math.sin(x * Math.PI) * .7 + x * x * 1.4)); camera.quaternion.slerpQuaternions(f.q0, q4, smoothstep(x, 0, .3)); fov += 46 * x ** 4; warp = smoothstep(x, .72, 1) * .9; dark = smoothstep(x, .9, .985); 
    if (x === 1) { const i = f.to, w = list[i]; fall = null; camera.position.copy(w.pos).add(V(8, 5, -9).applyAxisAngle(UP, i)); camera.lookAt(w.pos); birthFlash = 1; hint(`The hole let you out near ${w.p.name}`); visit(i, { time: 2, arch: 0, warp: .8, tell: true }); }
  } else if (mode === 'pilot') { warp = flyShip(dt); fov += 12 * Math.min(1, thrust * .5) + warp * 20; }
  else { if (here >= 0) { v.subVectors(list[here].pos, anchor); camera.position.add(v); ctl.target.add(v); anchor.copy(list[here].pos); } ctl.autoRotate = !calm && hover < 0; ctl.autoRotateSpeed = mode === 'world' ? .5 : .16; ctl.minPolarAngle = .12; ctl.maxPolarAngle = mode === 'world' ? 2.7 : mode === 'hole' ? 2.6 : 1.52; ctl.update(); }
  birthFlash = Math.max(0, birthFlash - dt * 1.3); flash = birthFlash ** 2; U.warp.value = lerp(U.warp.value, warp, k(9)); U.run.value += dt * (.15 + U.warp.value * 1.5); galaxy.warp.visible = U.warp.value > .01; Object.assign(lensPass.uniforms.warp, { value: U.warp.value }); lensPass.uniforms.flash.value = flash; lensPass.uniforms.dark.value = dark;
  if (!flight && !fall && mode === 'map' && W / H < 1) fov += 6; if (leaving) { leaving = Math.min(1, leaving + dt / .55); fov -= 30 * leaving ** 2; lensPass.uniforms.dark.value = leaving ** 3; } camera.fov = calm ? fov : lerp(camera.fov, fov, k(8)); shift = calm ? Number(here >= 0) : lerp(shift, mode === 'world' || (mode === 'travel' && here >= 0) ? 1 : 0, k(3)); W > 820 ? camera.setViewOffset(W, H, W * .16 * shift, 0, W, H) : camera.setViewOffset(W, H, 0, H * .2 * shift, W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); hole.look(camera.position.length()); U.party.value = lerp(U.party.value, (seen.size === list.length ? .5 : 0) + voice * .9, k(seen.size === list.length && voice < .02 ? .5 : 9));
  galaxy.sky.position.copy(camera.position).multiplyScalar(.9);
  list.forEach((w, i) => { const m = tech ? inFilter(w.p) : true, kin = hover < 0 || mode !== 'map' || i === hover || common(w, list[hover]).length; w.lit = lerp(w.lit, i === hover ? 1 : tech && m ? .6 : 0, k(7)); w.dim = lerp(w.dim, !m ? .8 : !kin ? .45 : 0, k(6)); }); wireUp(dt);
  labels.forEach((b, i) => { const w = list[i], show = U.birth.value > .7 && !flight && !fall && (mode === 'map' || mode === 'pilot'); q.copy(w.pos).applyMatrix4(camera.matrixWorldInverse); const ahead = q.z < -1, d = -q.z; q.copy(w.pos).project(camera); const rad = w.r * H / 2 / Math.tan(camera.fov * Math.PI / 360) / d, x = (q.x + 1) / 2 * W, y = (1 - q.y) / 2 * H + rad * 1.15 + 6; const cover = camera.position.lengthSq() > 49 && v.copy(w.pos).sub(camera.position).normalize().cross(camera.position).length() < 2.9 && d > camera.position.length();
    b.style.transform = `translate(${x}px,${y}px) translate(-50%,0) scale(${clamp(38 / d, .82, 1.15)})`; const o = show && ahead && !cover && x > 20 && x < W - 20 && y < H - 60 ? (w.dim > .3 ? .28 : 1) : 0; b.style.opacity = o; b.style.visibility = o ? 'visible' : 'hidden'; b.classList.toggle('on', i === hover || (!!tech && inFilter(w.p))); b.classList.toggle('seen', seen.has(i)); });
  idle += dt; if (isFull() && idle > 4 && mode !== 'pilot') root.classList.add('quiet'); composer.render();
} let birthFlash = 0;
// One loop. Paused, it draws only what the visitor changes.
function tick(now) {
  raf = 0; if (gone || document.hidden || viewer?.open || document.querySelector('#consent[open]')) { last = 0; return; }
  const gap = last ? now - last : 16; last = now; calm = still(); ctl.enableDamping = !calm; frame(Math.min(.05, gap / 1000)); drawn?.(); drawn = null;
  if (gap < 250 && !calm) { slow = gap > 27 ? slow + 1 : Math.max(0, slow - 1); if (slow > 60 && ratio > .7) { ratio = Math.max(.7, ratio * .82); renderer.setPixelRatio(ratio); size(); slow = 0; } }
  if (leaving >= 1) { leaving = 0; lensPass.uniforms.dark.value = 0; camera.fov = 42; last = 0; arrive?.(list[selected].p, selected); }
  dirty = Math.max(0, dirty - 1); if (!calm || dirty > 0) run();
}
function run() { if (!raf && !gone) raf = requestAnimationFrame(tick); }
// Into the world, then to its project.
function launch() { if (leaving) return; if (calm) return arrive?.(list[selected].p, selected); leaving = .001; run(); }
const resizer = new ResizeObserver(() => { size(); run(); }); resizer.observe(root); size();
listen(document, 'visibilitychange', () => { last = 0; dirty = 3; run(); }); if (viewer) listen(viewer, 'close', () => { last = 0; dirty = 3; run(); });
listen(el, 'webglcontextlost', e => { e.preventDefault(); if (!gone) lost(); });
// Orbit's neurons, handed over where they were on screen, scatter into the arms.
let sparks = null; if (neurons?.length && !calm) {
  const n = neurons.length, uv = new Float32Array(n * 3), to = new Float32Array(n * 3), tint = new Float32Array(n * 3), shade = new THREE.Color();
  neurons.forEach(([x, y, color], i) => { uv.set([x * 2 - 1, 1 - y * 2, i / n], i * 3); const a = i * 2.39996, d = 8 + 26 * Math.sqrt(i / n); to.set([Math.cos(a) * d, 0, Math.sin(a) * d], i * 3); shade.setStyle(color.startsWith('#') || color.startsWith('rgb') ? color : `rgb(${color})`).toArray(tint, i * 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(to, 3)); g.setAttribute('uv3', new THREE.BufferAttribute(uv, 3)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  sparks = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, k: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float k,px;attribute vec3 uv3,tint;varying vec3 c;void main(){float x=clamp(k*1.5-uv3.z*.5,0.,1.),e=x*x*(3.-2.*x);vec4 v=projectionMatrix*modelViewMatrix*vec4(position,1.);vec2 q=mix(uv3.xy,v.xy/max(v.w,.1),e);float a=e*(1.-e)*1.6;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;gl_Position=vec4(q,0.,1.);gl_PointSize=(5.-3.*e)*px;c=tint*(1.4-e)*(1.-smoothstep(.8,1.,x));}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*exp(-d*d*4.)*smoothstep(1.,.6,d),1.);}' })); sparks.frustumCulled = false; sparks.renderOrder = 20; scene.add(sparks);
}
setMode('map'); mark(); run();
return {
  visit, home, step, gaze, plunge, pilot, setTech, launch, frame, camera, renderer, list, U,
  get mode() { return mode; }, get selected() { return selected; }, get tech() { return tech; }, get seen() { return seen; },
  view, wake: () => { last = 0; dirty = 3; run(); },
  dispose() {
    gone = true; cancelAnimationFrame(raf); resizer.disconnect(); clearTimeout(hintId); ctl.dispose(); if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); }); composer.dispose(); bloom.dispose(); renderer.dispose(); renderer.forceContextLoss(); root.remove();
  }
};
}
