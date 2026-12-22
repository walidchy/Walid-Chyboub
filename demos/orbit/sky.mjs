import {makeCore,glow} from './core.mjs';

const {sin,cos,PI,hypot,min,max}=Math;
const tau=PI*2;
// Project a rotating cloud, signal paths and their destination labels together.
export function galaxy(host,nodes) {
    const canvas=host.querySelector('canvas'), c=canvas.getContext('2d');
    if(!c)return {pause(){},select(){},envelope(){},reset(){},zoom(){}};
    let seed=1921;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const core=makeCore(rand);
    const anchors=[[-.73,-.41],[.44,-.65],[-.42,.63],[.76,.27],[-.87,.16],[.45,.65]];
    const groups=nodes.map((button,i)=>{
        const label=document.createElement('button');
        label.className='pin';
        label.textContent=button.textContent;
        label.style.cssText=button.style.cssText;
        label.onclick=()=>button.click();
        host.append(label);
        const [x,y]=anchors[i];
        const angle=Math.atan2(y,x);
        const paths=Array.from({length:26},(_,j)=>{
            const a=angle+(rand()-.5)*.93;
            const r=.42+.76*rand();
            return {x:j?r*cos(a)*1.1:x,y:j?r*sin(a):y,z:j?rand()-.5:0,
                bend:(rand()-.5)*.47,offset:rand()*tau,speed:.15+rand()*.28,width:rand()};
        });
        return {label,paths,tone:button.style.getPropertyValue('--tone')};
    });
    const field=document.createElement('canvas');
    const bg=field.getContext('2d');
    field.width=1800;field.height=1200;
    // A distant star field and uneven, very faint interstellar clouds.
    for(let i=0;i<4400;i++){
        const s=rand()**5*1.65+.35;
        bg.fillStyle='#c4daff';bg.globalAlpha=.1+rand()*.64;
        bg.fillRect(rand()*1800,rand()*1200,s,s);
    }
    for(let j=0;j<300;j++){
        const x=rand()*1800,y=600-(x-900)*.44+420*(rand()-.5);
        glow(bg,x,y,20+rand()*220,j%3?'#577dcb':'#6337a9',rand()*.055);
    }
    const dust=Array.from({length:2400},()=>{
        const a=rand()*tau,p=(rand()-.5)*PI,r=.32+rand()**1.42*.77;
        return [r*cos(a)*cos(p),r*sin(p),r*sin(a)*cos(p),rand(),a];
    });
    let W,H,dpr,t=0,angle=0,tilt=0,hold,selected=-1,paused=true,raf,last=0;
    let energy=0,readLevel,focus=0,pan=0,lift=0,dx=0,dy=0,pulse=0;
    let zoom=1,magnification=1,track=0,bank=0;
    let dragX=0,dragY=0;
    const pinned=host.querySelectorAll('.pin');
    // Keep the pointer target still while visitors aim at a moving label.
    for(const button of pinned){
        button.onpointerenter=()=>button.classList.add('aim');
        button.onpointerleave=()=>button.classList.remove('aim');
    }
    function zoomBy(factor){
        zoom=min(2.2,max(.68,zoom*factor));
        if(paused){magnification=zoom;paint()}
    }
    canvas.onwheel=e=>{
        if(e.ctrlKey || e.metaKey)return;
        e.preventDefault();
        zoomBy(Math.exp(-e.deltaY*.001));
    };
    function reset(){
        angle=tilt=pan=lift=dx=dy=dragX=dragY=0;
        zoomBy(1/zoom);
    }
    canvas.ondblclick=reset;
    function layout(){
        W=host.clientWidth;H=host.clientHeight;
        dpr=min(2,devicePixelRatio);
        canvas.width=W*dpr;canvas.height=H*dpr;c.setTransform(dpr,0,0,dpr,0,0);

        paint();
    }
    function paint(){
        const mobile=W<=920;
        const R=(mobile?min(W*.455,(H-244)*.48):min(W*.27,H*.375))*magnification;
        const reading=document.body.classList.contains('tour');
        const cx=W/2+pan*R*.055+track*(mobile||reading?0:W*.13)+dragX;
        const cy=(mobile?(H-125)*.5:H*.448)+lift*R*.045+dragY-focus*(mobile?min(95,H*.109):min(H*.093,88));
        const state=document.body.dataset.state;
        const target=readLevel?readLevel():state==='speaking'||state==='listening'?.43:0;
        energy+=((target||0)-energy)*.37;
        const power=min(1,energy*1.65+pulse*.64);
        c.clearRect(0,0,W,H);c.drawImage(field,-20-pan*9,-20-lift*8,W+40,H+40);
        c.save();c.translate(cx,cy);
        c.globalCompositeOperation='lighter';
        glow(c,-R*.22,0,R*1.28,'#073bb4',.51+power*.28);
        glow(c,R*.3,R*.05,R*.94,'#411a96',.28);
        // Orbit trails in inclined planes, with moving bright heads.
        for(let i=0;i<8;i++){
            c.save();
            c.rotate(i*1.24+.13*angle+sin(t*.13+i)*.14);
            const a=t*(.09+i*.013)+angle+i*2.7;
            const x=R*(1+i*.032),y=x*(.66+.27*cos(i+tilt));
            c.strokeStyle='#bcdfff';c.lineWidth=.62;
            for(let k=0;k<9;k++){
                c.globalAlpha=.36-k*.038;
                c.beginPath();c.ellipse(0,0,x,y,0,a-(k+1)*.135,a-k*.135);c.stroke();
            }
            glow(c,x*cos(a),y*sin(a),7,'#beeeff',.94);
            c.restore();
        }
        const sx=sin(tilt+lift*.2),ax=cos(tilt+lift*.2);
        const yaw=angle+t*.088+pan*.21,sy=sin(yaw),ay=cos(yaw);
        c.fillStyle='#d9eeff';
        for(const [x,y,z,b,a] of dust){
            const depth=z*ay-x*sy;
            const scale=R/(1.1-(depth*ax+y*sx)*.31);
            const px=(x*ay+z*sy)*scale,py=(y*ax-depth*sx)*scale;
            const w=.38+b*b*1.32;
            c.globalAlpha=b*(.56+.36*sin(a*15+t*b));
            c.fillRect(px,py,w,w);
        }
        // Bend each bundle around a shared origin. A signal travels along
        // the same cubic as the wire, including its perspective distortion.
        const spin=angle+pan*.29+.15*sin(.33*t)+track*.48;
        for(const [i,{paths,label,tone}] of groups.entries()){
            const active=selected===i;
            let prev;
            c.strokeStyle=tone;
            // Diffuse knot of light where signals collect, strongest on speech.
            const [gx,gy]=anchors[i];
            glow(c,gx*R*.5,gy*R*.5,R*.28,tone,.055+power*.31);
            paths.forEach(({x,y,z,bend,offset,speed,width},j)=>{
                const phase=t*speed+offset;
                const z1=z*cos(spin)-x*sin(spin);
                const depth=1/(1-z1*.28);
                const reach=R*depth*(.94+power*.1+(active?.08:0)+.04*sin(phase));
                const ex=(x*cos(spin)+z*sin(spin)+.06*sin(phase))*reach;
                const ey=(y*ax-z1*sx+.05*cos(phase))*reach;
                const d=max(hypot(ex,ey),.01);
                const u=ex/d*R*.134,v=ey/d*R*.134;
                const drift=bend+.13*sin(phase*1.8);
                const x1=ex*.45+ey*drift,y1=ey*.45-ex*drift;
                const x2=ex*.69-ey*drift,y2=ey*.69+ex*drift;
                if(prev && hypot(ex-prev[0],ey-prev[1])<R*.38){
                    c.lineWidth=.55;c.globalAlpha=.32;
                    c.beginPath();c.moveTo(...prev);c.lineTo(ex,ey);c.stroke();
                }
                prev=[ex,ey];
                c.globalAlpha=min(1,(active?.83:.41)*width+.045+power*.36);
                c.lineWidth=(.26+width*.82)*(1+power*.74);
                c.beginPath();c.moveTo(u,v);c.bezierCurveTo(x1,y1,x2,y2,ex,ey);c.stroke();
                c.fillStyle=tone;c.fillRect(ex-1,ey-1,2,2);
                if(j===0){
                    const limit=mobile?W/2-45:min(W*.255,W/2-245);
                    const left=W/2+max(-limit,min(limit,cx-W/2+ex));
                    const top=max(mobile?125:94,min(cy+ey,H-(mobile?234:201)));
                    if(!label.classList.contains('aim'))label.style.transform='translate(-50%,-50%) translate('+left+'px,'+top+'px)';
                    label.hidden=focus>.25 || magnification>1.4 || Math.abs(ex)<R*.29 && Math.abs(ey)<R*.24 || Math.abs(cos(spin))<.68 || Math.abs(sx)>.45;
                    glow(c,ex,ey,R*.27,tone,active?.74:.29);
                }
                if(width<.38) return;
                const p=phase%1,q=1-p;
                const px=q**3*u+3*q*q*p*x1+3*q*p*p*x2+p**3*ex;
                const py=q**3*v+3*q*q*p*y1+3*q*p*p*y2+p**3*ey;
                glow(c,px,py,5+width*9+power*13,tone,.9);
                c.fillStyle='#fff';c.fillRect(px-1,py-1,2,2);
            });
        }
        const size=R*(.177+.008*sin(t*1.6)+power*.033+focus*.012);
        c.scale(size,size);
        core(c,t,.09+.095*sin(t*.32+angle)+tilt*.28,power,bank+.055*(1+sin(t*.34)));
        c.restore();
    }
    function tick(now){
        if(now-last>32){
            t+=min(.065,(now-last)/1000);last=now;
            pan+=(dx-pan)*.075;lift+=(dy-lift)*.075;
            focus+=((selected>=0?1:0)-focus)*.11;
            track+=((selected>=0?-anchors[selected][0]:0)-track)*.09;
            bank+=((hold?min(.62,Math.abs(tilt)*.4+.18):0)-bank)*.09;
            magnification+=(zoom*(1+focus*.12)-magnification)*.13;
            pulse*=.91;
            paint();
        }
        raf=requestAnimationFrame(tick);
    }
    host.onpointerdown=e=>{
        if(e.target!==canvas)return;
        canvas.setPointerCapture(e.pointerId);
        hold=[e.clientX,e.clientY,angle,tilt,dragX,dragY];pulse=1;
    };
    host.onpointermove=e=>{
        dx=e.clientX/W*2-1;dy=e.clientY/H*2-1;
        if(!hold)return;
        angle=hold[2]+(e.clientX-hold[0])/140;
        tilt=max(-1,min(1,hold[3]+(e.clientY-hold[1])/180));
        dragX=max(-W*.26,min(W*.26,hold[4]+(e.clientX-hold[0])*.56));
        dragY=max(-H*.14,min(H*.14,hold[5]+(e.clientY-hold[1])*.43));
        if(paused)paint();
    };
    host.onpointerleave=()=>{dx=dy=0};
    canvas.onlostpointercapture=()=>{hold=null};
    new ResizeObserver(layout).observe(host);
    layout();
    return {
        reset,zoom:zoomBy,
        envelope(fn){readLevel=fn},
        pause(value){paused=value;cancelAnimationFrame(raf);if(!paused)raf=requestAnimationFrame(tick)},
        select(i){
            selected=i;pulse=i<0?0:1;
            if(i>=0)reset();
            groups.forEach(({label},j)=>label.classList.toggle('selected',i===j));
            if(paused){focus=i<0?0:1;paint()}
        }
    };
}
