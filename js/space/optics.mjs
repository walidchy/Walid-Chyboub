// From the light of the scene to the picture on screen: the glow of what is bright,
// the lens with its darker corners and its colour fringe at speed, and the film.
// The glow walks down a few ever smaller pictures and back up, reading a handful of
// points at each; the rest is a single pass, so slow graphics move as little as possible.
import * as THREE from '../vendor/three/three.module.min.js';
import { SHEET } from './surface.mjs';

const LEVELS = 5;
// Averaged by brightness on the way in, so that one hot star cannot flash across the glow.
const DOWN = `varying vec2 uv0;uniform sampler2D map;uniform vec2 texel;uniform float first;
vec3 pick(vec2 o){return min(texture2D(map,uv0+o*texel).rgb,vec3(24.));}
vec4 weigh(vec3 c){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,1.7,l);return vec4(c,1.)/(1.+l);}
void main(){vec3 m=pick(vec2(0.)),a=pick(vec2(-1.,-1.)),b=pick(vec2(1.,-1.)),c=pick(vec2(-1.,1.)),d=pick(vec2(1.,1.));
if(first>.5){vec4 s=weigh(m)*2.+weigh(a)+weigh(b)+weigh(c)+weigh(d);gl_FragColor=vec4(s.rgb/s.a,1.);}else gl_FragColor=vec4(m*.25+(a+b+c+d)*.1875,1.);}`;
const UP = `varying vec2 uv0;uniform sampler2D map;uniform vec2 texel;uniform float gain;void main(){vec3 c=texture2D(map,uv0).rgb*4.;
for(int i=0;i<4;i++){vec2 o=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);c+=texture2D(map,uv0+o*texel).rgb*2.;}
for(int i=0;i<4;i++){vec2 o=vec2(i<2?1.:-1.,i==0||i==2?1.:-1.);c+=texture2D(map,uv0+o*texel).rgb;}gl_FragColor=vec4(c*.0625*gain,1.);}`;
const FILM = `varying vec2 uv0;uniform sampler2D map,glow;uniform float warp,flash,dark,shine;
void main(){vec2 d=uv0-.5;float r=dot(d,d);vec2 o=d*(r*.0026+warp*.009);vec3 c=vec3(texture2D(map,uv0-o).r,texture2D(map,uv0).g,texture2D(map,uv0+o).b)+texture2D(glow,uv0).rgb*shine;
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
  const make = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: SHEET, fragmentShader, uniforms: { map: { value: null }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const down = make(DOWN, { texel: { value: new THREE.Vector2() }, first: { value: 0 } }), up = make(UP, { texel: { value: new THREE.Vector2() }, gain: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true }), film = make(FILM, { glow: { value: steps[0].texture }, warp: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, shine: { value: 0 } }, { toneMapped: true });
  const optics = {
    // Switched off by the map when a screen cannot keep up.
    glow: { enabled: true }, lens: film.uniforms,
    size(w, h) { stage.setSize(w, h); steps.forEach((t, i) => t.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); },
    // Builds every program of the scene before its first picture, off the main thread where the browser can.
    ready(scene, camera) { if (!renderer.extensions.has('KHR_parallel_shader_compile')) return Promise.resolve(); renderer.setRenderTarget(stage); const built = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); return built; },
    render(scene, camera) {
      renderer.setRenderTarget(stage); renderer.render(scene, camera); renderer.setRenderTarget(null);
      if (optics.glow.enabled) {
        steps.forEach((t, i) => { const from = i ? steps[i - 1] : stage; down.uniforms.map.value = from.texture; down.uniforms.texel.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; painter.paint(down, t); });
        for (let i = LEVELS - 1; i > 0; i--) { const from = steps[i]; up.uniforms.map.value = from.texture; up.uniforms.texel.value.set(1 / from.width, 1 / from.height); up.uniforms.gain.value = .92; painter.paint(up, steps[i - 1]); }
      }
      film.uniforms.map.value = stage.texture; film.uniforms.shine.value = optics.glow.enabled ? .15 : 0; painter.paint(film, null);
    },
    dispose() { stage.dispose(); for (const t of steps) t.dispose(); for (const m of [down, up, film]) m.dispose(); }
  };
  return optics;
}
