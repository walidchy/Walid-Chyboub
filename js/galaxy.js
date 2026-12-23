// A pair of seeded plates, baked on demand. Distant nebulae and stars stay
// behind the lens; the nearer spiral is projected into the orbital plane.
const tau=2*Math.PI;
function plate(size){
    if(typeof document==='undefined')return new OffscreenCanvas(size,size).getContext('2d');
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    return canvas.getContext('2d');
}
function glow(c,x,y,r,color,alpha){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(.42,color+'59');g.addColorStop(1,color+'00');
    c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
export function bake(){
    let seed=291;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const far=plate(1536),arms=plate(1344);
    far.globalCompositeOperation=arms.globalCompositeOperation='lighter';
    const scatter=()=>rand()+rand()+rand()-1.5;
    for(let i=0;i<820;i++){
        const x=rand()*1536,y=1010-.36*x+Math.sin(x*.008)*90+scatter()*260;
        const r=22+rand()**2*242;
        glow(far,x,y,r,x<810?'#3665bc':'#835695',.003+rand()*.019);
    }
    for(let i=0;i<38000;i++){
        const x=rand()*1536,y=rand()*1536;
        const light=rand()**7,size=.45+light*1.25;
        if(i<225)glow(far,x,y,3+11*rand(),i%4?'#72a4ff':'#ffc17c',.12+.36*rand());
        far.globalAlpha=.06+light*.57;
        far.fillStyle=i%3?'#cbdfff':'#fff1d8';
        far.fillRect(x,y,size,size);
    }
    arms.translate(672,672);
    for(let i=0;i<46000;i++){
        const d=.045+.91*rand()**1.35;
        const a=i%3*tau/3+Math.log(d)*2.75+scatter()*(i%5?.57:1.4)+.08*Math.sin(31*d);
        const x=d*Math.cos(a)*672,y=d*Math.sin(a)*672;
        const color=d<.29?'#ffb273':d<.47?'#cbacff':i%3?'#669eff':'#9774ff';
        if(i<2100)glow(arms,x,y,8+rand()*(18+d*68),color,.042*(1-d));
        else{
            arms.globalAlpha=(1-d)*(.18+rand()*.68);
            arms.fillStyle=i%4?color:'#fff4da';
            const r=.45+rand()**3*2.2;
            arms.fillRect(x,y,r,r);
        }
    }
    return {far:far.canvas,spiral:arms.canvas};
}

export function universe(redraw){
    let plates,worker;
    // The controls, planets and lens are usable during the expensive star bake.
    // Browsers without OffscreenCanvas build the same seeded scene in place.
    function local(){
        worker?.terminate();
        plates=bake();
        redraw();
    }
    if(typeof OffscreenCanvas!=='undefined'&&typeof Worker!=='undefined'){
        try{
            worker=new Worker(new URL('./galaxy-worker.js',import.meta.url),{type:'module'});
            worker.onmessage=({data})=>{plates=data;worker.terminate();worker=null;redraw()};
            worker.onerror=e=>{e.preventDefault();local()};
        }catch{local()}
    }else local();
    let seed=2171;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const dust=Array.from({length:1450},()=>[rand(),rand(),rand(),rand()]);
    function background(c,w,h,cx,cy,t,angle,pulse){
        const size=Math.max(w,h)*1.16;
        c.save();
        c.globalCompositeOperation='lighter';
        c.globalAlpha=.83;
        if(plates)c.drawImage(plates.far,cx-size*(.5+.035*Math.sin(angle*.2)),cy-size*.5,size,size);
        // A single comet crosses the outer sky roughly once per minute.
        const phase=(t+29)%61;
        if(phase<4){
            const x=(phase/4*1.6-.2)*w,y=h*(.02+phase*.12);
            const tail=c.createLinearGradient(x-140,y-48,x,y);
            tail.addColorStop(0,'#6abaff00');tail.addColorStop(1,'#e1ffff');
            c.strokeStyle=tail;c.beginPath();c.moveTo(x-140,y-48);c.lineTo(x,y);c.stroke();
            glow(c,x,y,14,'#70beff',.78);
        }
        if(pulse>.01){
            c.globalAlpha=pulse*.56;
            c.strokeStyle='#c4e1ff';c.lineWidth=1;c.beginPath();
            for(let i=0;i<380;i++){
                const [u,v,r,f]=dust[i],dx=(u-.5)*w,dy=(v-.5)*h,z=.25+(r+t*.54)%1;
                c.moveTo(cx+dx*z,cy+dy*z);
                c.lineTo(cx+dx*(z+pulse*f*.25),cy+dy*(z+pulse*f*.25));
            }
            c.stroke();
        }
        c.restore();
    }
    return {dust,background,get spiral(){return plates?.spiral}};
}
