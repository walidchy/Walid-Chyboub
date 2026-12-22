import {makeCore,clusterAngle} from './core.mjs';

const {sin,cos,PI,min,max,hypot,atan2,abs}=Math;
const tau=PI*2;
// One animation loop draws the neural core over a field of slowly drifting motes.
// It stops completely while paused or hidden, and lowers its pixel budget if
// frames are consistently slow.
export function galaxy(host,nodes){
    const canvas=host.querySelector('canvas'),c=canvas.getContext('2d');
    if(!c)return {pause(){},select(){},envelope(){},reset(){},zoom(){}};
    let seed=1921;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    // Consume the seed exactly as the original scene did (disk bake, stars, dust),
    // so the globe and every filament land where they were first designed.
    const skip=n=>{for(let i=0;i<n;i++)rand()};
    skip(1350*5+600*2);
    const stars=Array.from({length:1500},()=>[rand(),rand(),rand()]).map(([x,y,l])=>[x,y,l,(x*977+y*613)%tau]);
    skip(1500*2);
    const core=makeCore(c,rand);
    let W,H,dpr,budget=2,t=0,angle=0,hold,selected=-1,paused=true,raf,last=0;
    let energy=0,readLevel,focus=0,zoom=1,magnification=1,pan=0,lift=0,dx=0,dy=0;
    let boot=0,slow=0,started=0;
    const mobile=()=>W<=920;
    function layout(){
        W=host.clientWidth;H=host.clientHeight;
        dpr=min(budget,devicePixelRatio||1);
        canvas.width=W*dpr;canvas.height=H*dpr;c.setTransform(dpr,0,0,dpr,0,0);
        paint();
    }
    function geometry(){
        const m=mobile();
        const size=(m?min(W*.54,H*.27):min(H*.42,W*.32))*magnification;
        const cx=W/2+pan*W*.008;
        const cy=(m?H*.5-45:H*.445)+lift*H*.008-focus*(m?min(95,H*.109):min(H*.093,88));
        return {size,cx,cy};
    }
    function paint(){
        if(!W)return;
        const state=document.body.dataset.state;
        const target=readLevel?readLevel():state==='speaking'||state==='listening'?.43:0;
        energy+=((target||0)-energy)*.3;
        c.globalCompositeOperation='source-over';
        c.clearRect(0,0,W,H);
        // Background motes drift upward and twinkle, with a little pointer parallax.
        c.fillStyle='#caddff';
        for(const [x,y,l,p] of stars){
            const py=((y-t*.004*(.3+l))%1+1)%1;
            c.globalAlpha=l*(.42+.18*sin(t*(.6+l)+p));
            c.fillRect(x*W-pan*l*6,py*H-lift*l*5,l*1.6,l*1.6);
        }
        c.globalAlpha=1;
        const {size,cx,cy}=geometry();
        core(size,cx,cy,t,angle,selected,energy,boot);
    }
    function tick(now){
        raf=requestAnimationFrame(tick);
        const gap=now-last;
        if(mobile()&&gap<30)return;
        if(last && budget>1 && dpr>1){
            slow=gap>26?slow+1:max(0,slow-2);
            if(slow>90){budget=1;slow=0;layout()}
        }
        const dt=last?min(.05,gap/1000):0;
        last=now;
        t+=dt;
        // The entrance follows wall-clock time so slow devices are not held in it.
        if(boot<1){started||=now;boot=min(1,(now-started)/1800)}
        pan+=(dx-pan)*.06;lift+=(dy-lift)*.06;
        focus+=((selected>=0?1:0)-focus)*.11;
        magnification+=(zoom*(1+focus*.12)-magnification)*.13;
        paint();
    }
    function zoomBy(factor){
        zoom=min(2.2,max(.68,zoom*factor));
        if(paused){magnification=zoom;paint()}
    }
    function reset(){
        angle=0;
        zoomBy(1/zoom);
    }
    canvas.onwheel=e=>{
        if(e.ctrlKey||e.metaKey)return;
        e.preventDefault();
        zoomBy(Math.exp(-e.deltaY*.001));
    };
    canvas.ondblclick=reset;
    // A tap on a cluster opens its topic, matching the buttons in the index.
    function pick(x,y){
        const {size,cx,cy}=geometry();
        const ux=(x-cx)/size,uy=(y-cy)/size;
        const r=hypot(ux,uy);
        if(r<.33||r>1.25)return false;
        const a=atan2(uy/.91,ux);
        let best=-1,gap=.62;
        for(let i=0;i<nodes.length;i++){
            const d=abs(((a-clusterAngle(i,t,angle))%tau+tau+PI)%tau-PI);
            if(d<gap){gap=d;best=i}
        }
        if(best<0)return false;
        nodes[best].click();
        return true;
    }
    host.onpointerdown=e=>{
        if(e.target!==canvas)return;
        canvas.setPointerCapture(e.pointerId);
        hold=[e.clientX,e.clientY,angle,false];
    };
    host.onpointermove=e=>{
        dx=e.clientX/W*2-1;dy=e.clientY/H*2-1;
        if(!hold)return;
        if(!hold[3]&&hypot(e.clientX-hold[0],e.clientY-hold[1])<6)return;
        hold[3]=true;
        angle=hold[2]+(e.clientX-hold[0])/120;
        if(paused)paint();
    };
    host.onpointerup=e=>{
        if(hold&&!hold[3]){
            const box=canvas.getBoundingClientRect();
            pick(e.clientX-box.left,e.clientY-box.top);
        }
    };
    host.onpointerleave=()=>{dx=dy=0};
    canvas.onlostpointercapture=()=>{hold=null};
    new ResizeObserver(layout).observe(host);
    layout();
    return {
        reset,zoom:zoomBy,
        envelope(fn){readLevel=fn},
        pause(value){
            paused=value;cancelAnimationFrame(raf);raf=null;last=0;
            if(paused){
                // Reduced motion and pausing show the finished core without its entrance.
                if(boot<1){boot=1;paint()}
            }else raf=requestAnimationFrame(tick);
        },
        select(i){
            selected=i;
            if(paused){focus=i<0?0:1;magnification=zoom*(1+focus*.12);paint()}
        }
    };
}
