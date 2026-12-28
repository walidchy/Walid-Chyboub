// The five topic regions: clusters of neurons, one per topic, each lit by a soft
// haze. They rest inside the nucleus and float around it once they are called:
// a region's `out` runs from 0, inside, to 1, in its place.
import {tones,glow} from './palette.mjs';
import {gauss} from './camera.mjs';
import {path,smooth} from './motion.mjs';
const {sin,min,max,hypot}=Math;

// Where each region floats, in topic order: Projects upper left, Skills upper
// right, Experience lower right, Education at the top, Contact lower left.
const centers=[[-1.83,-.65,-.05],[1.85,-.63,.05],[1.73,.63,-.1],[.14,-1.13,.29],[-1.73,.6,-.19]];
const counts=[84,82,78,76,76];
// How far neurons spread from their region's heart.
const SPREAD=.19;
// Each cluster has a way of thinking, written into its neurons' firing phases
// and rates so both renderers and the live statistics share it. Projects fire
// in four ordered groups; Skills fire together; Experience fires as a wave along its timeline; Education rises
// from bottom to top; Contact sends waves outward from its heart.
// signals: how many run along the mesh; hop: how fast they hop.
export const PERSONALITIES=[
    {name:'structured',signals:6,hop:1},
    {name:'synchronized',signals:5,hop:.9},
    {name:'sequential',signals:6,hop:1},
    {name:'progressive',signals:6,hop:.85},
    {name:'outgoing',signals:7,hop:1.15}];
// The firing phase (in sevenths of a radian, as the firing formula expects)
// and rate of neuron j, from its offset (ox, oy, oz) from the region's centre.
// It draws on its own hash, not the shared generator, so the layout of the
// regions and fibres stays exactly as it was.
const hash=x=>{x=Math.sin(x*12.9898+78.233)*43758.5453;return x-Math.floor(x)};
function rhythm(kind,j,ox,oy,oz,dir){
    switch(kind){
        // A quarter-step offset keeps every group off its peak at the start,
        // so the still frame shown under reduced motion is calm.
        case 'structured':return [((j%4)*Math.PI/2+Math.PI/4)/7,.8];
        case 'synchronized':return [hash(j+.25)*.012,.85];
        // Waves get a little jitter, so a crest reads as a travelling band
        // rather than neighbouring flares merging into one.
        case 'sequential':{
            // Along a direction across the region, like a timeline.
            const ax=-dir[1],ay=dir[0],l=hypot(ax,ay)||1;
            return [(-(ox*ax+oy*ay)/l*6+(hash(j+.33)-.5)*1.4)/7,.75];
        }
        case 'progressive':return [(oy*5+(hash(j+.44)-.5)*1.4)/7,.55];
        default:return [(-hypot(ox,oy,oz)*9+(hash(j+.55)-.5)*1.4)/7,1.05];
    }
}

const dist=(a,i,b,j)=>hypot(a[i*3]-b[j*3],a[i*3+1]-b[j*3+1],a[i*3+2]-b[j*3+2]);
// Link every neuron to its nearest neighbours, which reads as a triangulated mesh.
function mesh(base,n){
    const seen=new Set(),links=[];
    for(let i=0;i<n;i++){
        const near=[];
        for(let j=0;j<n;j++)if(j!==i)near.push([dist(base,i,base,j),j]);
        near.sort((a,b)=>a[0]-b[0]);
        for(const [,j] of near.slice(0,3)){
            const key=i<j?i*512+j:j*512+i;
            if(seen.has(key))continue;
            seen.add(key);links.push(i,j);
        }
    }
    return Uint16Array.from(links);
}

export function makeRegions(rand){
    const regions=centers.map((center,i)=>{
        const n=counts[i];
        const reach=hypot(...center),dir=center.map(v=>v/reach);
        const base=new Float32Array(n*3);
        const phase=new Float32Array(n);
        const fire=new Float32Array(n),rate=new Float32Array(n);
        const personality=PERSONALITIES[i];
        const weight=new Float32Array(n);
        for(let j=0;j<n;j++){
            // Spread across the sphere's surface more than along its radius.
            let ox=gauss(rand)*SPREAD,oy=gauss(rand)*SPREAD,oz=gauss(rand)*SPREAD;
            const along=ox*dir[0]+oy*dir[1]+oz*dir[2];
            ox-=dir[0]*along*.55;oy-=dir[1]*along*.55;oz-=dir[2]*along*.55;
            base[j*3]=center[0]+ox;base[j*3+1]=center[1]+oy;base[j*3+2]=center[2]+oz;
            phase[j]=rand()*Math.PI*2;
            weight[j]=rand();
            [fire[j],rate[j]]=rhythm(personality.name,j,ox,oy,oz,dir);
        }
        return {dir,center,color:tones[i],n,base,phase,weight,links:mesh(base,n),personality,
            at:new Float32Array(n*4),hub:new Float32Array(4),out:0,seat:[0,0,0],lit:0,firing:0,clock:0,activity:new Float32Array(n),
            // Each neuron fires on the rhythm of its region's personality.
            fire,rate};
    });
    // Bridges: the three closest neuron pairs between neighbouring regions.
    const bridges=[];
    for(let a=0;a<regions.length;a++)for(let b=a+1;b<regions.length;b++){
        const A=regions[a],B=regions[b];
        if(A.dir[0]*B.dir[0]+A.dir[1]*B.dir[1]+A.dir[2]*B.dir[2]<-.15)continue;
        const pairs=[];
        for(let i=0;i<A.n;i++)for(let j=0;j<B.n;j++)
            pairs.push([dist(A.base,i,B.base,j),i,j]);
        pairs.sort((x,y)=>x[0]-y[0]);
        for(const [,i,j] of pairs.slice(0,3))bridges.push([A,i,B,j]);
    }

    // Project every node for this frame. The clusters breathe gently. The WebGL
    // renderer projects neurons on the GPU and only needs each region's heart.
    function update(cam,time,selected,hovered,dt,energy,hubsOnly=false){
        for(let i=0;i<regions.length;i++){
            const r=regions[i];
            r.lit+=((selected===i?1:hovered===i?.6:0)-r.lit)*(dt?1-Math.exp(-dt*8):1);
            r.clock+=dt*(1+energy*1.6+r.lit*.8);
            let active=0;
            const o=smooth(r.out),size=.25+.75*o,home=r.seat;
            // It comes round from the side, never from behind the header or the question bar.
            const [x,y]=r.center,way=-Math.sign(x*y);
            [home[0],home[1]]=path(x*cam.wide[0],y*cam.wide[1],r.out,way);home[2]=r.center[2]*o;
            cam.project(...home,r.hub);
            const swell=1+.025*sin(time*.6+i*1.3);
            for(let j=0;j<r.n;j++){
                const pulse=max(0,sin(r.clock*r.rate[j]+r.fire[j]*7));
                r.activity[j]=pulse**(28-energy*14);
                if(r.activity[j]>.5)active++;
                if(hubsOnly)continue;
                const w=sin(time*.5+r.phase[j])*.018;
                const [x,y,z]=[0,1,2].map(k=>home[k]+(r.base[j*3+k]*swell-r.center[k])*size);
                cam.project(x+w,y-w,z+w,r.at,j*4);
            }
            r.firing+=(active/r.n-r.firing)*(dt?1-Math.exp(-dt*3):1);
        }
    }
    // Nearer nodes are brighter; far ones fade into the dark.
    const fade=z=>max(.28,min(1.15,.82-z*.15));
    const shade=(r,selected)=>(selected<0?1:.55)+.75*r.lit;

    function draw(c,pass,cam,grow,selected){
        c.globalCompositeOperation='lighter';
        c.lineWidth=.7;
        for(const [A,i,B,j] of bridges){
            if(!pass.shows(A.at[i*4],A.at[i*4+1],(A.at[i*4+3]+B.at[j*4+3])/2))continue;
            c.strokeStyle=A.color;
            c.globalAlpha=.1*grow*min(A.out,B.out)*fade((A.at[i*4+3]+B.at[j*4+3])/2);
            c.beginPath();c.moveTo(A.at[i*4],A.at[i*4+1]);c.lineTo(B.at[j*4],B.at[j*4+1]);c.stroke();
        }
        for(const r of regions){
            if(r.out<.02)continue;
            const tone=shade(r,selected)*grow*r.out;
            const {links,at}=r;
            c.strokeStyle=r.color;
            c.globalAlpha=(.2+.22*r.lit)*tone*fade(r.hub[3]);
            c.lineWidth=.6+.5*r.lit;
            c.beginPath();
            for(let l=0;l<links.length;l+=2){
                const a=links[l]*4,b=links[l+1]*4;
                if(!pass.shows(at[a],at[a+1],at[a+3]))continue;
                c.moveTo(at[a],at[a+1]);c.lineTo(at[b],at[b+1]);
            }
            c.stroke();
            const [hx,hy,hk,hz]=r.hub;
            if(pass.front===(hz<=0))glow(c,hx,hy,cam.scale*cam.zoom*hk*.5,r.color,(.11+.08*r.lit)*tone*fade(hz));
            for(let j=0;j<r.n;j++){
                const k=at[j*4+2],z=at[j*4+3];
                if(!pass.shows(at[j*4],at[j*4+1],z))continue;
                glow(c,at[j*4],at[j*4+1],(4+r.weight[j]*6)*k*cam.zoom,r.color,.75*tone*fade(z));
            }
            // Firing neurons flare white and count toward the region's live rate.
            for(let j=0;j<r.n;j++){
                const f=r.activity[j];
                if(f<.06||!pass.shows(at[j*4],at[j*4+1],at[j*4+3]))continue;
                const k=at[j*4+2];
                glow(c,at[j*4],at[j*4+1],(9+16*f)*k*cam.zoom,'#ffffff',min(.58,f*.44*tone));
                glow(c,at[j*4],at[j*4+1],(14+20*f)*k*cam.zoom,r.color,min(.7,f*.53*tone));
            }
            // Signals run along the mesh; each one hops to another link per cycle.
            const lanes=r.links.length/2;
            for(let q=0;q<r.personality.signals;q++){
                const run=r.clock*(.55+q*.09)*r.personality.hop+q*.37;
                const cycle=Math.floor(run),u=run-cycle;
                const l=((cycle*7919+q*104729+r.n*31)%lanes)*2;
                const a=r.links[l]*4,b=r.links[l+1]*4;
                if(!pass.shows(at[a],at[a+1],at[a+3]))continue;
                const x=at[a]+(at[b]-at[a])*u,y=at[a+1]+(at[b+1]-at[a+1])*u;
                glow(c,x,y,7*at[a+2]*cam.zoom,r.color,.9*tone*sin(u*Math.PI));
                c.globalAlpha=tone*sin(u*Math.PI);c.fillStyle='#ffffff';c.fillRect(x-1,y-1,2,2);
            }
            c.fillStyle='#ffffff';
            c.globalAlpha=.85*tone;
            c.beginPath();
            for(let j=0;j<r.n;j++){
                if(!pass.shows(at[j*4],at[j*4+1],at[j*4+3]))continue;
                const s=(1+r.weight[j]*1.3)*at[j*4+2];
                c.rect(at[j*4]-s/2,at[j*4+1]-s/2,s,s);
            }
            c.fill();
        }
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    // Live figures for a region's tag.
    return {regions,bridges,update,draw};
}
