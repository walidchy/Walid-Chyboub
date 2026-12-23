// The rings around the glass, like the housing of an instrument: a scale of
// ticks, broken arcs and scanning lines, each on its own axis and clock, and a
// ring that draws the voice's spectrum while Orbit speaks or listens. Without
// an analyser that ring stays quiet. State tints blend in by weight, and the
// rings flash as the core ignites and flare at an error.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R} from './pulse.mjs';
import {moodTint} from './mood.mjs';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const MOODS={listening:new THREE.Color('#31f7aa'),thinking:new THREE.Color('#ffb451'),error:new THREE.Color('#ff9988')};
// Rings per tier, besides the voice's.
const COUNT={high:5,medium:4,low:3};

export function makeRings(stage,{pulse,root}){
  const U=pulse.uniforms,gyro=[],own={uFlash:{value:0},uMood:{value:new THREE.Color()},uMoodWeight:{value:0}};
  const ringShader = kind => new THREE.ShaderMaterial({ uniforms: { ...U, ...own, rr: { value: V(0, 0, 0) }, spin: { value: 0 } }, ...ADD, side: THREE.DoubleSide, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: HEAD + `uniform vec3 rr,uMood;uniform float spin,uFlash,uMoodWeight;uniform float spec[48];varying vec2 q;void main(){float r=(length(q)-rr.x)/(rr.y-rr.x),a=atan(q.y,q.x)/6.28318+.5,l=0.,w=fwidth(r)*1.2;
    float edge=smoothstep(w,0.,abs(r-.06))+smoothstep(w,0.,abs(r-.94));
    ${[ // 0 ticks, 1 arcs, 2 scanner, 3 voice spectrum
      'float n=fract(a*180.),big=step(fract(a*36.),.2);l=smoothstep(.42,.3,abs(n-.5))*step(r,.35+big*.6)*(.35+big*.5);',
      'float id=floor(a*14.),h=h1(id*3.7);float g=fract(a*14.);l=step(.36,h)*smoothstep(.0,.03,g)*smoothstep(1.,.97,g)*(step(.35,r)*step(r,.75)*(.25+.5*step(.72,h))+edge*.5);l*=.6+.4*sin(t*1.3+id*2.);',
      'float d=fract(a-t*.09*rr.z);l=smoothstep(w*1.5,0.,abs(r-.5))*(.18+1.6*pow(d,22.))+step(.985,d)*step(abs(r-.5),.4)*1.2;l+=step(fract(a*8.),.03)*step(abs(r-.5),.3)*.6;',
      'float m=abs(fract(a*2.+.5)*2.-1.);float i=m*47.;float v=mix(spec[int(i)],spec[min(47,int(i)+1)],fract(i));float g=fract(a*192.);l=smoothstep(.5,.34,abs(g-.5)*1.3)*step(r,.05+v*.95)*(.35+.8*r+v*.5);'][kind]}
    gl_FragColor=vec4(mix(mix(mix(mood,uMood,uMoodWeight),objTone,obj*.6),vec3(.75,.93,1.),.3)*l*(1.+band.y*.8+busy*.4)*smoothstep(.45,.95,born)*(1.+uFlash*2.2)*rr.z*rr.z,1.);}` });
  for (const [kind, r0, r1, x, y, speed, gain] of [[0, 2.0, 2.1, .12, .1, .12, .85], [1, 2.2, 2.36, -.22, .16, -.2, .95], [2, 1.86, 1.96, 1.28, -.3, .3, 1.15], [1, 2.44, 2.52, 1.1, .5, .14, .9], [2, 2.56, 2.64, .3, -.25, -.26, .9]]) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 192, 1), ringShader(kind)); m.material.uniforms.rr.value.set(r0, r1, gain); m.renderOrder = ORDER.scene; m.name = gyro.length ? 'rings.' + gyro.length : 'rings'; const axis = new THREE.Group(); axis.rotation.set(x, y, 0); axis.add(m); root.add(axis); gyro.push({ m, axis, speed, x, y });
  }
  const voice = new THREE.Mesh(new THREE.RingGeometry(R * 1.06, R * 1.36, 256, 1), ringShader(3)); voice.material.uniforms.rr.value.set(R * 1.06, R * 1.36, 1); voice.name = 'rings.voice'; voice.renderOrder = ORDER.scene; root.add(voice); gyro.voice = voice;


  const setTier=tier=>gyro.forEach((g,i)=>{g.m.visible=i<(COUNT[tier]||COUNT.medium)});
  setTier(stage.tier);
  return {
    setTier,
    update(view){
      const {fx,dt,t,cam}=view,tint=moodTint(fx,t);
      own.uFlash.value=Math.max(view.flash||0,tint.flare*.55);
      own.uMood.value.copy(MOODS[tint.key]);own.uMoodWeight.value=tint.weight;
      // They lean with the camera, but never turn edge-on.
      const lean=Math.sin(cam.yaw)*.3;
      for(const g of gyro){
        g.m.rotation.z+=dt*g.speed*(1+fx.mood.thinking*5+U.band.value.y*3+U.obj.value*.8)*(1+view.breath.ring*.08);
        g.axis.rotation.x=g.x+cam.pitch*.5+Math.sin(t*.21+g.y*9)*.13;
        g.axis.rotation.y=g.y+lean+Math.cos(t*.17+g.x*7)*.13;
      }
    }
  };
}
