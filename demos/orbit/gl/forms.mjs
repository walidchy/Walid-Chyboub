// The mind and what it becomes. Every cloud is { p: positions, m: motion }; the
// motion tells the shader how each point keeps moving once the form has settled.
import {THREE} from './stage.mjs';
import {stencil} from './pictures.mjs';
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
const quad = (a, b, c, d, w, m = STILL) => [w, () => { const u = rnd(), v = rnd(); return [a.map((k, i) => (k + (b[i] - k) * u) * (1 - v) + (d[i] + (c[i] - d[i]) * u) * v), m]; }];
const box = (x0, x1, y0, y1, z0, z1, w, m = STILL) => { const P = (a, b, c) => [a ? x1 : x0, b ? y1 : y0, c ? z1 : z0], out = []; for (const a of [0, 1]) for (const b of [0, 1]) out.push([w, line(P(a, b, 0), P(a, b, 1), m)], [w, line(P(a, 0, b), P(a, 1, b), m)], [w, line(P(0, a, b), P(1, a, b), m)]); return out; };
const pick = list => list[rnd() * list.length | 0];
// A picture laid on a plane: place() turns its x and y into a point.
const stamp = (what, w, place, m = STILL) => { const { edge, body } = stencil(what); return [w, () => [place(...pick(rnd() < .7 ? edge : body)), m]]; };

/* A picture Orbit has in mind: a logo, a project's sign or a number, with depth. */
export const picture = what => {
  // Words are flatter and fuller than logos, so that they read at once.
  const { edge, body } = stencil(what), word = !!what.text, size = word ? Math.min(1.52, .62 + what.text.length * .2) : 1.28, d = word ? .045 : .13, lit = word ? 1.7 : 1;
  const at = (list, z, g) => () => { const [x, y] = pick(list); return [[x * size, y * size, z()], [13, g * lit, rnd(), 0]]; }, face = () => rnd() < (word ? .75 : .5) ? d : -d;
  return [[46, at(edge, face, 1)], [word ? 6 : 16, at(edge, () => (rnd() * 2 - 1) * d, .3)], [38, at(body, face, .42)]];
};
/* Experience, Canzi Tech: a shop and the phone that sells for it, with orders on their way. */
function shop() {
  const parts = [...box(-1.2, .42, -.95, .42, -.5, .42, 1.5), quad([-1.2, -.95, .42], [.42, -.95, .42], [.42, .42, .42], [-1.2, .42, .42], 4)];
  for (let i = 0; i < 9; i++) { const x = -1.28 + i * .197, y = .4, e = x + .197, lit = i % 2 === 0; parts.push(quad([x, y, .42], [e, y, .42], [e, y - .28, .86], [x, y - .28, .86], lit ? 5 : 1.1), [.9, () => { const a = rnd() * PI; return [[x + .0985 + cos(a) * .0985, y - .28 - sin(a) * .075, .86], STILL]; }], [.5, line([x, y, .42], [x, y - .28, .86])]); }
  parts.push(...loop([[-1, .5, .42], [.22, .5, .42], [.22, .86, .42], [-1, .86, .42]], 1.3), stamp({ text: 'Canzi' }, 9, (x, y) => [-.39 + x * .44, .68 + y * .44, .43]));
  parts.push(...loop([[-.1, -.95, .43], [.28, -.95, .43], [.28, -.12, .43], [-.1, -.12, .43]], 1.6), [.8, ball([.2, -.55, .45], .025)], ...loop([[-1.05, -.7, .43], [-.24, -.7, .43], [-.24, -.1, .43], [-1.05, -.1, .43]], 1.6));
  for (let i = 0; i < 6; i++) { const x = -.98 + i % 3 * .25, y = -.66 + (i / 3 | 0) * .28; parts.push(...box(x, x + .16, y, y + .16, .2, .36, .32, [10, 0, 0, 0])); }
  const P = (x, y, z = 0) => [1.05 + x * .96 + z * .28, y, .5 - x * .28 + z * .96], X = .33, up = [10, 1, 0, 0]; // the phone, turned toward the shop
  for (const z of [0, .07]) parts.push(...loop([P(-X, -.9, z), P(X, -.9, z), P(X, .42, z), P(-X, .42, z)], 1.8, up)); parts.push(quad(P(-X, -.9, .07), P(X, -.9, .07), P(X, .42, .07), P(-X, .42, .07), 3, up), [.7, line(P(-.09, .35, .08), P(.09, .35, .08), up)]);
  for (let i = 0; i < 6; i++) { const x = -.26 + i % 2 * .28, y = -.62 + (i / 2 | 0) * .31; parts.push(...loop([P(x, y, .09), P(x + .23, y, .09), P(x + .23, y + .25, .09), P(x, y + .25, .09)], .7, up), quad(P(x, y + .1, .09), P(x + .23, y + .1, .09), P(x + .23, y + .25, .09), P(x, y + .25, .09), 1.2, up)); } parts.push(quad(P(-.26, -.82, .09), P(.25, -.82, .09), P(.25, -.7, .09), P(-.26, -.7, .09), 2.2, up));
  for (let k = 0; k < 4; k++) parts.push(...box(-.09, .09, -.09, .09, -.09, .09, .42, [14, k / 4, 0, 0]));
  parts.push([5, () => { const a = rnd() * TAU, q = 1.25 + .3 * Math.round(rnd()); return [[cos(a) * q, -.97, sin(a) * q * .62], [10, 0, 0, 0]]; }]); return parts;
}
/* Experience, OGEC: an association, its members, and a gate that knows each one's role. */
function association() {
  const parts = [], y = -.62; for (let i = 0; i < 3; i++) parts.push(...box(-.72 + i * .07, .72 - i * .07, y - .2 + i * .07, y - .13 + i * .07, -.5 + i * .06, .5 - i * .06, .7));
  for (let i = 0; i < 5; i++) { const x = -.5 + i * .25; for (const z of [.34, -.34]) parts.push([2.6, () => { const a = rnd() * TAU; return [[x + cos(a) * .055, y + rnd() * .72, z + sin(a) * .055], STILL]; }]); }
  parts.push(...box(-.66, .66, y + .72, y + .82, -.44, .44, 1.1)); for (const z of [.44, -.44]) parts.push(...loop([[-.7, y + .82, z], [.7, y + .82, z], [0, y + 1.2, z]], 2.2)); parts.push([1.2, line([0, y + 1.2, .44], [0, y + 1.2, -.44])], [3, () => { const u = rnd(), v = rnd() * (1 - u); return [[(-.7 + 1.4 * (v + u / 2)), y + .82 + u * .38, .44], STILL]; }]);
  parts.push(stamp({ icon: 'shield' }, 13, (x, v) => [x * .36, 1.02 + v * .36, .1], [10, 1, 0, 0]));
  for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU, c = [cos(a) * 1.36, -.66, sin(a) * 1.02], m = [10, 0, 0, 0], lead = k % 3 === 1;
    parts.push([2.4, ball([c[0], c[1] + .2, c[2]], .085, m)], [3.2, () => { const t = rnd() * TAU, h = rnd(), q = .15 * sqrt(1 - h * h); return [[c[0] + cos(t) * q, c[1] - .09 + h * .17, c[2] + sin(t) * q * .7], m]; }], [2, () => { const u = rnd(), end = [cos(a) * .72, -.72, sin(a) * .5]; return [[c[0] + (end[0] - c[0]) * u, -.75 + sin(u * PI) * .16, c[2] + (end[2] - c[2]) * u], [15, .3 + hash(k) * .2, u, hash(k * 2.7)]]; }]);
    if (lead) parts.push([1.5, () => { const t = rnd() * TAU; return [[c[0] + cos(t) * .2, c[1] - .1, c[2] + sin(t) * .2], [15, .5, t / TAU, 0]]; }]); } return parts;
}
/* Contact: a letter that writes itself out of its envelope, and planes that carry it. */
function letter() {
  const parts = [], w = 1.08, y0 = -.82, y1 = .38, z = .09, F = [16, 0, 0, 0], L = [17, 0, 0, 0];
  parts.push(...box(-w, w, y0, y1, -z, z, 1.9), quad([-w, y0, -z], [w, y0, -z], [w, y1, -z], [-w, y1, -z], 4), quad([-w, y0, z], [w, y0, z], [0, -.2, z], [0, -.2, z], 6), [2.2, line([-w, y0, z], [0, -.16, z + .02])], [2.2, line([w, y0, z], [0, -.16, z + .02])], [1.8, line([-w, y1, z], [0, -.2, z + .02])], [1.8, line([w, y1, z], [0, -.2, z + .02])]);
  parts.push([2.6, line([-w, 0, 0], [0, -.66, 0], F)], [2.6, line([w, 0, 0], [0, -.66, 0], F)], [2, line([-w, 0, 0], [w, 0, 0], F)], [6, () => { const u = rnd(), v = rnd(); return [[(v * 2 - 1) * w * (1 - u), -.66 * u, 0], F]; }]);
  parts.push(...loop([[-.92, -.72, 0], [.92, -.72, 0], [.92, .3, 0], [-.92, .3, 0]], 2, L), quad([-.92, -.72, 0], [.92, -.72, 0], [.92, .3, 0], [-.92, .3, 0], 2.4, L), stamp({ text: "Let's talk" }, 17, (x, y) => [x * .74, -.02 + y * .74, .02], L)); for (let i = 0; i < 3; i++) parts.push([.9, line([-.7, -.3 - i * .13, .01], [.1 + hash(i + 3) * .6, -.3 - i * .13, .01], L)]);
  const N = [0, 0, .3], A = [.21, .045, -.2], B = [-.21, .045, -.2], M = [0, .02, -.17], K = [0, -.09, -.18]; for (let k = 0; k < 3; k++) { const m = [18, k / 3, 0, 0]; parts.push([.9, line(N, A, m)], [.9, line(N, B, m)], [.7, line(N, K, m)], [.6, line(A, M, m)], [.6, line(B, M, m)], [.5, line(M, K, m)], quad(N, A, M, M, 1.6, m), quad(N, B, M, M, 1.6, m), quad(N, M, K, K, .7, m), [4.4, () => { const u = rnd(); return [[(rnd() - .5) * .014, (rnd() - .5) * .014, 0], [18, k / 3, .05 + u * .16, 1 + u]]; }]); }
  return parts;
}
// In the order of the topics.
// Skills opens on its first technology, and Experience holds one form for each internship.
export const BUILDERS = [engine, () => picture({ icon: 'react' }), shop, book, letter], SECOND = association;
export const makeForm = (i, n) => cloud(n, BUILDERS[i]());
export const makeSecond = n => cloud(n, SECOND()), makePicture = (what, n) => cloud(n, picture(what));

export const LIVE = `uniform float orb;
vec3 spin(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
vec3 route(float a){return vec3(1.95*cos(a),.3+.62*sin(a*2.+.6),1.25*sin(a));}
vec3 live(vec3 p,vec4 m,mat4 mv,out float g){int k=int(m.x+.5);g=1.;
if(k==2){float q=fract(t*m.y+m.z);p.xz=spin(p,q*5.).xz*mix(1.,.3,q);p.y+=q*m.w;g=sin(q*3.1416)*2.3;}
else if(k==4){float q=fract(t*.2+m.y),a=3.1416*smoothstep(.04,.62,q),s=p.x;float b=a-sin(a)*.75*(s-.35);p=vec3(cos(b)*s,-.6+sin(b)*s+.03,p.z);g=smoothstep(0.,.06,q)*smoothstep(.86,.66,q)*1.1;}
else if(k==6){float T=t*.5+m.y*.34+3.,q=fract(T);p=spin(p,(floor(T)+smoothstep(.0,.62,q))*1.5708*(abs(m.y)<.5?-1.:1.));p.y*=1.+.09*sin(q*3.1416);g=.8+.8*sin(min(q/.62,1.)*3.1416);}
else if(k==10){p+=m.y>.5?vec3(0.,.03*sin(t*1.3),0.):.005*sin(vec3(37.,29.,41.)*t);}
// A picture: a light reads across it, and the voice ripples through it.
else if(k==13){float s=fract(t*.19)*5.-2.5-p.x-p.y*.35;p.z+=.03*sin(p.x*3.+t*1.7)+band.y*.2*sin(p.x*6.-t*10.);p*=1.+band.x*.07;g=m.y*(1.1+band.y*.8)+exp(-s*s*9.)*1.3+step(.985,m.z)*max(0.,sin(t*3.+m.z*900.))*2.;}
// An order leaves the phone and lands at the door.
else if(k==14){float q=fract(t*.17+m.y),e=q*q*(3.-2.*q);vec3 a=vec3(.95,-.1,.72),b=vec3(.08,-.72,.72);p=spin(p*(.35+.65*sin(min(q*1.15,1.)*3.1416)),t*1.4+m.y*9.);p+=mix(a,b,e)+vec3(0.,sin(e*3.1416)*.78,sin(e*3.1416)*.34);g=1.9*smoothstep(0.,.1,q)*smoothstep(1.,.88,q);}
else if(k==15){float h=fract(t*m.y+m.w)*1.35,d=h-m.z;g=.4+(d>0.?exp(-d*7.):0.)*3.4;}
// The envelope opens, its letter rises, is read and goes back.
else if(k==16){float q=fract(t*.115+.13),a=3.02*(smoothstep(.02,.13,q)-smoothstep(.88,.98,q));p=vec3(p.x,.38+cos(a)*p.y,.1+sin(a)*-p.y*.9);g=1.2;}
else if(k==17){float q=fract(t*.115+.13),r=smoothstep(.12,.3,q)-smoothstep(.76,.89,q);p.y+=r*1.02;p.z+=sin(p.y*2.+t*1.5)*.03*r+r*.02;g=.35+r*1.25;}
// Paper planes follow one route; a trail lags behind each.
else if(k==18){float a=(t*.085+m.y-m.z)*6.28318;vec3 o=route(a),f=normalize(route(a+.03)-o),s=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,s);float r=cos(a*2.+.6)*.55;vec3 S=s*cos(r)+u*sin(r),W=cross(f,S);p=o+(S*p.x+W*p.y+f*p.z)*1.15;g=m.w>.5?pow(max(0.,2.-m.w),2.)*1.5:2.1;}
return p;}`;
