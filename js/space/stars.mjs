// The galaxy: a warm bulge of old stars round the hole, two great arms and two
// lesser ones that trail behind the turn of the disk, glowing gas with its young
// clusters, dark dust on the inner edge of each arm, a thin halo with globular
// clusters, comets, the other galaxies far behind, and the streaks of a warp jump.
// The arms are painted once, seen from above (surface.mjs), and then looked at through
// their own thickness: every ray crosses the disk, gathers its light and loses some of
// it to the dust, so the galaxy has depth from any side, and a dark lane seen edge on.
import * as THREE from '../vendor/three/three.module.min.js';
import { NOISE, LENS, GLOW } from './hole.mjs';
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
const DOT = 'float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k*(exp(-d*d*9.)*1.5+exp(-d*2.6)*.16)*(1.-smoothstep(.72,1.,d)),1.);';

// The arms seen from above: their light in rgb, the dust in a. Square roots keep the faint parts smooth in eight bits,
// and the light is stored as a share of LIGHT so that a cluster can outshine the arm it is in.
const LIGHT = 3, DISK = `varying vec2 uv0;${GRADIENT}
vec2 cells(vec2 q,float f,float keep,float size){vec2 g=q*f,i=floor(g),o=vec2(0.);for(int x=-1;x<=one;x++)for(int y=-1;y<=one;y++){vec2 c=i+vec2(x,y);vec3 r=h33(vec3(c,f));if(r.z>keep)continue;float d=length(g-c-r.xy),s=size*(.35+r.z/keep);o+=vec2(exp(-d*d/(s*s)),exp(-d*d/(s*s*9.)));}return o;}
void main(){vec2 q=(uv0-.5)*${(REACH * 2).toFixed(1)};float r=max(length(q),.001),a=r>.001?atan(q.y,q.x):0.,lr=log(r/6.);
  float bend=fb(vec3(q*.11,2.),4),fluff=fb(vec3(q*.5+bend*2.,5.),7),grain=fb(vec3(q*1.9,9.),6),wisp=ridge(vec3(q*.42+bend*1.6,8.),7);
  // Across an arm: 0 on its crest, below 0 on its inner side. The great arms and, half a turn on, the lesser ones.
  float x=(a+lr*${PITCH}+bend*.3)/3.14159265,d=fract(x+.5)-.5,e=fract(x)-.5;
  float A=exp(-d*d/(d<0.?.0052:.03)),B=exp(-e*e/(e<0.?.0036:.014))*.45*smoothstep(-.3,.3,fb(vec3(q*.16,11.),4)+.08);
  float rim=smoothstep(5.5,13.5,r+fluff*2.5)*(1.-smoothstep(24.,37.5,r)),fall=exp(-(r-8.)/16.),arms=(A+B)*rim;
  // Spurs leave the arms at a steeper pitch than the arms themselves, as feathers of dust and of young stars.
  float s2=a+lr*${(PITCH * .4).toFixed(2)},spur=ridge(vec3(cos(s2)*5.,sin(s2)*5.,lr*2.6+bend),6);
  // The arms are whiter near the bulge and bluer far out; between them there is a little of everything.
  vec3 light=mix(vec3(.9,.8,.7),vec3(.36,.56,1.),smoothstep(8.,20.,r))*arms*clamp(.42+fluff*1.5+grain*.4,0.,1.8)*fall*.62;
  light+=vec3(.5,.6,.86)*rim*fall*(.035+.07*smoothstep(.45,.85,spur))*(.7+fluff);
  // Stars are born just behind the dust, on the crest: young clusters, a few giant ones, and the hydrogen they light up.
  float crest=exp(-(d+.015)*(d+.015)/.0045)+.5*exp(-(e+.015)*(e+.015)/.003);
  vec2 blue=cells(q+fluff*.5,1.3,.42,.15),giant=cells(q+fluff*.3+17.,.42,.2,.11),pink=cells(q+fluff*.6+31.,.8,.2,.13);
  light+=vec3(.6,.75,1.)*((blue.x*1.5+blue.y*.2)*(.35+crest)+(giant.x*2.6+giant.y*.5)*crest)*arms*fall;
  light+=(vec3(1.,.25,.34)*(pink.x*1.1+giant.x*.8)+vec3(.85,.2,.28)*(pink.y*.16+giant.y*.26))*crest*rim*fall*smoothstep(8.5,12.,r)*(.6+fluff+.4);
  // Diffuse ionized gas around the compact pink regions, baked once.
  light+=vec3(.08,.62,.72)*max(0.,pink.y-pink.x)*crest*rim*fall*.19;
  // Dust: a lane on the inner edge of each arm, feathers that cross it, threads between the arms and, wound tighter, a spiral of it in the bulge.
  float lane=exp(-(d+.105)*(d+.105)/.0021)+.62*exp(-(e+.085)*(e+.085)/.0013)*smoothstep(-.2,.3,fb(vec3(q*.16,11.),4)+.08);
  float s3=a+lr*${(PITCH * 1.7).toFixed(2)},feather=smoothstep(.52,.9,spur)*(.16+.6*arms),inner=smoothstep(.5,.88,ridge(vec3(cos(s3)*2.6,sin(s3)*2.6,lr*2.2+bend),6))*(1.-smoothstep(9.,17.,r))*(.35+.5*smoothstep(-.3,.3,fluff));
  float dust=clamp((lane*smoothstep(-.4,.2,fluff+wisp*.6-.1)+feather+inner)*smoothstep(4.5,8.,r+fluff*2.)*(1.-smoothstep(21.,37.,r)),0.,1.);
  // Besides the lanes there is a thin veil of dust all through the disk: seen from above it hardly shows, seen edge on it is the dark rift.
  gl_FragColor=vec4(sqrt(clamp(light*(1.-.6*dust)/${LIGHT}.,0.,1.)),max(dust,.14*smoothstep(5.,9.,r)*(1.-smoothstep(30.,38.,r))));}`;
// The same painting looked at through its thickness. A ray is followed across the disk in a few stretches, finer near the
// middle of it; in each, what a layer gives along the stretch is worked out exactly, so thin dust is never stepped over.
// Past the hole the ray goes on turned toward it, which is what the lens does to the stars. Dust takes more blue than red,
// so a lane is brown, not grey, and it dims the old stars (GLOW in hole.mjs) that lie behind it, stretch by stretch.
const CLOUD = `uniform sampler2D paint;uniform mat4 modelMatrix;uniform float birth,inked,texel,px;uniform int steps;varying vec3 w;${GLOW}
const float R=${REACH.toFixed(1)},TOP=.8;const vec2 THIN=vec2(.12,.24)*1.4142;
// Stretches are even in the root of the height, so they are finest where the layers are.
float fold(float y){return sign(y)*sqrt(abs(y));}
// How much of the arms (x) and of their dust (y) lies below a height: the arms in a thin layer, the dust in a thicker one,
// so that a lane hides most of the arm it lies in.
vec2 below(float y){vec2 x=y/THIN;return 1.1284*x*inversesqrt(1.+1.2732*x*x);}
// One straight stretch of the ray, from a along u. C gathers the arms, O the old stars, T is what the dust lets through so far.
void through(vec3 a,vec3 u,float far,float gone,float dither,Ray ray,inout vec3 C,inout vec3 O,inout vec3 T,inout vec3 E){
  float t0=0.,t1=far;if(abs(u.y)>1e-5){float p=(-TOP-a.y)/u.y,q=(TOP-a.y)/u.y;t0=max(t0,min(p,q));t1=min(t1,max(p,q));}else if(abs(a.y)>TOP)return;
  float A=dot(u.xz,u.xz),B=dot(a.xz,u.xz),K=dot(a.xz,a.xz)-R*R;if(A>1e-8){float D=B*B-A*K;if(D<0.)return;D=sqrt(D);t0=max(t0,(-B-D)/A);t1=min(t1,(-B+D)/A);}else if(K>0.)return;
  if(t1<=t0)return;float y0=a.y+u.y*t0,y1=a.y+u.y*t1,v0=fold(y0),v1=fold(y1),rise=y1-y0,steep=abs(rise)>.002?smoothstep(.015,.09,abs(u.y)):0.,n=float(steps),ta=t0,ya=y0,lie=sqrt(A);
  // The old stars are thick about the plane: their light is taken in two halves, each through the dust up to its middle.
  int halfway=steps/2,quarter=(halfway+1)/2;vec3 Eb=seen(ray,gone+t0),mid=T;O+=T*(Eb-E);E=Eb;vec2 la=below(y0);
  for(int i=1;i<=steps;i++){float f=float(i)/n,tb=mix(t0,t1,f);if(steep>0.){float v=mix(v0,v1,f);tb=mix(tb,t0+(v*abs(v)-y0)/rise*(t1-t0),steep);}float yb=a.y+u.y*tb,dt=tb-ta,tm=.5*(ta+tb),away=gone+tm;
    // A long stretch is read from a coarser picture, but never one so coarse that its points would show on the screen, and the
    // place it is read at is shaken by no more than that picture hides. What lies right in front of the eye is left to the stars.
    float coarse=min(max(dt*lie*.5,away*.00096/px),max(away*.012,texel)),lod=log2(max(coarse/texel,1.));tm+=dither*min(dt,4.*coarse/max(lie,.01));
    vec3 p=a+u*tm;float born=inked*smoothstep(1.5,9.,away);if(birth<.999)born*=smoothstep(0.,1.,birth*1.6-length(p.xz)*.018);vec4 m=textureLod(paint,p.xz/${(REACH * 2).toFixed(1)}+.5,lod)*born;
    // What each layer gives along the stretch is exact, however long it is.
    vec2 lb=below(yb),share;if(abs(yb-ya)>.001)share=.5*(lb-la)/(yb-ya);else{vec2 x=.5*(ya+yb)/THIN,k=inversesqrt(1.+1.2732*x*x);share=.5642/THIN*k*k*k;}
    // Light and dust lie mixed in it: what leaves it is the light times (1-e)/tau, whether the dust is thin there or lets
    // nothing through. Blue is taken twice as fast as red.
    float thick=max(m.a*2.25*share.y*dt,.001),red=exp(-thick);vec3 tau=thick*vec3(1.,1.5,2.),e=vec3(red,red*sqrt(red),red*red);
    C+=T*(1.-e)/tau*m.rgb*m.rgb*(${LIGHT}.*share.x*dt);T*=e;if(i==quarter||i==halfway+quarter)mid=T;
    if(i==halfway||i==steps){Eb=seen(ray,gone+tb);O+=mid*(Eb-E);E=Eb;}ta=tb;ya=yb;la=lb;}}
void main(){mat3 M=mat3(modelMatrix);vec3 o=cameraPosition*M,d=normalize(w-cameraPosition)*M,C=vec3(0.),O=vec3(0.),T=vec3(1.);Ray ray=aim(o,d);vec3 E=seen(ray,0.);
  float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5,c=-dot(o,d),b=length(o+d*c),turn=c>0.&&dot(o,o)>49.?min(2./max(b,.5),.9):0.;
  if(turn>.003){vec3 at=o+d*c;through(o,d,c,0.,dither,ray,C,O,T,E);through(at,normalize(d*cos(turn)-at/max(b,1e-5)*sin(turn)),1e4,c,dither,ray,C,O,T,E);}else through(o,d,1e4,0.,dither,ray,C,O,T,E);
  O+=T*(seen(ray,1e4)-E);gl_FragColor=vec4(C*adapt(o,0.,9.)+O*(smoothstep(0.,1.,birth*1.6)*adapt(o,c,b)),1.-dot(T,vec3(.3333)));}`;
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
    const a = field ? rnd() * TAU : pick() * Math.PI / 2 + arm(r) + gauss() * (.3 + .14 * k) + gauss() ** 3 * .55, y = gauss() * (field ? .62 : .2) * (1.25 - .5 * k + (field ? .85 * k * k : 0));
    v.set(Math.cos(a) * r, y, Math.sin(a) * r).toArray(p, i * 3);
    if (!field && rnd() < .22) { const [ka, kr, spread] = knots[rnd() * knots.length | 0]; v.set(Math.cos(ka) * kr + gauss() * spread, gauss() * spread * .4, Math.sin(ka) * kr + gauss() * spread).toArray(p, i * 3); heat(col, .61 + rnd() * .24 + .15 * Math.min(big, 1)); }
    else heat(col, field ? .04 + rnd() * .48 + .14 * Math.min(big, 1) : .28 + k * .3 + rnd() * .55);
    col.multiplyScalar(big * (field ? .75 : 1)).toArray(c, i * 3); s[i * 2] = .8 + rnd() * .35 + Math.min(1.5, big * .9);
    s[i * 2 + 1] = rnd();
  }
  let at = disk;
  // The bulge: old, warm stars in a flattened ball round the hole, thinning outward.
  for (let i = 0; i < bulge; i++, at++) { const r = 6.6 + 9.5 * rnd() ** 1.5, big = bright() * .7; v.set(gauss(), gauss() * .55, gauss()).normalize().multiplyScalar(r); v.y *= .8; v.toArray(p, at * 3); heat(col, .08 + rnd() * .4).multiplyScalar(big * 1.05).toArray(c, at * 3); s.set([.8 + rnd() * .3 + Math.min(1.2, big * .7), rnd()], at * 2); }
  // The halo: a thin scatter of old stars all round the disk.
  for (let i = 0; i < halo; i++, at++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(11 + 36 * rnd() ** 1.4).toArray(p, at * 3); heat(col, .1 + rnd() * .5).multiplyScalar(bright() * .7).toArray(c, at * 3); s.set([.8 + rnd() * .4, rnd()], at * 2); }
  // Globular clusters: tight balls of old stars, above and below the plane.
  for (let g = 0; g < globs; g++) { const centre = new THREE.Vector3(gauss(), gauss() * 1.3, gauss()).normalize().multiplyScalar(13 + 27 * rnd()), size = .16 + rnd() * .2; if (Math.abs(centre.y) < 2.5) centre.y = (centre.y < 0 ? -1 : 1) * (2.5 + rnd() * 4); for (let i = 0; i < PER; i++, at++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(size * rnd() ** 1.6 * 2).add(centre).toArray(p, at * 3); heat(col, .1 + rnd() * .35).multiplyScalar(.14 + rnd() * .3).toArray(c, at * 3); s.set([.8 + rnd() * .3, rnd()], at * 2); } }
  const stars = new THREE.Points(geo({ position: [p, 3], c: [c, 3], s: [s, 2] }), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `uniform float t,px,birth,glow,close;uniform vec3 mouse;uniform sampler2D paint;attribute vec3 c;attribute vec2 s;varying vec3 k;${LENS}${POINT}
    void main(){vec3 q=position;float r=length(q.xz),b=smoothstep(0.,1.,birth*1.6-r*.018),a=(1.-b)*(5.+r*.12);q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz*mix(.15,1.,b);vec4 v=lens(viewMatrix*modelMatrix*vec4(q,1.));gl_Position=projectionMatrix*v;
    float m=0.;if(mouse.z>.01&&gl_Position.w>1e-5){vec2 d=(gl_Position.xy/gl_Position.w-mouse.xy)*vec2(mouse.z,1.);m=exp(-dot(d,d)*42.);}float wave=exp(-(r-glow*46.)*(r-glow*46.)*.0484)*step(.001,glow)*(1.-glow);
    float d=-v.z,lum=point(s.x*px*(58./max(d,8.))*(1.+m*.5+wave),4.6*px);// Thin the foreground bulge across the black shadow.
    vec3 center=(viewMatrix*vec4(0.,0.,0.,1.)).xyz;
    float bscreen=length(cross(normalize(v.xyz),center));
    float keep=dot(v.xyz,center)>0.?smoothstep(2.77,4.55,bscreen):1.;
    // A star is a sun: none hangs like a snowflake in front of the camera.
    k=c*lum*keep*(.93+.035*sin(t*(.6+s.y*2.)+s.y*60.))*(1.+m*1.3+wave*4.)*smoothstep(2.+close*4.,8.+close*6.,d)*b*(vec3(1.)-vec3(.64,.8,.9)*textureLod(paint,position.xz/${(REACH * 2).toFixed(1)}+.5,1.).a*(1.-smoothstep(.4,2.2,abs(position.y))));}`, fragmentShader: `varying vec3 k;void main(){${DOT}}` }));
  // Draw every fourth star first, then the rest in the same stride. A lower
  // budget now samples every population, including the halo and the clusters.
  const order = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  for (let batch=0, j=0; batch<4; batch++)
    for (let i=batch; i<n; i+=4) order[j++]=i;
  stars.geometry.setIndex(new THREE.BufferAttribute(order,1));
  // A screen that cannot keep up also follows each ray through the disk in fewer stretches.
  function budget(ratio) {
    const share = ratio < .7 ? .5 : ratio < .88 ? .75 : 1;
    stars.geometry.setDrawRange(0, Math.ceil(share*n));
    steps.value = phone || share < 1 ? 4 : 6;
  }
  // The disk and the bulge are one cloud of light, drawn on the inside of a ball that holds them, behind the worlds.
  // Its dust is no light: it is painted with the arms, and the stars read it from there and dim behind it.
  const paint = { value: null }, sky = { value: null }, inked = { value: 0 }, texel = { value: 1 }, steps = { value: phone ? 4 : 6 };
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(REACH + 6, 32, 16), new THREE.ShaderMaterial({ uniforms: { ...U, paint, inked, texel, steps }, side: THREE.BackSide, transparent: true, premultipliedAlpha: true, depthWrite: false,
    vertexShader: 'varying vec3 w;void main(){vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}', fragmentShader: CLOUD }));
  cloud.renderOrder = -3; stars.renderOrder = 6; cloud.frustumCulled = false; stars.material.uniforms = { ...U, paint }; root.add(cloud, stars); root.stars = stars;

  // Far sky: a few near stars, sharp, and behind them the other galaxies, each with its own tilt and shape.
  const N = phone ? 1700 : 3200, fp = new Float32Array(N * 3), fc = new Float32Array(N * 3), fs = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(150 + rnd() * 60).toArray(fp, i * 3); const m = rnd() ** 9; heat(col, .2 + rnd() * .75).multiplyScalar(.07 + rnd() * .2 + m * 1.3).toArray(fc, i * 3); fs.set([1.35 + m * 2.4, rnd()], i * 2); }
  const far = new THREE.Points(geo({ position: [fp, 3], c: [fc, 3], s: [fs, 2] }), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `uniform float t,px;attribute vec3 c;attribute vec2 s;varying vec3 k;${LENS}${POINT}void main(){gl_Position=projectionMatrix*lens(modelViewMatrix*vec4(position,1.));k=c*point(s.x*px*1.35,6.*px)*(.9+.1*sin(t*(1.+s.y)+s.y*50.));}`, fragmentShader: `varying vec3 k;void main(){${DOT}}` }));
  const G = phone ? 170 : 420, gp = new Float32Array(G * 3), gc = new Float32Array(G * 3), gs = new Float32Array(G * 4);
  for (let i = 0; i < G; i++) { v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(214).toArray(gp, i * 3); const m = rnd() ** 7, round = rnd() < .38; heat(col, round ? .1 + rnd() * .3 : .3 + rnd() * .6).multiplyScalar(.1 + rnd() * .16 + m * .26).toArray(gc, i * 3); gs.set([3.4 + rnd() * 3 + m * 30, rnd() * TAU, round ? .55 + rnd() * .45 : .16 + rnd() * .75, round ? 0 : 1], i * 4); }
  const others = new THREE.Points(geo({ position: [gp, 3], c: [gc, 3], s: [gs, 4] }), new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `uniform float px;attribute vec3 c;attribute vec4 s;varying vec3 k;varying vec3 f;${LENS}void main(){gl_Position=projectionMatrix*lens(modelViewMatrix*vec4(position,1.));gl_PointSize=s.x*px*1.5;k=c;f=s.yzw;}`,
    fragmentShader: 'varying vec3 k,f;void main(){vec2 p=(gl_PointCoord-.5)*2.;p=mat2(cos(f.x),sin(f.x),-sin(f.x),cos(f.x))*p;p.y/=f.y;float r=length(p),a=r>1e-6?atan(p.y,p.x):0.,arms=1.+f.z*.55*cos(a*2.+log(r+.06)*5.);float l=(exp(-r*r*46.)*1.2+exp(-r*4.4)*.62*arms)*(1.-smoothstep(.55,1.,r));gl_FragColor=vec4(mix(k,vec3(max(k.r,k.b))*vec3(1.,.84,.64),exp(-r*7.)*.7)*l,1.);}' }));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(230, 40, 24), new THREE.ShaderMaterial({ uniforms: { ...U, sky }, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D sky;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(sky,u).rgb,1.);}' }));
  dome.renderOrder = -5; others.renderOrder = far.renderOrder = -4; others.frustumCulled = far.frustumCulled = stars.frustumCulled = false; const heaven = new THREE.Group(); heaven.add(dome, others, far);

  // Comets on long tilted orbits. A tail is blown outward by the light at the centre, whichever way the comet goes; the heavier dust lags behind in a curve.
  const K = phone ? 3 : 4, S = 40, cp = new Float32Array(K * 2 * S * 2 * 4); for (let i = 0; i < K * 2; i++) for (let j = 0; j < S; j++) for (let e = 0; e < 2; e++) cp.set([i >> 1, j / (S - 1), e * 2 - 1, i % 2], ((i * S + j) * 2 + e) * 4);
  const idx = []; for (let i = 0; i < K * 2; i++) for (let j = 0; j < S - 1; j++) { const o = (i * S + j) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  const cg = geo({ m: [cp, 4], position: [new Float32Array(K * 2 * S * 2 * 3), 3] }); cg.setIndex(idx);
  const comets = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: U, ...add, side: THREE.DoubleSide, vertexShader: `uniform float t,birth;attribute vec4 m;varying float u,x,gas,k;${NOISE}${LENS}
    vec3 head(float i,float dt){float r=21.+h1(i*7.1)*12.,e=.28+.25*h1(i*2.3),a=(t+dt)*(.03+h1(i*3.3)*.02)+i*1.7+.6,T=(h1(i*9.7)-.5)*1.7,P=h1(i*2.9)*6.28;float R=r*(1.-e*e)/(1.+e*cos(a));vec3 p=vec3(cos(a)*R,sin(a)*sin(T)*R,sin(a)*cos(T)*R);return vec3(cos(P)*p.x+sin(P)*p.z,p.y,cos(P)*p.z-sin(P)*p.x);}
    void main(){float s=m.y,i=m.x;gas=m.w;vec3 h=head(i,0.),go=normalize(head(i,.5)-h),out0=normalize(h);float R=length(h),L=(gas>.5?5.6:3.9)*(1.-smoothstep(16.,40.,R))+.6;vec3 bend=out0-go*(gas>.5?.1:.62)*s;vec3 p=h+bend*s*L;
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
    texel.value = REACH / width; await Promise.all([make(paint, DISK, width * 2, width * 2), make(sky, SKY, width, width / 2, { wrapS: THREE.RepeatWrapping, type: THREE.HalfFloatType })]);
  }
  return { root, sky: heaven, comets, warp, budget, paint: paintAll, ink(dt) { if (paint.value) inked.value = Math.min(1, inked.value + dt); }, dispose() { for (const t of kept) t.dispose(); } };
}
