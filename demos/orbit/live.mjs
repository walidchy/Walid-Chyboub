// The answers that Orbit works out on the spot. Each is an item like those of
// knowledge.mjs. What it says is put together from recordings: small ones
// (bits.mjs) and whole answers. parts holds their names in order, and joined.mjs
// plays them as one.
import {projects,builds,index,internships,limits,proofs,reasons,online,offline,code,install} from './knowledge.mjs';
import {facts,uses as used} from './facts.mjs';
import {bits,slugOf} from './bits.mjs';
import {written,DRAWN} from './requests.mjs';
import {RUDE} from './conversation.mjs';
import {plain} from './recall.mjs';

const byTitle=title=>index.find(item=>item.title===title);
const ALL='What can I ask?';
// parts: names of small recordings, or whole items. more: as for any item.
export function made(title,parts,more={}){
    const said=parts.map(part=>typeof part==='string'?{bit:part,text:bits.get(part)}:{item:part,text:part.answer});
    return {title,answer:said.map(({text})=>text).join(' '),clip:'live '+said.map(({bit,item})=>bit||item.clip||item.title).join(' '),parts:said,links:[],chat:true,samples:'',ask:[ALL],...more};
}
// A recorded line with another text or picture than its own: "There you are. 12 × 8 = 96"
const like=(title,more={},turn=0)=>{const all=index.filter(item=>item.title===title),item=all[turn%all.length];return {...item,...more}};

/* ---------- the clock ---------- */
// where: {zone, place} for the clock of another place, {} for one that Orbit does not know.
export function time(where,now=new Date(),locale){
    if(where&&!where.zone)return like('No clock there');
    const timeZone=where?.zone,[hour,minute]=new Intl.DateTimeFormat('en-GB',{hour:'numeric',minute:'numeric',hourCycle:'h23',timeZone}).formatToParts(now).filter(({type})=>type!=='literal').map(({value})=>+value);
    // The core draws it as the visitor's own clock would show it.
    const shown=new Intl.DateTimeFormat(locale,{hour:'numeric',minute:'2-digit',timeZone}).formatToParts(now).filter(({type})=>type!=='dayPeriod').map(({value})=>value).join('').trim();
    return made('The time',['hour-'+(hour%12||12),minute<10?'minute-'+minute:'number-'+minute],{answer:'It is '+shown+(where?' in '+where.place:'')+'.',picture:{text:plainly(shown)},ask:[where?'What time is it?':'What time is it in Tokyo?','What day is it?','Projects']});
}
// by: days from today.
export function date(by,now=new Date()){
    const day=new Date(now.getFullYear(),now.getMonth(),now.getDate()+(by||0)),month=day.toLocaleDateString('en-GB',{month:'short'}).toUpperCase().slice(0,3);
    const picture={text:day.getDate()+' '+month},ask=['What time is it?','Newest project',ALL];
    if(by)return like('Result',{answer:'There you are. '+day.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}).replace(/(?<=^\p{L}+) /u,', ')+'.',picture,ask});
    return made('The date',['day-'+day.getDay(),'of-'+day.getDate()],{picture,ask});
}
// The days from today to the next time it is that day of that month.
export function until([month,day],now=new Date()){
    const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()),then=[0,1].map(years=>Date.UTC(now.getFullYear()+years,month-1,day)).find(at=>at>=today),n=(then-today)/864e5;
    const picture={text:String(n)},ask=['What day is it?','Fireworks','Projects'];
    return n<=100?made('Days',['makes','number-'+n],{answer:'That would be '+n+(n===1?' day.':' days.'),picture,ask}):like('Result',{answer:'There you are. '+n+' days.',picture,ask});
}
// Digits of other scripts as 0 to 9, which the typeface has.
const plainly=text=>text.replace(/[٠-٩]/g,digit=>'٠١٢٣٤٥٦٧٨٩'.indexOf(digit)).replace(/[^\d:.]/g,'');

/* ---------- sums and chance ---------- */
export function sum({value,text}){
    if(!Number.isFinite(value))return like('No result',{sum:true});
    const shown=written(value),ask=['What is 15% of 240?','Flip a coin',ALL],picture={text:shown.length>9?shown.slice(0,9):shown};
    // Up to a hundred the result is said; any other number is written and drawn.
    if(Number.isInteger(value)&&value>=0&&value<=100)return made('A sum',['makes','number-'+value],{answer:text+' makes '+shown+'.',picture,ask,sum:true});
    return like('Result',{answer:'There you are. '+text+' = '+shown,picture,ask,sum:true});
}
const chance=n=>Math.floor(Math.random()*n),rude=text=>RUDE.test(plain(text));
export const coin=(side=chance(2))=>like(side?'Tails':'Heads',{picture:{text:side?'TAILS':'HEADS'}});
export const dice=(n=1+chance(6))=>made('A dice',['rolled','number-'+n],{picture:{text:String(n)},again:'dice',ask:['Again','Flip a coin','Let us play']});
export const pick=([from,to]=[1,100],n=from+chance(to-from+1))=>n>=0&&n<=100?made('A number',['say','number-'+n],{picture:{text:String(n)},again:'pick',value:[from,to],ask:['Again','Guess my number','Flip a coin']}):like('Result',{answer:'There you are. '+written(n),picture:{text:written(n)},again:'pick',value:[from,to]});
export const choice=(two,n=chance(2))=>two.some(rude)?like('Rather not'):like('This one',{answer:'This one: '+two[n]+'. Do not ask me why.',picture:{text:two[n]}});

/* ---------- drawing ---------- */
// what: {icon} or {text}. A word that is too long for the threads is not started.
export function drawing(what,turn=0){
    if(what.any){const all=Object.keys(DRAWN);return drawing({icon:all[chance(all.length)]},turn)}
    if(what.text&&rude(what.text))return like('Rather not');
    if(what.text&&what.text.length>14)return like('Too long');
    const {spelled,...picture}=what,ask=['Draw a rocket','Draw a cat',ALL];
    return spelled?like('Only spelled',{picture,drawn:true,ask}):like('As you wish',{picture,drawn:true,ask},turn);
}

// A visitor's name, written by the core: as it is given, when it is asked for, and for someone they greet.
export const named=(name,title='Written down')=>rude(name)?like('Rather not'):like(title,{picture:{text:name},keep:true});

/* ---------- one project ---------- */
// Where it can be opened, read and started, with the link that goes with each.
export function about(kind,i){
    const {live,code:source,run}=facts[i],page=projects[i].links[0],own=(item,...links)=>({...item,links:[...links,page].map(link=>[...link])});
    switch(kind){
        case 'online':return live?own(online[i],['Live demo',live]):projects[i].title==='Security Lab'?limits[i]:own(offline[i],['Run it',source+run],['Code',source]);
        case 'code':return own(code[i],['Code',source]);
        case 'install':return own(install[i],['How to run it',source+run],['Code',source]);
        case 'limits':return limits[i];
        case 'proof':return proofs.find(item=>item.project===i)||null;
        case 'why':return reasons.find(item=>item.project===i)||null;
    }
}
// "Does Aman use React?": yes, no, or underneath, and then how it is built.
export function verdict(i,name){
    const says=used(i,name),built=builds[i];
    return made(projects[i].title,[says,built],{chat:false,project:i,links:projects[i].links,labels:built.labels,ask:built.ask,verdict:says});
}

/* ---------- several projects ---------- */
// Which projects have all of these, any of these, and none of those. A want is [name, the projects it holds for].
export function sift({want=[],not=[],any=false}){
    const ids=projects.map((_,i)=>i).filter(i=>(!want.length||want[any?'some':'every'](([,list])=>list.includes(i)))&&!not.some(([,list])=>list.includes(i)));
    const names=want.map(([name])=>name).join(any?' or ':' + ')+(not.length?(want.length?', without ':'Without ')+not.map(([name])=>name).join(' and '):'');
    return found(names,ids);
}
export function found(title,ids){
    const ask=['Next project','Projects',ALL],links=ids.slice(0,3).flatMap(i=>projects[i].links);
    if(!ids.length)return made(title,['none'],{chat:false,topic:0,list:[],links:[['All projects','/#archive']],ask:['Projects','Skills',ALL],found:ids});
    // The only one is shown as itself.
    if(ids.length===1){const only=projects[ids[0]];return made(title,['found-1',only],{chat:false,project:ids[0],labels:only.labels,links:only.links,ask:only.ask,found:ids})}
    const names=ids.length>6?['around']:ids.map((i,n)=>(n===ids.length-1?'last-':'name-')+slugOf(projects[i].title));
    return made(title,['found-'+ids.length,...names],{chat:false,topic:0,list:ids,links,ask:[projects[ids[0]].title,...ask].slice(0,3),found:ids});
}

/* ---------- one line after another ---------- */
// Lines that follow each other in one breath, with what the core draws at each sentence.
export function chain(title,items,more={}){
    const shots=items.flatMap(item=>{const n=item.answer.split(/(?<=[.!?])\s+(?=[A-Z0-9“])/).length;return item.shots||Array(n).fill(item.picture||null)});
    return made(title,items,{shots,ask:items.at(-1).ask,...more});
}
export {like,byTitle,internships};
