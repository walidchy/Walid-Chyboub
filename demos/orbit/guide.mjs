import {requestsFlight,prepareFlight,recording} from './expedition.mjs';
import levels from './levels.mjs';
import cues from './cues.mjs';
import {tones} from './palette.mjs';
import {prime,analyse,dispose} from './audio.mjs';
import {galaxy} from './sky.mjs';
import {topics,signs,windows,technologies,others,briefing,greetings,overview,opening,counts,captions,projects,person,strongest,trio,recruiter} from './knowledge.mjs';
import {understand} from './understand.mjs';
import {makeHint} from './hint.mjs';
const el=id=>document.getElementById(id);
el('project-count').textContent=counts.projects;
el('intern-count').textContent=counts.internships;
const consent=el('consent');
// What the status line says while nothing is asked.
const REST='Ask me anything about Walid';
// What a recruiter is offered to ask, once Recruiter mode is on.
const RECRUITER=['Why should I hire him?','His strongest skills','Compare his top projects','What challenges has he solved?','Education and experience','Open his CV'];
let recruiting=false;
const rest=()=>recruiting?'Recruiter mode · '+REST:REST,examples=()=>recruiting?RECRUITER:EXAMPLES;
// There is no menu. The question bar suggests what to ask, one example at a time.
const EXAMPLES=['What has he built?','Does he know Laravel?','How is Sentinel AI built?','Where did he work?','What was hard in AutoSphere?','Who is Walid?','Which projects use AI?','How can I reach him?','Show me everything'];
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
// Choosing what floats around the core: a window opens its project, or the
// project's page once it is the subject, and a technology or a company its answer.
const scene=galaxy(el('sky'),nodes,{projects:windows,touch:()=>everything(),
    choose({title,label,icon,about}){
        const project=projects.findIndex(p=>p.title===title);
        if(project>=0)return subject===project&&current?.project===project&&!el('panel').hidden?launch(project):answer(projects[project]);
        const item=about||icon&&[...technologies,...others].find(item=>item.title===label);
        if(item)answer(item);
    }});
// The time of day in a greeting.
const dayPart=()=>{const hour=new Date().getHours();return hour<12?0:hour<18?1:2};
const DAY=[{icon:'morning'},{icon:'day'},{icon:'night'}];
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
    el('status').textContent=text;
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
let clip,current,touring=false,analysis=null,unveil,thinkTimer,path=null;
// How long Orbit thinks before it answers aloud, in milliseconds.
const THINK=600;
// Any gesture lets the audio graph run, so replies can be analysed live.
for(const type of ['pointerdown','keydown'])document.addEventListener(type,prime,{capture:true,passive:true});
function silence(){
    clearTimeout(stepTimer);clearTimeout(thinkTimer);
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
    const {title,answer:text,clip:recording}=item;
    if(leaving||!voice)return;
    silence();
    const name=slug({title,clip:recording});
    const player=clip=new Audio('voice/'+name+'.mp3');
    // The scene follows the voice itself: live loudness, bands and waveform from
    // an analyser, or else the clip's measured loudness at the current moment.
    const live=analysis=analyse(player);
    const signal=live?()=>live.level():()=>player.paused ? 0 : (levels[name]?.[Math.floor(player.currentTime*20)]||0)/100;
    if(live){signal.bands=live.bands;signal.wave=live.wave;signal.spectrum=live.spectrum}
    scene.envelope(signal);
    setState('thinking');
    const times=timing(item);
    player.onplaying=()=>el('panel').hidden?caption(item,times):status('Speaking…');
    if(touring){
        const rows=el('cards').lastElementChild.querySelectorAll('div');
        const {figures}=cues[name];
        let said=-1;
        player.ontimeupdate=()=>{
            let reading=-1;
            rows.forEach((row,i)=>{
                const now=player.currentTime>=figures[i] && player.currentTime<(figures[i+1]??player.duration);
                row.classList.toggle('reading',now);
                if(now)reading=i;
            });
            if(reading!==said){said=reading;scene.imagine(reading<0?null:{text:current.metrics[reading][0]})}
        };
    }
    player.onended=()=>{
        if(clip!==player)return;
        scene.envelope(null);
        analysis?.close();analysis=null;
        if(touring||quiet)scene.imagine(null);
        if(touring)el('cards').querySelectorAll('.reading').forEach(row=>row.classList.remove('reading'));
        if(el('panel').hidden)setState('standby');else status('Ready');
        // The clip is let go, so that Orbit can listen again.
        clip=null;
        done?.();
        if(!done)talkOn();
    };
    // An answer takes a beat of thought: the clip loads meanwhile and the question
    // reaches the core before the voice starts. A greeting, a briefing, a flight
    // and reduced motion start at once.
    const beat=quiet||touring||flight?.active()||paused||still.matches?0:THINK;
    const start=()=>{if(clip===player)player.play().catch(mute)};
    const mute=async()=>{
        if(clip!==player)return;
        // No recording plays, so what it would have paced follows the time instead.
        player.mute=true;
        analysis?.close();analysis=null;
        scene.envelope(null);
        if(quiet){clip=null;scene.imagine(null);status('Voice on · '+rest());return}
        const failed=()=>{
            if(clip!==player)return;
            // With no card to read, the words themselves stay under the core.
            if(el('panel').hidden||flight?.active()){write(el('status'),item,{clock:()=>Infinity});setState('error')}
            else status('Voice unavailable · Read the response on screen','error');
            if(done)stepTimer=setTimeout(done,Math.max(6000,text.length*62));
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
        // Fallback: a calm British male system voice, slightly slower and lower.
        message.lang='en-GB';
        const voices=speech.getVoices().filter(v=>/^en[-_]GB/i.test(v.lang));
        message.voice=voices.find(v=>/george|daniel|ryan|thomas|arthur|oliver/i.test(v.name))||voices.find(v=>/male/i.test(v.name)&&!/female/i.test(v.name))||voices[0]||null;
        message.rate=.94;message.pitch=.88;
        message.onstart=()=>player.onplaying?.();
        message.onend=()=>player.onended?.();
        // The system voice cannot be analysed, so its real word and sentence
        // boundaries pace the scene instead of an invented loudness.
        message.onboundary=event=>{if(clip===player)scene.cue?.(event.name)};
        message.onerror=failed;
        try{speech.speak(message)}catch{failed()}
    };
    if(beat)thinkTimer=setTimeout(start,beat);else start();
}
function setVoice(value){
    voice=value;
    el('view').setAttribute('aria-label',touring?'Stop briefing':voice?'Play spoken briefing':'Read briefing');
    el('sound').textContent=voice?'Voice on':'Voice off';
    el('sound').setAttribute('aria-pressed',String(voice));
}
el('sound').onclick=()=>{
    hush();
    setVoice(!voice);
    try{localStorage.setItem('orbit:muted',String(!voice))}catch{}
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
    if(touring){clearTimeout(stepTimer);speak(current,advance);return}
    if(el('panel').hidden){scene.imagine(DAY[dayPart()]);speak(greetings[dayPart()],null,true)}else speak(current);
};
function tour(value){
    touring=value;
    document.body.classList.toggle('tour',value);
    el('view').textContent=value?'■ Stop':'▷ Briefing';
    el('view').setAttribute('aria-label',value?'Stop briefing':voice?'Play spoken briefing':'Read briefing');
    if(!value)el('cards').replaceChildren();
}
function advance(){
    if(!touring||leaving)return;
    const i=briefing.indexOf(current);
    if(i+1<briefing.length)playStep(i+1);
    else {
        tour(false);scene.refresh();
        status('Briefing complete · Ask a question');
    }
}
function playStep(i){
    const item=briefing[i];
    const card=document.createElement('article');
    const heading=document.createElement('h3');
    heading.textContent='0'+(i+1)+' / '+item.title;
    card.append(heading);
    for(const [value,label] of item.metrics){
        const row=document.createElement('div'),metric=document.createElement('b');
        metric.textContent=value;
        row.append(label,metric);card.append(row);
    }
    el('cards').append(card);
    show(item);
    if(voice)speak(item,advance);
    else {
        status('Briefing '+(i+1)+' of '+briefing.length+' · Voice off');
        stepTimer=setTimeout(advance,levels['briefing-'+(i+1)].length*50);
        // Read in silence, each figure still appears at its moment.
        cues['briefing-'+(i+1)].figures.forEach((at,n)=>setTimeout(()=>{if(touring&&!voice&&current===item)scene.imagine({text:item.metrics[n][0]})},at*1000));
    }
}
function startTour(){
    closeAnswer();tour(true);playStep(0);
}
// In Recruiter mode the briefing button gives the recruiter's tour.
el('view').onclick=()=>touring||path?closeAnswer():recruiting?DO.recruiter():startTour();
function stopFlightAudio(){
    recognition?.stopInput();silence();
}
function announce(item,done,note){
    stopFlightAudio();
    if(!item){status(note||'Tour stopped · Select a planet or ask Orbit');return}
    say(item);
    if(voice)speak(item,done);
    else if(done)stepTimer=setTimeout(done,Math.max(5300,item.answer.length*62));
}
async function navigate(text){
    hush();
    if(!flight?.active())closeAnswer();
    const id=++request;
    try{
        if(!flight){
            status('Preparing the star map…','thinking');
            preparing??=prepareFlight({
                input:document.querySelector('.console'),sound:el('sound'),projects,
                paused:()=>paused||still.matches,neurons:()=>scene.departure?.(),level:scene.level,
                announce,stop:stopFlightAudio,lookup:text=>understand(text).item||{},
                depart:href=>{stopAll();window.top.location.assign(href)},
                back(reply){
                    if(leaving)return;
                    sync();scene.arrive?.();hint.offer(examples());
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
function ask(question){
    if(flight?.active()||requestsFlight(question))return navigate(question);
    asked=question;send(question);path=null;
    const {action,item,items,fetch}=understand(question,{project:subject,current:el('panel').hidden&&!current?.chat?null:current});
    if(action)DO[action]();else if(items)follow(items);else{answer(item);if(fetch)open(item.links[0][1])}
}
// "Open his CV": the file opens beside the answer. A typed or clicked request may
// open a window; a spoken one may not, and then the link on the card is the way.
function open(url){
    if(navigator.userActivation&&!navigator.userActivation.isActive)return;
    window.open(url,'_blank','noopener');
}
// Several answers in a row: a question with two subjects, or the recruiter's tour.
// The next question, a command or closing the answer ends it.
function follow(items,then){
    tour(false);
    el('asked').textContent=asked?'“'+asked+'”':'Response';asked='';
    path={items:[...items],then};
    onward();
}
function onward(){
    const way=path,item=way?.items.shift();
    if(!way||leaving)return;
    if(!item){path=null;way.then?.();return talkOn()}
    if(item.chat&&!item.picture){
        if(!el('panel').hidden||unfolded){closeAnswer();path=way}
        hush();current=item;request++;say(item);hint.offer(item.ask||examples());
    }else show(item);
    if(voice)speak(item,onward);
    else stepTimer=setTimeout(onward,Math.max(4500,item.answer.length*62));
}
let asked='';
// The project under discussion, so that "How is it built?" has an answer.
let subject=-1;
const step=by=>answer(projects[subject<0?0:(subject+by+projects.length)%projects.length]);
const DO={
    stop(){path=null;endTalk();silence();status('Stopped · Ask another question')},
    // A recruiter gets the short version: who he is, his strongest skills and projects, his background, why, and how to reach him.
    recruiter(){
        recruiting=true;document.body.dataset.guest='recruiter';
        const find=title=>[...person,...topics].find(item=>item.title===title);
        follow([recruiter,find('About Walid'),strongest,trio,find('Education'),find('Experience'),find('Why Walid'),find('Contact')],()=>{hint.offer(RECRUITER);status('Recruiter mode · Ask anything, or say “open his CV”')});
    },
    repeat(){if(!current)everything();else if(el('panel').hidden)converse(current);else answer(current)},
    next:()=>step(1),previous:()=>step(-1),
    open:()=>launch(subject),
    close:()=>closeAnswer(),
    briefing:()=>startTour(),
    everything(){if(!unfolded)everything()}
};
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
    tour(false);path=null;
    el('asked').textContent=asked?'“'+asked+'”':'Response';asked='';
    // Small talk stays a line under the core. Everything else opens an answer.
    if(item.chat&&!item.picture)return converse(item);
    show(item);
    if(voice)speak(item);else talkOn();
}
function converse(item){
    if(!el('panel').hidden||unfolded)closeAnswer();
    hush();current=item;request++;
    say(item);hint.offer(item.ask||examples());
    if(voice)speak(item);else talkOn();
}
// Seconds into an answer: the voice's own clock while it speaks, and the time
// since the answer opened otherwise. What belongs to a sentence comes with it.
let opened=0;
const split=text=>text.split(/(?<=[.!?])\s+(?=[A-Z0-9“])/);
const slug=item=>(item.clip||item.title).toLowerCase().replace(/[^a-z0-9]+/g,'-');
function timing(item){
    opened=performance.now();
    const silent=()=>(performance.now()-opened)/1000,times=voice?cues[slug(item)]:null;
    if(!times)return {at:null,clock:silent};
    // Nothing comes before the voice does. Once it has ended, everything is out.
    let speaking=null;
    return {at:times.pieces,sentences:times.sentences,clock(){
        speaking??=clip;
        if(!speaking)return silent()>4?Infinity:0;
        return clip!==speaking?Infinity:clip.mute?silent():clip.currentTime;
    }};
}
// Write a text word by word as it is spoken, or at a brisk pace in silence. The
// whole text is in the page from the start, only veiled, so it reads and is
// announced as one piece.
function write(box,item,{sentences,clock}){
    const words=[],length=(levels[slug(item)]?.length||0)/20-.35;
    box.replaceChildren(...split(item.answer).flatMap((part,i)=>{
        const from=sentences?.[i]??words.length*.045,span=sentences?(sentences[i+1]??length)-.3-from:part.length*.0075;
        let read=0;
        return [...(i?[' ']:[]),...part.split(/(\s+)/).map(text=>{
            if(!text.trim())return text;
            const word=document.createElement('span');
            word.textContent=text;word.className='veil';
            words.push([from+span*read/part.length,word]);read+=text.length+1;
            return word;
        })];
    }));
    clearInterval(unveil);
    const show=()=>{
        const now=paused||still.matches?Infinity:clock();
        while(words.length&&words[0][0]<=now)words.shift()[1].classList.remove('veil');
        if(!words.length)clearInterval(unveil);
    };
    unveil=setInterval(show,50);show();
}
// A line Orbit is about to speak waits veiled under the core, and each word shows as the
// voice reaches it, so nothing is read twice. In silence the line is simply there.
function say(item){
    if(!voice)return status(item.answer);
    // Should the voice never come, the line is shown after four seconds.
    const since=performance.now();
    write(el('status'),item,{clock:()=>performance.now()-since>4000?Infinity:-1});
    setState('thinking');
}
// What Orbit says without an answer card stands under the core as a subtitle.
function caption(item,times){
    setState('speaking');
    write(el('status'),item,times);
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
    if(unfolded){closeAnswer();return}
    if(!el('panel').hidden)closeAnswer();
    hush();
    unfold(true,timing(overview));
    say(overview);
    if(voice)speak(overview);else talkOn();
}
el('everything').onclick=()=>{endTalk();everything()};
function show(item){
    hush();
    current=item;
    request++;recognition?.stopInput();
    silence();
    const topic=item.topic??(item.project>=0?0:topics.indexOf(item)),project=item.project??-1;
    if(project>=0)subject=project;
    // The panel opens before the scene turns, so everything makes room for it at once.
    el('panel').hidden=false;
    // The topics fold away, and what belongs to the answer comes out of the core.
    unfold(false);highlight(topic);
    const times=timing(item);
    scene.show({project,list:item.list||[],labels:item.labels||[],sign:item.sign||signs[project],form:item.form,...times});
    scene.imagine(item.picture||null);
    hint.offer(item.ask||examples());
    const title=document.createElement('h2'),copy=document.createElement('p');
    title.textContent=item.title;
    el('content').replaceChildren(title,copy,...item.links.map(([name,url])=>{
        const a=document.createElement('a');
        a.href=url;a.textContent=name;
        if(!url.endsWith('.pdf')){
            a.target='_top';
            if(url.startsWith('/#') && parent!==window)a.onclick=exit;
        }
        if(url.endsWith('.pdf'))a.download='';
        return a;
    }));
    if(!touring&&(project>=0||topic===0||item.list?.length)){
        const explore=document.createElement('button');
        explore.textContent=project>=0?'Visit planet':'Explore in Star Map';
        explore.onclick=()=>navigate(project>=0?'Visit '+projects[project].title:item.sign?'Show '+item.title+' projects':item.title==='AI projects'?'Show AI projects':'Take me on a journey');
        el('content').append(explore);
    }
    el('panel').scrollTop=0;
    el('close').focus({preventScroll:true});
    write(copy,item,times);
    // Until the voice starts, Orbit is thinking; in silence the card is the whole answer.
    status(voice?'Thinking…':'Ready for another question',voice?'thinking':undefined);
}
function closeAnswer(){
    hush();path=null;
    tour(false);request++;silence();recognition?.stopInput();
    // The panel closes before the scene turns back, so the tags return at once.
    el('panel').hidden=true;highlight(-1,false);unfold(false);scene.show();scene.imagine(null);hint.offer(examples());
    status(rest());
}
el('close').onclick=()=>{endTalk();closeAnswer()};
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!consent.open&&!flight?.active()){if(!el('panel').hidden||recognition){endTalk();closeAnswer()}else exit()}});
// The core starts to form what is being typed or said before it is sent: the
// project, the logo or the topic that the words name so far.
let foreseen='',foresight;
function foresee(text){
    clearTimeout(foresight);
    foresight=setTimeout(()=>{
        const {item,sure}=text.trim()?understand(text,{project:subject}):{},topic=topics.indexOf(item);
        const what=!sure||!item||item.chat||item.picture?.text?null:item.sign||(item.project>=0?signs[item.project]:null)||(item.form?{form:item.form}:null)||item.picture||{form:topic<0?0:topic};
        const key=JSON.stringify(what);
        if(key===foreseen)return;
        foreseen=key;scene.imagine(what||!el('panel').hidden&&current?.picture||null);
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
    consent.showModal();
    sync();
};
el('cancel-mic').onclick=()=>{consent.close();el('ask').focus()};
consent.onclose=sync;
el('allow-mic').onclick=()=>{
    consented=talking=true;
    consent.close();
    listen();
};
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
    talkTimer=setTimeout(()=>{if(talking&&!leaving&&!clip?.src&&!touring)listen(true)},350);
}
// The conversation's microphone, with its level, bands and spectrum measured.
async function dial(){
    if(line)return line;
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    const {meter}=await import('./meter.mjs');
    // Without echo cancellation the microphone hears Orbit, so it does not listen for an interruption.
    const mine={stream,level:0,bands:null,spectrum:null,echo:stream.getAudioTracks()[0]?.getSettings?.().echoCancellation!==false,over:0,floor:0,since:0,spoke:null,at:performance.now()};
    mine.clear=await meter(stream,(level,bands,spectrum)=>{mine.level=level;mine.bands=bands;mine.spectrum=spectrum;overhear(mine)});
    return line=mine;
}
function hangUp(){
    if(!line)return;
    line.stream.getTracks().forEach(track=>track.stop());
    line.clear?.();line=null;
}
// While Orbit speaks: a sound louder than what the microphone heard of Orbit's
// first half second, held for about a third of a second, is the visitor talking.
function overhear(mine){
    const now=performance.now(),dt=now-mine.at;mine.at=now;
    if(!BARGE||!talking||recognition||!clip||clip.paused||!mine.echo||flight?.active()){mine.spoke=null;return}
    if(mine.spoke!==clip){mine.spoke=clip;mine.since=now;mine.floor=0;mine.over=0}
    if(now-mine.since<500){mine.floor=Math.max(mine.floor,mine.level);return}
    mine.over=mine.level>Math.max(.3,mine.floor*1.8+.12)?mine.over+dt:Math.max(0,mine.over-dt*2);
    if(mine.over>280){mine.over=0;path=null;heard=now;listen(true)}
}
async function listen(again=false){
    if(leaving||recognition)return;
    if(again)silence();else closeAnswer();
    let rec;
    try{rec=recognition=new Recognition()}
    catch{talking=false;micLit(false);hangUp();return status('Voice unavailable · Type your question','error')}
    rec.lang='en-US';rec.interimResults=true;rec.maxAlternatives=5;
    if(!heard)heard=performance.now();
    const stop=()=>{
        if(recognition!==rec)return;
        analysis?.close();analysis=null;
        scene.envelope(null);recognition=null;micLit(talking);
        if(!talking)hangUp()};
    const fail=(text,state='error')=>{if(recognition!==rec)return;talking=false;stop();status(text,state)};
    rec.stopInput=()=>{stop();rec.abort();status('Stopped')};
    rec.onstart=()=>{if(recognition!==rec)return;status('Listening…');micLit(true)};
    rec.onresult=e=>{
        if(recognition!==rec)return;
        const result=e.results[e.resultIndex];
        const words=result[0].transcript;
        heard=performance.now();
        if(!result.isFinal){status('Listening… '+words);foresee(words);return}
        clearTimeout(foresight);foreseen='';
        // Of what may have been said, the first reading that has an answer.
        const said=Array.from(result,option=>option.transcript);
        stop();ask(said.find(text=>requestsFlight(text)||understand(text,{project:subject,current}).sure)||words);
    };
    rec.onerror=e=>{
        if(recognition!==rec)return;
        // Silence is not a failure: the conversation waits for the visitor.
        if(e.error==='no-speech'){rec.silent=true;return}
        talking=false;
        status(e.error==='aborted'?'Stopped':e.error==='not-allowed'||e.error==='service-not-allowed'?BLOCKED:e.error==='audio-capture'?'No microphone found · Type your question':e.error==='network'?'Speech recognition is offline · Type your question':'Voice unavailable · Type your question',e.error==='aborted'?'standby':'error');
    };
    rec.onend=()=>{
        if(recognition!==rec)return;
        const waiting=el('status').textContent.startsWith('Listening');
        // Nothing was said. A conversation goes on listening until it has been quiet for too long.
        if(talking&&waiting&&rec.silent&&!document.hidden&&performance.now()-heard<IDLE){stop();talkTimer=setTimeout(()=>{if(talking&&!leaving&&!clip?.src&&!touring)listen(true)},150);return}
        const idle=talking&&waiting&&rec.silent;
        talking=false;stop();
        if(waiting)status(idle?'Conversation paused · Press the microphone or type':'Try again or type a question');
    };
    try{
        status('Starting microphone…');
        if(navigator.mediaDevices?.getUserMedia && window.AudioContext && !paused){
            const mine=await dial();
            if(recognition!==rec){if(!talking)hangUp();return}
            // The scene listens to the microphone's measured level and bands.
            const mic=()=>mine.level;
            mic.bands=()=>mine.bands;
            mic.spectrum=()=>mine.spectrum;
            scene.envelope(mic);
            rec.start(mine.stream.getAudioTracks()[0]);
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
// A link that ends in ?recruiter opens in Recruiter mode. The tour starts by itself
// where sound may play (inside AI Mode, or after a click); otherwise Orbit waits,
// already in that mode, for the briefing button or a question.
const invited=new URLSearchParams(location.search).has('recruiter');
if(invited){recruiting=true;document.body.dataset.guest='recruiter';hint.offer(RECRUITER);status(rest())}
function greet(){
    if(invited){
        if(voice&&greetingDue)greetingTimer=setTimeout(()=>{if(!document.hidden&&!leaving&&!clip&&!recognition&&el('panel').hidden&&!path)DO.recruiter()},paused?250:0);
        greetingDue=false;return;
    }
    if(!greetingDue)return;
    greetingDue=false;
    greetingTimer=setTimeout(()=>{
        if(document.hidden||leaving||!voice||clip||touring||recognition||!el('panel').hidden)return;
        scene.imagine(DAY[dayPart()]);
        speak(greetings[dayPart()],null,true);
    },paused?250:0);
}
if(!entrance||entrance.awake)greet();
else entrance.on(name=>{if(name==='consciousness')greet()});
