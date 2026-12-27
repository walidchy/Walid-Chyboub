// Touch: the pointer and taps on the scene. A tap sends a ring of light, with
// a fainter echo, out from where it landed; dust on the ring's front is pushed
// aside and lit, and neurons it crosses brighten. A mouse resting over the
// scene parts the dust around it. Everything is in CSS pixels on screen, so
// it agrees with the tags and with the Canvas 2D renderer's rings.
import {THREE,ORDER} from './stage.mjs';
import {linear} from './glsl.mjs';
import {MAX_TAPS,TAP_LIFE,RING_SPEED,RING_SLOWING} from '../touch.mjs';

// GLSL for layers that react to touch. The including shader declares uTime.
export const touch=`
uniform vec3 uPointer;uniform vec4 uTap[${MAX_TAPS}];uniform vec2 uView;
vec2 screenPx(vec4 clip){vec2 n=clip.xy/clip.w;return vec2((n.x*.5+.5)*uView.x,(.5-n.y*.5)*uView.y);}
float tapRadius(float age){return ${RING_SPEED.toFixed(1)}*age*(1.-age*${RING_SLOWING.toFixed(3)});}
// How much the tap rings' fronts light a point on screen.
float tapLift(vec2 px){
    float lift=0.;
    for(int i=0;i<${MAX_TAPS};i++){
        vec4 t=uTap[i];float age=uTime-t.z;
        if(t.w<=0.||age<0.||age>${TAP_LIFE.toFixed(2)})continue;
        float l=length(px-t.xy);
        lift+=exp(-pow(abs((l-tapRadius(age))/28.),2.))*(1.-age/${TAP_LIFE.toFixed(2)})*t.w;
    }
    return lift;
}
// Which way the pointer and the rings push a point, in CSS pixels, and how
// much they light it.
vec3 touchAt(vec2 px){
    vec2 d=px-uPointer.xy;float l=length(d);
    float f=uPointer.z*(1.-smoothstep(0.,150.,l));f*=f;
    vec3 t=vec3(d/max(l,1.)*f*16.,f*1.2);
    for(int i=0;i<${MAX_TAPS};i++){
        vec4 tap=uTap[i];float age=uTime-tap.z;
        if(tap.w<=0.||age<0.||age>${TAP_LIFE.toFixed(2)})continue;
        vec2 e=px-tap.xy;float le=length(e);
        float band=exp(-pow(abs((le-tapRadius(age))/28.),2.))*(1.-age/${TAP_LIFE.toFixed(2)})*tap.w;
        t+=vec3(e/max(le,1.)*band*12.,band*2.2);
    }
    return t;
}
// Move a clip-space position by a push in CSS pixels.
vec4 nudge(vec4 clip,vec2 push){clip.xy+=vec2(push.x,-push.y)/uView*2.*clip.w;return clip;}
`;

// The uniforms every touch-aware material shares.
export function touchUniforms(){
    return {uPointer:{value:new THREE.Vector3()},uTap:{value:Array.from({length:MAX_TAPS},()=>new THREE.Vector4())},
        uView:{value:new THREE.Vector2(1,1)}};
}

export function makeRipples(stage,{shared,touched}){
    const {scene}=stage;
    const u={...shared,...touched};
    // One quad over the screen, drawn only while a ring is running.
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,
        vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`varying vec2 vUv;uniform float uTime;${touch}${linear}
        void main(){
            vec2 px=vec2(vUv.x,1.-vUv.y)*uView;
            vec3 near_=lin(vec3(.62,.85,1.)),far_=lin(vec3(.2,.45,.95)),c=vec3(0.);
            for(int i=0;i<${MAX_TAPS};i++){
                vec4 t=uTap[i];float age=uTime-t.z;
                if(t.w<=0.||age<0.||age>${TAP_LIFE.toFixed(2)})continue;
                float l=length(px-t.xy),fade=1.-smoothstep(.3,1.,age/${TAP_LIFE.toFixed(2)});
                for(int e=0;e<2;e++){
                    float a=age-float(e)*.14;
                    if(a<0.)continue;
                    float r=tapRadius(a),w=1.1+a*2.4;
                    float ring=exp(-pow(abs((l-r)/w),2.)),glow=exp(-pow(abs((l-r)/(16.+a*36.)),2.))*.22;
                    c+=mix(near_,far_,min(1.,a*1.2))*(ring*.6+glow*.8)*fade*t.w*(e==0?1.:.4);
                }
            }
            gl_FragColor=vec4(c,1.);
        }`
    }));
    mesh.name='ripples';
    mesh.frustumCulled=false;
    mesh.renderOrder=ORDER.front;
    mesh.visible=false;
    scene.add(mesh);
    return {
        update(view){
            const pointer=view.pointer,taps=view.taps||[];
            touched.uView.value.set(view.W,view.H);
            touched.uPointer.value.set(pointer?.[0]||0,pointer?.[1]||0,pointer?.[2]||0);
            let running=false;
            touched.uTap.value.forEach((slot,i)=>{
                const tap=taps[taps.length-1-i];
                if(tap){slot.set(tap[0],tap[1],tap[2],tap[3]);running||=view.t-tap[2]<TAP_LIFE}
                else slot.set(0,0,0,0);
            });
            mesh.visible=running;
        },
        dispose(){mesh.geometry.dispose();mesh.material.dispose()}
    };
}
