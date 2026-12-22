import {makeCore} from './core.mjs';
import {makeCamera} from './camera.mjs';
import {makeBackdrop,makeDust} from './backdrop.mjs';
import {makeRegions} from './regions.mjs';
import {makeFibers} from './fibers.mjs';
import {tones} from './palette.mjs';
import {makeLabels} from './labels.mjs';

const {min,max,hypot,exp,round}=Math;
// One animation loop renders Orbit's 3D scene: deep space, the topic regions
// and the nucleus.
// It stops completely while paused or hidden, lowers its pixel budget if
// frames are consistently slow, and caps phones at 30 frames per second.
export function galaxy(host,nodes){
    const canvas=host.querySelector('canvas'),c=canvas.getContext('2d');
    if(!c)return {pause(){},select(){},envelope(){},refresh(){},async shutdown(){}};
    let seed=1921;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const cam=makeCamera();
    const backdrop=makeBackdrop(rand);
    const core=makeCore(rand);
    const brain=makeRegions(rand);
    const strands=makeFibers(rand,brain.regions);
    const dust=makeDust(rand);
    let hovered=-1;
    function hover(i){
        if(i===hovered)return;
        hovered=i;
        cam.resting=i>=0;
        canvas.style.cursor=i>=0?'pointer':'';
        if(paused)paint();
    }
    const labels=makeLabels(host,nodes,brain,hover);
    let W=0,H=0,dpr=1,budget=2,t=0,selected=-1,paused=true,raf,last=0;
    let energy=0,readLevel,boot=0,started=0,slow=0,closing=0,closed=null;
    // Pointer parallax, eased toward the pointer position.
    let px=0,py=0,aimX=0,aimY=0;
    // 1 while a topic is open: the scene turns to it and moves aside for the answer.
    let focus=0,nodesHidden=true,reading=0;
    // What the scene reacts to: the voice signal and Orbit's state. Each state
    // weight eases in and out so changes of state blend.
    const fx={energy:0,bands:new Float32Array(3),samples:null,ripples:[],
        signal:false,ringTime:0,fiberTime:0,mood:{listening:0,thinking:0,speaking:0,error:0}};
    let lastLevel=0,lastRipple=-9;
    const mobile=()=>W<=920;
    // Depth passes. The far side is hidden where the nucleus covers it.
    const back={front:false,x:0,y:0,r2:0,shows(x,y,z){return z>0&&(x-this.x)**2+(y-this.y)**2>this.r2}};
    const front={front:true,shows(x,y,z){return z<=0}};
    function layout(){
        W=host.clientWidth;H=host.clientHeight;
        if(!W||!H)return;
        dpr=min(budget,devicePixelRatio||1,Math.sqrt(3400000/(W*H)));
        canvas.width=round(W*dpr);canvas.height=round(H*dpr);
        backdrop.render(W,H,dpr);
        labels.invalidate();
        paint();
    }
    function frame(){
        const m=mobile();
        cam.scale=(m?min(W*.2,H*.115)*(1-focus*.18):min(H*.135,W*.13)*(1+focus*.06));
        // Desktop answers open on the right, phone answers rise from the bottom.
        cam.cx=W/2-(m?0:focus*(1-reading*.75)*min(W*.15,260));
        cam.cy=m?H*(.42-focus*.17):H*.47;
        cam.prepare();
    }
    function paint(dt=0){
        if(!W)return;
        const briefing=document.body.classList.contains('tour');
        reading+=((briefing?1:0)-reading)*(dt?1-exp(-dt*4):1);
        const state=document.body.dataset.state||'standby';
        // Only a real signal moves the scene to the voice. Without one (the
        // browser's speech fallback) speaking shows as a steady glow.
        const level=readLevel?readLevel()||0:state==='speaking'?.14:0;
        fx.signal=!!readLevel;
        const smooth=paused?1:1-exp(-dt*20);
        energy+=(level-energy)*smooth;
        fx.energy=energy;
        const bands=readLevel?.bands?.();
        for(let i=0;i<3;i++)fx.bands[i]+=((bands?bands[i]:level*(1-i*.2))-fx.bands[i])*smooth;
        fx.samples=readLevel?.wave?.()||null;
        for(const key in fx.mood)fx.mood[key]+=((state===key?1:0)-fx.mood[key])*(paused?1:1-exp(-dt*6));
        // Integrate speed. Multiplying elapsed session time by a changing
        // amplitude makes signals jump backwards at the end of every word.
        fx.ringTime+=dt*(1+fx.mood.thinking*2.6+fx.mood.listening*.32);
        fx.fiberTime+=dt*(1.6+max(energy*.7,fx.bands[2])*2.4);
        if(!paused){
            // A sharp rise in loudness is a voice onset: send a ripple outward.
            if(state==='speaking'&&readLevel&&level-lastLevel>.12&&t-lastRipple>.22){fx.ripples.push([t,1,level]);lastRipple=t}
            if(state==='listening'&&readLevel&&t-lastRipple>.9){fx.ripples.push([t,-1,level]);lastRipple=t}
            while(fx.ripples.length&&t-fx.ripples[0][0]>1.2)fx.ripples.shift();
        }
        lastLevel=level;
        c.setTransform(dpr,0,0,dpr,0,0);
        backdrop.draw(c,px,py);
        frame();
        // The entrance: the nucleus ignites, fibres grow out, then regions appear.
        const stage=(from,span)=>{const x=min(1,max(0,(boot-from)/span));return x*x*(3-2*x)};
        const grow=stage(0,.45),reach=stage(.2,.55),appear=stage(.5,.5);
        brain.update(cam,t,selected,hovered,dt,max(energy*.7,fx.bands[1]));
        strands.update(cam,t,energy);
        dust.update(cam,t);
        core.update(cam,t,fx,grow);
        // Draw what lies behind the nucleus, the nucleus, then what is in front.
        const r=core.radius(cam,grow)*.96;
        back.x=front.x=cam.cx;back.y=front.y=cam.cy;back.r2=r*r;
        for(const pass of [back,null,front]){
            if(!pass){core.draw(c,cam,t,energy,grow,fx);continue}
            dust.draw(c,pass,appear,t);
            core.rings(c,pass,fx.ringTime,fx,grow);
            // Consonants quicken the fibre pulses; vowels make neurons fire.
            strands.draw(c,pass,grow,selected,tones,fx.fiberTime,max(energy*.7,fx.bands[2]),reach);
            brain.draw(c,pass,cam,appear,selected);
        }
        if(!briefing)labels.draw(c,labels.place(cam,W,H,performance.now(),appear>.3),tones,appear);
        if(appear<1||nodesHidden){nodesHidden=appear<1;host.style.setProperty('--appear',appear.toFixed(2))}
    }
    function tick(now){
        raf=requestAnimationFrame(tick);
        const gap=now-last;
        if(mobile()&&gap<30)return;
        if(last && budget>1 && dpr>1){
            slow=gap>(mobile()?45:26)?slow+1:max(0,slow-2);
            if(slow>90){budget=1;slow=0;layout()}
        }
        const dt=last?min(.05,gap/1000):0;
        last=now;
        t+=dt;
        // The entrance follows wall-clock time so slow devices are not held in it.
        if(closing){
            boot=max(0,1-(now-closing)/480);
            if(!boot){closed?.();closed=null}
        }else if(boot<1){started||=now;boot=min(1,(now-started)/2200)}
        const ease=1-exp(-dt*3);
        px+=(aimX-px)*ease;py+=(aimY-py)*ease;
        focus+=((selected>=0?1:0)-focus)*ease;
        cam.step(dt);
        paint(dt);
    }
    function zoomBy(factor){
        cam.targetZoom=min(1.8,max(.7,cam.targetZoom*factor));
        if(paused){cam.snap();paint()}
    }
    function reset(){
        cam.release();
        cam.targetZoom=1;
        if(paused){cam.pitch=cam.restPitch;cam.snap();paint()}
    }
    canvas.onwheel=e=>{
        if(e.ctrlKey||e.metaKey)return;
        e.preventDefault();
        zoomBy(exp(-e.deltaY*.001));
    };
    canvas.ondblclick=reset;

    // One pointer turns the scene, two pinch to zoom, and a tap picks a topic.
    const pointers=new Map();
    let drag=null,pinch=0;
    host.onpointerdown=e=>{
        if(e.target!==canvas)return;
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId,[e.clientX,e.clientY]);
        if(pointers.size===1)drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,time:e.timeStamp,moved:false};
        else{drag=null;pinch=spread()}
        cam.holding=true;
    };
    const spread=()=>{const [a,b]=[...pointers.values()];return hypot(a[0]-b[0],a[1]-b[1])||1};
    host.onpointermove=e=>{
        if(W){aimX=-(e.clientX/W*2-1);aimY=-(e.clientY/H*2-1)}
        if(!pointers.has(e.pointerId)){
            if(e.target===canvas&&e.pointerType==='mouse'){
                const box=canvas.getBoundingClientRect();
                hover(regionAt(e.clientX-box.left,e.clientY-box.top));
            }
            return;
        }
        pointers.set(e.pointerId,[e.clientX,e.clientY]);
        if(pointers.size===2){const d=spread();zoomBy(d/pinch);pinch=d;return}
        if(!drag)return;
        if(!drag.moved&&hypot(e.clientX-drag.sx,e.clientY-drag.sy)<6)return;
        drag.moved=true;
        cam.drag(e.clientX-drag.x,e.clientY-drag.y,(e.timeStamp-drag.time)/1000);
        drag.x=e.clientX;drag.y=e.clientY;drag.time=e.timeStamp;
        if(paused){cam.prepare();paint()}
    };
    function release(e){
        if(!pointers.delete(e.pointerId))return;
        if(drag&&!drag.moved&&e.type==='pointerup'){
            const box=canvas.getBoundingClientRect();
            pick(e.clientX-box.left,e.clientY-box.top);
        }
        drag=null;
        if(!pointers.size)cam.holding=false;
    }
    host.onpointerup=release;
    host.onpointercancel=release;
    host.onpointerleave=()=>{aimX=aimY=0;hover(-1)};
    // The region whose heart is nearest the point, if the point is inside it.
    function regionAt(x,y){
        let best=-1,gap=Infinity;
        brain.regions.forEach((r,i)=>{
            const [hx,hy,hk]=r.hub,d=hypot(x-hx,y-hy);
            if(d<cam.scale*cam.zoom*hk*.6&&d<gap){gap=d;best=i}
        });
        return best;
    }
    // A tap on a region opens its topic, like its tag.
    function pick(x,y){
        const i=regionAt(x,y);
        if(i>=0)nodes[i].click();
        return i>=0;
    }

    new ResizeObserver(layout).observe(host);
    layout();
    return {
        refresh(){labels.invalidate();if(paused)paint()},
        envelope(fn){readLevel=fn},
        pause(value){
            paused=value;cancelAnimationFrame(raf);raf=null;last=0;
            if(paused){
                // Reduced motion and pausing show the finished scene without its entrance.
                boot=1;cam.snap();paint();
            }else raf=requestAnimationFrame(tick);
        },
        // Turn the selected region toward the viewer, just left of the nucleus.
        select(i){
            if(i===selected&&!paused)return;
            selected=i;
            if(i>=0){const [x,y,z]=brain.regions[i].dir;cam.face(x,y,z,-.62)}
            else cam.release();
            labels.invalidate();
            // A paused scene repaints once more after the answer panel settles.
            if(paused){focus=i>=0?1:0;cam.snap();paint();requestAnimationFrame(()=>{if(paused){labels.invalidate();paint()}})}
        },
        // Collapse the scene before leaving AI Mode. Paused scenes leave at once.
        shutdown(){
            if(paused||!W)return Promise.resolve();
            return new Promise(done=>{
                closed=done;closing||=performance.now();
                setTimeout(()=>{closed?.();closed=null},700);
            });
        }
    };
}
