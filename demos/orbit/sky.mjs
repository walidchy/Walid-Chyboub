import {makeCore} from './core.mjs';
// The accretion texture is sampled once. Each frame reprojects the orbiting stars.
export function galaxy(host,nodes) {
    const canvas=host.querySelector('canvas'), ctx=canvas.getContext('2d');
    if(!ctx) return {pause(){},select(){},mode(){}};
    let seed=1921;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const {sin,cos,PI,abs}=Math, tau=PI*2;
    const disk=document.createElement('canvas');
    disk.width=1200;disk.height=640;
    const g=disk.getContext('2d');
    g.translate(600,320);
    function halo(c,x,y,r,color) {
        const f=c.createRadialGradient(x,y,0,x,y,r);
        f.addColorStop(0,color);f.addColorStop(.3,color+'50');f.addColorStop(1,color+'00');
        c.fillStyle=f;c.fillRect(x-r,y-r,r*2,r*2);
    }
    halo(g,0,0,315,'#ff942e');
    // Lens the back and lower images of the disk around the shadow.
    g.globalCompositeOperation='lighter';
    for(let j=0;j<1350;j++){
        const r=108+Math.pow(rand(),2)*447;
        const color=r<145?'#ffeed1':r<230?'#ffae62':'#df7545';
        const br=(.02+rand()*.16)*Math.pow(108/r,1.5);
        const start=rand()*tau;
        const end=start+.1+rand()*2;
        const taper=rand()*5;
        g.beginPath();
        for(let a=start;a<end;a+=.018) {
            const x=cos(a)*r, z=sin(a);
            const y=z<0?z*(.124*r+105*Math.pow(-z,2.2)*Math.pow(108/r,.65)):z*.124*r;
            g.lineTo(x,y+taper);
        }
        g.strokeStyle=color;g.globalAlpha=br;g.stroke();
    }
    g.globalAlpha=1;
    halo(g,-116,-5,140,'#ffc46a');
    g.globalCompositeOperation='source-over';
    g.beginPath();g.arc(0,0,103,0,tau);
    g.fillStyle='#020306';g.fill();
    g.shadowColor='#ffb060';g.shadowBlur=20;g.strokeStyle='#fff2ce';g.lineWidth=3;g.stroke();g.shadowBlur=0;
    g.globalCompositeOperation='lighter';
    for(let j=0;j<600;j++){
        const r=101+rand()**2*230;
        g.globalAlpha=.05*rand();
        g.strokeStyle='#ffd79a';g.lineWidth=1;
        g.beginPath();g.ellipse(0,0,r,r*.106,0,0,PI);g.stroke();
    }
    const stars=Array.from({length:1500},()=>[rand(),rand(),rand()]);
    const dust=stars.map(([,v,k])=>[rand()*tau,.27+v**1.7*.78,(rand()-.5)*.36,k]);
    let W,H,R,t=0,angle=0,hold,selected=-1,paused=true,raf,last=0,focus=0;
    const neural=makeCore(ctx,rand);
    let gravity=false,energy=0,readLevel;
    function layout(){
        W=host.clientWidth;H=host.clientHeight;
        const dpr=Math.min(2,devicePixelRatio);
        canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
        R=Math.min(W*.46,H*.355);
        paint();
    }
    function paint(){
        ctx.clearRect(0,0,W,H);
        ctx.fillStyle='#caddff';
        for(const [x,y,l] of stars){
            ctx.globalAlpha=l*.57;ctx.fillRect(x*W,y*H,l*1.6,l*1.6);
        }
        ctx.globalAlpha=1;
        if(!gravity){
            const state=document.body.dataset.state;
            const target=state==='speaking' ? (readLevel ? readLevel() : .45):state==='listening' ? .42:0;
            energy+=(target-energy)*.23;
            neural(W,H,R,t,angle,selected,energy);
            return;
        }
        ctx.save();
        ctx.translate(W*.5,H*.46);
        ctx.globalAlpha=.26;ctx.strokeStyle='#93adcd';ctx.lineWidth=.6;
        for(let i=0;i<4;i++){
            const a=angle+t*.06+i*PI/2;
            ctx.beginPath();ctx.ellipse(0,0,R*1.13,R*.76,-.28,a,a+1.02);ctx.stroke();
            ctx.save();ctx.rotate(-.28);ctx.globalAlpha=.95;
            halo(ctx,R*1.13*cos(a),R*.76*sin(a),5,'#cceaff');ctx.restore();
        }
        ctx.rotate(-.24+sin(angle)*.14);
        for(const [a,r,z,k] of dust){
            const v=a+angle+t*.08/r;
            const x=cos(v)*r*R,y=(sin(v)*r*.69+z)*R;
            if(Math.hypot(x,y)<R*.29) continue;
            ctx.globalAlpha=k*(.54+.32*cos(a*6+t));ctx.fillStyle=k>.86?'#fff6da':'#aac9ff';
            ctx.fillRect(x,y,k*2,k*2);
        }
        ctx.restore();
        // Fan out strands from the core. Each bright pulse follows its own curve.
        const coreY=H*(.46-focus*.105);
        const spread=selected<0 ? .12 : .42;
        for(let k=0;k<48;k++){
            const theta=k*2.4+.14*sin(k+t*.2);
            const r=R*(.44+.5*(k%7)/6);
            const x=cos(theta)*r, y=sin(theta)*r*.78;
            const bend=sin(k+t*.42)*R*.28;
            const color=nodes[k%6].style.getPropertyValue('--tone');
            ctx.globalAlpha=spread;ctx.strokeStyle=color;
            ctx.beginPath();
            ctx.moveTo(W/2,coreY);
            ctx.quadraticCurveTo(W/2+x*.38+bend,coreY+y*.84,W/2+x,coreY+y);
            ctx.stroke();
            const u=(t*.18+k*.137)%1;
            ctx.globalAlpha=spread*1.75;
            halo(ctx,W/2+u*u*x+2*u*(1-u)*(x*.38+bend),coreY+u*u*y+2*u*(1-u)*y*.84,4,color);
        }
        ctx.save();ctx.globalAlpha=1;ctx.translate(W*.5,H*.46-focus*H*.105);
        ctx.rotate(-.15+.09*sin(angle+t*.31));
        const s=R*(1.92+.07*sin(t)+focus*.25)/1200;
        ctx.scale(s,s);ctx.drawImage(disk,-600,-320);
        ctx.globalCompositeOperation='lighter';
        halo(ctx,-110,0,54+15*sin(t*2),'#fff1bf');
        ctx.restore();ctx.globalAlpha=1;
    }
    function tick(now){
        if(now-last>32){
            t+=Math.min(.06,(now-last)/1000);last=now;
            focus+=((selected>=0?1:0)-focus)*.12;
            paint();
        }
        raf=requestAnimationFrame(tick);
    }
    host.onpointerdown=e=>{
        if(e.target!==canvas)return;
        canvas.setPointerCapture(e.pointerId);hold=[e.clientX,angle];
    };
    host.onpointermove=e=>{if(hold){angle=hold[1]+(e.clientX-hold[0])/120;paint()}};
    canvas.onlostpointercapture=()=>hold=null;
    const observer=new ResizeObserver(layout);
    observer.observe(host);

    layout();
    return {
        envelope(fn){readLevel=fn},
        mode(value){gravity=value;paint()},
        pause(value){paused=value;cancelAnimationFrame(raf);if(!paused)raf=requestAnimationFrame(tick)},
        select(i){selected=i;if(paused)paint()}
    };
}
