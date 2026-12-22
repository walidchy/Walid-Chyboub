// The six topic regions: clusters of neurons floating in 3D around the nucleus,
// one per topic and in the topic palette, each lit by a soft haze.
import {tones,glow} from './palette.mjs';
import {gauss} from './camera.mjs';
const {sin,min,max,hypot}=Math;

// Directions in topic order: Projects upper right, AI projects at the top,
// Skills below, Experience to the right, Education upper left, Contact lower left.
const directions=[[.72,-.58,.38],[.05,-.98,-.18],[.04,.97,-.22],[.92,.32,.05],[-.86,-.45,-.12],[-.78,.52,.34]]
    .map(v=>{const l=hypot(...v);return v.map(n=>n/l)});
const counts=[58,52,54,48,46,42];
export const DISTANCE=2.05;

export function makeRegions(rand){
    const regions=directions.map((dir,i)=>{
        const n=counts[i];
        const center=dir.map(v=>v*DISTANCE);
        const base=new Float32Array(n*3);
        const phase=new Float32Array(n);
        const weight=new Float32Array(n);
        for(let j=0;j<n;j++){
            // Spread across the sphere's surface more than along its radius.
            let ox=gauss(rand)*.34,oy=gauss(rand)*.34,oz=gauss(rand)*.34;
            const along=ox*dir[0]+oy*dir[1]+oz*dir[2];
            ox-=dir[0]*along*.55;oy-=dir[1]*along*.55;oz-=dir[2]*along*.55;
            base[j*3]=center[0]+ox;base[j*3+1]=center[1]+oy;base[j*3+2]=center[2]+oz;
            phase[j]=rand()*Math.PI*2;
            weight[j]=rand();
        }
        return {dir,center,color:tones[i],n,base,phase,weight,
            at:new Float32Array(n*4),hub:new Float32Array(4),lit:0};
    });

    // Project every node for this frame. The clusters breathe gently.
    function update(cam,time,selected){
        for(let i=0;i<regions.length;i++){
            const r=regions[i];
            r.lit+=((selected===i?1:0)-r.lit)*.12;
            cam.project(r.center[0],r.center[1],r.center[2],r.hub);
            const swell=1+.025*sin(time*.6+i*1.3);
            for(let j=0;j<r.n;j++){
                const w=sin(time*.5+r.phase[j])*.018;
                cam.project(r.base[j*3]*swell+w,r.base[j*3+1]*swell-w,r.base[j*3+2]*swell+w,r.at,j*4);
            }
        }
    }
    // Nearer nodes are brighter; far ones fade into the dark.
    const fade=z=>max(.28,min(1.15,.82-z*.15));
    const shade=(r,selected)=>selected<0?1:.55+.75*r.lit;

    function draw(c,cam,time,energy,grow,selected){
        c.globalCompositeOperation='lighter';
        for(const r of regions){
            const tone=shade(r,selected)*grow;
            const [hx,hy,hk,hz]=r.hub;
            glow(c,hx,hy,cam.scale*cam.zoom*hk*.95,r.color,(.11+.08*r.lit)*tone*fade(hz));
            const at=r.at;
            for(let j=0;j<r.n;j++){
                const k=at[j*4+2],z=at[j*4+3];
                glow(c,at[j*4],at[j*4+1],(4+r.weight[j]*6)*k*cam.zoom,r.color,.75*tone*fade(z));
            }
            c.fillStyle='#ffffff';
            c.globalAlpha=.85*tone;
            c.beginPath();
            for(let j=0;j<r.n;j++){
                const s=(1+r.weight[j]*1.3)*at[j*4+2];
                c.rect(at[j*4]-s/2,at[j*4+1]-s/2,s,s);
            }
            c.fill();
        }
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    return {regions,update,draw};
}
