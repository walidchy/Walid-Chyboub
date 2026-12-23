// Layer 5, holographic rings. The three orbits of the original nucleus keep
// their radii, tilts, speeds and colours: a faint full ring with three bright
// arcs that run around it, longer with the voice's low band and faster while
// Orbit thinks. Two more rings join on capable devices: a segmented one close
// to the core and an outer scale of ticks with a few data marks. Each ring
// turns on its own clock, and its inclination precesses slowly. State tints
// blend in by weight instead of switching, and rings are hidden behind the core.
import {THREE,ORDER} from './stage.mjs';
import {ribbon,ribbonEdge} from './glsl.mjs';
import {strips} from './strips.mjs';
import {R} from './nucleus.mjs';

const SAMPLES=180;
// rad (in core radii), tilt, initial turn, speed, colour, style: 0 arcs, 1 segments, 2 ticks.
const ORBITS=[
    {rad:1.36,tilt:.42,turn:0,speed:.24,color:'#7fe9ff',style:0},
    {rad:1.55,tilt:-.66,turn:1.9,speed:-.17,color:'#8f9bff',style:0},
    {rad:1.74,tilt:.2,turn:3.7,speed:.12,color:'#4dc3ff',style:0},
    {rad:1.2,tilt:-.18,turn:.8,speed:-.3,color:'#00e5ff',style:1},
    {rad:1.95,tilt:.55,turn:2.6,speed:.07,color:'#198cff',style:2}];
const COUNT={high:5,medium:4,low:3};

export function makeRings(stage,{shared}){
    const {world}=stage;
    const n=ORBITS.length;
    const u={...shared,uView:{value:new THREE.Vector2(1,1)},uGrow:{value:0},uFlash:{value:0},uEnergy:{value:0},uLow:{value:0},
        uThinking:{value:0},
        uTurn:{value:new Float32Array(n)},uTilt:{value:new Float32Array(n)},uSpin:{value:new Float32Array(n)},
        uColor:{value:ORBITS.map(o=>new THREE.Color(o.color))},
        uMood:{value:new THREE.Color()},uMoodWeight:{value:0}};
    const material=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:u,
        vertexShader:`attribute vec2 aStrip;attribute vec4 aRing;
        uniform float uGrow,uLow,uEnergy;uniform float uTurn[${n}],uTilt[${n}];
        varying float vU,vStyle,vIndex;
        ${ribbon}
        vec3 ringPoint(float s,int i){
            float rad=${R.toFixed(3)}*aRing.x*(.6+.4*uGrow)*(1.+uLow*.05);
            float a=s*6.2831853,tilt=uTilt[i],turn=uTurn[i];
            float x=cos(a)*rad,z0=sin(a)*rad;
            float y=-z0*sin(tilt),z=z0*cos(tilt);
            return vec3(x*cos(turn)-z*sin(turn),y,x*sin(turn)+z*cos(turn));
        }
        void main(){
            int i=int(aRing.w+.5);
            float s=aStrip.x;
            vec3 p=ringPoint(s,i),q=ringPoint(s+.004,i);
            vU=s;vStyle=aRing.z;vIndex=aRing.w;
            // Arcs are drawn wider than the faint ring under them.
            float width=aRing.z<.5?1.6+uEnergy*1.2:aRing.z<1.5?1.2:1.;
            gl_Position=ribbon(p,q,aStrip.y,width,1.);
        }`,
        fragmentShader:`varying float vU,vStyle,vIndex;
        uniform float uGrow,uFlash,uEnergy,uLow,uThinking,uMoodWeight,uTime;uniform float uSpin[${n}];
        uniform vec3 uColor[${n}];uniform vec3 uMood;
        ${ribbonEdge}
        void main(){
            int i=int(vIndex+.5);
            vec3 color=mix(uColor[i],uMood,uMoodWeight);
            float level,width;
            if(vStyle<.5){
                // A faint full ring and three bright arcs with tapered ends.
                float length=.08+uLow*.16+uThinking*.04;
                float arcs=0.;
                for(int k=0;k<3;k++){
                    float x=fract(vU-uSpin[i]-float(k)/3.);
                    arcs=max(arcs,smoothstep(0.,.02,x)*smoothstep(length,length-.03,x));
                }
                level=(.1+uEnergy*.12)+arcs*(.42+uEnergy*.45);
                width=mix(.5,1.,arcs);
            }else if(vStyle<1.5){
                // Segments with gaps, drifting against the ring's turn.
                float seg=fract(vU*36.-uSpin[i]*4.);
                level=.24*smoothstep(0.,.06,seg)*smoothstep(.62,.56,seg)+.03;
                width=1.;
            }else{
                // A scale of ticks, with brighter data marks travelling along it.
                float tick=1.-smoothstep(0.,.12,abs(fract(vU*96.)-.5)*2.-.76);
                float mark=step(.92,fract(vU*7.+uSpin[i]))*step(fract(vU*96.),.5);
                level=.05+tick*.12+mark*.35;
                width=1.;
            }
            // A faint holographic shimmer along the ring.
            level*=.9+.1*sin(vU*420.+uTime*3.);
            // THREE.Color uniforms are already linear.
            gl_FragColor=vec4(color*level*uGrow*(1.+uFlash*2.2)*ribbonEdge(width),1.);
        }`
    });
    let mesh;
    function build(tier){
        if(mesh){world.remove(mesh);mesh.geometry.dispose()}
        const count=COUNT[tier]||COUNT.medium;
        mesh=new THREE.Mesh(strips(count,SAMPLES,i=>({aRing:[ORBITS[i].rad,ORBITS[i].tilt,ORBITS[i].style,i]})),material);
        mesh.name='rings';
        mesh.frustumCulled=false;
        mesh.renderOrder=ORDER.scene;
        world.add(mesh);
    }
    build(stage.tier);
    const moodColors={listening:new THREE.Color('#31f7aa'),thinking:new THREE.Color('#ffb451'),error:new THREE.Color('#ff9988')};
    let clock=0,spin=0;
    return {
        setTier:build,
        update(view){
            const {fx,dt}=view;
            u.uView.value.set(view.W,view.H);
            u.uGrow.value=view.grow;
            // The rings flash in as the core ignites.
            u.uFlash.value=view.flash||0;
            u.uEnergy.value=fx.signal?fx.energy:0;
            u.uLow.value=fx.signal?fx.bands[0]:0;
            u.uThinking.value=fx.mood.thinking;
            // Integrated clocks: thinking spins the rings faster without a jump.
            clock+=dt*(1+fx.mood.thinking*2.6+fx.mood.listening*.32)*(1+view.breath.ring*.08);
            spin+=dt*(1+fx.mood.thinking*1.8);
            ORBITS.forEach((o,i)=>{
                u.uTurn.value[i]=o.turn+clock*o.speed*.35;
                u.uTilt.value[i]=o.tilt+Math.sin(view.t*.05+i*1.7)*.06;
                u.uSpin.value[i]=spin*(.5+i*.17)*(i%2?-1:1)/(Math.PI*2);
            });
            // The strongest state tint wins, weighted by how far it has blended in.
            let best='listening';
            for(const key of ['thinking','error'])if(fx.mood[key]>fx.mood[best])best=key;
            u.uMood.value.copy(moodColors[best]);
            u.uMoodWeight.value=Math.min(1,fx.mood[best]);
        }
    };
}
