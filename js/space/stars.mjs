// The galaxy: a warm bulge of old stars round the hole, two great arms and two
// lesser ones that trail behind the turn of the disk, glowing gas with its young
// clusters, dark dust on the inner edge of each arm, a thin halo with globular
// clusters, comets, the other galaxies far behind, and the streaks of a warp jump.
// Gas and sky are painted once into textures (surface.mjs): they hardly move.
import * as THREE from '../vendor/three/three.module.min.js';
import { NOISE, LENS } from './hole.mjs';
import { GRADIENT, ONE, SHEET } from './surface.mjs';
let seed = 4711; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const gauss = () => rnd() + rnd() + rnd() - 1.5;
// How tightly the arms are wound. The worlds and the disk go round toward a growing angle, so an arm falls back as it reaches out.
const TAU = Math.PI * 2, PITCH = 2.35, REACH = 38, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const arm = r => -Math.log(r / 6) * PITCH, SPIRAL = `a+log(r/6.)*${PITCH}`;
const geo = o => { const g = new THREE.BufferGeometry(); for (const k in o) g.setAttribute(k, new THREE.BufferAttribute(o[k][0], o[k][1])); return g; };
// The colours of stars, from red dwarfs and old giants to hot young ones.
const HEAT = ['#ff9d5c', '#ffc58a', '#ffe3bf', '#fff6ec', '#e4ecff', '#bcd0ff', '#9dbcff'].map(h => new THREE.Color(h));
const heat = (col, k) => { const x = Math.min(.999, Math.max(0, k)) * (HEAT.length - 1), i = x | 0; return col.lerpColors(HEAT[i], HEAT[i + 1], x - i); };
// A star is a point: past a few pixels it gets brighter, not bigger, and under one it dims instead of flickering.
const POINT = `float point(float size,float most){float s=clamp(size,1.25,most);gl_PointSize=s;return min(size/s,1.8)*min(size/s,1.);}`;
const DOT = 'float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k*(exp(-d*d*9.)*1.5+exp(-d*2.6)*.16)*smoothstep(1.,.72,d),1.);';

// Light in rgb and dust in a, seen from above. Square roots keep the faint parts smooth in eight bits.
const DISK = `varying vec2 uv0;${GRADIENT}
vec2 cells(vec2 q,float f,float keep,float size){vec2 g=q*f,i=floor(g),o=vec2(0.);for(int x=-1;x<=one;x++)for(int y=-1;y<=one;y++){vec2 c=i+vec2(x,y);vec3 r=h33(vec3(c,f));if(r.z>keep)continue;float d=length(g-c-r.xy),s=size*(.35+r.z/keep);o+=vec2(exp(-d*d/(s*s)),exp(-d*d/(s*s*9.)));}return o;}
void main(){vec2 q=(uv0-.5)*${(REACH * 2).toFixed(1)};float r=length(q),a=atan(q.y,q.x),k=clamp((r-6.)/30.,0.,1.);
  float bend=fb(vec3(q*.13,2.),4),s=${SPIRAL}+bend*1.15,fluff=fb(vec3(q*.55+bend*2.,5.),7),wisp=ridge(vec3(q*.42+bend*1.6,8.),7),tear=ridge(vec3(cos(a)*r*.3+s*.8,sin(a)*r*.3,s*1.7),6);
  float A=pow(.5+.5*cos(s*2.),3.2),B=pow(.5+.5*cos(s*2.+3.1416),6.)*.42,arms=(A+B)*smoothstep(7.,11.,r)*smoothstep(38.,25.,r);
  float old=exp(-(r-6.)*.135)*smoothstep(5.2,8.4,r)*smoothstep(38.,20.,r),gas=arms*clamp(.42+fluff*1.15,0.,1.6)*exp(-k*1.15);
  vec3 light=mix(vec3(1.,.72,.43),vec3(.72,.74,.86),smoothstep(0.,.55,k))*old*(.3+.14*fluff);
  light+=mix(vec3(.86,.72,.62),vec3(.32,.5,1.),smoothstep(.03,.42,k))*gas*.36;
  // Young clusters, and the hydrogen they light up around them.
  vec2 blue=cells(q+fluff*.6,1.25,.34,.1),pink=cells(q+fluff*.7+31.,.9,.24,.13);light+=vec3(.5,.68,1.)*(blue.x*.6+blue.y*.09)*arms*(1.-k*.45);light+=(vec3(1.,.32,.36)*pink.x*.46+vec3(.8,.2,.26)*pink.y*.075)*arms*smoothstep(9.,13.,r)*(.4+fluff+.3);
  // Dust: a lane on the inner edge of each arm, with feathers that reach across it, and thin threads in the bulge.
  float lane=pow(.5+.5*cos(s*2.+.92),6.)+.55*pow(.5+.5*cos(s*2.+3.1416+.92),9.),feather=smoothstep(.34,.78,tear)*(.25+arms),inner=smoothstep(.45,.85,ridge(vec3(q*.7+bend,3.),6))*smoothstep(13.,8.,r)*.55;
  float dust=clamp((lane*smoothstep(-.32,.3,fluff+wisp*.55-.12)*.95+feather*.42+inner)*smoothstep(6.6,9.2,r)*smoothstep(37.,20.,r),0.,.93);
  light=light*(1.-dust*.8)+vec3(.17,.075,.035)*dust*old*1.1;gl_FragColor=vec4(sqrt(clamp(light,0.,1.)),dust);}`;
// What lies behind everything: almost black, with the faintest clouds, so the stars and the far galaxies carry it.
const SKY = `varying vec2 uv0;${GRADIENT}void main(){float ph=uv0.x*6.2831853,th=(1.-uv0.y)*3.14159265;vec3 p=vec3(-cos(ph)*sin(th),cos(th),sin(ph)*sin(th));
  p=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*p;vec3 w=p+.42*vec3(fb(p*1.9,6),fb(p*1.9+7.,6),fb(p*1.9+13.,6));w+=.16*vec3(fb(w*5.1+3.,5),fb(w*5.1+9.,5),fb(w*5.1+15.,5));
  float a=smoothstep(-.2,.62,fb(w*1.6+3.,8)),b=smoothstep(-.05,.6,fb(w*2.1+21.,8)),veil=smoothstep(.3,.95,ridge(w*2.3+5.,8)),dark=smoothstep(.05,.45,fb(w*2.9+40.,7));
  vec3 c=vec3(.0017,.0021,.0036)+(vec3(.0062,.0088,.0155)*a*a*(.3+veil*1.2)+vec3(.02,.0105,.0105)*b*b*b*(.25+veil)+vec3(.0035,.0095,.0105)*a*b*veil)*(1.-.7*dark);gl_FragColor=vec4(c*1.1,1.);}`;

export function makeGalaxy(U, phone) {
  const disk = phone ? 34000 : 92000, bulge = phone ? 6000 : 15000, halo = phone ? 1200 : 3400, globs = phone ? 14 : 30, PER = 60, n = disk + bulge + halo + globs * PER;
  const root = new THREE.Group(), p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2), col = new THREE.Color(), v = new THREE.Vector3();
  const pick = () => rnd() < .72 ? (rnd() < .5 ? 0 : 2) : (rnd() < .5 ? 1 : 3);
  // Few stars are bright and most are faint, as in any sky.
  const bright = () => .1 + .16 * rnd() + .5 * rnd() ** 7 + 2.6 * rnd() ** 60;
  // Young stars are born together, in knots along the arms.
  const knots = Array.from({ length: phone ? 150 : 340 }, () => { const r = 9 + 26 * rnd() ** 1.1; return [pick() * Math.PI / 2 + arm(r) + gauss() * .13, r, .12 + rnd() ** 2 * .6]; });
  for (let i = 0; i < disk; i++) {
    const field = rnd() < .34, r = 6.6 + 30 * rnd() ** (field ? 1.15 : 1.3), k = (r - 6.6) / 30, big = bright();
    const a = field ? rnd() * TAU : pick() * Math.PI / 2 + arm(r) + gauss() * (.3 + .14 * k) + gauss() ** 3 * .55, y = gauss() * (field ? .62 : .2) * (1.25 - .5 * k);
    p.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    if (!field && rnd() < .22) { const [ka, kr, spread] = knots[rnd() * knots.length | 0]; p.set([Math.cos(ka) * kr + gauss() * spread, gauss() * spread * .4, Math.sin(ka) * kr + gauss() * spread], i * 3); heat(col, .72 + rnd() * .28); }
    else heat(col, field ? rnd() * .62 : .28 + k * .3 + rnd() * .55);
    col.multiplyScalar(big * (field ? .75 : 1)).toArray(c, i * 3); s.set([.8 + rnd() * .35 + Math.min(1.5, big * .9), rnd()], i * 2);
  }
  let at = disk;
  // The bulge: old, warm stars in a flattened ball round the hole, densest at its edge.
  for (let i = 0; i < bulge; i++, at++) { const r = 7 + 8 * rnd() ** 2.3, big = bright(); v.set(gauss(), gauss() * .55, gauss()).normalize().multiplyScalar(r); v.y *= .8; v.toArray(p, at * 3); heat(col, .08 + rnd() * .4).multiplyScalar(big * 1.05).toArray(c, at * 3); s.set([.8 + rnd() * .3 + Math.min(1.2, big * .7), rnd()], at * 2); }
  // The halo: a thin scatter of old stars all round the disk.
  for (let i = 0; i < halo; i++, at++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(11 + 36 * rnd() ** 1.4).toArray(p, at * 3); heat(col, .1 + rnd() * .5).multiplyScalar(bright() * .7).toArray(c, at * 3); s.set([.8 + rnd() * .4, rnd()], at * 2); }
  // Globular clusters: tight balls of old stars, above and below the plane.
  for (let g = 0; g < globs; g++) { const centre = new THREE.Vector3(gauss(), gauss() * 1.3, gauss()).normalize().multiplyScalar(13 + 27 * rnd()), size = .16 + rnd() * .2; if (Math.abs(centre.y) < 2.5) centre.y = (centre.y < 0 ? -1 : 1) * (2.5 + rnd() * 4); for (let i = 0; i < PER; i++, at++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(size * rnd() ** 1.6 * 2).add(centre).toArray(p, at * 3); heat(col, .1 + rnd() * .35).multiplyScalar(.14 + rnd() * .3).toArray(c, at * 3); s.set([.8 + rnd() * .3, rnd()], at * 2); } }
  const stars = new THREE.Points(geo({ position: [p, 3], c: [c, 3], s: [s, 2] }), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `uniform float t,px,birth,glow,dive,close;uniform vec3 mouse;uniform sampler2D paint;attribute vec3 c;attribute vec2 s;varying vec3 k;${LENS}${POINT}
    void main(){vec3 q=position;float r=length(q.xz),b=smoothstep(0.,1.,birth*1.6-r*.018),a=(1.-b)*(5.+r*.12);q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz*mix(.15,1.,b);vec4 v=lens(viewMatrix*modelMatrix*vec4(q,1.));gl_Position=projectionMatrix*v;
    float m=0.;if(mouse.z>.01){vec2 d=(gl_Position.xy/gl_Position.w-mouse.xy)*vec2(mouse.z,1.);m=exp(-dot(d,d)*42.);}float wave=exp(-(r-glow*46.)*(r-glow*46.)*.0484)*step(.001,glow)*(1.-glow);
    float d=-v.z,lum=point(s.x*px*(58./max(d,8.))*(1.+m*.5+wave),4.6*px);// Thin the foreground bulge across the black shadow.
    vec3 center=(viewMatrix*vec4(0.,0.,0.,1.)).xyz;
    float bscreen=length(cross(normalize(v.xyz),center));
    float keep=dot(v.xyz,center)>0.?smoothstep(2.77,4.55,bscreen):1.;
    // A star is a sun: none hangs like a snowflake in front of the camera.
    k=mix(c,vec3(.48,.74,1.)*max(c.r,c.b),dive)*lum*keep*(1.-.35*dive)*(.86+.14*sin(t*(.6+s.y*2.)+s.y*60.))*(1.+m*1.3+wave*4.)*smoothstep(2.+close*4.,8.+close*6.,d)*b*(1.-.8*textureLod(paint,position.xz/${(REACH * 2).toFixed(1)}+.5,1.).a*smoothstep(2.2,.4,abs(position.y)));}`, fragmentShader: `varying vec3 k;void main(){${DOT}}` }));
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
  // The gas is drawn first of all, before the worlds, so that its thin sheet never cuts across one of them.
  // Its dust is no light: it is painted into the gas, and the stars read it from there and dim behind it.
  const paint = { value: null }, sky = { value: null }, inked = { value: 0 };
  const gas = new THREE.Mesh(new THREE.RingGeometry(5.4, REACH, 120, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U, paint, inked }, side: THREE.DoubleSide, transparent: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 q,w;${LENS}void main(){q=position;vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*lens(viewMatrix*m);}`,
    fragmentShader: `uniform sampler2D paint;uniform float birth,dive,close,inked;varying vec3 q,w;void main(){vec3 c=texture2D(paint,q.xz/${(REACH * 2).toFixed(1)}+.5).rgb;c*=c;float up=abs(normalize(cameraPosition-w).y),away=distance(cameraPosition,w);
      c=mix(c,vec3(.16,.36,.62)*max(c.r,max(c.g,c.b)),dive);gl_FragColor=vec4(c*.96*mix(.42,1.,smoothstep(.02,.4,up))*smoothstep(1.5+close*3.,10.+close*12.,away)*birth*inked,1.);}` }));
  // The nucleus: the light of the bulge, seen from any side. It leaves the hole and its disk clear.
  const core = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: 'varying vec3 q;void main(){vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),T=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);q=R*position.x+T*position.y;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}',
    fragmentShader: 'uniform float birth,dive;varying vec3 q;void main(){float r=length(vec3(q.x,q.y*1.9,q.z)),g=exp(-max(r-6.,0.)*.27)*smoothstep(5.6,8.6,r)*smoothstep(22.,12.,r);gl_FragColor=vec4(mix(vec3(1.,.74,.47),vec3(.18,.41,.89),dive)*g*.1*birth,1.);}' }));
  gas.renderOrder = -3; core.renderOrder = 5; stars.renderOrder = 6; core.frustumCulled = false; stars.material.uniforms = { ...U, paint }; root.add(gas, core, stars); root.stars = stars;

  // Far sky: a few near stars, sharp, and behind them the other galaxies, each with its own tilt and shape.
  const N = phone ? 1700 : 3200, fp = new Float32Array(N * 3), fc = new Float32Array(N * 3), fs = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(150 + rnd() * 60).toArray(fp, i * 3); const m = rnd() ** 9; heat(col, .2 + rnd() * .75).multiplyScalar(.07 + rnd() * .2 + m * 1.3).toArray(fc, i * 3); fs.set([1.35 + m * 2.4, rnd()], i * 2); }
  const far = new THREE.Points(geo({ position: [fp, 3], c: [fc, 3], s: [fs, 2] }), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `uniform float t,px;attribute vec3 c;attribute vec2 s;varying vec3 k;${LENS}${POINT}void main(){gl_Position=projectionMatrix*lens(modelViewMatrix*vec4(position,1.));k=c*point(s.x*px*1.35,6.*px)*(.9+.1*sin(t*(1.+s.y)+s.y*50.));}`, fragmentShader: `varying vec3 k;void main(){${DOT}}` }));
  const G = phone ? 170 : 420, gp = new Float32Array(G * 3), gc = new Float32Array(G * 3), gs = new Float32Array(G * 4);
  for (let i = 0; i < G; i++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(214).toArray(gp, i * 3); const m = rnd() ** 7, round = rnd() < .38; heat(col, round ? .1 + rnd() * .3 : .3 + rnd() * .6).multiplyScalar(.1 + rnd() * .16 + m * .26).toArray(gc, i * 3); gs.set([3.4 + rnd() * 3 + m * 30, rnd() * TAU, round ? .55 + rnd() * .45 : .16 + rnd() * .75, round ? 0 : 1], i * 4); }
  const others = new THREE.Points(geo({ position: [gp, 3], c: [gc, 3], s: [gs, 4] }), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `uniform float px;attribute vec3 c;attribute vec4 s;varying vec3 k;varying vec3 f;${LENS}void main(){gl_Position=projectionMatrix*lens(modelViewMatrix*vec4(position,1.));gl_PointSize=s.x*px*1.5;k=c;f=s.yzw;}`,
    fragmentShader: 'varying vec3 k,f;void main(){vec2 p=(gl_PointCoord-.5)*2.;p=mat2(cos(f.x),sin(f.x),-sin(f.x),cos(f.x))*p;p.y/=f.y;float r=length(p),a=atan(p.y,p.x),arms=1.+f.z*.55*cos(a*2.+log(r+.06)*5.);float l=(exp(-r*r*46.)*1.2+exp(-r*4.4)*.62*arms)*smoothstep(1.,.55,r);gl_FragColor=vec4(mix(k,vec3(max(k.r,k.b))*vec3(1.,.84,.64),exp(-r*7.)*.7)*l,1.);}' }));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(230, 40, 24), new THREE.ShaderMaterial({ uniforms: { ...U, sky }, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D sky;uniform float dive;varying vec2 u;void main(){vec3 c=texture2D(sky,u).rgb;gl_FragColor=vec4(mix(c,vec3(.42,.8,1.35)*(c.r+c.b),dive),1.);}' }));
  dome.renderOrder = -5; others.renderOrder = far.renderOrder = -4; others.frustumCulled = far.frustumCulled = stars.frustumCulled = false; const heaven = new THREE.Group(); heaven.add(dome, others, far);

  // Comets on long tilted orbits. A tail is blown outward by the light at the centre, whichever way the comet goes; the heavier dust lags behind in a curve.
  const K = phone ? 3 : 4, S = 40, cp = new Float32Array(K * 2 * S * 2 * 4); for (let i = 0; i < K * 2; i++) for (let j = 0; j < S; j++) for (let e = 0; e < 2; e++) cp.set([i >> 1, j / (S - 1), e * 2 - 1, i % 2], ((i * S + j) * 2 + e) * 4);
  const idx = []; for (let i = 0; i < K * 2; i++) for (let j = 0; j < S - 1; j++) { const o = (i * S + j) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  const cg = geo({ m: [cp, 4], position: [new Float32Array(K * 2 * S * 2 * 3), 3] }); cg.setIndex(idx);
  const comets = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: U, ...add, side: THREE.DoubleSide, vertexShader: `uniform float t,birth;attribute vec4 m;varying float u,x,gas,k;${NOISE}${LENS}
    vec3 head(float i,float dt){float r=21.+h1(i*7.1)*12.,e=.28+.25*h1(i*2.3),a=(t+dt)*(.03+h1(i*3.3)*.02)+i*1.7+.6,T=(h1(i*9.7)-.5)*1.7,P=h1(i*2.9)*6.28;float R=r*(1.-e*e)/(1.+e*cos(a));vec3 p=vec3(cos(a)*R,sin(a)*sin(T)*R,sin(a)*cos(T)*R);return vec3(cos(P)*p.x+sin(P)*p.z,p.y,cos(P)*p.z-sin(P)*p.x);}
    void main(){float s=m.y,i=m.x;gas=m.w;vec3 h=head(i,0.),go=normalize(head(i,.5)-h),out0=normalize(h);float R=length(h),L=(gas>.5?5.6:3.9)*smoothstep(40.,16.,R)+.6;vec3 bend=out0-go*(gas>.5?.1:.62)*s;vec3 p=h+bend*s*L;
    vec3 along=normalize(out0-go*(gas>.5?.2:1.24)*s),side=normalize(cross(along,cameraPosition-p)+1e-5);float wide=gas>.5?.05+s*.2:.075+pow(s,.8)*.62;p+=side*m.z*wide-along*.09*(1.-s);u=s;x=m.z;k=birth*smoothstep(2.,7.,distance(cameraPosition,h));gl_Position=projectionMatrix*lens(viewMatrix*vec4(p,1.));}`,
    fragmentShader: 'varying float u,x,gas,k;void main(){float w=max(0.,1.-x*x);vec3 tail=gas>.5?vec3(.24,.5,1.)*pow(max(0.,1.-u),1.7)*w*w*.34:vec3(1.,.87,.68)*pow(max(0.,1.-u),2.4)*w*w*.26;gl_FragColor=vec4((tail*smoothstep(0.,.03,u)+vec3(.8,.95,1.)*exp(-pow((u-.02)*(gas>.5?34.:24.),2.))*pow(w,3.)*.9)*k,1.);}' }));
  comets.frustumCulled = false; comets.renderOrder = 6;

  // Warp streaks live around the camera.
  const W = 640, wp = new Float32Array(W * 2 * 4); for (let i = 0; i < W; i++) { const a = rnd() * TAU, r = .9 + rnd() ** .6 * 9, z = rnd(); wp.set([a, r, z, 0, a, r, z, 1], i * 8); }
  const warp = new THREE.LineSegments(geo({ m: [wp, 4], position: [new Float32Array(W * 2 * 3), 3] }), new THREE.ShaderMaterial({ uniforms: U, ...add, depthTest: false, vertexShader: `uniform float warp,run;attribute vec4 m;varying vec3 k;void main(){float z=fract(m.z+run)*42.;vec3 p=vec3(cos(m.x)*m.y,sin(m.x)*m.y,-42.+z-m.w*warp*11.);k=mix(vec3(.5,.68,1.),vec3(1.,.93,.86),fract(m.z*7.))*(1.-m.w)*warp*smoothstep(0.,10.,z)*(.25+pow(fract(m.z*31.),3.)*1.2);gl_Position=projectionMatrix*vec4(p,1.);}`, fragmentShader: 'varying vec3 k;void main(){gl_FragColor=vec4(k,1.);}' }));
  warp.frustumCulled = false; warp.renderOrder = 20; warp.visible = false;

  const kept = [];
  // Called once the renderer is there: the two paintings are made as soon as their programs are built, fade in, and stay.
  async function paintAll(renderer, painter, width, open) {
    const make = async (into, code, w, h, o) => { const target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), ...o }), m = new THREE.ShaderMaterial({ vertexShader: SHEET, fragmentShader: code, uniforms: { one: ONE }, depthTest: false, depthWrite: false }); kept.push(target); await painter.ready(m, target); if (open()) { painter.paint(m, target); into.value = target.texture; } m.dispose(); };
    await Promise.all([make(paint, DISK, width * 1.5, width * 1.5), make(sky, SKY, width, width / 2, { wrapS: THREE.RepeatWrapping, type: THREE.HalfFloatType })]);
  }
  return { root, sky: heaven, comets, warp, budget, paint: paintAll, ink(dt) { if (paint.value) inked.value = Math.min(1, inked.value + dt); }, dispose() { for (const t of kept) t.dispose(); } };
}
