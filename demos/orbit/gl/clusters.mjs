// The five topic regions in WebGL: clusters of neurons around the nucleus, each
// in its topic colour. Positions, the gentle swell and every neuron's firing
// are computed in the vertex shader from the same formulas and clocks as
// regions.mjs, so the GPU and the tag statistics always agree. Mesh links and
// the bridges between neighbouring regions are ribbons; each region's heart
// is a soft glow; signals hop along the mesh exactly as in the 2D renderer.
// Everything here is hidden behind the core by its depth.
import {THREE,ORDER} from './stage.mjs';
import {ribbon,ribbonEdge} from './glsl.mjs';
import {strips} from './strips.mjs';
import {touch} from './ripples.mjs';

// Shared GLSL: where a neuron is, how far it is, how lit its region is.
// The 2D glow gradient (full, 40% at a fifth of the radius, nothing at the
// rim), and a 2D alpha turned into linear light: canvas adds glows in sRGB,
// so over dark space the same alpha is alpha^2.2 of the colour in linear.
const look=`
float profile(float x){return x<.2?mix(1.,.4,x/.2):x<1.?.4*(1.-(x-.2)/.8):0.;}
float a2(float a){return pow(clamp(a,0.,1.),2.2);}
`;
const neuron=`
uniform float uTime,uDolly,uRatio,uAppear,uEnergy,uFocus;
uniform float uClock[5],uLit[5];
uniform vec3 uTones[5];
vec3 neuronAt(vec3 base,float phase,float region){
    float swell=1.+.025*sin(uTime*.6+region*1.3);
    float w=sin(uTime*.5+phase)*.018;
    return base*swell+vec3(w,-w,w);
}
float firing(float fire,float rate,int region){
    float pulse=max(0.,sin(uClock[region]*rate+fire*7.));
    return pow(pulse,28.-uEnergy*14.);
}
// Nearer nodes are brighter; far ones fade into the dark.
float depthFade(vec4 mv){return clamp(.82-(-mv.z-uDolly)*.15,.28,1.15);}

// While a topic is in focus the other clusters dim, easing with the focus.
float shade(int region){return 1.-.45*uFocus+.75*uLit[region];}
`;

export function makeClusters(stage,{shared,regions,bridges,tones,touched}){
    const {world}=stage;
    const u={...shared,uView:{value:new THREE.Vector2(1,1)},uPointer:touched.uPointer,uTap:touched.uTap,uAppear:{value:0},uEnergy:{value:0},uFocus:{value:0},
        uClock:{value:new Float32Array(5)},uLit:{value:new Float32Array(5)},uFiring:{value:new Float32Array(5)},uTones:{value:tones.map(t=>new THREE.Color(t))}};
    const group=new THREE.Group();
    world.add(group);

    // Neurons: one sprite each, a white core inside a coloured glow that flares when it fires.
    const total=regions.reduce((n,r)=>n+r.n,0);
    const base=new Float32Array(total*3),meta=new Float32Array(total*4),rhythm=new Float32Array(total);
    let k=0;
    regions.forEach((r,ri)=>{
        for(let j=0;j<r.n;j++,k++){
            base.set(r.base.subarray(j*3,j*3+3),k*3);
            meta.set([r.phase[j],r.weight[j],r.rate[j],ri],k*4);
            rhythm[k]=r.fire[j];
        }
    });
    const pointGeometry=new THREE.BufferGeometry();
    pointGeometry.setAttribute('position',new THREE.BufferAttribute(base,3));
    pointGeometry.setAttribute('aNeuron',new THREE.BufferAttribute(meta,4));
    pointGeometry.setAttribute('aFire',new THREE.BufferAttribute(rhythm,1));
    const neurons=new THREE.Points(pointGeometry,new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,
        vertexShader:`attribute vec4 aNeuron;attribute float aFire;varying vec3 vColor;varying float vRatio,vTone,vFire,vCore,vWhite;
        ${neuron}${touch}
        void main(){
            int region=int(aNeuron.w+.5);
            vec4 mv=modelViewMatrix*vec4(neuronAt(position,aNeuron.x,aNeuron.w),1.);
            gl_Position=projectionMatrix*mv;
            // The pointer parts the neurons around it and lights them.
            vec3 touched=touchAt(screenPx(gl_Position));
            gl_Position=nudge(gl_Position,touched.xy);
            float fire=firing(aFire,aNeuron.z,region);
            float k=uDolly/-mv.z;
            // The 2D renderer's sizes in CSS px: a glow of 4 to 10, a firing
            // flare of 14 to 34 and a white core of 1 to 2.3.
            float glow=(4.+aNeuron.y*6.)*k,flare=fire>.06?(14.+20.*fire)*k:0.;
            float radius=max(glow,flare);
            gl_PointSize=max(2.,radius*2.*uRatio);
            // A tap ring brightens the neurons it crosses.
            vTone=shade(region)*uAppear*depthFade(mv)*(1.+tapLift(screenPx(gl_Position))*1.2+touched.z);
            vColor=uTones[region];
            vRatio=glow/radius;
            vFire=fire>.06?fire:0.;
            vCore=(1.+aNeuron.y*1.3)*.5*k/radius;
            vWhite=flare>0.?(9.+16.*fire)/(14.+20.*fire):1.;
        }`,
        fragmentShader:`varying vec3 vColor;varying float vRatio,vTone,vFire,vCore;varying float vWhite;
        ${look}
        void main(){
            float d=length(gl_PointCoord-.5)*2.;
            vec3 c=vColor*a2(profile(d/vRatio)*.75*vTone)*1.8;
            // Firing: a coloured flare over the sprite, a white one inside it.
            if(vFire>0.){
                c+=vColor*a2(profile(d)*min(.7,vFire*.53*vTone));
                c+=vec3(1.)*a2(profile(d/vWhite)*min(.58,vFire*.44*vTone));
            }
            c+=vec3(1.)*a2(smoothstep(vCore+.05,vCore*.6,d)*.85*vTone);
            gl_FragColor=vec4(c,1.);
        }`
    }));
    neurons.name='clusters.neurons';
    neurons.frustumCulled=false;
    neurons.renderOrder=ORDER.scene;
    group.add(neurons);

    // Mesh links inside each region, then the bridges between regions.
    const links=[];
    regions.forEach((r,ri)=>{
        for(let l=0;l<r.links.length;l+=2){
            const a=r.links[l],b=r.links[l+1];
            links.push({a:[...r.base.subarray(a*3,a*3+3)],b:[...r.base.subarray(b*3,b*3+3)],m:[r.phase[a],r.phase[b],ri,ri]});
        }
    });
    for(const [A,i,B,j] of bridges){
        const ra=regions.indexOf(A),rb=regions.indexOf(B);
        links.push({a:[...A.base.subarray(i*3,i*3+3)],b:[...B.base.subarray(j*3,j*3+3)],m:[A.phase[i],B.phase[j],ra,rb+10]});
    }
    const linkMaterial=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:u,
        vertexShader:`attribute vec2 aStrip;attribute vec3 aA,aB;attribute vec4 aLink;
        varying vec3 vColor;varying float vAlpha,vWidth;
        ${neuron}${ribbon}
        void main(){
            int ra=int(aLink.z+.5);
            bool bridge=aLink.w>=10.;
            float rb=bridge?aLink.w-10.:aLink.w;
            vec3 a=neuronAt(aA,aLink.x,aLink.z),b=neuronAt(aB,aLink.y,rb);
            float s=aStrip.x;
            vec3 p=mix(a,b,s),q=mix(a,b,s<.5?s+.1:s-.1);
            float lit=uLit[ra];
            vWidth=bridge?.7:.6+.5*lit;
            gl_Position=ribbon(p,q,aStrip.y,vWidth,s<.5?1.:-1.);
            vec4 mv=modelViewMatrix*vec4(p,1.);
            vColor=uTones[ra];
            // Thin lines keep their own linear levels: alpha^2.2 would erase them.
            vAlpha=bridge?.03*uAppear*depthFade(mv):(.13+.2*lit)*shade(ra)*uAppear*depthFade(mv);
        }`,
        fragmentShader:`varying vec3 vColor;varying float vAlpha,vWidth;${ribbonEdge}${look}
        void main(){gl_FragColor=vec4(vColor*vAlpha*ribbonEdge(vWidth),1.);}`
    });
    const linkMesh=new THREE.Mesh(strips(links.length,2,i=>({aA:links[i].a,aB:links[i].b,aLink:links[i].m})),linkMaterial);
    linkMesh.name='clusters.links';
    linkMesh.frustumCulled=false;
    linkMesh.renderOrder=ORDER.scene;
    group.add(linkMesh);

    // Each region's heart: a wide soft glow, a little stronger when lit.
    const hubGeometry=new THREE.InstancedBufferGeometry();
    hubGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));
    hubGeometry.setIndex([0,1,2,0,2,3]);
    hubGeometry.setAttribute('aCenter',new THREE.InstancedBufferAttribute(Float32Array.from(regions.flatMap(r=>r.center)),3));
    hubGeometry.setAttribute('aRegion',new THREE.InstancedBufferAttribute(Float32Array.from(regions.map((_,i)=>i)),1));
    hubGeometry.instanceCount=regions.length;
    const hubs=new THREE.Mesh(hubGeometry,new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,
        vertexShader:`attribute vec3 aCenter;attribute float aRegion;varying vec2 vP;varying vec3 vColor;varying float vAlpha,vRegion;
        uniform float uFiring[5];
        ${neuron}
        void main(){
            int region=int(aRegion+.5);
            vec4 mv=modelViewMatrix*vec4(aCenter,1.);
            vP=position.xy;
            mv.xy+=position.xy*.5;
            gl_Position=projectionMatrix*mv;
            vColor=uTones[region];
            // The heart glows with the region's measured firing rate.
            vAlpha=(.11+.08*uLit[region]+uFiring[region]*.9)*shade(region)*uAppear*depthFade(mv);
            vRegion=aRegion;
        }`,
        fragmentShader:`varying vec2 vP;varying vec3 vColor;varying float vAlpha,vRegion;uniform float uTime;${look}
        void main(){
            float d=length(vP);
            vec3 c=vColor*a2(profile(d)*vAlpha);
            // Contact reaches out: thin waves leave its heart and fade as they spread.
            if(vRegion>3.5){
                for(int k=0;k<2;k++){
                    float w=fract(uTime*.28+float(k)*.5);
                    c+=vColor*exp(-pow(abs((d-w)*22.),2.))*(1.-w)*(1.-w)*.06*vAlpha*4.;
                }
            }
            gl_FragColor=vec4(c,1.);
        }`
    }));
    hubs.name='clusters.hubs';
    hubs.frustumCulled=false;
    hubs.renderOrder=ORDER.scene;
    group.add(hubs);

    // Signals: six per region hop between linked neurons, computed as in regions.mjs.
    const SIGNALS=Math.max(...regions.map(r=>r.personality.signals));
    const signalGeometry=new THREE.BufferGeometry();
    const signalAt=new Float32Array(regions.length*SIGNALS*3),signalMeta=new Float32Array(regions.length*SIGNALS*2);
    signalGeometry.setAttribute('position',new THREE.BufferAttribute(signalAt,3).setUsage(THREE.DynamicDrawUsage));
    signalGeometry.setAttribute('aSignal',new THREE.BufferAttribute(signalMeta,2).setUsage(THREE.DynamicDrawUsage));
    const signals=new THREE.Points(signalGeometry,new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,
        vertexShader:`attribute vec2 aSignal;varying vec3 vColor;varying float vAlpha,vCore;
        ${neuron}
        void main(){
            int region=int(aSignal.x+.5);
            vec4 mv=modelViewMatrix*vec4(position,1.);
            gl_Position=projectionMatrix*mv;
            gl_PointSize=max(2.,14.*uDolly/-mv.z*uRatio);
            vCore=1./(7.*uDolly/-mv.z);
            vColor=uTones[region];
            vAlpha=aSignal.y*shade(region)*uAppear*depthFade(mv);
        }`,
        fragmentShader:`varying vec3 vColor;varying float vAlpha,vCore;${look}
        void main(){
            float d=length(gl_PointCoord-.5)*2.;
            vec3 c=vColor*a2(profile(d)*.9*vAlpha)+vec3(1.)*a2(smoothstep(vCore+.06,vCore,d)*vAlpha);
            gl_FragColor=vec4(c,1.);
        }`
    }));
    signals.name='clusters.signals';
    signals.frustumCulled=false;
    signals.renderOrder=ORDER.scene;
    group.add(signals);

    const point=(r,ri,j,t,out,o)=>{
        const swell=1+.025*Math.sin(t*.6+ri*1.3),w=Math.sin(t*.5+r.phase[j])*.018;
        out[o]=r.base[j*3]*swell+w;out[o+1]=r.base[j*3+1]*swell-w;out[o+2]=r.base[j*3+2]*swell+w;
    };
    const pa=[0,0,0],pb=[0,0,0];
    return {
        update(view){
            const {fx,t}=view;
            u.uView.value.set(view.W,view.H);
            u.uAppear.value=view.appear;
            u.uEnergy.value=Math.max(fx.energy*.7,fx.bands[1]);
            u.uFocus.value=view.focus;
            regions.forEach((r,ri)=>{
                u.uClock.value[ri]=r.clock;
                u.uLit.value[ri]=r.lit;
                u.uFiring.value[ri]=r.firing;
                const lanes=r.links.length/2;
                for(let q=0;q<SIGNALS;q++){
                    const o=(ri*SIGNALS+q);
                    if(q>=r.personality.signals){signalMeta[o*2+1]=0;continue}
                    const run=r.clock*(.55+q*.09)*r.personality.hop+q*.37;
                    const cycle=Math.floor(run),s=run-cycle;
                    const l=((cycle*7919+q*104729+r.n*31)%lanes)*2;
                    point(r,ri,r.links[l],t,pa,0);point(r,ri,r.links[l+1],t,pb,0);
                    signalAt[o*3]=pa[0]+(pb[0]-pa[0])*s;signalAt[o*3+1]=pa[1]+(pb[1]-pa[1])*s;signalAt[o*3+2]=pa[2]+(pb[2]-pa[2])*s;
                    signalMeta[o*2]=ri;signalMeta[o*2+1]=Math.sin(s*Math.PI)*.9;
                }
            });
            signalGeometry.attributes.position.needsUpdate=true;
            signalGeometry.attributes.aSignal.needsUpdate=true;
        }
    };
}
