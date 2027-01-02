import {requestsFlight,prepareFlight,recording} from './expedition.mjs';
import levels from './levels.mjs';
import cues from './cues.mjs';
import {slug,duration,moments,begins} from './words.mjs';
import {makeWriter} from './writer.mjs';
import {tones} from './palette.mjs';
import {prime,analyse,dispose} from './audio.mjs';
import {galaxy} from './sky.mjs';
import {topics,signs,windows,technologies,others,briefing,greetings,overview,opening,counts,captions,projects,builds,unknown,lost,index} from './knowledge.mjs';
import {localize,arabicVoice,darijaRequest} from './darija.mjs';
import {understand,prepare,language,suggest} from './understand.mjs';
import {time,date,coin,dice,pick,choice,named,byTitle} from './live.mjs';
import {readName} from './requests.mjs';
import {guessing,quizzing,riddling,showing,guarding,knocking} from './games.mjs';
import {join,loose,source} from './joined.mjs';
import {makeHint} from './hint.mjs';
const el=id=>document.getElementById(id);
el('project-count').textContent=counts.projects;
el('intern-count').textContent=counts.internships;
const consent=el('consent');
// What the status line says while nothing is asked.
const REST='Ask me anything about Walid';

// There is no menu. The question bar suggests what to ask, one example at a time.
const DARIJA_HINTS=['شكون هو وليد؟','وريني المشاريع','شنو هو نيكسوس؟','فين قرا وليد؟','شنو كيعرف يدير؟','كيفاش نتواصل مع وليد؟'];
// With a project on show the questions are about that one.
const DARIJA_NEXT=['كيفاش تصايب؟','شنو كان صعيب؟','شنو ناقصو؟'],darijaHints=item=>item.project>=0?DARIJA_NEXT:DARIJA_HINTS;
const EXAMPLES=['What has he built?','Does he know Laravel?','Draw a star','How is Sentinel AI built?','What time is it?','Where did he work?','Guess my number','What was hard in AutoSphere?','Tell me a joke','Who is Walid?','Does AMAN use React?','Show me what you can do','How can I reach him?','Surprise me','Show me everything'];
const nav=document.querySelector('nav');
const nodes=topics.map((topic,i)=>{
    const b=document.createElement('button');
    b.textContent=topic.title;
    b.dataset.caption=captions[i];
    b.style.setProperty('--tone',tones[i]);
    nav.append(b);
    b.onclick=()=>answer(topic);
    return b;
});
// Choosing what floats around the core: a window opens its project, or the project's page
// once it is the subject, a technology or a company its answer, and something to say is said.
const scene=galaxy(el('sky'),nodes,{projects:windows,touch:()=>dozing?ask('Wake up'):everything(),
    choose({title,label,icon,about,ask:words}){
        if(words)return ask(words);
        const project=projects.findIndex(p=>p.title===title);
        if(project>=0)return subject===project&&current?.project===project&&!el('panel').hidden?launch(project):answer(projects[project]);
        const item=about||icon&&[...technologies,...others].find(item=>item.title===label);
        if(item)answer(item);
    }});
// The time of day in a greeting, and whether the visitor has been greeted.
let greeted=false;
const dayPart=()=>{const hour=new Date().getHours();return hour<12?0:hour<18?1:2};
// Reduced motion pauses the scene; playing it anyway runs it calmly. A change
// of the system setting applies at once.
const still=matchMedia('(prefers-reduced-motion: reduce)');
let paused=still.matches,flight,preparing;
scene.calm?.(still.matches);
still.addEventListener?.('change',()=>{paused=still.matches;scene.calm?.(still.matches);sync()});
function sync(){
    scene.pause(paused||document.hidden||consent.open||!!flight?.active());
    flight?.update();
    el('motion').textContent=paused?'▷':'II';
    el('motion').setAttribute('aria-label',paused?'Play animation':'Pause animation');
}
sync();
// What Orbit says is written by a point of light that leaves the core, or in the Star Map the
// world on show, and goes back when all is said.
const writer=makeWriter({line:el('status'),light:el('light'),still:()=>paused||still.matches,loud:()=>scene.level?.()||0,
    from:()=>flight?.active()?flight.heart():scene.heart(.8),home(){if(!flight?.active())scene.stir(.45)}});
const hint=makeHint(el('ask'),still);
hint.offer(EXAMPLES);
document.fonts.ready.then(()=>scene.refresh());
el('motion').onclick=()=>{paused=!paused;sync()};
document.addEventListener('visibilitychange',sync);
// The beacon and the scene follow Orbit's state. The guide reports standby,
// listening, thinking, speaking or error; the scene's director adds
// initializing, focusing and closing, and blends between all of them.
const director=scene.director;
function beacon(){
    el('state').textContent=director?director.label:document.body.dataset.state.toUpperCase();
    if(director)document.body.dataset.orbit=director.state;
}
director?.listen(beacon);
function setState(state){
    document.body.dataset.state=state;
    director?.report(state);
    beacon();
}
document.body.dataset.state||='standby';
beacon();
// The entrance announces its phases (boot.mjs). The HUD settles in at the
// interface phase, and the greeting waits for consciousness.
const entrance=scene.boot;
function phase(name){
    if(name==='hud')delete document.body.dataset.booting;
    else document.body.dataset.phase=name;
}
phase(entrance?.phase??'awake');
if(!entrance||entrance.hud)phase('hud');
entrance?.on(phase);
function status(text,state){
    writer.free();
    el('status').textContent=text;
    // With a card open these say what the core already shows, and the line stays out of sight.
    el('status').classList.toggle('quiet',/^(Ready|Thinking…|Speaking…)/.test(text));
    setState(state||(text.startsWith('Speaking')?'speaking':text.startsWith('Listening')?'listening':text.startsWith('Checking')?'thinking':'standby'));
}
let leaving=false,greetingTimer,stepTimer,greetingDue=false;
// Muting, a question, a topic or leaving cancels a greeting not yet spoken.
function hush(){clearTimeout(greetingTimer);greetingDue=false}
function stopAll(){
    leaving=true;
    endTalk();
    hush();
    recognition?.stopInput();
    silence();
    flight?.pause();
    scene.pause(true);
    dispose();
}
window.addEventListener('message',event=>{
    if(event.origin===location.origin && event.source===parent && event.data==='orbit-stop')stopAll();
});
async function exit(){
    if(leaving)return;
    leaving=true;
    hush();
    recognition?.stopInput();silence();
    await scene.shutdown();
    stopAll();
    if(parent===window) location.assign('/');
    else parent.postMessage('orbit-close',location.origin);
}
el('exit').onclick=exit;
const speech=window.speechSynthesis;
let voice=true,request=0,recognition,consented=false;
let clip,current,touring=false,analysis=null,path=null;
// Any gesture lets the audio graph run, so replies can be analysed live.
for(const type of ['pointerdown','keydown'])document.addEventListener(type,prime,{capture:true,passive:true});
function silence(){
    clearTimeout(stepTimer);
    scene.envelope(null);
    analysis?.close();analysis=null;
    if(clip){
        clip.onended=clip.onplaying=clip.ontimeupdate=null;
        clip.pause();
        clip.removeAttribute('src');
        clip.load();
        clip=null;
    }
    speech?.cancel();
}
// Speak an item from its recorded clip. While the clip loads Orbit is thinking;
// once it plays, the subtitle shows the words unless an answer card shows them.
// A quiet greeting gives up silently if the browser blocks sound.
function speak(item,done,quiet=false){
    if(quiet)item=localize(item,tongue);
    const text=item.answer, darija=item.voiceLocale==='ar-MA';
    if(leaving||!voice)return;
    silence();
    const name=slug(item);
    const player=clip=darija?new Audio():new Audio(source(item)||''),loudness=LOUD.steps[LOUD.at];
    // The scene follows the voice itself: live loudness, bands and waveform from
    // an analyser, or else the clip's measured loudness at the current moment.
    const live=analysis=darija?null:analyse(player,loudness);
    // Without the audio graph a voice cannot be louder than it was recorded.
    if(!live)player.volume=Math.min(1,loudness);
    player.defaultPlaybackRate=player.playbackRate=PACE.steps[PACE.at];
    const signal=live?()=>live.level():()=>player.paused ? 0 : (levels[name]?.[Math.floor(player.currentTime*20)]||0)/100;
    if(live){signal.bands=live.bands;signal.wave=live.wave;signal.spectrum=live.spectrum}
    scene.envelope(signal);
    // What Orbit is saying, as loud as it is at this moment: the microphone compares what it hears with it.
    player.own=signal;
    setState('thinking');
    const times=timing(item);
    player.onplaying=()=>{if(quiet)greeted=true;el('panel').hidden?caption(item,times):status('Speaking…')};
    player.onended=()=>{
        if(clip!==player)return;
        scene.envelope(null);
        analysis?.close();analysis=null;
        if(touring||quiet)scene.imagine(null);
        if(el('panel').hidden)setState('standby');else status('Ready');
        // The clip is let go, so that Orbit can listen again.
        clip=null;
        done?.();
        if(!done)talkOn();
    };
    // Orbit thinks for as long as the clip takes to load, and not a moment longer:
    // nothing is held back for show.
    const start=()=>{if(clip===player)player.play().catch(mute)};
    const mute=async()=>{
        if(clip!==player)return;
        // No recording plays, so what it would have paced follows the time instead.
        player.mute=true;
        analysis?.close();analysis=null;
        scene.envelope(null);
        if(quiet&&!darija){clip=null;scene.imagine(null);status('Voice on · '+REST);return}
        const failed=()=>{
            if(clip!==player)return;
            if(darija){
                clip=null;
                if(el('panel').hidden){
                    const since=performance.now();
                    writer.line(item,{clock:()=>(performance.now()-since)/1000,plain:true});
                    setState('standby');
                }else status('الصوت العربي ما متوفرش دابا. تقدر تقرا الجواب هنا.');
                if(done||talking)stepTimer=setTimeout(()=>{if(done)done();else talkOn()},(duration(item)+1)*1000);
                return;
            }
            // With no card to read, the words themselves stand under the core.
            if(el('panel').hidden||flight?.active()){const since=performance.now();writer.line(item,{clock:()=>(performance.now()-since)/1000,plain:true});setState('error')}
            else status('Voice unavailable · Read the response on screen','error');
            if(done)stepTimer=setTimeout(done,(duration(item)+1.4)*1000);
        };
        if(!speech||!window.SpeechSynthesisUtterance)return failed();
        if(!speech.getVoices().length && speech.addEventListener){
            await new Promise(resolve=>{
                const ready=()=>{clearTimeout(timer);speech.removeEventListener('voiceschanged',ready);resolve()};
                const timer=setTimeout(ready,500);
                speech.addEventListener('voiceschanged',ready);
            });
            if(clip!==player)return;
        }
        const message=new SpeechSynthesisUtterance(text);
        if(darija){
            const selected=arabicVoice(speech.getVoices());
            if(selected)message.voice=selected;
            message.lang=selected?.lang||'ar-MA';
        }else{
        // Fallback: a calm British male system voice, slightly slower and lower.
        message.lang='en-GB';
        const voices=speech.getVoices().filter(v=>/^en[-_]GB/i.test(v.lang));
        message.voice=voices.find(v=>/george|daniel|ryan|thomas|arthur|oliver/i.test(v.name))||voices.find(v=>/male/i.test(v.name)&&!/female/i.test(v.name))||voices[0]||null;
        }
        message.rate=.94*PACE.steps[PACE.at];message.pitch=darija?1:.88;message.volume=Math.min(1,loudness);
        message.onstart=()=>player.onplaying?.();
        message.onend=()=>player.onended?.();
        // The system voice cannot be analysed, so its real word and sentence
        // boundaries pace the scene instead of an invented loudness.
        message.onboundary=event=>{if(clip===player)scene.cue?.(event.name)};
        message.onerror=failed;
        try{speech.speak(message)}catch{failed()}
    };
    if(darija)void mute();else start();
}
// How loud and how fast Orbit speaks, in steps that a visitor can ask for.
const LOUD={steps:[.3,.55,1,1.5,2.1],at:2},PACE={steps:[.8,.9,1,1.13,1.27],at:2};
function setVoice(value,keep=false){
    voice=value;
    if(keep)try{localStorage.setItem('orbit:muted',String(!voice))}catch{}
    el('view').setAttribute('aria-label',touring?'Stop briefing':voice?'Play spoken briefing':'Read briefing');
    el('sound').textContent=voice?'Voice on':'Voice off';
    el('sound').setAttribute('aria-pressed',String(voice));
}
el('sound').onclick=()=>{
    hush();
    setVoice(!voice,true);
    if(flight?.active()){
        recognition?.stopInput();
        flight.pause();
        if(voice)flight.narrate();else status('Voice off');
        return;
    }
    if(!voice){
        if(touring)closeAnswer();
        path=null;silence();if(el('panel').hidden)scene.imagine(null);
        status('Voice off');return;
    }
    recognition?.stopInput();
    if(touring){clearTimeout(stepTimer);speak(current,advance);figures(current,el('cards').lastElementChild,timing(current).clock);return}
    if(el('panel').hidden)speak(greetings[dayPart()],null,true);
    else whole(current).then(ready=>{if(ready)speak(current)});
};
// told: the core stands in the middle and has no card beside it, as in the briefing and
// for as long as its last question waits for an answer.
function tour(value,told=value){
    touring=value;
    document.body.classList.toggle('tour',value);
    document.body.classList.toggle('told',told);
    document.body.classList.remove('chat');
    el('view').textContent=value?'■ Stop':'▷ Briefing';
    el('view').setAttribute('aria-label',value?'Stop briefing':voice?'Play spoken briefing':'Read briefing');
    if(!value)el('cards').replaceChildren();
}
function advance(){
    if(!touring||leaving)return;
    const i=briefing.indexOf(current);
    if(i+1<briefing.length)playStep(i+1);
    else {
        // Its last words ask which project to explore, so all of them come out to be picked.
        tour(false,true);
        scene.show({list:projects.map((_,n)=>n)});hint.offer(['DevBrain AI','AI projects','Live demos']);
        setState('standby');
    }
}
// A step of the briefing is told under the core. Its figures stand on the left with the way
// to what they are about.
function playStep(i){
    const item=briefing[i],card=document.createElement('article'),heading=document.createElement('h3'),links=document.createElement('p');
    heading.textContent='0'+(i+1)+' / '+item.title;
    card.append(heading);
    for(const [value,label] of item.metrics){
        const row=document.createElement('div'),metric=document.createElement('b');
        metric.textContent=value;
        row.append(label,metric);card.append(row);
    }
    links.append(...item.links.map(link));
    card.append(links);
    el('cards').append(card);
    const when=show(item);
    if(voice)speak(item,advance);else stepTimer=setTimeout(advance,(duration(item)+1.6)*1000);
    figures(item,card,timing(item).clock,when);
}
// Each figure comes when it is said, or in silence when it is written: it counts up beside
// its name, and the core draws it.
let beat;
function figures(item,card,clock,when=t=>t){
    const rows=[...card.querySelectorAll('div')],moments=cues[slug(item)].figures.map(when);
    let said=-1;
    for(const row of el('cards').querySelectorAll('.reading'))row.classList.remove('reading');
    card.classList.add('counting');
    clearInterval(beat);
    beat=setInterval(()=>{
        if(!touring||current!==item)return clearInterval(beat);
        const now=clock(),over=now===Infinity;
        let reading=moments.length-1;
        while(!over&&reading>=0&&moments[reading]>now)reading--;
        if(reading===said&&!over)return;
        for(let n=said+1;n<=reading;n++)count(rows[n],item.metrics[n][0]);
        rows.forEach((row,n)=>row.classList.toggle('reading',n===reading&&!over));
        said=reading;
        if(over)return clearInterval(beat);
        scene.imagine(reading<0?null:{text:item.metrics[reading][0]});
    },50);
}
// From nothing up to a value, written the way the value is written: 82,332 or 91.35%.
function count(row,value){
    const metric=row.querySelector('b'),whole=parseFloat(value.replace(/,/g,'')),places=(value.split('.')[1]||'').replace(/\D/g,'').length,start=performance.now();
    row.classList.add('told');
    if(paused||still.matches)return;
    (function step(){
        const k=Math.min(1,(performance.now()-start)/750),now=whole*(1-(1-k)**3);
        if(k===1||!row.isConnected)return void(metric.textContent=value);
        metric.textContent=(value.includes(',')?Math.round(now).toLocaleString('en-US'):now.toFixed(places).padStart(value.replace(/[^\d.]/g,'').length,'0'))+(value.endsWith('%')?'%':'');
        requestAnimationFrame(step);
    })();
}
function startTour(){
    wake();closeAnswer();tour(true);playStep(0);
}
el('view').onclick=()=>touring||path?closeAnswer():startTour();
function stopFlightAudio(){
    recognition?.stopInput();silence();
}
async function announce(item,done,note){
    stopFlightAudio();
    if(!item){status(note??'Tour stopped · Select a planet or ask Orbit');return}
    if(voice&&loose(item)&&!await whole(item))return;
    const when=say(item);
    // The facts of a world come out beside it at the moment they are named.
    if(item.project>=0)flight?.tell(item.labels.map(({label})=>label),{at:moments(item)?.slice(2).map(when),clock:timing(item).clock});
    if(voice)speak(item,done);
    else if(done)stepTimer=setTimeout(done,(duration(item)+1.4)*1000);
}
async function navigate(text){
    hush();wake();
    if(!flight?.active())closeAnswer();
    const id=++request;
    try{
        if(!flight){
            status('Preparing the star map…','thinking');
            preparing??=prepareFlight({
                input:document.querySelector('.console'),sound:el('sound'),projects,
                paused:()=>paused||still.matches,neurons:()=>scene.departure?.(),level:scene.level,
                announce,stop:stopFlightAudio,lookup:heardInFlight,
                depart:href=>{stopAll();window.top.location.assign(href)},
                back(reply){
                    if(leaving)return;
                    sync();scene.arrive?.();hint.offer(EXAMPLES);
                    if(reply)return answer(reply);
                    el('journey').focus({preventScroll:true});
                    announce(recording('return'));
                }
            });
            flight=await preparing;
        }
        if(id!==request||leaving)return;
        hint.rest();flight.command(text);sync();
    }catch{
        preparing=null;
        if(!leaving)status('Map unavailable · You can still ask about projects','error');
    }
}
el('journey').onclick=()=>navigate('take me on a journey');
// A question leaves the bar and sinks into the core, which takes it in.
function send(question){
    if(paused||still.matches||flight?.active())return;
    const ghost=document.createElement('div'),bar=el('ask').getBoundingClientRect(),start=performance.now();
    ghost.className='ghost';ghost.textContent=question;ghost.setAttribute('aria-hidden','true');
    document.body.append(ghost);
    const x=bar.left+bar.width/2,y=bar.top+bar.height/2;
    (function fly(){
        const k=Math.min(1,(performance.now()-start)/620),e=k*k*(1.6*k-.6),[cx,cy]=scene.heart();
        ghost.style.transform=`translate(${x+(cx-x)*e}px,${y+(cy-y)*e}px) translate(-50%,-50%) scale(${1-.8*k*k})`;
        ghost.style.opacity=1-k**4;
        if(k<1)return requestAnimationFrame(fly);
        ghost.remove();scene.stir(.9);
    })();
}
// A question that nothing is known about, twice in a row or more.
let misses=0;
function ask(question){
    // "Take me to" leads into the Star Map, unless the whole sentence means something else.
    if(flight?.active())return navigate(question);
    if(requestsFlight(question)){const {exact,close}=understand(question);if(!exact&&!close)return navigate(question)}
    asked=question;send(question);path=null;wake();
    // A question typed in French or in Darija sets the language Orbit listens in, unless the visitor chose one.
    if(darijaRequest(question)){
        setTongue('ar');
        return answer(known('My languages'));
    }
    const written=/^(?:salam|slm|labas|wrini|chno|achno|kifach|chkoun|chkon|wach|wax)\b/i.test(question.trim())?'ar':language(question);
    if(written&&!chosen&&written!==tongue)setTongue(written,false);
    // A game hears every sentence first. What is no move in it may still be a question, and that ends the game.
    const move=game?.hear(question,current);
    if(move){if(game.over)game=null;return answer(move)}
    const found=understand(question,{project:subject,current:el('panel').hidden&&!touring&&!current?.chat?null:current});
    if(game&&(!found.sure||found.action==='repeat'))return answer(game.again());
    // Someone who thinks aloud is still playing.
    if(game&&found.item?.title==='One moment')return answer({...found.item,picture:current.picture||current.shots?.at(-1)||null,labels:current.labels,ask:current.ask,keep:true});
    game=null;
    // Asked for a name, someone may answer with nothing else.
    const own=!found.sure&&current?.title==='Do you know me'&&question.trim().split(/\s+/).length<3&&readName('my name is '+question);
    if(own)return answer(DO.name(own));
    respond(found,question);
}
function respond({action,value,item,items,fetch},question){
    if(action){
        const said=DO[action](value);
        if(said?.answer)answer(inTurn(said));
        return;
    }
    if(item?.title==='My languages'&&/darija|الدارجة/i.test(question))setTongue('ar');
    if(items)return follow(items.map(inTurn));
    misses=item===unknown?misses+1:0;
    // No answer: the nearest things Orbit can answer are offered instead. Every second miss in a row it says what else
    // may help: what it can do, or once, while it listens, the language it listens in.
    if(misses&&misses%2===0)return answer(talking&&tongue==='en'&&misses===2?lost[1]:lost[0]);
    answer(item===unknown?{...unknown,ask:nearby(question)}:inTurn(item));
    if(fetch)open(item.links[0][1]);
}
// A line that can be said in several ways is said in the next one each time. What was worked
// out for it, such as what to draw, stays.
const turns=new Map();
function inTurn(item){
    if(!(item.turns>1))return item;
    const all=index.filter(({title})=>title===item.title),n=turns.get(item.title)||0,[first]=all;
    turns.set(item.title,n+1);
    return {...all[n%all.length],...Object.fromEntries(Object.entries(item).filter(([key,own])=>own!==first[key]))};
}
function nearby(question){
    const near=suggest(question);
    return near.length?[...new Set([...near,...unknown.ask])].slice(0,3):unknown.ask;
}
// "Open his CV": the file opens beside the answer. A typed or clicked request may
// open a window; a spoken one may not, and then the link on the card is the way.
function open(url){
    if(navigator.userActivation&&!navigator.userActivation.isActive)return;
    window.open(url,'_blank','noopener');
}
// Several answers in a row: a question with two subjects.
// The next question, a command or closing the answer ends it.
function follow(items,then){
    tour(false);
    el('asked').textContent=asked?'“'+asked+'”':'Response';asked='';
    // Two or three projects side by side: what their stacks share is worked out, not recited.
    const sides=items.filter(item=>projects.includes(item));
    if(sides.length>1&&sides.length===items.length){
        const stacks=sides.map(item=>builds[item.project].labels.map(({label})=>label)),shared=stacks[0].filter(name=>stacks.every(stack=>stack.includes(name)));
        el('asked').textContent+=shared.length?' · Both use '.replace('Both',sides.length>2?'All':'Both')+shared.join(', '):' · No technology in common';
    }
    path={items:[...items],then};
    onward();
}
function onward(){
    const way=path,item=way?.items.shift();
    if(!way||leaving)return;
    if(!item){path=null;way.then?.();return talkOn()}
    give(item,onward);
}
let asked='';
// The project under discussion, so that "How is it built?" has an answer.
let subject=-1;
const step=by=>answer(projects[subject<0?0:(subject+by+projects.length)%projects.length]);
// What was answered, for "go back to that", and which projects have been on show, for "surprise me".
const answered=[],seen=new Set();
const known=(title,more)=>({...byTitle(title),...more});
// What the visitor told Orbit, for as long as the page is open: a name.
let visitor='',game=null,dozing=false,further=null;
function wake(){if(dozing){dozing=false;scene.sleep(false)}}
// One step louder, softer, faster or slower. "No" to "Is this better?" takes one more.
function adjust(dial,by){
    further=()=>adjust(dial,by);
    if(!voice){setVoice(true,true);if(by>0)return known('Better')}
    if(!dial.steps[dial.at+by])return known('The limit');
    dial.at+=by;
    return known('Better');
}
const played=(start,more)=>{game=start();return {...game.first,...more}};
// What Orbit does when it is told to. Whatever comes back is a line to say.
const DO={
    stop(){path=null;game=null;endTalk();silence();status('Stopped · Ask another question')},
    // The language Orbit listens in. Listening starts again in the new one.
    english:()=>DO.tongue('en'),french:()=>DO.tongue('fr'),arabic:()=>DO.tongue('ar'),
    tongue(next){
        setTongue(next);silence();
        recognition?.stopInput();
        status(next==='ar'?'كنهضر بالدارجة. سولني على وليد ولا على المشاريع ديالو.':'Listening language: '+TONGUES[next][1]);
        if(talking)talkOn();
    },
    // An answer whose card was closed is only said again.
    repeat(){if(!current)everything();else answer(el('panel').hidden&&!touring&&!current.chat?{...current,chat:true,labels:[]}:current)},
    next:()=>step(1),previous:()=>step(-1),
    open:()=>launch(subject),
    close:()=>closeAnswer(),
    briefing:()=>startTour(),
    everything(){if(!unfolded)everything()},
    before(){answered.pop();const last=answered.pop();return last||known('Quite still')},
    leave(){exit()},
    full(){if(el('full').hidden)return known('The limit');el('full').click()},
    journey(){navigate('take me on a journey')},
    // A project that has not been on show yet, while there is one.
    surprise(){
        if(seen.size>=projects.length)seen.clear();
        const left=projects.filter(({project})=>!seen.has(project));
        return left[Math.floor(Math.random()*left.length)];
    },
    /* the voice */
    louder:()=>adjust(LOUD,1),softer:()=>adjust(LOUD,-1),faster:()=>adjust(PACE,1),slower:()=>adjust(PACE,-1),
    more:()=>further?.()||known('Good'),
    mute(){if(voice)el('sound').click();else status('Voice off')},
    unmute(){setVoice(true,true);return known('Here again')},
    /* the scene */
    closer:()=>scene.zoom(1.3)?known('As you wish'):known('The limit'),farther:()=>scene.zoom(1/1.3)?known('As you wish'):known('The limit'),
    turn(){scene.turn();return known('As you wish')},
    fireworks(){scene.celebrate();return known('As you wish')},
    reset(){scene.reset();return known('Here again')},
    hold(){paused=true;sync();return known('Holding still')},
    move(){paused=false;sync();return known('Moving again')},
    sleep:()=>known('Asleep'),wake:()=>known('Awake'),destruct:()=>known('Self-destruct'),
    count:()=>known('Counting'),countdown:()=>known('Countdown'),
    /* what is worked out on the spot */
    time:where=>time(where),date:by=>date(by),coin:()=>coin(),dice:()=>dice(),pick:range=>pick(range),choose:two=>choice(two),
    guess:()=>played(guessing),quiz:()=>played(quizzing),riddle:()=>played(riddling),hands:()=>played(showing),guard:()=>played(guarding),knock:()=>played(knocking),
    /* the visitor */
    greet(){
        if(greeted)return known('Hello');
        greeted=true;
        const {ask,yes,no}=byTitle('Hello');
        return {...greetings[dayPart()],chat:true,samples:'',links:[],ask,yes,no};
    },
    name(value){visitor=value;const said=named(value);if(!said.picture)visitor='';return said},
    me:()=>visitor?named(visitor,'Your name'):known('Do you know me'),
    forget(){visitor='';return known('Forgotten')},
    hello:value=>value?named(value,'Welcome'):known('Hello')
};
// In the Star Map Orbit answers what takes no more than a line, and stays there.
const LIGHT=/^(time|date|coin|dice|pick|choose|greet|name|me|forget|hello)$/;
function heardInFlight(question){
    const {action,value,item}=understand(question);
    if(action)return LIGHT.test(action)?inTurn(DO[action](value)):{};
    return item?.chat?inTurn(item):item||{};
}
// Leave for a project's page, once Orbit has said so.
function launch(project){
    const go=()=>{stopAll();window.top.location.assign(projects[project].links[0][1])};
    subject=project;endTalk();
    say(opening);
    if(voice)speak(opening,go);else go();
}
function highlight(topic,open=true){
    scene.select(open?Math.max(topic,0):-1);
    nodes.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===topic)));
}
function answer(item){
    // From one question of a game to the next, the core stays in the middle.
    if(!(item.chat&&item.labels?.length&&staged))tour(false);
    path=null;
    el('asked').textContent=asked?'“'+asked+'”':'Response';asked='';
    give(item);
}
// An answer made of several recordings is joined before it is said, while the question is
// still on its way into the core. False if something else was asked in the meantime.
async function whole(item){
    if(!loose(item))return true;
    const id=++request;
    silence();setState('thinking');
    // What cannot be fetched is read by the browser's own voice, as any other answer is.
    try{await join(item)}catch{}
    return id===request&&!leaving;
}
// One answer. Small talk stays a line under the core, everything else opens a card.
// then: what follows once it has been said.
async function give(item,then=AFTER[item.act]){
    hush();
    const topic=topics.indexOf(item);
    item=localize(item,tongue);
    if(item.voiceLocale&&topic>=0)item.topic=topic;
    if(voice&&loose(item)&&!await whole(item))return;
    if(answered.at(-1)!==item)answered.push(item);
    if(answered.length>30)answered.shift();
    const when=item.chat?converse(item):show(item)||(t=>t);
    if(voice)speak(item,then);
    else if(then)stepTimer=setTimeout(then,(when(duration(item))+1.4)*1000);
    else talkOn();
}
// What comes after some lines: Orbit falls asleep, or falls apart and thinks better of it.
const AFTER={
    sleep(){dozing=true;scene.sleep(true);setState('standby');talkOn()},
    async destruct(){
        const id=request;
        scene.imagine(null);status('');await scene.rebirth();
        if(id===request&&!leaving)answer(known('On reflection'));
    }
};
// Whether something to choose from stands around the core while it speaks.
let staged=false;
function converse(item){
    // In Canvas 2D nothing floats around the core, and the words name every choice.
    const choices=item.labels?.length>0&&scene.renderer==='webgl';
    if(!el('panel').hidden||unfolded||staged&&!choices||document.body.classList.contains('told')&&!staged)fold();
    recognition?.stopInput();silence();request++;
    const before=current;current=item;
    const when=say(item);
    // Things to choose from come out of the core, which stands in the middle for them, as in the briefing.
    if(choices){
        document.body.classList.add('told','chat');
        if(!staged)scene.select(0);
        if(!staged||before?.labels!==item.labels)scene.show({labels:item.labels,form:'web',...timing(item)});
        staged=true;
    }
    perform(item,when);
    hint.offer(item.voiceLocale?darijaHints(item):item.ask===null?['']:item.ask||EXAMPLES);
    return when;
}
// What the core does while a line is said: it draws one thing all along (picture) or one for
// each sentence (shots), and an act belongs to the first sentence or the last. A picture
// stays for a while after the last word, and one that was asked for stays until something else is.
let reel,lingering;
const ACTS={cheer:[0,()=>scene.celebrate()],liftoff:[-1,()=>scene.celebrate()],alarm:[-1,()=>scene.alarm(),.7]};
function perform(item,when){
    clearInterval(reel);clearTimeout(lingering);
    const {shots,picture=null,act}=item,starts=begins(item).map(when),{clock}=timing(item),end=when(duration(item));
    if(!shots)scene.imagine(picture);
    if(!shots&&!picture&&!ACTS[act])return;
    let [which,play,late=0]=ACTS[act]||[],said=-1;
    reel=setInterval(()=>{
        if(current!==item)return clearInterval(reel);
        const now=clock(),over=now>=end;
        if(play&&now>=starts.at(which)+late){play();play=null}
        let i=starts.length-1;while(i>0&&starts[i]>now)i--;
        if(i!==said){said=i;if(shots)scene.imagine(shots[Math.min(i,shots.length-1)],item.gap<1)}
        if(!over)return;
        clearInterval(reel);
        if(!item.keep&&!item.drawn)lingering=setTimeout(()=>{if(current===item)scene.imagine(null)},6500);
    },40);
}
// Seconds into an answer: the voice's own clock while it speaks, and the time
// since the answer opened otherwise. What belongs to a sentence comes with it.
let opened=0;
const silent=()=>(performance.now()-opened)/1000;
function timing(item){
    opened=performance.now();
    const times=voice?cues[slug(item)]:null;
    if(!times)return {at:null,clock:silent};
    // Nothing comes before the voice does. Once it has ended, everything is out.
    let speaking=null;
    return {at:moments(item),clock(){
        speaking??=clip;
        if(!speaking)return silent()>4?Infinity:0;
        return clip!==speaking?Infinity:clip.mute?silent():clip.currentTime;
    }};
}
// A line Orbit is about to speak has its place under the core, and each word shows as the
// voice reaches it, so nothing is read twice. In silence the phrases follow each other as
// they would be said, each written at a brisk pace and left there to be read. Returns when a
// moment of the recording is written.
function say(item){
    const since=performance.now(),spent=()=>(performance.now()-since)/1000;
    if(!voice){setState('standby');return writer.line(item,{clock:spent,brisk:item.shots?1:3})}
    // Should the voice never come, the words do after four seconds.
    setState('thinking');
    return writer.line(item,{clock:()=>spent()>4?spent()-4:-1});
}
// The voice has come: from here on it is the clock.
function caption(item,times){
    setState('speaking');
    writer.line(item,times);
}
// The way from an answer to a page, a file or a mail.
function link([name,url]){
    const a=document.createElement('a');
    a.href=url;a.textContent=name;
    if(url.endsWith('.pdf'))a.download='';
    else{
        a.target='_top';
        if(url.startsWith('/#')&&parent!==window)a.onclick=exit;
    }
    return a;
}
// Call the five topics out of the core, or fold them back into it.
let unfolded=false;
function unfold(value,times){
    unfolded=value;
    scene.spread(value,times);
    nav.inert=!value;
    el('everything').setAttribute('aria-expanded',String(value));
}
function everything(){
    wake();game=null;
    if(unfolded){closeAnswer();return}
    if(!el('panel').hidden||document.body.classList.contains('told'))closeAnswer();
    hush();
    unfold(true,timing(overview));
    say(overview);
    if(voice)speak(overview);else talkOn();
}
el('everything').onclick=()=>{endTalk();everything()};
function show(item){
    staged=false;hush();
    current=item;
    request++;recognition?.stopInput();
    silence();
    const topic=item.topic??(item.project>=0?0:topics.indexOf(item)),project=item.project??-1;
    if(project>=0){subject=project;seen.add(project)}
    // The panel opens before the scene turns, so everything makes room for it at once.
    // The briefing needs none: the core stands in the middle and tells it.
    el('panel').hidden=touring;
    // The topics fold away, and what belongs to the answer comes out of the core.
    unfold(false);highlight(topic);
    const times=timing(item);
    scene.show({project,list:item.list||[],labels:item.labels||[],sign:item.sign||signs[project],form:item.form,...times});
    clearInterval(reel);clearTimeout(lingering);scene.imagine(item.picture||null);
    hint.offer(item.voiceLocale?darijaHints(item):item.ask||EXAMPLES);
    const title=document.createElement('h2'),copy=document.createElement('p');
    title.textContent=item.title;
    if(item.voiceLocale){copy.dir='rtl';copy.lang='ary';copy.style.textAlign='right';copy.style.lineHeight='1.85'}
    el('content').replaceChildren(title,copy,...item.links.map(link));
    if(!touring&&(project>=0||topic===0||item.list?.length)){
        const explore=document.createElement('button');
        explore.textContent=project>=0?'Visit planet':'Explore in Star Map';
        explore.onclick=()=>navigate(project>=0?'Visit '+projects[project].title:item.sign?'Show '+item.title+' projects':item.title==='AI projects'?'Show AI projects':'Take me on a journey');
        el('content').append(explore);
    }
    if(touring){copy.textContent=item.answer;return say(item)}
    el('panel').scrollTop=0;
    el('close').focus({preventScroll:true});
    writer.page(copy,item,{clock:times.clock,brisk:voice?1:9});
    // Until the voice starts, Orbit is thinking; in silence the card is the whole answer.
    status(voice?'Thinking…':'Ready for another question',voice?'thinking':undefined);
}
function closeAnswer(){path=null;game=null;fold()}
function fold(){
    staged=false;hush();clearInterval(reel);clearTimeout(lingering);
    tour(false);request++;silence();recognition?.stopInput();writer.stop();
    // The panel closes before the scene turns back, so the tags return at once.
    el('panel').hidden=true;highlight(-1,false);unfold(false);scene.show();scene.imagine(null);hint.offer(tongue==='ar'?DARIJA_HINTS:EXAMPLES);
    status(REST);
}
el('close').onclick=()=>{endTalk();closeAnswer()};
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!consent.open&&!flight?.active()){if(!el('panel').hidden||document.body.classList.contains('told')||recognition){endTalk();closeAnswer()}else exit()}});
// The core starts to form what is being typed or said before it is sent: the
// project, the logo or the topic that the words name so far.
let foreseen='',foresight;
function foresee(text){
    clearTimeout(foresight);
    foresight=setTimeout(()=>{
        const {item,sure}=text.trim()&&!game?understand(text,{project:subject}):{},topic=topics.indexOf(item);
        // A drawing and the result of a sum are there before the question is sent.
        const what=!sure||!item?null:item.drawn||item.sum?item.picture:item.chat||item.picture?.text?null:item.sign||(item.project>=0?signs[item.project]:null)||(item.form?{form:item.form}:null)||item.picture||{form:topic<0?0:topic};
        const key=JSON.stringify(what);
        if(key===foreseen)return;
        foreseen=key;scene.imagine(what||(!el('panel').hidden||game)&&(current?.picture||current?.shots?.at(-1))||null);
    },110);
}
el('ask').addEventListener('input',()=>{scene.stir();foresee(el('ask').value)});
// Typing anywhere goes to the question bar.
document.addEventListener('keydown',event=>{
    if(event.key.length>1||event.ctrlKey||event.metaKey||event.altKey||consent.open||flight?.active()||/INPUT|TEXTAREA/.test(document.activeElement?.tagName))return;
    if(event.key===' '||event.target.tagName==='CANVAS'&&'+-=_0'.includes(event.key))return;
    el('ask').focus();
});
document.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const q=el('ask').value.trim()||(flight?.active()?'':hint.text);
    if(!q)return;
    endTalk();clearTimeout(foresight);foreseen='';
    el('ask').blur();el('ask').value='';
    ask(q);
};
nav.inert=true;
el('stats').onclick=async()=>{
    ask('github');
    const id=request;
    if(!voice)status('Checking public GitHub profile…');
    // The live figures, or why they are missing, go in the answer card.
    const note=document.createElement('small');
    note.className='note';
    try{
        const res=await fetch('https://api.github.com/users/walidchy',{signal:AbortSignal.timeout(6000)});
        if(!res.ok)throw Error();
        const user=await res.json();
        if(request!==id)return;
        el('content').querySelector('p').textContent=user.public_repos+' public repositories · '+user.followers+' followers · '+user.following+' following';
        note.textContent='Source · GitHub API';
    }catch{
        if(request!==id)return;
        note.textContent='Live stats unavailable · Use the GitHub link';
    }
    el('content').append(note);
    if(!voice)status(note.textContent,note.textContent.startsWith('Live stats unavailable')?'error':'standby');
};
// AI Mode is already full screen; the toggle only helps the standalone page.
el('full').hidden=!document.fullscreenEnabled||parent!==window;
el('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{status('Full screen is unavailable')}
};
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
el('mic').hidden=!Recognition;
el('mic').onclick=()=>{
    if(flight?.active()&&!recognition)flight.pause();
    if(recognition||talking){
        const input=recognition;
        endTalk();
        if(input)input.stopInput();else status('Stopped');
        return;
    }
    if(consented){talking=true;return listen()}
    closeAnswer();
    el('lang').value=tongue;
    consent.showModal();
    sync();
};
el('cancel-mic').onclick=()=>{consent.close();el('ask').focus()};
consent.onclose=sync;
el('allow-mic').onclick=()=>{
    consented=talking=true;
    document.body.dataset.voice='on';
    if(el('lang').value!==tongue)setTongue(el('lang').value);
    consent.close();
    listen();
};
// Main Darija answers use system speech. Other answers use the English recordings. Orbit
// reads typed English, French and Moroccan Darija. Hearing is the browser's own speech
// recognition: it is asked for the language chosen here, and may not have every one.
// Unchosen, the language follows the browser's, and then the language of a typed question.
const TONGUES={en:['en-US','English','EN'],fr:['fr-FR','Français','FR'],ar:['ar-MA','الدارجة','MA']};
let tongue='en',chosen=false;
try{const kept=localStorage.getItem('orbit:lang');if(TONGUES[kept]){tongue=kept;chosen=true}}catch{}
if(!chosen)tongue=(navigator.languages?.length?navigator.languages:[navigator.language||'en']).map(tag=>tag.slice(0,2).toLowerCase()).find(tag=>TONGUES[tag])||'en';
function setTongue(next,keep=true){
    if(!TONGUES[next])return;
    tongue=next;
    if(keep){chosen=true;try{localStorage.setItem('orbit:lang',next)}catch{}}
    const [,name,short]=TONGUES[next];
    el('tongue').textContent=short;
    el('tongue').title=next==='ar'?'الدارجة المغربية · بدّل اللغة':'English · Français · الدارجة المغربية';
    hint.offer(next==='ar'?DARIJA_HINTS:EXAMPLES);
    el('tongue').setAttribute('aria-label','Spoken language: '+name+'. Change');
}
setTongue(tongue,false);
// The chip beside the microphone goes round the three, and listening starts again in the new one.
el('tongue').onclick=()=>DO.tongue(Object.keys(TONGUES)[(Object.keys(TONGUES).indexOf(tongue)+1)%3]);
// A spoken conversation is hands-free. From "Start listening" until it ends, one
// microphone stays open: Orbit listens after each answer, and goes on listening
// through a silence until nothing has been said for IDLE. While Orbit speaks,
// recognition is off, so it never hears itself; the open microphone only
// measures the room, and a voice that rises over Orbit's own cuts it short.
// The conversation ends with the microphone button, "stop", closing the answer,
// a hidden tab, or leaving AI Mode, and the microphone is released with it.
// ?idle=40 sets the limit in seconds (5 to 120). ?nobarge turns the interruption off, should a room set it off by itself.
const IDLE=Math.min(120,Math.max(5,Number(new URLSearchParams(location.search).get('idle'))||25))*1000;
const BARGE=!new URLSearchParams(location.search).has('nobarge');
const BLOCKED='Microphone blocked · Allow it for this site, or type your question';
let talking=false,talkTimer,line=null,heard=0;
function endTalk(){talking=false;clearTimeout(talkTimer);if(!recognition){micLit(false);hangUp()}}
function micLit(on){
    el('mic').classList.toggle('active',on);
    // Lit and waiting: the conversation is on while Orbit thinks or speaks.
    el('mic').classList.toggle('armed',talking&&!recognition);
    el('mic').setAttribute('aria-label',on?'Stop listening':'Start voice input');
    document.body.dataset.talk=talking?recognition?'listening':'open':'off';
}
function talkOn(){
    clearTimeout(talkTimer);
    if(!talking||leaving||flight?.active())return;
    heard=performance.now();micLit(true);
    talkTimer=setTimeout(()=>{if(talking&&!leaving&&!clip&&!touring)listen(true)},350);
}
// The conversation's microphone, with its level, bands and spectrum measured.
async function dial(){
    if(line)return line;
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    const {meter}=await import('./meter.mjs');
    // Without echo cancellation the microphone hears Orbit, so it does not listen for an interruption.
    const mine={stream,level:0,bands:null,spectrum:null,echo:stream.getAudioTracks()[0]?.getSettings?.().echoCancellation!==false,over:0,floor:0,share:0,since:0,spoke:null,cut:0,strikes:0,deaf:false,at:performance.now()};
    mine.clear=await meter(stream,(level,bands,spectrum)=>{mine.level=level;mine.bands=bands;mine.spectrum=spectrum;overhear(mine)},()=>paused||still.matches);
    // A microphone unplugged in the middle of a conversation ends it, and says so.
    stream.getAudioTracks()[0]?.addEventListener('ended',()=>{if(line!==mine)return;const input=recognition;endTalk();input?.stopInput();hangUp();status('Microphone disconnected · Type your question','error')});
    return line=mine;
}
function hangUp(){
    delete document.body.dataset.barge;
    if(!line)return;
    line.stream.getTracks().forEach(track=>track.stop());
    line.clear?.();line=null;
}
// While Orbit speaks, recognition is off and the open microphone only measures the
// room. What it hears of Orbit follows Orbit's own loudness, so the share that comes
// back through the loudspeakers is learnt as the answer plays: fast when it grows,
// slowly when it falls. Only a sound well above that share, with the middle band of a
// voice in it and held for about a third of a second, is the visitor cutting in. With
// headphones nothing comes back and a quiet word is enough; with loud speakers the
// line rises, and where Orbit fills the microphone no voice can cross it at all.
// Two interruptions that nobody followed with a word were the room, not a person:
// Orbit then stops listening for one until the conversation ends.
function overhear(mine){
    const now=performance.now(),dt=Math.min(100,now-mine.at);mine.at=now;
    if(!BARGE||mine.deaf||!talking||recognition||!clip||clip.paused||clip.mute||!mine.echo||flight?.active()){mine.spoke=null;return}
    if(mine.spoke!==clip){mine.spoke=clip;mine.since=now;mine.floor=0;mine.share=0;mine.over=0}
    const own=clip.own?.()||0,level=mine.level,back=own>.08?Math.min(4,level/own):0;
    // The first half second only measures: the room, and how much of Orbit comes back.
    if(now-mine.since<500){mine.floor=Math.max(mine.floor,level);mine.share=Math.max(mine.share,back);return}
    const voiced=!mine.bands||mine.bands[1]>.1&&mine.bands[1]>mine.bands[0]*.3;
    const loud=voiced&&level>Math.max(.3,Math.max(mine.floor,own*mine.share)*1.8+.12);
    if(!loud&&back)mine.share+=(back-mine.share)*Math.min(1,dt/(back>mine.share?120:4000));
    mine.over=loud?mine.over+dt:Math.max(0,mine.over-dt*2);
    if(mine.over>280){mine.over=0;mine.cut=now;path=null;heard=now;listen(true)}
}
// A recognition that ends at once, three times running, is the browser refusing.
let shorts=0,faults=0;
async function listen(again=false){
    if(leaving||recognition)return;
    // A game goes on by voice where it was typed.
    if(again||game)silence();else closeAnswer();
    let rec;
    try{rec=recognition=new Recognition()}
    catch{talking=false;micLit(false);hangUp();return status('Voice unavailable · Type your question','error')}
    rec.lang=TONGUES[tongue][0];rec.interimResults=true;rec.maxAlternatives=5;
    if(!heard)heard=performance.now();
    const listening=tongue==='en'?'Listening…':'Listening · '+TONGUES[tongue][1]+'…';
    const stop=()=>{
        if(recognition!==rec)return;
        analysis?.close();analysis=null;
        scene.envelope(null);recognition=null;micLit(talking);
        if(!talking)hangUp()};
    const fail=(text,state='error')=>{if(recognition!==rec)return;talking=false;stop();status(text,state)};
    rec.stopInput=()=>{stop();rec.abort();status('Stopped')};
    rec.onstart=()=>{if(recognition!==rec)return;rec.began=performance.now();status(listening);micLit(true)};
    rec.onresult=e=>{
        if(recognition!==rec)return;
        const result=e.results[e.resultIndex];
        const words=result[0].transcript;
        heard=performance.now();shorts=faults=0;
        // A word right after an interruption: it was a real one, and the room is forgiven.
        if(line?.cut)line.cut=line.strikes=0;
        if(!result.isFinal){status(listening+' '+words);foresee(words);return}
        clearTimeout(foresight);foreseen='';
        // Of what may have been said, the first reading that has an answer.
        const said=Array.from(result,option=>option.transcript);
        stop();ask(said.find(text=>game?.knows(text)||requestsFlight(text)||understand(text,{project:subject,current}).sure)||words);
    };
    rec.onerror=e=>{
        if(recognition!==rec)return;
        // Silence is not a failure: the conversation waits for the visitor.
        if(e.error==='no-speech'){rec.silent=true;return}
        // Nor is a connection that drops once: recognition is asked again, twice at most.
        if(e.error==='network'&&talking&&faults<2){faults++;rec.fault=true;return}
        // A language the browser cannot hear falls back to English, and says so.
        if(e.error==='language-not-supported'&&tongue!=='en'){if(tongue==='ar')return fail('الميكرو ما كيدعمش الدارجة هنا. كتب ليا سؤالك.');setTongue('en',false);rec.fault=true;rec.note='That language is not available for speech here · Listening in English';return}
        talking=false;
        status(e.error==='aborted'?'Stopped':e.error==='not-allowed'||e.error==='service-not-allowed'?BLOCKED:e.error==='audio-capture'?'No microphone found · Type your question':e.error==='network'?'Speech recognition is offline · Type your question':'Voice unavailable · Type your question',e.error==='aborted'?'standby':'error');
    };
    rec.onend=()=>{
        if(recognition!==rec)return;
        const starting=el('status').textContent.startsWith('Starting'),waiting=el('status').textContent.startsWith('Listening')||rec.fault;
        if(line?.cut){line.cut=0;if(++line.strikes>1){line.deaf=true;document.body.dataset.barge='off'}}
        shorts=!rec.fault&&(!rec.began||performance.now()-rec.began<400)?shorts+1:0;
        // Nothing was understood: a silence, a noise, a connection that dropped. A conversation
        // goes on listening until it has been quiet for too long.
        if(talking&&waiting&&shorts<3&&!document.hidden&&performance.now()-heard<IDLE){
            stop();if(rec.note)status(rec.note);
            talkTimer=setTimeout(()=>{if(talking&&!leaving&&!clip&&!touring)listen(true)},rec.fault?700:150);return;
        }
        const idle=talking&&waiting,refused=shorts>2;
        talking=false;shorts=0;stop();
        if(waiting||starting)status(refused||starting?'Voice input stopped · Press the microphone or type':idle?'Conversation paused · Press the microphone or type':'Try again or type a question');
    };
    try{
        status('Starting microphone…');
        if(navigator.mediaDevices?.getUserMedia && window.AudioContext){
            // A browser prompt left unanswered keeps the microphone waiting. Orbit says so rather than seem stuck.
            const slow=setTimeout(()=>{if(recognition===rec&&!line)status('Waiting for the microphone · Answer the browser’s prompt, or type your question')},4000);
            let mine;
            // A refusal is a refusal. Any other failure to open the microphone here (none found, or busy) is left
            // to recognition itself, which may still hear, without a level to show or an interruption to notice.
            try{mine=await dial()}catch(error){if(error?.name==='NotAllowedError'||error?.name==='SecurityError')throw error}finally{clearTimeout(slow)}
            if(recognition!==rec){if(!talking)hangUp();return}
            if(!mine)return rec.start();
            // The scene listens to the microphone's measured level and bands.
            const mic=()=>mine.level;
            mic.bands=()=>mine.bands;
            mic.spectrum=()=>mine.spectrum;
            scene.envelope(mic);
            // Recognition hears the conversation's own microphone where the browser takes a track, and its own otherwise.
            const track=mine.stream.getAudioTracks()[0];
            try{rec.start(track)}catch{rec.start()}
        }else rec.start();
    }catch(error){fail(error?.name==='NotAllowedError'||error?.name==='SecurityError'?BLOCKED:error?.name==='NotFoundError'?'No microphone found · Type your question':'Voice unavailable · Type your question')}
};
// A hidden tab does not listen.
document.addEventListener('visibilitychange',()=>{if(document.hidden&&talking){const input=recognition;endTalk();input?.stopInput();status('Conversation paused · Press the microphone or type')}});

// Leaving the page, or AI Mode removing it, releases the GPU at once rather
// than whenever the context is collected. A page kept in the back-forward
// cache comes back released, so it starts afresh.
window.addEventListener('pagehide',()=>{stopAll();scene.dispose()});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});

// Voice is on from the start. Orbit greets the visitor for the time of day
// when its network becomes conscious, near the end of the entrance, if the
// click that opened AI Mode lets the page play sound. Muted, it stays quiet.
try{voice=localStorage.getItem('orbit:muted')!=='true'}catch{}
setVoice(voice);
greetingDue=voice&&(parent!==window||!!navigator.userActivation?.hasBeenActive);
function greet(){
    if(!greetingDue)return;
    greetingDue=false;
    greetingTimer=setTimeout(()=>{
        if(document.hidden||leaving||!voice||clip||touring||recognition||!el('panel').hidden)return;
        speak(greetings[dayPart()],null,true);
    },paused?250:0);
}
if(!entrance||entrance.awake)greet();
else entrance.on(name=>{if(name==='consciousness')greet()});

// Between two frames, once the entrance is over, Orbit reads up on the ways in which people say things, so
// that the first question does not have to wait for it.
const spare=window.requestIdleCallback?.bind(window)||(then=>setTimeout(()=>then({timeRemaining:()=>6}),50));
const study=idle=>{if(!leaving&&!prepare(performance.now()+Math.min(8,Math.max(2,idle.timeRemaining()))))spare(study)};
if(!entrance||entrance.awake)spare(study);
else entrance.on(name=>{if(name==='awake')spare(study)});
