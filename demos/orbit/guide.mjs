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
const status=text=>el('status').textContent=text;
const speech=window.speechSynthesis;
let voice=false,request=0,recognition,consented=false;
el('sound').hidden=!speech;
el('sound').onclick=()=>{
    voice=!voice;
    el('sound').textContent=voice?'Voice on':'Voice off';
    el('sound').setAttribute('aria-pressed',String(voice));
    if(!voice){speech.cancel();status('Voice off')}
};
function highlight(i){
    scene.select(i);
    nodes.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===i)));
}
function answer(item){
    const id=++request;
    speech?.cancel();
    const topic=topics.indexOf(item);
    highlight(topic>=0?topic:0);
    const title=document.createElement('h2'),copy=document.createElement('p');
    title.textContent=item.title;copy.textContent=item.answer;
    el('content').replaceChildren(title,copy,...item.links.map(([name,url])=>{
        const a=document.createElement('a');
        a.href=url;a.textContent=name;
        if(url.endsWith('.pdf'))a.download='';
        return a;
    }));
    el('panel').hidden=false;
    el('panel').scrollTop=0;
    el('close').focus({preventScroll:true});
    status('Ready for another question');
    if(voice){
        const message=new SpeechSynthesisUtterance(item.answer);
        message.lang='en-US';
        message.onstart=()=>{if(id===request)status('Speaking…')};
        message.onend=message.onerror=()=>{if(id===request)status('Ready')};
        speech.speak(message);
    }
}
function closeAnswer(){
    request++;speech?.cancel();recognition?.stopInput();
    highlight(-1);el('panel').hidden=true;
    status('Select a star or ask a question');
}
el('close').onclick=closeAnswer;
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeAnswer()});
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
    speech?.cancel();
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

window.addEventListener('pagehide',()=>{recognition?.stopInput();speech?.cancel()});
