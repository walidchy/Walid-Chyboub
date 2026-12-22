import levels from './levels.mjs';
import {galaxy} from './sky.mjs';
import {topics,lookup} from './knowledge.mjs';
const el=id=>document.getElementById(id);
const nav=document.querySelector('nav');
const nodes=topics.map((topic,i)=>{
    const b=document.createElement('button');
    b.textContent=topic.title;
    b.style.setProperty('--tone',['#74b9ff','#c395ff','#72ffca','#ff9166','#e6f5ff','#ffce70'][i]);
    nav.append(b);
    b.onclick=()=>answer(topic);
    return b;
});
const scene=galaxy(el('sky'),nodes);
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
function sync(){
    scene.pause(paused||document.hidden);
    el('motion').textContent=paused?'▷':'Ⅱ';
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
el('view').onclick=()=>{
    const gravity=document.body.classList.toggle('gravity');
    scene.mode(gravity);
    el('view').textContent=gravity?'Neural':'Gravity';
};
const speech=window.speechSynthesis;
let voice=false,request=0,recognition,consented=false;
let clip;
function silence(){
    scene.envelope?.(null);
    if(clip){
        clip.onended=clip.onplaying=null;
        clip.pause();
        clip=null;
    }
    speech?.cancel();
}
function speak(title,text){
    silence();
    const slug=title.toLowerCase().replace(/[^a-z0-9]+/g,'-');
    const player=clip=new Audio('voice/'+slug+'.mp3');
    scene.envelope?.(()=>player.paused ? 0 : (levels[slug]?.[Math.floor(player.currentTime*20)]||0)/100);
    player.onplaying=()=>status('Speaking…');
    player.onended=()=>status('Ready');
    player.play().catch(()=>{
        if(clip!==player)return;
        if(!speech)return status('Voice playback unavailable');
        const message=new SpeechSynthesisUtterance(text);
        message.lang='en-GB';
        message.voice=speech.getVoices().find(v=>v.lang==='en-GB' && /daniel|ryan|george/i.test(v.name))||null;
        message.onstart=()=>status('Speaking…');
        message.onend=()=>status('Ready');
        message.onerror=()=>status('Voice playback unavailable');
        speech.speak(message);
    });
}
el('sound').onclick=()=>{
    voice=!voice;
    el('sound').textContent=voice?'Voice on':'Enable voice';
    el('sound').setAttribute('aria-pressed',String(voice));
    if(!voice){silence();status('Voice off');return}
    recognition?.stopInput();
    const title=el('content').querySelector('h2')?.textContent;
    if(!el('panel').hidden && title)speak(title,el('content').querySelector('p').textContent);
    else speak('Welcome','Welcome. I’m Orbit, Walid’s portfolio assistant.');
};
function highlight(i){
    scene.select(i);
    nodes.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===i)));
}
function answer(item){
    request++;
    silence();
    const topic=topics.indexOf(item);
    highlight(topic>=0?topic:0);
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
    if(voice) speak(item.title,item.answer);

}
function closeAnswer(){
    request++;silence();recognition?.stopInput();
    highlight(-1);el('panel').hidden=true;
    status('Ask about Walid or select a topic');
}
el('close').onclick=closeAnswer;
document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(!el('panel').hidden||recognition)closeAnswer();else exit()}});
document.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const q=el('ask').value.trim();
    if(!q)return;
    el('ask').blur();el('ask').value='';
    answer(lookup(q));
};
document.querySelectorAll('[data-query]').forEach(b=>b.onclick=()=>answer(lookup(b.dataset.query)));
el('stats').onclick=async()=>{
    answer(lookup('github'));
    const id=request;
    status('Checking public GitHub profile…');
    try{
        const res=await fetch('https://api.github.com/users/walidchy',{signal:AbortSignal.timeout(6000)});
        if(!res.ok)throw Error();
        const user=await res.json();
        if(request!==id)return;
        el('content').querySelector('p').textContent=user.public_repos+' public repositories · '+user.followers+' followers · '+user.following+' following';
        status('Source · GitHub API');
    }catch{if(request===id)status('Live stats unavailable · Use the GitHub link')}
};
el('full').hidden=!document.fullscreenEnabled;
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
    silence();
    const rec=recognition=new Recognition();
    rec.lang='en-US';
    let stream,clearMeter;
    const stop=()=>{
        stream?.getTracks().forEach(track=>track.stop());
        clearMeter?.();
        clearMeter=null;
        if(recognition!==rec)return;
        recognition=null;el('mic').classList.remove('active');el('mic').setAttribute('aria-label','Start voice input')};
    rec.stopInput=()=>{stop();rec.abort();status('Stopped')};
    rec.onstart=()=>{status('Listening…');el('mic').classList.add('active');el('mic').setAttribute('aria-label','Stop listening')};
    rec.onresult=e=>{answer(lookup(e.results[0][0].transcript))};
    rec.onerror=e=>status(e.error==='aborted'?'Stopped':'Voice unavailable · Type your question');
    rec.onend=()=>{stop();if(el('status').textContent==='Listening…')status('Try again or type a question')};
    try{
        status('Starting microphone…');
        if(navigator.mediaDevices?.getUserMedia && window.AudioContext && !paused){
            stream=await navigator.mediaDevices.getUserMedia({audio:true});
            if(recognition!==rec)return stop();
            const {meter}=await import('./meter.mjs');
            if(recognition!==rec)return stop();
            clearMeter=await meter(stream);
            rec.start(stream.getAudioTracks()[0]);
        }else rec.start();
    }catch{stop();status('Voice unavailable · Type your question')}
};

window.addEventListener('pagehide',()=>{recognition?.stopInput();silence()});
