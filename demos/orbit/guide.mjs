import {requestsFlight,prepareFlight,recording} from './expedition.mjs';
import levels from './levels.mjs';
import {tones} from './palette.mjs';
import {prime,analyse,dispose} from './audio.mjs';
import {galaxy} from './sky.mjs';
import {topics,ai,isAI,details,signs,dreams,lookup,briefing,greetings,counts,captions,projects} from './knowledge.mjs';
const el=id=>document.getElementById(id);
el('project-count').textContent=counts.projects;
el('intern-count').textContent=counts.internships;
const consent=el('consent');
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
const scene=galaxy(el('sky'),nodes,{details,signs,dreams,projects:projects.map(p=>({title:p.title,ai:isAI(p)})),
    choose:({title,project,topic})=>answer(topic?topics[topic]:project||projects.find(p=>p.title===title))});
// What the core pictures beside its topics: the time of day in a greeting, a
// name, and each figure of the briefing at the moment it is spoken.
const dayPart=()=>{const hour=new Date().getHours();return hour<12?0:hour<18?1:2};
const DAY=[{icon:'morning',tone:'#ffc27a'},{icon:'day',tone:'#ffd86b'},{icon:'night',tone:'#a9b8ff'}];
const PICTURES={'About Walid':{text:'Walid',tone:'#7be3ff'},CV:{icon:'cv',tone:'#7be3ff'},GitHub:{icon:'github',tone:'#e8f0ff'}};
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
let clip,current,touring=false,analysis=null;
// Any gesture lets the audio graph run, so replies can be analysed live.
for(const type of ['pointerdown','keydown'])document.addEventListener(type,prime,{capture:true,passive:true});
function silence(){
    clearTimeout(stepTimer);
    scene.envelope?.(null);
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
function speak({title,answer:text,clip:recording},done,quiet=false){
    if(leaving||!voice)return;
    silence();
    const slug=(recording||title).toLowerCase().replace(/[^a-z0-9]+/g,'-');
    const player=clip=new Audio('voice/'+slug+'.mp3');
    // The scene follows the voice itself: live loudness, bands and waveform from
    // an analyser, or else the clip's measured loudness at the current moment.
    const live=analysis=analyse(player);
    const signal=live?()=>live.level():()=>player.paused ? 0 : (levels[slug]?.[Math.floor(player.currentTime*20)]||0)/100;
    if(live){signal.bands=live.bands;signal.wave=live.wave}
    scene.envelope?.(signal);
    setState('thinking');
    player.onplaying=()=>el('panel').hidden?status(text,'speaking'):status('Speaking…');
    if(recording){
        const rows=el('cards').lastElementChild.querySelectorAll('div');
        const {cues}=current;
        let said=-1;
        player.ontimeupdate=()=>{
            let reading=-1;
            rows.forEach((row,i)=>{
                const now=player.currentTime>=cues[i] && player.currentTime<(cues[i+1]??player.duration);
                row.classList.toggle('reading',now);
                if(now)reading=i;
            });
            if(reading!==said){said=reading;scene.imagine?.(reading<0?null:{text:current.metrics[reading][0],tone:'#9be8ff'})}
        };
    }
    player.onended=()=>{
        if(clip!==player)return;
        scene.envelope(null);
        analysis?.close();analysis=null;
        if(recording||quiet)scene.imagine?.(null);
        if(recording)el('cards').querySelectorAll('.reading').forEach(row=>row.classList.remove('reading'));
        status('Ready');
        done?.();
        if(!done)talkOn();
    };
    player.play().catch(async()=>{

        if(clip!==player)return;
        analysis?.close();analysis=null;
        scene.envelope(null);
        if(quiet){clip=null;scene.imagine?.(null);status('Voice on · Ask about Walid or select a topic');return}
        const failed=()=>{
            if(clip!==player)return;
            status(flight?.active()?text:'Voice unavailable · Read the response on screen','error');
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
    });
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
        silence();if(el('panel').hidden)scene.imagine?.(null);
        status('Voice off');return;
    }
    recognition?.stopInput();
    if(touring){clearTimeout(stepTimer);speak(current,advance);return}
    if(el('panel').hidden){scene.imagine?.(DAY[dayPart()]);speak(greetings[dayPart()],null,true)}else speak(current);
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
        item.cues.forEach((at,n)=>setTimeout(()=>{if(touring&&!voice&&current===item)scene.imagine?.({text:item.metrics[n][0],tone:'#9be8ff'})},at*1000));
    }
}
function startTour(){
    closeAnswer();tour(true);playStep(0);
}
el('view').onclick=()=>touring?closeAnswer():startTour();
function stopFlightAudio(){
    recognition?.stopInput();silence();
}
function announce(item,done,note){
    stopFlightAudio();
    if(!item){status(note||'Tour stopped · Select a planet or ask Orbit');return}
    status(item.answer);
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
                announce,stop:stopFlightAudio,lookup,
                depart:href=>{stopAll();window.top.location.assign(href)},
                back(reply){
                    if(leaving)return;
                    sync();scene.arrive?.();
                    if(reply)return answer(reply);
                    el('journey').focus({preventScroll:true});
                    announce(recording('return'));
                }
            });
            flight=await preparing;
        }
        if(id!==request||leaving)return;
        flight.command(text);sync();
    }catch{
        preparing=null;
        if(!leaving)status('Map unavailable · You can still ask about projects','error');
    }
}
el('journey').onclick=()=>navigate('take me on a journey');
function ask(question){
    if(flight?.active()||requestsFlight(question))return navigate(question);
    if(/\b(briefing|recap|tour|brief me)\b/i.test(question))startTour();
    else answer(lookup(question));
}
function highlight(i){
    scene.select(i);
    nodes.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===i)));
}
function answer(item){
    tour(false);
    show(item);
    if(voice)speak(item);else talkOn();
}
function show(item){
    hush();
    current=item;
    request++;recognition?.stopInput();
    silence();
    const topic=item.topic??topics.indexOf(item);
    // The panel opens before the scene turns, so the tags make room for it at once.
    el('panel').hidden=false;
    highlight(topic>=0?topic:0);
    scene.show?.({project:projects.findIndex(p=>p.title===item.title),spot:item===ai?p=>p.ai:null});
    scene.imagine?.(PICTURES[item.title]||null);
    const title=document.createElement('h2'),copy=document.createElement('p');
    title.textContent=item.title;copy.textContent=item.answer;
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
    const project=projects.find(p=>p.title===item.title);
    if(!touring&&(project||topic===0||item===ai)){
        const explore=document.createElement('button');
        explore.textContent=project?'Visit planet':'Explore in Star Map';
        explore.onclick=()=>navigate(project?'Visit '+project.title:item===ai?'Show AI projects':'Take me on a journey');
        el('content').append(explore);
    }
    el('panel').scrollTop=0;
    el('close').focus({preventScroll:true});
    status('Ready for another question');
}
function closeAnswer(){
    hush();
    tour(false);request++;silence();recognition?.stopInput();
    // The panel closes before the scene turns back, so the tags return at once.
    el('panel').hidden=true;highlight(-1);scene.show?.();scene.imagine?.(null);
    status('Ask about Walid or select a topic');
}
el('close').onclick=()=>{endTalk();closeAnswer()};
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!consent.open&&!flight?.active()){if(!el('panel').hidden||recognition){endTalk();closeAnswer()}else exit()}});
el('ask').addEventListener('input',()=>scene.stir?.());
document.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const q=el('ask').value.trim();
    if(!q)return;
    endTalk();
    el('ask').blur();el('ask').value='';
    ask(q);
};
document.querySelectorAll('[data-query]').forEach(b=>b.onclick=()=>answer(lookup(b.dataset.query)));
el('stats').onclick=async()=>{
    answer(lookup('github'));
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
// A spoken conversation: after answering aloud, Orbit listens again until the
// visitor presses the microphone, types, closes the answer or says nothing.
let talking=false,talkTimer;
function endTalk(){talking=false;clearTimeout(talkTimer);if(!recognition)micLit(false)}
function micLit(on){
    el('mic').classList.toggle('active',on);
    el('mic').setAttribute('aria-label',on?'Stop listening':'Start voice input');
}
function talkOn(){
    clearTimeout(talkTimer);
    if(!talking||leaving||flight?.active())return;
    talkTimer=setTimeout(()=>{if(talking&&!leaving&&!clip?.src&&!touring)listen(true)},350);
}
async function listen(again=false){
    if(leaving||recognition)return;
    if(again)silence();else closeAnswer();
    let rec;
    try{rec=recognition=new Recognition()}
    catch{return status('Voice unavailable · Type your question','error')}
    rec.lang='en-US';rec.interimResults=true;
    let stream,clearMeter;
    const stop=()=>{
        stream?.getTracks().forEach(track=>track.stop());
        clearMeter?.();
        clearMeter=null;
        if(recognition!==rec)return;
        analysis?.close();analysis=null;
        scene.envelope(null);recognition=null;micLit(talking)};
    rec.stopInput=()=>{stop();rec.abort();status('Stopped')};
    rec.onstart=()=>{if(recognition!==rec)return;status('Listening…');micLit(true)};
    rec.onresult=e=>{
        if(recognition!==rec)return;
        const result=e.results[e.resultIndex];
        const words=result[0].transcript;
        if(!result.isFinal){status('Listening… '+words);return}
        stop();ask(words);
    };
    rec.onerror=e=>{
        if(recognition===rec)talking=false;
        if(recognition===rec)status(e.error==='aborted'?'Stopped':'Voice unavailable · Type your question',e.error==='aborted'?'standby':'error');
    };
    rec.onend=()=>{if(recognition!==rec)return;talking=false;stop();if(el('status').textContent.startsWith('Listening'))status('Try again or type a question')};
    try{
        status('Starting microphone…');
        if(navigator.mediaDevices?.getUserMedia && window.AudioContext && !paused){
            stream=await navigator.mediaDevices.getUserMedia({audio:true});
            if(recognition!==rec)return stop();
            const {meter}=await import('./meter.mjs');
            if(recognition!==rec)return stop();
            // The scene listens to the microphone's measured level and bands.
            let micLevel=0,micBands=null,micSpectrum=null;
            const mic=()=>micLevel;
            mic.bands=()=>micBands;
            mic.spectrum=()=>micSpectrum;
            clearMeter=await meter(stream,(level,bands,spectrum)=>{if(recognition===rec){micLevel=level;micBands=bands;micSpectrum=spectrum;scene.envelope(mic)}});
            if(recognition!==rec)return stop();
            rec.start(stream.getAudioTracks()[0]);
        }else rec.start();
    }catch{if(recognition===rec){talking=false;stop();status('Voice unavailable · Type your question','error')}}
};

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
        scene.imagine?.(DAY[dayPart()]);
        speak(greetings[dayPart()],null,true);
    },paused?250:0);
}
if(!entrance||entrance.awake)greet();
else entrance.on(name=>{if(name==='consciousness')greet()});
