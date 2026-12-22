// A finite signal travels through three projected, rotating point clouds.
const canvas=document.querySelector('canvas');
const ctx=canvas.getContext('2d');
const still=matchMedia('(prefers-reduced-motion: reduce)');
let pending;
export function signal(index) {
    if(!ctx) return;
    cancelAnimationFrame(pending);
    const start=performance.now();
    const {cos,sin,PI}=Math;
    const tones=['#6cfaff','#9a9cff','#e598ff'];
    function draw(now) {
        const t=still.matches?1:Math.min(1,(now-start)/2400);
        ctx.setTransform(2,0,0,2,0,120);
        ctx.clearRect(0,-60,900,120);
        ctx.globalCompositeOperation='lighter';
        for(let j=0;j<9;j++) {
            ctx.beginPath();
            ctx.strokeStyle=tones[j%3];
            ctx.globalAlpha=.24;
            for(let x=90;x<=810;x+=3) {
                const r=sin((x-90)*PI/360);
                ctx.lineTo(x,27*r*sin(x*.022+j*.46-t*7+index));
            }
            ctx.stroke();
        }
        for(let node=0;node<3;node++) {
            const center=90+360*node;
            ctx.fillStyle=tones[node];
            for(let k=0;k<390;k++) {
                const z=2*k/390-1;
                const a=k*2.39996+t*3+index;
                const r=Math.sqrt(1-z*z);
                const x=r*cos(a),y=r*sin(a);
                const radius=33+7*Math.exp(-100*(t-node*.5)**2);
                ctx.globalAlpha=.55+.43*y;
                ctx.fillRect(center+radius*x,radius*z,1.7,1.7);
            }
            ctx.beginPath();
            ctx.ellipse(center,0,52,13,.45*sin(node+t*4+index),0,PI*2);
            ctx.strokeStyle=tones[node];
            ctx.globalAlpha=.8;
            ctx.stroke();
        }
        for(let i=0;i<32;i++) {
            const x=90+720*t-i*2;
            if(x<90) continue;
            ctx.globalAlpha=1-i/32;
            ctx.fillStyle='#bdffff';
            ctx.fillRect(x,-2,3,4);
        }
        ctx.globalAlpha=1;
        if(t<1) pending=requestAnimationFrame(draw);
    }
    draw(start);
}
