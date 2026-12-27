import {planetButton} from './map.js';
import {deepSky,loadGalaxy} from './space/support.mjs';
// The homepage and Orbit share a chart controller. The scene is loaded only
// once the visitor asks to fly. No renderer is needed for the project links.
export function mountAtlas(map, projects, {viewer, paused, level, arrive, onAction, onClose}){
    const get = s => map.querySelector(s);
    const stage=get('#system'), info=get('.coordinates'), notes=get('.field-notes');
    const select=get('.technology'), inspect=get('.inspect'), launch=get('.launch'), horizon=get('.horizon');
    const hint=get('.map-guide span'), thumbnail=get('.destination img');
    const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
    const state={angle:-2.57,tilt:1,selected:0,time:0,flight:0,zoom:1,focus:0,hole:0,
        spin:0,latitude:0,hover:-1,entrance:0,transit:0,quality:1,matching:null,voice:0};
    let chart,loading,trigger,raf,last=0,departure=0,opening=0,trip=0,transfer=null;
    let drag,speed=0,lastDrag=0,follow=true,view='system',slow=0,visits=0,blocked=false;
    // The 3D galaxy, when this screen can draw it. It has its own controls and
    // answers the same commands as the chart, which takes over if it cannot run.
    let deep=null,capable=null;
    const seen=new Set();
    const pointers=new Map();
    const all=projects.map((_,i)=>i);
    const filters=new Map([['',all],['AI & ML',all.filter(i=>projects[i].types.includes('ai'))]]);
    for(const tech of [...new Set(projects.flatMap(p=>p.stack))].sort()){
        filters.set(tech,all.filter(i=>projects[i].stack.includes(tech)));
    }
    for(const [key,items] of filters){
        select.add(new Option(key ? key+' · '+items.length : 'Connections',key));
    }
    get('#map-total').textContent=projects.length;
    let buttons;
    function makeButton(p,i){
        const b=get('.worlds').children[i]||planetButton(p,i);
        b.onpointerenter=()=>{state.hover=i;update()};
        b.onpointerleave=()=>{if(state.hover===i)state.hover=-1;update()};
        b.onclick=()=>choose(i);
        b.ondblclick=()=>choose(i,'planet');
        if(!b.parentElement)get('.worlds').append(b);
        return b;
    }
    const current=()=>projects[state.selected];
    const route=()=>filters.get(select.value);
    const describe=()=>deep?
        {view:deep.view(),project:projects[deep.selected],filter:deep.tech,indices:filters.get(deep.tech)}:
        {view,project:current(),filter:select.value,indices:route()};
    function filter(key){
        select.value=filters.has(key)?key:'';
        state.matching=select.value?route():null;
        buttons.forEach((b,i)=>b.classList.toggle('dim',!!state.matching&&!state.matching.includes(i)));
    }
    function present(){
        const p=current(),hole=view==='hole',close=view!=='system';
        map.dataset.view=view;
        buttons.forEach((b,i)=>{
            b.setAttribute('aria-pressed',i===state.selected?'true':'false');
            b.tabIndex=close?-1:0;
        });
        thumbnail.hidden=hole;
        if(!hole)thumbnail.src=p.preview;
        info.querySelector('span').textContent=hole?'Central singularity':
            String(state.selected+1).padStart(2,'0')+' / '+p.topic;
        info.querySelector('h3').textContent=hole?'Event horizon':p.name;
        info.querySelector('p').textContent=hole?'Accretion disk · Photon ring · Gravitational lensing':p.stack.slice(0,4).join(' · ');
        hint.textContent=blocked?'Browse projects with the arrows':close?'Drag to rotate · Scroll or pinch to zoom':
            select.value?select.value+' · '+route().length+' matching '+(route().length===1?'world':'worlds'):'Drag to rotate · Select a planet';
        inspect.textContent=close?'Back to map':'Inspect planet';
        launch.hidden=hole;
        notes.hidden=!close;
        if(close){
            notes.querySelector('small').textContent=hole?'Gravity / Light':'Project '+String(state.selected+1).padStart(2,'0')+' / '+p.topic;
            notes.querySelector('h3').textContent=hole?'Event horizon':p.name;
            notes.querySelector('p').textContent=hole?'Gravity bends light around the shadow. Hot gas moving toward you makes one side of the disk brighter.':p.summary;
            const links=notes.querySelector('div');
            links.replaceChildren();
            if(!hole)for(const [label,href] of [['Case study',p.href],['GitHub',p.github],['Live demo',p.live]]){
                if(!href)continue;
                const a=document.createElement('a');
                a.href=href;a.textContent=label;a.target='_blank';a.rel='noopener';
                links.append(a);
            }
        }
    }
    function choose(i,mode='system',notify=true,reason='select'){
        if(deep){
            if(mode==='planet')deep.visit(i);
            else if(mode==='hole')deep.gaze(false);
            else deep.home();
            if(notify)onAction?.(describe(),reason);
            return;
        }
        if(departure)return;
        if(state.matching&&!state.matching.includes(i))filter('');
        const changed=i!==state.selected && view==='planet' && mode==='planet';
        if(changed&&!paused()&&chart){
            trip=performance.now();
            transfer={from:state.selected,to:i};
        }else{trip=0;transfer=null}
        state.selected=i;
        view=mode;
        speed=0;follow=mode!=='hole';
        state.zoom=1;state.spin=0;state.latitude=0;state.hover=-1;
        if(notify && !state.neurons)opening=0;
        present();
        if(mode!=='system' && stage.contains(document.activeElement))inspect.focus({preventScroll:true});
        update();
        if(notify)onAction?.(describe(),reason);
    }
    function step(delta,notify=true){
        if(deep){
            deep.step(delta,false);
            if(notify)onAction?.(describe(),'select');
            return;
        }
        const ids=route();
        choose(ids[(ids.indexOf(state.selected)+delta+ids.length)%ids.length],view==='planet'?'planet':'system',notify);
    }
    function setFilter(key,notify=true){
        if(deep){
            deep.setTech(key,false);deep.home();
            if(notify)onAction?.(describe(),'filter');
            return;
        }
        filter(key);
        choose(route()[0],'system',notify,'filter');
    }
    function reset(){
        if(deep){deep.setTech('',false);return choose(deep.selected)}
        filter('');state.tilt=1;
        choose(state.selected);
    }
    select.onchange=()=>setFilter(select.value);
    get('.map-reset').onclick=reset;
    get('.backward').onclick=()=>step(-1);
    get('.forward').onclick=()=>step(1);
    inspect.onclick=()=>choose(state.selected,view==='system'?'planet':'system');
    horizon.onclick=()=>choose(state.selected,'hole');
    horizon.onpointerenter=()=>{state.hover=-2;update()};
    horizon.onpointerleave=()=>{state.hover=-1;update()};
    function update(){
        if(deep)return deep.wake();
        if(chart && !raf && map.open && !viewer?.open && !document.hidden && !document.querySelector('#consent[open]'))raf=requestAnimationFrame(draw);
    }
    function draw(now){
        raf=null;
        if(!map.open||viewer?.open||document.hidden||document.querySelector('#consent[open]'))return;
        const still=paused(),ms=last?now-last:0;
        if(!still&&last&&!drag&&ms<(stage.clientWidth<650?29:13))return update();
        const dt=Math.min(.064,ms/1000);
        last=now;
        // Start the dissolve only once the first frame can actually be painted.
        const reveal=map.classList.contains('boarding');
        if(reveal)opening=now;
        if(still){opening=trip=0;transfer=null}
        if(!still&&ms>47)slow++;else slow=Math.max(0,slow-1);
        if(slow>18&&state.quality>.55){state.quality-=.23;slow=0;chart.resize(state.quality)}
        const ease=still?1:1-Math.exp(-dt*5);
        if(!still)state.time+=dt;
        if(!drag&&!departure){
            if(Math.abs(speed)>.005 && !still){
                state.angle+=speed*dt;speed*=Math.exp(-dt*4.5);
            }else if(follow){
                const diff=chart.front(state.selected,state.time)-state.angle;
                state.angle+=Math.atan2(Math.sin(diff),Math.cos(diff))*(still?1:1-Math.exp(-dt*2.8));
            }
        }
        const loudness=still?0:level?.()||0;
        state.voice=still?0:state.voice+(loudness-state.voice)*(1-Math.exp(-dt*(loudness>state.voice?18:6)));
        state.focus+=(Number(view==='planet')-state.focus)*ease;
        state.hole+=(Number(view==='hole')-state.hole)*ease;
        state.entrance=opening?clamp((now-opening)/(visits>1?760:2100),0,1):1;
        if(state.entrance===1){opening=0;state.neurons=null}
        const t=trip?clamp((now-trip)/1500,0,1):1;
        state.transit=Math.sin(t*Math.PI);
        state.transfer=transfer;
        state.progress=t*t*(3-2*t);
        if(t===1){trip=0;transfer=null;state.transit=0}
        if(departure){
            const progress=still?1:clamp((now-departure)/760,0,1);
            state.flight=progress*progress*(3-2*progress);
            if(progress>=1)return land();
        }
        chart.render(state);
        if(reveal)map.classList.remove('boarding');
        if(!still)update();
    }
    function resize(){
        if(!chart||!map.open)return;
        chart.resize(state.quality);update();
    }
    const observer=new ResizeObserver(resize);
    const pinch=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
    let span;
    function zoom(factor){
        opening=0;
        state.zoom=clamp(state.zoom*factor,.68,view==='system'?1.6:1.85);
        update();
    }
    stage.onwheel=e=>{
        if(e.ctrlKey||e.metaKey)return;
        e.preventDefault();zoom(Math.exp(-e.deltaY*.001));
    };
    stage.ondblclick=e=>{if(e.target===stage||e.target.tagName==='CANVAS')reset()};
    stage.onpointerdown=e=>{
        if(e.button!==0||departure)return;
        opening=0;speed=0;
        pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(pointers.size>1){
            drag=null;span=pinch();stage.setPointerCapture(e.pointerId);
        }else drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,moved:false};
    };
    stage.onpointermove=e=>{
        if(!pointers.has(e.pointerId))return;
        pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(pointers.size>=2){
            const distance=pinch();
            if(span>0)zoom(distance/span);
            span=distance;return;
        }
        if(drag?.id!==e.pointerId)return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(!drag.moved&&Math.hypot(dx,dy)<5)return;
        if(!drag.moved){
            follow=false;trip=0;transfer=null;drag.moved=true;
            stage.setPointerCapture(e.pointerId);
            stage.classList.add('dragging');
        }
        const turn=dx*5/stage.clientWidth;
        if(view==='planet'){
            state.spin+=turn;state.latitude=clamp(state.latitude+dy*3/stage.clientHeight,-1.4,1.4);
        }else{
            speed=clamp(turn*1000/Math.max(12,e.timeStamp-drag.time),-4,4);
            state.angle+=turn;state.tilt=clamp(state.tilt+dy/stage.clientHeight,.54,1.22);
        }
        Object.assign(drag,{x:e.clientX,y:e.clientY,time:e.timeStamp});update();
    };
    function release(e){
        if(!pointers.delete(e.pointerId))return;
        if(!drag||e.timeStamp-drag.time>90||paused())speed=0;
        lastDrag=(!drag||drag.moved)?performance.now():0;
        drag=null;stage.classList.remove('dragging');update();
    }
    stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=release;
    window.addEventListener('pointerup',release);
    stage.addEventListener('click',e=>{
        if(lastDrag&&performance.now()-lastDrag<180&&e.detail)e.stopPropagation();
    },true);
    map.addEventListener('keydown',e=>{
        if(deep||viewer?.open||e.target.closest('input,select,textarea')||e.ctrlKey||e.metaKey)return;
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
            if(view==='hole'){state.angle+=e.key==='ArrowRight'?.25:-.25;update()}
            else step(e.key==='ArrowRight'?1:-1);
        }else if(e.key==='+'||e.key==='=')zoom(1.17);
        else if(e.key==='-')zoom(1/1.17);
        else if(e.key==='0')reset();
        else return;
        e.preventDefault();
    });
    map.addEventListener('cancel',e=>{
        if(deep){
            if(deep.mode!=='map'){e.preventDefault();deep.home();onAction?.(describe(),'home')}
        }else if(view!=='system'){e.preventDefault();choose(state.selected)}
    });
    function open(index=state.selected,neurons=null){
        state.neurons=neurons;
        map.classList.toggle('boarding',!!neurons);
        trigger=viewer?null:document.activeElement;
        buttons??=projects.map(makeButton);
        if(!map.open)map.showModal();
        filter('');choose(index,'system',false);
        visits++;state.quality=1;
        capable??=deepSky();
        if(capable)openGalaxy();else openChart();
    }
    function openChart(){
        if(chart){opening=performance.now();resize();return}
        stage.setAttribute('aria-busy','true');
        const token=loading={};
        import('./planets.js').then(({createChart})=>{
            if(!map.open||loading!==token)return;
            chart=createChart(get('canvas'),buttons,horizon,update);
            get('.worlds').hidden=horizon.hidden=blocked=false;
            opening=performance.now();
            present();resize();
        }).catch(()=>{
            if(loading!==token)return;
            map.classList.remove('boarding');
            get('.worlds').hidden=horizon.hidden=blocked=true;
            present();
        }).finally(()=>{if(loading===token)stage.removeAttribute('aria-busy')});
    }
    const exit=get('.map-close'),headline=exit.parentElement;
    function openGalaxy(){
        const token=loading={};
        map.classList.add('galaxy');
        loadGalaxy().then(createGalaxy=>{
            if(!map.open||loading!==token)return;
            const signals=new AbortController();
            const scene=createGalaxy({
                map,projects,filters,seen,viewer,paused,level,signal:signals.signal,
                neurons:state.neurons,start:state.selected,guided:map.classList.contains('guided'),
                arrive:(p,i)=>arrive(p,i),
                notify:reason=>onAction?.(describe(),reason),
                drawn:()=>map.classList.remove('boarding'),
                lost:flat
            });
            // Commands given while the scene was loading.
            const wanted=view;
            deep=scene;dispose=()=>{signals.abort();scene.dispose();if(window.__starMap===scene)delete window.__starMap};
            // Development and tests: ?mapInspect exposes the scene as window.__starMap.
            if(new URLSearchParams(location.search).has('mapInspect'))window.__starMap=scene;
            const focused=document.activeElement===exit;
            map.querySelector('.deep [data-ui=exit]').append(exit);
            if(focused||document.activeElement===document.body)exit.focus({preventScroll:true});
            if(select.value)deep.setTech(select.value,false);
            if(wanted==='planet')deep.visit(state.selected);
            else if(wanted==='hole')deep.gaze(false);
        }).catch(error=>{
            if(loading!==token)return;
            console.warn('Star Map opens as a 2D chart',error);
            flat();
        });
    }
    let dispose=null;
    function clearGalaxy(){
        const focused=document.activeElement===exit;
        headline.append(exit);
        if(focused)exit.focus({preventScroll:true});
        dispose?.();dispose=deep=null;
        map.querySelector('.deep')?.remove();
        map.classList.remove('galaxy');
    }
    // The GPU refused or lost the scene: carry on with the chart.
    function flat(){
        const seenAt=deep&&describe();
        capable=false;clearGalaxy();
        if(!map.open)return;
        if(seenAt){filter(seenAt.filter);choose(projects.indexOf(seenAt.project),seenAt.view,false)}
        openChart();
    }
    function resetFlight(){
        departure=0;state.flight=0;map.classList.remove('in-flight');
    }
    function land(){
        resetFlight();chart?.render(state);arrive(current(),state.selected);
    }
    launch.onclick=()=>{
        if(deep)return deep.launch();
        if(departure)return;
        if(paused()||!chart)return land();
        speed=0;departure=performance.now();map.classList.add('in-flight');update();
    };
    get('.map-close').onclick=()=>map.close();
    map.addEventListener('close',()=>{
        if(map.open)return;
        resetFlight();
        map.classList.remove('boarding');
        if(deep||map.classList.contains('galaxy'))clearGalaxy();
        state.voice=state.focus=state.hole=state.transit=state.time=0;state.neurons=null;
        transfer=null;loading=null;
        stage.removeAttribute('aria-busy');
        cancelAnimationFrame(raf);raf=null;last=0;
        pointers.clear();drag=null;speed=0;
        stage.classList.remove('dragging');
        chart?.release?.();
        onClose?.();
        trigger?.focus({preventScroll:true});
    });
    observer.observe(stage);
    viewer?.addEventListener('close',update);
    document.addEventListener('visibilitychange',()=>{last=0;update()});
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',update);
    // Orbit presents a world: its facts at their seconds of a clock. Only the 3D map shows them beside it.
    const tell=(facts,times)=>deep?.tell(facts,times);
    // Where what Orbit is talking about stands on the page, or null.
    function heart(){
        if(deep)return deep.heart();
        const box=(view==='planet'?stage:view==='hole'?horizon:buttons?.[state.selected])?.getBoundingClientRect();
        return box?.width?[box.left+box.width/2,box.top+box.height/2]:null;
    }
    return {open,describe,update,reset,filters,select:choose,setFilter,step,tell,heart};
}
