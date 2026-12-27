// The galaxy: a warm bulge of old stars round the hole, spiral arms of young blue
// ones gathered in knots, glowing gas and dark dust lanes between them, a thin
// halo with its globular clusters above and below the plane, comets, and the
// streaks of a warp jump.
import * as THREE from '../vendor/three/three.module.min.js';
import { NOISE, LENS } from './hole.mjs';
let seed = 4711; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const gauss = () => rnd() + rnd() + rnd() - 1.5;
const TAU = Math.PI * 2, PITCH = 2.35, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const geo = o => { const g = new THREE.BufferGeometry(); for (const k in o) g.setAttribute(k, new THREE.BufferAttribute(o[k][0], o[k][1])); return g; };
export function makeGalaxy(U, phone) {
  const disk = phone ? 42000 : 120000, bulge = phone ? 7000 : 18000, halo = phone ? 1500 : 4200, globs = phone ? 18 : 40, PER = 46, n = disk + bulge + halo + globs * PER;
  const root = new THREE.Group(), p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2), col = new THREE.Color(), v = new THREE.Vector3(), warm = new THREE.Color('#ffc98a'), rose = new THREE.Color('#ff6fa8'), lilac = new THREE.Color('#b9adff'), blue = new THREE.Color('#74aeff'), ice = new THREE.Color('#dfeaff'), gold = new THREE.Color('#ffb869'), ivory = new THREE.Color('#fff1d6');
  // Young stars are born together: knots along the arms, some of them lit pink by their gas.
  const knots = Array.from({ length: phone ? 110 : 260 }, () => { const r = 8.5 + 27 * rnd() ** 1.15, arm = rnd() < .72 ? (rnd() < .5 ? 0 : 2) : (rnd() < .5 ? 1 : 3); return [arm * Math.PI / 2 + Math.log(r / 6) * PITCH + gauss() * .1, r, .3 + rnd() * .85, rnd() < .32]; });
  for (let i = 0; i < disk; i++) {
    const field = rnd() < .2, r = 6.6 + 30 * rnd() ** (field ? .75 : 1.25), arm = rnd() < .72 ? (rnd() < .5 ? 0 : 2) : (rnd() < .5 ? 1 : 3), k = (r - 6.6) / 30;
    const a = field ? rnd() * TAU : arm * Math.PI / 2 + Math.log(r / 6) * PITCH + gauss() * (.34 + .16 * k) + gauss() ** 3 * .5, y = gauss() * (.25 + .5 * (1 - k)) * (field ? 1.8 : 1) * .8;
    p.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    if (k < .2) col.lerpColors(warm, lilac, k * 5); else col.lerpColors(lilac, blue, Math.min(1, (k - .2) * 1.7)); const u = rnd(); if (u < .05 && !field) col.copy(rose); else if (u > .8) col.lerp(ice, .7);
    if (!field && rnd() < .26) { const [ka, kr, spread, pink] = knots[rnd() * knots.length | 0]; p.set([Math.cos(ka) * kr + gauss() * spread, gauss() * spread * .45, Math.sin(ka) * kr + gauss() * spread], i * 3); if (pink && rnd() < .28) col.copy(rose); else col.lerp(ice, .55); }
    const big = rnd() ** 14; col.multiplyScalar(.2 + rnd() * .4 + big * 1.6); col.toArray(c, i * 3); s.set([.7 + rnd() * .8 + big * 3.4, rnd()], i * 2);
  }
  let at = disk;
  // The bulge: old, warm stars in a flattened ball round the hole, densest at its edge.
  for (let i = 0; i < bulge; i++, at++) { const r = 7 + 8.5 * rnd() ** 2.4; v.set(gauss(), gauss() * .55, gauss()).normalize().multiplyScalar(r); v.y *= .8; v.toArray(p, at * 3); const big = rnd() ** 12; col.lerpColors(gold, ivory, rnd()).multiplyScalar((.16 + rnd() * .3 + big * 1.3) * (1.25 - .5 * (r - 7) / 8.5)); col.toArray(c, at * 3); s.set([.65 + rnd() * .7 + big * 2.6, rnd()], at * 2); }
  // The halo: a thin scatter of old stars all round the disk.
  for (let i = 0; i < halo; i++, at++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(11 + 36 * rnd() ** 1.4).toArray(p, at * 3); col.lerpColors(ivory, blue, rnd() * .5).multiplyScalar(.08 + rnd() * .2); col.toArray(c, at * 3); s.set([.6 + rnd() * .6, rnd()], at * 2); }
  // Globular clusters: tight balls of old stars, above and below the plane.
  for (let g = 0; g < globs; g++) { const centre = new THREE.Vector3(gauss(), gauss() * 1.3, gauss()).normalize().multiplyScalar(13 + 27 * rnd()), size = .22 + rnd() * .3; if (Math.abs(centre.y) < 2.5) centre.y = (centre.y < 0 ? -1 : 1) * (2.5 + rnd() * 4); for (let i = 0; i < PER; i++, at++) { v.set(gauss(), gauss(), gauss()).multiplyScalar(size * (.35 + rnd())).add(centre).toArray(p, at * 3); col.lerpColors(gold, ivory, rnd()).multiplyScalar(.2 + rnd() * .45); col.toArray(c, at * 3); s.set([.6 + rnd() * .7, rnd()], at * 2); } }
  const stars = new THREE.Points(geo({ position: [p, 3], c: [c, 3], s: [s, 2] }), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `uniform float t,px,birth,glow,dive;uniform vec3 mouse;attribute vec3 c;attribute vec2 s;varying vec3 k;${LENS}
    void main(){vec3 q=position;float r=length(q.xz),b=smoothstep(0.,1.,birth*1.6-r*.018),a=(1.-b)*(5.+r*.12);q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz*mix(.15,1.,b);q.y+=.12*sin(t*.4+s.y*30.);vec4 v=lens(viewMatrix*modelMatrix*vec4(q,1.));gl_Position=projectionMatrix*v;
    float m=0.;if(mouse.z>.01){vec2 d=(gl_Position.xy/gl_Position.w-mouse.xy)*vec2(mouse.z,1.);m=exp(-dot(d,d)*42.);}float wave=exp(-(r-glow*46.)*(r-glow*46.)*.0484)*step(.001,glow)*(1.-glow);
    float d=-v.z;gl_PointSize=min(s.x*px*(27./d)*(1.+m*.9+wave*1.2),18.*px);// Thin the foreground bulge across the black shadow.
    vec3 center=(viewMatrix*vec4(0.,0.,0.,1.)).xyz;
    float bscreen=length(cross(normalize(v.xyz),center));
    float keep=dot(v.xyz,center)>0.?smoothstep(2.77,4.55,bscreen):1.;
    k=mix(c,vec3(.48,.74,1.)*max(c.r,c.b),dive)*keep*(.78-.53*dive)*(.72+.28*sin(t*(.6+s.y*2.)+s.y*60.))*(1.+m*1.6+wave*4.)*smoothstep(.4,2.5,d)*b;}`, fragmentShader: 'varying vec3 k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k*pow(max(0.,1.-d),1.7),1.);}' }));
  // Draw every fourth star first, then the rest in the same stride. A lower
  // budget now samples every population, including the halo and the clusters.
  const order = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  for (let batch=0, j=0; batch<4; batch++)
    for (let i=batch; i<n; i+=4) order[j++]=i;
  stars.geometry.setIndex(new THREE.BufferAttribute(order,1));
  function budget(ratio, diving) {
    const share = diving ? .25 : ratio < .7 ? .5 : ratio < .88 ? .75 : 1;
    stars.geometry.setDrawRange(0, Math.ceil(share*n));
  }
  // Gas: one thin sheet, shaped by the same spiral, with dark dust lanes on the inner edge of each arm.
  const gas = new THREE.Mesh(new THREE.RingGeometry(5.4, 38, 160, 60).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, ...add, side: THREE.DoubleSide, vertexShader: `varying vec3 q,w;${LENS}void main(){q=position;vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*lens(viewMatrix*m);}`,
    fragmentShader: `uniform float t,birth,dive;varying vec3 q,w;${NOISE}void main(){float r=length(q.xz),a=atan(q.z,q.x),k=(r-6.)/30.;float s=a-log(r/6.)*${PITCH};float n=fbm(vec3(q.xz*.24,t*.02)),f=fbm(vec3(q.xz*.75+n*2.,4.));float A=pow(max(1e-4,.5+.5*cos(s*2.+(n-.5)*1.9)),2.6),B=pow(max(1e-4,.5+.5*cos(s*2.+3.1416+(n-.5)*1.9)),4.)*.4;
    float lane=smoothstep(.36,.62,f)*.85+.15;float m=(A+B)*lane*exp(-k*2.6)*smoothstep(5.4,8.5,r)*smoothstep(38.,24.,r);vec3 c=mix(vec3(1.,.5,.2),mix(vec3(.42,.22,1.),vec3(.08,.3,.95),smoothstep(.15,.7,k)),smoothstep(0.,.2,k));c=mix(c,vec3(1.,.18,.45),smoothstep(.62,.78,fbm(vec3(q.xz*.5,9.)))*.7);
    vec3 e=normalize(cameraPosition-w);float face=mix(.35,1.,smoothstep(.02,.35,abs(e.y)))*smoothstep(1.,7.,distance(cameraPosition,w));c=mix(c,vec3(.14,.32,.55),dive);
    gl_FragColor=vec4((c*m*.3+mix(vec3(1.,.7,.4),vec3(.21,.46,1.),dive)*exp(-max(r-6.,0.)*.34)*smoothstep(5.4,7.2,r)*.16*(.7+.3*n))*face*birth,1.);}` }));
  // Dust: dark lanes on the inner edge of each arm. They are not light, so they are drawn after the stars and dim what lies behind them.
  const dust = new THREE.Mesh(new THREE.RingGeometry(7.2, 35, 128, 44).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec3 q,w;${LENS}void main(){q=position;vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*lens(viewMatrix*m);}`,
    fragmentShader: `uniform float t,birth,dive;varying vec3 q,w;${NOISE}void main(){float r=length(q.xz),a=atan(q.z,q.x),s=a-log(r/6.)*${PITCH};float n=fbm(vec3(q.xz*.24,t*.02)),f=fbm(vec3(q.xz*1.15+n*1.6,2.));float lane=pow(max(0.,.5+.5*cos(s*2.+(n-.5)*1.9-1.05)),5.)+.45*pow(max(0.,.5+.5*cos(s*2.+3.1416+(n-.5)*1.9-1.05)),7.);
    vec3 e=normalize(cameraPosition-w);float face=smoothstep(.04,.4,abs(e.y))*smoothstep(2.,9.,distance(cameraPosition,w));gl_FragColor=vec4(mix(vec3(.014,.007,.006),vec3(.004,.01,.026),dive),lane*smoothstep(.28,.66,f)*smoothstep(7.2,10.5,r)*smoothstep(35.,21.,r)*.62*face*birth);}` }));
  // The nucleus: the light of the bulge, seen from any side. It leaves the hole and its disk clear.
  const core = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: 'varying vec3 q;void main(){vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),T=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);q=R*position.x+T*position.y;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}',
    fragmentShader: 'uniform float birth,dive;varying vec3 q;void main(){float r=length(vec3(q.x,q.y*1.9,q.z)),g=exp(-max(r-6.,0.)*.3)*smoothstep(5.6,8.6,r)*smoothstep(22.,12.,r);gl_FragColor=vec4(mix(vec3(1.,.74,.46),vec3(.18,.41,.89),dive)*g*.115*birth,1.);}' }));
  gas.renderOrder = 3; core.renderOrder = 5; stars.renderOrder = 6; dust.renderOrder = 7; core.frustumCulled = false; root.add(gas, core, stars, dust); root.stars = stars;
  // Far sky.
  const N = 5200, fp = new Float32Array(N * 3), fc = new Float32Array(N * 3), fs = new Float32Array(N);
  for (let i = 0; i < N; i++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(150 + rnd() * 60).toArray(fp, i * 3); col.setHSL(rnd() < .7 ? .6 : .08, .5, .8).multiplyScalar(.2 + rnd() ** 3 * .8); col.toArray(fc, i * 3); fs[i] = .9 + rnd() ** 8 * 2.4; }
  const far = new THREE.Points(geo({ position: [fp, 3], c: [fc, 3], s: [fs, 1] }), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `uniform float t,px;attribute vec3 c;attribute float s;varying vec3 k;${LENS}void main(){gl_Position=projectionMatrix*lens(modelViewMatrix*vec4(position,1.));gl_PointSize=s*px*1.5;k=c*(.8+.2*sin(t+position.x));}`, fragmentShader: 'varying vec3 k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k*max(0.,1.-d),1.);}' }));
  // Emission filaments break up the far sky. Sample directions on the
  // sphere so that the clouds stay fixed as the camera banks and turns.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float dive;varying vec3 d;${NOISE}
    void main(){
      vec3 ray=normalize(d), p=ray*3.6;
      float a=fbm(p), b=fbm(p*1.52+a*2.7);
      float galactic=abs(ray.y+.19*ray.x-.24*ray.z+.46*(a-.5));
      float density=exp(-galactic*3.5);
      float edge=abs(b-.49+.21*(a-.5));
      float ridge=exp(-edge*19.);
      float threads=pow(max(.0,1.-abs(n3(p*24.+b*8.)*2.-1.)),3.);
      vec3 fog=mix(vec3(.074,.115,.27),vec3(.25,.44,.68),dive);
      vec3 c=vec3(.002,.004,.012)+vec3(.008,.017,.04)*smoothstep(.28,.72,a);
      c+=fog*density*(.32*ridge+.25*threads*ridge+.18*smoothstep(.45,.8,b))*(.4+.6*a);
      c*=1.-.69*smoothstep(.49,.64,b);
      gl_FragColor=vec4(c,1.);
    }` }));
  dome.renderOrder = -5; far.renderOrder = -4; far.frustumCulled = stars.frustumCulled = false; const sky = new THREE.Group(); sky.add(dome, far);

  // Comets sweep the rim on long arcs.
  const K = 9, S = 90, cp = new Float32Array(K * S * 2 * 4); for (let i = 0; i < K; i++) for (let j = 0; j < S; j++) for (let e = 0; e < 2; e++) cp.set([i, j / (S - 1), e * 2 - 1, 0], ((i * S + j) * 2 + e) * 4);
  const idx = []; for (let i = 0; i < K; i++) for (let j = 0; j < S - 1; j++) { const o = (i * S + j) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  const cg = geo({ m: [cp, 4], position: [new Float32Array(K * S * 2 * 3), 3] }); cg.setIndex(idx);
  const comets = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: U, ...add, side: THREE.DoubleSide, vertexShader: `uniform float t,birth;uniform vec2 view;attribute vec4 m;varying float u,x;${NOISE}${LENS}
    vec3 at(float s){float i=m.x,r=23.+h1(i*7.1)*17.,a=t*(.05+h1(i*3.3)*.05)*(h1(i*5.)>.5?1.:-1.)+i*2.4-s*(.35+h1(i)*.5)*(h1(i*5.)>.5?1.:-1.),T=(h1(i*9.7)-.5)*1.5,P=h1(i*2.9)*6.28;vec3 p=vec3(cos(a),0.,sin(a))*r;p=vec3(p.x,p.z*sin(T),p.z*cos(T));return vec3(cos(P)*p.x+sin(P)*p.z,p.y,cos(P)*p.z-sin(P)*p.x);}
    void main(){float s=m.y,e=s<.98?.01:-.01;u=s;x=m.z;vec4 A=projectionMatrix*lens(viewMatrix*vec4(at(s),1.)),B=projectionMatrix*lens(viewMatrix*vec4(at(s+e),1.));float nearEnd=min(A.w,B.w);
    u=mix(1.,s,smoothstep(.5,6.,nearEnd));
    if(nearEnd>.15){
      vec2 d=normalize((B.xy/B.w-A.xy/A.w)*view*sign(e)+1e-5);
      A.xy+=vec2(-d.y,d.x)*m.z*mix(4.5,1.6,smoothstep(0.,.06,s))/view*A.w*2.*birth;
    }
    gl_Position=A;}`, fragmentShader: 'varying float u,x;void main(){float l=pow(clamp(1.-u,0.,1.),1.8),d=max(0.,1.-abs(x));gl_FragColor=vec4(vec3(.72,.85,1.)*(l*d*.39+exp(-max(u,0.)*70.)*d*d*1.45),1.);}' }));
  comets.frustumCulled = false; comets.renderOrder = 6;

  // Warp streaks live around the camera.
  const W = 900, wp = new Float32Array(W * 2 * 4); for (let i = 0; i < W; i++) { const a = rnd() * TAU, r = .5 + rnd() ** .6 * 9, z = rnd(); wp.set([a, r, z, 0, a, r, z, 1], i * 8); }
  const warp = new THREE.LineSegments(geo({ m: [wp, 4], position: [new Float32Array(W * 2 * 3), 3] }), new THREE.ShaderMaterial({ uniforms: U, ...add, depthTest: false, vertexShader: `uniform float warp,run;attribute vec4 m;varying vec3 k;void main(){float z=fract(m.z+run)*42.;vec3 p=vec3(cos(m.x)*m.y,sin(m.x)*m.y,-42.+z-m.w*warp*11.);k=mix(vec3(.45,.65,1.),vec3(1.,.8,.95),fract(m.z*7.))*(1.-m.w)*warp*smoothstep(0.,10.,z)*1.3;gl_Position=projectionMatrix*vec4(p,1.);}`, fragmentShader: 'varying vec3 k;void main(){gl_FragColor=vec4(k,1.);}' }));
  warp.frustumCulled = false; warp.renderOrder = 20; warp.visible = false; return { root, sky, comets, warp, budget };
}
