(() => {
    const flight=document.querySelector('#flight');
    if (!flight.showModal || !window.createPlanet) return;
    const find=s=>flight.querySelector(s);
    const canvas=find('canvas'), ctx=canvas.getContext('2d');
    const launcher=document.querySelector('#fly');
    const play=find('.fly'), halt=find('.flight-pause'), burn=find('.burn');
    const audio=find('.flight-audio'), soundtrack=document.querySelector('#sound');
    const calm=()=>document.documentElement.classList.contains('paused');
    const labels={
        pickup:'Crew pickup', safe:'Docking course', lost:'Black hole ahead',
        late:'Too late to dock', adrift:'Outside chart'
    };
    let run,path,index,frameId,last,clock,elapsed,previous,nextMission;
    const mode=()=>flight.dataset.state;
    function syncAudio(){
        audio.hidden=soundtrack.hidden;
        audio.setAttribute('aria-pressed',soundtrack.getAttribute('aria-pressed'));
    }
    audio.onclick=()=>{ soundtrack.click(); syncAudio(); };
    function paint() {
        flightArt.draw(ctx,run,path,index,calm()?0:clock);
    }
    function resize() {
        if(!flight.open) return;
        flightArt.resize(canvas,mode()==='ready');
        paint();
    }
    function schedule() {
        if(!frameId && flight.open && mode()!=='paused' && mode()!=='finished' &&
           (!calm() || mode()==='moving')) frameId=requestAnimationFrame(draw);
    }
    function stateTo(state) {
        flight.dataset.state=state;
        const paused=state==='paused';
        find('.flight-end').hidden=state!=='finished';
        find('.flight-intro').hidden=!paused && state!=='ready';
        find('.flight-intro h2').textContent=paused?'Mission paused':'Last Light';
        play.textContent=paused?'Resume ↗':'Start rescue ↗';
        halt.hidden=!['aim','moving'].includes(state);
        burn.disabled=state!=='aim';
        burn.textContent=state==='moving'?'In flight':'Launch ↗';
        if(paused || state==='ready') play.focus({preventScroll:true});
        if(state==='aim') burn.focus({preventScroll:true});
        if(state==='moving') canvas.focus({preventScroll:true});
        cancelAnimationFrame(frameId);
        frameId=0;
        last=performance.now();
        schedule();
    }
    function preview() {
        path=run.plot();
        index=elapsed=0;
        const end=path.at(-1);
        const crew=run.route.pods.length-run.pods.length;
        find('.crew').textContent=crew+' / '+run.route.pods.length;
        find('.deadline').textContent=(run.route.hours-run.time).toFixed(1)+' h';
        find('.flight-feedback').textContent=run.pods.length?
            (crew?'Reach the second capsule.':'Reach the amber crew capsule.'):'Crew aboard. Dock at the station.';
        const course=find('.course');
        course.textContent=(labels[end.event] || 'Free flight')+' · '+(end.time-run.time).toFixed(1)+' h';
        course.classList.toggle('danger',['lost','late','adrift'].includes(end.event));
        paint();
    }
    function start(i) {
        run=new Rescue(i);
        find('.mission-name').textContent='0'+(i+1)+' / '+run.route.name;
        stateTo('aim');
        flightArt.resize(canvas,false);
        preview();
    }
    function finish(event) {
        const success=event==='safe';
        const final=success && run.index===Rescue.routes.length-1;
        nextMission=final?0:run.index+Number(success);
        stateTo('finished');
        const title=find('.flight-end h2');
        const failures={
            lost:['Signal lost','The black hole caught your ship. Aim wider and leave room for gravity to bend your flight.'],
            adrift:['Off course','Stay within the square chart. Aim closer to your ship for a shorter flight.'],
            late:['Station departed','The station jumped without you. Passing close to the black hole costs extra hours.']
        };
        find('.flight-end .eyebrow').textContent=success?'Docking confirmed':'Rescue interrupted';
        title.textContent=final?'Everyone is home':success?'Crew safe':failures[event][0];
        find('.personal-record').textContent=success?
            (final?'All four crew rescued. ':'')+run.burns+' launches · '+(run.route.hours-run.time).toFixed(1)+' hours to spare.':
            failures[event][1];
        find('.restart').textContent=final?'Play again ↻':success?'Next mission ↗':'Retry mission ↻';
        title.focus({preventScroll:true});
    }
    function draw(now) {
        frameId=0;
        if(!flight.open) return;
        const dt=Math.min(.08,Math.max(0,(now-last)/1000));
        last=now;
        clock+=dt;
        if(mode()==='moving') {
            elapsed+=dt;
            index=Math.min(path.length-1,Math.floor(elapsed*(calm()?230:85)));
            find('.deadline').textContent=Math.max(0,run.route.hours-path[index].time).toFixed(1)+' h';
            if(index===path.length-1) {
                paint();
                const end=path[index];
                run.arrive(end);
                if(end.event==='pickup' || end.event==='safe') {
                    document.dispatchEvent(new CustomEvent('orbit:planet',{detail:end.event==='safe'?9:5}));
                }
                if(end.event && end.event!=='pickup') return finish(end.event);
                stateTo('aim');
                preview();
            }
        }
        paint();
        schedule();
    }
    function aim(x,y) {
        if(mode()!=='aim') return;
        run.aim=[x,y].map(n=>Math.max(-.08,Math.min(1.08,n)));
        preview();
    }
    function pointer(e) {
        const rect=canvas.getBoundingClientRect();
        aim(...flightArt.aim(e.clientX-rect.left,e.clientY-rect.top));
    }
    canvas.onpointerdown=e=>{
        if(!e.isPrimary || mode()!=='aim') return;
        canvas.setPointerCapture(e.pointerId);
        pointer(e);
    };
    canvas.onpointermove=e=>{ if(canvas.hasPointerCapture(e.pointerId)) pointer(e); };
    launcher.hidden=false;
    launcher.onclick=()=>{
        if(document.querySelector('dialog[open]')) return;
        clock=0;
        syncAudio();
        flight.showModal();
        stateTo('ready');
        resize();
    };
    play.onclick=()=>{
        if(mode()==='paused') return stateTo(previous);
        start(0);
    };
    burn.onclick=()=>{
        if(mode()!=='aim') return;
        document.dispatchEvent(new Event('orbit:jump'));
        stateTo('moving');
    };
    halt.onclick=()=>{
        if(!['aim','moving'].includes(mode())) return;
        previous=mode();
        stateTo('paused');
    };
    find('.restart').onclick=()=>start(nextMission);
    find('.flight-exit').onclick=()=>flight.close();
    flight.addEventListener('close',()=>{
        cancelAnimationFrame(frameId);
        frameId=0;
        if(location.hash==='#rescue') history.replaceState(null,'',location.pathname+location.search);
    });
    function openFromLink() {
        if(location.hash==='#rescue') launcher.click();
    }
    window.addEventListener('hashchange',openFromLink);
    openFromLink();
    window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',()=>{
        if(document.hidden && flight.open) halt.click();
    });
    flight.addEventListener('keydown',e=>{
        if(e.altKey || e.metaKey || e.ctrlKey) return;
        if(e.code==='KeyP' && !e.repeat) {
            if(mode()==='paused') play.click();
            else halt.click();
        }
        if(mode()==='moving' && e.code==='Space') e.preventDefault();
        if(mode()!=='aim') return;
        if(e.code==='Space' && (e.target===burn || e.target===canvas)) {
            e.preventDefault();
            if(!e.repeat) burn.click();
        }
        const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
        const vector=directions[e.code];
        if(vector) {
            e.preventDefault();
            burn.focus({preventScroll:true});
            const step=e.shiftKey ? .01 : .04;
            aim(run.aim[0]+vector[0]*step,run.aim[1]+vector[1]*step);
        }
    });
})();
