// Luminous fibres from the nucleus out through the topic regions. Each is a
// cubic curve in 3D, white-hot where it leaves the core and tinted with its
// region's colour as it reaches out. Curves are drawn in batches by band. They
// grow out of the core with their region and draw back in with it.
import {sphere} from './camera.mjs';
import {R} from './core.mjs';
import {glow} from './palette.mjs';
const {sin,min,hypot}=Math;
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
            bend,weight:rand(),phase:rand()*Math.PI*2,speed:.12+rand()*.2,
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

    const q1=[0,0,0],q2=[0,0,0];
    function update(cam,time,energy){
        for(const f of fibers){
            const {p0,p1,p2,p3,at,bend,phase,speed}=f;
            // The middle of each fibre sways like a strand in a current.
            const sway=sin(time*speed*2.2+phase)*(.16+energy*.12);
            for(let i=0;i<3;i++){q1[i]=p1[i]+bend[i]*sway*.5;q2[i]=p2[i]+bend[i]*sway}
            for(let s=0;s<=SEGMENTS;s++){
                const u=s/SEGMENTS,v=1-u;
                const a=v*v*v,b=3*v*v*u,c=3*v*u*u,d=u*u*u;
                cam.project(
                    a*p0[0]+b*q1[0]+c*q2[0]+d*p3[0],
                    a*p0[1]+b*q1[1]+c*q2[1]+d*p3[1],
                    a*p0[2]+b*q1[2]+c*q2[2]+d*p3[2],at,s*4);
            }
        }
    }
    // Bands along each curve: white-hot, pale blue, then the region's colour.
    const bands=[[0,6,'#e8f1fd',.34,1.1],[6,12,'#a7c8f6',.22,.9],[12,SEGMENTS,null,.2,.7]];
    // Only the segments on this pass's side of the nucleus are stroked.
    function stroke(c,from,to,filter,pass){
        c.beginPath();
        for(const f of fibers){
            if(filter&&!filter(f))continue;
            const at=f.at;
            const tip=min(to,Math.ceil(SEGMENTS*regions[f.region].out));
            let pen=false;
            for(let s=from;s<tip;s++){
                if(!pass.shows(at[s*4],at[s*4+1],at[s*4+3])){pen=false;continue}
                if(!pen){c.moveTo(at[s*4],at[s*4+1]);pen=true}
                c.lineTo(at[s*4+4],at[s*4+5]);
            }
        }
        c.stroke();
    }
    // Pulses run outward along the heavier fibres, more of them during speech.
    function pulses(c,time,energy,grow,colors,pass){
        const share=.62-energy*.4;
        for(const f of fibers){
            if(f.weight<share||regions[f.region].out<.98)continue;
            const p=(time*f.speed+f.phase)%1;
            const s=p*SEGMENTS,i=Math.floor(s),u=s-i,at=f.at;
            const x=at[i*4]+(at[i*4+4]-at[i*4])*u,y=at[i*4+1]+(at[i*4+5]-at[i*4+1])*u;
            if(!pass.shows(x,y,at[i*4+3]))continue;
            const fadeIn=min(1,p*6)*min(1,(1-p)*4);
            // A tapered afterglow follows the projected curve, including depth.
            c.strokeStyle=colors[f.region];c.lineWidth=1.1;
            c.globalAlpha=(.3+energy*.46)*fadeIn*grow;
            c.beginPath();c.moveTo(x,y);
            for(let step=1;step<=3;step++){
                const offset=Math.max(0,i-step)*4;
                if(!pass.shows(at[offset],at[offset+1],at[offset+3]))break;
                c.lineTo(at[offset],at[offset+1]);
            }
            c.stroke();
            glow(c,x,y,8+energy*6,p<.5?'#c5dbf9':colors[f.region],(.55+energy*.4)*fadeIn*grow);
            c.globalAlpha=fadeIn*grow;c.fillStyle='#ffffff';c.fillRect(x-1,y-1,2,2);
        }
    }
    function draw(c,pass,grow,selected,colors,time,energy,reach=1){
        c.globalCompositeOperation='lighter';
        c.lineCap='round';
        // A wide faint stroke under the core end makes the fibres glow.
        c.globalAlpha=.05*grow;c.lineWidth=4;c.strokeStyle='#8bb6f3';
        stroke(c,0,8,null,pass);
        // During the entrance the fibres grow outward from the core.
        const tip=Math.ceil(SEGMENTS*reach);
        for(const [from,end,color,alpha,width] of bands){
            const to=min(end,tip);
            if(to<=from)break;
            c.lineWidth=width;
            if(color){
                c.strokeStyle=color;c.globalAlpha=alpha*grow;
                stroke(c,from,to,null,pass);
            }else colors.forEach((tone,ri)=>{
                c.strokeStyle=tone;
                c.globalAlpha=alpha*grow*(selected<0?1:selected===ri?2:.6);
                stroke(c,from,to,f=>f.region===ri,pass);
            });
        }
        if(reach>=1)pulses(c,time,energy,grow,colors,pass);
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    return {fibers,update,draw};
}
