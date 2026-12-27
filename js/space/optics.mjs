// From the light of the scene to the picture on screen: the glow of what is bright,
// the lens with its darker corners and its colour fringe at speed, and the film.
// The glow walks down a few ever smaller pictures and back up, reading a handful of
// points at each; the rest is a single pass, so slow graphics move as little as possible.
import * as THREE from '../vendor/three/three.module.min.js';
import { SHEET } from './surface.mjs';

const LEVELS = 5;
// A picture is drawn into the lower left part of its texture, as large as the screen can keep up with. Every point is read
// from inside that part: "at" takes a place on the screen, from 0 to 1, and an offset in points of the texture.
const PART = `varying vec2 uv0;uniform sampler2D map;uniform vec2 part,texel;vec3 at(vec2 p,vec2 o){return texture2D(map,clamp(p*part+o*texel,texel*.5,part-texel*.5)).rgb;}
`;
// Averaged by brightness on the way in, so that one hot star cannot flash across the glow.
const DOWN = PART + `uniform float first;vec3 pick(vec2 o){return min(at(uv0,o),vec3(24.));}
vec4 weigh(vec3 c){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,1.7,l);return vec4(c,1.)/(1.+l);}
void main(){vec3 m=pick(vec2(0.)),a=pick(vec2(-1.,-1.)),b=pick(vec2(1.,-1.)),c=pick(vec2(-1.,1.)),d=pick(vec2(1.,1.));
if(first>.5){vec4 s=weigh(m)*2.+weigh(a)+weigh(b)+weigh(c)+weigh(d);gl_FragColor=vec4(s.rgb/s.a,1.);}else gl_FragColor=vec4(m*.25+(a+b+c+d)*.1875,1.);}`;
const UP = PART + `uniform float gain;void main(){vec3 c=at(uv0,vec2(0.))*4.;
for(int i=0;i<4;i++){vec2 o=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);c+=at(uv0,o)*2.;}
for(int i=0;i<4;i++){vec2 o=vec2(i<2?1.:-1.,i==0||i==2?1.:-1.);c+=at(uv0,o);}gl_FragColor=vec4(c*.0625*gain,1.);}`;
const FILM = PART + `uniform sampler2D glow;uniform vec2 glowPart;uniform float warp,flash,dark,shine;
void main(){vec2 d=uv0-.5;float r=dot(d,d);vec2 o=d*(r*.0026+warp*.009);vec3 c=vec3(at(uv0-o,vec2(0.)).r,at(uv0,vec2(0.)).g,at(uv0+o,vec2(0.)).b)+texture2D(glow,min(uv0*glowPart,glowPart-texel)).rgb*shine;
c*=1.-smoothstep(.12,.62,r)*.7;c=mix(c,vec3(1.6,1.35,1.05),flash);gl_FragColor=vec4(c*(1.-dark),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
// A grain finer than one step of the screen keeps dark gradients free of bands.
gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}`;

// Light in three small floats, four bytes to a pixel instead of eight. Moving pictures about is what integrated graphics spend their
// time on: together with leaving the depths unresolved it halved the time of a frame on an Intel UHD. A phone that cannot draw into
// this format keeps the wider one.
function light(renderer, samples) {
  const gl = renderer.getContext(), kind = gl.R11F_G11F_B10F, wide = { type: THREE.HalfFloatType };
  if (!renderer.extensions.has('EXT_color_buffer_float') || samples && !Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, kind, gl.SAMPLES) || []).some(n => n >= samples)) return wide;
  return { ...wide, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' };
}

export function makeOptics(renderer, painter, samples) {
  const kind = light(renderer, samples), stage = new THREE.WebGLRenderTarget(1, 1, { ...kind, samples, resolveDepthBuffer: false }), steps = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, { ...kind, depthBuffer: false }));
  const make = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: SHEET, fragmentShader, uniforms: { map: { value: null }, part: { value: new THREE.Vector2(1, 1) }, texel: { value: new THREE.Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const down = make(DOWN, { first: { value: 0 } }), up = make(UP, { gain: { value: .92 } }, { blending: THREE.AdditiveBlending, transparent: true }), film = make(FILM, { glow: { value: steps[0].texture }, glowPart: { value: new THREE.Vector2(1, 1) }, warp: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, shine: { value: 0 } }, { toneMapped: true });
  const span = new THREE.Vector2(), partOf = t => span.set(t.viewport.z / t.width, t.viewport.w / t.height); let share = 1;
  const read = (m, t) => { m.uniforms.map.value = t.texture; m.uniforms.texel.value.set(1 / t.width, 1 / t.height); m.uniforms.part.value.copy(partOf(t)); };
  const optics = {
    // Switched off by the map when a screen cannot keep up.
    glow: { enabled: true }, lens: film.uniforms,
    size(w, h) { stage.setSize(w, h); steps.forEach((t, i) => t.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); optics.share(share); },
    // How much of its width and height the picture is drawn in. Another share costs nothing; another size stopped a laptop for a tenth of a second.
    share(k) { share = k; for (const t of [stage, ...steps]) t.viewport.set(0, 0, Math.max(1, Math.round(t.width * k)), Math.max(1, Math.round(t.height * k))); },
    // Builds every program of the scene before its first picture, off the main thread where the browser can.
    ready(scene, camera) { if (!renderer.extensions.has('KHR_parallel_shader_compile')) return Promise.resolve(); renderer.setRenderTarget(stage); const built = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); return built; },
    render(scene, camera) {
      // Three.js makes the picture as large as its width and height say, and afterwards resolves as much of it as they say.
      const { width, height, viewport } = stage; renderer.setRenderTarget(stage); stage.width = viewport.z; stage.height = viewport.w;
      renderer.render(scene, camera); stage.width = width; stage.height = height; renderer.setRenderTarget(null);
      if (optics.glow.enabled) {
        steps.forEach((t, i) => { down.uniforms.first.value = i ? 0 : 1; read(down, i ? steps[i - 1] : stage); painter.paint(down, t); });
        for (let i = LEVELS - 1; i > 0; i--) { read(up, steps[i]); painter.paint(up, steps[i - 1]); }
      }
      read(film, stage); film.uniforms.glowPart.value.copy(partOf(steps[0])); film.uniforms.shine.value = optics.glow.enabled ? .15 : 0; painter.paint(film, null);
    },
    dispose() { stage.dispose(); for (const t of steps) t.dispose(); for (const m of [down, up, film]) m.dispose(); }
  };
  return optics;
}
