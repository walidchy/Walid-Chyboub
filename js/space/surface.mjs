// The skins of the worlds, grown once on the GPU and kept as textures. Drawing a
// world then costs a few texture reads instead of dozens of layers of noise in
// every pixel of every frame, so the noise can afford to be as rich as it likes.
import * as THREE from '../vendor/three/three.module.min.js';

// A small block of random numbers, read with smooth filtering: one texture read
// per octave where the scene needs noise that moves.
export function noiseBlock(size = 64) {
  const data = new Uint8Array(size ** 3); let s = 90210;
  for (let i = 0; i < data.length; i++) data[i] = (s = s * 16807 % 2147483647) >> 7;
  const t = new THREE.Data3DTexture(data, size, size, size);
  Object.assign(t, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
  return t;
}
export const BLOCK = `uniform highp sampler3D noise;float tn(vec3 x){vec3 i=floor(x),f=x-i;return textureLod(noise,(i+f*f*(3.-2.*f)+.5)/64.,0.).r;}
float tf(vec3 p){return tn(p)*.52+tn(p*2.03+1.7)*.26+tn(p*4.1+5.3)*.14+tn(p*8.3+9.1)*.08;}`;

// Draws a full-screen shader into a texture and puts the renderer back as it was.
export function makePainter(renderer) {
  const scene = new THREE.Scene(), camera = new THREE.Camera(), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); sheet.frustumCulled = false; scene.add(sheet);
  return {
    paint(material, target) {
      const was = renderer.getRenderTarget(), clear = renderer.autoClear; renderer.autoClear = false;
      sheet.material = material; renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.setRenderTarget(was); renderer.autoClear = clear;
    },
    // Builds a program off the main thread where the browser can, so that the page never stops for it.
    ready(material, target) {
      const stage = new THREE.Scene(), m = new THREE.Mesh(sheet.geometry, material), was = renderer.getRenderTarget(); m.frustumCulled = false; stage.add(m);
      renderer.setRenderTarget(target); const built = renderer.extensions.has('KHR_parallel_shader_compile') ? renderer.compileAsync(stage, camera) : renderer.compile(stage, camera); renderer.setRenderTarget(was); return built;
    },
    dispose() { sheet.geometry.dispose(); }
  };
}
export const SHEET = 'varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';

// Gradient noise: no lattice shows in a surface that is seen up close.
// one is always 1. A compiler that knew it would write every loop out in full, which took Direct3D more than
// twenty seconds for the worlds; kept in the dark it leaves the loops as they are and is done in one or two.
export const ONE = { value: 1 }, GRADIENT = `uniform int one;
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float gn(vec3 x){vec3 i=floor(x),f=x-i,u=f*f*f*(f*(f*6.-15.)+10.);
  vec4 a=vec4(dot(h33(i)*2.-1.,f),dot(h33(i+vec3(1,0,0))*2.-1.,f-vec3(1,0,0)),dot(h33(i+vec3(0,1,0))*2.-1.,f-vec3(0,1,0)),dot(h33(i+vec3(1,1,0))*2.-1.,f-vec3(1,1,0)));
  vec4 b=vec4(dot(h33(i+vec3(0,0,1))*2.-1.,f-vec3(0,0,1)),dot(h33(i+vec3(1,0,1))*2.-1.,f-vec3(1,0,1)),dot(h33(i+vec3(0,1,1))*2.-1.,f-vec3(0,1,1)),dot(h33(i+vec3(1,1,1))*2.-1.,f-vec3(1,1,1)));
  vec4 z=mix(a,b,u.z);vec2 y=mix(z.xy,z.zw,u.y);return mix(y.x,y.y,u.x)*1.2;}
float fb(vec3 p,int o){float s=0.,a=.5;for(int i=0;i<o*one;i++){s+=a*gn(p);p=p*2.03+vec3(3.1,1.7,5.3);a*=.5;}return s;}
float ridge(vec3 p,int o){float s=0.,a=.5,w=1.;for(int i=0;i<o*one;i++){float n=1.-abs(gn(p));n=n*n*w;w=clamp(n*1.7,0.,1.);s+=a*n;p=p*2.05+vec3(1.3,4.1,2.7);a*=.5;}return s;}`;

/* Each kind gives the height of its ground, its colour, how much it shines (a),
   and the light it gives off itself: cities, or lava. The palette of the project
   colours it, held back toward what rock, water and cloud look like. */
const KIND = [
  // Gas giant: bands sheared by turbulence, wound up round a few storms.
  `float spots=0.;vec3 q=p;
   for(int i=0;i<7*one;i++){float f=float(i)+seed;vec3 r=h33(vec3(f,f*1.7,3.));float la=(r.x-.5)*1.25,lo=r.y*6.283,cl=sqrt(1.-la*la);vec3 v=vec3(cos(lo)*cl,la,sin(lo)*cl);
     float R=i==0?.24:.06+.08*r.z;vec3 d=(q-v)*vec3(1.,1.75,1.);float k=exp(-dot(d,d)/(R*R)),t=(2.9*k)*(la>0.?1.:-1.),c=cos(t),s=sin(t);q=normalize(v*dot(v,q)*(1.-c)+q*c+cross(v,q)*s);
     if(i<3)spots=max(spots,smoothstep(.32,.75,k)*(i==0?1.:.6));}
   float slow=fb(q*vec3(1.7,4.,1.7)+seed,5),fine=fb(q*vec3(4.,21.,4.)+slow*2.6+seed*2.,7),y=q.y+.05*slow+.016*fine;
   float band=gn(vec3(y*5.3,seed,1.))*.75+gn(vec3(y*13.,seed,7.))*.55+gn(vec3(y*31.,seed,3.))*.22;float v=clamp(.52+band*.95+fine*.42,0.,1.);
   vec3 deep=mix(a,vec3(.2,.13,.09),.35),mid=mix(b,vec3(.55,.42,.3),.34),high=mix(c,vec3(.95,.9,.82),.5);
   col=v<.5?mix(deep,mid,smoothstep(0.,.5,v)):mix(mid,high,smoothstep(.45,.95,v));
   col=mix(col,mix(b*.8,vec3(.62,.2,.1),.35),spots*.62);col*=1.-.32*smoothstep(.72,1.,abs(p.y));hgt=v*.012;shine=.06;`,
  // Living world: warped continents with ranges, dry and green belts, ice at the poles, and towns by the water.
  `vec3 w=p+.3*vec3(fb(p*1.6+seed,4),fb(p*1.6+seed+9.,4),fb(p*1.6+seed+17.,4));float land=fb(w*1.5+seed*1.31,8)+.015,m=ridge(w*3.1+seed,7),up=smoothstep(0.,.16,land);
   float lat=abs(p.y),wet=fb(p*2.1+seed+40.,6),cap=smoothstep(.87,.95,lat+.17*fb(p*3.7+seed,7));
   vec3 ocean=mix(mix(vec3(.006,.024,.06),a*.42,.42),mix(vec3(.02,.17,.22),b*.5,.45),exp(min(land,0.)*15.)*.9);
   vec3 dry=mix(vec3(.34,.23,.13),b*vec3(.6,.52,.42),.42),green=mix(vec3(.04,.095,.03),b*.34,.62),rock=mix(vec3(.17,.14,.12),b*.2,.25);
   vec3 soil=mix(dry,green,smoothstep(-.16,.14,wet+.24-abs(lat-.28)*.7));soil=mix(soil,rock,smoothstep(.46,.74,m*up));soil=mix(soil,vec3(.74,.78,.82),smoothstep(.78,.94,m*up+lat*.24));soil*=.86+.8*fb(w*17.,5);
   float shore=smoothstep(-.004,.006,land);col=mix(ocean,soil,shore);col=mix(col,vec3(.8,.86,.92)*(.88+.3*fb(p*14.,4)),cap);shine=(1.-shore)*(1.-cap);hgt=shore*(.012+up*m*.075)+cap*.01;
   float towns=smoothstep(.02,.3,fb(p*7.+seed*3.,4))*smoothstep(.12,.01,land)*shore*(1.-cap)*step(lat,.74);vec3 g=p*64.,id=floor(g),r=h33(id);glow=towns*step(.62,r.x)*smoothstep(.42,.05,length(g-id-.25-r.yzx*.5))*(.45+r.z)+towns*.05;`,
  // Molten world: dark plates drifting apart over what shines below.
  `vec3 w=p+.09*vec3(fb(p*4.+seed,4),fb(p*4.+seed+5.,4),fb(p*4.+seed+11.,4));vec3 g=w*4.2+seed,i=floor(g),f=g-i;float A=9.,B=9.;
   for(int x=-1;x<=one;x++)for(int y=-1;y<=one;y++)for(int z=-1;z<=one;z++){vec3 o=vec3(x,y,z);float d=length(o+h33(i+o)-f);if(d<A){B=A;A=d;}else B=min(B,d);}
   float gap=B-A,rough=fb(w*9.+seed,7),pool=smoothstep(.2,.36,fb(p*1.9+seed*2.,5));float crack=max(smoothstep(.085+.05*rough,.0,gap),pool*smoothstep(-.12,.2,rough));
   col=mix(vec3(.028,.024,.026),vec3(.12,.1,.095),.5+rough)*(1.-.55*crack);glow=crack*(.35+.65*smoothstep(.07,.0,gap)+.5*rough)*(.5+.5*fb(p*3.+seed*5.,3)+.35);hgt=smoothstep(0.,.2,gap)*.03+rough*.03-crack*.012;shine=.04;`,
  // Ice world: bright plains, darker broken ground and long double ridges.
  `vec3 w=p+.12*vec3(fb(p*2.3+seed,4),fb(p*2.3+seed+7.,4),fb(p*2.3+seed+13.,4));float lines=0.,rims=0.;
   for(int i=0;i<6*one;i++){float f=float(i)+seed*.7;vec3 v=normalize(h33(vec3(f,2.,f*1.3))-.5);float d=abs(dot(w+.05*fb(p*5.+f,3),v)-(h33(vec3(f,8.,1.)).x-.5)*1.1),k=smoothstep(-.25,.15,gn(p*2.2+f*3.));lines=max(lines,smoothstep(.016,.002,d)*k);rims=max(rims,smoothstep(.013,.0,abs(d-.014))*k);}
   float web=ridge(w*4.5+seed,6),old=smoothstep(-.02,.24,fb(w*1.9+seed*2.,6)),grain=fb(p*22.,5);web=smoothstep(.62,.9,web);
   float tide=smoothstep(-.3,.34,fb(p*vec3(1.1,1.7,1.1)+seed*4.,6));col=mix(mix(c,vec3(.84,.89,.93),.35)*.8,mix(b,vec3(.3,.42,.52),.22)*.5,max(old*.85,tide*.62));col=mix(col,mix(a,b*.35,.35),lines*.8+web*.45*old);col*=.94+.45*grain;
   hgt=rims*.012-lines*.008+web*.014+old*(.01+.03*fb(w*6.,6))+grain*.004;shine=.34*(1.-old*.7);`,
  // Bare rock: craters of every size, the young ones with bright rays.
  `float base=fb(p*2.+seed,8),pits=0.,rays=0.,floorT=0.;
   for(int s=0;s<4*one;s++){float F=2.6*pow(2.1,float(s));vec3 g=p*F+seed,i=floor(g);
     for(int x=-1;x<=one;x++)for(int y=-1;y<=one;y++)for(int z=-1;z<=one;z++){vec3 o=i+vec3(x,y,z),r=h33(o);if(r.x>.5)continue;vec3 at=(o+.25+.5*h33(o+19.)-seed)/F;float off=abs(length(at)-1.)*F;if(off>.55)continue;
       float R=(.16+.3*r.y*r.y)/F,d=distance(p,normalize(at))/R*(1.+.12*gn(p*F*5.));if(d>3.2)continue;float bowl=d<1.?(d*d-1.)*(1.-.25*r.z):0.;bowl=max(bowl,-.62);pits+=R*(bowl*.34+.13*exp(-(d-1.)*(d-1.)*18.));floorT=max(floorT,smoothstep(1.,.75,d)*.5);
       if(r.z>.86)rays=max(rays,exp(-d*.95)*smoothstep(.1,.75,gn(normalize(p-normalize(at))*9.+o)+.5));}}
   col=mix(mix(a,vec3(.11,.09,.08),.45),mix(b,vec3(.42,.35,.3),.42)*.8,smoothstep(-.28,.3,base));col=mix(col,mix(c,vec3(.75),.4)*.8,smoothstep(.12,.5,fb(p*5.+seed,6))*.5+rays*.55);col*=1.-.35*floorT;col*=.9+.35*fb(p*26.,4);
   hgt=base*.05+pits+fb(p*13.+seed,5)*.012;shine=.02;`,
];
const surface = kind => `varying vec2 uv0;uniform float seed;uniform vec3 a,b,c;layout(location=0) out vec4 skin;layout(location=1) out vec4 ground;${GRADIENT}
void main(){float ph=uv0.x*6.2831853,th=(1.-uv0.y)*3.14159265;vec3 p=vec3(-cos(ph)*sin(th),cos(th),sin(ph)*sin(th)),col=vec3(0.);float hgt=0.,shine=0.,glow=0.;${KIND[kind]}
skin=vec4(sqrt(clamp(col,0.,1.)),clamp(shine,0.,1.));ground=vec4(hgt,glow,0.,1.);}`;
// The slope of the ground, kept as a push on the normal so that flat ground stays exactly flat.
const SLOPE = `varying vec2 uv0;uniform sampler2D map;uniform vec2 texel;uniform float steep;void main(){vec4 m=texture2D(map,uv0);float s=max(.06,sin(uv0.y*3.14159265));
float e=texture2D(map,vec2(fract(uv0.x+texel.x),uv0.y)).r-texture2D(map,vec2(fract(uv0.x-texel.x),uv0.y)).r,n=texture2D(map,uv0+vec2(0.,texel.y)).r-texture2D(map,uv0-vec2(0.,texel.y)).r;
vec2 g=vec2(e/(texel.x*12.5663706*s),n/(texel.y*6.2831853))*steep;gl_FragColor=vec4((g*127.+128.)/255.,clamp(m.g,0.,1.),1.);}`;
// Weather for every living world: fronts and spirals. Each world wears it turned another way.
const CLOUDS = `varying vec2 uv0;${GRADIENT}void main(){float ph=uv0.x*6.2831853,th=(1.-uv0.y)*3.14159265;vec3 p=vec3(-cos(ph)*sin(th),cos(th),sin(ph)*sin(th)),q=p;
for(int i=0;i<9*one;i++){float f=float(i);vec3 r=h33(vec3(f*3.1,5.,f));float la=(r.x<.5?-1.:1.)*(.25+.5*r.y),lo=r.z*6.283,cl=sqrt(1.-la*la);vec3 v=vec3(cos(lo)*cl,la,sin(lo)*cl),d=q-v;float R=.13+.13*r.y,k=exp(-dot(d,d)/(R*R)),t=4.2*k*(la>0.?1.:-1.),c=cos(t),s=sin(t);q=normalize(v*dot(v,q)*(1.-c)+q*c+cross(v,q)*s);}
vec3 w=q+.22*vec3(fb(q*2.4,5),fb(q*2.4+8.,5),fb(q*2.4+15.,5));float big=fb(w*vec3(1.9,3.,1.9)+4.,8),puff=fb(w*9.+2.,6);float belt=.09*cos(q.y*11.)+.05;
float k=smoothstep(-.03,.42,big+belt+puff*.34);gl_FragColor=vec4(k*(.72+.5*puff+.12),0.,0.,1.);}`;

/* ---------- the skins of all the worlds, a little work per frame ---------- */
export function makeSkins(renderer, painter, width) {
  const texture = { depthBuffer: false, type: THREE.UnsignedByteType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) };
  const made = [], materials = [], blank = new THREE.DataTexture(new Uint8Array([20, 20, 24, 0]), 1, 1), level = new THREE.DataTexture(new Uint8Array([128, 128, 0, 255]), 1, 1); blank.needsUpdate = level.needsUpdate = true;
  const target = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(w, h, { ...texture, ...o }); made.push(t); return t; };
  const material = (fragmentShader, uniforms, glslVersion = null) => { const m = new THREE.ShaderMaterial({ vertexShader: SHEET, fragmentShader, uniforms, glslVersion, depthTest: false, depthWrite: false }); materials.push(m); return m; };
  const grow = [], desks = new Map(); let sky;
  const drop = t => { t.dispose(); made.splice(made.indexOf(t), 1); };
  // Where a skin is worked out before its two finished textures are taken from it; one for each size, shared by all.
  const desk = (w, h) => { let d = desks.get(w); if (!d) { d = target(w, h, { count: 2, generateMipmaps: false, minFilter: THREE.LinearFilter }); d.textures[1].type = THREE.HalfFloatType; desks.set(w, d); } return d; };
  // Colour and height first, in as many strips as asked, one for each call; then the slope from the height.
  const slope = material(SLOPE, { map: { value: null }, texel: { value: new THREE.Vector2() }, steep: { value: 1 } }), copy = material('varying vec2 uv0;uniform sampler2D map;void main(){gl_FragColor=texture2D(map,uv0);}', { map: { value: null } }), weather = material(CLOUDS, { one: ONE });
  const kind = k => grow[k] ??= material(surface(k), { one: ONE, seed: { value: 0 }, a: { value: null }, b: { value: null }, c: { value: null } }, THREE.GLSL3);
  function* grown(L, seed, w, strips) {
    const h = w / 2, C = L.c.map(x => new THREE.Color(x));
    const m = kind(L.kind);
    Object.assign(m.uniforms.seed, { value: seed }); m.uniforms.a.value = C[0]; m.uniforms.b.value = C[1]; m.uniforms.c.value = C[2];
    const work = desk(w, h);
    work.scissorTest = strips > 1;
    for (let i = 0; i < strips; i++) {
      if (i) { yield null; m.uniforms.seed.value = seed; m.uniforms.a.value = C[0]; m.uniforms.b.value = C[1]; m.uniforms.c.value = C[2]; }
      work.scissor.set(0, i * h / strips, w, h / strips); painter.paint(m, work);
    }
    const face = target(w, h), relief = target(w, h);
    copy.uniforms.map.value = work.textures[0]; painter.paint(copy, face);
    slope.uniforms.map.value = work.textures[1]; slope.uniforms.texel.value.set(1 / w, 1 / h); painter.paint(slope, relief);
    return { skin: face.texture, relief: relief.texture, free() { drop(face); drop(relief); } };
  }
  const skin = (L, seed, w) => grown(L, seed, w, 1).next().value;
  const skins = {
    width, blank, level, skin, grown, ready: false,
    // Resolves once every program for these kinds of ground has been built.
    async warm(kinds) { const plain = target(width, width / 2); await Promise.all([...[...new Set(kinds)].map(k => painter.ready(kind(k), desk(width, width / 2))), ...[slope, copy, weather].map(m => painter.ready(m, plain))]); drop(plain); skins.ready = true; },
    clouds() { if (!sky) { sky = target(width, width / 2); painter.paint(weather, sky); } return sky.texture; },
    dispose() { for (const t of made) t.dispose(); for (const m of materials) m.dispose(); blank.dispose(); level.dispose(); }
  };
  return skins;
}
