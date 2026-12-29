// Plays the answers that live.mjs puts together. Their recordings are laid one after
// another in one sound, with the pauses that a speaker makes, and its loudness and the
// starts of its sentences are noted. From then on the page treats it like any other
// recording: it plays it, follows it and writes its words in time.
import levels from './levels.mjs';
import cues from './cues.mjs';
import {slug} from './words.mjs';

const RATE=24000,FRAME=RATE/20;
// Anything below is the silence around a recording. Some of it is kept, since an "f" or an "s"
// begins almost without a sound.
const SILENT=.0025,LEAD=RATE*.03|0,TAIL=RATE*.05|0;
// Seconds of silence after a comma, after a sentence, and where the voice goes on.
const rest=text=>/,$/.test(text)?.06:/[.!?]$/.test(text)?.28:0;
// How many sounds are kept, ready to be played again.
const KEPT=8;
const sounds=new Map(),made=new Map();
let ear=null;

// One recording: its samples without the silence around them, and the seconds cut off before them.
function sound(name){
    let heard=sounds.get(name);
    if(!heard){
        heard=fetch('voice/'+name+'.mp3').then(res=>{if(!res.ok)throw Error('No recording: '+name);return res.arrayBuffer()}).then(async file=>{
            ear||=new OfflineAudioContext(1,1,RATE);
            const all=(await ear.decodeAudioData(file)).getChannelData(0);
            let a=0,b=all.length;
            while(a<b&&Math.abs(all[a])<SILENT)a++;
            while(b>a&&Math.abs(all[b-1])<SILENT)b--;
            a=Math.max(0,a-LEAD);
            return {samples:all.slice(a,Math.min(all.length,b+TAIL)),cut:a/RATE};
        });
        sounds.set(name,heard);
        // What could not be fetched is asked for again the next time.
        heard.catch(()=>sounds.delete(name));
    }
    return heard;
}
const fileOf=({bit,item})=>bit?'bits/'+bit:slug(item);

// Fetches what an answer is made of and joins it. Afterwards source() has its address.
export async function join(item){
    const name=slug(item);
    if(made.has(name))return;
    const heard=await Promise.all(item.parts.map(part=>sound(fileOf(part))));
    const sentences=[],pieces=[],places=[];
    let at=RATE*.06|0,last='.';
    item.parts.forEach((part,i)=>{
        const {samples,cut}=heard[i],start=at/RATE,own=part.item&&cues[slug(part.item)];
        places.push(at);
        // A sentence starts with a capital letter after the end of another; a whole answer brings its own.
        if(/[.!?]$/.test(last)&&/^[A-Z0-9“]/.test(part.text))sentences.push(Math.max(0,start-.1),...(own?.sentences||[]).slice(1).map(second=>start+second-cut));
        // What comes out of the core with the words: the windows and labels of a whole answer, or the project that is named.
        if(own?.pieces)pieces.push(...own.pieces.map(second=>start+Math.max(0,second-cut)));
        else if(/^(name|last|or)-/.test(part.bit||''))pieces.push(Math.max(0,start-.12));
        last=part.text;at+=samples.length+(rest(last)*RATE|0);
    });
    const whole=new Float32Array(at+(RATE*.3|0));
    heard.forEach(({samples},i)=>whole.set(samples,places[i]));
    const due=(item.project>=0?2:item.list?.length||0)+(item.labels?.length||0),from=places.at(-1)/RATE;
    levels[name]=loudness(whole);
    // Pieces that nobody names come one after another with the last words.
    cues[name]={sentences,pieces:pieces.length===due?pieces:Array.from({length:due},(_,i)=>from+i*.16)};
    made.set(name,URL.createObjectURL(wave(whole)));
    if(made.size>KEPT){
        const [oldest,url]=made.entries().next().value;
        URL.revokeObjectURL(url);made.delete(oldest);delete levels[oldest];delete cues[oldest];
    }
}
// Where an answer is played from.
export const source=item=>item.parts?made.get(slug(item)):'voice/'+slug(item)+'.mp3';
// Whether it has to be joined first.
export const loose=item=>!!item.parts&&!made.has(slug(item));

// How loud each twentieth of a second is, beside the loudest (levels.mjs).
function loudness(samples){
    const out=[];
    for(let i=0;i<samples.length;i+=FRAME){
        let sum=0;const end=Math.min(samples.length,i+FRAME);
        for(let k=i;k<end;k++)sum+=samples[k]**2;
        out.push(Math.sqrt(sum/(end-i)));
    }
    const most=Math.max(...out)||1;
    return out.map(level=>Math.round(level/most*100));
}
// The samples as a sound file that the page can play.
function wave(samples){
    const data=new DataView(new ArrayBuffer(44+samples.length*2)),text=(at,word)=>[...word].forEach((letter,i)=>data.setUint8(at+i,letter.charCodeAt(0)));
    text(0,'RIFF');data.setUint32(4,36+samples.length*2,true);text(8,'WAVEfmt ');
    data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true);
    data.setUint32(24,RATE,true);data.setUint32(28,RATE*2,true);data.setUint16(32,2,true);data.setUint16(34,16,true);
    text(36,'data');data.setUint32(40,samples.length*2,true);
    samples.forEach((sample,i)=>data.setInt16(44+i*2,Math.max(-1,Math.min(1,sample))*32767,true));
    return new Blob([data],{type:'audio/wav'});
}
