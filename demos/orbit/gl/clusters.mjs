// The five topics as living tissue: around each topic's heart stands a large
// neuron with smaller ones about it, wired by axons; tracts join it to the core
// and to its neighbours, and dim cells far behind give the space its depth. The
// cells keep the clocks of regions.mjs, so they fire faster while Orbit speaks
// and while their topic is open, each topic in its own rhythm.
import {THREE,ORDER} from './stage.mjs';
import {generator,makeTissue} from './neurons.mjs';
import {R} from '../core.mjs';
import {OPEN} from './pulse.mjs';
const {hypot,sin,cos,PI}=Math;
// Education stands close above the core and keeps smaller cells.
const SIZE=[1,1,1,.7,1];
const SMALL={high:6,medium:5,low:4},FAR={high:20,medium:13,low:13},TRACTS={high:4,medium:3,low:2};
const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)};

// When a cell fires, by the way its topic thinks (PERSONALITIES in regions.mjs).
const RHYTHM={
    structured:i=>i%4/4,synchronized:()=>0,sequential:(i,o)=>o[0]*1.4,progressive:(i,o)=>o[1]*1.6,outgoing:(i,o)=>-hypot(...o)*1.5
};

export function makeClusters(stage,{pulse,regions,tones,tier=stage.tier}){
    const rand=generator(4243),cells=[],axons=[],hubs=[];
    const spot=k=>{const y=rand()*2-1,a=rand()*PI*2,q=Math.sqrt(1-y*y);return [cos(a)*q*k,y*k*.92,sin(a)*q*k]};
    // From the skin of one cell to the skin of the other.
    const wire=(a,b,bend,radius=.0085)=>{const d=unit(add(b.at,a.at,-1));axons.push({from:add(a.at,d,a.size*.1),to:add(b.at,d,-b.size*.12),bend:spot(bend),cell:a,radius})};
    regions.forEach((region,i)=>{
        const when=RHYTHM[region.personality.name],rate=.1+.05*region.personality.hop,big=SIZE[i];
        const hub={at:region.center,size:.74*big,region:i,seed:0,rate,gain:1.15,kind:i%2};
        const own=[hub];
        for(let n=0;n<(SMALL[tier]||SMALL.medium);n++){
            // Keep them apart, and out of the way of the core.
            let at,tries=0;
            do{at=add(region.center,spot((.36+rand()*.24)*big))}while(tries++<40&&(own.some(c=>hypot(...add(c.at,at,-1))<.2*big)||hypot(...at)<R*OPEN+.27*big||at[1]>.82));
            own.push({at,size:(.27+rand()*.14)*big,region:i,seed:when(n,add(at,region.center,-1))+rand()*.05,rate,gain:.95,kind:2+n%2});
        }
        own.slice(1).forEach((c,n)=>{wire(n%2?c:hub,n%2?hub:c,.1);if(n%3===2)wire(c,own[n],.12,.006)});
        cells.push(...own);hubs.push(own);
        // The tract to the core, fanning out as it arrives.
        const [x,y,z]=region.dir,across=unit([-y,x,.001]),up=unit([x*z,y*z,-(x*x+y*y)]);
        for(let n=0;n<(TRACTS[tier]||TRACTS.medium);n++){
            const a=n/TRACTS.high*PI*2+i,lean=add(across.map(v=>v*cos(a)),up,sin(a)),target=n?own[1+(n*2)%(own.length-1)]:hub;
            const core={at:unit(add(region.dir,lean,.2)).map(v=>v*R*.97),size:.1,region:i,seed:n*.27,rate:rate*.9,gain:1};
            axons.push({from:core.at,to:target.at,bend:lean.map(v=>v*(.07+.05*n)),cell:core,radius:n?.0095:.0165,anchor:unit(core.at)});
        }
    });
    // One axon to each neighbouring topic, along the outside.
    const ring=[0,3,1,2,4];
    ring.forEach((i,k)=>{
        const j=ring[(k+1)%ring.length],a=hubs[i][1],b=hubs[j][2],out=unit(add(a.at,b.at));
        axons.push({from:a.at,to:b.at,bend:out.map(v=>v*.34),cell:a,radius:.007});
    });
    const near=makeTissue(stage,{pulse,cells,axons,tones,seed:9001,fall:.5,forks:[3,3,2,2],name:'clusters',order:ORDER.scene});
    // Far cells, spread around the back of the scene.
    const distant=[],links=[],count=FAR[tier]||FAR.medium;
    for(let i=0;i<count;i++){
        const a=PI*(.06+.88*(i+.5)/count),r=3.4+rand()*1.9;
        distant.push({at:[-cos(a)*r*1.25,-1.7+rand()*3.1,sin(a)*r],size:.95+rand()*.6,region:0,gain:.42,rate:.04+rand()*.04});
        if(i)links.push([distant[i-1],distant[i]]);
    }
    const back=makeTissue(stage,{pulse,cells:distant,axons:links.map(([a,b])=>({from:a.at,to:b.at,bend:spot(.5),cell:a,radius:.017})),tones:['#3f6bff'],kinds:3,seed:77,detail:2,fall:.2,name:'clusters.far',order:ORDER.scene-1});
    stage.world.add(back.root,near.root);
    const lit=near.uniforms.uLit.value,clock=near.uniforms.uClock.value,veil=near.uniforms.uVeil.value;
    const setTier=next=>{back.root.visible=next!=='low'};
    setTier(tier);
    return {
        setTier,
        update(view){
            const {fx,t}=view;
            for(const tissue of [near,back]){
                tissue.uniforms.uGrow.value=view.appear;
                tissue.uniforms.uGlow.value=(tissue===near?.52:.28)+fx.bands[1]*1.6+view.flash*.8;
                tissue.uniforms.uLight.value.set(0,0,0).applyMatrix4(stage.camera.matrixWorldInverse);
            }
            near.uniforms.uPush.value=R*(pulse.size-1);
            regions.forEach((r,i)=>{clock[i]=r.clock;// While a topic is open the others step back and let things show through.
                const back=view.focus*(1-r.lit);
                lit[i]=(1-.45*back+.35*r.lit)*view.appear;veil[i]=1-.6*back-.2*view.focus*r.lit});
            back.uniforms.uClock.value.fill(t);
            back.uniforms.uLit.value.fill((1-.35*view.focus)*view.appear);
        }
    };
}
