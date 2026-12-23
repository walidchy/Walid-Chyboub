// The mind and what it becomes. Every cloud is { p: positions, m: motion }; the
// motion tells the shader how each point keeps moving once the form has settled.
import {THREE} from './stage.mjs';
import {LAND} from './land.mjs';
let seed = 11; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const TAU = Math.PI * 2, { cos, sin, PI, sqrt, hypot } = Math, STILL = [0, 0, 0, 0], sub = (a, b) => a.map((v, i) => v - b[i]);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- the resting mind: a dense web of neurons, brightest at its heart ---------- */
export const NET = 1.46;
export function makeNet(count) {
  const nodes = []; while (nodes.length < count) { const v = V(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), lump = .86 + .14 * sin(v.x * 5 + v.y * 3) * cos(v.z * 4 - v.y * 6); nodes.push(v.multiplyScalar(NET * lump * rnd() ** .43)); }
  const links = [], seen = new Set();
  nodes.forEach((a, i) => { const near = []; nodes.forEach((b, j) => { if (i !== j) { const d = a.distanceToSquared(b); if (d < .16) near.push([d, j]); } }); near.sort((x, y) => x[0] - y[0]).slice(0, 4).forEach(([, j]) => { const k = Math.min(i, j) * 9999 + Math.max(i, j); if (!seen.has(k)) seen.add(k), links.push([i, j]); }); });
  return { nodes, links };
}

const line = (a, b, m = STILL) => () => { const k = rnd(); return [a.map((v, i) => v + (b[i] - v) * k + (rnd() - .5) * .007), typeof m === 'function' ? m(k) : m]; };
const ball = (c, r, m = STILL) => () => { const y = rnd() * 2 - 1, a = rnd() * TAU, q = sqrt(1 - y * y); return [[c[0] + cos(a) * q * r, c[1] + y * r, c[2] + sin(a) * q * r], m]; };
const loop = (pts, w, m) => pts.map((p, i) => [w, line(p, pts[(i + 1) % pts.length], m)]);
function cloud(n, parts) {
  const total = parts.reduce((s, p) => s + p[0], 0), p = new Float32Array(n * 3), m = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { let x = rnd() * total, k = 0; while (k < parts.length - 1 && (x -= parts[k][0]) > 0) k++; const [a, b] = parts[k][1](); p.set(a, i * 3); m.set(b, i * 4); }
  return { p, m };
}

/* Projects: an engine of 27 modules whose layers keep solving themselves. */
function engine() {
  const parts = [], s = .205, g = .49;
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) {
    const c = [x * g, y * g, z * g], m = [6, y, 0, 0], K = (a, b, d) => [c[0] + a * s, c[1] + b * s, c[2] + d * s];
    for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push([1, line(K(a, b, -1), K(a, b, 1), m)], [1, line(K(a, -1, b), K(a, 1, b), m)], [1, line(K(-1, a, b), K(1, a, b), m)]);
    parts.push([1.2, ball(c, .05, m)], [1.6, () => { const a = rnd() * 2 - 1, b = rnd() * 2 - 1, f = rnd() < .5 ? -1 : 1, q = rnd() * 3 | 0; return [q ? (q > 1 ? K(f, a, b) : K(a, f, b)) : K(a, b, f), m]; }]);
  } return parts;
}
/* Skills: a nucleus with each technology on a live orbit. */
export const ORBITS = [{ tilt: .2, speed: .3, n: 3 }, { tilt: 1.22, speed: -.24, n: 4 }, { tilt: -.86, speed: .36, n: 2 }], ORBIT_R = 2.14, FLAT = .36;
export function orbitPoint(i, a, out) { const T = ORBITS[i].tilt, c = cos(a) * ORBIT_R, s = sin(a) * ORBIT_R, f = sqrt(1 - FLAT * FLAT); return out.set(cos(T) * c - sin(T) * FLAT * s, sin(T) * c + cos(T) * FLAT * s, f * s); }
function atom() {
  const parts = []; ORBITS.forEach((o, i) => {
    parts.push([13, () => { const a = rnd() * TAU; return [[cos(a), (rnd() - .5) * .008, sin(a)], [1, i, 0, 1.6]]; }]);
    for (let k = 0; k < o.n; k++) { parts.push([9, () => { const u = rnd() ** 1.7, a = k / o.n * TAU - Math.sign(o.speed) * u * 1.5, w = .012 + u * .035; return [[cos(a) * (1 + (rnd() - .5) * w), (rnd() - .5) * w, sin(a) * (1 + (rnd() - .5) * w)], [1, i, 1, u]]; }],
      [3, () => { const [q] = ball([0, 0, 0], .034)(), a = k / o.n * TAU; return [[cos(a) + q[0], q[1], sin(a) + q[2]], [1, i, 1, 0]]; }]); }
  });
  for (let k = 0; k < 16; k++) { const y = 1 - 2 * (k + .5) / 16, a = k * 2.4, q = sqrt(1 - y * y), c = [cos(a) * q * .42, y * .42, sin(a) * q * .42]; parts.push([1.7, ball(c, .165, [11, k, 0, 0])]); }
  return parts;
}
/* Experience: a two-stage rocket, one stage for each internship, already climbing. */
function rocket() {
  const parts = [], r = .27, S = [10, 0, 0, 0], ring = (y, q, w) => [w, () => { const a = rnd() * TAU; return [[cos(a) * q, y, sin(a) * q], S]; }], nose = y => r * sqrt(Math.max(0, 1 - ((y - .62) / .62) ** 2));
  for (const y of [-.52, -.48, .02, .06, .1, .62]) parts.push(ring(y, y === .06 ? r * 1.09 : r, 2.2));
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; parts.push([1.7, line([cos(a) * r, -.52, sin(a) * r], [cos(a) * r, .62, sin(a) * r], S)], [1, () => { const y = .62 + rnd() * .62; return [[cos(a) * nose(y), y, sin(a) * nose(y)], S]; }]); }
  parts.push([7, () => { const a = rnd() * TAU, y = -.52 + rnd() * 1.76, q = y < .62 ? r : nose(y); return [[cos(a) * q, y, sin(a) * q], S]; }], [2.4, () => { const a = rnd() * TAU; return [[cos(a) * .085, .42 + sin(a) * .085, r + .004], S]; }], [1.6, () => { const a = rnd() * TAU; return [[cos(a) * .085, -.18 + sin(a) * .085, r + .004], S]; }]);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .78, P = (q, y) => [cos(a) * q, y, sin(a) * q], F = [P(r, -.05), P(.66, -.56), P(.62, -.74), P(r, -.5)]; parts.push(...loop(F, 1.4, S), [2, () => { const u = rnd(), v = rnd(), e = F[0].map((c, i) => (c + (F[1][i] - c) * u) * (1 - v) + (F[3][i] + (F[2][i] - F[3][i]) * u) * v); return [e, S]; }]); }
  parts.push([3, () => { const a = rnd() * TAU, k = rnd(), q = .11 + k * .08; return [[cos(a) * q, -.52 - k * .12, sin(a) * q], S]; }]);
  parts.push([30, () => { const a = rnd() * TAU, q = .14 * sqrt(rnd()); return [[cos(a) * q, -.62, sin(a) * q], [3, .7 + rnd() * .7, rnd(), .75 + (1 - q / .14) * .75]]; }]);
  parts.push([10, () => { const a = rnd() * TAU, q = .55 + rnd() * .85, l = rnd() * .16; return [[cos(a) * q, l, sin(a) * q], [9, .5 + hash(a) * .5, hash(a * 3.1), 0]]; }]); return parts;
}
const hash = x => { x = sin(Math.round(x * 14) * 12.9898) * 43758.5; return x - Math.floor(x); };
/* Education: an open book whose pages turn, and what rises from it becomes the cap. */
function book() {
  const parts = [], y0 = -.62, curve = x => .15 * sin(Math.abs(x) * PI * .92) * (1 - Math.abs(x) * .35), P = (x, z, d = 0) => [x, y0 + curve(x) - d, z], w = 1.02, h = .68;
  const along = (z, x0, x1, d, W, m) => [W, () => { const x = x0 + (x1 - x0) * rnd(); return [P(x, z, d), m || STILL]; }];
  for (const s of [-1, 1]) {
    for (const d of [0, .035, .07]) parts.push(along(h, 0, s * w, d, 1.9), along(-h, 0, s * w, d, 1.2), [1.3, line(P(s * w, -h, d), P(s * w, h, d))]);
    parts.push(...loop([[0, y0 - .12, h + .05], [s * 1.09, y0 - .06, h + .05], [s * 1.09, y0 - .06, -h - .05], [0, y0 - .12, -h - .05]], 1.5));
    for (let i = 0; i < 9; i++) parts.push(along(-h + .14 + i * .135, s * .13, s * (.62 + hash(i * 1.7 + s) * .28), -.006, 1.25));
    parts.push([3, () => [P(s * w * rnd(), (rnd() * 2 - 1) * h), STILL]]);
  }
  for (let k = 0; k < 3; k++) { const m = [4, k / 3, 0, 0]; parts.push(...loop([[0, 0, h], [1, 0, h], [1, 0, -h], [0, 0, -h]], 2, m)); for (let i = 0; i < 7; i++) parts.push([.8, line([.15, 0, -.48 + i * .16], [.6 + hash(i + k * 5) * .28, 0, -.48 + i * .16], m)]); parts.push([2.4, () => [[rnd(), 0, (rnd() * 2 - 1) * h], m]]); }
  parts.push([24, () => { const a = rnd() * TAU, q = .1 + .62 * rnd(); return [[cos(a) * q, y0 + .16, sin(a) * q * .8], [2, .1 + rnd() * .14, rnd(), 1.2]]; }]);
  const B = [10, 1, 0, 0], c = .56, y = .72, A = k => [[0, k, c], [c, k, 0], [0, k, -c], [-c, k, 0]];
  parts.push(...loop(A(y), 1.9, B), ...loop(A(y + .04), 2.2, B), [7, () => { const a = rnd() * 2 - 1, b = rnd() * 2 - 1; return [[(a + b) * c / 2, y + .04, (a - b) * c / 2], B]; }], [6, () => { const a = rnd() * TAU, k = rnd(), q = .28 + .03 * k; return [[cos(a) * q, y - k * .24, sin(a) * q], B]; }], [1, line([0, y + .06, 0], [.42, y + .06, .14], B)], [1.5, line([.42, y + .06, .14], [.44, y - .26, .16], B)], [1.5, ball([.44, y - .3, .16], .045, B)]);
  return parts;
}
/* Contact: the Earth, turned to Marrakech, sending signals out. */
const G = 1.27, ll = (lon, lat, r = G) => { lon = (lon + 8) * PI / 180; lat *= PI / 180; return [cos(lat) * sin(lon) * r, sin(lat) * r, cos(lat) * cos(lon) * r]; };
export const HOME = ll(-8, 31.63, 1);
const CITIES = [[-3.7, 40.4], [2.35, 48.86], [-.1, 51.5], [-74, 40.7], [-73.6, 45.5], [-46.6, -23.5], [55.3, 25.2], [3.4, 6.5], [36.8, -1.3], [29, 41], [103.8, 1.35], [13.4, 52.5]];
function globe() {
  const raw = Uint8Array.from(atob(LAND), c => c.charCodeAt(0)), L = new Int16Array(raw.buffer), parts = [], F = [8, 0, 0, 0];
  parts.push([58, () => { const i = (rnd() * L.length / 2 | 0) * 2; return [ll(L[i] / 100 + (rnd() - .5) * .35, L[i + 1] / 100 + (rnd() - .5) * .35), F]; }]);
  for (let lat = -60; lat <= 60; lat += 30) parts.push([1.3, () => [ll(rnd() * 360, lat, G * .995), [8, 1, 0, 0]]]);
  for (let lon = 0; lon < 360; lon += 30) parts.push([1, () => [ll(lon, rnd() * 180 - 90, G * .995), [8, 1, 0, 0]]]);
  const a = V(...HOME); CITIES.forEach((c, i) => { const b = V(...ll(...c, 1)), w = a.angleTo(b), lift = .06 + w * .2; parts.push([2.6 + w * 1.6, () => { const k = rnd(), q = a.clone().multiplyScalar(sin((1 - k) * w)).addScaledVector(b, sin(k * w)).divideScalar(sin(w)).multiplyScalar(G * (1 + sin(k * PI) * lift)).toArray().map(v => v + (rnd() - .5) * .008); return [q, [5, .22 + hash(i) * .16, k, hash(i * 2.3)]]; }], [.6, ball(b.clone().multiplyScalar(G).toArray(), .022, F)]); });
  parts.push([4, () => { const k = rnd() ** 1.5; return [HOME.map(v => v * (G + k * .42) + (rnd() - .5) * .012), [12, k, 0, 0]]; }], [2, ball(HOME.map(v => v * G), .03, [12, 0, 0, 0])]);
  for (let k = 0; k < 3; k++) parts.push([3.4, () => { const e = rnd() * TAU; return [[cos(e), sin(e), 0], [7, k / 3, 0, 0]]; }]); return parts;
}
// In the order of the topics.
export const BUILDERS = [engine, atom, rocket, book, globe];
export const makeForm = (i, n) => cloud(n, BUILDERS[i]());

export const LIVE = `uniform float orb;const vec3 HOME=vec3(${HOME.map(v => v.toFixed(4))});
vec3 spin(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
vec3 live(vec3 p,vec4 m,mat4 mv,out float g){int k=int(m.x+.5);g=1.;
if(k==1){float T=m.y<.5?${ORBITS[0].tilt.toFixed(3)}:m.y<1.5?${ORBITS[1].tilt.toFixed(3)}:${ORBITS[2].tilt.toFixed(3)},v=m.y<.5?${ORBITS[0].speed.toFixed(3)}:m.y<1.5?${ORBITS[1].speed.toFixed(3)}:${ORBITS[2].speed.toFixed(3)};if(m.z>.5)p=spin(p,-v*orb);p*=${ORBIT_R.toFixed(3)};g=m.w>1.5?.42:pow(1.-m.w,2.4)*2.2;float f=${FLAT},h=${sqrt(1 - FLAT * FLAT).toFixed(4)};p=vec3(cos(T)*p.x-sin(T)*(f*p.z+h*p.y),sin(T)*p.x+cos(T)*(f*p.z+h*p.y),h*p.z-f*p.y);}
else if(k==2){float q=fract(t*m.y+m.z);p.xz=spin(p,q*5.).xz*mix(1.,.3,q);p.y+=q*m.w;g=sin(q*3.1416)*2.3;}
else if(k==3){float q=fract(t*1.5*m.y+m.z);p.y-=q*m.w*(1.+band.x*.4);p.xz*=(1.+sin(q*3.1416)*.55)*(1.-q*.55);p.x+=sin(t*21.+q*14.)*.012*q;g=pow(1.-q,1.3)*2.4;}
else if(k==4){float q=fract(t*.2+m.y),a=3.1416*smoothstep(.04,.62,q),s=p.x;float b=a-sin(a)*.75*(s-.35);p=vec3(cos(b)*s,-.6+sin(b)*s+.03,p.z);g=smoothstep(0.,.06,q)*smoothstep(.86,.66,q)*1.1;}
else if(k==5){float h=fract(t*m.y+m.w)*1.35,d=h-m.z;g=.3+(d>0.?exp(-d*7.):0.)*4.;g*=smoothstep(-.5,.1,normalize((mv*vec4(p,0.)).xyz).z)*.95+.05;}
else if(k==6){float T=t*.5+m.y*.34+3.,q=fract(T);p=spin(p,(floor(T)+smoothstep(.0,.62,q))*1.5708*(abs(m.y)<.5?-1.:1.));p.y*=1.+.09*sin(q*3.1416);g=.8+.8*sin(min(q/.62,1.)*3.1416);}
else if(k==7){float q=fract(t*.42+m.y);vec3 u=normalize(cross(HOME,vec3(1.,0.,0.))),v=cross(HOME,u);p=normalize(HOME+(u*p.x+v*p.y)*q*.55)*1.28;g=(1.-q)*(1.-q)*2.4;}
else if(k==8){g=(smoothstep(-.12,.4,normalize((mv*vec4(p,0.)).xyz).z)*.95+.05)*(m.y>.5?.25:1.7);}
else if(k==9){float q=fract(t*m.y*.9+m.z);p.y=1.45-q*2.9+p.y;g=sin(q*3.1416)*.55;}
else if(k==10){p+=m.y>.5?vec3(0.,.03*sin(t*1.3),0.):.005*sin(vec3(37.,29.,41.)*t);}
else if(k==11){p+=.03*sin(t*2.2+m.y*2.1)*normalize(p);g=1.5+.9*sin(t*1.7+m.y*1.7);}
else if(k==12){g=1.4+sin(t*5.-m.y*6.);}
return p;}`;
