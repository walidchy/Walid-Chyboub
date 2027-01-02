// The games that Orbit plays: it finds the number a visitor thinks of, asks which project
// is meant, tells riddles, plays rock paper scissors, keeps a door like the guard of Assas,
// and answers a knock-knock joke. While a game is on, it hears every sentence first.
// hear() gives what Orbit says next, or null when the sentence is no move in it; knows()
// only says whether it is one, and again() what a move would be. over is true once the game
// has ended.
import {made,like,byTitle,named} from './live.mjs';
import {understand} from './understand.mjs';
import {plain,spaced,called} from './recall.mjs';
import {slugOf} from './bits.mjs';
import {readSum} from './requests.mjs';
import {projects,index} from './knowledge.mjs';

const STOP=/^(?:please )?(?:stop|quit|exit|enough|cancel|end|leave|(?:i )?give up|no more|i am done|i m done|stop (?:it|the game|playing)|end the game|arrete|arrete le jeu|j abandonne|ca suffit|safi|baraka|7bes|7bess|hbes|سكت|صافي|باراكا|وقف|حبس)$/;

/* ---------- a number from one to a hundred ---------- */
// "Too small" asks for more, and "plus petit" for less.
const LESS=/\b(lower|less|smaller|down|below|under|too (high|big|much|large)|moins|plus (petit|bas)|trop (grand|haut|gros)|en dessous|9ell|9el|a9el|a9al|sgher|sghar|asghar|hbet|t7t|te7t|nzel|n9es|na9es)\b|اقل|صغر|تحت|نزل|هبط|نقص/;
// Speech recognition writes "hire" for "higher".
const MORE=/\b(higher|hire|more|bigger|greater|larger|up|above|over|too (low|small|little)|plus|trop (petit|bas)|au dessus|kter|ktar|kber|kbar|akbar|tle3|fou9|fo9|zid)\b|كثر|كتر|كبر|فوق|طلع|زيد/;
const FOUND=/\b(yes|yeah|yep|yup|correct|right|exactly|that is it|that s it|thats it|found it|you (got|found) it|bingo|bravo|well done|oui|c est (ca|lui|bon|juste)|exact|trouve|ah|iyeh|iyih|hiya|hada|hadak|s7i7|sahih|nit)\b|نعم|^اه|ايه|اييه|صحيح|بالضبط|هو هذا|هاداك|لقيتيه/;
const NUMBER=/^(?:it is |it s |c est |hiya |howa )?(\d{1,3})$/;
const MOVES=['Lower','Higher','Yes'].map(label=>({label,ask:label}));

export function guessing(){
    let from=1,to=100,number=0,turn=0;
    const game={over:false,
        hear(question){
            const said=called(question),own=NUMBER.exec(said);
            if(STOP.test(said))return end('Another time');
            // A visitor who gives the number away is asked about that one.
            if(own&&+own[1]!==number&&+own[1]>=from&&+own[1]<=to)from=to=+own[1];
            else if(LESS.test(said))to=number-1;
            else if(MORE.test(said))from=number+1;
            else if(FOUND.test(said)||own&&+own[1]===number)return end('Guess found',{picture:{text:String(number)}});
            else return null;
            return from>to?end('Guess lost'):guess();
        },
        knows:question=>[STOP,LESS,MORE,FOUND,NUMBER].some(move=>move.test(called(question))),
        again:()=>({...like('Guess unclear'),picture:{text:String(number)},labels:MOVES,keep:true})
    };
    const end=(title,more={})=>{game.over=true;return {...like(title),...more}};
    // Halfway between what is left. The core draws the number as it is said.
    function guess(first=false){
        number=from+to>>1;
        const [bit,word]=[['then','Then'],['how-about','How about'],['perhaps','Perhaps']][turn++%3],picture={text:String(number)},more={labels:MOVES,keep:true,ask:byTitle('Guess').ask};
        return first?made('Guess',[byTitle('Guess'),'say','number-'+number],{...more,shots:[null,null,null,picture]}):made('Guess on',[bit,'number-'+number],{...more,answer:word+' '+number+'?',picture});
    }
    game.first=guess(true);turn=0;
    return game;
}

/* ---------- five questions ---------- */
const QUESTIONS=[['Quiz one',['AutoSphere','LifeOS','MovieSports'],0],['Quiz two',['Sentinel AI','Security Lab','AMAN'],1],['Quiz three',['NEXUS','GENESIS','ATHAR'],1],['Quiz four',['Books Library','NotebookCW','Daleel'],2],['Quiz five',['DevBrain AI','ATHAR','Food Relay'],1]];
const PASS=/^(?:skip|pass|next|next (?:one|question)|skip (?:it|this one)|(?:i )?(?:do not|don t|dont) know|no idea|i have no idea|je (?:ne )?sais pas|passe|suivante?|ma ?3reftch|ma n3ref|ما عرفتش|ما نعرف|دوز)$/;
// A question of the visitor's own is not an answer to Orbit's.
const ASKS=/^(?:what|how|why|who|when|where|does|is|can|tell|show|open|explain|describe|visit|take|c est quoi|comment|pourquoi|est ce|montre|ouvre|chno|achno|kifach|3lach|wrini|شنو|كيفاش|علاش|وريني)(?!\p{L})/u;

export function quizzing(){
    let at=0,score=0,streak=0,missed=0;
    const sign=title=>({icon:slugOf(title)});
    // The verdict on the last answer, if there is one, and the next question with its three choices.
    function question(lead=[],shots=[]){
        const [title,names]=QUESTIONS[at],[a,b,c]=names.map(slugOf),number={text:String(at+1)};
        return made('Question '+(at+1),[...lead,byTitle(title),'name-'+a,'name-'+b,'or-'+c],{shots:[...shots,number,number],ask:names,labels:names.map(label=>({label,ask:label})),keep:true});
    }
    function judge(chosen){
        const [,names,right]=QUESTIONS[at],hit=chosen===names[right],shown=sign(names[right]);
        streak=hit?streak+1:0;score+=hit;
        const verdict=hit?like('Quiz right',{},streak===3?2:score%2):like('Quiz wrong',{},missed++%2),said=hit?[verdict]:[verdict,'was-'+slugOf(names[right])],shots=hit?[shown]:[null,shown];
        if(++at<QUESTIONS.length)return question(said,shots);
        game.over=true;
        const last=byTitle(score===5?'Quiz perfect':score>2?'Quiz good':'Quiz poor'),{ask,yes,no,again,act}=last,result={text:score+'/5'};
        return made('Result of the quiz',[...said,last],{shots:[...shots,...last.answer.split(/(?<=[.!?]) /).map(()=>result)],ask,yes,no,again,act});
    }
    const named=(said,current)=>{
        const words=called(said);
        return ASKS.test(words)||words.split(' ').length>5?-1:understand(said,{current}).item?.project??-1;
    };
    const game={over:false,first:question([byTitle('Quiz')],[null]),
        hear(said,current){
            const words=called(said),names=QUESTIONS[at][1];
            if(STOP.test(words)){game.over=true;return like('Another time')}
            if(PASS.test(words))return judge(null);
            const project=named(said,current);
            return project<0?null:judge(projects[project].title);
        },
        knows:said=>STOP.test(called(said))||PASS.test(called(said))||named(said)>=0,
        again:()=>question()
    };
    return game;
}

/* ---------- riddles ---------- */
// Each with its solution, as people say it, and what the core draws with that.
const RIDDLES=[
    ['one',/\b(keyboards?|pianos?|clavier|klavier|kalafi)\b|كلافي|لوحه المفاتيح|بيانو/,{icon:'keyboard'}],
    ['two',/\b(clocks?|watch(es)?|horloge|montre|pendule|magana|mongala|sa3a)\b|مكانه|ساعه/,{icon:'clock'}],
    ['three',/\b(towels?|serviette|fota|fouta|mendil)\b|فوطه|منشفه|منديل/,{text:'TOWEL'}],
    ['four',/\b(age|ages|years|3mr\w*|3omr\w*|l3mer|l3mr)\b|عمر/,{text:'AGE'}],
    ['five',/\b(sponges?|eponge|jeffafa|ponja|bonja|sfenja)\b|سفنج|بونج|جفاف/,{text:'SPONGE'}],
    ['six',/\b(echo\w*|sada)\b|صدي|^(?:(?:you|it is|it s|is it|c est|toi|nta|orbit|نتا|اوربيت) ?)+$/,{text:'ECHO'}]
];
const REVEAL=/\b(give up|answer|solution|tell me|what is it|what s that|what is that|langue au chat|reponse|jawab|ljawab|goul liya|chno hiya|chno howa)\b|جواب|قول ليا|شنو هي|شنو هو|غلبتيني|عييت/;
// What is no answer: a question, an order, a sum, a thing to draw.
const elsewhere=(said,words)=>{
    if(ASKS.test(words))return true;
    const {action,item}=understand(said);
    return !!(action&&words.includes(' ')||item?.drawn||item?.sum);
};
// "Is it a door?" is an answer, and not a question.
const GUESS=/^(?:is it|is that|would it be|could it be|est ce que c est|est ce|c est|wach (?:hiya|howa)|واش (?:هي|هو)) /;
let told=0;
export function riddling(){
    const [name,solved,picture]=RIDDLES[told++%RIDDLES.length],solution=byTitle('Solved '+name);
    let tried=false;
    const mark={picture:{text:'?'},keep:true};
    // The solution, after what is said of the answer that was given.
    const reveal=(verdict,act)=>{
        game.over=true;
        const said=verdict?[verdict,solution]:[solution],{ask,again}=solution;
        return made('Solved',said,{shots:[...verdict?[null]:[],...solution.answer.split(/(?<=[.!?]) /).map(()=>picture)],ask,again,act});
    };
    const game={over:false,first:{...byTitle('Riddle '+name),...mark},
        hear(said){
            const words=called(said);
            // Its own name is one of the answers, and called() takes that away.
            if(solved.test(words)||solved.test(spaced(plain(said))))return reveal(like('Quiz right'),'cheer');
            if(REVEAL.test(words)||PASS.test(words))return reveal();
            if(STOP.test(words)){game.over=true;return like('Another time')}
            // Anything may be meant as an answer, unless it asks for something else.
            if(!GUESS.test(words)&&(elsewhere(said,words)||understand(said).exact))return null;
            if(tried)return reveal(like('Quiz wrong'));
            tried=true;
            return {...like('Riddle again'),...mark};
        },
        knows:()=>true,
        again:()=>({...byTitle('Riddle '+name),...mark})
    };
    return game;
}

/* ---------- rock, paper, scissors ---------- */
// Each one is beaten by the next.
const HANDS=[['Rock',/\b(rocks?|stones?|pierre|caillou|7ajra|hajra|7jra)\b|حجر/,'stone'],['Paper',/\b(papers?|papier|feuille|war9a|warqa|wer9a|kaghet)\b|ورق|كاغيط/,'paper'],['Scissors',/\b(scissors?|ciseaux?|m9es|mqes|m9as|m9ess)\b|مقص/,'scissors']];
const SHOWN=HANDS.map(([label])=>({label,ask:label})),WINS=3;
export function showing(draw=()=>Math.floor(Math.random()*3)){
    const score=[0,0],more={labels:SHOWN,ask:SHOWN.map(({ask})=>ask),keep:true};
    let round=0;
    const game={over:false,first:{...like('Hands'),...more},
        hear(said){
            const words=called(said),own=HANDS.findIndex(([,pattern])=>pattern.test(words));
            if(own<0&&STOP.test(words)){game.over=true;return like('Another time')}
            if(own<0)return null;
            // 0: the same, 1: the visitor's hand wins, 2: Orbit's does.
            const mine=draw(),won=(own-mine+3)%3,[title,,icon]=HANDS[mine];
            if(won)score[won-1]++;
            const verdict=like(won?won===1?'Hands yours':'Hands mine':'Hands even',{},round++),shots=[{icon},{text:score.join(':')}];
            game.over=score.includes(WINS);
            if(!game.over)return made('Hands on',[like(title),verdict],{...more,shots});
            const last=byTitle(score[0]===WINS?'Hands won':'Hands lost'),{ask,again,yes,act}=last;
            return made('Hands over',[like(title),last],{shots:[shots[0],shots[1],shots[1]],ask,again,yes,act});
        },
        knows:said=>STOP.test(called(said))||HANDS.some(([,pattern])=>pattern.test(called(said))),
        again:()=>({...like('Hands'),...more})
    };
    return game;
}

/* ---------- a door with three bolts ---------- */
// As in Assas: a right answer pulls a bolt, a wrong one brings the result and another sum.
const DOOR=['door-open','door-1','assas','door-3'].map(icon=>({icon})),LEAD=/^(?:it is|it s|that is|that s|is it|makes?|equals?|c est|ca fait|hiya|howa|kat3ti|kaydir|هي|هو|كتعطي|كيدير) /;
export function guarding(draw=n=>Math.floor(Math.random()*n)){
    let left=3,turn=0,sum=null;
    // One sum from the tables, or now and then an addition, and never the same twice in a row.
    function another(){
        const last=sum?.text;
        do{
            const [a,sign,b]=draw(3)?[2+draw(8),'×',3+draw(7)]:[12+draw(28),'+',5+draw(25)];
            sum={text:a+' '+sign+' '+b,value:sign==='×'?a*b:a+b};
        }while(sum.text===last);
    }
    // What is said of the last answer, and then the next sum, which the core draws.
    function ask(title,lead=[],shots=[]){
        const turns=index.filter(item=>item.title==='Guard asks').length,asks=like('Guard asks',{},left===1?turns-1:Math.min(turn++,turns-2)),shown={text:sum.text};
        const said=[...lead,asks],written={'What does this make?':'What does '+sum.text+' make?','And this?':'And '+sum.text+'?','The last one.':'The last one: '+sum.text+'.'}[asks.answer];
        const item=made(title,said,{shots:[...shots,shown],ask:['Skip','Stop'],keep:true});
        return {...item,answer:item.answer.slice(0,-asks.answer.length)+written};
    }
    function judge(value){
        if(value===sum.value){
            if(!--left){game.over=true;return {...like('Guard opens'),shots:[{text:String(value)},DOOR[0],DOOR[0]]}}
            another();
            return ask('The next bolt',[like('Guard pulls',{},2-left)],[DOOR[left],DOOR[left]]);
        }
        const result=sum.value;
        another();
        return ask('The bolt stays',[like('Guard stays'),'makes','number-'+result],[null,DOOR[left],{text:String(result)}]);
    }
    const number=said=>{const words=called(said).replace(LEAD,'');return NUMBER.test(words)?+NUMBER.exec(words)[1]:readSum('0 + '+words)?.value};
    another();
    const game={over:false,first:ask('Guard',[like('Guard')],[DOOR[3],DOOR[3]]),
        hear(said){
            const words=called(said),value=number(said);
            if(STOP.test(words)){game.over=true;return like('Another time')}
            if(PASS.test(words))return judge(null);
            return value===undefined?null:judge(value);
        },
        knows:said=>STOP.test(called(said))||PASS.test(called(said))||number(said)!==undefined,
        again:()=>{turn=0;return ask('The same sum')},
        // For the tests: what the door is waiting for.
        get wanted(){return sum.value}
    };
    return game;
}

/* ---------- knock, knock ---------- */
export function knocking(){
    let name='';
    const game={over:false,first:{...like('Who is there'),keep:true},
        hear(said){
            const words=called(said);
            if(STOP.test(words)){game.over=true;return like('Another time')}
            if(elsewhere(said,words))return null;
            if(name){game.over=true;return like('Knocked')}
            name=said.trim().replace(/^(?:it['’]?s|it is|i am|i['’]m|c['’]est|ana|أنا|انا)\s+/i,'').replace(/[.!?…]+$/,'').slice(0,40);
            // What Orbit does not write, it does not say either.
            const {picture}=named(name);
            if(!picture){game.over=true;return like('Rather not')}
            return {...like('Who'),answer:name+'… and who might that be?',picture:name.length>14?null:picture,keep:true};
        },
        knows:()=>true,
        again:()=>({...like('Who is there'),keep:true})
    };
    return game;
}
