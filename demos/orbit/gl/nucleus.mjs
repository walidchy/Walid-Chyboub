// The nucleus, in layers. Its far hemisphere is drawn first as an opaque dark
// interior that writes depth, so fibres and regions behind the core are hidden
// while anything inside it stays visible. Before the core ignites the interior
// is transparent, so the stars behind it show while particles gather. The membrane in front is translucent:
// it darkens what lies behind it and adds a Fresnel limb whose colour depends
// on the viewing angle, Orbit's state and the voice.
import {THREE,ORDER} from './stage.mjs';
import {linear,noise as noiseChunk} from './glsl.mjs';

// Nucleus radius in world units, as in core.mjs.
export const R=.78;

export function makeNucleus(stage,{shared}){
    const {world}=stage;
    const group=new THREE.Group();
    world.add(group);
    const u={...shared,
        uGrow:{value:0},uGlow:{value:1},uEnergy:{value:0},uLow:{value:0},uScale:{value:1},
        uTint:{value:new THREE.Color('#00e5ff')}};

    // The interior: the inside of the far hemisphere, slightly brighter toward
    // the limb, like looking into deep water.
    const interior=new THREE.Mesh(new THREE.SphereGeometry(R,96,64),new THREE.ShaderMaterial({
        side:THREE.BackSide,transparent:true,premultipliedAlpha:true,uniforms:u,
        vertexShader:`uniform float uScale;varying vec3 vN,vV;
        void main(){
            vec4 w=modelMatrix*vec4(position*uScale,1.);
            vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);
            gl_Position=projectionMatrix*viewMatrix*w;
        }`,
        fragmentShader:`varying vec3 vN,vV;uniform float uGrow;${linear}
        void main(){
            float edge=1.-abs(dot(vN,vV));
            vec3 c=mix(lin(vec3(.008,.024,.09)),lin(vec3(.02,.09,.29)),pow(edge,2.2));
            gl_FragColor=vec4(c*uGrow,uGrow);
        }`
    }));
    interior.name='nucleus.interior';
    interior.renderOrder=ORDER.occluder;
    group.add(interior);

    // Layer 2, the plasma membrane: premultiplied output, so one draw both
    // darkens what is behind it (alpha) and adds light (colour). Its surface
    // is alive: veins of plasma flow across it, the silhouette moves gently,
    // and ripples run over it at real voice onsets (outward while Orbit
    // speaks, inward while it listens).
    u.uFront={value:new THREE.Vector3(0,0,1)};
    u.uRip={value:Array.from({length:4},()=>new THREE.Vector4())};
    const membrane=new THREE.Mesh(new THREE.SphereGeometry(R,128,96),new THREE.ShaderMaterial({
        transparent:true,premultipliedAlpha:true,depthWrite:false,uniforms:u,
        vertexShader:`uniform float uScale,uTime,uEnergy;uniform vec3 uFront;uniform vec4 uRip[4];
        varying vec3 vN,vV,vVN,vP;varying float vRip;
        ${noiseChunk}
        void main(){
            vec3 n=normalize(position);
            // Ripples: x is the start time, y the direction, z the strength.
            float rip=0.,angle=acos(clamp(dot(n,uFront),-1.,1.));
            for(int i=0;i<4;i++){
                vec4 r=uRip[i];
                if(r.z<=0.)continue;
                float age=uTime-r.x;
                if(age<0.||age>1.2)continue;
                float at=r.y>0.?age*2.4:1.7-age*1.4;
                rip+=exp(-pow(abs((angle-at)*14.),2.))*(1.-age/1.2)*r.z;
            }
            vRip=rip;
            float swell=snoise(n*1.8+vec3(0.,uTime*.11,uTime*.07))*.008+rip*.018;
            vec3 pos=position*(1.+swell);
            vP=n;
            vec4 w=modelMatrix*vec4(pos*uScale,1.);
            vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);
            vVN=normalize(normalMatrix*normal);
            gl_Position=projectionMatrix*viewMatrix*w;
        }`,
        fragmentShader:`varying vec3 vN,vV,vVN,vP;varying float vRip;
        uniform float uGrow,uGlow,uEnergy,uLow,uTime;uniform vec3 uTint;
        ${noiseChunk}${linear}
        void main(){
            float facing=max(dot(vN,vV),0.),f=1.-facing;
            // A light from the upper left of the view, as on the original globe.
            float side=dot(normalize(vVN.xy+1e-4),normalize(vec2(-.78,.5)))*.5+.5;
            vec3 navy=lin(vec3(.02,.06,.21)),blue=lin(vec3(.1,.55,1.)),ice=lin(vec3(.85,.99,1.)),violet=lin(vec3(.57,.36,1.));
            vec3 cyan=uTint;
            float limb=pow(f,2.6),edge=pow(f,7.);
            vec3 c=navy*.6*(1.-f)
                +blue*limb*(.18+1.15*side*side)
                +cyan*pow(f,4.)*(.22+2.*side*side)
                +ice*edge*(.25+2.4*side*side)
                +violet*pow(f,3.)*(1.-side)*.42;
            // Plasma: thin veins where warped noise crosses zero, flowing slowly.
            vec3 p=vP*2.3;
            float warp=fbm(p+vec3(0.,uTime*.06,uTime*.03));
            float vein=pow(1.-abs(snoise(p*1.6+warp*1.4+vec3(uTime*.09,-uTime*.05,uTime*.07))),18.);
            float fine=pow(1.-abs(snoise(p*3.4-warp+vec3(-uTime*.12,uTime*.08,0.))),26.);
            // Currents come and go in patches instead of covering the surface.
            float patches=smoothstep(.05,.55,fbm(p*.7+vec3(uTime*.04,0.,-uTime*.03)));
            float plasma=(vein*.9+fine*.5)*patches;
            c+=mix(blue,cyan,.6)*plasma*(.03+.55*f*f)*(1.+uEnergy*1.2);
            c+=mix(cyan,ice,.35)*vRip*(.04+.6*f*f);
            c*=uGlow*(1.+uEnergy*.35+uLow*.25);
            // The centre stays darker than the limb, preserving depth.
            float a=mix(.42,0.,pow(f,1.5))+plasma*.03*(1.-f);
            gl_FragColor=vec4(c*uGrow,a*uGrow);
        }`
    }));
    membrane.name='nucleus.membrane';
    membrane.renderOrder=ORDER.membrane;
    group.add(membrane);

    // Layer 1, the inner intelligence: particles in families that share an
    // orbital plane. The planes precess, so streams cross, separate and meet
    // again; within a family, particles bunch and spread along the orbit, and
    // a magnetic undulation and turbulence keep every path curved and alive.
    // Inner particles turn faster than outer ones. Speed is integrated on the
    // CPU (uFlow), so changes of state never make particles jump backwards.
    const MAX=30000,FAMILIES=18;
    const seeds=new Float32Array(MAX*4),orbit=new Float32Array(MAX*4);
    {
        let s=4049;
        const rand=()=>((s=s*16807%2147483647)/2147483647);
        const gauss=()=>(rand()+rand()+rand()-1.5)/1.5;
        // Each current has a radius band, a few travelling packets and a width.
        const families=Array.from({length:FAMILIES},(_,f)=>({
            r:R*(.2+.68*((f*.618034)%1)),width:R*(.012+.04*rand()),lift:.05+.25*rand(),
            packets:Array.from({length:2+Math.floor(rand()*3)},()=>({at:rand()*Math.PI*2,spread:.35+rand()*1.4}))}));
        for(let i=0;i<MAX;i++){
            // A share of particles is a faint diffuse haze between the currents.
            if(rand()<.24){
                seeds.set([rand(),rand(),rand()*.55,FAMILIES+Math.floor(rand()*4)],i*4);
                orbit.set([R*(.08+.82*Math.pow(rand(),.7)),rand()*Math.PI*2,(rand()-.5)*1.4,.25+rand()*.3],i*4);
                continue;
            }
            const f=Math.floor(rand()*FAMILIES),fam=families[f];
            const packet=fam.packets[Math.floor(rand()*fam.packets.length)];
            const along=gauss();
            seeds.set([rand(),rand(),rand(),f],i*4);
            orbit.set([fam.r+gauss()*fam.width,packet.at+along*packet.spread,fam.lift*(rand()-.5),
                1-Math.min(1,Math.abs(along))*.75],i*4);
        }
    }
    const particles=new THREE.BufferGeometry();
    particles.setAttribute('position',new THREE.BufferAttribute(new Float32Array(MAX*3),3));
    particles.setAttribute('aSeed',new THREE.BufferAttribute(seeds,4));
    particles.setAttribute('aOrbit',new THREE.BufferAttribute(orbit,4));
    u.uFlow={value:0};u.uIntro={value:1};u.uHigh={value:0};u.uStir={value:0};u.uDensity={value:1};u.uSeen={value:1};
    const inner=new THREE.Points(particles,new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,
        vertexShader:`attribute vec4 aSeed,aOrbit;
        uniform float uTime,uFlow,uIntro,uScale,uFocal,uRatio,uEnergy,uHigh,uStir,uSeen,uDensity;
        varying vec3 vC;varying float vA;
        ${noiseChunk}${linear}
        mat3 axisAngle(vec3 a,float t){a=normalize(a);float c=cos(t),s=sin(t),k=1.-c;
            return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s, a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s, a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}
        void main(){
            float fam=aSeed.w,r=aOrbit.x,t=uTime;
            // Each family's plane precesses on its own slow clock.
            vec3 axis=normalize(vec3(sin(fam*2.39+t*.05),cos(fam*1.71)*1.3,sin(fam*3.17-t*.04)));
            float dir=mod(fam,3.)<1.?-1.:1.;
            float omega=(.35+1.1*(1.-r/${R.toFixed(3)}))*dir;
            // Packets stretch and gather as they travel.
            float theta=aOrbit.y+uFlow*omega+.22*sin(aOrbit.y*2.+t*.31+fam);
            vec3 p=vec3(cos(theta),sin(theta),0.)*r;
            // Magnetic undulation out of the plane, then turbulence.
            p.z=aOrbit.z*r*sin(theta*2.+fam+t*.6);
            vec3 q=axisAngle(axis,fam*.57)*p;
            q+=vec3(snoise(q*2.6+t*.23),snoise(q*2.6+17.+t*.19),snoise(q*2.6-9.+t*.21))*(.012+.05*uStir)*r;
            // Keep every particle inside the membrane.
            float l=length(q);q*=min(1.,${(R*.94).toFixed(3)}/max(l,1e-4));
            // The entrance gathers particles from far away along spiral paths.
            float k=clamp((uIntro-aSeed.x*.45)/.55,0.,1.);k=1.-pow(1.-k,3.);
            q=axisAngle(axis,(1.-k)*5.)*q*mix(6.5+aSeed.y*4.,1.,k);
            vec4 mv=modelViewMatrix*vec4(q*uScale,1.);
            gl_Position=projectionMatrix*mv;
            // Particles still on their way in are larger, so the gathering reads.
            float size=(.0075+aSeed.z*aSeed.z*.014)*(1.+uHigh*.6)*(1.+2.2*(1.-k));
            gl_PointSize=max(1.,size*uFocal/-mv.z*uRatio);
            float core=1.-l/${R.toFixed(3)};
            vec3 c=mix(lin(vec3(.25,.75,1.)),lin(vec3(.62,.5,1.)),step(.82,aSeed.y));
            c=mix(c,lin(vec3(.85,.98,1.)),core*core*.6);
            float flicker=.65+.35*sin(t*(2.+aSeed.x*5.)+aSeed.y*40.);
            vC=c;
            // aOrbit.w is brightest at the head of a packet and fades along its tail.
            vA=(.04+.26*aSeed.z*aSeed.z+core*.06)*aOrbit.w*flicker*(1.+uEnergy*.6+uHigh*.4)*(.6+.4*k)*min(1.,uIntro*3.)*uSeen*uDensity;
        }`,
        fragmentShader:`varying vec3 vC;varying float vA;
        void main(){float d=length(gl_PointCoord-.5)*2.;float k=max(0.,1.-d);gl_FragColor=vec4(vC*vA*k*k,1.);}`
    }));
    inner.name='nucleus.particles';
    inner.frustumCulled=false;
    inner.renderOrder=ORDER.interior;
    group.add(inner);
    const BUDGET={high:30000,medium:12000,low:3500};
    function setTier(tier){particles.setDrawRange(0,BUDGET[tier]||BUDGET.medium)}
    setTier(stage.tier);

    const toLocal=new THREE.Matrix3();
    return {
        group,uniforms:u,setTier,
        update(view){
            const {fx}=view;
            u.uGrow.value=view.grow;
            // The entrance: particles gather toward the centre, then the core
            // ignites with a brief flash.
            const flash=view.flash||0;
            u.uIntro.value=view.gather??view.grow;
            u.uSeen.value=(.8*(view.gather??1)+.2*view.grow)*(view.fade??1)*(1+flash*.9);
            u.uEnergy.value=fx.signal?fx.energy:0;
            u.uLow.value=fx.signal?fx.bands[0]:0;
            u.uHigh.value=fx.signal?fx.bands[2]:0;
            u.uStir.value=fx.mood.thinking;
            u.uFlow.value+=view.dt*(.6+fx.mood.thinking*1.6+(fx.signal?fx.energy:0)*.9);
            // The point of the membrane nearest the camera, in the nucleus's frame.
            toLocal.setFromMatrix4(world.matrix).transpose();
            u.uFront.value.set(0,0,1).applyMatrix3(toLocal).normalize();
            const rips=fx.ripples,slots=u.uRip.value;
            for(let i=0;i<4;i++){
                const r=rips[rips.length-1-i];
                if(r)slots[i].set(r[0],r[1],Math.min(.8,.2+r[2]*.7),1);else slots[i].set(0,0,0,0);
            }
            // Breathing: the scale moves by up to one percent; the rim and the
            // particles follow a little later in the same rhythm.
            const b=view.breath;
            view.coreScale=(.55+.45*view.grow)*(1+b.scale*.01);
            group.scale.setScalar(view.coreScale);
            u.uGlow.value=(1+b.rim*.06)*(1+flash*1.3);
            u.uDensity.value=1+b.density*.08;
        }
    };
}
