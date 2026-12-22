import levels from './levels.mjs';
import {galaxy} from './sky.mjs';
import {topics,lookup,index,briefing,greetings} from './knowledge.mjs';
const el=id=>document.getElementById(id);
const nav=document.querySelector('nav');
const nodes=topics.map((topic,i)=>{
    const b=document.createElement('button');
    b.textContent=topic.title;
    b.style.setProperty('--tone',['#55caff','#ff467a','#21ffbe','#ab6bff','#49edff','#527bff'][i]);
    nav.append(b);
    b.onclick=()=>answer(topic);
    return b;
});
const scene=galaxy(el('sky'),nodes);
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
function sync(){
    scene.pause(paused||document.hidden);
    el('motion').textContent=paused?'▷':'II';
    el('motion').setAttribute('aria-label',paused?'Play animation':'Pause animation');
}
sync();
el('motion').onclick=()=>{paused=!paused;sync()};
document.addEventListener('visibilitychange',sync);
function status(text){
    el('status').textContent=text;
    const state=text.startsWith('Speaking')?'speaking':text.startsWith('Listening')?'listening':text.startsWith('Checking')?'thinking':'standby';
    el('state').textContent=state.toUpperCase();
    document.body.dataset.state=state;
}
function exit(){
    if(parent===window) location.assign('/');
    else parent.postMessage('orbit-close',location.origin);
}
el('exit').onclick=exit;
const overview=el('overview');
el('in').onclick=()=>scene.zoom(1.18);
el('out').onclick=()=>scene.zoom(1/1.18);
el('reset').onclick=()=>scene.reset();
function search(){
    const term=el('search').value.trim().toLowerCase();
    const results=index.filter(row=>(row.title+' '+row.samples).toLowerCase().includes(term));
    el('matches').replaceChildren(...results.map(item=>{
        const button=document.createElement('button');
        button.textContent=item.title;
        button.onclick=()=>{overview.close();answer(item)};
        return button;
    }));
    if(!results.length)el('matches').textContent='No matches';
}
el('search').oninput=search;
el('dashboard').onclick=()=>{
    closeAnswer();
    el('search').value='';
    search();overview.showModal();el('search').focus();
};
el('dismiss').onclick=()=>overview.close();
const speech=window.speechSynthesis;
let voice=false,request=0,recognition,consented=false;
let clip,current,touring=false;
function silence(){
    scene.envelope?.(null);
    if(clip){
        clip.onended=clip.onplaying=clip.ontimeupdate=null;
        clip.pause();
        clip=null;
    }
    speech?.cancel();
}
function speak({title,answer:text,clip:recording},done){
    silence();
    const slug=(recording||title).toLowerCase().replace(/[^a-z0-9]+/g,'-');
    const player=clip=new Audio('voice/'+slug+'.mp3');
    scene.envelope?.(()=>player.paused ? 0 : (levels[slug]?.[Math.floor(player.currentTime*20)]||0)/100);
    player.onplaying=()=>status('Speaking…');
    if(recording){
        const rows=el('cards').lastElementChild.querySelectorAll('div');
        const {cues}=current;
        player.ontimeupdate=()=>{
            rows.forEach((row,i)=>row.classList.toggle('reading',
                player.currentTime>=cues[i] && player.currentTime<(cues[i+1]??player.duration)));
        };
    }
    player.onended=()=>{
        if(clip!==player)return;
        if(recording)el('cards').querySelectorAll('.reading').forEach(row=>row.classList.remove('reading'));
        status('Ready');
        done?.();
    };
    player.play().catch(()=>{
        if(clip!==player)return;
        scene.envelope(null);
        if(!speech)return status('Voice playback unavailable');
        const message=new SpeechSynthesisUtterance(text);
        message.lang='en-GB';
        message.voice=speech.getVoices().find(v=>v.lang==='en-GB' && /daniel|ryan|george/i.test(v.name))||null;
        message.onstart=()=>player.onplaying?.();
        message.onend=()=>player.onended?.();
        message.onerror=()=>{if(clip===player)status('Voice playback unavailable')};
        speech.speak(message);
    });
}
function setVoice(value){
    voice=value;
    el('sound').textContent=voice?'Voice on':'Voice off';
    el('sound').setAttribute('aria-pressed',String(voice));
}
el('sound').onclick=()=>{
    setVoice(!voice);
    if(!voice){
        if(touring)closeAnswer();
        silence();status('Voice off');return;
    }
    recognition?.stopInput();
    const hour=new Date().getHours();
    speak(el('panel').hidden?greetings[hour<12?0:hour<18?1:2]:current);
};
function tour(value){
    touring=value;
    document.body.classList.toggle('tour',value);
    el('view').textContent=value?'■ Stop':'▷ Briefing';
    el('view').setAttribute('aria-label',value?'Stop briefing':'Play spoken briefing');
    if(!value)el('cards').replaceChildren();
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
    speak(item,()=>{
        if(i+1<briefing.length)playStep(i+1);
        else {
            tour(false);
            status('Briefing complete · Ask a question');
        }
    });
}
function startTour(){
    closeAnswer();setVoice(true);tour(true);playStep(0);
}
el('view').onclick=()=>touring?closeAnswer():startTour();
function ask(question){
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
    if(voice)speak(item);
}
function show(item){
    current=item;
    request++;recognition?.stopInput();
    silence();
    const topic=item.topic??topics.indexOf(item);
    const ai=topics[1].links.some(([title])=>title===item.title);
    highlight(topic>=0?topic:ai?1:0);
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
    el('panel').hidden=false;
    el('panel').scrollTop=0;
    el('close').focus({preventScroll:true});
    status('Ready for another question');


}
function closeAnswer(){
    tour(false);request++;silence();recognition?.stopInput();
    highlight(-1);el('panel').hidden=true;
    status('Ask about Walid or select a topic');
}
el('close').onclick=closeAnswer;
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!overview.open){if(!el('panel').hidden||recognition)closeAnswer();else exit()}});
document.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const q=el('ask').value.trim();
    if(!q)return;
    el('ask').blur();el('ask').value='';
    ask(q);
};
document.querySelectorAll('[data-query]').forEach(b=>b.onclick=()=>answer(lookup(b.dataset.query)));
el('stats').onclick=async()=>{
    answer(lookup('github'));
    const id=request;
    if(!voice)status('Checking public GitHub profile…');
    try{
        const res=await fetch('https://api.github.com/users/walidchy',{signal:AbortSignal.timeout(6000)});
        if(!res.ok)throw Error();
        const user=await res.json();
        if(request!==id)return;
        el('content').querySelector('p').textContent=user.public_repos+' public repositories · '+user.followers+' followers · '+user.following+' following';
        if(!voice)status('Source · GitHub API');
    }catch{if(request===id)status('Live stats unavailable · Use the GitHub link')}
};
// AI Mode is already full screen; the toggle only helps the standalone page.
el('full').hidden=!document.fullscreenEnabled||parent!==window;
el('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{status('Full screen is unavailable')}
};
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
el('mic').hidden=!Recognition;
el('mic').onclick=async()=>{
    if(recognition){recognition.stopInput();return}
    if(!consented){
        if(!confirm('Your browser may send audio to its speech provider. Start voice input in English?'))return;
        consented=true;
    }
    closeAnswer();
    const rec=recognition=new Recognition();
    rec.lang='en-US';rec.interimResults=true;
    let stream,clearMeter;
    const stop=()=>{
        stream?.getTracks().forEach(track=>track.stop());
        clearMeter?.();
        clearMeter=null;
        if(recognition!==rec)return;
        scene.envelope(null);recognition=null;el('mic').classList.remove('active');el('mic').setAttribute('aria-label','Start voice input')};
    rec.stopInput=()=>{stop();rec.abort();status('Stopped')};
    rec.onstart=()=>{status('Listening…');el('mic').classList.add('active');el('mic').setAttribute('aria-label','Stop listening')};
    rec.onresult=e=>{
        if(recognition!==rec)return;
        const result=e.results[e.resultIndex];
        const words=result[0].transcript;
        if(!result.isFinal){status('Listening… '+words);return}
        stop();setVoice(true);ask(words);
    };
    rec.onerror=e=>recognition===rec&&status(e.error==='aborted'?'Stopped':'Voice unavailable · Type your question');
    rec.onend=()=>{stop();if(el('status').textContent.startsWith('Listening'))status('Try again or type a question')};
    try{
        status('Starting microphone…');
        if(navigator.mediaDevices?.getUserMedia && window.AudioContext && !paused){
            stream=await navigator.mediaDevices.getUserMedia({audio:true});
            if(recognition!==rec)return stop();
            const {meter}=await import('./meter.mjs');
            if(recognition!==rec)return stop();
            clearMeter=await meter(stream,level=>{if(recognition===rec)scene.envelope(()=>level)});
            if(recognition!==rec)return stop();
            rec.start(stream.getAudioTracks()[0]);
        }else rec.start();
    }catch{if(recognition===rec){stop();status('Voice unavailable · Type your question')}}
};

window.addEventListener('pagehide',()=>{recognition?.stopInput();silence()});
