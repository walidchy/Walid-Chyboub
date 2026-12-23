// Impulses: signals that travel along the fibres, in three lengths.
// Short (150-350 ms) flicker over part of a fibre, local chatter.
// Medium (350-700 ms) carry from the nucleus most of the way to a cluster.
// Long (700-1400 ms) run the whole fibre: voice onsets, a topic in focus.
// An impulse that reaches a cluster can set off more, in the manner of the
// cluster's personality: AI projects branch into several at once, Skills fire
// a synchronised volley, Experience passes one along in sequence, Education
// builds in strength, Projects keep an even step, and Contact sends them out
// into space. The fibre shader draws each impulse's front and tail from a
// small data texture; heads are sprites on the same curves that flash when
// they arrive. A real voice onset (measured by the analyser) launches long
// impulses outward; while Orbit listens they travel inward to the core.
import {THREE,ORDER} from './stage.mjs';
import {fiberCurve,KIND} from './fibers.mjs';

const HEADS={high:96,medium:64,low:32};
const BAND={short:[.15,.35],medium:[.35,.7],long:[.7,1.4]};
const CURVE=['aP0','aP1','aP2','aP3','aBend','aOff','aMeta','aBranch'];
const SIZE={aP0:3,aP1:3,aP2:3,aP3:3,aBend:3,aOff:3,aMeta:4,aBranch:4};
// How each personality answers an arrival: follow-ups, delay (s), length, strength, depth.
const CHAIN={
    structured:{count:[1,2],delay:[.15,.15],band:'medium',gain:.85,depth:3},
    branching:{count:[2,3],delay:[.03,.09],band:'short',gain:.75,depth:3},
    synchronized:{count:[3,3],delay:[.06,.06],band:'medium',gain:.8,depth:2},
    sequential:{count:[1,1],delay:[.12,.12],band:'medium',gain:.95,depth:5},
    progressive:{count:[1,1],delay:[.1,.18],band:'medium',gain:1.1,depth:4},
    outgoing:{count:[2,2],delay:[.05,.12],band:'long',gain:.8,depth:2}};

export function makeImpulses(stage,{shared,fibers,regions,tones}){
    const {world}=stage;
    let seed=90121;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const pick=a=>a[Math.floor(rand()*a.length)];
    const between=([a,b])=>a+(b-a)*rand();

    // Per-fibre texture: two slots, each two texels (start, duration,
    // direction, strength) and (from, to).
    let tex=null,data=null,width=1,slots=[],byRegion=[],lines=[];
    function allocate(list){
        lines=list;
        width=Math.max(1,lines.length);
        data=new Float32Array(width*4*4);
        tex?.dispose();
        tex=new THREE.DataTexture(data,width,4,THREE.RGBAFormat,THREE.FloatType);
        tex.minFilter=tex.magFilter=THREE.NearestFilter;
        tex.needsUpdate=true;
        fibers.uniforms.uImpulses.value=tex;
        slots=lines.map(()=>[-9,-9]);
        byRegion=regions.map((_,ri)=>({
            inner:lines.filter(l=>l.region===ri&&(l.kind===KIND.primary||l.kind===KIND.branch)),
            outer:lines.filter(l=>l.region===ri&&l.kind===KIND.secondary)}));
    }
    allocate(fibers.lines);
    fibers.onLines(allocate);

    // Heads: sprites that carry a copy of their fibre's curve.
    let heads=null,headGeometry=null,count=0,next=0;
    const headMaterial=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        uniforms:{...shared,uSway:fibers.uniforms.uSway,uGrow:{value:0},uTones:{value:tones.map(t=>new THREE.Color(t))}},
        vertexShader:`attribute vec4 aImp;attribute vec2 aRange;
        uniform float uDolly,uRatio,uGrow;uniform vec3 uTones[6];
        varying vec3 vColor;varying float vA,vFlash;
        ${fiberCurve}
        void main(){
            float age=(uTime-aImp.x)/max(aImp.y,1e-3);
            if(aImp.w<=0.||age<0.||age>1.25){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
            float k=clamp(age,0.,1.);
            float head=aImp.z>0.?mix(aRange.x,aRange.y,k):mix(aRange.y,aRange.x,k);
            vec4 mv=modelViewMatrix*vec4(fiberAt(head),1.);
            gl_Position=projectionMatrix*mv;
            // After arrival the head opens into a brief flash.
            vFlash=age>1.?(age-1.)*4.:0.;
            gl_PointSize=max(2.,(7.+vFlash*16.)*2.*uDolly/-mv.z*uRatio);
            vColor=mix(vec3(.85,.96,1.),uTones[int(aMeta.w+.5)],.3+.45*head);
            vA=aImp.w*(age>1.?1.-vFlash:min(1.,age*8.))*uGrow;
        }`,
        fragmentShader:`varying vec3 vColor;varying float vA,vFlash;
        void main(){
            float d=length(gl_PointCoord-.5)*2.;
            vec3 c=vColor*exp(-d*d*6.)*smoothstep(1.,.7,d)*.35*vA;
            c+=vec3(1.)*smoothstep(.2,.04,d)*(1.-vFlash)*vA*.9;
            c+=vColor*exp(-pow(abs((d-.25-vFlash*.6)*9.),2.))*vFlash*vA*.5;
            gl_FragColor=vec4(c,1.);
        }`
    });
    function buildHeads(tier){
        if(heads){world.remove(heads);headGeometry.dispose()}
        count=HEADS[tier]||HEADS.medium;next=0;
        headGeometry=new THREE.BufferGeometry();
        headGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
        for(const name of CURVE)headGeometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(count*SIZE[name]),SIZE[name]).setUsage(THREE.DynamicDrawUsage));
        headGeometry.setAttribute('aImp',new THREE.BufferAttribute(new Float32Array(count*4),4).setUsage(THREE.DynamicDrawUsage));
        headGeometry.setAttribute('aRange',new THREE.BufferAttribute(new Float32Array(count*2),2).setUsage(THREE.DynamicDrawUsage));
        heads=new THREE.Points(headGeometry,headMaterial);
        heads.name='impulses';
        heads.frustumCulled=false;
        heads.renderOrder=ORDER.scene;
        world.add(heads);
    }
    buildHeads(stage.tier);

    let now=0,acc=0,lastRipple=-1,lastSelected=-1,lastWake=-1;
    const pending=[],active=[];
    let calm=false;
    // Start an impulse on a fibre if one of its two slots is free.
    function spawn(line,{band,dir=1,strength=1,depth=0,from,to}){
        const index=line.aIndex[0];
        if(index<0)return false;
        const slot=slots[index][0]<now?0:slots[index][1]<now?1:-1;
        if(slot<0)return false;
        const duration=between(BAND[band]);
        if(from===undefined){
            if(band==='long'){from=0;to=1}
            else if(band==='medium'){from=0;to=.6+.35*rand()}
            else{from=rand()*.55;to=Math.min(1,from+.25+.2*rand())}
        }
        slots[index][slot]=now+duration*1.25;
        const o=(slot*2*width+index)*4,o2=((slot*2+1)*width+index)*4;
        data.set([now,duration,dir,strength],o);
        data.set([from,to,0,0],o2);
        tex.needsUpdate=true;
        // A head sprite for it.
        const h=next;next=(next+1)%count;
        for(const name of CURVE)headGeometry.attributes[name].array.set(line[name],h*SIZE[name]);
        headGeometry.attributes.aImp.array.set([now,duration,dir,strength],h*4);
        headGeometry.attributes.aRange.array.set([from,to],h*2);
        for(const name of [...CURVE,'aImp','aRange'])headGeometry.attributes[name].needsUpdate=true;
        active.push({line,end:now+duration,dir,depth,strength,to,region:line.region});
        return true;
    }
    function random(band,dir=1,strength=.8,region=-1){
        const pool=region>=0?byRegion[region].inner:lines.filter(l=>l.kind!==KIND.hair);
        if(pool.length)spawn(pick(pool),{band,dir,strength});
    }
    // An arrival at a cluster sets off more, in the cluster's manner.
    function chain(hit){
        if(calm||hit.dir<0||hit.to<.98)return;
        const rule=CHAIN[regions[hit.region].personality.name];
        if(hit.depth>=rule.depth)return;
        const n=Math.round(between(rule.count));
        const delay=between(rule.delay);
        for(let i=0;i<n;i++){
            const pool=rule===CHAIN.outgoing?byRegion[hit.region].outer:byRegion[hit.region].inner;
            if(!pool.length)continue;
            pending.push({at:now+(rule===CHAIN.synchronized?delay:delay*(i+1)),line:pick(pool),
                band:rule.band,strength:Math.min(1.2,hit.strength*rule.gain),depth:hit.depth+1});
        }
    }
    return {
        setTier:buildHeads,
        // Several long impulses toward one region, for a topic coming into focus.
        burst(region,n=4){for(let i=0;i<n;i++)pending.push({at:now+i*.07,line:pick(byRegion[region].inner),band:'long',strength:1.1,depth:0})},
        update(view){
            const {fx,dt}=view;
            now=view.t;
            calm=!!view.calm;
            headMaterial.uniforms.uGrow.value=view.appear;
            if(view.paused||view.reach<1)return;
            // Spontaneous activity follows Orbit's state.
            const listening=fx.mood.listening,thinking=fx.mood.thinking,speaking=fx.mood.speaking;
            // An error holds the network almost still until it passes.
            const rate=(1.2+thinking*9+speaking*1.5)*(calm?.3:1)*(1-.8*fx.mood.error);
            acc+=dt*rate;
            while(acc>=1){
                acc--;
                random(thinking>.5?pick(['short','short','medium']):pick(['medium','medium','long']),1,.75);
            }
            // Listening: the microphone's level draws impulses in toward the core.
            if(listening>.5&&fx.signal&&rand()<dt*(1+fx.energy*10))random('medium',-1,.6+fx.energy);
            // Voice onsets from the analyser launch long impulses outward. The
            // pulse of the core's ignition is not a voice onset.
            const rip=fx.ripples[fx.ripples.length-1];
            if(rip&&rip[0]!==lastRipple){
                lastRipple=rip[0];
                if(rip[1]>0&&!rip[3])for(let i=0;i<(calm?1:3);i++)random('long',1,.7+Math.min(.5,rip[2]));
            }
            // Consciousness: the network wakes with a volley to every cluster,
            // which answers in its own manner.
            if(fx.wake>=0&&fx.wake!==lastWake){
                lastWake=fx.wake;
                if(!calm)byRegion.forEach(({inner},i)=>{
                    if(inner.length)for(let j=0;j<2;j++)pending.push({at:now+i*.08+j*.11,line:pick(inner),band:'long',strength:1,depth:0});
                });
            }
            // A topic coming into focus sends a volley to its cluster.
            if(view.selected!==lastSelected){
                if(view.selected>=0&&!calm)this.burst(view.selected);
                lastSelected=view.selected;
            }
            for(let i=pending.length-1;i>=0;i--){
                const p=pending[i];
                if(p.at>now)continue;
                pending.splice(i,1);
                spawn(p.line,{band:p.band,strength:p.strength,depth:p.depth});
            }
            for(let i=active.length-1;i>=0;i--){
                if(active[i].end>now)continue;
                chain(active[i]);
                active.splice(i,1);
            }
        },
        dispose(){tex?.dispose()}
    };
}
