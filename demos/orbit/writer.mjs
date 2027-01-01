// What Orbit says is written by a point of light. It leaves the core (or the world on show
// in the Star Map), comes to where the words will stand, and runs along under them as the
// voice says them: each word lights up from its first letter to its last, and stays. When a
// phrase is full, the light sweeps back over it, the old words go, and the next phrase
// starts in the same place. When all is said it goes home.
//
// line() writes one phrase at a time in the line under the core. page() lights up a whole
// answer that stands in its card. Both follow a clock, which is the voice while it speaks.
import {timed,phrases} from './words.mjs';

const {min,max,hypot,atan2,exp}=Math;
// Seconds the light takes from the core to the first word, and back again.
const COME=.5,GO=.75;

export function makeWriter({line,light,from,still,loud=()=>0,home}){
    let job=null,raf=0,last=0,trip=null,seen=0,angle=0,tail=0,idle=0;
    const at={x:0,y:0};

    /* ---------- the light ---------- */
    // Places are kept in the box the light lives in, so that it moves with the page.
    const place=()=>light.offsetParent?.getBoundingClientRect()||{left:0,top:0};
    function show(speed,dt){
        const quick=k=>1-exp(-dt*k);
        tail+=(min(150,speed*.24)-tail)*quick(speed>30?16:7);
        light.style.transform=`translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) rotate(${angle.toFixed(3)}rad)`;
        light.style.setProperty('--tail',(tail/150).toFixed(3));
        light.style.setProperty('--loud',((.75+min(1,loud())*.75)*min(1,((job?.size||20)+6)/28)).toFixed(2));
        light.style.opacity=seen.toFixed(2);
    }
    // From here to a place that may move on the way. It arrives as it will go on, toward the right.
    function travel(to,seconds,{lift=0,done=null}={}){trip={x:at.x,y:at.y,to,seconds:max(.12,seconds),lift,done,k:0}}
    function fly(dt){
        const {x,y,to,seconds,lift,done}=trip,[tx,ty]=to(),k=trip.k=min(1,trip.k+dt/seconds),e=k<.5?2*k*k:1-(2-2*k)**2/2,u=1-e;
        const far=min(130,hypot(tx-x,ty-y)*.5),ax=x+(lift?26:0),ay=lift?y-lift:y+(ty-y)*.5,bx=tx-far*(lift?.5:1),by=ty-(lift||far*.12);
        const px=at.x,py=at.y;
        at.x=u**3*x+3*u*u*e*ax+3*u*e*e*bx+e**3*tx;at.y=u**3*y+3*u*u*e*ay+3*u*e*e*by+e**3*ty;
        if(hypot(at.x-px,at.y-py)>.4)angle=atan2(at.y-py,at.x-px);
        if(k===1){trip=null;done?.()}
        return hypot(at.x-px,at.y-py)/max(dt,.001);
    }
    // Where the light stands under a word, k of the way along it.
    function under(word,k){
        const o=place(),r=word.el.getBoundingClientRect();
        return [r.left-o.left+r.width*(word.rtl?1-k:k),r.top-o.top+r.height*.5+job.size*.47+3];
    }
    function start(){
        const o=place(),point=from?.();
        if(!point){[at.x,at.y]=under(job.words[0],0);at.x-=30;return}
        at.x=point[0]-o.left;at.y=point[1]-o.top;angle=Math.PI/2;
    }

    /* ---------- the words ---------- */
    function fill(box,words,veiled){
        box.replaceChildren(...words.flatMap((word,i)=>{
            const el=word.el=document.createElement('span');
            word.rtl=/\p{Script=Arabic}/u.test(word.text);
            el.textContent=word.text;
            if(veiled)el.className='veil';
            return i?[' ',el]:[el];
        }));
        job.size=parseFloat(getComputedStyle(box).fontSize)||16;
    }
    // The words that have been said go, the last first, as the light sweeps back over them.
    function sweep(box){
        const old=box.cloneNode(true);
        old.removeAttribute('id');old.removeAttribute('role');old.setAttribute('aria-hidden','true');
        old.classList.add('leaving');
        const o=place(),r=box.getBoundingClientRect();
        Object.assign(old.style,{left:r.left-o.left+'px',top:r.top-o.top+'px',width:r.width+'px'});
        const words=[...old.children];
        words.forEach((word,i)=>word.style.setProperty('--wait',((words.length-1-i)/words.length*170).toFixed()+'ms'));
        box.parentNode.append(old);
        setTimeout(()=>old.remove(),520);
    }
    function turn(k,quiet){
        const {box,parts}=job,before=job.part>=0;
        if(before&&!quiet)sweep(box);
        job.part=k;job.words=parts[k];job.next=0;
        fill(box,job.words,!quiet);
        if(before&&seen&&!quiet){const first=job.words[0];travel(()=>under(first,0),max(.16,first.at-parts[k].from),{lift:job.size*1.1})}
    }
    // What the clock says has been said lights up. The word being said is lit up to where the voice is.
    function light_up(t){
        const {words}=job;
        while(job.next<words.length&&words[job.next].at<=t){
            const word=words[job.next],{classList,style}=word.el,k=(t-word.at)/max(.05,word.to-word.at);
            if(k<1){classList.remove('veil');classList.add('now');style.setProperty('--k',(k*100).toFixed(1)+'%');return}
            classList.remove('veil','now');
            // Warm for a moment as it is said, then as cool as the rest.
            if(t<Infinity){classList.add('said');setTimeout(()=>classList.remove('said'),140)}
            job.next++;
        }
    }

    /* ---------- one frame ---------- */
    function frame(now){
        raf=requestAnimationFrame(frame);
        const dt=min(.05,(now-last)/1000||0),calm=still();last=now;
        if(!job){
            // Nothing is being written: the light ends its way home and goes out.
            if(trip)show(fly(dt),dt);
            seen=max(0,seen-dt/(trip?1.4:.22));light.style.opacity=seen.toFixed(2);
            if(!seen){cancelAnimationFrame(raf);raf=0;trip=null}
            return;
        }
        // Something else took the place of the words.
        if(!job.words[0]?.el.isConnected){rest();return}
        const t=job.clock();
        if(job.parts){
            let k=0;while(k<job.parts.length-1&&job.parts[k+1].from<=t)k++;
            if(k!==job.part)turn(k,calm||job.plain);
        }
        if(calm||job.plain){
            for(const {el} of job.words)el.className='';
            seen=0;light.style.opacity=0;
            if(t===Infinity||!job.parts||job.part===job.parts.length-1)rest();
            return;
        }
        light_up(t);
        const word=job.words[min(job.next,job.words.length-1)],done=job.next>=job.words.length;
        if(!seen&&!trip&&!done){start();travel(()=>under(job.words[0],0),COME)}
        seen=min(1,seen+dt/.16);
        let speed;
        if(trip)speed=fly(dt);
        else{
            // Along the words, and quickly to the start of the next line.
            const [x,y]=under(word,done?1:max(0,min(1,(t-word.at)/max(.05,word.to-word.at)))),k=1-exp(-dt*(Math.abs(y-at.y)>job.size*.6?17:26)),px=at.x,py=at.y;
            at.x+=(x-at.x)*k;at.y+=(y-at.y)*k;speed=hypot(at.x-px,at.y-py)/max(dt,.001);
            const way=speed>14?atan2(at.y-py,at.x-px):0;
            angle+=Math.atan2(Math.sin(way-angle),Math.cos(way-angle))*(1-exp(-dt*20));
        }
        show(speed,dt);
        // All is said: a breath, and the light goes back to where it came from.
        idle=done&&(!job.parts||job.part===job.parts.length-1)?idle+dt:0;
        if(idle>.35)rest(true);
    }
    function rest(back=false){
        job=null;idle=0;
        const point=back&&from?.();
        if(point){const o=place();travel(()=>[point[0]-o.left,point[1]-o.top],GO,{done:home})}else trip=null;
    }
    function begin(next){
        const going=job;
        job=next;idle=0;
        if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}
        // Another answer in the middle of one: the light goes straight to the new words.
        if(seen&&(going||trip))trip=null;
    }
    return {
        // An answer without a card, a phrase at a time. clock: seconds since it began to be said,
        // below 0 while it waits for its voice. plain: every phrase appears whole, without the light.
        // brisk: written this much faster than it would be said, each phrase staying as long as it would last.
        // Returns when a moment of the recording is written, for what comes out with the words.
        line(item,{clock,plain=false,brisk=1}){
            // The voice has come for a line that was waiting: only the clock changes.
            if(job?.item===item&&job.box===line&&job.brisk===brisk&&!job.plain&&!plain){job.clock=clock;return job.when}
            line.classList.add('line');line.classList.remove('quiet');
            const width=line.clientWidth||600,size=parseFloat(getComputedStyle(line).fontSize)||16;
            const parts=phrases(timed(item),max(44,min(108,width/(size*.5)*(width<460?3:2)*.88)));
            // A phrase makes way in the breath before the next one, late enough to have been read
            // and early enough for the light to be there in time.
            parts.forEach((part,i)=>{part.from=i?part[0].at-min(.34,max(.08,(part[0].at-parts[i-1].at(-1).to)*.7)):0});
            if(brisk>1)for(const part of parts){const start=part[0].at;for(const word of part){word.at=start+(word.at-start)/brisk;word.to=start+(word.to-start)/brisk}}
            const when=t=>{let k=parts.length-1;while(k&&parts[k][0].at>t+.05)k--;const start=parts[k][0].at;return start+(t-start)/brisk};
            begin({item,box:line,parts,part:-1,words:[],next:0,clock,plain,brisk,when});
            turn(0,plain||still());
            return when;
        },
        // A whole answer that stands in a card.
        page(box,item,{clock,brisk=1}){
            const words=timed(item);
            if(brisk>1)for(const word of words){word.at/=brisk;word.to/=brisk}
            begin({item,box,parts:null,words,next:0,clock,plain:false});
            fill(box,words,!still());
        },
        // Another text takes the line.
        free(){line.classList.remove('line');if(job?.box===line)rest()},
        // Nothing is being said any more.
        stop(){if(job)rest()},
        get writing(){return !!job}
    };
}
