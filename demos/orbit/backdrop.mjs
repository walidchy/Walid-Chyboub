// Deep space behind the core. Faint nebulae, stars and a vignette are painted
// once per size, then shifted a few pixels with the camera for parallax.
import {glow} from './palette.mjs';

export function makeBackdrop(rand){
    const canvas=document.createElement('canvas');
    const g=canvas.getContext('2d');
    const stars=Array.from({length:1200},()=>[rand(),rand(),rand()]);
    const hues=['#123fa8','#3b1f95','#0b5f86','#20307a'];
    const clouds=Array.from({length:16},(_,i)=>[rand(),.12+rand()*.76,.2+rand()*.4,hues[i%4],.045+rand()*.055]);
    let w=0,h=0,margin=0;
    function render(W,H,dpr){
        margin=Math.round(Math.max(W,H)*.03);
        w=W+margin*2;h=H+margin*2;
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
        g.setTransform(dpr,0,0,dpr,0,0);
        const size=Math.max(w,h);
        const base=g.createRadialGradient(w*.5,h*.46,0,w*.5,h*.46,size*.75);
        base.addColorStop(0,'#081537');
        base.addColorStop(.45,'#040a20');
        base.addColorStop(1,'#010208');
        g.globalCompositeOperation='source-over';g.globalAlpha=1;
        g.fillStyle=base;g.fillRect(0,0,w,h);
        g.globalCompositeOperation='lighter';
        for(const [x,y,r,color,a] of clouds)glow(g,x*w,y*h,r*size,color,a);
        g.fillStyle='#cfe2ff';
        for(const [x,y,l] of stars){
            const s=.5+l*l*1.3;
            g.globalAlpha=.1+l*l*.6;
            g.fillRect(x*w,y*h,s,s);
        }
        for(const [x,y,l] of stars)if(l>.94)glow(g,x*w,y*h,3+l*4,'#9fd4ff',.32);
        g.globalCompositeOperation='source-over';g.globalAlpha=1;
        const vignette=g.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.3,w*.5,h*.48,size*.78);
        vignette.addColorStop(0,'#00000000');
        vignette.addColorStop(1,'#000000a8');
        g.fillStyle=vignette;g.fillRect(0,0,w,h);
    }
    // px and py run from -1 to 1 and slide the field by up to its margin.
    function draw(c,px,py){
        if(!w)return;
        c.globalCompositeOperation='source-over';c.globalAlpha=1;
        c.drawImage(canvas,-margin+px*margin,-margin+py*margin,w,h);
    }
    return {render,draw};
}
