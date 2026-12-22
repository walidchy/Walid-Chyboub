// Luminous fibres from the nucleus out through the topic regions. Each is a
// cubic curve in 3D, white-hot where it leaves the core and tinted with its
// region's colour as it reaches out. Curves are drawn in batches by band.
import {sphere} from './camera.mjs';
import {R} from './core.mjs';
const {sin,max,min,hypot}=Math;
const SEGMENTS=18;

export function makeFibers(rand,regions){
    const fibers=[];
    const add=(target,region)=>{
        const len=hypot(...target);
        const dir=target.map(v=>v/len);
        // Leave the core near the target's direction, then bow sideways.
        const [jx,jy,jz]=sphere(rand);
        const start=[dir[0]+jx*.35,dir[1]+jy*.35,dir[2]+jz*.35];
        const sl=hypot(...start);
        const bend=sphere(rand).map(v=>v*.45);
        fibers.push({region,
            p0:start.map(v=>v/sl*R*.98),
            p1:start.map((v,i)=>v/sl*R*1.7+bend[i]*.4),
            p2:target.map((v,i)=>v*.62+bend[i]),
            p3:target,
            weight:rand(),phase:rand()*Math.PI*2,speed:.12+rand()*.2,
            at:new Float32Array((SEGMENTS+1)*4)});
    };
    // Twenty fibres end on neurons of each region…
    regions.forEach((r,ri)=>{
        for(let k=0;k<20;k++){
            const j=Math.floor(rand()*r.n);
            add([r.base[j*3],r.base[j*3+1],r.base[j*3+2]],ri);
        }
    });
    // …and others reach past the regions into open space.
    for(let k=0;k<36;k++){
        const ri=k%regions.length,r=regions[ri];
        const [x,y,z]=sphere(rand);
        const reach=2.5+rand()*.9;
        const d=[r.dir[0]*.75+x*.5,r.dir[1]*.75+y*.5,r.dir[2]*.75+z*.5];
        const l=hypot(...d);
        add(d.map(v=>v/l*reach),ri);
    }

    const point=new Float32Array(4);
    function update(cam){
        for(const f of fibers){
            const {p0,p1,p2,p3,at}=f;
            for(let s=0;s<=SEGMENTS;s++){
                const u=s/SEGMENTS,v=1-u;
                const a=v*v*v,b=3*v*v*u,c=3*v*u*u,d=u*u*u;
                cam.project(
                    a*p0[0]+b*p1[0]+c*p2[0]+d*p3[0],
                    a*p0[1]+b*p1[1]+c*p2[1]+d*p3[1],
                    a*p0[2]+b*p1[2]+c*p2[2]+d*p3[2],at,s*4);
            }
        }
    }
    // Bands along each curve: white-hot, pale blue, then the region's colour.
    const bands=[[0,6,'#e6f6ff',.34,1.1],[6,12,'#9ed9ff',.22,.9],[12,SEGMENTS,null,.2,.7]];
    function stroke(c,from,to,filter){
        c.beginPath();
        for(const f of fibers){
            if(filter&&!filter(f))continue;
            const at=f.at;
            c.moveTo(at[from*4],at[from*4+1]);
            for(let s=from+1;s<=to;s++)c.lineTo(at[s*4],at[s*4+1]);
        }
        c.stroke();
    }
    function draw(c,grow,selected,colors){
        c.globalCompositeOperation='lighter';
        c.lineCap='round';
        // A wide faint stroke under the core end makes the fibres glow.
        c.globalAlpha=.05*grow;c.lineWidth=4;c.strokeStyle='#7fd0ff';
        stroke(c,0,8);
        for(const [from,to,color,alpha,width] of bands){
            c.lineWidth=width;
            if(color){
                c.strokeStyle=color;c.globalAlpha=alpha*grow;
                stroke(c,from,to);
            }else colors.forEach((tone,ri)=>{
                c.strokeStyle=tone;
                c.globalAlpha=alpha*grow*(selected<0?1:selected===ri?2:.6);
                stroke(c,from,to,f=>f.region===ri);
            });
        }
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    return {fibers,update,draw};
}
