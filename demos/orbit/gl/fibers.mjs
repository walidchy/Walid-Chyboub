// The fibre network in WebGL, in three tiers.
// Primary: the fibres of fibers.mjs that end on neurons, white-hot where they
// leave the core, pale blue, then their region's colour, tapering as they go,
// with a soft halo near the core.
// Secondary: the fibres reaching past the regions into space, and branches
// that leave a primary fibre part-way along and sway with it.
// Tertiary: a corona of fine hairs around the nucleus.
// Curves are evaluated in the vertex shader from the same control points and
// sway as fibers.mjs, so nothing is computed per frame on the CPU. Fibres grow
// out of the core during the entrance and are hidden behind it by its depth.
// gl/impulses.mjs draws the signals that travel along them.
import {THREE,ORDER} from './stage.mjs';
import {ribbon} from './glsl.mjs';
import {strips} from './strips.mjs';
import {R} from './nucleus.mjs';

const BRANCHES={high:64,medium:32,low:0};
const HAIRS={high:340,medium:150,low:60};
export const KIND={primary:0,secondary:1,hair:2,branch:3};

// Deterministic hash, so the shared generator (and the layout) is untouched.
const hash=x=>{x=Math.sin(x*12.9898+78.233)*43758.5453;return x-Math.floor(x)};

// GLSL shared with the impulses: where a fibre is at u along its length.
export const fiberCurve=`
attribute vec3 aP0,aP1,aP2,aP3,aBend,aOff;
attribute vec4 aMeta,aBranch;
uniform float uTime,uSway;
vec3 bez(vec3 a,vec3 b,vec3 c,vec3 d,float u){float v=1.-u;return v*v*v*a+3.*v*v*u*b+3.*v*u*u*c+u*u*u*d;}
vec3 fiberAt(float u){
    // The middle of each fibre sways like a strand in a current (fibers.mjs).
    float sway=sin(uTime*aMeta.y*2.2+aMeta.x)*uSway;
    vec3 q1=aP1+aBend*sway*.5,q2=aP2+aBend*sway;
    if(aBranch.y<2.5)return bez(aP0,q1,q2,aP3,u);
    // A branch leaves its parent at aBranch.x and bends away along aOff.
    float u0=aBranch.x;
    vec3 s0=bez(aP0,q1,q2,aP3,u0);
    vec3 t0=normalize(bez(aP0,q1,q2,aP3,u0+.02)-s0);
    vec3 e=s0+aOff*(1.+sway*.4);
    return bez(s0,s0+t0*.22,e-aOff*.4+t0*.08,e,u);
}`;

export function fiberLines(fibers,regions,tier){
    const lines=[];
    const add=(f,kind,branch=[-1,kind,0,0],off=[0,0,0])=>lines.push({
        aP0:f.p0,aP1:f.p1,aP2:f.p2,aP3:f.p3,aBend:f.bend,aOff:off,
        aMeta:[f.phase,f.speed,f.weight,f.region],aBranch:branch,aIndex:[lines.length],kind,fiber:f,region:f.region});
    // fibers.mjs puts twenty fibres per region to neurons first, then those reaching into space.
    const toNeurons=regions.length*20;
    fibers.forEach((f,i)=>add(f,i<toNeurons?KIND.primary:KIND.secondary));
    const branches=BRANCHES[tier]??BRANCHES.medium;
    for(let b=0,i=0;b<branches&&i<toNeurons*3;i++){
        const f=fibers[i%toNeurons];
        if(hash(i*1.31)<.45)continue;
        const u0=.32+.3*hash(i+.7),len=.3+.45*hash(i+.3);
        // Away from the core, then sideways.
        const d=f.p3.map((v,k)=>v/Math.hypot(...f.p3)*.6+(hash(i*3+k)-.5)*1.6);
        const l=Math.hypot(...d);
        add(f,KIND.branch,[u0,KIND.branch,len,hash(i+.9)],d.map(v=>v/l*len));
        b++;
    }
    return lines;
}

export function hairLines(regions,tier){
    const count=HAIRS[tier]??HAIRS.medium,lines=[];
    for(let i=0;i<count;i++){
        // Spread evenly over the sphere on a golden spiral.
        const y=1-2*(i+.5)/count,r=Math.sqrt(1-y*y),a=i*2.39996323;
        const d=[Math.cos(a)*r,y,Math.sin(a)*r];
        const len=.18+.75*hash(i+.11)**1.8;
        const bend=[hash(i+.2)-.5,hash(i+.4)-.5,hash(i+.6)-.5].map(v=>v*.5);
        // Tint toward the nearest region.
        let region=0,best=-2;
        regions.forEach((g,ri)=>{const c=g.dir[0]*d[0]+g.dir[1]*d[1]+g.dir[2]*d[2];if(c>best){best=c;region=ri}});
        const at=k=>d.map((v,j)=>v*(R*.99+len*k)+bend[j]*k*(1-k)*.6);
        lines.push({aP0:at(0),aP1:at(.33),aP2:at(.66),aP3:at(1),aBend:bend,aOff:[0,0,0],
            aMeta:[hash(i+.8)*6.28,.12+hash(i+.85)*.2,hash(i+.9),region],aBranch:[-1,KIND.hair,len,0],aIndex:[-1],kind:KIND.hair,region});
    }
    return lines;
}

export function makeFibers(stage,{shared,regions,fibers,tones}){
    const {world}=stage;
    const u={...shared,uView:{value:new THREE.Vector2(1,1)},uSway:{value:.16},uReach:{value:0},uGrow:{value:0},
        uEnergy:{value:0},uFocus:{value:0},uHighlight:{value:-1},uBreath:{value:0},uImpulses:{value:null},
        uTones:{value:tones.map(t=>new THREE.Color(t))}};
    const material=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:u,
        vertexShader:`attribute vec2 aStrip;attribute float aIndex;
        ${fiberCurve}${ribbon}
        uniform float uReach,uFocus,uHighlight,uDolly;uniform vec3 uTones[6];
        uniform sampler2D uImpulses;
        varying float vS,vLineW,vHaloW,vTone,vKind;varying vec3 vColor;
        // Up to two impulses per fibre: head position along it, strength and direction.
        varying vec3 vImp0,vImp1;
        vec3 impulse(int k){
            if(aIndex<0.)return vec3(-9.,0.,1.);
            vec4 a=texelFetch(uImpulses,ivec2(int(aIndex),k*2),0),b=texelFetch(uImpulses,ivec2(int(aIndex),k*2+1),0);
            // a: start, duration, direction, strength; b: from, to along the fibre.
            float age=(uTime-a.x)/max(a.y,1e-3);
            if(a.w<=0.||age<0.||age>1.25)return vec3(-9.,0.,1.);
            float k1=clamp(age,0.,1.);
            float head=a.z>0.?mix(b.x,b.y,k1):mix(b.y,b.x,k1);
            // After arrival the tail drains for a quarter of the run.
            return vec3(head,a.w*(age>1.?1.-(age-1.)*4.:1.),a.z);
        }
        void main(){
            float s=aStrip.x,kind=aBranch.y;
            vec3 p=fiberAt(s);
            float ds=s<.98?.02:-.02;
            vec3 q=fiberAt(s+ds);
            // Taper: thick and bright at the core, fine at the tip.
            vec2 w=kind<.5?vec2(1.5,.6):kind<1.5?vec2(1.,.45):kind<2.5?vec2(.75,.3):vec2(.85,.35);
            vLineW=mix(w.x,w.y,s);
            // A soft halo near the core on primary fibres.
            vHaloW=kind<.5?5.*(1.-smoothstep(0.,.42,s)):0.;
            gl_Position=ribbon(p,q,aStrip.y,max(vLineW,vHaloW),sign(ds));
            vS=s;vKind=kind;
            int region=int(aMeta.w+.5);
            // White-hot, pale blue, then the region's colour.
            vec3 hot=vec3(.79,.92,1.),pale=vec3(.34,.69,1.);
            vColor=s<.33?mix(hot,pale,s/.33):mix(pale,uTones[region],smoothstep(.33,.72,s));
            vec4 mv=modelViewMatrix*vec4(p,1.);
            float depth=clamp(.82-(-mv.z-uDolly)*.15,.28,1.15);
            // The topic in focus brightens its fibres and the rest dim, with the focus.
            float pick=1.+uFocus*(abs(aMeta.w-uHighlight)<.5?1.:-.4);
            vTone=depth*(kind<1.5||kind>2.5?pick:1.);
            vImp0=impulse(0);vImp1=impulse(1);
        }`,
        fragmentShader:`varying float vS,vLineW,vHaloW,vTone,vKind;varying vec3 vColor;varying float vAcross,vHalf;
        varying vec3 vImp0,vImp1;
        uniform float uReach,uGrow,uBreath;uniform vec3 uTones[6];
        // An impulse lights the fibre: a sharp front and a tail that fades behind it.
        float trail(vec3 imp){
            if(imp.x<-1.)return 0.;
            float d=(imp.x-vS)*imp.z;
            return imp.y*(d>=0.?exp(-d/.1):exp(d*70.));
        }
        void main(){
            float a=abs(vAcross);
            float line=clamp(vLineW*.5+.5-a,0.,1.)*min(vLineW,1.);
            float halo=vHaloW>0.?exp(-a*a/(vHaloW*vHaloW*.25)*2.)*.12*(1.-vS/.42):0.;
            // Brightness falls along the fibre; hairs and branches are fainter.
            float level=vKind<.5?mix(.16,.07,vS):vKind<1.5?mix(.12,.05,vS):vKind<2.5?mix(.09,.0,vS):mix(.09,.035,vS);
            level*=1.+uBreath*.08;
            // Growth: fibres extend from the core during the entrance.
            float grown=smoothstep(uReach+.015,uReach-.05,vS);
            float lit=trail(vImp0)+trail(vImp1);
            vec3 spark=mix(vColor,vec3(.9,.97,1.),.55);
            // The impulse widens the line a little, inside the ribbon's fringe.
            float core=clamp(vLineW*.5+1.-a,0.,1.);
            gl_FragColor=vec4((vColor*(line*level+halo*.6)+spark*lit*core*.85)*vTone*grown*uGrow,1.);
        }`
    });
    let main,hairs,lines=[];
    const listeners=[];
    function build(tier){
        for(const m of [main,hairs])if(m){world.remove(m);m.geometry.dispose()}
        lines=fiberLines(fibers,regions,tier);
        const hairList=hairLines(regions,tier);
        const attrs=l=>({aP0:l.aP0,aP1:l.aP1,aP2:l.aP2,aP3:l.aP3,aBend:l.aBend,aOff:l.aOff,aMeta:l.aMeta,aBranch:l.aBranch,aIndex:l.aIndex});
        main=new THREE.Mesh(strips(lines.length,34,i=>attrs(lines[i])),material);
        hairs=new THREE.Mesh(strips(hairList.length,12,i=>attrs(hairList[i])),material);
        main.name='fibers';hairs.name='fibers.hairs';
        for(const m of [main,hairs]){m.frustumCulled=false;m.renderOrder=ORDER.scene;world.add(m)}
        for(const f of listeners)f(lines);
    }
    build(stage.tier);
    return {
        // The fibres impulses can travel on, and a way to hear when they change.
        get lines(){return lines},
        onLines(f){listeners.push(f)},
        uniforms:u,
        setTier:build,
        update(view){
            const {fx}=view;
            u.uView.value.set(view.W,view.H);
            const energy=fx.signal?fx.energy:0;
            u.uSway.value=.16+energy*.12;
            u.uEnergy.value=energy;
            u.uReach.value=view.reach;
            u.uGrow.value=view.grow;
            u.uFocus.value=view.focus;
            u.uHighlight.value=view.highlight;
            u.uBreath.value=view.breath.fiber;
        }
    };
}
