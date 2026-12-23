// Holographic reconstruction: when a topic comes into focus, points stream
// out of the nucleus and assemble its hologram (holograms.mjs) in the space
// the camera opened beside the core. Each point leaves in its turn and the
// shape is whole after 1.1 s; choosing another topic re-forms the points
// into the new shape, and closing the topic dissolves it upward in 0.8 s.
// The hologram turns gently, a scan band sweeps up through it, signals run
// along its lines and its animated parts move: the tassel sways, the helix
// turns, the windows float, the waves leave the envelope. Phones get fewer
// points, no hatching and no beam. Nothing is shown with reduced motion.
import {THREE,ORDER} from './stage.mjs';
import {linear} from './glsl.mjs';
import {buildShape,BUDGET,ORIGINS,PLACE} from '../holograms.mjs';
export const FORM=1.1,DISSOLVE=.8;

export function makeHologram(stage,{shared,tones}){
    const {scene}=stage;
    // A child of the scene, not of the turning world: it faces the viewer.
    const group=new THREE.Group();
    group.name='hologram';
    scene.add(group);
    let seed=4243;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const colors=tones.map(t=>new THREE.Color(t));
    const u={...shared,uStart:{value:-9},uEnd:{value:-1},uEnergy:{value:0},uSpin:{value:0},uTurn:{value:0},uLeave:{value:1},
        uOrigin:{value:new THREE.Vector3()},uTone:{value:new THREE.Color()}};
    const material=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,
        vertexShader:`attribute vec3 aFrom;attribute vec4 aMeta;
        uniform float uTime,uDolly,uRatio,uStart,uEnd,uEnergy,uSpin,uTurn,uLeave;uniform vec3 uOrigin;
        varying float vA,vHot;
        mat3 turnY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
        void main(){
            float part=aMeta.x,along=aMeta.y,seed=aMeta.z,kind=aMeta.w;
            vec3 p=position;
            float wave=1.;
            // The tassel sways about where it hangs.
            if(abs(kind-4.)<.5){float a=sin(uTime*1.7)*.18;vec3 d=p-uOrigin;p=uOrigin+vec3(d.x*cos(a)-d.y*sin(a),d.x*sin(a)+d.y*cos(a),d.z);}
            // Waves leave the envelope, widen and fade, one after another.
            if(abs(kind-5.)<.5){float cycle=fract(uTime*.55-part*.22);p=uOrigin+(p-uOrigin)*(.7+cycle*.65);wave=sin(cycle*3.1416);}
            // Windows float on their own phases.
            if(abs(kind-6.)<.5)p.y+=sin(uTime*1.3+part*2.1)*.025;
            // The shape turns gently, the helix all the way round; the beam
            // stays fixed on the nucleus.
            if(abs(kind-3.)>.5)p=turnY(uTurn+uSpin*uTime*.7)*p;
            // Forming: each point leaves in its turn and arcs into place.
            float k=clamp((uTime-uStart-seed*.4)/.7,0.,1.);
            k=k*k*(3.-2.*k);
            vec3 mid=mix(aFrom,p,.5)+vec3(0.,.25+.3*seed,(seed-.5)*.5);
            vec3 q=mix(mix(aFrom,mid,k),mix(mid,p,k),k);
            // Dissolving: points drift up and out as they fade.
            float d=uEnd>0.?clamp((uTime-uEnd-seed*.25)/.55,0.,1.):0.;
            q+=(normalize(q+vec3(seed-.5,.3,.1))*.35+vec3(0.,.5,0.))*d*d;
            vec4 mv=modelViewMatrix*vec4(q,1.);
            gl_Position=projectionMatrix*mv;
            gl_PointSize=max(1.,(1.9+seed*2.1)*uDolly/-mv.z*uRatio);
            // Brightness: signals along lines, a scan band sweeping upward.
            float level=.5;
            if(abs(kind-1.)<.5)level+=1.1*pow(max(0.,sin((along*2.-uTime*.9+part*.37)*3.1416)),14.);
            if(abs(kind-2.)<.5)level*=.6;
            if(abs(kind-3.)<.5)level=.12+.55*pow(max(0.,sin((along-uTime*.8)*6.2832)),10.);
            level*=wave;
            float sweep=-.85+fract(uTime*.36)*1.7;
            level+=.9*exp(-pow(abs((position.y-sweep)/.045),2.))*step(kind,2.5);
            vA=level*(.9+.1*sin(uTime*29.+seed*40.))*k*(1.-d)*(1.+uEnergy*.5)*uLeave;
            vHot=step(.84,seed);
        }`,
        fragmentShader:`varying float vA,vHot;uniform vec3 uTone;${linear}
        void main(){
            float d=length(gl_PointCoord-.5)*2.,core=max(0.,1.-d);core=core*core+core*.2;
            vec3 c=mix(uTone,lin(vec3(.78,.96,1.)),.28+vHot*.45)*core*vA;
            // Scanlines across the screen.
            c*=.8+.2*sin(gl_FragCoord.y*1.4);
            gl_FragColor=vec4(c,1.);
        }`
    });
    let points=null,count=0,current=-1,lastSelected=-1,phone=false;
    // A new budget rebuilds the points; a hologram that is up stays up,
    // already formed, so a change of quality does not replay it.
    function build(tier){
        const keep=current>=0&&u.uEnd.value<0?current:-1;
        if(points){group.remove(points);points.geometry.dispose()}
        count=phone?BUDGET.mobile:BUDGET[tier]||BUDGET.medium;
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
        g.setAttribute('aFrom',new THREE.BufferAttribute(new Float32Array(count*3),3));
        g.setAttribute('aMeta',new THREE.BufferAttribute(new Float32Array(count*4),4));
        points=new THREE.Points(g,material);
        points.name='hologram.points';
        points.frustumCulled=false;
        points.renderOrder=ORDER.front;
        points.visible=false;
        group.add(points);
        current=-1;
        if(keep>=0)show(keep,u.uTime.value,placeNow(),true);
    }
    let tier=stage.tier;
    const placeNow=()=>phone?PLACE.phone:PLACE.desktop;
    build(tier);
    // Points inside the nucleus, in the hologram's frame: where a first
    // hologram streams from.
    function fromCore(place,out){
        const c=[-place.x/place.scale,-place.y/place.scale,-place.z/place.scale];
        for(let i=0;i<count;i++){
            const a=rand()*Math.PI*2,z=rand()*2-1,r=Math.sqrt(1-z*z),l=.55*Math.cbrt(rand())/place.scale;
            out[i*3]=c[0]+Math.cos(a)*r*l;out[i*3+1]=c[1]+z*l;out[i*3+2]=c[2]+Math.sin(a)*r*l;
        }
    }
    function show(i,now,place,settled=false){
        const g=points.geometry,position=g.attributes.position,from=g.attributes.aFrom,meta=g.attributes.aMeta;
        const forming=current>=0&&u.uEnd.value<0;
        const core=phone?null:[-place.x/place.scale,-place.y/place.scale,-place.z/place.scale];
        // A hologram already up re-forms into the new shape; otherwise the
        // points stream out of the nucleus.
        if(forming)from.array.set(position.array);else if(!settled)fromCore(place,from.array);
        const shape=buildShape(i,count,{detail:!phone,core,rand});
        position.array.set(shape.target);meta.array.set(shape.meta);
        if(settled)from.array.set(shape.target);
        for(const a of [position,from,meta])a.needsUpdate=true;
        current=i;
        u.uStart.value=settled?now-FORM-1:now;u.uEnd.value=-1;
        u.uTone.value.copy(colors[i]);
        u.uOrigin.value.set(...ORIGINS[i]);
        u.uSpin.value=i===2?1:0;
        points.visible=true;
    }
    return {
        get shape(){return current},
        get forming(){return current>=0&&u.uEnd.value<0},
        setTier(next){tier=next;if(!phone)build(next)},
        update(view){
            const off=view.paused||view.calm;
            const nowPhone=view.W<=920;
            if(nowPhone!==phone){phone=nowPhone;build(tier)}
            const place=placeNow();
            // During the briefing the answer card sits further left.
            group.position.set(place.x-(view.reading||0)*.5,place.y,place.z);
            group.scale.setScalar(place.scale);
            u.uTurn.value=Math.sin(view.t*.32)*.32-.18;
            u.uEnergy.value=view.fx.signal?view.fx.energy:0;
            // Leaving AI Mode dissolves it, and it fades with the topic tags
            // before the network falls into the core.
            const selected=view.leaving?-1:view.selected;
            u.uLeave.value=view.leaving?view.appear??1:1;
            if(off){points.visible=false;current=-1;lastSelected=selected;return}
            if(selected!==lastSelected){
                if(selected>=0)show(selected,view.t,place);
                else if(current>=0)u.uEnd.value=view.t;
                lastSelected=selected;
            }
            if(current>=0&&u.uEnd.value>0&&view.t-u.uEnd.value>DISSOLVE+.05){points.visible=false;current=-1;u.uEnd.value=-1}
        },
        dispose(){points?.geometry.dispose();material.dispose()}
    };
}
