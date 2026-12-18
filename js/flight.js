// The route uses world-space lanes, independent of screen size and frame rate.
class SignalRun {
    static spacing = 3.25;
    static lanes = [0, -1, 1, 2, -1, -2, 0, 2, -1];

    constructor(projects) {
        this.gates = projects.map((entry,i) => ({
            entry,
            label:entry.querySelector('strong').textContent,
            at:SignalRun.spacing*(i+1),
            lane:.43*SignalRun.lanes[i%SignalRun.lanes.length]
        }));
        this.time = this.position = this.target = this.bank = this.next = this.hits = 0;
    }

    aim(value) {
        this.target = Math.min(1,Math.max(-1,value));
    }

    step(direction) {
        this.aim(.43*Math.max(-2,Math.min(2,Math.round(this.target/.43)+direction)));
    }

    tick(dt) {
        this.time += dt;
        const delta = this.target-this.position;
        this.position += delta*(1-Math.exp(-dt*6.2));
        const roll = Math.min(1,Math.max(-1,delta*2.4));
        this.bank += (roll-this.bank)*(1-Math.exp(-dt*9));
        const gate = this.gates[this.next];
        if (!gate || this.time<gate.at) return;
        gate.hit = Math.abs(this.position-gate.lane)<=.245;
        if (gate.hit) this.hits++;
        this.next++;
        return gate;
    }

    get done() {
        return this.time >= this.gates.at(-1).at+.92;
    }

    draw(ctx,calm) {
        const t = calm ? 0 : this.time;
        flightArt.landscape(ctx,this.time*1.84,this.position,calm);
        for (let i=Math.min(this.gates.length-1,this.next+1);i>=Math.max(0,this.next-1);i--) {
            const gate=this.gates[i];
            flightArt.gate(ctx,gate.lane,this.position,gate.at-this.time,gate.label,t,gate.hit);
        }
        const previous = this.gates[this.next-1];
        const boost = previous?.hit ? Math.max(0,1-(this.time-previous.at)*1.5) : 0;
        flightArt.ship(ctx,this.position,calm ? 0 : this.bank,t,boost);
    }
}

// The flight is optional. The project index and normal navigation stay independent.
(() => {
    const flight=document.querySelector('#flight');
    if (!flight.showModal || !window.createPlanet) return;
    const find=s=>flight.querySelector(s);
    const canvas=find('canvas'), ctx=canvas.getContext('2d');
    const entries=[...document.querySelectorAll('.directory details')];
    const launcher=document.querySelector('#fly');
    const play=find('.fly'), halt=find('.flight-pause');
    const audio=find('.flight-audio');
    const soundtrack=document.querySelector('#sound');
    function syncAudio(){
        audio.hidden=soundtrack.hidden;
        audio.setAttribute('aria-pressed',soundtrack.getAttribute('aria-pressed'));
    }
    audio.onclick=()=>{
        soundtrack.click();
        syncAudio();
    };
    const message=find('.flight-feedback');
    const meter=find('.flight-meter');
    const calm=()=>document.documentElement.classList.contains('paused');
    const marks=entries.map(()=>{
        const item=document.createElement('i');
        meter.append(item);
        return item;
    });
    let run, last, pending, dragStart, feedbackTime;

    function score() {
        marks.forEach((mark,i)=>{
            mark.className=i===run.next?'current':i>run.next?'':run.gates[i].hit?'hit':'miss';
        });
        find('.flight-score').textContent=run.hits+' / '+entries.length+' signals';
    }

    function stateTo(state) {
        flight.dataset.state=state;
        find('.flight-end').hidden=state!=='finished';
        find('.flight-intro').hidden=state==='finished';
        halt.hidden=state!=='playing';
        find('.flight-intro h2').textContent=state==='paused'?'Flight paused':'Signal Run';
        play.firstChild.textContent=state==='paused'?'Resume ':'Start flight ';
        dragStart=null;
        if(state!=='playing') {
            cancelAnimationFrame(pending);
            if(state!=='finished') play.focus({preventScroll:true});
        }
    }

    function draw(now) {
        if (!flight.open || flight.dataset.state!=='playing') return;
        const dt=Math.min(.08,Math.max(0,(now-last)/1000));
        last=now;
        const signal=run.tick(dt);
        if (signal) {
            score();
            if (signal.hit) document.dispatchEvent(new CustomEvent('orbit:planet',{detail:run.next-1}));
            feedbackTime=run.time+1.4;
            message.textContent=signal.label+(signal.hit?' · Captured':' · Missed');
            message.style.color=signal.hit?'#86ffdf':'#ffd0bf';
        }
        if(run.time>feedbackTime) message.textContent='';
        run.draw(ctx,calm());
        if(run.done) finish();
        else pending=requestAnimationFrame(draw);
    }

    function resize() {
        if (!flight.open) return;
        flightArt.resize(canvas);
        run.draw(ctx,calm());
    }
    launcher.hidden=false;
    launcher.onclick=()=>{
        if (document.querySelector('dialog[open]')) return;
        run=new SignalRun(entries);
        syncAudio();
        flight.showModal();
        stateTo('ready');
        resize();
        score();
    };
    play.onclick=()=>{
        if (flight.dataset.state==='playing') return;
        if (!run.time) document.dispatchEvent(new Event('orbit:jump'));
        stateTo('playing');
        halt.focus({preventScroll:true});
        last=performance.now();
        pending=requestAnimationFrame(draw);
    };
    halt.onclick=()=>stateTo('paused');
    find('.flight-exit').onclick=()=>flight.close();
    flight.addEventListener('close',()=>{
        cancelAnimationFrame(pending);
        message.textContent='';
    });
    document.addEventListener('visibilitychange',()=>{
        if (document.hidden && flight.open && flight.dataset.state==='playing') halt.click();
    });
    window.addEventListener('resize',resize);
    flight.addEventListener('keydown',e=>{
        if(e.altKey || e.metaKey || e.ctrlKey) return;
        if(e.code==='KeyP' && !e.repeat) {
            if(flight.dataset.state==='paused') play.click();
            else if(flight.dataset.state==='playing') halt.click();
        }
        if(flight.dataset.state!=='playing') return;
        if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
            e.preventDefault();
            if(!e.repeat) run.step(['ArrowLeft','KeyA'].includes(e.code)?-1:1);
        }
    });
    flight.querySelectorAll('[data-steer]').forEach(button=>{
        button.onclick=()=>run.step(Number(button.dataset.steer));
    });

    function steer(e) {
        if (flight.dataset.state!=='playing') return;
        const span=Math.min(canvas.clientWidth*.39,canvas.clientHeight*.77)*.71;
        if(dragStart && dragStart.id===e.pointerId){
            run.aim(dragStart.position+(e.clientX-dragStart.x)/span);
        } else if(e.pointerType==='mouse'){
            run.aim((e.clientX-canvas.clientWidth/2)/span);
        }
    }
    canvas.onpointerdown=e=>{
        if(!e.isPrimary || flight.dataset.state!=='playing') return;
        canvas.setPointerCapture(e.pointerId);
        dragStart={id:e.pointerId,x:e.clientX,position:run.target};
    };
    canvas.onpointermove=steer;
    canvas.onlostpointercapture=()=>{dragStart=null;};

    function finish() {
        stateTo('finished');
        const title=find('.flight-end h2');
        title.textContent=run.hits===entries.length?'Perfect flight':run.hits+' / '+entries.length+' signals';
        let best=run.hits;
        try {
            best=Math.max(Number(localStorage.getItem('wc-flight-best'))||0,best);
            localStorage.setItem('wc-flight-best',String(best));
        } catch { /* Private browsing may disable storage. */ }
        find('.personal-record').textContent='Best on this device: '+best+' / '+entries.length+' · Open any project below';
        const grid=find('.signals');
        grid.replaceChildren();
        run.gates.forEach(gate=>{
            const card=document.createElement('button');
            const cover=gate.entry.querySelector('img').cloneNode();
            cover.alt='';
            const title=document.createElement('strong');
            title.textContent=gate.label;
            const mark=document.createElement('span');
            mark.textContent=gate.hit?'✓':'↗';
            mark.setAttribute('aria-label',gate.hit?'Captured':'Missed');
            card.classList.toggle('captured',gate.hit);
            card.append(cover,title,mark);
            card.onclick=()=>gate.entry.querySelector('summary').click();
            grid.append(card);
        });
        find('.flight-end').scrollTop=0;
        title.focus({preventScroll:true});
    }

    find('.restart').onclick=()=>{
        run=new SignalRun(entries);
        score();
        message.textContent='';
        play.click();
    };
})();
