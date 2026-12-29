import {makeCore} from './core.mjs';
import {makeCamera,FOCUS_DISTANCE} from './camera.mjs';
import {makeBackdrop,makeDust} from './backdrop.mjs';
import {makeRegions} from './regions.mjs';
import {makeFibers} from './fibers.mjs';
import {tones} from './palette.mjs';
import {makeMarks} from './marks.mjs';
import {makeLabels} from './labels.mjs';
import {makeDirector} from './director.mjs';
import {makeBoot} from './boot.mjs';
import {describeDevice,startTier,makeGovernor,TIERS} from './quality.mjs';
import {MAX_TAPS,TAP_LIFE,tapRadius,tapFade} from './touch.mjs';
import {spring} from './motion.mjs';
import {POINT_RADIUS,pointLevel,pointSprite} from './point.mjs';
import {makeSketch} from './sketch.mjs';
import {drawFireworks,SHELLS,EVERY,RISE} from './fireworks.mjs';

const {min,max,hypot,exp,round}=Math;
// Which renderer draws the scene: WebGL2 where the device renders it in
// hardware, and Canvas 2D otherwise, since a software WebGL renderer is far
// slower than drawing in 2D. ?renderer=webgl insists on WebGL2 even in
// software (development and tests); ?renderer=2d forces Canvas 2D.
function preferred(){
    const asked=new URLSearchParams(location.search).get('renderer');
    return asked==='2d'?'2d':asked==='webgl'?'webgl!':'webgl';
}
// One animation loop renders Orbit's 3D scene: deep space, the topic regions
// and the nucleus. WebGL2 draws it where available; Canvas 2D is the fallback.
// It stops completely while paused or hidden, lowers its pixel budget if
// frames are consistently slow, and caps Canvas 2D on phones at 30 frames per second.
export function galaxy(host,nodes,{projects=[],choose,touch}={}){
    let canvas=host.querySelector('canvas');
    let c=null,stage=null,renderer='2d',context=null;
    const choice=preferred();
    if(choice!=='2d'){
        try{context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,stencil:false,
            powerPreference:'high-performance',failIfMajorPerformanceCaveat:choice==='webgl'})}catch{}
        // Browsers do not always report software rendering as a performance
        // caveat, so the renderer's own name decides too. A software context
        // is released, and a fresh canvas takes Canvas 2D.
        if(context&&choice==='webgl'&&describeDevice(context).software){
            try{context.getExtension('WEBGL_lose_context')?.loseContext()}catch{}
            context=null;
            const fresh=canvas.cloneNode(false);
            canvas.replaceWith(fresh);
            canvas=fresh;
        }
        if(context)renderer='webgl';
    }
    if(renderer==='2d'){
        c=canvas.getContext('2d');
        if(!c)return {pause(){},select(){},envelope(){},refresh(){},imagine(){},stir(){},heart:()=>[0,0],show(){},spread(){},sleep(){},celebrate(){},alarm(){},turn(){},zoom(){},reset(){},async rebirth(){},async shutdown(){},dispose(){},director:null,boot:null};
    }
    host.dataset.renderer=renderer;
    // Quality: ?quality=high|medium|low pins a tier; otherwise it starts from
    // the device and adapts to measured frame times.
    const device=describeDevice(context);
    const pinned=new URLSearchParams(location.search).get('quality');
    const governor=makeGovernor(TIERS.includes(pinned)?pinned:startTier(device),{mobile:device.mobile,fixed:TIERS.includes(pinned)});
    if(renderer==='webgl')host.dataset.quality=governor.tier;
    let seed=1921;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const cam=makeCamera();
    const backdrop=makeBackdrop(rand);
    const core=makeCore(rand);
    const brain=makeRegions(rand);
    const strands=makeFibers(rand,brain.regions);
    const dust=makeDust(rand);
    // What the core draws in Canvas 2D; the WebGL scene has threads for it (gl/mind.mjs).
    const sketch=makeSketch(()=>{if(paused)paint()});
    let hovered=-1;
    function hover(i){
        if(i===hovered)return;
        hovered=i;
        cam.resting=i>=0;
        canvas.style.cursor=i>=0?'pointer':'';
        if(paused)paint();
    }
    const labels=makeLabels(host,nodes,brain,hover);
    // What floats around the core while a topic is open.
    const marks=makeMarks(host,{choose,hold:value=>stage?.mind.hold(value),
        point(i){const n=shown.list.length;stage?.windows.hover(i<n?shown.list[i]??-1:-1);stage?.mind.point(i<n?-1:i-n)}});
    let W=0,H=0,dpr=1,budget=2,t=0,selected=-1,paused=true,raf,last=0;
    let energy=0,readLevel,slow=0,closing=0,closed=null,collapse=1,gone=false;
    // Asleep, the lines are drawn back into the heart; doze is how far. reborn is the way through a
    // self-destruction: the scene falls in as on closing, stays dark, and the entrance plays again.
    let asleep=false,doze=0,reborn=null,festive=-99;
    const falling=()=>closing>0||!!reborn&&!reborn.risen;
    // What the scene does a moment from now: [when, what].
    let plans=[];
    const soon=(delay,act)=>plans.push([t+delay,act]);
    // Pointer parallax, eased toward the pointer position.
    let px=0,py=0,aimX=0,aimY=0;
    // Touch: where a mouse rests over the scene (x, y, presence) and the
    // rings sent by recent taps (x, y, start time, strength).
    const pointer=[0,0,0],taps=[];
    let pointerOver=false;
    // The core stands alone until it is asked. spread() calls the five topics out
    // of it, one after another; out holds how far each has come.
    let called=false,calledAt=0,calls=null;
    const out=new Float32Array(brain.regions.length),flare=new Float32Array(brain.regions.length);
    // Before it gives something out, the core draws in, springs back and sends a
    // ring of light ahead.
    const recoil=spring();
    let burst=-9;
    function gather(force){if(paused||calm)return;recoil.hit(-force);burst=t+.12}
    // An answer brings its pieces out one by one: each at its second of the
    // clock it follows, which is the voice while Orbit speaks. pieces holds how
    // far each has come, fresh how recently it did, latest which came last.
    let cast=null;
    const pieces=new Float32Array(16),fresh=new Float32Array(16);
    let latest=0;
    function emerge(dt){
        const ease=(value,target,rise,fall)=>paused?target:min(1,max(0,value+(target>value?dt/rise:-dt/fall)));
        const [rise,fall]=calm?[.01,.01]:[1.25,.75];
        for(let i=0;i<out.length;i++){
            const due=called&&!falling()&&(paused||calm||(calls?calls.clock()>=calls.at[i]:t-calledAt>i*.16));
            const target=due?1:called&&!falling()?out[i]:0;
            if(due&&!out[i]&&!paused){flare[i]=1;if(!calm)fx.ripples.push([t,1,.5])}
            flare[i]=paused?0:max(0,flare[i]-dt/1.7);
            out[i]=ease(out[i],target,rise,fall);brain.regions[i].out=out[i];
        }
        const now=cast?.clock?cast.clock():Infinity;
        for(let i=0;i<pieces.length;i++){
            const due=selected>=0&&!falling()&&i<(cast?.count||0)&&(paused||now>=(cast.at?.[i]??i*.3));
            if(due&&!pieces[i]&&!paused){fresh[i]=1;latest=i;if(!calm)fx.ripples.push([t,1,.4])}
            pieces[i]=ease(pieces[i],due?1:0,calm?.01:i<view.first?1.25:.9,.35);
            fresh[i]=paused?0:max(0,fresh[i]-dt/1.7);
        }
        if(paused)latest=0;
        view.open=max(...out);
        view.punch=paused||calm?0:recoil.step(dt);view.burst=burst;
    }
    // 1 while a topic is open: the scene turns to it and moves aside for the answer.
    let focus=0,highlight=-1,nodesHidden=true,reading=0,figures=0;
    // What the scene reacts to: the voice signal and Orbit's state. Each state
    // weight eases in and out so changes of state blend.
    // The director keeps Orbit's state; its blended weights are the scene's mood.
    const director=makeDirector();
    const fx={energy:0,bands:new Float32Array(3),samples:null,ripples:[],
        signal:false,ringTime:0,fiberTime:0,mood:director.weights,wake:-1,alarm:-1};
    // The entrance, from darkness to consciousness (boot.mjs). It runs at a
    // brisker pace once it has been seen in this session.
    let repeat=false;
    try{repeat=sessionStorage.getItem('orbit:awake')==='1'}catch{}
    // ?boot=<ms> holds the entrance at one moment, for development and tests.
    const held=new URLSearchParams(location.search).get('boot');
    const entrance=makeBoot({repeat,hold:held!==null&&isFinite(held)?+held:null});
    entrance.on(name=>{
        // As the heart lights, a ring of light runs out from it.
        if(name==='ignition'&&!paused){fx.ripples.push([t,1,.9,'ignition']);burst=t+.1/(entrance.brisk?2:1)}
        if(name==='consciousness'){
            director.booted();
            // The network wakes: a volley of impulses to every cluster.
            if(!paused)fx.wake=t;
            try{sessionStorage.setItem('orbit:awake','1')}catch{}
        }
    });
    // A key or a tap during the entrance plays the rest of it quickly.
    const hurry=()=>entrance.skip(),inputs=['pointerdown','keydown'];
    for(const type of inputs)document.addEventListener(type,hurry,{capture:true,passive:true});
    entrance.on(name=>{if(name==='awake')for(const type of inputs)document.removeEventListener(type,hurry,{capture:true})});
    let lastLevel=0,lastRipple=-9,lastState='';
    // Calm: the visitor prefers reduced motion but chose to play the scene.
    // It breathes shallower, fires less, drifts slower, changes form at once
    // and leaves out tap rings, dust field, sparks and parallax.
    let calm=false;
    const mobile=()=>W<=920;
    // Depth passes. The far side is hidden where the nucleus covers it.
    const back={front:false,x:0,y:0,r2:0,shows(x,y,z){return z>0&&(x-this.x)**2+(y-this.y)**2>this.r2}};
    const front={front:true,shows(x,y,z){return z<=0}};
    // Everything a renderer needs for one frame.
    const view={cam,fx,t:0,dt:0,W:0,H:0,space:1,gather:1,grow:1,reach:1,appear:1,flash:0,fade:1,exposure:1,
        selected:-1,highlight:-1,hovered:-1,focus:0,px:0,py:0,paused:true,pointer,taps,
        out,flare,open:0,punch:0,burst:-9,pieces,fresh,latest:0,first:0,
        tones,lines:null};
    // Topic tags stay hidden until the regions they label have appeared.
    host.style.setProperty('--appear','0');

    // WebGL: load the stage, build its layers and compile them before the
    // first frame. Any failure hands the canvas over to the Canvas 2D renderer.
    if(renderer==='webgl'){
        host.setAttribute('aria-busy','true');
        import('./gl/scene.mjs')
            .then(({createScene})=>createScene(canvas,context,{regions:brain.regions,tones,projects,tier:governor.tier,ratio:sharpness(canvas.clientWidth||1,canvas.clientHeight||1)}))
            .then(ready=>{
                if(renderer!=='webgl'){ready.dispose();return}
                stage=ready;
                present();
                canvas.addEventListener('webglcontextlost',lost);
                entrance.ready();
                layout();
                host.dataset.ready='';
                host.removeAttribute('aria-busy');
                if(!paused&&!raf)raf=requestAnimationFrame(tick);
            },fallback);
    }
    function lost(event){
        event.preventDefault();
        fallback();
    }
    // Replace the WebGL canvas with a fresh one and continue in Canvas 2D.
    function fallback(){
        if(renderer!=='webgl')return;
        canvas.removeEventListener('webglcontextlost',lost);
        try{stage?.dispose()}catch{}
        stage=null;context=null;
        const fresh=canvas.cloneNode(false);
        canvas.replaceWith(fresh);
        canvas=fresh;
        c=canvas.getContext('2d');
        renderer='2d';
        host.dataset.renderer='2d';
        delete host.dataset.quality;
        host.dataset.ready='';
        host.removeAttribute('aria-busy');
        entrance.ready();
        bind();
        layout();
    }

    // Desktops render at up to twice CSS resolution, phones 1.5 times, the low tier once.
    function sharpness(width,height){
        const cap=c?budget:governor.tier==='low'?1:device.mobile?1.5:2;
        return min(cap,devicePixelRatio||1,Math.sqrt(3400000/(width*height)));
    }
    function layout(){
        W=host.clientWidth;H=host.clientHeight;
        if(!W||!H)return;
        dpr=sharpness(W,H);
        if(c){
            canvas.width=round(W*dpr);canvas.height=round(H*dpr);
            backdrop.render(W,H,dpr);
        }else stage?.resize(W,H,dpr);
        labels.invalidate();
        paint();
    }
    // What an answer brings out: windows first, then labels.
    let shown={project:-1,list:[],labels:[],marks:[]},pictured=null;
    function present(){
        if(!stage)return;
        stage.windows.cast(shown.list,shown.project);
        stage.mind.focus(shown);stage.mind.imagine(pictured);
    }
    // How far closing has gone (1 open, 0 closed), eased between two points.
    const closed01=(from,span)=>{const x=min(1,max(0,(collapse-from)/span));return x*x*(3-2*x)};
    function frame(){
        const m=mobile();
        // Closing implodes the network: it falls toward the core, for both
        // renderers, by shrinking the scale the camera projects with.
        cam.implode=max(.025,closed01(.06,.7));
        cam.scale=(m?min(W*.355,H*.17)*(1-focus*(.29-reading*.14)):min(H*.27,W*.168))*cam.implode;
        const tall=W<640&&H>=550;
        cam.wide[0]=tall?.53:1;cam.wide[1]=tall?1.36:1;
        // Desktop answers open on the right, phone answers rise from the bottom. The briefing
        // has no card: the core stands in the middle, and its figures on the left.
        cam.cx=W/2-(m?0:focus*(1-reading)*min(W*.14,250));
        cam.cy=m?H*(.44-focus*(.19-reading*.1)):H*(.47-reading*.017);
        // The room beside the core, for the windows: left until the figures and right until the
        // answer's edge. Where the figures leave too little, the core moves over a little.
        view.left=24+(m?0:figures*(min(250,W*.2)+max(18,W*.02)-8));
        if(!m)cam.cx+=figures*max(0,min(W*.05,cam.scale*2.47+view.left-cam.cx));
        view.room=W*.974-min(400,W*.31)*(1-reading)-16-cam.cx;view.size=stage?.mind.size||1;
        cam.prepare();
    }
    function paint(dt=0){
        if(!W)return;
        const briefing=document.body.classList.contains('told'),ease=dt?1-exp(-dt*4):1;
        // Going back to rest from the middle, it stays in the middle: there is no card to make room for.
        reading+=((briefing?1:selected<0&&focus>.02?reading:0)-reading)*ease;
        figures+=((document.body.classList.contains('tour')?1:0)-figures)*ease;
        const state=director.state;
        // An error's first moment: a coral flare and one shock across the
        // membrane (gl/mood.mjs). Calm and paused scenes only take the tint.
        if(state==='error'&&lastState!=='error'&&!paused&&!calm){fx.alarm=t;fx.ripples.push([t,1,.8,'alarm'])}
        lastState=state;
        // Only a real signal moves the scene to the voice. Without one (the
        // browser's speech fallback) speaking shows as a steady glow.
        const level=readLevel?readLevel()||0:state==='speaking'?.14:0;
        fx.signal=!!readLevel;
        // Envelopes: a fast attack (50 ms) and a slower release (220 ms) for
        // loudness, 40 ms and 200 ms for the bands.
        const follow=(value,target,attack,release)=>value+(target-value)*(paused?1:1-exp(-dt/(target>value?attack:release)));
        energy=follow(energy,level,.05,.22);
        fx.energy=energy;
        // Bands come only from an analyser; a loudness envelope alone leaves them at zero.
        const bands=readLevel?.bands?.();
        fx.measured=!!bands;
        for(let i=0;i<3;i++)fx.bands[i]=follow(fx.bands[i],bands?bands[i]:0,.04,.2);
        fx.samples=readLevel?.wave?.()||null;
        fx.spectrum=readLevel?.spectrum?.()||null;
        director.step(paused?0:dt);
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
        emerge(dt);
        frame();
        // The entrance sets how far each part has formed. Closing reverses it:
        // the regions fade and the fibres retract while the network falls into
        // the core, which shrinks to a point of light that flares and goes out.
        const v=entrance.values;
        const fade=closed01(0,.14);
        doze+=((asleep?1:0)-doze)*(paused||calm?1:1-exp(-dt*(asleep?1.3:3.4)));
        if(!asleep&&doze<.002)doze=0;
        // Asleep, a small knot of light is left at the heart, and it breathes.
        const knot=doze?1-doze*(paused||calm?.86:.86+.025*Math.sin(t*.9)):1;
        const grow=min(v.grow,fade),reach=min(v.reach,closed01(.2,.55),1-doze),appear=min(v.appear,closed01(.5,.5)),grown=min(v.grown,closed01(.1,.75),knot);
        // Deep space dims around the point of light the network leaves behind.
        const point=pointLevel(collapse),lit=v.space*(.4+.6*closed01(0,.5))*(1-.42*doze);
        if(c)draw2d(dt,grow,reach,appear,briefing,lit,point);
        else{
            // While the WebGL scene compiles the tags already take their
            // places, so with reduced motion the topics can be used at once.
            brain.update(cam,t,selected,hovered,dt,max(energy*.7,fx.bands[1]),true);
            view.lines=briefing||!view.open?null:labels.place(cam,W,H,appear>.3);
            if(stage){
                Object.assign(view,{t,dt,W,H,grow,reach,appear,fade,selected,highlight,hovered,focus,reading,px,py,paused,calm,latest,
                    leaving:falling(),closing:1-collapse,asleep:doze,festive:t-festive,point,space:v.space,gather:v.gather,fall:v.fall,grown,flash:max(v.flash,point*.9),exposure:lit});
                stage.render(view);
                marks.place(stage.mind.form===selected&&selected>=0&&!falling()?shown.marks:null,stage.mind.anchors,W,stage.mind.showing,shown.list.length);
            }
        }
        if(appear<1||nodesHidden){nodesHidden=appear<1;host.style.setProperty('--appear',appear.toFixed(2))}
        nodes.forEach((node,i)=>{
            const seen=max(0,out[i]*2-1).toFixed(2);
            if(node.dataset.out!==seen){node.dataset.out=seen;node.style.setProperty('--out',seen)}
        });
    }
    // The original Canvas 2D renderer.
    function draw2d(dt,grow,reach,appear,briefing,space,point){
        c.setTransform(dpr,0,0,dpr,0,0);
        backdrop.draw(c,px,py);
        brain.update(cam,t,selected,hovered,dt,max(energy*.7,fx.bands[1]));
        strands.update(cam,t,energy);
        dust.update(cam,t);
        core.update(cam,t,fx,grow);
        // Draw what lies behind the nucleus, the nucleus, then what is in front.
        const r=core.radius(cam,grow)*.96;
        back.x=front.x=cam.coreX;back.y=front.y=cam.coreY;back.r2=r*r;
        for(const pass of [back,null,front]){
            if(!pass){core.draw(c,cam,t,energy,grow*(1-.4*doze),fx);sketch.draw(c,cam,core.radius(cam,grow),dt,energy,paused||calm);continue}
            dust.draw(c,pass,appear,t);
            core.rings(c,pass,fx.ringTime,fx,grow);
            // Consonants quicken the fibre pulses; vowels make neurons fire.
            strands.draw(c,pass,grow,selected,tones,fx.fiberTime,max(energy*.7,fx.bands[2]),reach);
            brain.draw(c,pass,cam,appear,selected);
        }
        // Tap rings, as in the WebGL renderer.
        for(const [x,y,start,strength] of taps){
            const age=t-start;
            if(age<0||age>TAP_LIFE)continue;
            const fade=tapFade(age)*strength;
            c.globalCompositeOperation='lighter';
            for(const [delay,level] of [[0,1],[.14,.4]]){
                if(age<delay)continue;
                c.strokeStyle='rgba(158,206,255,'+(.6*fade*level).toFixed(3)+')';
                c.lineWidth=1.2+(age-delay)*2;
                c.beginPath();c.arc(x,y,tapRadius(age-delay),0,Math.PI*2);c.stroke();
            }
            c.globalCompositeOperation='source-over';
        }
        if(!paused&&!calm)drawFireworks(c,cam,t-festive,W<700);
        // Deep space comes out of darkness at the start of the entrance.
        if(space<1){c.fillStyle='rgba(0,0,0,'+(1-space).toFixed(3)+')';c.fillRect(0,0,W,H)}
        if(point>.004){
            c.globalCompositeOperation='lighter';c.globalAlpha=point;
            c.drawImage(pointSprite(),cam.coreX-POINT_RADIUS,cam.coreY-POINT_RADIUS,POINT_RADIUS*2,POINT_RADIUS*2);
            c.globalAlpha=1;c.globalCompositeOperation='source-over';
        }
        if(!briefing&&view.open)labels.draw(c,labels.place(cam,W,H,appear>.3),tones,appear*max(0,view.open*2-1));
    }
    function tick(now){
        raf=requestAnimationFrame(tick);
        const gap=now-last;
        if(c&&mobile()&&gap<30)return;
        if(stage&&last){
            // The governor watches real frame intervals and moves between tiers.
            const next=governor.frame(gap);
            if(next){stage.setTier(next);host.dataset.quality=next;layout()}
            if(governor.cap30&&gap<30)return;
        }
        if(c&&last&&budget>1&&dpr>1){
            slow=gap>(mobile()?45:26)?slow+1:max(0,slow-2);
            if(slow>90){budget=1;slow=0;layout()}
        }
        const dt=last?min(.05,gap/1000):0;
        // The entrance follows wall-clock time, so slow devices are not held in
        // it; its timeline waits for the WebGL scene's first compiled frame.
        entrance.step(last?min(250,gap):0);
        last=now;
        if(!c&&!stage)return;
        t+=dt;
        while(plans.length&&plans.some(([at])=>at<=t)){const i=plans.findIndex(([at])=>at<=t),[[,act]]=plans.splice(i,1);act()}
        if(closing){
            collapse=max(0,1-(now-closing)/480);
            if(!collapse){closed?.();closed=null}
        }else if(reborn&&!reborn.risen){
            // Fallen in, it stays dark for a breath. Then everything begins again.
            const since=now-reborn.at;
            collapse=max(0,1-since/480);
            if(since>1050){reborn.risen=true;collapse=1;stage?.mind.forget();director.close(false);entrance.replay()}
        }
        const ease=1-exp(-dt*3);
        px+=(aimX-px)*ease;py+=(aimY-py)*ease;
        // Parallax: the camera leans a little toward the pointer.
        cam.ox=calm?0:-px*.1;cam.oy=calm?0:-py*.07;
        pointer[2]+=((pointerOver&&!calm?1:0)-pointer[2])*(1-exp(-dt*4));
        while(taps.length&&t-taps[0][2]>TAP_LIFE)taps.shift();
        focus+=((selected>=0?1:0)-focus)*ease;
        cam.step(dt);
        paint(dt);
    }
    // False when it is as near or as far as it goes.
    function zoomBy(factor){
        const before=cam.targetZoom;
        cam.targetZoom=min(1.8,max(.7,before*factor));
        const moved=Math.abs(cam.targetZoom-before)>.01;
        if(paused){cam.snap();paint()}
        return moved;
    }
    function reset(){
        cam.release();
        cam.targetZoom=1;
        if(paused){cam.pitch=cam.restPitch;cam.snap();paint()}
    }
    // One pointer turns the scene, two pinch to zoom, and a tap picks a topic.
    const pointers=new Map();
    let drag=null,pinch=0;
    function bind(){
        canvas.onwheel=e=>{
            if(e.ctrlKey||e.metaKey)return;
            e.preventDefault();
            zoomBy(exp(-e.deltaY*.001));
        };
        canvas.ondblclick=reset;
    }
    bind();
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
        // A mouse leans the camera and parts the dust; a finger only turns the scene.
        if(W&&e.pointerType!=='touch'){
            aimX=-(e.clientX/W*2-1);aimY=-(e.clientY/H*2-1);
            const box=canvas.getBoundingClientRect();
            pointer[0]=e.clientX-box.left;pointer[1]=e.clientY-box.top;
            pointerOver=e.target===canvas;
        }
        if(!pointers.has(e.pointerId)){
            if(e.target===canvas&&e.pointerType==='mouse'){
                const box=canvas.getBoundingClientRect();
                const x=e.clientX-box.left,y=e.clientY-box.top,front=windowAt(x,y);
                stage?.windows.hover(front);
                hover(front>=0?-1:regionAt(x,y));
                if(front>=0)canvas.style.cursor='pointer';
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
            const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
            // A tap sends a ring out through the scene, then opens a topic if it hit one.
            if(!paused&&!calm){taps.push([x,y,t,1]);if(taps.length>MAX_TAPS)taps.shift()}
            pick(x,y);
        }
        drag=null;
        if(!pointers.size)cam.holding=false;
    }
    host.onpointerup=release;
    host.onpointercancel=release;
    host.onpointerleave=()=>{aimX=aimY=0;pointerOver=false;hover(-1)};
    // Keys, while the scene has focus: the arrows turn and tilt it with the
    // momentum of a drag, + and - zoom, and 0 or Home levels it at full size.
    // Like a drag, they hand the camera to the visitor.
    host.addEventListener('keydown',e=>{
        if(e.target!==canvas||e.altKey||e.ctrlKey||e.metaKey)return;
        const turn={ArrowLeft:-1,ArrowRight:1}[e.key]||0,tilt={ArrowUp:-1,ArrowDown:1}[e.key]||0;
        if(turn||tilt){
            cam.aim=cam.glide=cam.saved=cam.returning=null;
            cam.restPitch=max(-.6,min(.6,cam.restPitch+tilt*.12));
            if(paused){cam.yaw+=turn*.3;cam.pitch=cam.restPitch;cam.prepare();paint()}
            else cam.velocity=max(-3,min(3,cam.velocity+turn*.9));
        }else if(e.key==='+'||e.key==='=')zoomBy(1.15);
        else if(e.key==='-'||e.key==='_')zoomBy(1/1.15);
        else if(e.key==='0'||e.key==='Home')reset();
        else if(e.key==='Enter'||e.key===' ')touch?.();
        else return;
        e.preventDefault();
    });
    // The region whose heart is nearest the point, if the point is inside it.
    function regionAt(x,y){
        let best=-1,gap=Infinity;
        brain.regions.forEach((r,i)=>{
            const [hx,hy,hk]=r.hub,d=hypot(x-hx,y-hy);
            if(r.out>.5&&d<cam.scale*cam.zoom*hk*.36&&d<gap){gap=d;best=i}
        });
        return best;
    }
    // The project window under the point while Projects is open.
    const windowAt=(x,y)=>stage?.windows.pick(x,y,view,stage.camera)??-1;
    // A tap on a window opens its project, and one on a region its topic, like its tag.
    function pick(x,y){
        const front=windowAt(x,y);
        if(front>=0){choose?.(projects[front]);return true}
        const i=regionAt(x,y);
        if(i>=0)nodes[i].click();
        else if(hypot(x-cam.coreX,y-cam.coreY)<core.radius(cam,1)*(stage?.mind.size||1))touch?.();
        else return false;
        return true;
    }

    new ResizeObserver(layout).observe(host);
    // data-ready: the scene is drawing (at once in 2D, after compiling in WebGL).
    if(renderer==='2d'){entrance.ready();host.dataset.ready=''}
    layout();
    return {
        get renderer(){return renderer},
        // Bring out what belongs to an answer: the project it is about, or a list
        // of projects by index, then labels. sign or form is what the core shows,
        // and at holds the second of the clock for each piece, in that order.
        show({project=-1,list=[],labels=[],sign,form,at=null,clock=null}={}){
            shown={project,list,labels,sign,form,marks:[...list.map(i=>({label:projects[i].title,project:projects[i]})),...labels]};
            view.first=project>=0?2:list.length;cast={at,clock,count:view.first+labels.length};
            pieces.fill(paused&&selected>=0?1:0);fresh.fill(0);latest=0;
            present();if(project>=0||list.length||labels.length)gather(1.5);
            if(paused)paint();
        },
        // Call the topics out of the core, or back into it. They come at their
        // second of a clock, if there is one.
        spread(value,timing=null){
            if(called===!!value)return;
            called=!!value;calledAt=t;calls=timing?.at&&timing;labels.invalidate();
            host.classList.toggle('spread',called);
            gather(called?2.1:-.8);
            if(paused)paint();
        },
        // Picture what is being said: {text} or {icon}, and null to let it go. swift: another one follows soon.
        imagine(what,swift=false){pictured=what;stage?.mind.imagine(what,swift);if(c)sketch.imagine(what,swift);if(paused)paint()},
        // A key pressed in the question bar crosses the core like a thought.
        stir(strength=.35){if(!paused&&!calm)fx.ripples.push([t,1,strength])},
        // Where the core stands on the page, in CSS pixels: its centre, or a point this far down its radius.
        heart:(down=0)=>[cam.coreX,cam.coreY+down*core.radius(cam,1)*(stage?.mind.size||1)],
        director,
        boot:entrance,
        level(){return readLevel?.()||0},
        // Draw the lines back into the heart, and let them out again.
        sleep(value){
            if(asleep===!!value)return;
            asleep=!!value;director.rest(asleep);
            if(!paused&&!calm){if(asleep)recoil.hit(.5);else{gather(2.2);fx.wake=t;fx.ripples.push([t,1,.9,'ignition'])}}
            if(paused)paint();
        },
        // Fireworks: a shell leaves the heart every third of a second, and the core feels each of them go.
        celebrate(){
            if(paused||calm)return;
            festive=t;gather(1.8);fx.wake=t;
            for(let i=0;i<SHELLS;i++){soon(i*EVERY,()=>recoil.hit(-.55));soon(i*EVERY+RISE,()=>fx.ripples.push([t,1,.7]))}
        },
        // The flare of an error, without one.
        alarm(){if(!paused&&!calm){fx.alarm=t;fx.ripples.push([t,1,.8,'alarm'])}},
        // Once around, as a drag would do it.
        turn(way=1){cam.aim=cam.glide=cam.saved=cam.returning=null;if(paused){cam.yaw+=way*.5;cam.prepare();paint()}else cam.velocity=way*3},
        zoom:zoomBy,reset,
        // Fall in, go dark and ignite again. Resolves when the interface is back; a scene that keeps still has nothing to destroy.
        rebirth(){
            if(paused||calm||!W||closing||reborn||entrance.phase!=='awake')return Promise.resolve();
            director.close();
            return new Promise(done=>{
                const end=()=>{if(reborn){reborn=null;done()}},off=entrance.on(name=>{if(name==='interface'){off();end()}});
                reborn={at:performance.now(),end};
                // Paused or hidden in the middle of it, the scene is simply whole again.
                setTimeout(()=>{if(reborn&&!reborn.risen){reborn.risen=true;collapse=1;director.close(false);off();end()}},4000);
            });
        },
        arrive(){
            if(paused||calm)return;
            fx.wake=t;
            fx.ripples.push([t,1,.8,'ignition']);
        },
        // Snapshot actual projected neurons for the handoff to the star field.
        departure(){
            brain.update(cam,t,selected,hovered,0,energy);
            const stars=[];
            brain.regions.forEach(({at,n},i)=>{
                for(let j=0;j<n;j++)stars.push([at[j*4]/W,at[j*4+1]/H,tones[i]]);
            });
            const r=core.radius(cam,1);
            for(let j=0;j<580;j++){
                const angle=j*2.4,d=r*Math.sqrt(1-(j/580)**2);
                stars.push([(cam.coreX+d*Math.cos(angle))/W,(cam.coreY+d*Math.sin(angle))/H,j%3?'#5a8fd8':'#82b1f3']);
            }
            return stars;
        },
        refresh(){labels.invalidate();if(paused)paint()},
        calm(value){calm=!!value;cam.drift=calm?.015:.045},
        envelope(fn){readLevel=fn},
        // A real event from the speech engine (a word or sentence boundary)
        // while the system voice speaks: it sends a ripple and impulses out.
        cue(kind){
            if(paused||director.state!=='speaking')return;
            if(kind==='word'||kind==='sentence')fx.ripples.push([t,1,kind==='sentence'?.5:.3]);
        },
        pause(value){
            paused=value;cancelAnimationFrame(raf);raf=null;last=0;
            if(paused){
                // Leaving AI Mode stops here: a closing scene is not repainted.
                if(closing||gone)return;
                // Reduced motion and pausing show the finished scene without its entrance.
                if(reborn){reborn.risen=true;collapse=1;director.close(false);reborn.end()}
                plans=[];entrance.finish();cam.snap();paint();
            }else raf=requestAnimationFrame(tick);
        },
        // Lean toward the selected topic; the core takes its form.
        select(i){
            if(i===selected&&!paused)return;
            selected=i;
            // The last topic stays highlighted while its focus eases out.
            if(i>=0)highlight=i;
            // The camera leans to the topic in 700 to 1200 ms and Orbit is
            // focusing for as long; closing glides back to the visitor's pose.
            // It turns only a little: the core in the middle holds the topic's form.
            if(i>=0){const [x,y]=brain.regions[i].center;director.focus(cam.turn({yaw:-x*.17,pitch:.1+y*.05,distance:FOCUS_DISTANCE}))}
            else{cam.restore();director.focus(0)}
            labels.invalidate();
            // A paused scene repaints once more after the answer panel settles.
            if(paused){focus=i>=0?1:0;cam.snap();paint();requestAnimationFrame(()=>{if(paused){labels.invalidate();paint()}})}
        },
        // Collapse the scene before leaving AI Mode. Paused scenes leave at once.
        shutdown(){
            director.close();
            if(paused||!W)return Promise.resolve();
            return new Promise(done=>{
                closed=done;closing||=performance.now();
                setTimeout(()=>{closed?.();closed=null},700);
            });
        },
        // Release the GPU when AI Mode closes.
        dispose(){
            cancelAnimationFrame(raf);raf=null;paused=true;gone=true;
            canvas.removeEventListener('webglcontextlost',lost);
            try{stage?.dispose()}catch{}
            stage=null;
        }
    };
}
