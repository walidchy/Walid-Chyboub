// Reads the requests that bring something of their own: a sum to work out, a name to
// remember, a thing to draw, two things to choose from, a place or a day for the clock and
// the calendar. English, French and Darija, in
// Latin letters and in Arabic script. What Orbit makes of them is in live.mjs.
import {plain,spaced} from './recall.mjs';
import {FIRST_NAMES} from './firstnames.mjs';

/* ---------- numbers ---------- */
const list=(words,from=0,by=1)=>words.split(' ').map((word,i)=>[word,from+i*by]);
const NUMBERS=new Map([
    ...list('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'),...list('twenty thirty forty fifty sixty seventy eighty ninety',20,10),
    ...list('un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize',1),...list('vingt trente quarante cinquante soixante',20,10),['une',1],['vingts',20],
    ...list('wa7ed jouj tlata reb3a khamsa setta seb3a tmenya tes3oud 3echra',1),...list('wahed zouj telata rb3a khmsa stta sb3a tmnya ts3oud 3chra',1),...list('3echrin tlatin reb3in khamsin settin seb3in tmanin tes3in',20,10),
    ...list('صفر واحد اثنين ثلاثه اربعه خمسه سته سبعه ثمانيه تسعه عشره'),...list('واحد جوج تلاته ربعه خمسه سته سبعه تمنيه تسعود عشره',1),...list('عشرين تلاتين ربعين خمسين ستين سبعين تمانين تسعين',20,10)
]);
const SCALES=new Map([['hundred',100],['cent',100],['cents',100],['mya',100],['ميه',100],['thousand',1000],['mille',1000],['alf',1000],['الف',1000],['million',1e6],['millions',1e6],['مليون',1e6]]);
const AND=/^(and|et|w|و)$/;
// 1,234 and 1,234.5 and the 3,5 of a French keyboard.
const digits=text=>+(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)?text.replace(/,/g,''):text.replace(',','.'));

/* ---------- sums ---------- */
// The words for each sign. What stands between two spaces is one mark of the sum.
const SIGNS=[['^','to the power of|raised to|puissance|اس'],['^ 2','squared|au carre'],['^ 3','cubed|au cube'],['%','percent|per cent|pour cent|pourcent|f lmya|fel mya|فالميه|بالميه'],
    ['r','the square root of|square root of|square root|la racine carree de|racine carree de|la racine de|racine de|الجذر التربيعي ل|الجذر التربيعي'],['.5 *','half of|half|la moitie de|nos|ness|نص'],['2 *','double of|double|twice|le double de'],['3 *','triple of|triple|le triple de'],
    ['*','multiplied by|times|fois|multiplie par|x|f|dreb|madroub f|مضروب في|ضرب|في'],['/','divided by|over|divise par|sur|m9soum 3la|3la|مقسوم على|على'],['+','plus|added to|zid|za2id|زايد|زائد'],['-','minus|less|take away|moins|na9es|naqes|ناقص']]
    .map(([sign,words])=>[sign,new RegExp('(?<![\\p{L}\\d])(?:'+plain(words)+')(?![\\p{L}\\d])','gu')]);
// What may stand before a sum or after it.
const AROUND=new Set('a s what is whats how much many are the result of sum total calculate compute solve work out tell me can you do please now combien font fait ca calcule moi quel est le resultat la somme de chhal ch7al 7seb liya goul ki dayrin equal equals to makes make egale egal = شحال كم احسب حسب ليا هي هو يساوي كيساوي كتساوي تساوي كيسوي'.split(' ').map(plain));
// {text:'12 × 8',value:96}, or null when the words are no sum.
export function readSum(question){
    let said=plain(question).replace(/٫/g,'.').replace(/(^|[\s(+*/^−-])[.,](?=\d)/g,'$10.').replace(/[−–]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/\*\*/g,'^').replace(/√/g,' r ').replace(/([\d)]) ?[x*] ?(?=[\d(])/g,'$1 * ').replace(/(?<=\d)-(?=\d)|(?<=^|[ (*/^+])- ?(?=\d)/g,' - ')
        .replace(/[+*/^%=()]/g,' $& ').replace(/[^\p{L}\d+\-*/^%.,=() ]/gu,' ').replace(/[.,](?!\d)/g,' ').replace(/ و(?=\d)/g,' و ').replace(/\s+/g,' ').trim();
    said=said.replace(/^(?:multiply|multiplie) (.+) (?:by|par) (.+)$/,'$1 * $2').replace(/^(?:divide|divise) (.+) (?:by|par) (.+)$/,'$1 / $2').replace(/^(?:add|ajoute) (.+) (?:and|to|et|a) (.+)$/,'$1 + $2').replace(/^subtract (.+) from (.+)$/,'$2 - $1');
    for(const [sign,words] of SIGNS)said=said.replace(words,' '+sign+' ');
    const words=said.trim().split(/\s+/);
    while(AROUND.has(words[0]))words.shift();
    while(AROUND.has(words.at(-1)))words.pop();
    const marks=[];
    for(let i=0;i<words.length;){
        const word=words[i],before=marks.at(-1);
        if(/^\d/.test(word)||NUMBERS.has(word)||SCALES.has(word)){
            if(typeof before==='number')return null;
            // A number in words goes on for as long as its words do, and through an "and" that belongs to it:
            // after a hundred or a thousand, in "vingt et un", and in "khamsa w 3echrin".
            let whole=0,part=/^[\d.]/.test(word)?digits(words[i++]):null;
            for(;i<words.length;i++){
                const next=words[i],n=NUMBERS.get(next),by=SCALES.get(next);
                if(AND.test(next)){
                    const last=words[i-1],to=NUMBERS.get(words[i+1]);
                    if(to===undefined||!(SCALES.has(last)||NUMBERS.get(last)>19&&/^(une?|onze)$/.test(words[i+1])||NUMBERS.get(last)<10&&to>19&&to%10===0&&!/^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|vingt|trente|quarante|cinquante|soixante)$/.test(words[i+1])))break;
                }else if(by){part=by===100?(part??1)*100:(whole+=(part??1)*by,0)}
                else if(n!==undefined&&!(part!==null&&/^[\d.]/.test(words[i-1])))part=n===20&&part===4?80:(part??0)+n;
                else break;
            }
            marks.push(whole+(part??0));
        }else if(AND.test(word)){if(typeof before!=='number')return null;marks.push('+');i++}
        else if(/^(of|de|du|d|mn|من)$/.test(word)&&before==='%'){marks.push('*');i++}
        else if(/^[+\-*/^%r()]$/.test(word)){marks.push(word);i++}
        else return null;
    }
    if(!marks.some(mark=>/^[+\-*/^r]$/.test(mark))||!marks.some(mark=>typeof mark==='number'))return null;
    let i=0;
    const take=()=>marks[i++],is=(...signs)=>signs.includes(marks[i]);
    // From the loosest to the tightest: + and -, then * and /, then ^, then a root, a bracket, a percentage or a number.
    function sum(){let a=product();while(is('+','-'))a=take()==='+'?a+product():a-product();return a}
    function product(){let a=power();while(is('*','/'))a=take()==='*'?a*power():a/power();return a}
    function power(){const a=atom();return is('^')?(take(),a**power()):a}
    function atom(){
        const mark=take();
        if(mark==='-')return -atom();
        if(mark==='r')return Math.sqrt(atom());
        if(mark==='('){const a=sum();if(take()!==')')throw Error();return a}
        if(typeof mark!=='number')throw Error();
        return is('%')?(take(),mark/100):mark;
    }
    let value;
    try{value=sum()}catch{return null}
    if(i<marks.length)return null;
    const SHOWN={'*':'×','/':'÷','-':'−',r:'√'};
    return {value,text:marks.map(mark=>typeof mark==='number'?written(mark):SHOWN[mark]||mark).join(' ').replace(/ %( ×)?/g,(_,of)=>of?'% of':'%').replace(/√ /g,'√').replace(/ \^ /g,'^').replace(/\( | \)/g,mark=>mark.trim()).replace(/^− (?=\d)/,'−')};
}
// A number as it is read: 1,234.5, and at most so many figures that it can still be drawn.
export function written(n){
    if(!isFinite(n))return '∞';
    const round=+n.toPrecision(9);
    return Math.abs(round)>=1e12||round&&Math.abs(round)<1e-6?round.toExponential(3).replace('e+','e'):round.toLocaleString('en-US',{maximumFractionDigits:6});
}

/* ---------- a name ---------- */
const HI='(?:(?:hi|hello|hey|salut|bonjour|salam|سلام)[ ,]+)?';
const NAMED=new RegExp('^'+HI+"(?:and )?(?:my name is|my name s|the name is|i am called|you can call me|call me|i go by|je m[' ]?appelle|moi c[' ]est|mon nom est|mon pr[ée]nom est|appelle[ -]moi|(?:ana )?sm[iy]+ti|(?:انا |أنا )?سميتي|(?:انا |أنا )?[إا]سمي|عيط ليا) (?:howa |hiya |هو |هي )?(.+)$",'iu');
// "I am Sara" only gives a name when it is written like one, or known as one: "I am happy" does not.
const LOOSELY=new RegExp('^'+HI+"(?:i am|i'm|i m|im|this is|it is|it's|je suis|c'est|ana|انا|أنا) (.+)$",'iu');
const NO_NAME=/^(an?|the|no|nope|yes|non|oui|not|here|back|fine|good|ok|okay|sad|happy|tired|bored|hungry|from|looking|going|sorry|ready|new|lost|sure|later|now|tomorrow|when|if|at|on|in|walid|orbit|jarvis|une?|le|la|pas|chi|ma|iron|batman|god|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|morocco|moroccan|french|english|recruiter|developer|engineer|hiring|sick|busy|human)$/i;
// The name a visitor gives, as it was written, or null.
export function readName(question){
    const said=question.replace(/[’‘`´]/g,'\'').replace(/[.!?؟،]+/g,' ').replace(/\s+/g,' ').trim().replace(/^(?:hey |ok )?(?:orbit|jarvis|أوربيت|اوربيت)[ ,]+/iu,'').replace(/[ ,]+(?:orbit|أوربيت|اوربيت)$/iu,'');
    const plainly=NAMED.exec(said)?.[1],loosely=plainly?null:LOOSELY.exec(said)?.[1];
    if(!plainly&&!/^\p{Lu}\p{L}+(?: \p{Lu}\p{L}+)?$/u.test(loosely||'')&&!FIRST_NAMES.has(plain(loosely||'').split(' ')[0]))return null;
    const words=(plainly||loosely).replace(/[ ,]+(?:and|et|w|و|by the way|nice to meet you|please|enchant[ée]).*$/iu,'').split(' ').slice(0,2);
    if(NO_NAME.test(words[0])||!/^\p{L}[\p{L}'-]*$/u.test(words[0]))return null;
    const name=(words[1]&&/^\p{Lu}/u.test(words[1])&&words.join(' ').length<13?words.join(' '):words[0]).slice(0,14);
    return /\p{Lu}/u.test(name)?name:name.replace(/^\p{L}/u,letter=>letter.toUpperCase());
}

/* ---------- something to draw, or to write ---------- */
// What can be drawn (pictures.svg), and what it is called.
export const DRAWN={
    heart:'heart|coeur|9elb|gelb|قلب',star:'star|etoile|nejma|najma|نجمه',moon:'moon|lune|9mer|gemra|قمر|القمر',sun:'sun|soleil|chems|chemch|شمس|الشمس',cloud:'cloud|nuage|s7aba|سحابه',rocket:'rocket|fusee|spaceship|space ship|sarokh|صاروخ',
    cat:'cat|kitten|kitty|chat|mouch|mech|qett|مش|قط|قطه',dog:'dog|puppy|chien|kelb|كلب',fish:'fish|poisson|7out|7outa|حوته|سمكه|حوت',bird:'bird|oiseau|frakh|tayr|طير|عصفور',rabbit:'rabbit|bunny|lapin|9nia|قنيه|ارنب',turtle:'turtle|tortoise|tortue|fekroun|فكرون|سلحفاه',
    flower:'flower|fleur|werda|warda|ورده|زهره',tree:'tree|arbre|chejra|chajra|شجره',leaf:'leaf|feuille|ورقه شجره',coffee:'coffee|cup|tea|mug|cafe|the|the a la menthe|9ehwa|qahwa|atay|قهوه|اتاي|كاس',pizza:'pizza|بيتزا',cake:'cake|birthday cake|gateau|7elwa|حلوه|كيك',apple:'apple|pomme|teffa7a|تفاحه',
    crown:'crown|king|queen|couronne|taj|تاج',trophy:'trophy|cup of victory|trophee|كاس العالم',gem:'diamond|gem|diamant|الماس|الماسه',gift:'gift|present|cadeau|kado|هديه',music:'music|a note|musical note|note de musique|موسيقى|موسيقي',guitar:'guitar|guitare|guitara|قيتاره|كيتاره',headphones:'headphones|casque|كاسك',
    camera:'camera|appareil photo|كاميرا',house:'house|home|maison|dar|دار|بيت|منزل',mountain:'mountain|mountains|montagne|jbel|جبل',globe:'globe|earth|world|planet|terre|le monde|l3alam|العالم|الارض',plane:'plane|airplane|avion|tiyara|طياره',car:'car|voiture|tomobil|tomobila|طوموبيل|طوموبيله|سياره',bike:'bike|bicycle|velo|bechklita|بشكليطه|دراجه',ship:'boat|ship|bateau|babour|flouka|بابور|سفينه',
    football:'ball|football|soccer|soccer ball|ballon|koura|kora|كوره|كره',eye:'eye|oeil|3in|عين',ghost:'ghost|fantome|jenn|جن|شبح',smile:'smile|smiley|happy face|a face|sourire|وجه|ابتسامه',flame:'fire|flame|feu|3afya|عافيه|نار',lightning:'lightning|thunder|bolt|eclair|bre9|برق',snowflake:'snowflake|snow|flocon|neige|telj|ثلج',umbrella:'umbrella|parapluie|mdell|مضل|مظله',
    anchor:'anchor|ancre|مرساه',key:'key|cle|clef|sarout|ساروت|مفتاح',bell:'bell|cloche|جرس',brain:'brain|cerveau|mokh|مخ|دماغ',atom:'atom|atome|ذره',infinity:'infinity|infini|لا نهايه',robot:'robot|روبو|روبوت',hand:'hand|main|yedd|يد',clover:'clover|lucky clover|trefle',skull:'skull|crane',
    rose:'rose|red rose',squirrel:'squirrel|ecureuil|سنجاب',snail:'snail|escargot|ghlal|حلزون|غلال',panda:'panda|باندا',shrimp:'shrimp|prawn|crevette|قمرون',egg:'egg|oeuf|bida|بيضه',cherry:'cherry|cherries|cerise|7ebb lmlouk|حب الملوك|كرز',banana:'banana|banane|موزه|موز|بنان',grapes:'grapes|grape|raisin|3nib|عنب',carrot:'carrot|carotte|khizzo|خيزو|جزره',
    icecream:'ice cream|icecream|ice cream cone|glace|laglas|لاكلاص|ايس كريم',candy:'candy|sweet|bonbon|7elwa sghira|بونبون',cookie:'cookie|biscuit|بيسكوي',croissant:'croissant|كرواسون',burger:'burger|hamburger|هامبورغر|برغر',lamp:'lamp|light bulb|lightbulb|bulb|ampoule|lampe|bola|بوله|لامبه|مصباح',book:'book|open book|livre|ktab|كتاب',laptop:'laptop|computer|pc|ordinateur|ordi|pc portable|بيسي|حاسوب|كمبيوتر',
    phone:'phone|smartphone|mobile|telephone|portable|tilifoun|تيليفون|هاتف',watch:'watch|wristwatch|montre|magana|مكانه|ساعه اليد',clock:'clock|horloge|ساعه|ساعه حايطيه',pencil:'pencil|pen|crayon|stylo|stilo|ستيلو|قلم',palette:'palette|paint|paintbrush|pinceau',gamepad:'gamepad|controller|joystick|video game|manette|مانيط',puzzle:'puzzle|puzzle piece|jigsaw',target:'target|bullseye|cible|هدف',
    swords:'swords|two swords|epees|سيوف',sword:'sword|epee|sif|سيف',shield:'shield|bouclier|درع',drum:'drum|tambour|batterie|tbel|طبل|دربوكه',piano:'piano|بيانو',microphone:'microphone|mic|micro|ميكرو|ميكروفون',tv:'tv|television|tele|tilfaza|تلفازه|تلفاز',train:'train|tran|تران|قطار',bus:'bus|tobis|طوبيس|حافله',truck:'truck|lorry|camion|كاميو|شاحنه',tractor:'tractor|tracteur|طراكتور|جرار',
    tent:'tent|tente|khayma|خيمه',castle:'castle|palace|chateau|qasr|9esr|kasbah|قصر|قصبه|قلعه',shell:'shell|seashell|coquillage|صدفه',waves:'wave|waves|sea|ocean|the sea|mer|vague|vagues|b7er|moja|بحر|موجه|البحر',rainbow:'rainbow|arc en ciel|قوس قزح',rain:'rain|pluie|chta|شتا|الشتا|مطر',satellite:'satellite|قمر صناعي|قمر اصطناعي',telescope:'telescope|تيليسكوب|تلسكوب',microscope:'microscope|ميكروسكوب|مجهر',compass:'compass|boussole|بوصله',
    map:'map|treasure map|carte|kharita|خريطه',shirt:'shirt|t shirt|tshirt|chemise|tricot|تيشورت|قميص',glasses:'glasses|sunglasses|lunettes|ndader|نظاظر|نظارات',magnet:'magnet|aimant|مغناطيس',hammer:'hammer|marteau|mterqa|مطرقه',scissors:'scissors|a pair of scissors|ciseaux|m9es|مقص',stone:'stone|rock|pierre|caillou|7ajra|hajra|حجره|حجر',paper:'paper|sheet of paper|scroll|papier|war9a|kaghet|ورقه|كاغيط',footprints:'footprints|footprint|footsteps|traces de pas|اثار|خطوات',
    keyboard:'keyboard|clavier|كلافيي|لوحه المفاتيح',bug:'bug|insect|beetle|insecte|hachara|حشره',feather:'feather|plume|richa|ريشه',wand:'wand|magic wand|magic|baguette magique|عصا سحريه',balloon:'balloon|balloons|nefakha|نفاخه|بالون',medal:'medal|gold medal|medaille|ميداليه',mosque:'mosque|minaret|mosquee|jame3|جامع|مسجد|صومعه',morocco:'morocco|moroccan flag|flag of morocco|the flag of morocco|drapeau du maroc|le drapeau marocain|maroc|l maghrib|drapeau|flag|المغرب|علم المغرب|الرايه المغربيه|رايه'
};
const DRAWINGS=new Map(Object.entries(DRAWN).flatMap(([icon,names])=>names.split('|').map(name=>[plain(name),icon])));
const ARTICLE=/^(?:me |us |for me |moi |liya |lia |ليا |لي )?(?:(?:a|an|the|some|your|my|un|une|le|la|les|l|du|des|chi|wa7ed|wahed|شي|واحد|واحده) )*(?:(?:picture|drawing|image|dessin|tsouira|تصويره|رسمه) (?:of|de|dyal|d|ديال) (?:(?:a|an|the|un|une|le|la|l|chi|شي) )?)?(?:(?:big|small|little|nice|beautiful|petite?|grande?|joli|belle|beau) )?/;
const ENDING=/ (?:for me|for us|please|pour moi|stp|svp|zwina?|kbira?|sghira?|زوين|زوينه|كبير|كبيره|صغير|صغيره)$/;
const DRAW=/^(?:(?:can|could|would|will) you |i want you to |peux tu |tu peux |ممكن |واش تقدر )?(?:draw|sketch|paint|trace|dessine|dessiner|dessine[ -]moi|rsem|ressem|rssem|رسم|ارسم|رسملي|ترسم) +(.+)$/;
const SHOW=/^(?:show|make|give|montre|fais|wrini|dir|وريني|دير|عطيني)(?: me| moi| liya| ليا)? +((?:a|an|un|une|chi|شي) .+)$/;
const WRITE=/^(?:(?:can|could|would|will) you |i want you to |peux tu |tu peux )?(?:write|spell|type|repeat after me|ecris|ecrire|epelle|kteb|ktebb|كتب|اكتب)(?: me| moi| liya| ليا| down)? +(?:the word |the name |le mot |le nom |l ?kelma |l ?klma |كلمه |الكلمه )?(.+)$/;
// "Say banana" is a word to write as well, "say it louder" is not.
const SAY=/^(?:say|dis|goul|gol|9ol|قول|قل) +(?!liya|moi|me|ليا|لي)(\S+(?: \S+)?|(?:hello|hi|salam|bonjour|سلام) (?:to|a|au|l|3la|على|ل) .+)$/;
const NOTHING=/^(something|anything|hello|hi|a joke|a story|quelque chose|chi 7aja|شي حاجه|it|that|this|what|why|how|to .*|about .*|him .*|an? (e ?mail|message|essay|poem|letter|code).*)$/;
// {icon} for something that can be drawn, {text} for a word to write (spelled: it was to be drawn), or null.
export function readDrawing(question){
    const said=spaced(plain(question)).replace(/^(?:hey |ok )?(?:orbit|jarvis|اوربيت) /,'').replace(/ (?:orbit|اوربيت)$/,'').replace(/^(?:please|stp|svp|3afak|عافاك) | (?:please|stp|svp|3afak|عافاك)$/g,'');
    const drawn=DRAW.exec(said),shown=!drawn&&SHOW.exec(said),wrote=!drawn&&!shown&&(WRITE.exec(said)||SAY.exec(said)),asked=(drawn||shown||wrote)?.[1];
    if(!asked)return null;
    let what=asked;
    for(let before;before!==what;){before=what;what=what.replace(ENDING,'').replace(/^(?:me|us|for me|moi|liya|lia|ليا|لي) /,'')}
    const bare=what.replace(ARTICLE,'').trim(),icon=DRAWINGS.get(what)||DRAWINGS.get(bare)||DRAWINGS.get(bare.replace(/^ال/,''))||DRAWINGS.get(bare.replace(/s$/,''))||drawn&&bare.split(' ').length<5&&(DRAWINGS.get(bare.split(' ').at(-1))||DRAWINGS.get(bare.split(' ')[0]));
    if(!wrote&&icon)return {icon};
    // "Draw something": anything of what it can draw.
    if(drawn&&/^(something|anything|quelque chose|chi 7aja|حاجه|شي حاجه)\b/.test(bare||what))return {any:true};
    // "Say hello" is no word to write, "write the word hello" is.
    const word=wrote&&/ (?:the word|le mot|l ?kelma|l ?klma|كلمه|الكلمه) /.test(said);
    if(shown||!word&&(NOTHING.test(what)||NOTHING.test(bare))||!bare)return null;
    if(/^(my name|mon nom|mon prenom|smiti|سميتي)$/.test(what))return {me:true};
    // "Write my name, Karim" and "say hello to Sara" leave a name to write.
    const own=question.trim().replace(/[.!?؟]+$/,'').split(/\s+/),tail=n=>own.slice(-n).join(' ').replace(/^["“'«]+|["”'»]+$/g,'');
    const named=/^(?:my name|mon nom|mon prenom|smiti|سميتي) (\S+(?: \S+)?)$/.exec(what)?.[1];
    if(named)return /^(in|on|with|big|now|here|for|please|en|avec) ?/.test(named)?{me:true}:{name:tail(named.split(' ').length)};
    const greeted=/^(?:hello|hi|salam|bonjour|سلام|السلام) (?:to|a|au|l|3la|على|ل) (.+)$/.exec(what)?.[1];
    if(greeted)return {hello:/^(my|mon|ma|mes|everyone|everybody|tout) ?/.test(greeted)?null:tail(greeted.split(' ').length)};
    if(/^(your name|yourself|you|ton nom|smitek|rassek|سميتك|راسك)$/.test(what))return {text:'Orbit'};
    // The word as the visitor wrote it, with its capitals and accents.
    const text=tail(what.split(' ').length);
    return drawn?{text:text.replace(/^(?:an?|the|une?|le|la) /i,''),spelled:true}:{text};
}

/* ---------- a choice ---------- */
const OR=' (?:or|ou|ou bien|wla|ola|oula|ولا|او) ',BETWEEN=/^(?:choose|pick|decide|help me choose|choisis|khtar|khtar liya|ختار|ختار ليا|اختر)(?: between| entre| bin| ma bin| بين| ما بين)? (.+?)(?: (?:and|or|et|ou|w|wla|ola|ولا|او|و) | و)(.+)$/;
// The two things to choose from, or null.
export function readChoice(question){
    const said=question.trim().replace(/[.!?؟]+$/,''),low=spaced(plain(said));
    const found=BETWEEN.exec(low)||new RegExp('^(?:what do you prefer |which is better |tu preferes |should i (?:have|take|eat|drink|choose|pick|wear|buy|get|learn|use|watch|play|order|go to|go for) |je (?:prends|choisis|mets) |nakhod |ناخد )?((?:\\S+ ){0,2}\\S+)'+OR+'((?:\\S+ ){0,2}\\S+)$').exec(low);
    if(!found)return null;
    const clean=text=>text.replace(/^(?:a|an|the|some|un|une|le|la|les|du|de la) /,'').trim(),[a,b]=[clean(found[1]),clean(found[2])];
    return a&&b&&a!==b&&a.length<15&&b.length<15?[a,b]:null;
}

/* ---------- a number to pick ---------- */
// [from, to] in "pick a number between 1 and 50", or null when no limits are named.
export function readRange(question){
    const said=/(?:between|from|entre|de|bin|mn|بين|من) (\S+) (?:and|to|et|a|w|l|7tal|و|الي|حتي ل) ?(\S+)/.exec(spaced(plain(question)).replace(/ و(?=\d)/g,' و '));
    if(!said||!/\b(number|nombre|chiffre|re9m|pick|choose|give|choisis|donne|figure)\b|رقم|ختار|عطيني/.test(plain(question)))return null;
    const [from,to]=[said[1],said[2]].map(word=>/^\d+$/.test(word)?+word:NUMBERS.get(word)??SCALES.get(word));
    return from<to&&to<1e6?[from,to]:null;
}

/* ---------- the clock of another place, and another day ---------- */
const PLACES=Object.entries({
    'Africa/Casablanca':'Rabat|morocco|maroc|lmaghrib|casablanca|casa|tangier|tanger|fes|agadir|المغرب|الرباط|كازا|الدار البيضاء|طنجه|فاس|اكادير','Africa/Algiers':'Algiers|algeria|alger|algerie|الجزائر','Africa/Tunis':'Tunis|tunisia|tunisie|تونس','Africa/Cairo':'Cairo|egypt|le caire|egypte|masr|القاهره|مصر','Africa/Dakar':'Dakar|senegal|داكار|السنغال','Africa/Lagos':'Lagos|nigeria','Africa/Johannesburg':'Johannesburg|south africa|cape town|afrique du sud|جنوب افريقيا',
    'Europe/London':'London|england|uk|united kingdom|londres|angleterre|لندن|بريطانيا|انجلترا','Europe/Paris':'Paris|france|lyon|marseille|toulouse|fransa|باريس|فرنسا','Europe/Madrid':'Madrid|spain|barcelona|espagne|barcelone|spanya|مدريد|اسبانيا|برشلونه','Europe/Lisbon':'Lisbon|portugal|lisbonne|لشبونه|البرتغال','Europe/Brussels':'Brussels|belgium|bruxelles|belgique|بروكسيل|بلجيكا','Europe/Amsterdam':'Amsterdam|netherlands|holland|pays bas|hollande|امستردام|هولندا',
    'Europe/Berlin':'Berlin|germany|munich|allemagne|almanya|برلين|المانيا','Europe/Rome':'Rome|italy|milan|italie|talyan|روما|ايطاليا|الطاليان','Europe/Zurich':'Zurich|switzerland|geneva|suisse|geneve|سويسرا','Europe/Vienna':'Vienna|austria|vienne|autriche','Europe/Stockholm':'Stockholm|sweden|suede|السويد','Europe/Warsaw':'Warsaw|poland|pologne|varsovie','Europe/Athens':'Athens|greece|athenes|grece|اليونان','Europe/Istanbul':'Istanbul|turkey|turkiye|ankara|turquie|torkya|اسطنبول|تركيا','Europe/Moscow':'Moscow|russia|moscou|russie|موسكو|روسيا',
    'Asia/Dubai':'Dubai|emirates|uae|abu dhabi|emirats|دبي|الامارات','Asia/Riyadh':'Riyadh|saudi arabia|mecca|makkah|medina|jeddah|arabie saoudite|la mecque|السعوديه|مكه|الرياض|المدينه المنوره|جده','Asia/Qatar':'Doha|qatar|الدوحه|قطر','Asia/Kolkata':'New Delhi|india|delhi|mumbai|inde|الهند','Asia/Shanghai':'Beijing|china|shanghai|chine|pekin|الصين','Asia/Hong_Kong':'Hong Kong','Asia/Singapore':'Singapore|singapour|سنغافوره','Asia/Seoul':'Seoul|korea|south korea|coree|كوريا','Asia/Tokyo':'Tokyo|japan|osaka|japon|طوكيو|اليابان',
    'Australia/Melbourne':'Melbourne','Australia/Perth':'Perth','Australia/Brisbane':'Brisbane','Australia/Adelaide':'Adelaide','Australia/Darwin':'Darwin',
    'Australia/Sydney':'Sydney|australia|australie|استراليا','Pacific/Auckland':'Auckland|new zealand|nouvelle zelande','America/New_York':'New York|usa|america|united states|washington|boston|miami|nyc|etats unis|amerique|mirikan|نيويورك|امريكا|ميريكان','America/Chicago':'Chicago|texas|houston|dallas','America/Los_Angeles':'Los Angeles|california|san francisco|seattle|silicon valley|las vegas|californie|كاليفورنيا','America/Toronto':'Toronto|canada|montreal|ottawa|quebec|كندا|مونتريال','America/Mexico_City':'Mexico City|mexico|mexique','America/Sao_Paulo':'Sao Paulo|brazil|rio|bresil|البرازيل','America/Argentina/Buenos_Aires':'Buenos Aires|argentina|argentine|الارجنتين'
}).concat([
    ['Africa/Casablanca','Marrakech|Marrakesh|مراكش'],
    ['Africa/Casablanca','Essaouira|الصويره'],
    ['Africa/Casablanca','Oujda|وجده'],
    ['Africa/Casablanca','Meknes|مكناس']
]).map(([zone,names])=>({zone,place:names.split('|')[0],pattern:new RegExp('(?<!\\p{L})(?:[فب])?(?:'+plain(names)+')(?!\\p{L})','u')}));
const CLOCK=/\b(times?|heures?|sa3a|wa9t|clock)\b|ساعه|الوقت/,HERE='(?!here|there|words|english|french|arabic|short|general|fact|ici|francais|anglais|arabe)\\p{L}{3,}$';
const ELSEWHERE=new RegExp('\\btime .*\\bin '+HERE+'|\\btime in '+HERE+'|\\bheure .*\\b(?:a|au|en) '+HERE+'|\\bsa3a .*\\bf '+HERE,'u');
// {zone, place} in "What time is it in Tokyo?", {} for a place whose time Orbit does not know, null when none is named.
export function readPlace(question){
    const said=plain(question).replace(/[^\p{L}\d ]+/gu,' ').replace(/\s+/g,' ').replace(/ (?:right now|now|today|please|maintenant|daba|svp|دابا|الان)$/,'').trim();
    if(!CLOCK.test(said))return null;
    const found=PLACES.find(({pattern})=>pattern.test(said));
    return found?{zone:found.zone,place:found.place}:ELSEWHERE.test(said)?{}:null;
}
// How many days from today "tomorrow" is, or null when no other day is named.
const DAYS=[[2,/\b(day after tomorrow|apres[ ‑-]demain)\b|بعد غد/],[-2,/\b(day before yesterday|avant[ ‑-]hier)\b|اول امس/],[1,/\b(tomorrow|demain|ghedda|ghda|gheda)\b|غدا/],[-1,/\b(yesterday|hier|lbare7|lbareh)\b|البارح|امس/]];
export const readDay=question=>DAYS.find(([,pattern])=>pattern.test(plain(question)))?.[0]??null;
// The month and the day that are waited for in "How many days until new year?", or null.
const FEASTS=[
    [[12,31],/\b(new year(?:'?s)? eve|saint sylvestre|reveillon du nouvel an)\b/],
    [[1,1],/\b(new year(?:'?s)?|nouvel an|nouvelle annee|ras l ?3am)\b|راس (العام|السنه)|السنه الجديده|العام الجديد/],[[12,25],/\b(christmas|xmas|noel)\b/]];
export function readFeast(question){
    const said=plain(question);
    return /\b(how (many days|long|much time)|days (until|till|to|before)|countdown (to|until)|combien de (jours|temps)|ch?hal|ch7al)\b|شحال|كم/.test(said)&&FEASTS.find(([,pattern])=>pattern.test(said))?.[0]||null;
}
