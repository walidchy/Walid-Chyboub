// Fifteen project worlds, lit by the disk at the centre. Their skins are grown once
// in surface.mjs; here they turn, wear their weather, air and rings, and carry
// something from the product each one stands for.
import * as THREE from '../vendor/three/three.module.min.js';
import { LENS } from './hole.mjs';
import { BLOCK } from './surface.mjs';
import { rnd } from './stars.mjs';
import { kit, box } from '../workshop/kit.mjs';
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// kind: 0 gas giant, 1 living world with city lights, 2 molten, 3 ice, 4 cratered rock.
// seed: where its ground is cut from the noise; another number is another world, so it does not follow the order of the projects.
// a is where a world stands when the map opens: spread so that none hides another from the first view.
export const LOOK = {
  'athar': { seed: 52.37, r: 1.45, orbit: 20.4, a: 1.5, tilt: .06, kind: 4, c: ['#3b1a0b', '#e0962f', '#f7ead2'], escort: 'zellige' },
  'assas': { seed: 56.13, r: 1.3, orbit: 18.2, a: 1.12, tilt: .07, kind: 1, c: ['#0e0b33', '#6d52d8', '#ffe2b4'], escort: 'walls' },
  'aman': { seed: 18.81, r: 1.32, orbit: 19.4, a: 3.69, tilt: -.09, kind: 3, c: ['#103294', '#36a6eb', '#e9fffc'], escort: 'aurora' },
  'devbrain-ai': { seed: 0.31, r: 1.65, orbit: 10.2, a: 1.83, tilt: .05, kind: 0, c: ['#24124f', '#7b52ff', '#e3d5ff'], ring: 1, escort: 'code' },
  'sentinel-ai': { seed: 4.01, r: 1.45, orbit: 14.6, a: 3.13, tilt: -.06, kind: 1, c: ['#04302e', '#12b891', '#b9ffe9'], escort: 'satellites' },
  'lifeos': { seed: 7.71, r: 1.75, orbit: 18.8, a: 4.98, tilt: .07, kind: 0, c: ['#5c2c08', '#e39a3c', '#ffecc2'], ring: 2, escort: 'moons' },
  'autosphere': { seed: 22.51, r: 1.15, orbit: 9.9, a: 1.05, tilt: -.07, kind: 4, c: ['#3a0d08', '#d2502f', '#ffc7a3'], escort: 'cars' },
  'food-relay': { seed: 33.61, r: 1.2, orbit: 15.4, a: 2.1, tilt: .09, kind: 1, c: ['#3a1450', '#e9a21c', '#ffedb0'], escort: 'relay' },
  'moviesports': { seed: 26.21, r: 1.25, orbit: 19.6, a: 4.11, tilt: -.08, kind: 0, c: ['#3d0b45', '#d254d6', '#ffd4f7'], ring: 1, escort: 'moons' },
  'security-lab': { seed: 41.01, r: 1.05, orbit: 10.4, a: 4.76, tilt: .1, kind: 2, c: ['#120504', '#ff5a1c', '#ffd27a'], escort: 'aurora' },
  'notebookcw': { seed: 37.31, r: 1.4, orbit: 15.2, a: 0.76, tilt: -.05, kind: 3, c: ['#071c4d', '#3f8dff', '#e2f0ff'], ring: 1, escort: 'pages' },
  'books-library': { seed: 44.71, r: 1.15, orbit: 20.2, a: 4.43, tilt: .06, kind: 4, c: ['#3c2a08', '#d9b34a', '#fff2c4'], escort: 'books' },
  'daleel': { seed: 29.91, r: 1.25, orbit: 14.4, a: 1.38, tilt: -.09, kind: 1, c: ['#062f3a', '#1cc2b4', '#fff0c9'], escort: 'satellites' },
  'nexus': { seed: 11.41, r: 1.55, orbit: 12.4, a: 6.12, tilt: -.04, kind: 3, c: ['#062a3a', '#35c6e6', '#dffaff'], escort: 'satellites' },
  'genesis': { seed: 15.11, r: 1.5, orbit: 16.4, a: 0.36, tilt: .08, kind: 1, c: ['#12330f', '#8ee25c', '#f0ffd2'], escort: 'moons' },
};
// A project added later gets a world of its own before anyone designs one.
const spare = i => ({ seed: 60 + i * 3.7, r: 1.2, orbit: 22 + i % 3 * 1.6, a: i * 2.4, tilt: .04, kind: i % 5, c: ['#0b2140', '#5b8cf0', '#e2ecff'], escort: 'moons' });
// A star of zellige: the outline of two squares, one turned by an eighth of a turn, cut a little narrower underneath.
const khatam = () => { const star = new THREE.CylinderGeometry(1, .94, .24, 16).toNonIndexed(), at = star.attributes.position; for (let i = 0; i < at.count; i++) if (Math.round(Math.atan2(at.getX(i), at.getZ(i)) / TAU * 16) % 2) at.setXYZ(i, at.getX(i) * .765, at.getY(i), at.getZ(i) * .765); star.computeVertexNormals(); return star; };
// Glaze keeps a little of its colour in the shade, as the worlds do.
const glaze = () => { const m = new THREE.MeshStandardMaterial({ roughness: .24, metalness: 0 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.3;'); }; return m; };
// Emerald and saffron along the edges, cobalt and clay in the middle, ivory between them.
const GLAZES = [['#0f5f47', '#b0700f'], ['#a99d86'], ['#1a4597', '#82401f']];
// How much air each kind holds, how much of it is cloud, and how grainy its ground is from close by.
const AIR = [.8, 1, .34, .42, .1], VEIL = [0, 1, 0, .3, 0], GRAIN = [.12, .7, 1, .6, 1], RIM = [0, 2.05, 2.45];

// The rings: fine lanes with one wide gap. The same lanes dim the light that falls through them on the globe.
const LANES = `float lanes(float r,float end){float n=tn(vec3(r*13.,seed,0.))*.42+tn(vec3(r*41.,seed,3.))*.34+tn(vec3(r*127.,seed,6.))*.24,k=(r-1.38)/(end-1.38);return smoothstep(0.,.05,k)*smoothstep(1.,.95,k)*mix(.3,1.,smoothstep(.28,.66,n))*mix(.55,1.,smoothstep(.1,.42,k))*(1.-.92*smoothstep(.022,.012,abs(k-.66)));}`;
const TURN = 'vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;';
const GLOBE = {
  vertexShader: `varying vec3 p,w,n,kl;varying vec2 u;void main(){p=position;u=uv;n=normalize(mat3(modelMatrix)*normal);kl=normalize(-modelMatrix[3].xyz*mat3(modelMatrix));${TURN}}`,
  fragmentShader: `uniform mat4 modelMatrix;uniform sampler2D skin,relief,clouds;uniform float t,seed,lit,dim,ring,air,veil,grain,heat,town,fill;uniform vec3 b,c;varying vec3 p,w,n,kl;varying vec2 u;${BLOCK}${LANES}
  void main(){vec3 q=normalize(p),east=normalize(vec3(q.z,0.,-q.x)+1e-5),north=normalize(vec3(0.,1.,0.)-q*q.y+1e-5);vec4 s=texture2D(skin,u),g=texture2D(relief,u);vec3 col=s.rgb*s.rgb;vec2 slope=(g.rg*255.-128.)/127.;float shine=s.a;
    // Close by, a finer grain takes over where the texture runs out.
    float close=(1.-smoothstep(.0016,.0075,length(fwidth(q))))*grain;if(close>.01){float e=tf(q*46.),x=tf((q+east*.004)*46.),y=tf((q+north*.004)*46.);col*=1.+(e-.5)*.7*close*(1.-shine*.9);slope+=vec2(x-e,y-e)*1.5*close*(1.-shine);}
    vec3 N=normalize(mat3(modelMatrix)*normalize(q-east*slope.x-north*slope.y)),S=normalize(n),V=normalize(cameraPosition-w),K=normalize(-w);
    float up=dot(S,K),day=dot(N,K),f=clamp(1.-max(dot(S,V),0.),0.,1.),cl=0.,sh=0.;
    if(veil>0.){float drift=seed*.37+t*.0012,sn=max(.12,sqrt(1.-q.y*q.y));cl=texture2D(clouds,vec2(u.x+drift,u.y)).r*veil;vec2 to=vec2(dot(kl,east)/(6.2831853*sn),dot(kl,north)/3.14159265)*.014;sh=texture2D(clouds,vec2(u.x+drift,u.y)+to).r*veil;}
    float rs=1.;if(ring>0.&&kl.y*q.y<0.){vec3 h=q-kl*(q.y/kl.y);float r=length(h.xz);if(r>1.38&&r<ring)rs=1.-.78*lanes(r,ring);}
    // Light: warm white, redder and softer where it passes through the air along the edge of night.
    float gate=smoothstep(-.05-.07*air,.16,up),l=mix(max(day,0.),smoothstep(-.1,1.,day),.22*air)*gate;vec3 sun=mix(vec3(1.95,.86,.36),vec3(1.72,1.6,1.45),smoothstep(-.04,.1+.3*air,up));
    // The night is lit by the galaxy itself, faintly; seen from afar a little more, so that a world is known by its colour.
    vec3 dark=vec3(.012,.016,.028)*(1.+.6*N.y)+vec3(.95,1.,1.12)*fill*(.35+.65*max(dot(N,V),0.));col*=1.-.55*sh*(1.-cl);vec3 o=col*(1.-cl)*(sun*l*rs+dark);
    o+=vec3(.86,.89,.93)*cl*(sun*mix(l,max(up,0.)*gate,.6)*rs*.92+dark*.8);
    vec3 H=normalize(K+V);float nh=max(dot(mix(S,N,.35),H),0.),wet=shine*(1.-cl)*(1.-sh*.6)*gate*rs;o+=sun*wet*(pow(nh,190.)*.75+pow(nh,26.)*.085)*(.35+1.4*pow(f,3.));
    float night=smoothstep(.1,-.1,up);o+=vec3(1.7,1.02,.45)*g.b*town*night*(1.-cl*.85)*1.5;
    if(heat>0.){float k=g.b*(.82+.18*sin(t*.7+tn(q*6.)*18.));o+=mix(vec3(.5,.045,.005),mix(b*vec3(1.5,1.2,1.),c*1.9,smoothstep(.55,1.,k)),smoothstep(.08,.6,k))*k*heat;}
    // The air seen edge on, bright on the day side and gone in the night.
    vec3 sky=mix(vec3(.22,.46,1.),mix(b,c,.3),.62);float haze=pow(f,3.4)*air*smoothstep(-.22,.4,up);o=mix(o,sky*sun*.62,haze*.8);
    o+=b*lit*(.035+pow(f,2.4)*.9);gl_FragColor=vec4(o*(1.-dim*.8),1.);}`
};
// Air over the horizon: it thins with height, reddens at dusk and glows when the light is behind it.
const HALO = 1.16, AIRY = {
  vertexShader: `varying vec3 w;void main(){${TURN}}`,
  fragmentShader: `uniform vec3 b,c,at;uniform float size,lit,dim,air;varying vec3 w;void main(){vec3 d=normalize(w-cameraPosition),o=cameraPosition-at,K=normalize(-at),q=o-d*dot(o,d);float R=length(q)/size,h=max(R-1.,0.),fade=smoothstep(${(HALO - 1).toFixed(2)},.05,h),day=dot(q,K)/max(length(q),1e-4);
    vec3 sky=mix(vec3(.22,.46,1.),mix(b,c,.3),.62);float dusk=smoothstep(.34,.0,day)*smoothstep(-.42,-.05,day),back=pow(max(dot(d,K),0.),7.)*smoothstep(-.9,-.1,day);
    vec3 glow=mix(sky,vec3(1.,.4,.14),dusk*.75)*(exp(-h/.018)*.85+exp(-h/.05)*.16)*air*(smoothstep(-.28,.5,day)*.95+back*1.5);
    gl_FragColor=vec4((glow+b*lit*exp(-h/.045)*.75)*fade*(1.-dim*.8),1.);}`
};
const RING = {
  vertexShader: `varying vec3 p,w,up;void main(){p=position;up=normalize(mat3(modelMatrix)*vec3(0.,1.,0.));${TURN}}`,
  fragmentShader: `uniform float size,girth,t,lit,dim,seed,ring;uniform vec3 b,c,at;varying vec3 p,w,up;${BLOCK}${LANES}void main(){float r=length(p)/girth,a=lanes(r,ring);if(a<.004)discard;float tone=tn(vec3(r*7.,seed,9.));float fine=1.-smoothstep(.002,.014,fwidth(r));if(fine>.01)a*=mix(1.,.45+1.1*tn(p*70./girth),fine*.6);
    vec3 K=normalize(-w),q=w-at,E=normalize(cameraPosition-w);float s=dot(q,-K),d=length(q+K*s),sh=s>0.?smoothstep(size*.95,size*1.05,d):1.;
    // Lit from the side it is seen from it reflects; from the other side the light comes through the thin lanes.
    float same=step(0.,dot(up,K)*dot(up,E)),through=mix(.62*(1.-a*.7),1.,same),spark=pow(max(dot(-E,K),0.),6.)*(1.-same);vec3 ice=mix(mix(b,vec3(.6,.52,.44),.5),mix(c,vec3(.93,.9,.85),.6),tone);
    gl_FragColor=vec4(ice*(vec3(1.5,1.38,1.22)*sh*through*(1.+spark*1.6)+.02+lit*b)*(1.-dim*.8),a*.92);}`
};
// Curtains of light round the magnetic poles.
const AURORA = {
  vertexShader: `uniform float t;varying float h,k;varying vec3 w,n,q;void main(){h=uv.y;q=position;n=normalize(mat3(modelMatrix)*vec3(position.x,0.,position.z));${TURN}k=dot(normalize(mat3(modelMatrix)*position),normalize(-modelMatrix[3].xyz));}`,
  fragmentShader: `uniform float t,dim;uniform vec3 b,c;varying float h,k;varying vec3 w,n,q;${BLOCK}void main(){float a=atan(q.z,q.x),y=sign(q.y)*4.,fold=tn(vec3(cos(a)*3.+t*.07,sin(a)*3.,y)),ray=tn(vec3(cos(a)*21.+t*.3,sin(a)*21.,y+t*.12)),edge=pow(clamp(1.-abs(dot(n,normalize(cameraPosition-w))),0.,1.),1.5);
    float l=(.05+smoothstep(.36,.78,fold))*(.12+1.5*ray*ray)*exp(-h*3.6)*smoothstep(0.,.05,h)*(.35+edge)*mix(.85,.07,smoothstep(-.15,.25,k));gl_FragColor=vec4(mix(mix(vec3(.12,1.,.52),b,.55),mix(vec3(.66,.2,1.),c,.35),smoothstep(.08,.7,h))*l*1.5*(1.-dim),1.);}`
};

export function makeWorlds(projects, U, phone) {
  const root = new THREE.Group(), globe = new THREE.SphereGeometry(1, phone ? 56 : 80, phone ? 36 : 52), small = new THREE.SphereGeometry(1, 36, 24), ball = new THREE.SphereGeometry(1, 28, 18), shell = new THREE.SphereGeometry(HALO, 48, 32), haze = new THREE.SphereGeometry(HALO, 28, 18), block = new THREE.BoxGeometry(1, 1, 1), o = new THREE.Object3D(), tint = new THREE.Color(), gone = [];
  // Small things out there are lit by the same light as the worlds: it comes from the centre of the map.
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .5 }), matt = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .85, metalness: 0, side: THREE.DoubleSide });
  let craft; const satellite = () => craft ??= kit().add(box(.2, .2, .3, .03, 1), '#c9ced6').add(box(.1, .1, .12, .02, 1), '#e0a245', [0, 0, .2]).add(box(.62, .015, .22, .004, 1), '#27457f', [.46, 0, 0]).add(box(.62, .015, .22, .004, 1), '#27457f', [-.46, 0, 0]).add(box(.04, .03, .24, .004, 1), '#d8dce2', [.14, 0, 0]).add(box(.04, .03, .24, .004, 1), '#d8dce2', [-.14, 0, 0]).mesh(lit).geometry;
  const level = { value: null }, moonSkin = { value: null }, moonRelief = { value: null };
  const list = projects.map((p, i) => {
    const L = LOOK[p.slug] || spare(i), C = L.c.map(h => new THREE.Color(h)), end = RIM[L.ring || 0];
    const own = { ...U, skin: { value: null }, relief: { value: null }, clouds: level, a: { value: C[0] }, b: { value: C[1] }, c: { value: C[2] }, at: { value: V() }, size: { value: L.r }, girth: { value: L.r }, seed: { value: L.seed }, lit: { value: 0 }, dim: { value: 0 }, rise: { value: 1 }, ring: { value: end }, air: { value: AIR[L.kind] }, veil: { value: 0 }, grain: { value: GRAIN[L.kind] }, heat: { value: L.kind === 2 ? 2.6 : 0 }, town: { value: L.kind === 1 ? 1 : 0 } };
    const g = new THREE.Group(), lean = new THREE.Group(); lean.rotation.set(.3 + rnd() * .3, 0, (rnd() - .5) * .8); g.add(lean); root.add(g);
    const body = new THREE.Mesh(globe, new THREE.ShaderMaterial({ uniforms: own, ...GLOBE })); body.scale.setScalar(L.r); body.renderOrder = 1; body.userData.i = i; lean.add(body);
    const air = new THREE.Mesh(shell, new THREE.ShaderMaterial({ uniforms: own, ...add, side: THREE.BackSide, ...AIRY })); air.scale.setScalar(L.r); air.renderOrder = 2; g.add(air);
    if (L.ring) { const ring = new THREE.Mesh(new THREE.RingGeometry(L.r * 1.37, L.r * end, 144, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: own, transparent: true, side: THREE.DoubleSide, depthWrite: false, ...RING })); ring.renderOrder = 3; lean.add(ring); }
    const esc = new THREE.Group(), spin = []; (L.ring ? lean : g).add(esc);
    const belt = (geo, mat, n, place) => { const m = new THREE.InstancedMesh(geo, mat, n); for (let k = 0; k < n; k++) { const a = k / n * TAU; o.position.set(0, 0, 0); o.rotation.set(0, -a, 0); o.scale.setScalar(1); place(k, a, R => o.position.set(Math.cos(a) * R, 0, Math.sin(a) * R)); o.updateMatrix(); m.setMatrixAt(k, o.matrix); } m.frustumCulled = false; const h = new THREE.Group(); h.add(m); esc.add(h); spin.push(h); return h; };
    const paint = (h, colour) => { const m = h.children[0]; for (let k = 0; k < m.count; k++) m.setColorAt(k, colour(k)); return h; };
    const jitter = s => (rnd() - .5) * s, few = phone ? .5 : 1;
    // Loose pages drift among the ice of the ring.
    if (L.escort === 'pages') belt(block, matt, 90 * few, (k, a, at) => { at(L.r * (1.42 + rnd() * .6)); o.position.y = jitter(.05); o.rotation.set(jitter(2.4), rnd() * TAU, jitter(2.4)); o.scale.set(.045, .002, .062).multiplyScalar(.7 + rnd() * .7); });
    // Shelves of bound books, in the colours of old bindings.
    if (L.escort === 'books') paint(belt(block, matt, 270 * few, (k, a, at) => { at(L.r * (1.52 + (k % 3) * .11)); o.position.y = jitter(.03); o.rotation.y += Math.PI / 2; o.scale.set(.012 + rnd() * .016, .062 + rnd() * .03, .046 + rnd() * .012); }), k => tint.setHSL([.09, .02, .58, .36, .07][k % 5], .26 + rnd() * .16, .13 + rnd() * .15)).rotation.x = .38;
    // A wall of zellige that goes round: five rows of glazed stars, each half a step on from the row before, so that their points meet.
    if (L.escort === 'zellige') { const n = 72, step = TAU / n; paint(belt(khatam(), glaze(), n * 5, k => { const row = k % 5, a = ((k - row) / 5 + row % 2 / 2) * step, R = L.r * 1.46 * (1 + step / 2) ** row; o.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); o.rotation.set(jitter(.07), -a, jitter(.07)); o.scale.setScalar(R * step * .345); }), k => { const row = GLAZES[Math.min(k % 5, 4 - k % 5)]; return tint.set(row[Math.floor(k / 5) % row.length]); }).rotation.x = -.3; }
    // The red wall of an old city goes round, with merlons in steps and a lantern on each tower. One lantern more walks along it: the guard's.
    if (L.escort === 'walls') {
      const n = 72, each = 12, R = L.r * 1.5, step = TAU / n, high = L.r * .13, lean = .34, hue = ['#8f3a22', '#b9512f', '#d2683f'];
      const wall = paint(belt(block, glaze(), n * 3, k => {
        const i = k % n, row = (k - i) / n, tower = i % each ? 1 : 1.75, a = i * step; o.position.set(Math.cos(a) * R, high * (tower - .5 + [-.5, .1, .3][row]), Math.sin(a) * R);
        o.rotation.set(0, -a, 0); o.scale.set(L.r * (tower > 1 ? .1 : .05), high * [tower, .2, .2][row], R * step * [1.02, .58, .28][row]); if (!row) o.position.y = high * (tower - 1) / 2;
      }), k => tint.set(hue[(k - k % n) / n])); wall.rotation.x = lean;
      const flames = (count, size) => { const pts = new THREE.BufferGeometry(); pts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, (_, k) => { const a = k / count * TAU; return [Math.cos(a) * R * 1.01, high * 1.9, Math.sin(a) * R * 1.01]; }).flat()), 3));
        const m = new THREE.Points(pts, new THREE.ShaderMaterial({ uniforms: { ...own, big: { value: size } }, ...add, vertexShader: 'uniform float t,px,big;varying float k;void main(){vec4 m=modelMatrix*vec4(position,1.),v=viewMatrix*m;gl_Position=projectionMatrix*v;float d=-v.z;k=(.82+.18*sin(t*5.3+position.x*7.))*smoothstep(130.,24.,d);gl_PointSize=clamp(px*big/d,3.*px,26.*px);}', fragmentShader: 'uniform float dim;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.62,.2)*k*(exp(-d*d*16.)*2.2+exp(-d*d*3.)*.55)*smoothstep(1.,.6,d)*(1.-dim),1.);}' })); m.frustumCulled = false; m.renderOrder = 3; return m; };
      wall.add(flames(n / each, 90)); const round = new THREE.Group(); round.add(flames(1, 190)); round.rotation.x = lean; round.fast = 2.6; esc.add(round); spin.push(round);
    }
    // Lines of code: fine strokes of violet light, short words and long ones, on four tracks along the inner edge of the ring.
    if (L.escort === 'code') paint(belt(block, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 168 * few, (k, a, at) => { at(L.r * (1.255 + (k % 4) * .026)); o.scale.set(.0055, .003, .02 + rnd() ** 2 * .13); }), k => tint.copy(C[1]).lerp(C[2], k % 7 ? .12 : .6).multiplyScalar(k % 7 ? 1.05 : .8));
    if (L.escort === 'moons') for (let m = 0; m < 3; m++) { const s = new THREE.Mesh(ball, new THREE.ShaderMaterial({ uniforms: { ...own, skin: moonSkin, relief: moonRelief, size: { value: .085 + m * .045 }, air: { value: 0 }, ring: { value: 0 }, heat: { value: 0 }, town: { value: 0 }, veil: { value: 0 }, grain: { value: 1 } }, ...GLOBE })); s.scale.setScalar(.085 + m * .045); s.rotation.set(m, m * 2, 0); s.position.x = L.r * ((end || 1.6) + .35 + m * .42); const h = new THREE.Group(); h.rotation.set(m * .3 - .3, m * 2, 0); h.add(s); esc.add(h); spin.push(h); }
    // Night traffic: headlights on great circles, bright only on the dark side.
    if (L.escort === 'cars' || L.escort === 'relay') { const low = L.escort === 'cars'; for (let k = 0; k < (low ? 8 : 6); k++) { const path = new THREE.Mesh(new THREE.TorusGeometry(L.r * (low ? 1.006 : 1.09 + rnd() * .14), low ? .0045 : .0035, 4, 110, low ? TAU : 2.4), new THREE.ShaderMaterial({ uniforms: { ...own, k: { value: rnd() }, v: { value: .05 + rnd() * .07 }, day: { value: low ? .1 : .55 } }, ...add, vertexShader: 'varying float u,s;void main(){u=uv.x;vec4 m=modelMatrix*vec4(position,1.);s=dot(normalize(m.xyz-modelMatrix[3].xyz),normalize(-modelMatrix[3].xyz));gl_Position=projectionMatrix*viewMatrix*m;}', fragmentShader: `uniform float t,k,v,dim,day;uniform vec3 b,c;varying float u,s;void main(){float q=fract(u*${low ? '5.' : '1.'}-t*v*${low ? '3.' : '1.'}+k);gl_FragColor=vec4((b*.05+mix(b,vec3(1.,.86,.66),.75)*(pow(max(q,1e-4),24.)*2.6+${low ? 'pow(max(fract(u*37.-t*v*9.),1e-4),30.)*.7' : '0.'}))*mix(1.,day,smoothstep(-.15,.2,s))*(1.-dim),1.);}` })); path.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); path.renderOrder = 3; esc.add(path); } }
    if (L.escort === 'aurora') for (const s of [1, -1]) { const lo = .4, hi = .45, R = L.r * 1.012, H = L.r * 1.1, m = new THREE.Mesh(new THREE.CylinderGeometry(Math.sin(hi) * H, Math.sin(lo) * R, Math.cos(hi) * H - Math.cos(lo) * R, 120, 1, true).translate(0, (Math.cos(hi) * H + Math.cos(lo) * R) / 2, 0), new THREE.ShaderMaterial({ uniforms: own, ...add, side: THREE.DoubleSide, ...AURORA })); if (s < 0) m.rotation.x = Math.PI; m.renderOrder = 3; const h = new THREE.Group(); h.rotation.set(.16, 0, .12); h.add(m); lean.add(h); }
    // Satellites on three shells, each with a glint that catches the light as it turns.
    if (L.escort === 'satellites') for (let s = 0; s < 3; s++) {
      const R = L.r * (1.2 + s * .13), n = phone ? 5 : 8, h = new THREE.Group(), m = new THREE.InstancedMesh(satellite(), lit, n), at = new Float32Array(n * 3); h.rotation.set(.5 + s * .85, s * 1.9, s * .6); h.fast = 2.4 - s * .5;
      for (let k = 0; k < n; k++) { const a = k / n * TAU + s; o.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); o.position.toArray(at, k * 3); o.rotation.set(rnd() * .8, -a, rnd() * .8); o.scale.setScalar(.056); o.updateMatrix(); m.setMatrixAt(k, o.matrix); } m.frustumCulled = false;
      const pts = new THREE.BufferGeometry(); pts.setAttribute('position', new THREE.BufferAttribute(at, 3)); const wink = new THREE.Points(pts, new THREE.ShaderMaterial({ uniforms: own, ...add, vertexShader: 'uniform float t,px;varying float k;void main(){vec4 m=modelMatrix*vec4(position,1.),v=viewMatrix*m;gl_Position=projectionMatrix*v;float d=-v.z,s=sin(t*1.1+position.x*9.+position.z*5.);k=(.4+pow(max(s,0.),18.)*2.)*smoothstep(60.,14.,d);gl_PointSize=clamp(px*26./d,1.5,5.*px);}', fragmentShader: 'uniform vec3 c;uniform float dim;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(c,vec3(1.),.4)*k*exp(-d*d*4.)*smoothstep(1.,.7,d)*(1.-dim),1.);}' })); wink.frustumCulled = false; wink.renderOrder = 3; h.add(m, wink); esc.add(h); spin.push(h);
    }
    // Its orbit.
    const orbit = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 220 }, (_, k) => { const a = k / 220 * TAU; return V(Math.cos(a) * L.orbit, Math.sin(a) * Math.sin(L.tilt) * L.orbit, Math.sin(a) * L.orbit); })), new THREE.ShaderMaterial({ uniforms: own, ...add, vertexShader: `uniform vec3 at;varying float d,e;${LENS}void main(){vec4 m=modelMatrix*vec4(position,1.);d=distance(m.xyz,at);e=min(distance(m.xyz,cameraPosition),length(cameraPosition)*2.-10.);gl_Position=projectionMatrix*lens(viewMatrix*m);}`, fragmentShader: 'uniform vec3 b;uniform float lit,dim,birth,rise,trace;varying float d,e;void main(){gl_FragColor=vec4(mix(b,vec3(.6,.72,1.),.35)*(.055+.34*exp(-d*.3)+lit*.4)*(1.-dim*.7)*birth*rise*trace*smoothstep(2.,14.,e),1.);}' })); orbit.renderOrder = 5; root.add(orbit);
    // The ring or the shelves round it, as a disk with a direction: the names on the map keep clear of it.
    const hoop = L.ring ? { r: end, n: V(0, 1, 0).applyEuler(lean.rotation) } : L.escort === 'books' ? { r: 1.78, n: V(0, Math.cos(.38), Math.sin(.38)) } : L.escort === 'zellige' ? { r: 1.78, n: V(0, Math.cos(.3), -Math.sin(.3)) } : L.escort === 'walls' ? { r: 1.6, n: V(0, Math.cos(.34), Math.sin(.34)) } : null;
    return { p, L, g, lean, body, air, spin, own, hoop, r: L.r, pos: V(), vel: V(), lit: 0, dim: 0, rise: 1, speed: 1.15 / L.orbit ** 1.5 };
  });
  root.list = list;
  const was = V();
  root.step = (T, dt) => { for (const w of list) {
    const a = w.L.a + T * w.speed; was.copy(w.pos); w.pos.set(Math.cos(a) * w.L.orbit, Math.sin(a) * Math.sin(w.L.tilt) * w.L.orbit, Math.sin(a) * w.L.orbit); if (dt > 0 && was.lengthSq()) w.vel.subVectors(w.pos, was).divideScalar(dt); else w.vel.set(0, 0, 0);
    w.g.position.copy(w.pos); w.own.at.value.copy(w.pos); w.body.rotation.y += dt * .05; w.spin.forEach((s, k) => s.rotation.y += dt * .16 * (s.fast || 1) * (k % 2 ? -1 : 1)); w.own.lit.value = w.lit; w.own.dim.value = w.dim; const e = w.rise - 1; w.own.rise.value = w.rise; const s = Math.max(1e-4, 1 + 2.7 * e ** 3 + 1.7 * e * e); w.g.scale.setScalar(s); w.own.size.value = w.L.r * s;
  } };

  /* ---------- skins: one world per frame, the ones already on show first; the visited one again, sharper, a strip at a time on the way there ---------- */
  let skins, fine = -1, wanted = -1, job = null;
  const wear = (w, s) => { w.own.skin.value = s.skin; w.own.relief.value = s.relief; w.own.veil.value = VEIL[w.L.kind]; };
  root.dress = maker => { skins = maker; level.value = maker.blank; for (const w of list) { w.own.skin.value = maker.blank; w.own.relief.value = maker.level; } moonSkin.value = maker.blank; moonRelief.value = maker.level; };
  root.grow = all => {
    if (!skins?.ready) return;
    if (level.value === skins.blank) level.value = skins.clouds();
    if (moonSkin.value === skins.blank) { const s = skins.skin({ kind: 4, c: ['#2a2724', '#8c857c', '#e2ddd4'] }, 91.3, Math.min(512, skins.width)); moonSkin.value = s.skin; moonRelief.value = s.relief; if (!all) return; }
    const bare = list.filter(w => !w.base);
    if (bare.length) { for (const w of all ? bare : [...bare.filter(w => w.rise > 0 && w.rise < 1), bare[0]].filter((w, k, l) => l.indexOf(w) === k)) { w.base = skins.skin(w.L, w.own.seed.value, skins.width); wear(w, w.base); } return; }
    if (wanted !== fine) {
      const w = list[fine]; if (w?.sharp) { wear(w, w.base); w.sharp.free(); w.sharp = null; }
      fine = wanted; job = fine < 0 ? null : skins.grown(list[fine].L, list[fine].own.seed.value, skins.width * 2, 8);
    } else if (job) { const done = job.next().value; if (done) { job = null; list[fine].sharp = done; wear(list[fine], done); } }
  };
  root.focus = i => { wanted = i; };
  // From afar a world is made of fewer corners. `pixels` is the height of the picture; the outline stays within a fifth of one.
  root.simplify = (camera, pixels) => { const span = pixels / (2 * Math.tan(camera.fov * Math.PI / 360)); for (const w of list) { const far = w.r * span / camera.position.distanceTo(w.pos) < 48; w.body.geometry = far ? small : globe; w.air.geometry = far ? haze : shell; } };
  root.ready = () => !!skins && list.every(w => w.base);
  return root;
}
