// Layer 6, the atmosphere: a soft blue and cyan aura around the nucleus. A
// billboard at the core's centre computes, for each pixel, the length of the
// view ray through a thin shell of glowing gas around the membrane: short
// over the middle of the core, longest at the limb, fading outward. A much
// wider, fainter haze in deep blue continues it into space, like the glow of
// the original 2D nucleus. Both breathe, rise a little with a real voice, and
// take a trace of the state's tint.
import {THREE,ORDER} from './stage.mjs';
import {linear} from './glsl.mjs';
import {R} from './nucleus.mjs';

const HAZE=3.6;

export function makeAtmosphere(stage,{shared}){
    const {world}=stage;
    const u={...shared,uRadius:{value:R},uGrow:{value:0},uLevel:{value:1},
        uTint:{value:new THREE.Color('#00e5ff')},uMood:{value:new THREE.Color()},uMoodWeight:{value:0}};
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,
        vertexShader:`uniform float uRadius;varying vec2 vP;
        void main(){
            vP=position.xy*${HAZE.toFixed(2)};
            vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
            c.xy+=vP*uRadius;
            gl_Position=projectionMatrix*c;
        }`,
        fragmentShader:`varying vec2 vP;uniform float uGrow,uLevel,uMoodWeight;uniform vec3 uTint,uMood;${linear}
        void main(){
            float d=length(vP);
            // Gas thins exponentially with height above the membrane, so the
            // glow has no edge; inside the disc only a thin rim shows.
            float shell=d>1.?exp(-(d-1.)*6.5):pow(d,8.)*.55;
            float haze=exp(-max(d-1.,0.)*1.6)*smoothstep(${HAZE.toFixed(2)},2.2,d);
            vec3 tint=mix(uTint,uMood,uMoodWeight*.6);
            vec3 c=mix(lin(vec3(.1,.55,1.)),tint,.45)*shell*.2
                  +lin(vec3(.04,.24,.71))*haze*.07
                  +lin(vec3(.57,.36,1.))*haze*smoothstep(1.5,3.,d)*.015;
            gl_FragColor=vec4(c*uLevel*uGrow,1.);
        }`
    }));
    mesh.name='atmosphere';
    mesh.frustumCulled=false;
    mesh.renderOrder=ORDER.scene;
    world.add(mesh);
    const moodColors={listening:new THREE.Color('#31f7aa'),thinking:new THREE.Color('#ffb451'),error:new THREE.Color('#ff9988')};
    return {
        update(view){
            const {fx}=view;
            u.uRadius.value=R*(view.coreScale||1);
            u.uGrow.value=view.grow;
            u.uLevel.value=(1+view.breath.atmosphere*.1)*(1+(fx.signal?fx.energy*.35:0))*(1+(view.flash||0)*1.6);
            let best='listening';
            for(const key of ['thinking','error'])if(fx.mood[key]>fx.mood[best])best=key;
            u.uMood.value.copy(moodColors[best]);
            u.uMoodWeight.value=Math.min(1,fx.mood[best]);
        }
    };
}
