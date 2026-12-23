// Layer 6, the atmosphere: a faint aura around the core. A
// billboard at the core's centre computes, for each pixel, the length of the
// view ray through a thin shell of glowing gas around the membrane: short
// over the middle of the core, longest at the limb, fading outward. A much
// wider, fainter haze in deep blue continues it into space, like the glow of
// the original 2D nucleus. Both breathe, rise a little with a real voice, and
// take a trace of the state's tint.
import {THREE,ORDER} from './stage.mjs';
import {linear} from './glsl.mjs';
import {R} from '../core.mjs';
import {moodTint} from './mood.mjs';

const HAZE=3.6;

export function makeAtmosphere(stage,{shared}){
    const {world}=stage;
    const u={...shared,uRadius:{value:R},uGrow:{value:0},uLevel:{value:1},
        uTint:{value:new THREE.Color('#8fc2ff')},uMood:{value:new THREE.Color()},uMoodWeight:{value:0}};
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
            vec3 c=mix(lin(vec3(.36,.6,1.)),tint,.35)*shell*.035
                  +lin(vec3(.12,.27,.62))*haze*.05;
            gl_FragColor=vec4(c*uLevel*uGrow,1.);
        }`
    }));
    mesh.name='atmosphere';
    mesh.frustumCulled=false;
    mesh.renderOrder=ORDER.scene;
    world.add(mesh);
    const moodColors={listening:new THREE.Color('#9fdcff'),thinking:new THREE.Color('#dbe7ff'),error:new THREE.Color('#ff9988')};
    return {
        update(view){
            const {fx}=view;
            u.uRadius.value=R*(.55+.45*view.grow)*(1+view.breath.scale*.01);
            u.uGrow.value=view.grow;
            const tint=moodTint(fx,view.t);
            u.uLevel.value=(1+view.breath.atmosphere*.1)*(1+(fx.signal?fx.energy*.35:0))*(1+(view.flash||0)*1.6)*(1+tint.flare*1.2);
            u.uMood.value.copy(moodColors[tint.key]);
            u.uMoodWeight.value=tint.weight;
        }
    };
}
