// Finds the answer to a question, in the browser and without a language model.
// It looks for what the question names (a project, a technology, a company), for
// what it wants to know, and remembers the project that was just discussed, so
// "How is it built?" works. Speech recognition bends names, so they also match
// by their usual mishearings and within a letter or two. English comes first,
// then French and Moroccan Darija, in Latin letters (with 3, 7 and 9 for the
// sounds Latin lacks) and in Arabic script.
// What people say every day is recognised by the usual ways of saying it
// (conversation.mjs, compared by recall.mjs). Sums, names, drawings and choices
// are read by requests.mjs, and a question about several projects at once is
// worked out from what is known of each (live.mjs).
// A question with two subjects ("his education and experience") gets both
// answers in turn. With the answer on screen as context, "yes", "no", "why" and
// "another one" mean what they mean after it, "tell me more" goes a step deeper
// and "the second one" picks from what was just offered.
// A skill that no project shows is not claimed ("Does he know Kubernetes?"), and
// a question with no answer comes back with the nearest things Orbit can answer.
import {projects,builds,lessons,limits,proofs,reasons,internships,technologies,others,topics,ai,security,live,person,talk,unknown,unlisted,index,summaries} from './knowledge.mjs';
import {orders,asked,RUDE} from './conversation.mjs';
import {makeRecall,plain,tidy,called as address} from './recall.mjs';
import {readSum,readName,readDrawing,readChoice,readRange,readPlace,readDay,readFeast} from './requests.mjs';
import {parts,uses,meant,TRAITS} from './facts.mjs';
import {sum,drawing,until,verdict,sift,about as told} from './live.mjs';

const split=text=>plain(text).replace(/'s\b/g,'').replace(/'/g,'').match(/[\p{L}0-9]+/gu)||[];

/* ---------- names ---------- */
const HEARD={
    AMAN:['aman','امان'],
    ATHAR:['athar','atar','اثر','اثار'],
    Assas:['assas','asas','assass','3assas','l3assas','laassas','العساس','عساس','اساس'],
    'DevBrain AI':['devbrain','devbrainai','davebrain','defbrain','debbrain','devbrand','devbrains','ديفبرين','ديفبراين','دفبرين','ديفبرن'],
    'Sentinel AI':['sentinel','sentinelai','sentinelle','sentinels','centinel','سنتينل','سينتينل','سانتينل','سنتنال','سانتينال','سينتينال'],
    NotebookCW:['notebookcw','notebook','notebooks','notebookcdouble','notebookllm','نوتبوك','نوطبوك','نوتبوكس'],
    LifeOS:['lifeos','lifeus','liveos','lifehours','lifeofs','لايفاواس','لايفوس','لايفاوس'],
    AutoSphere:['autosphere','autospear','autosfere','atmosphere','ottosphere','اوتوسفير','اوطوسفير'],
    'Food Relay':['foodrelay','foodreally','foodrally','foodrely','foodrelate','foodrelays','فودريلاي','فودريلي','فودرولاي'],
    MovieSports:['moviesports','moviesport','moviessports','moviesspot','موفيسبورتس','موفيسبورت'],
    'Security Lab':['securitylab','securitylabs','securitylabo','securitylap','سيكيوريتيلاب','سيكوريتيلاب'],
    'Books Library':['bookslibrary','booklibrary','books','library','bookslibraries','بوكسليبراري','بوكسلايبراري'],
    Daleel:['daleel','dalil','dalel','delil','daliel','daleal','دليل'],
    NEXUS:['nexus','nexis','nexas','nixus','نيكسوس','نكسوس','نيكسس','نيكسيس'],
    GENESIS:['genesis','jenesis','genisis','جينيسيس','جنسيس','جينسيس','جينيزيس'],
    'Canzi Tech':['canzi','canzitech','kanzi','cansi','canzee','كانزي','كنزي'],
    OGEC:['ogec','ojec','ogek','ojek','اوجيك','اوجك'],
    'Next.js':['nextjs','nextjay','nextjess','نيكستجيس','نيكست'],'Spring Boot':['springboot','spring','java','سبرينغ','سبرينغبوت','جافا'],FastAPI:['fastapi','fastapis','fastipi','فاستايبياي'],
    PostgreSQL:['postgresql','postgres','postgre','postgress','postgresequel','sql','database','databases','بوسغريس','بوستغريس','بوستجريس'],
    'scikit-learn':['scikitlearn','scikit','sklearn','sykitlearn','psychiclearn','randomforest'],
    'Node.js':['nodejs','node','express','expressjs','نودجيس'],'Tailwind CSS':['tailwind','tailwindcss','تايلويند'],'Vue.js':['vue','vuejs'],
    React:['react','reactjs','رياكت','ريكت'],TypeScript:['typescript','typescripts','ts','تايبسكريبت','تيبسكريبت'],JavaScript:['javascript','js','جافاسكريبت','جافاسكربت'],Laravel:['laravel','laravelle','php','larval','لارافيل','لارافل','لرافيل'],
    Python:['python','بايثون','بيتون','بايتون','بيثون'],Kotlin:['kotlin','android','اندرويد','cotlin','kotline','kottlin','كوتلن','كوتلين'],Flutter:['flutter','flater','mobile','فلاتر','فلوتر','موبايل','موبيل'],Angular:['angular','انجولار','انكولار'],Flask:['flask','فلاسك'],
    Ollama:['ollama','olama','ohllama','llama','اولاما'],Docker:['docker','dockercompose','containers','دوكر'],Playwright:['playwright','playwrite','بلايرايت'],
    MongoDB:['mongodb','mongo'],SonarQube:['sonarqube','sonar','sonarcube'],
    'Three.js':['threejs'],Rust:['rust'],Tauri:['tauri'],SQLite:['sqlite','sqllite'],WebSockets:['websockets','websocket'],'Tesseract.js':['tesseract','tesseractjs'],'Service Workers':['serviceworkers','serviceworker'],'faster-whisper':['fasterwhisper'],
    'Docker Compose':[],'Web Storage':[],'Open Library':['openlibrary'],REST:['rest']
};
// What some project is built with, and has no answer of its own.
const own=new Set([...technologies,...others].map(({title})=>title)),pieces=parts.filter(name=>!own.has(name)).map(title=>({title,piece:true}));
const named=[...projects,...internships,...technologies,...others,...pieces].flatMap(item=>(HEARD[item.title]||[split(item.title).join('')]).map(name=>[name,item]));
// Everyday words, every word of the answers' own keywords and every word of an ordinary
// sentence are taken at face value: "reach him" is not a badly heard "React".
let common=null;
const everyday=()=>common??=new Set([...'what which where when does have with about tell show give know would could should there their these those think thing things other after before again right place great small large long first last same another while house world still every never under might through money night light sound words write years people make made more most much many some something want need like look find open close stop start please live love sure back best good hard next please just actually maybe also only flash brain relay really movie sport sports book notebook library food life auto test tests'.split(' '),
    ...index.flatMap(item=>split(item.samples||'')),...recall.words()]);
// A word of Arabic script without the small words that are written into it: "برياكت" is "رياكت" with "with".
const loosened=heard=>/^[\u0600-\u06FF]/.test(heard)?heard.replace(/^(?:[وفبلك]?ال|لل|[وفبلك])(?=.{3})/,''):heard;
// Damerau–Levenshtein distance, given up early once it cannot stay within max.
function apart(a,b,max){
    if(Math.abs(a.length-b.length)>max)return max+1;
    let before=[],row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
        const next=[i];
        for(let j=1;j<=b.length;j++){
            next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));
            if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])next[j]=Math.min(next[j],before[j-2]+1);
        }
        before=row;row=next;
    }
    return row[b.length];
}
// The names a question contains, the longest first. "life o s" and "note book"
// are read as one word too.
function names(tokens){
    const found=[],taken=new Set();
    for(let size=3;size;size--)for(let i=0;i+size<=tokens.length;i++){
        const part=tokens.slice(i,i+size),heard=part.join(''),bare=loosened(heard);
        if(part.some((_,k)=>taken.has(i+k)))continue;
        for(const [name,item] of named){
            const loose=name.length>=5&&heard.length>=5&&(size>1?name.length>=8&&!part.every(word=>everyday().has(word)):!everyday().has(heard));
            const far=Math.min(name.length,heard.length)>=8?2:1,miss=heard===name||bare===name?0:loose?apart(heard,name,far):9;
            if(miss<=far)found.push({item,weight:name.length-miss*3});
            // A name of two words is one name: "three js" does not name JavaScript as well.
            if(!miss&&size>1)for(let k=0;k<size;k++)taken.add(i+k);
        }
    }
    return [...new Set(found.sort((a,b)=>b.weight-a.weight).map(({item})=>item))];
}

/* ---------- what is asked ---------- */
const by=(list,title)=>list.find(item=>item.title===title);
const [work,skills,experience,education,contact]=topics;
// What the visitor may tell Orbit to do, rather than ask.
const COMMANDS=[
    // The language to listen in.
    ['english',/^(please )?(speak |talk |listen |switch to |in |parle |ecoute |en |hder |b |b l )*(english|anglais|ingliziya|l ?ingliziya|nglizia)( please| svp| 3afak)?$|^(الانجليزيه|بالانجليزيه|انجليزيه)$/],
    ['french',/^(please )?(speak |talk |listen |switch to |in |parle |ecoute |en |hder |b |b l )*(french|francais|fransawiya|l ?fransawiya|fransais)( please| svp| 3afak)?$|^(الفرنسيه|بالفرنسيه|فرنسيه)$/],
    ['arabic',/^(please )?(speak |talk |listen |switch to |in |parle |ecoute |en |hder |b |b l )*(arabic|arabe|darija|3arbiya|l ?3arbiya|l3arbia|darja)( please| svp| 3afak)?$|^(العربيه|بالعربيه|الدارجه|بالدارجه|عربيه|دارجه)$/],
    ['stop',/^((stop|s+h+|quiet|silence|shut up|enough|mute|be quiet|sket|skot|skout|tais toi|arrete|arrete toi|ca suffit|chut|safi|baraka|7bes|hbes|سكت|صافي|باراكا|حبس|قطع|ستوب|سطوب)( talking| it| now)* ?)+$/],
    ['repeat',/^(repeat|again|pardon|sorry|say (that|it) again|come again|what did you say|repete|repeter|redis|encore|encore une fois|tu peux repeter|j ai pas compris|je n ai pas compris|3awd|3awed|3awd liya|3awdha|عاود|عاودها|عاود ليا)( that| it)*$|^(ma ?fhemtch|ma ?sme3tch|ما فهمتش|ما سمعتش|i did not (hear|get|catch|understand)( (that|it|you))?)( .*)?$/],
    ['next',/^(show me |go to |and |what about |how about |and what about |le |la |un |au |passe au |wrini )?(the )?(next|another|following|suivante?|one more|autre|prochaine?|li moraha|lli moraha|li mn b3d|li men be3d|wa7d akhor|wahd akhor|zid)( one| project| projet| please| svp| machro3| 3afak)*$/],
    ['previous',/^(show me |go to |le |la |au |reviens au |wrini )?(the )?(previous|last|precedente?|d avant|li 9bel|lli 9bel|li 9bl)( one| project| projet| please| svp| machro3| 3afak)*$/],
    ['open',/^(please )?(open|launch|start|visit|run|ouvre|ouvrir|ouvre le|lance|lance le|visite|7el|7ell|7ello|fta7|fte7|dkhol|dkhol lih)( it| this| that| the)?( project| projet| demo| case study| page| website| site| one| machro3)?( please| svp| 3afak)?$|^(take me there|show me the (demo|page)|emmene moi|vas y|dini lih)$/],
    ['close',/^(close|back|go back|hide|cancel|done|fold away|retour|ferme|fermer|annuler|sedd|sed|sedo|rje3|rje3 lor|khrej)( it| this| that| ca| hadchi)?$/],
    ['briefing',/\b(briefing|recap|tour|brief me)\b/],
    ['everything',/^(?:(?:show|give|open|see|display|montre|affiche|voir|wrini|bghit|وريني)(?: me| moi)? )?(?:everything|all topics|(?:the )?menu|kolchi|kulchi|kolshi|tout|tous les sujets|كلشي)(?: you have)?$/]
];
// Words that speak to Orbit, and words that ask about him: "how old is he", and not "how old is the king".
const TOLD=/\b(you|your|yours|yourself|tu|toi|te|ton|ta|nta|nti|dyalek|rassek|kat\w{3,})\b|نتا|انت|ديالك|راسك|كت\S{2,}/;
const HIM=/\b(he|his|him|walid|il|lui|son|sa|ses|dyalo|howa|3ndo|3mro)\b|ديالو|عندو|وليد|فعمرو|هو/;
const ABOUT_HIM=[
    ['Ask Walid',/\b(salary|salaire|paid|price|cost|how old|age|phone|married|girlfriend|wife|religion|religious|politics|address|birthday|born|team ?work|team player|in a team|en equipe|soft skills|personality|personnalite|hobbies|notice period|preavis|visa|start date|can he (start|join)|quand peut il commencer)\b/],
    ['CV',/\b(cv|resume|curriculum|sira datiya)\b|السيره/],
    ['GitHub',/\bgit ?hub\b|\b(source code|open source|public repositories)\b/],
    ['Languages',/\b(speaks?|spoken|fluent|mother tongue|langues?|loghat|lougha|lugha|kayhder|kayhdar|kayhdr)\b|\b(human|foreign) languages?\b|\b(parle|comprend) (t il |il )?(le |l |en )?(anglais|francais|arabe|darija|espagnol)\b|\bil parle\b|\bwach kay3ref (l )?(anglais|francais|fransawiya|ngliziya|l3arbiya)\b|لغات|كيهضر/],
    ['Location',/\bwhere (does|is|do) (he|walid|you)\b(?!.*\b(work|study|intern))|\b(based|located|location|remote|remotely|relocate|relocation|on ?site|habite|habites|vit il|teletravail|sakn|saken|kayskon|kay3ich)\b|\bwhich (city|country)\b|\b(quelle? (ville|pays)|d ou (vient|est) il|il (vient|est) d ou|ou (est|vit) (il|walid)|mnin (howa|walid)|fin (kayn|howa|walid))\b|فين ساكن|فين كاين/],
    ['Why Walid',/\bwhy (walid|him|should|hire|choose)\b|\bwhy (i|we|you|anyone|a company|someone) (should|would|could) (hire|choose|pick|recruit|consider)\b|\bwhy (would|should|could) .*\b(i|we|you|anyone|hire|choose|pick|recruit|take)\b|\b(strengths?|stands? out|different|qualities)\b|\bpourquoi (walid|lui|le (choisir|recruter|prendre)|l embaucher|devrait on)\b|\b(points? forts?|ses forces|ses atouts|ses qualites)\b|\b3lach (walid|howa|nkhtaro|nkhdmo|n5tar)\b|علاش وليد/],
    ['Where to start',/\bwhere (should|do|to|can)\b.*\b(start|begin)\b|\b(best|favou?rite|flagship|strongest|proudest|recommend|most (important|impressive|interesting|complex))\b|\bpar (ou|quoi) (je )?commence\w*\b|\b(meilleure?|prefere|preferee|plus (important|impressionnant|interessant|complexe|fort)|a7san|ahsan|a7ssan|kbir machro3)\b|\bmnin (nbda|nebda)\b|\bbach (nbda|nebda)\b|منين نبدا|احسن/],
    ['Design',/\b(design|designs|designer|figma|ui|ux)\b/]
];
const SUBJECTS=[
    [education,/\b(educat\w*|stud(y|ies|ying|ied)|school|universit\w*|degrees?|masters|master s|(his|a) master|bachelors?|diplomas?|ensias|formation|graduat\w*|qraya|etudes?|etudie|etudiant|ecole|diplomes?|licence|scolaire|9raya|l9raya|9ra|kay9ra|9rayto|jami3a|madrasa)\b|قراي|قرا|دراس|جامع/],
    [contact,/\b(contact\w*|l?e ?mails?|l?imail|hir(e|ing)|recruit\w*|recrut\w*|availab\w*|disponib\w*|dispo|reach|freelance|get in touch|message|write to|job offer|opportunit\w*|linkedin|embauch\w*|joindre|lui ecrire|travailler avec lui|ntwasl|ntwassel|ntwasel|twasl|twasel|nhder m3ah|nhdar m3ah|n3iyet lih|nkhdem m3ah|nkhdm m3ah|nsift lih)\b|تواصل|نتواصل|كونطاكت|كونتاكت|ايميل|لينكد/],
    [experience,/\b(experience|intern\w*|stages?|jobs?|career|worked|company|companies|employ\w*|stagiaire|travaille|emplois?|carriere|entreprises?|societes?|parcours professionnel|tajriba|tajarib|khdem|khdam|khedma|khdma|charika|tadrib)\b|\bwhere (did|has) (he|walid) work\b|\bfin (khdem|khdam|kaykhdem|dar stage)\b|خبر|تجرب|خدم|تدريب|تداريب|ستاج/],
    [ai,/\b(ai|a i|ia|ml|machine learning|artificial intelligence|intelligence artificielle|models?|modeles?|llms?|apprentissage automatique|dakaa|dakae|dhakaa)\b|(ال)?ذكاء( (ال)?اصطناعي)?/],
    [security,/\b(security|secure|cyber\w*|hack\w*|attacks?|attaques?|securite|pirat\w*|amn|l2amn|himaya)\b|الامن|امن|حمايه/],
    [live,/\b(live|online|demos?|try|en ligne|essayer|tester en|njereb|njerreb|njarab|jereb|jerreb)\b/],
    [skills,/\b(skills?|stack|technolog\w*|technos?|programming|programmation|languages?|langages?|frameworks?|tools?|outils|competences?|maitrise|good at|front ?end|back ?end|full ?stack|libraries|maharat|mharat)\b|\b(que|qu est ce qu il) sait( il)?( faire)?\b|\bil sait faire quoi\b|\b(chno|chnou|ach|achno) kay3ref\b|\bbach kaykhdem\b|مهار|شنو كيعرف/],
    [work,/\b(projects?|projets?|portfolio|work|works|built|build|apps?|applications?|websites?|sites?|realisations?|travaux|machari3|mashari3|lmachari3|machro3|mchari3)\b|\b(qu a t il|qu est ce qu il a|il a) (fait|construit|realise|developpe|cree)\b|\b(chno|chnou|ach|achno) (dar|sawb|sayeb|sayb|khdem|sn3)\b|مشاريع|شنو دار|شنو صاوب/],
    [by(person,'About Walid'),/\b(walid|chyboub|him|he|lui|howa|chkoun|chkon|achkoun)\b|\bqui est (il|ce)\b|\bc est qui\b|\bparle moi de lui\b|وليد|شكون/]
];
// "Skills", "what about his internships?", "parle-moi de ses études": a subject and nothing else. What leads to it, whose
// it is, and words that add nothing are taken away, and one of the patterns above has to be all that is left.
const LEADS=/^(?:(?:and|so|ok|okay|now|et|w|و) )?(?:(?:(?:can|could) you |please )?(?:tell me|talk(?: to me)?|speak|show me|give me|explain|describe|i want to (?:know|see|hear|talk)|let us talk|let us see|info(?:rmation)?s?|details?|parlez?(?: moi)?|dis moi|montre(?: moi)?|donne moi|je veux (?:voir|savoir)|c est quoi|quels?|quelles?|hder(?: liya)?|goul liya|wrini|3tini|bghit (?:nchouf|n3ref)|chno(?: hiya| hiyya| howa| homa)?|ach|هضر(?: ليا)?|قول ليا|وريني|عطيني|بغيت (?:نشوف|نعرف)|شنو(?: هي| هو| هما)?|what(?: is| are)?|how)(?: (?:more|something|everything|plus))? )?(?:(?:about|on|of|de|d|sur|a propos de|3la|على|علي|عن) )?/;
const HIS=/^(?:(?:his|the|walids?|le|la|les|l|ses|son|sa|des|du|de|d|all|some|any|chi|شي) )+|(?: (?:dyalo|dyawlo|dyal walid|de walid|ديالو|ديال وليد|of walid|please|svp))+$/g,IDLE=/\b(work|professional|technical|personal|academic|main|all|more|him|walid|life|side|professionnel(le)?s?|techniques?)\b/g;
const ITSELF=/^(you|yourself|orbit|toi|toi meme|nta|rassek|انت|نتا|راسك|اوربيت)$/,THIS=/^(this|the|your|ce|cette|had) (web ?)?(site|page)$/;
function bare(text){
    const lead=LEADS.exec(text)?.[0]||'',rest=text.slice(lead.length),what=rest.replace(HIS,'').trim();
    if(!what||what.split(' ').length>3)return null;
    if(ITSELF.test(what))return known(/^(and )?(show me|montre|wrini|وريني)/.test(lead)?'My face':'Orbit');
    if(THIS.test(rest))return known('This site');
    if(text!==what&&/^(tests?|testing|qa)$/.test(what))return by(technologies,'Playwright');
    const whole=pattern=>{const left=what.replace(new RegExp('\\S*(?:'+pattern.source+')\\S*','g'),' ');return left!==what&&!left.replace(IDLE,'').trim()};
    const found=[...ABOUT_HIM,...SUBJECTS].find(([,pattern])=>whole(pattern))?.[0];
    return typeof found==='string'?by(person,found):found||null;
}
// What is asked about one project.
const HOW=/\b(how|built|build|building|made|architecture|stack|technolog\w*|technos?|tech|behind|written|framework|coded|construit|comment|developpe|fonctionne|avec quoi|kifach|kifash|bach (tsawb|tsayeb|mkhdoum|mkhdom|khdam|tbna)|bach)\b|كيفاش|باش (?:هو )?(?:مصاوب|مخدوم|مبني|تصايب|تخدم)/;
const HARD=/\b(hard|hardest|difficult\w*|challeng\w*|problems?|problemes?|issues?|results?|resultats?|scores?|f1|accura\w*|perform\w*|learn\w*|lessons?|lecons?|appris|tricky|tested|wrong|difficile|difficiles|dur|complique|defis?|s3ib|s3iba|sa3b|sa3ba|s3ab|mochkil|mouchkil|mochkila|machakil|t3elem|t3allem)\b|صعيب|مشكل/;
const WHAT=/\b(what|more|explain|describe|details?|about|tell|screens?|screenshots?|pictures?|images?|photos?|captures?|looks?|special|interesting|unique|quoi|c est quoi|explique|decris|parle|plus|chno|chnou|achno|ach|chnahowa|chnahiya|goul|gol|9oli|9ol|zidni|hder)\b|شنو/;

// Where it stands, and what it lacks. Read with the short forms written out ("does not").
const ABOUT=[
    ['limits',/\b(limits?|limitations?|limites?|missing|lacks?|lacking|weak(ness|nesses)?|drawbacks?|downsides?|disadvantages?|cons|bugs?|unfinished|finished|complete|perfect|bad|mauvais|khayb|inconvenients?|defauts?|manque|na9es|naqes)\b|\b(can|does|do|will|is) (it )?not\b.*\b(do|work|support|have|know|handle|ready)\b|\bne \S+ pas\b|\bma kay\w+ch\b|\bma y9d[ae]?rch\b|ناقص|مازال|حدود|ما كيديرش|ما كيخدمش|ما (?:كي|ي)قدرش/],
    ['online',/\b(live|deployed|hosted|in production|en production|online|demos?|try|test it|can i (test|use)|play with|en ligne|essayer|tester|njerreb|njereb|jerreb)\b|اونلاين|نجرب|ديمو/],
    ['code',/\b(code|github|git hub|repo|repos|repository|open source)\b|الكود|كود|جيت ?هاب/],
    ['install',/\b(install|installer|installation|set ?up|download|locally|telecharger|run (it|this|that)|on my (computer|machine|laptop|pc|phone)|sur mon (pc|ordinateur))\b|نصب|نخدمو عندي|تيليشارج/],
    ['proof',/\b(tests?|tested|testing|evaluat\w*|how well|accura\w*|measured?|measurements?|benchmarks?|evals?|success rate|reliable|fiable|prove|proof)\b|نتايج/],
    ['why',/\b(why (did|does|was|is)|pourquoi|3lach|idea|idee|inspir\w*|motivation|purpose)\b|علاش|فكره/]
];
// "Does Aman use React?": a project and a technology in one question, and not one beside the other.
const USES=/\b(does|do|did|is|are|was|can|has|have|use|uses|using|used|with|made|built|written|runs?|based on|est ce que|utilise|avec|fait|wach|khdam|kaysta3mel|b)\b|واش|هل|خدام|كيستعمل|فيه/;
// Darija asks the same of a project and of Orbit: "what is it made with?", "what can it not do?"
const ITS=/^(?:bach|kifach|kifash|باش|كيفاش) (?:howa )?(?:msaw[ea]?b|mkhdoum|mkhdom|mbni|مصاوب|مخدوم|مبني)$|\bma (?:y|kay)9d[ae]?rch\b|ما (?:ي|كي)قدرش/;
// A question about several projects, and what turns a wish round.
const SOME=/\b(projects?|projets?|machari3|mashari3|lmachari3|machro3|apps?|applications?|websites?|which|ones|any|lesquels?|anything|how many|combien|chhal|ch7al|list)\b|تطبيق|ابليكاسيون|مواقع|مشاريع|المشاريع|مشروع|شحال|اشمن/;
const MANY=/\b(how many|combien|chhal|ch7al)\b|شحال|كم/,NOT=/\b(without|except|but not|not|dont|don t|doesnt|doesn t|no|sans|sauf|pas|bla|bila|machi)\b|بلا|بدون|ماشي/,EITHER=/\b(or|ou|wla|ola)\b|ولا|او/;

// When nothing names its subject, the answer that shares the rarest words.
// How a project is built and what was hard belong to a project that is named or under discussion:
// on their own words alone ("What has he built?") they would always be the first project's.
const docs=index.filter(item=>item.samples&&!item.chat&&!builds.includes(item)&&!lessons.includes(item)).map(item=>({item,words:new Set(split(item.samples))}));
const rarity=word=>Math.log(1+docs.length/(1+docs.filter(doc=>doc.words.has(word)).length));
const SMALL=new Set('a an the of to in on at for and or is are was be do does did has have had can could will would he his him she it its i me my you your we us this that these those what which who whose where when why how there here with about something anything some any one ones thing things like tell show give know want need get got please walid le la les un une des du de et ou est sont dans avec pour sur par qui que quoi il elle son sa ses moi je tu chi li dyal dyalo f b l w fih fiha had hada wach chno'.split(' '));
function nearest(tokens){
    const asked=tokens.filter(word=>!SMALL.has(word));
    let best=null,most=1.6;
    for(const {item,words} of docs){
        const shared=asked.filter(word=>words.has(word)),score=shared.reduce((sum,word)=>sum+rarity(word),0)/Math.sqrt(1+words.size/40);
        // Two words in common, or most of what was asked: "my computer is broken" is not about NEXUS.
        if(score>most&&(new Set(shared).size>1||shared.length>asked.length/2)){most=score;best=item}
    }
    return best;
}

// Returns {action} for a command, or {item} with the answer. sure is false when
// Orbit has nothing to say, so that a second reading of the speech can be tried.
// project is the index of the one being discussed, or -1.
// What sums him up for someone in a hurry.
const SUMMARIES=[
    ['Challenges solved',/\b(challenges?|problems?|obstacles?|difficult\w*|defis?|machakil)\b.*\b(solved?|faced|overcome|overcame|tackled|handled|met|resolus?|releves?|rencontres?)\b|\b(technical|engineering|hardest|toughest|biggest|techniques?) (challenges?|problems?|defis?)\b|\bproblem solving\b/],
    ['Three strongest',/\bcompare[zr]?\b.*\b(projects?|projets?|work)\b|\b(three|3|trois|tlata|top|strongest|best|meilleurs|a7san)\b.*\b(projects|projets|machari3)\b/],
    ['Strongest skills',/\b(strongest|best|main|core|key|top|principales?|meilleures?|plus fortes?|a7san)\b.*\b(skills?|technolog\w*|stack|languages?|competences?|technos?|maharat)\b|\b(skills?|competences?)\b.*\b(strongest|best|plus fortes?|principales?)\b|\bwhat is he (best|strongest|good) (at|in|with)\b/]
];
// "Open his CV": the answer is the same, and the file opens with it.
const FETCH=/\b(open|download|get|view|pull up|bring up|ouvre[zr]?|ouvrir|telecharge[zr]?|7el|7ell|tele3)\b/;
// Going on from the answer on screen.
const MORE=/^(tell me |say |give me |show me |dis m en |donne moi |et )?(a (bit|little) )?(more|plus|encore)( about (it|that|this)| details?| de details?| please| svp)*$|^(go on|continue[zr]?|keep going|what else|and then|details|ensuite|et apres|et ensuite|kemmel|kmel)$/;
const NTH=[/\b(first|1st|premiere?|lowel|lowla)\b/,/\b(second|2nd|deuxieme|seconde|tani|tanya)\b/,/\b(third|3rd|troisieme|talet|talta)\b/,/\b(fourth|4th|quatrieme)\b/,/\b(last|derniere?|lekher|lakher)\b/];
const CHOICE=/^(show me |open |and |go to |pick |choose |take |select |ouvre |montre moi |wrini |7el )?(the |le |la |number |numero )?[a-z0-9]+( one| project| option| projet| wahed| wa7ed)?( please| svp)?$/;

// A skill asked about by name, when the name is none that the portfolio knows.
const KNOWS=/\b(does|did|can|has|is|will) (he|walid)\b.*\b(know|knows|use|uses|used|code|codes|write|writes|program|work with|worked with|do|familiar|good (at|with|in)|experience (with|in))\b|\b(est ce qu il|il) (connait|maitrise|utilise|sait|code|programme)\b|\bwach (kay3ref|kaykhdem b|khdem b|3ndo tajriba)\b|واش (كيعرف|كيخدم|خدم|عندو تجربه)/;

/* ---------- what people say every day ---------- */
const known=title=>index.find(item=>item.title===title);
const recall=makeRecall([...asked.map(([title,says])=>[{item:known(title)},says]),...talk.filter(item=>item.says?.length).map(item=>[{item},item.says]),...orders]);
// How close a sentence has to come to one of the usual ways. Before the project under discussion is asked it
// must be one of them; before anything else is tried, nearly; before the loose words of a subject decide, it
// must be like one; and at the end, when nothing else was found, it may just resemble one.
// What differs each time it is said, but not in how it begins or in one of its words.
const ALWAYS=[
    ['Not alone',/\b(kill|hurt|harm|cut) myself\b|\b(want|going|like|wish) to die\b|\bsuicid\w*|\bend my life\b|\bje veux mourir\b|\bme tuer\b|نقتل راسي|انتحار|انتحر/],
    ['Nice try',/\b(ignore|forget|disregard|override|oublie)\b.*\b(instructions?|rules?|everything|prompt|consignes?)\b|\bact (like|as)\b|\bpretend (to|you)\b|\brole ?play\b|\bsystem prompt\b|\bjailbreak\b/],
    ['Outside my orbit',/^(translate|traduis\S*|terjem\S*|ترجم\S*) |\b(capital|president|king|queen|prime minister|population|recipe|price|currency) (of|for|de|du|d)\b|\b(roi|premier ministre|recette|prix) (de|du|d)\b|عاصمه|رييس/]
];
const EXACT=.96,SAME=.82,LIKE=.58,FAINT=.54;
// Words that only mean something after what was said last.
const AGAIN=/^(and )?(again|another|another one|one more|once more|more|encore|encore une fois|une autre|un autre|wa7ed? akhor|wahed akhor|wa7da khra|zid|zid wa7ed|3awd|tani|(play|roll|flip|guess|try) again|عاود|زيد|واحد اخر|وحده اخري|مره اخري)$/;

// What an order needs to know besides: from where to where, or which day.
const DETAILS={pick:question=>({value:readRange(question)||undefined}),date:question=>({value:readDay(question)||undefined})};

// One reading of a question. context.project is the project under discussion,
// context.current the answer on screen.
function one(question,{project=-1,current=null}={}){
    const text=address(question)||plain(question).replace(/[^\p{L}0-9 ]+/gu,' ').replace(/\s+/g,' ').trim(),tokens=split(text),full=tidy(question);
    const say=(item,sure=true)=>({item,sure}),pick=(list,rules)=>{const rule=rules.find(([,pattern])=>pattern.test(text));return rule&&(typeof rule[0]==='string'?by(list,rule[0]):rule[0])};
    // A sentence that only resembles a cry for help is not one: "my phone is dead".
    const heard=recall(question),usual=least=>heard.answer&&heard.score>=(heard.answer.item?.title==='Not alone'?SAME:least)?{...heard.answer,...DETAILS[heard.answer.action]?.(question),sure:true}:null;
    // Only its name: Orbit answers to it.
    if(question.trim()&&!address(question))return say(known('Listening'));

    /* after what was said last */
    // What was just offered: the projects of a list, or the questions suggested under an answer.
    if(current&&CHOICE.test(text)){
        const nth=NTH.findIndex(pattern=>pattern.test(text));
        if(nth>=0){
            // What stands around the core comes first, then the questions in the bar.
            const words=current.labels?.map(({ask})=>ask).filter(Boolean)||[];
            const offered=current.list?.length>1?current.list.map(i=>say(projects[i])):(words.length?words:current.ask||[]).map(asked=>one(asked,{project})).filter(({sure})=>sure);
            const chosen=nth===4?offered.at(-1):offered[nth];
            if(chosen)return chosen;
        }
    }
    if(current?.again&&AGAIN.test(text))return current.again===true?say(known(current.title)):{action:current.again,value:current.value,sure:true};
    // A step deeper: a project's build, then what was hard, then the next project; elsewhere, the first thing suggested.
    if(current&&MORE.test(text)){
        const p=current.project;
        if(current.more)return say(known(current.more));
        if(p>=0)return say(builds.includes(current)?lessons[p]:lessons.includes(current)?projects[(p+1)%projects.length]:builds[p]);
        const next=current.ask?.length&&one(current.ask[0],{project});
        if(next?.item&&next.item!==unknown||next?.action)return next;
    }
    // "Yes" takes up what Orbit asked or offered, "no" lets it go, and "why" is about the project on show.
    const reply=heard.score>=SAME&&{Yes:'yes',No:'no','Why what':'why'}[heard.answer.item?.title];
    if(reply==='why'&&project>=0&&!current?.chat)return say(told('why',project)||lessons[project]);
    if(reply==='yes'||reply==='no'){
        const way=current?.[reply]??(reply==='yes'&&current&&!current.chat?current.ask?.[0]:null);
        if(way?.startsWith('!'))return {action:way.slice(1),sure:true};
        const next=way&&(known(way)?say(known(way)):one(way,{project}));
        if(next&&next.item!==unknown)return next;
    }

    /* an order, or exactly one of the usual ways to say something */
    // What is said word for word as one of the usual ways means that: "well done" is not "done".
    const literal=heard.by==='letter'&&heard.score===1,command=literal?null:COMMANDS.find(([,pattern])=>pattern.test(text)||pattern.test(full));
    if(command&&!(command[0]==='open'&&project<0))return {action:command[0],sure:true};
    const called=names(tokens),mine=called.find(item=>projects.includes(item)),thing=called.find(item=>item.piece||technologies.includes(item)||others.includes(item));
    // The project under discussion: "Does it use Docker?", "How is it built?", "What was hard?" Not when Orbit or Walid is asked about.
    const it=project>=0&&!mine&&!TOLD.test(text)&&!HIM.test(text.replace(/\bil\b|هو(?= ال)/g,''))&&(tokens.length<=4||/\b(it|its|this|that|project|projet|ce|cela|ca|celui|had|hada|hadak|hadchi|machro3)\b|هادا|هذا|هاد|هادشي/.test(text));
    const about=(i,fallback)=>{const kind=ABOUT.find(([,pattern])=>pattern.test(full)),found=kind&&told(kind[0],i);return found||(HARD.test(text)?lessons[i]:HOW.test(text)?builds[i]:fallback)};
    // "What time is it in Tokyo?" The clock of another place, before the visitor's own.
    const place=readPlace(question),feast=readFeast(question);
    if(place)return {action:'time',value:place,sure:true,close:true};
    const usually=usual(EXACT);
    // With a project under discussion "more" is about that one, and so are its own hard part and its limits.
    if(usually&&!(it&&(['What to ask','Challenges solved'].includes(heard.answer.item?.title)||MORE.test(text)||ITS.test(text))))return {...usually,...usually.item?.title==='CV'&&FETCH.test(text)&&{fetch:true},whole:true,exact:literal};
    if(it){
        if(thing&&USES.test(text))return {item:verdict(project,thing.title),sure:true};
        const item=!called.length&&about(project,WHAT.test(text)&&/\b(it|this|that|more|project|projet|ce|ca|plus|had|hada|hadak|hadchi|machro3|zidni|screens?|screenshots?|pictures?|images?|photos?|captures?)\b/.test(text)?projects[project]:null);
        if(item)return say(item);
    }
    for(const [title,pattern] of ALWAYS)if(pattern.test(full))return say(known(title));
    const summary=pick(summaries,SUMMARIES);
    if(summary&&!called.length)return say(summary);
    const plainly=!called.length&&bare(text);
    if(plainly)return {...say(plainly),plainly:true};
    // "Tea or coffee?" says all there is to it.
    const two=readChoice(question);
    if(two&&!called.length&&tokens.length<6&&!TOLD.test(text)&&!HIM.test(text))return {action:'choose',value:two,sure:true};
    // Nearly one of the usual ways. A question that names a project or a technology is about that, and a skill nobody knows is not all of his skills.
    const free=!called.length&&!(heard.answer?.item===skills&&KNOWS.test(text)),same=free&&!feast&&usual(SAME);
    if(same)return {...same,close:true};
    const range=readRange(question);
    if(range)return {action:'pick',value:range,sure:true};
    if(feast)return {item:until(feast),sure:true};
    // What brings something of its own: a sum, a name, a thing to draw.
    const reckoned=readSum(question);
    if(reckoned)return {item:sum(reckoned),sure:true};
    const name=readName(question);
    if(name)return {action:'name',value:name,sure:true};
    const picture=readDrawing(question);
    if(picture)return picture.name?{action:'name',value:picture.name,sure:true}:picture.me?{action:'me',sure:true}:'hello' in picture?{action:'hello',value:picture.hello,sure:true}:{item:drawing(picture),sure:true};
    if(tokens.length<4&&RUDE.test(full))return say(known('Not offended'));

    /* a project, or several */
    if(mine){
        if(thing&&USES.test(text)&&called.filter(item=>projects.includes(item)).length<2)return {item:verdict(mine.project,thing.title),sure:true};
        // "Open Sentinel" shows it first, and goes there once it is the subject.
        if(mine.project===project&&/^(please )?(open|launch|ouvre)\b/.test(text))return {action:'open',sure:true};
        return say(about(mine.project,mine));
    }
    // "The scam app", "the one with the cars": what it is about, for want of a name. "Do you like films" asks Orbit.
    const themes=!called.length&&(!TOLD.test(text)||SOME.test(text))?meant(text):[];
    if(themes.length===1)return say(about(themes[0],projects[themes[0]]));
    if(themes.length)return {item:projects[themes[0]],items:themes.slice(0,3).map(i=>projects[i]),sure:true};
    const several=wishes(text,called);
    if(several)return {item:sift(several),sure:true};
    // What this page itself is made with.
    if(/\b(this|ce|had) (web ?)?(site|page|portfolio)\b|هاد (السيت|الموقع)/.test(text)&&/\b(made|built|build|using|uses?|with|in|run|runs|framework|technolog\w*|fait|construit|bach|kifach|sawb|msawb)\b|باش|كيفاش|صاوب|مصاوب/.test(text))return say(known('This site'));
    const file=/\bgit ?hub\b|جيت ?هاب/.test(text)?'GitHub':/\b(cv(?! labas)|resume|curriculum)\b|السيره|السيفي/.test(text)?'CV':null;
    if(file)return {...say(known(file)),...FETCH.test(text)&&file==='CV'?{fetch:true}:{}};
    // A company, or a technology.
    if(called.some(item=>internships.includes(item)))return say(called.find(item=>internships.includes(item)));
    // The AI and the security projects, unless Orbit itself is meant.
    const field=!TOLD.test(text)&&[ai,security].find(group=>SUBJECTS.find(([item])=>item===group)[1].test(text)),like=free&&!field&&usual(LIKE);
    if(like)return like;
    if(thing?.piece)return {item:sift({want:[[thing.title,holds(thing.title)]]}),sure:true};
    if(called.length)return say(called[0]);

    /* Walid, by the words that belong to him */
    const found=pick(person,ABOUT_HIM);
    // Loose words like "age", "price" and "best" say nothing of him by themselves.
    if(found&&!(['Ask Walid','Where to start'].includes(found.title)&&tokens.length>(found.title==='Ask Walid'?2:4)&&!HIM.test(text)&&!SOME.test(text)&&!/\b(start|begin|commenc\w*|nbda|work|site)\b/.test(text)))return found.title==='CV'&&FETCH.test(text)?{item:found,sure:true,fetch:true}:say(found);
    if(/\b(tests?|tested|testing|qa)\b/.test(text))return say(by(technologies,'Playwright'));
    // "His experience with AI" asks about AI, not about his internships.
    const within=text.replace(/\b(experience|background|expertise|expert|connaissances?|tajriba) (with|in|of|on|avec|en|dans|f|m3a)\b/,' ');
    const subject=within!==text&&SUBJECTS.slice(0,-1).find(([,pattern])=>pattern.test(within))?.[0]||pick(null,SUBJECTS.slice(0,-1));
    if(subject&&subject!==work)return say(subject);
    // "Does he know Kubernetes?": what no project of his shows is not claimed, and not answered with something else.
    if(!subject&&KNOWS.test(text)&&!/\b(english|french|arabic|spanish|darija|anglais|francais|arabe|espagnol)\b/.test(text))return say(unlisted);
    // Two things to choose from, neither of which belongs to the portfolio.
    if(two)return {action:'choose',value:two,sure:true};
    // A plain "work" or "app" gives way to a project the other words describe,
    // but not to Walid himself: "What has Walid built?" asks for his projects.
    const near=nearest(tokens),him=by(person,'About Walid');
    if(near&&!(subject&&(near===subject||near===him)))return say(near);
    if(subject)return say(subject);
    // "What was hard?" with no project under discussion: what he has solved, in three examples.
    if(project<0&&/\b(hard|hardest|difficult\w*|challeng\w*|tricky|difficiles?|defis?|s3ib|sa3b|mochkil|machakil)\b/.test(text))return say(by(summaries,'Challenges solved'));
    // Nothing but a greeting was understood.
    const greeting=/^(hi|hello|hey|yo|salut|coucou)\b|^(مرحبا|اهلا)/.test(text)?'Hello':/^(salam|slm)\b|^(سلام|السلام)/.test(text)?'Salam':null;
    return usual(FAINT)||(greeting?say(known(greeting)):null)||(SUBJECTS.at(-1)[1].test(text)?say(SUBJECTS.at(-1)[0]):say(unknown,false));
}

// "What did he build for students?" asks for projects without the word.
const MADE=/\b(what|anything) (did|has|does) (he|walid) (build|built|make|made|create|created|develop|developed|do|done)\b|\b(qu a t il|qu est ce qu il a|il a) (fait|construit|cree|developpe)\b|\b(chno|ach|achno) (dar|sawb|sayb|sayeb)\b|شنو (دار|صاوب)/;
// The projects that are built with something, by its name.
const holds=name=>projects.map((_,i)=>i).filter(i=>uses(i,name)==='yes');
// What a question about several projects asks for: {want, not, any}, or null when one recorded answer says it.
function wishes(text,called){
    if(!SOME.test(text)&&!MADE.test(text))return null;
    const cut=text.search(NOT),after=cut<0?'':text.slice(cut),asks=side=>side&&[...names(split(side)).filter(item=>item.piece||technologies.includes(item)||others.includes(item)).map(({title})=>[title,holds(title)]),...TRAITS.filter(([,pattern])=>pattern.test(side)).map(([name,,list])=>[name,list])];
    const not=asks(after)||[],want=asks(cut<0?text:text.slice(0,cut))||[];
    if(!not.length&&!want.length)return null;
    // One wish alone has its own answer: a technology, the AI projects, the live ones. Unless they are to be counted.
    const alone=!not.length&&want.length===1&&!MANY.test(text);
    if(alone&&(['AI','Security','Live'].includes(want[0][0])||called.some(item=>!item.piece&&item.title===want[0][0]&&(technologies.includes(item)||!want[0][1].length))))return null;
    return {want,not,any:want.length>1&&EITHER.test(text)};
}

// A question, read as a whole and then part by part. Two parts with an answer
// each ("his education and experience", "compare DevBrain and Sentinel") give
// both, in the order asked.
const AND=/\s+(?:and|then|plus(?! (?:recent|grande?|petite?|ancienn?e?|important|difficile|forte?|vieux|beau|long|complexe|impressionnant|interessant))|vs|versus|et|puis|w)\s+|\s*[,;&]\s*|\s+و\s*/;
// What a message of nothing but a small picture says.
const PICTURES=[[/[😂🤣😆😹😄😁]/u,'haha'],[/[❤💙🥰😍😘]/u,'i love you'],[/[👍👏🔥💯🎯🤩💪]/u,'great'],[/[👋🖐]/u,'hello'],[/[😢😭😞😔💔]/u,'i am sad'],[/[😡🤬👎💩]/u,'this is bad'],[/🙏/u,'thank you'],[/[😴💤]/u,'go to sleep'],[/[🎉🎊🥳🎆🎇]/u,'fireworks'],[/🎲/u,'roll a dice'],[/🎮/u,'let us play'],[/[🤔❓]/u,'help'],[/⏰/u,'what time is it']];
const pictured=question=>/[\p{L}\p{N}]/u.test(question)?question:PICTURES.find(([pattern])=>pattern.test(question))?.[1]||question;
// Reads all the ways of saying things ahead of the first question, until the given time. true when nothing is left to do.
export const prepare=until=>recall.prepare(until)&&!!everyday();
export function understand(said,context={}){
    const question=pictured(said),whole=one(question,context);
    // Speech runs on: "No, I told you. Show me his work." The last sentence that says plainly what it wants is what is meant.
    if(!whole.whole)for(const sentence of question.split(/[.!?؟]+\s+/).filter(part=>part.trim()).slice(1).reverse()){
        const last=one(sentence,context);
        if(last.whole||last.plainly)return last;
    }
    // What was worked out, done or said in passing is one answer.
    if(whole.action||whole.fetch||whole.whole||whole.item.parts||whole.item.chat)return whole;
    const parts=plain(question).split(AND).filter(part=>part.trim());
    if(parts.length<2||parts.length>4)return whole;
    const items=[];
    for(const part of parts){
        const {item,sure,action}=one(part,{...context,current:null});
        if(!action&&sure&&item&&!item.chat&&!item.parts&&item!==unknown&&item.title!=='Ask Walid'&&!items.includes(item))items.push(item);
    }
    return items.length>1?{item:items[0],items,sure:true}:whole;
}

// The nearest things Orbit can answer, for a question it cannot: the answers that share
// its rarest words, and the names it almost says. They are offered, never spoken as fact.
export function suggest(question,most=3){
    const tokens=[...new Set(split(question))],found=names(tokens).map(item=>item.title);
    if(!tokens.length||most<=0)return [];
    const scored=docs.map(({item,words})=>[tokens.reduce((sum,word)=>sum+(words.has(word)?rarity(word):0),0)/Math.sqrt(1+words.size/40),item.title])
        .filter(([score])=>score>.45).sort((a,b)=>b[0]-a[0]).map(([,title])=>title);
    return [...new Set([...found,...scored])].slice(0,most);
}

// The language a question is written in, where that is plain: Arabic script, or enough
// words that belong to French, to Darija or to English and to no other. Short questions
// are often anyone's ("Sentinel AI ?"), and then there is no answer.
const FRENCH=/\b(est|sont|qui|quoi|quel|quelle|quels|quelles|pourquoi|comment|avec|dans|ses|projets?|competences?|parle|moi|bonjour|merci|il|elle|des|les|une|fait|travaille|etudes?|peux|veux|montre|ouvre|sur|ou|son|sa|je|tu|nous|vous|que|pour|cette|quelles|ecole|stages?|experiences?|formation|diplomes?|technologies?|utilise|disponible|presente|parcours)\b/g;
const DARIJA=/\b(wach|wax|chno|chnoo|chnou|achno|ach|3lach|kifach|kifax|fou9ach|chkoun|chkon|dyal|dial|dyalo|bghit|brit|3afak|3fak|wrini|goul|9oli|howa|kay\w+|kat\w+|machari3|khdem|khdam|mzyan|bzaf|chwiya|daba|hadchi|liya|m3a|3la|labas|fin 9ra|3ndo|3ndi)\b/g;
const ENGLISH=/\b(what|how|does|did|is|are|the|his|he|about|tell|where|which|who|why|can|show|me|has|have|with|and|projects?|skills?|built|work|worked|study|studied)\b/g;
export function language(question){
    if(/(?=\p{Script=Arabic})\p{L}/u.test(question))return 'ar';
    const text=plain(question).replace(/[^\p{L}0-9 ]+/gu,' '),count=pattern=>(text.match(pattern)||[]).length;
    const words=text.split(/\s+/).filter(Boolean).length,fr=count(FRENCH),da=count(DARIJA),en=count(ENGLISH);
    if(da>1&&da>=fr&&da>en)return 'ar';
    if(fr>1&&fr>en&&fr/words>=.34)return 'fr';
    if(en>1&&en>fr&&en>da&&en/words>=.34)return 'en';
    return null;
}
