// Recognises what people say every day by the ways in which it is usually said.
// Every answer lists a few of them (conversation.mjs), in English, French and Darija,
// in Latin letters and in Arabic script. A sentence is compared with all of them by
// its words, its pairs of words and its groups of three letters, and what is rare
// counts more than what is common. So another order, a slip of the finger or another
// spelling still finds its answer, and a word that belongs to none of them speaks
// against every one. Where the words differ, their meanings may still agree
// (meanings.mjs): a sentence is compared by those as well.
import {MEANINGS,EMPTY} from './meanings.mjs';

/* ---------- one way of writing ---------- */
// Letters that are written in more than one way: hamza and vowel signs go, ة is
// ه, ى is ي, and the g of Morocco is a k. Eastern digits become 0 to 9.
const ARABIC={'ة':'ه','ى':'ي','ٱ':'ا','گ':'ك','ڭ':'ك','ݣ':'ك','ڤ':'ف','ڨ':'ق','پ':'ب','چ':'ش','ـ':''};
export const plain=text=>text.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').toLowerCase().replace(/[’‘`´]/g,'\'').replace(/œ/g,'oe').normalize('NFD').replace(/\p{M}/gu,'')
    .replace(/[ةىٱگڭݣڤڨپچـ]/g,letter=>ARABIC[letter]).replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)&15))
    // Speech recognition writes his name in Arabic as the word for "father".
    .replace(/(?<!\p{L})(?:ال)?(?:والد|واليد|وليد)(?!\p{L})/gu,'وليد');
export const spaced=text=>text.replace(/[^\p{L}0-9 ]+/gu,' ').replace(/\s+/g,' ').trim();

// Short forms, written out.
const SHORT=[[/\b(what|who|how|where|when|that|there|here|let|it)'?s\b/g,(_,word)=>word+(word==='let'?' us':' is')],[/\bi ?'?m\b/g,'i am'],[/\b(you|we|they)'?re\b/g,'$1 are'],
    [/\b(ca)n'?t\b|\bcannot\b|\bcan t\b/g,'can not'],[/\bwon'?t\b/g,'will not'],[/\b(do|does|did|is|are|was|has|have|could|would|should)n(?:'| )?t\b/g,'$1 not'],[/ like$/,''],[/\b(looks?|sounds?|that|this|it) like\b|\blike (that|this|jarvis)\b/g,'$1 $2'],[/\b(i|you|he|we|they)'?ve\b/g,'$1 have'],
    [/\b(i|you|he|it|we|they)'ll\b/g,'$1 will'],[/\b(i|you|he|we|they)(?:'| )d\b/g,'$1 would'],[/\b(would|d) like\b/g,'want'],[/\bgotta\b|\bgot to\b/g,'have to'],[/\bcountdown\b/g,'count down'],[/\bgonna\b/g,'going to'],[/\bwanna\b/g,'want to'],[/\bgimme\b/g,'give me'],[/\blemme\b/g,'let me'],
    [/\b(thnx|thnks|thks|tnx|tks|tysm|ty)\b/g,'thanks'],[/\bnite\b/g,'night'],[/\bselfdestruct(ion)?\b/g,'self destruct'],[/\bur\b/g,'your'],[/\bu\b/g,'you'],[/\br\b/g,'are'],[/\bw[ua]t\b/g,'what'],[/\btoo (loud|high|low|quiet|soft|fast|slow)\b/g,'too$1'],[/\btrop fort\b/g,'tooloud'],[/\btrop vite\b/g,'toofast'],[/\b(?:chat ?)?g ?p ?t\b|ت?شات ?جي ?بي ?تي/g,'chatgpt'],
    [/\bwalid'?s\b/g,'his'],[/\b(dyal|d) walid\b/g,'dyalo'],[/ديال وليد/g,'ديالو']];
const COUNT=new Map('two three four five six seven eight nine ten'.split(' ').map((word,i)=>[word,String(i+2)]));
// The name that calls Orbit goes, with the "hey" before it, unless the question is about it:
// "who is orbit", "are you like jarvis".
const NAME=/^(orbit|orbite|orbits|jarvis|اوربيت|اوربت|اربيت|اوربيط|جارفيس|جارفس)$/,HEY=/^(hey|hi|hello|ok|okay|yo|oh|dear|a|ya|ah|يا|ا|هاي|اوكي|الو)$/;
const ASKED=/^(is|are|you|like|the|by|of|called|named|and|with|from|about|what|who|why|pourquoi|mean|quoi|es|est|dirait|nta|bhal|ma3na|smitek|3lach|هو|نتا|بحال|معني|سميتك|علاش|شنو|really|vraiment|to|dis|say|write|draw|beat|than|or|vs|know|connais|kat3ref|كتعرف)$/;
function uncalled(text){
    const words=text.split(' ');
    return words.filter((word,i)=>!(NAME.test(word)&&!(ASKED.test(words[i-1]||'')&&!(words[i-1]==='you'&&!/^(are|r)$/.test(words[i-2]||'')))||HEY.test(word)&&NAME.test(words[i+1]||'')&&(i===0||/^(a|ya|يا|ا)$/.test(word)))).join(' ');
}
// Words of courtesy, and words that say how much or when: they change nothing about what is asked.
const COURTESY=/(?<=^| )(khouya|khoya|sahbi|bro|dude|man|frere|خويا|صاحبي)$|(?<=^| )(please|pls|plz|kindly|svp|stp|s il (te|vous) plait|3afak|3afakom|afak|عافاك|عفاك|من فضلك|لو سمحت|just|actually|for me|by the way|um|uh|euh|hmm)(?= |$)|^(well|so|and|then|now|et|w|و) (?=\S)/g;
const DEGREE=/(?<=^| )(today|right now|now|really|very|so|too|super|a bit|a little|quite|pretty|again|aujourd hui|maintenant|vraiment|tres|trop|un peu|daba|lyoum|bzaf|chwiya|chi|دابا|اليوم|بزاف|شويه|شي)(?= |$)/g;
// "Hello,", "no,": what follows may be what is meant.
const OPENING=/^(?:hi|hello|hey|hey there|salut|coucou|bonjour|bonsoir|salam|slm|yes|oui|no|non|ok|okay|oh|ah|wow|haha|سلام|لا|نعم|اه) (?=\S+ \S)/;
// "Can you", "is it possible that you", and "tell me": what follows is what is wanted.
const LEAD=/^(?:(?:no )?i (?:said|told you) |(?:non )?je t ai dit |(?:لا )?(?:راه )?(?:قلت|كنقول) ل(?:ي)?ك |(?:lla )?(?:rah )?(?:golt|gelt|9olt) lik |i am (?:talking|speaking) to you |(?:rani )?kan(?:hder|dwi) m3ak |(?:راني )?كن(?:هضر|هدر|دوي) معاك |do you know (?=(?:what|where|who|how|when|if|which|why) )|tu sais (?=(?:quel|quelle|ou|qui|comment|si|combien|pourquoi) )|wach kat3ref (?=(?:chhal|chno|fin|chkoun|kifach|3lach) )|واش كتعرف (?=(?:شحال|شنو|فين|شكون|كيفاش|علاش) )|(?:can|could|would|will) you |i want you to |do you want to |peux tu |tu peux |est ce que tu peux |wach momkin |wach t9der |momkin |واش ممكن |واش تقدر |ممكن |هل يمكنك )+(?=\S)/;
const TELL=/^(?:(?:can|could|may) i (?:see|have|get|know|look at) |(?:puis je|je peux) (?:voir|avoir|savoir) |(?:i want to|i would like to|i wanna|let me) (?:see|know) |show me |i (?:think|believe) (?:that )?|je (?:veux|voudrais|peux) (?:voir|savoir) |j aimerais (?:voir|savoir) |je (?:pense|crois) que |bghit (?:nchouf|n3ref) |wrini |وريني |بغيت (?:نشوف|نعرف) |tell me |dis moi |goul liya |gol liya |9ol liya |9oli |قول ليا |قولي ليا |قل لي )(?=\S)/;

// The words of a sentence, without the name that calls Orbit.
export const called=text=>uncalled(spaced(plain(text)));
// A sentence as it is compared: written out, without what only surrounds it.
export function tidy(text){
    let said=plain(text);
    for(const [pattern,full] of SHORT)said=said.replace(pattern,full);
    said=spaced(said);
    // Three of a letter are two: "heyyy", "helloooo".
    return (uncalled(spaced(said.replace(COURTESY,' '))||said)||said).replace(/(\p{L})\1{2,}/gu,'$1$1');
}
// The same without its degrees, without a greeting before it and without being asked for. Any of them may be what it is about.
function readings(text){
    const said=tidy(text),out=new Map([[said,1]]),orders=new Set(),add=(reading,share)=>{if(reading&&!out.has(reading))out.set(reading,share)};
    add(uncalled(spaced(said.replace(DEGREE,' '))),1);
    for(const [reading,share] of [...out])add(reading.replace(OPENING,''),share*.97);
    // What is left of "can you see me" still speaks to Orbit.
    for(const [reading,share] of [...out]){const wanted=reading.replace(LEAD,''),told=wanted.replace(TELL,'');if(wanted!==reading){add(wanted,share);orders.add(wanted)}add(told,share*.94)}
    return [...out].map(([reading,share])=>[reading,share,orders.has(reading)]);
}

/* ---------- Darija, however it is written ---------- */
// "Wach katsma3ni", "wash katsm3ni" and "واش كتسمعني" are one sentence. Written by its consonants
// alone, w and y only where a word begins with them, it is the same in either script.
const SOUNDS={ب:'b',ت:'t',ث:'t',ج:'j',ح:'h',خ:'x',د:'d',ذ:'d',ر:'r',ز:'z',س:'s',ش:'c',ص:'s',ض:'d',ط:'t',ظ:'d',ع:'3',غ:'G',ف:'f',ق:'q',ك:'k',ل:'l',م:'m',ن:'n',ه:'h'};
const LATIN=[[/tch|ch|sh/g,'c'],[/kh|5/g,'x'],[/gh/g,'G'],[/7/g,'h'],[/[9g]/g,'q'],[/[28]/g,'']];
function sound(written){
    const word=written.replace(/(.)\1+/g,'$1');
    if(/[\u0600-\u06FF]/.test(word)){
        const bare=word.replace(/^(?:[وفبلك]?ال|لل)(?=..)/,'').replace(/ه$/,''),first=bare[0]==='و'?'w':bare[0]==='ي'?'y':'';
        return first+[...bare].map(letter=>SOUNDS[letter]||'').join('');
    }
    let said=word.replace(/^l(?=[^aeiouy]\w{2})/,'');
    for(const [pattern,to] of LATIN)said=said.replace(pattern,to);
    return (/^[wy]/.exec(said)?.[0]||'')+said.replace(/[aeiouwy]/g,'');
}
const DARIJA=/[\u0600-\u06FF]|\b(?=[a-z]*\d)(?=\d*[a-z])[a-z35792]*[3579][a-z35792]*\b|\b(wach|chno|chnou|achno|ach|chkoun|kifach|kif|fin|mnin|fo9ach|nta|nti|ana|howa|hada|hadchi|had|dyal|dyalo|dyali|liya|lik|bghit|goul|gol|wrini|bzaf|daba|chwiya|machi|walo|chi|labas|kidayr|salam|safi|wakha|zwin|mzyan|lla|ch[ou]+kran|shukran|bslama|thalla|yallah|iyeh|mzewej|l?hamdou?lah|lhamd[a-z]*|kan[a-z]{3,}|kat[a-z]{3,}|kay[a-z]{3,}|ghadi|khdem|smiti|smitek)\b/;
const spoken=text=>DARIJA.test(text)?text.split(' ').map(sound).filter(Boolean).join(' '):'';

/* ---------- what the words mean ---------- */
const MEANS=new Map(),NOTHING=new Set(),learn=(word,meaning)=>{if(word){if(!MEANS.has(word))MEANS.set(word,[]);if(!MEANS.get(word).includes(meaning))MEANS.get(word).push(meaning)}};
for(const row of MEANINGS.trim().split('\n')){
    const [meaning,words]=row.split(': '),[plainly,darija='']=words.split('|');
    for(const word of plainly.trim().split(' '))learn(word,meaning);
    for(const word of plain(darija).trim().split(' ')){learn('~'+sound(word),meaning);learn('^'+word,meaning)}
}
{const [plainly,darija]=EMPTY.split(' | ');for(const word of plainly.split(' '))NOTHING.add(word);for(const word of plain(darija).split(' '))NOTHING.add('~'+sound(word))}
// A verb of Darija says who as well, "kat-sma3-ni" is you, hear, me, and so does a noun: "smit-ek" is name, you.
const VERB=/^(?:k(?:a|e)?|ta?|gha|ك|غا)?(t|y|n|ت|ي|ن)(?=.{2})/,WHO={t:'you',ت:'you',y:'he',ي:'he',n:'i',ن:'i'},AFTER=[[/(n?i|ن?ي)$/,'i'],[/(e?k|ك)$/,'you'],[/(ou|o|h|و|ه)$/,'he'],[/(ch|sh|ش)$/,null]];
function darija(word){
    // As it is listed, or else by its consonants.
    const at=text=>text.length>1&&(MEANS.get('^'+text)||MEANS.get('~'+sound(text))||(NOTHING.has('~'+sound(text))?[]:null));
    const hung=(stem,who)=>{
        for(const [ending,other] of AFTER){const bare=stem.replace(ending,'');if(bare!==stem&&bare.length>2&&!(who==='i'&&other==='he')){const found=at(bare);if(found?.length)return [who,other,...found].filter(Boolean)}}
        const found=at(stem)||/^[tت].../.test(stem)&&at(stem.slice(1));
        return found?[who,...found].filter(Boolean):null;
    };
    const [head,who]=VERB.exec(word)||[''];
    if(MEANS.has('^'+word))return MEANS.get('^'+word);
    return at(word)&&!AFTER.some(([ending])=>ending.test(word))?at(word):hung(word,null)||head&&hung(word.slice(head.length),WHO[who])||null;
}
// The meanings in a sentence, each once. A word without one stands for itself. The one who wants
// to be told is not whom it is about: "tell me about his studies" is not "I graduated".
const ASKING=/\b(tell|show|give|get|send|bring|teach|explain|remind|dis|donne|montre|explique|raconte) (?:to )?(?:me|moi|us|nous)\b/g;
function meant(text){
    const local=DARIJA.test(text),out=new Set();
    for(const word of text.replace(ASKING,'$1').split(' ')){
        const found=(local&&darija(word))||(NOTHING.has(word)?[]:MEANS.get(word)||MEANS.get(stem(word)));
        for(const meaning of found||[local?'~'+sound(word):stem(word)])if(meaning)out.add(meaning);
    }
    return [...out];
}

/* ---------- how close two sentences are ---------- */
const stem=word=>word.length>6&&word.endsWith('ing')?word.slice(0,-3):word.length>5&&word.endsWith('ed')?word.slice(0,-2):word.length>3&&/[^s]s$/.test(word)?word.slice(0,-1):word;
const people=new Map([['walid','he'],['him','he']]);
const parts=text=>text.split(' ').map(word=>COUNT.get(word)||people.get(word)||stem(word));
const NOT=/(^| )(not|never|pas|jamais|machi|ماشي|(ma|ما) \S+(ch|sh|ش)|ma\S+ch|ما\S+ش)( |$)/;
// What a sentence is known by. sign keeps the two ways of writing apart.
function marks(words,sign='',no=false){
    const out=new Map(),add=(key,weight)=>out.set(sign+key,(out.get(sign+key)||0)+weight);
    // Two consonants of Darija are many words: "had site" and "حيد الصوت" have the same.
    const worth=word=>sign&&word.length<3?.45:1;
    words.forEach((word,i)=>{
        add(word,worth(word));
        if(i)add(words[i-1]+' '+word,.6*Math.min(worth(word),worth(words[i-1])));
        if(word.length<4)return;
        const whole='<'+word+'>',n=whole.length-2;
        for(let k=0;k<n;k++)add('#'+whole.slice(k,k+3),.85/Math.sqrt(n));
    });
    // "Why should I not hire him" is another question than "why should I hire him".
    if(no)add('not',2);
    return out;
}

// What it means, in any order. Only two meanings or more say anything.
// Who does it, by the first word that says so. "Do you like football" is not about him.
const PERSON=[['i',/^(i|je|j|my|mon|ma|mes|ana|dyali|ka?n[a-z0-9]{3,}|انا|ديالي|كن.{2,}|ن.{4,})$/],['you',/^(you|your|yourself|tu|t|ton|ta|tes|toi|vous|votre|nta|nti|dyalek|rassek|smitek|sotek|ka?t[a-z0-9]{3,}|t9der|نتا|انت|انتي|ديالك|راسك|سميتك|صوتك|كت.{2,})$/],['he',/^(he|his|him|walid|il|son|sa|ses|lui|howa|dyalo|3ndo|ka?y[a-z0-9]{2,}|هو|ديالو|عندو|وليد|كي.{2,})$/]];
const NOBODY=/^(ta|t|son|kayn|kayna|kidayr|kidayra|kifach|كيفاش|كيداير|كاين|كيف|ناضي)$/;
function person(text){
    for(const word of text.split(' '))if(!NOBODY.test(word)||word==='son'){const found=PERSON.find(([,pattern])=>pattern.test(word));if(found)return found[0]}
    return '';
}
const QUESTIONS=['who','what','where','when','why','how','many'];
// "You" or "what" alone says nothing.
const told=meanings=>meanings.length===1&&[...QUESTIONS,'you','i','he'].includes(meanings[0])?[]:meanings;
const wh=meanings=>{const found=QUESTIONS.filter(word=>meanings.includes(word));return found.length===1?found[0]==='many'?'what':found[0]:found.length?'':'none'};
// Another question, or the same about somebody else, is another matter. one is what was said, other a way that is
// listed: what a visitor says of himself has an "I" in it.
const apart=(one,other)=>(one.asks===other.asks||!one.asks||!other.asks?1:one.asks==='none'||other.asks==='none'?.92:.7)*(one.who===other.who?1:one.who&&other.who?.62:one.who==='he'||other.who==='he'?.85:other.who==='i'?.8:1);
function senses(meanings,no){
    const out=new Map(meanings.map(meaning=>['='+meaning,1]));
    if(no)out.set('=not',1.4);
    return out;
}

// What means the same is almost as good as what is said the same.
const SENSE=.86;

// entries: [answer, ways of saying it]. Returns a function that gives, for a sentence, the
// answer whose ways come closest and how close they are, 0 to 1. Reading some thousand ways
// takes a phone a good part of a second, so prepare() does it in small parts while nothing else
// is going on: it works until the given time and returns true when all is read. A sentence
// that comes before that has the rest read at once.
export function makeRecall(entries){
    const words=new Set(),reading=read(entries,words);
    let closest=null;
    const recall=text=>{while(!closest)advance();return closest(text)};
    function advance(){const {done,value}=reading.next();if(done)closest=value}
    recall.prepare=until=>{do{if(!closest)advance()}while(!closest&&performance.now()<until);return !!closest};
    // Every word of every way, as it is compared.
    recall.words=()=>{while(!closest)advance();return words};
    return recall;
}
// A part of the work between two rests.
const PART=24;
function* read(entries,spoke){
    const ways=[],exact=new Map(),words=new Map();
    let n=0;
    for(const [answer,says] of entries)for(const said of new Set(says.map(tidy)))if(said){
        const no=NOT.test(said),keep=parts(said),heard=spoken(said),sense=told(meant(said)),way={answer,said,long:keep.length,asks:wh(sense),who:person(said)};
        if(!exact.has(said))exact.set(said,answer);
        for(const word of keep)words.set(word,(words.get(word)||0)+1);
        for(const word of said.split(' '))spoke.add(word);
        ways.push({...way,marks:marks(keep,'',no)});
        if(heard)ways.push({...way,marks:marks(heard.split(' '),'~',no)});
        if(sense.length>1||sense.length&&keep.length<3)ways.push({...way,sense:sense.length,marks:senses(sense,no)});
        if(++n%PART===0)yield;
    }
    // How rare a mark is, counted over the answers and not over the ways of saying them.
    const seen=new Map(),index=new Map();
    for(const {answer,marks} of ways){
        for(const mark of marks.keys()){if(!seen.has(mark))seen.set(mark,new Set());seen.get(mark).add(answer)}
        if(++n%PART===0)yield;
    }
    const all=1+entries.length,rarity=new Map();
    for(const [mark,{size}] of seen){const k=Math.log(1+all/(1+size));rarity.set(mark,mark[0]==='='?Math.sqrt(k):k)}
    yield;
    const rare=mark=>rarity.get(mark)??(mark[0]==='='?Math.sqrt(Math.log(1+all)):Math.log(1+all));
    for(const [i,way] of ways.entries()){
        let sum=0;
        for(const [mark,weight] of way.marks){const w=weight*rare(mark);sum+=w*w;if(!index.has(mark))index.set(mark,[]);index.get(mark).push([i,w])}
        way.size=Math.sqrt(sum);way.marks=null;
        if(++n%PART===0)yield;
    }
    // A word that none of the ways has, one letter away from one of theirs, is taken for it: the most common
    // one. In a short word only a letter that was left out or two that changed places: "tel" and "waht".
    const known=[...words.keys()].filter(word=>word.length>3&&/^[a-z]+$/.test(word)).sort((a,b)=>words.get(b)-words.get(a));
    const slip=(one,word)=>one[0]===word[0]&&(one.length===word.length+1||one.length===word.length&&[...one].sort().join('')===[...word].sort().join(''))&&near(one,word);
    const mended=(word,local)=>word.length<3||words.has(word)||!/^[a-z]+$/.test(word)?word:word.length<5?!local&&known.find(one=>slip(one,word))||word:known.find(one=>near(one,word))||word;
    function closest(list,share,best,said,sense=0){
        const scores=new Float32Array(ways.length);
        let sum=0;
        for(const [mark,weight] of list){
            const w=weight*rare(mark);sum+=w*w;
            for(const [i,v] of index.get(mark)||[])scores[i]+=w*v;
        }
        const size=Math.sqrt(sum);
        for(let i=0;i<scores.length;i++)if(scores[i]){
            const way=ways[i];
            // One meaning is only enough when it is all there is and the same person's: "I graduated" is not "his education".
            // And one word is a poor witness for a whole sentence.
            if(sense&&((sense===1)!==(way.sense===1)||sense===1&&way.who!==said.who))continue;
            const close=scores[i]/(size*way.size)*share*apart(said,way)*(!sense&&way.long===1&&said.long>2?.6:1);
            if(close>best.score){best.score=close;best.answer=way.answer;best.way=way.said;best.by=sense?'meaning':'words'}
        }
    }
    return text=>{
        const best={answer:null,score:0,way:''};
        for(const [said,share,order] of readings(text)){
            if(!said)continue;
            if(exact.has(said)&&share>best.score){best.answer=exact.get(said);best.score=share;best.way=said;best.by='letter';if(share===1)break;continue}
            const local=DARIJA.test(said),keep=parts(said).map(word=>mended(word,local)),heard=spoken(said),sense=told(meant(said)),no=NOT.test(said),about={long:keep.length,asks:wh(sense),who:person(said)||(order?'you':'')};
            closest(marks(keep,'',no),share,best,about);
            if(heard)closest(marks(heard.split(' '),'~',no),share,best,about);
            if(sense.length>1||sense.length&&keep.length<5)closest(senses(sense,no),share*(sense.length>1?SENSE:.85),best,about,sense.length);
        }
        return best;
    };
}
// One letter more, less, other or swapped.
function near(a,b){
    if(Math.abs(a.length-b.length)>1)return false;
    let i=0,j=0;
    while(i<a.length&&a[i]===b[i])i++;
    while(j<Math.min(a.length,b.length)-i&&a[a.length-1-j]===b[b.length-1-j])j++;
    const left=a.length-i-j,right=b.length-i-j;
    return left<2&&right<2||left===2&&right===2&&a[i]===b[i+1]&&a[i+1]===b[i];
}
