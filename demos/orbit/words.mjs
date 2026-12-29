// When each word of an answer is said, and how a long answer is cut into phrases that
// can stand on the screen one at a time.
import levels from './levels.mjs';
import cues from './cues.mjs';

export const slug=item=>(item.clip||item.title).toLowerCase().replace(/[^a-z0-9]+/g,'-');
const sentences=text=>text.split(/(?<=[.!?])\s+(?=[A-Z0-9“])/);
// Below this share of its loudest moment, the voice is silent. A frame of levels.mjs is 50 ms.
const SILENT=6,FRAME=20;

// Seconds from the start of the recording to its last sound.
export function duration(item){
    const heard=levels[slug(item)];
    if(!heard)return item.answer.length*.062;
    let end=heard.length;
    while(end&&heard[end-1]<=SILENT)end--;
    return end/FRAME;
}

// Every word with the second it starts and ends at. The recordings say when a sentence
// begins (cues.mjs) and how loud the voice is all along (levels.mjs). Inside a sentence the
// words move on only while the voice is heard, and a comma is matched with the pause that
// the voice makes for it, so that a word never runs ahead of a breath.
export function timed(item){
    const heard=levels[slug(item)],starts=cues[slug(item)]?.sentences,out=[];
    let clock=0;
    sentences(item.answer).forEach((part,i,all)=>{
        const words=part.split(/\s+/),weight=words.map(word=>word.replace(/[^\p{L}\p{N}]/gu,'').length+2),total=weight.reduce((a,b)=>a+b);
        let moments;
        if(heard&&starts?.length===all.length)moments=listen(words,weight,total,heard,Math.round(starts[i]*FRAME),Math.round((starts[i+1]??heard.length/FRAME)*FRAME));
        else{
            // Without a recording, the pace of someone who reads aloud.
            let read=0;const length=part.length*.062;
            moments=words.map((_,j)=>{const at=clock+read/total*length;read+=weight[j];return at});
            clock+=length+.36;moments.push(clock-.36);
        }
        words.forEach((text,j)=>out.push({text,at:moments[j],to:moments[j+1],sentence:i,last:j===words.length-1}));
    });
    return out;
}
function listen(words,weight,total,heard,from,to){
    let a=from,b=Math.min(heard.length,to);
    while(a<b&&heard[a]<=SILENT)a++;
    while(b>a&&heard[b-1]<=SILENT)b--;
    const loud=k=>heard[k]>SILENT,voiced=(s,e)=>{let n=0;for(let k=s;k<e;k++)n+=loud(k);return n},whole=voiced(a,b)||1;
    const pauses=[];
    for(let k=a;k<b;k++)if(!loud(k)){let e=k;while(e<b&&!loud(e))e++;if(e-k>1)pauses.push([k,e]);k=e}
    // The pause for each comma: a long one, near the place where the text expects it.
    const marks=[[0,a,a]];
    let read=0;
    words.forEach((word,j)=>{
        read+=weight[j];
        if(!/[,;:]$/.test(word)||j===words.length-1)return;
        let best=null,score=-1;
        for(const [s,e] of pauses){
            const off=Math.abs(voiced(a,s)/whole-read/total);
            if(s>=marks.at(-1)[2]&&off<.14&&(e-s)*.12-off*9>score){score=(e-s)*.12-off*9;best=[read,s,e]}
        }
        if(best)marks.push(best);
    });
    marks.push([total,b,b]);
    // Between two marks the letters are spread over the time in which the voice is heard.
    const second=(share,m)=>{
        const [x0,,s]=marks[m],[x1,e]=marks[m+1];
        let left=(share-x0)/(x1-x0)*voiced(s,e),k=s;
        while(k<e&&(left>0||!loud(k))){if(loud(k))left--;k++}
        return Math.min(e,k+Math.min(0,left))/FRAME;
    };
    const out=[];
    let m=0;read=0;
    for(let j=0;j<words.length;j++){
        while(m<marks.length-2&&read>=marks[m+1][0])m++;
        out.push(second(read,m));read+=weight[j];
    }
    out.push(b/FRAME);
    return out;
}

// The second at which each sentence begins.
export const begins=item=>timed(item).filter(({sentence},i,all)=>!i||all[i-1].sentence!==sentence).map(({at})=>at);

// When each window and label of an answer comes out. A label comes with the words that say it,
// also when they are other words, like “asks before anything” for “Asks permission”. One that
// is not said at all has its share of the way from cues.mjs.
export function moments(item){
    const pieces=cues[slug(item)]?.pieces,labels=item.labels||[];
    if(!pieces||!labels.length)return pieces;
    const words=timed(item),first=pieces.length-labels.length;
    return pieces.map((at,i)=>i<first?at:named(words,labels[i-first].label)??at);
}
const plain=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]/gu,''),SMALL=/^(the|and|its|your|each|every|one|for|with|not)$/;
// Two forms of one word: “quizzes” and “quiz”, “incidents” and “incident”.
const alike=(a,b)=>{const n=Math.max(4,Math.min(a.length,b.length)-1);return a.slice(0,n)===b.slice(0,n)};
// Where most of a label's words are said, and closest together. Null if none is.
function named(words,label){
    const parts=label.split(/\s+/).map(plain).filter(part=>part.length>2&&!SMALL.test(part)),said=words.map(({text})=>plain(text));
    let best=0,at=null;
    said.forEach((word,i)=>{
        if(!parts.some(part=>alike(part,word)))return;
        const near=said.slice(i,i+parts.length+3),places=parts.map(part=>near.findIndex(word=>alike(part,word))).filter(place=>place>=0),score=places.length-Math.max(...places)*.1;
        if(score>best){best=score;at=Math.max(0,words[i].at-.12)}
    });
    return at;
}

// The words as phrases of at most so many letters. A phrase ends with a sentence, or
// where a long sentence can be cut: at a comma, before a small joining word, or between
// two words. A sentence of a few words joins its neighbour, and a short question the answer
// after it. What easily fits stays whole.
const JOIN=/^(and|or|but|so|that|which|who|where|when|while|until|then|with|without|from|for|in|at|on|to|into|over|before|after|because|if)$/i;
// A phrase does not end on a word that leans on the next one.
const LEANS=/^(a|an|the|and|or|but|of|to|in|on|at|for|with|from|by|as|what|that|which|who|how|when|where|if|is|are|was|its|his|their|your|every|each|no|not)$/i;
export function phrases(words,limit){
    const size=list=>list.reduce((n,{text})=>n+text.length+1,-1);
    if(size(words)<=limit*.8)return [words];
    const out=[];
    for(let i=0;i<words.length;){
        let end=i;while(!words[end].last)end++;
        let part=words.slice(i,end+1);i=end+1;
        for(let left=size(part);left>limit;left=size(part)){
            // As even as they can be, so that no phrase is one lonely word.
            const ideal=left/Math.ceil(left/limit);
            let cut=0,best=-Infinity,n=0;
            part.forEach(({text},j)=>{
                n+=text.length+1;
                if(j===part.length-1||n-1>limit)return;
                const score=(/[,;:]$/.test(text)?18:JOIN.test(part[j+1].text)?9:0)-(LEANS.test(text)?12:0)-Math.abs(n-ideal)*.6;
                if(score>best){best=score;cut=j+1}
            });
            out.push(part.slice(0,cut));part=part.slice(cut);
        }
        const before=out.at(-1);
        if(before&&(size(before)<24||size(part)<20&&!part.at(-1).text.endsWith('?'))&&size(before)+size(part)<limit)before.push(...part);
        else out.push(part);
    }
    return out;
}
