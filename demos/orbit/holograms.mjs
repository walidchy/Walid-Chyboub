// The holograms Orbit projects for each topic, as points on lines: app
// windows for Projects, a neural network for AI projects, a double helix
// for Skills, an ascending timeline for Experience, a graduation cap for
// Education and an envelope sending a transmission for Contact. Every shape
// also stands on a projector ring and, outside phones, is joined to the
// nucleus by a beam. Coordinates: y up, x right, z toward the viewer, the
// shape within about 0.65 of its centre, the ring at y = -0.78.
//
// Each point carries [part, along, seed, kind]: the line it belongs to, how
// far along that line it lies, a random number, and what the shader does
// with it (KIND).
export const KIND={still:0,signal:1,base:2,beam:3,sway:4,wave:5,float:6};
export const SHAPES=['windows','network','helix','timeline','cap','envelope'];
// Points per tier; phones draw fewer and leave out the beam and hatching.
export const BUDGET={high:2600,medium:1800,low:1100,mobile:900};
// Where the hologram stands beside the nucleus, in view units (y up, z
// toward the viewer), on wide screens and on phones.
export const PLACE={desktop:{x:2.25,y:.12,z:.6,scale:1},phone:{x:1.95,y:.18,z:.4,scale:.78}};
// The hologram's box on screen in CSS pixels, projected as camera.mjs does,
// so topic tags can keep clear of it. During the briefing it sits further left.
export function hologramBox(cam,phone,reading=0){
    const p=phone?PLACE.phone:PLACE.desktop;
    const k=cam.distance/Math.max(1.4,cam.distance-p.z),s=cam.scale*cam.zoom*k*p.scale;
    const x=cam.cx+(p.x-reading*.5-cam.ox)*cam.scale*cam.zoom*k,y=cam.cy+(-p.y-cam.oy)*cam.scale*cam.zoom*k;
    return {x:x-.72*s,y:y-.72*s,w:1.44*s,h:1.66*s};
}
// Where an animated part turns or radiates from, per shape (local units).
export const ORIGINS=[[0,0,0],[0,0,0],[0,0,0],[-.55,-.45,0],[.38,.17,-.02],[.27,.04,0]];

const {sin,cos,PI,hypot}=Math;
const seg=(a,b,o={})=>({len:hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),at:s=>a.map((v,i)=>v+(b[i]-v)*s),...o});
// An arc in the plane of unit vectors u and v around c.
const arc=(c,r,from,to,u=[1,0,0],v=[0,1,0],o={})=>({len:Math.abs(to-from)*r,at:s=>{
    const a=from+(to-from)*s,x=cos(a)*r,y=sin(a)*r;
    return c.map((k,i)=>k+u[i]*x+v[i]*y);
},...o});
const ring=(c,r,u,v,o)=>arc(c,r,0,PI*2,u,v,o);
function rect(cx,cy,z,w,h,o){
    const a=[cx-w/2,cy+h/2,z],b=[cx+w/2,cy+h/2,z],c=[cx+w/2,cy-h/2,z],d=[cx-w/2,cy-h/2,z];
    return [seg(a,b,o),seg(b,c,o),seg(c,d,o),seg(d,a,o)];
}

function windows(detail){
    const lines=[];
    [[-.2,.16,-.18,.8,.52],[.04,-.01,.04,.8,.52],[.27,-.18,.26,.7,.47]].forEach(([x,y,z,w,h],part)=>{
        const o={part,kind:KIND.float};
        lines.push(...rect(x,y,z,w,h,o));
        // Title bar, its three dots, then rows of content.
        lines.push(seg([x-w/2,y+h/2-.09,z],[x+w/2,y+h/2-.09,z],o));
        for(let d=0;d<3;d++)lines.push(ring([x-w/2+.05+d*.045,y+h/2-.045,z],.013,[1,0,0],[0,1,0],o));
        const rows=detail?4:2;
        for(let r=0;r<rows;r++){
            const left=x-w/2+.07,width=(w-.14)*[.82,.6,.74,.45][r];
            lines.push(seg([left,y+h/2-.17-r*.085,z],[left+width,y+h/2-.17-r*.085,z],{...o,weight:.7}));
        }
        if(part===2&&detail)lines.push(...rect(x+w/2-.17,y-h/2+.12,z,.2,.13,{...o,weight:.8}));
    });
    return lines;
}

function network(detail){
    const layers=[3,5,5,2],xs=[-.56,-.19,.19,.56],lines=[];
    const nodes=layers.map((n,l)=>Array.from({length:n},(_,i)=>{
        const y=n===1?0:-.46+.92*i/(n-1);
        return [xs[l],y*(n>3?1:.7),sin(l*1.7+i*2.3)*.13];
    }));
    nodes.flat().forEach(p=>{
        lines.push(ring(p,.04,[1,0,0],[0,1,0],{part:0,kind:KIND.still}));
        if(detail)lines.push(ring(p,.04,[0,0,1],[0,1,0],{part:0,kind:KIND.still,weight:.6}));
    });
    // Every node feeds the next layer; signals travel along the edges.
    let edge=1;
    for(let l=0;l+1<nodes.length;l++)for(const a of nodes[l])for(const b of nodes[l+1])
        lines.push(seg(a,b,{part:edge++,kind:KIND.signal,weight:detail?.55:.4}));
    return lines;
}

function helix(detail){
    const lines=[],turns=2.4,steps=60,r=.25;
    for(const phase of [0,PI]){
        for(let i=0;i<steps;i++){
            const t0=i/steps,t1=(i+1)/steps;
            const p=t=>[cos(t*turns*PI*2+phase)*r,-.6+1.2*t,sin(t*turns*PI*2+phase)*r];
            lines.push(seg(p(t0),p(t1),{part:phase?1:0,kind:KIND.still}));
        }
    }
    // Rungs light in sequence, like synchronized firing.
    const rungs=detail?16:11;
    for(let i=0;i<rungs;i++){
        const t=(i+.5)/rungs,a=t*turns*PI*2;
        lines.push(seg([cos(a)*r,-.6+1.2*t,sin(a)*r],[cos(a+PI)*r,-.6+1.2*t,sin(a+PI)*r],{part:2+i,kind:KIND.signal,weight:.8}));
    }
    return lines;
}

function timeline(detail){
    const lines=[];
    // Axes, then a rising path through five milestones.
    lines.push(seg([-.62,-.5,0],[.62,-.5,0],{part:0,kind:KIND.still,weight:.5}));
    lines.push(seg([-.62,-.5,0],[-.62,.5,0],{part:0,kind:KIND.still,weight:.5}));
    const stops=[[-.55,-.45],[-.27,-.22],[0,-.08],[.27,.18],[.55,.45]];
    for(let i=0;i+1<stops.length;i++){
        const [x0,y0]=stops[i],[x1,y1]=stops[i+1];
        lines.push(seg([x0,y0,0],[x1,y1,0],{part:1,kind:KIND.signal,along:[i/4,(i+1)/4]}));
    }
    stops.forEach(([x,y],i)=>{
        lines.push(ring([x,y,0],.045,[1,0,0],[0,1,0],{part:2+i,kind:KIND.still}));
        // A flag on each milestone, higher ones taller.
        const h=.1+i*.025;
        lines.push(seg([x,y+.045,0],[x,y+.045+h,0],{part:2+i,kind:KIND.still,weight:.7}));
        if(detail)lines.push(...rect(x+.05,y+.045+h-.03,0,.1,.06,{part:2+i,kind:KIND.still,weight:.6}));
    });
    return lines;
}

function cap(detail){
    const lines=[];
    // The board: a square turned 45 degrees and tipped toward the viewer.
    const tip=.32,board=(x,z)=>[x,.17+z*sin(tip)*.5,z*cos(tip)];
    const corners=[[0,-.62],[.62,0],[0,.62],[-.62,0]].map(([x,z])=>board(x,z));
    for(let i=0;i<4;i++)lines.push(seg(corners[i],corners[(i+1)%4],{part:0,kind:KIND.still}));
    if(detail)for(let i=1;i<6;i++){
        const s=i/6;
        lines.push(seg(board(-.62*s,.62*(1-s)),board(.62*(1-s),-.62*s),{part:0,kind:KIND.still,weight:.35}));
    }
    // The cap below it, its rim and seams.
    lines.push(ring([0,.12,0],.3,[1,0,0],[0,0,1],{part:1,kind:KIND.still}));
    lines.push(ring([0,-.14,0],.3,[1,0,0],[0,0,1],{part:1,kind:KIND.still}));
    for(let i=0;i<(detail?10:6);i++){
        const a=i/(detail?10:6)*PI*2;
        lines.push(seg([cos(a)*.3,.12,sin(a)*.3],[cos(a)*.3,-.14,sin(a)*.3],{part:1,kind:KIND.still,weight:.6}));
    }
    lines.push(ring(board(0,0),.025,[1,0,0],[0,0,1],{part:2,kind:KIND.still}));
    // The tassel: a cord to the corner, then hanging and swaying.
    const corner=board(.42,.02);
    lines.push(seg(board(0,0),corner,{part:3,kind:KIND.still}));
    lines.push(seg(corner,[corner[0],corner[1]-.36,corner[2]],{part:3,kind:KIND.sway}));
    for(let i=0;i<5;i++){
        const dx=(i-2)*.018;
        lines.push(seg([corner[0],corner[1]-.36,corner[2]],[corner[0]+dx,corner[1]-.5,corner[2]+dx*.5],{part:3,kind:KIND.sway,weight:.7}));
    }
    return lines;
}

function envelope(detail){
    const lines=[],x=-.17,w=.86,h=.56;
    lines.push(...rect(x,0,0,w,h,{part:0,kind:KIND.still}));
    // The flap folds to the middle; the lower folds are fainter.
    lines.push(seg([x-w/2,h/2,0],[x,-.04,0],{part:0,kind:KIND.still}));
    lines.push(seg([x+w/2,h/2,0],[x,-.04,0],{part:0,kind:KIND.still}));
    lines.push(seg([x-w/2,-h/2,0],[x-.08,-.01,0],{part:0,kind:KIND.still,weight:.5}));
    lines.push(seg([x+w/2,-h/2,0],[x+.08,-.01,0],{part:0,kind:KIND.still,weight:.5}));
    // The transmission: waves leaving the envelope's right side.
    const c=ORIGINS[5];
    [.18,.32,.46].forEach((r,i)=>lines.push(arc(c,r,-PI/4,PI/4,[1,0,0],[0,1,0],{part:1+i,kind:KIND.wave})));
    if(detail)[.6].forEach(r=>lines.push(arc(c,r,-PI/5,PI/5,[1,0,0],[0,1,0],{part:4,kind:KIND.wave,weight:.6})));
    return lines;
}

const BUILDERS=[windows,network,helix,timeline,cap,envelope];

// Points on the lines of shape `index`, `count` in all, spread evenly by
// length. `core` is the nucleus centre in the shape's frame, for the beam.
export function buildShape(index,count,{detail=true,core=null,rand=Math.random}={}){
    const lines=BUILDERS[index](detail);
    lines.push(ring([0,-.78,0],.5,[1,0,0],[0,0,1],{part:90,kind:KIND.base,weight:.6}));
    lines.push(ring([0,-.78,0],.36,[1,0,0],[0,0,1],{part:91,kind:KIND.base,weight:.35}));
    if(core)for(const dy of [.08,-.08])lines.push(seg([core[0]*.86,core[1]*.86+dy,core[2]*.86],[-.5,-.78,0],{part:92,kind:KIND.beam,weight:.45}));
    const weights=lines.map(l=>l.len*(l.weight??1));
    const total=weights.reduce((a,b)=>a+b,0);
    // Largest remainder, so the shape has exactly `count` points.
    const exact=weights.map(w=>w/total*count);
    const n=exact.map(Math.floor);
    let left=count-n.reduce((a,b)=>a+b,0);
    exact.map((v,i)=>[v-n[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,left).forEach(([,i])=>n[i]++);
    const target=new Float32Array(count*3),meta=new Float32Array(count*4);
    let k=0;
    lines.forEach((line,i)=>{
        for(let j=0;j<n[i];j++,k++){
            const s=(j+.2+rand()*.6)/n[i];
            target.set(line.at(s),k*3);
            const along=line.along?line.along[0]+(line.along[1]-line.along[0])*s:s;
            meta.set([line.part,along,rand(),line.kind],k*4);
        }
    });
    return {target,meta};
}
