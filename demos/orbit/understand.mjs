// Finds the answer to a question, in the browser and without a language model.
// It looks for what the question names (a project, a technology, a company), for
// what it wants to know, and remembers the project that was just discussed, so
// "How is it built?" works. Speech recognition bends names, so they also match
// by their usual mishearings and within a letter or two. English comes first,
// then French and Moroccan Darija, in Latin letters (with 3, 7 and 9 for the
// sounds Latin lacks) and in Arabic script. Every reading leads to an answer
// that already exists and is recorded; none of them adds a fact.
// A question with two subjects ("his education and experience") gets both
// answers in turn. With the answer on screen as context, "tell me more" goes a
// step deeper and "the second one" picks from what was just offered.
// A skill that no project shows is not claimed ("Does he know Rust?"), and a
// question with no answer comes back with the nearest things Orbit can answer.
import {projects,builds,lessons,internships,technologies,others,topics,ai,security,live,person,talk,unknown,unlisted,index,summaries} from './knowledge.mjs';

const plain=text=>text.toLowerCase().replace(/[’']/g,'\'').normalize('NFD').replace(/\p{M}/gu,'');
const split=text=>plain(text).replace(/'s\b/g,'').replace(/'/g,'').match(/[\p{L}0-9]+/gu)||[];

/* ---------- names ---------- */
const HEARD={
    'DevBrain AI':['devbrain','devbrainai','davebrain','defbrain','debbrain','devbrand','devbrains'],
    'Sentinel AI':['sentinel','sentinelai','sentinelle','sentinels','centinel'],
    NotebookCW:['notebookcw','notebook','notebooks','notebookcdouble','notebookllm'],
    LifeOS:['lifeos','lifeus','liveos','lifehours','lifeofs'],
    AutoSphere:['autosphere','autospear','autosfere','atmosphere','ottosphere'],
    'Food Relay':['foodrelay','foodreally','foodrally','foodrely','foodrelate','foodrelays'],
    MovieSports:['moviesports','moviesport','moviessports','moviesspot'],
    'Security Lab':['securitylab','securitylabs','securitylabo','securitylap'],
    'Books Library':['bookslibrary','booklibrary','books','library','bookslibraries'],
    Daleel:['daleel','dalil','dalel','delil','daliel','daleal'],
    'Canzi Tech':['canzi','canzitech','kanzi','cansi','canzee'],
    OGEC:['ogec','ojec','ogek','ojek'],
    'Next.js':['nextjs','nextjay','nextjess'],'Spring Boot':['springboot','spring','java'],FastAPI:['fastapi','fastapis','fastipi'],
    PostgreSQL:['postgresql','postgres','postgre','postgress','postgresequel','sql','database','databases'],
    'scikit-learn':['scikitlearn','scikit','sklearn','sykitlearn','psychiclearn','randomforest'],
    'Node.js':['nodejs','node','express','expressjs'],'Tailwind CSS':['tailwind','tailwindcss'],'Vue.js':['vue','vuejs'],
    React:['react','reactjs'],TypeScript:['typescript','typescripts','ts'],JavaScript:['javascript','js'],Laravel:['laravel','laravelle','php','larval'],
    Ollama:['ollama','olama','ohllama','llama'],Docker:['docker','dockercompose','containers'],Playwright:['playwright','playwrite'],
    MongoDB:['mongodb','mongo'],SonarQube:['sonarqube','sonar','sonarcube']
};
const named=[...projects,...internships,...technologies,...others].flatMap(item=>(HEARD[item.title]||[split(item.title).join('')]).map(name=>[name,item]));
// Everyday words, and every word of the answers' own keywords, are taken at
// face value: "reach him" is not a badly heard "React".
const everyday=new Set([...'what which where when does have with about tell show give know would could should there their these those think thing things other after before again right place great small large long first last same another while house world still every never under might through money night light sound words write years people make made more most much many some something want need like look find open close stop start please live love sure back best good hard next flash brain relay really movie sport sports book notebook library food life auto test tests'.split(' '),
    ...index.flatMap(item=>split(item.samples||''))]);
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
    const found=[];
    for(let size=3;size;size--)for(let i=0;i+size<=tokens.length;i++){
        const part=tokens.slice(i,i+size),heard=part.join('');
        for(const [name,item] of named){
            const loose=name.length>=5&&heard.length>=5&&(size>1?name.length>=8&&!part.every(word=>everyday.has(word)):!everyday.has(heard));
            const miss=heard===name?0:loose?apart(heard,name,name.length>=8?2:1):9;
            if(miss<=(name.length>=8?2:1))found.push({item,weight:name.length-miss*3});
        }
    }
    return [...new Set(found.sort((a,b)=>b.weight-a.weight).map(({item})=>item))];
}

/* ---------- what is asked ---------- */
const by=(list,title)=>list.find(item=>item.title===title);
const [work,skills,experience,education,contact]=topics;
// What the visitor may tell Orbit to do, rather than ask.
const COMMANDS=[
    // The language to listen in, and going on with a tour that a question interrupted.
    ['english',/^(please )?(speak |talk |listen |switch to |in |parle |ecoute |en |hder |b |b l )*(english|anglais|ingliziya|l ?ingliziya|nglizia)( please| svp| 3afak)?$|^(الإنجليزية|بالإنجليزية|انجليزية)$/],
    ['french',/^(please )?(speak |talk |listen |switch to |in |parle |ecoute |en |hder |b |b l )*(french|francais|fransawiya|l ?fransawiya|fransais)( please| svp| 3afak)?$|^(الفرنسية|بالفرنسية|فرنسية)$/],
    ['arabic',/^(please )?(speak |talk |listen |switch to |in |parle |ecoute |en |hder |b |b l )*(arabic|arabe|darija|3arbiya|l ?3arbiya|l3arbia|darja)( please| svp| 3afak)?$|^(العربية|بالعربية|الدارجة|بالدارجة|عربية|دارجة)$/],
    ['resume',/^(please )?(continue|resume|go on with|carry on with|back to|return to|reprends|reprendre|continuer|continuez|kmel|kemmel|rje3 l)( with)?( the| la| le| l)? ?(tour|visit|visite|presentation|pitch|briefing|jawla)( please| svp| 3afak)?$/],
    ['stop',/^(orbit )?(stop|quiet|silence|shut up|enough|mute|be quiet|sket|skot|skout|tais toi|arrete|arrete toi|ca suffit|chut|safi|baraka|7bes|hbes)( talking| it| please| now| orbit| svp| 3afak)*$|^(سكت|صافي|باراكا)$/],
    ['repeat',/^(please )?(repeat|again|pardon|sorry|say (that|it) again|come again|what did you say|repete|repeter|redis|encore|encore une fois|tu peux repeter|j ai pas compris|je n ai pas compris|3awd|3awed|3awd liya|3awdha|ma fhemtch|mafhemtch)( that| it| please| svp| 3afak)*$|^(عاود|عاودها)$/],
    ['next',/^(show me |go to |and |what about |how about |and what about |le |la |un |au |passe au |wrini )?(the )?(next|another|following|suivante?|one more|autre|prochaine?|li moraha|lli moraha|li mn b3d|li men be3d|wa7d akhor|wahd akhor|zid)( one| project| projet| please| svp| machro3| 3afak)*$/],
    ['previous',/^(show me |go to |le |la |au |reviens au |wrini )?(the )?(previous|last|precedente?|d avant|li 9bel|lli 9bel|li 9bl)( one| project| projet| please| svp| machro3| 3afak)*$/],
    ['open',/^(please )?(open|launch|start|visit|run|ouvre|ouvrir|ouvre le|lance|lance le|visite|7el|7ell|7ello|fta7|fte7|dkhol|dkhol lih)( it| this| that| the)?( project| projet| demo| case study| page| website| site| one| machro3)?( please| svp| 3afak)?$|^(take me there|show me the (demo|page)|emmene moi|vas y|dini lih)$/],
    ['close',/^(close|back|go back|hide|cancel|done|fold away|retour|ferme|fermer|annuler|sedd|sed|sedo|rje3|rje3 lor|khrej)( it| this| that| ca| hadchi)?$/],
    ['briefing',/\b(briefing|recap|tour|brief me)\b/],
    ['recruiter',/\b(recruiters?|recruteurs?|recruteuse|headhunter|chasseur de tetes)\b|\bhiring manager\b|\b(i am|i m|im|we are|we re|je suis|nous sommes) (hiring|en recrutement)\b|\b(mode|tour|visite) (recruteur|recrutement)\b|\b(elevator|quick|short) (pitch|summary|version)\b|^(the )?pitch$/],
    ['everything',/\b(everything|all topics|menu|kolchi|kulchi|kolshi)\b|^tout$|\b(montre|affiche|voir) (moi )?tout\b|\btous les sujets\b|كلشي/]
];
const ABOUT_ORBIT=[
    ['How are you',/\bhow (are you|is it going|do you do|you doing)\b|\b(labas|la bas|ca va|comment (vas tu|allez vous|tu vas)|tu vas bien|kidayr|ki dayr|kidayra|ki dayra|kif dayr|kifach dayr|cv labas|bikhir)\b|لاباس|كيداير|كي داير/],
    ['How I work',/\bhow (do|did) you (work|know|answer|do (that|this|it))\b|\b(chatgpt|gpt|claude|gemini|copilot)\b|\bare you (real|recorded|human|an? (bot|robot|machine|human|person|ai|real))\b|\byour voice\b|\bcomment (tu |est ce que tu )?(marches?|fonctionnes?|sais|reponds)\b|\b(es tu|tu es|t es) (un |une )?(robot|humain|ia|machine|vrai|reel)\b|\bta voix\b|\bkifach (katkhdem|kat3ref|khdam|katjaweb)\b|\bwach nta (robot|bnadem|ia|machine)\b/],
    ['Orbit',/\bwho are you\b|\byour name\b|\bare you (jarvis|orbit)\b|\bwhat are you\b|\bjarvis\b|\bwho (made|built|created) you\b|\b(chkoun|chkon|chkoune|achkoun) nta\b|\bnta (chkoun|chkon)\b|\bqui es tu\b|\b(tu es|t es) qui\b|\bc est quoi orbit\b|\b(ton nom|comment tu t appelles|tu t appelles comment)\b|\b(chno|chnou|achno|ach) (smitek|smiytek|smitk)\b|\bsmitek\b|\bqui t a (cree|fait|construit)\b|\bchkoun (sawbek|sayebek|sn3ek)\b|شكون نتا|شنو سميتك/],
    ['What to ask',/^help\b|\bwhat (can|should|do) (i|you) (ask|say|do)\b|\bhow can you help\b|\boptions\b|^(aide|aide moi|a l aide|3awni|3aweni)\b|\b(que|quoi|qu est ce que) (puis je|je peux|peux tu|tu peux)( te)? (demander|faire|dire)\b|\bje peux (te )?demander quoi\b|\b(chno|chnou|ach|achno) (n9der|ymken|ne9der)( li)? (nsowlek|nsewlek|nsawlek|ndir|ngol)\b|\b(chno|ach) kat3ref\b/]
];
const ABOUT_HIM=[
    ['Ask Walid',/\b(salary|salaire|paid|price|cost|how old|age|phone|whatsapp|married|girlfriend|wife|religion|religious|politics|address|birthday|born|weakness(es)?|faiblesses?|points? faibles?|team ?work|team player|in a team|en equipe|soft skills|personality|personnalite|hobbies|notice period|preavis|visa|start date|when can he start|quand peut il commencer)\b/],
    ['CV',/\b(cv|resume|curriculum|sira datiya)\b|السيرة/],
    ['GitHub',/\bgit ?hub\b|\b(source code|open source|public repositories)\b/],
    ['Languages',/\b(speaks?|spoken|fluent|mother tongue|langues?|loghat|lougha|lugha|kayhder|kayhdar|kayhdr)\b|\b(human|foreign) languages?\b|\b(parle|comprend) (t il |il )?(le |l |en )?(anglais|francais|arabe|darija|espagnol)\b|\bil parle\b|\bwach kay3ref (l )?(anglais|francais|fransawiya|ngliziya|l3arbiya)\b|لغات|كيهضر/],
    ['Location',/\bwhere (does|is|do) (he|walid|you)\b(?!.*\b(work|study|intern))|\b(based|located|location|remote|remotely|relocate|relocation|on ?site|habite|habites|vit il|teletravail|sakn|saken|kayskon|kay3ich)\b|\bwhich (city|country)\b|\b(quelle? (ville|pays)|d ou (vient|est) il|il (vient|est) d ou|ou (est|vit) (il|walid)|mnin (howa|walid)|fin (kayn|howa|walid))\b|فين ساكن|فين كاين/],
    ['Why Walid',/\bwhy (walid|him|should|hire|choose)\b|\bwhy (i|we|you|anyone|a company|someone) (should|would|could) (hire|choose|pick|recruit|consider)\b|\bwhy would (i|we|you|anyone)\b|\b(strengths?|stands? out|different|qualities)\b|\bpourquoi (walid|lui|le (choisir|recruter|prendre)|l embaucher|devrait on)\b|\b(points? forts?|ses forces|ses atouts|ses qualites)\b|\b3lach (walid|howa|nkhtaro|nkhdmo|n5tar)\b|علاش وليد/],
    ['Where to start',/\bwhere (should|do|to|can)\b.*\b(start|begin)\b|\b(best|favou?rite|flagship|strongest|proudest|recommend|most (important|impressive|interesting|complex))\b|\bpar (ou|quoi) (je )?commence\w*\b|\b(meilleure?|prefere|preferee|plus (important|impressionnant|interessant|complexe|fort)|a7san|ahsan|a7ssan|kbir machro3)\b|\bmnin (nbda|nebda)\b|\bbach (nbda|nebda)\b|منين نبدا|أحسن/],
    ['Design',/\b(design|designs|designer|figma|ui|ux)\b/]
];
const SUBJECTS=[
    [education,/\b(educat\w*|stud(y|ies|ying|ied)|school|universit\w*|degrees?|masters|master s|(his|a) master|bachelors?|diplomas?|ensias|formation|graduat\w*|qraya|etudes?|etudie|etudiant|ecole|diplomes?|licence|scolaire|9raya|l9raya|9ra|kay9ra|9rayto|jami3a|madrasa)\b|قراي|قرا|دراس|جامع/],
    [contact,/\b(contact\w*|e ?mails?|hir(e|ing)|recruit\w*|recrut\w*|availab\w*|disponib\w*|dispo|reach|freelance|get in touch|message|write to|job offer|opportunit\w*|linkedin|embauch\w*|joindre|lui ecrire|travailler avec lui|ntwasl|ntwassel|ntwasel|twasl|twasel|nhder m3ah|nhdar m3ah|n3iyet lih|nkhdem m3ah|nkhdm m3ah|nsift lih)\b|تواصل|نتواصل/],
    [experience,/\b(experience|intern\w*|stages?|jobs?|career|worked|company|companies|employ\w*|stagiaire|travaille|emplois?|carriere|entreprises?|societes?|parcours professionnel|tajriba|tajarib|khdem|khdam|khedma|khdma|charika|tadrib)\b|\bwhere (did|has) (he|walid) work\b|\bfin (khdem|khdam|kaykhdem|dar stage)\b|خبر|تجرب|خدم|تدريب/],
    [ai,/\b(ai|a i|ia|ml|machine learning|artificial intelligence|intelligence artificielle|models?|modeles?|llms?|apprentissage automatique|dakaa|dakae|dhakaa)\b|الذكاء|ذكاء/],
    [security,/\b(security|secure|cyber\w*|hack\w*|attacks?|attaques?|securite|pirat\w*|amn|l2amn|himaya)\b|الأمن|أمن|حماية/],
    [live,/\b(live|online|demos?|try|en ligne|essayer|tester en|njereb|njerreb|njarab|jereb|jerreb)\b/],
    [skills,/\b(skills?|stack|technolog\w*|technos?|programming|programmation|languages?|langages?|frameworks?|tools?|outils|competences?|maitrise|good at|front ?end|back ?end|full ?stack|libraries|maharat|mharat)\b|\b(que|qu est ce qu il) sait( il)?( faire)?\b|\bil sait faire quoi\b|\b(chno|chnou|ach|achno) kay3ref\b|\bbach kaykhdem\b|مهار|شنو كيعرف/],
    [work,/\b(projects?|projets?|portfolio|work|works|built|build|apps?|applications?|websites?|sites?|realisations?|travaux|machari3|mashari3|lmachari3|machro3|mchari3)\b|\b(qu a t il|qu est ce qu il a|il a) (fait|construit|realise|developpe|cree)\b|\b(chno|chnou|ach|achno) (dar|sawb|sayeb|sayb|khdem|sn3)\b|مشاريع|شنو دار|شنو صاوب/],
    [by(person,'About Walid'),/\b(walid|chyboub|him|he|lui|howa|chkoun|chkon|achkoun)\b|\bqui est (il|ce)\b|\bc est qui\b|\bparle moi de lui\b|وليد|شكون/]
];
const CHAT=[
    ['Thank you',/\b(thanks?|thank you|thx|merci|shukran|choukran|chokran|chokrane|choukrane|baraka llahou fik|barak allah fik|lah y7fdek|lay7fdek|allah y3tik sa7a|lah y3tik sa7a|ysslmo|yslmo)\b|شكر|بارك الله/],
    ['Goodbye',/\b(bye|goodbye|good night|see you|ciao|tchao|au revoir|a bientot|a plus|a la prochaine|bonne (nuit|journee|soiree)|bslama|beslama|m3a salama|thalla|thella|lay3awnek|lah y3awnek|tsba7 3la khir)\b|بسلام|مع السلام/],
    ['A joke',/\b(joke|funny|laugh|blague|rigolo|fais moi rire|nokta|nokat|da7kni|dhekni|d7kni)\b|نكتة|ضحكني/],
    ['Kind words',/\b(cool|wow|nice|amazing|awesome|beautiful|impressive|great|love|well done|bravo|zwin|zwina|zouin|good job|perfect|super|genial|magnifique|incroyable|impressionnant|bien joue|chapeau|parfait|j adore|top|mzyan|mezyan|mzian|wa3r|wa3er|nadi|naadi|tbarkllah|tbarklah|tbark allah|khatir)\b|واعر|زوين|تبارك الله|مزيان/],
    ['Hello',/^(hi|hello|hey|yo|salam|slm|salut|coucou|cc|bonjour|bonsoir|bjr|ahlan|marhba|salam (alaykoum|alikoum|3alikom|3likom|alaikum)|good (morning|afternoon|evening))\b|^(سلام|السلام|أهلا|اهلا|مرحبا)/]
];
// What is asked about one project.
const HOW=/\b(how|built|build|building|made|architecture|stack|technolog\w*|technos?|tech|behind|written|framework|coded|construit|comment|developpe|fonctionne|avec quoi|kifach|kifash|bach (tsawb|tsayeb|mkhdoum|mkhdom|khdam|tbna)|bach)\b|كيفاش/;
const HARD=/\b(hard|hardest|difficult\w*|challeng\w*|problems?|problemes?|issues?|results?|resultats?|scores?|f1|accura\w*|perform\w*|learn\w*|lessons?|lecons?|appris|tricky|tested|wrong|difficile|difficiles|dur|complique|defis?|s3ib|s3iba|sa3b|sa3ba|s3ab|mochkil|mouchkil|mochkila|machakil|t3elem|t3allem)\b|صعيب|مشكل/;
const WHAT=/\b(what|more|explain|describe|details?|about|tell|screens?|screenshots?|pictures?|images?|photos?|captures?|looks?|special|interesting|unique|quoi|c est quoi|explique|decris|parle|plus|chno|chnou|achno|ach|chnahowa|chnahiya|goul|gol|9oli|9ol|zidni|hder)\b|شنو/;

// When nothing names its subject, the answer that shares the rarest words.
// How a project is built and what was hard belong to a project that is named or under discussion:
// on their own words alone ("What has he built?") they would always be the first project's.
const docs=index.filter(item=>item.samples&&!item.chat&&!builds.includes(item)&&!lessons.includes(item)).map(item=>({item,words:new Set(split(item.samples))}));
const rarity=word=>Math.log(1+docs.length/(1+docs.filter(doc=>doc.words.has(word)).length));
function nearest(tokens){
    let best=null,most=1.6;
    for(const {item,words} of docs){
        const score=tokens.reduce((sum,word)=>sum+(words.has(word)?rarity(word):0),0)/Math.sqrt(1+words.size/40);
        if(score>most){most=score;best=item}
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
const KNOWS=/\b(does|did|can|has|is|will) (he|walid)\b.*\b(know|knows|use|uses|used|code|codes|write|writes|program|work with|worked with|do|familiar|good (at|with|in)|experience (with|in))\b|\b(est ce qu il|il) (connait|maitrise|utilise|sait|code|programme)\b|\bwach (kay3ref|kaykhdem b|khdem b|3ndo tajriba)\b/;
// One reading of a question. context.project is the project under discussion,
// context.current the answer on screen.
function one(question,{project=-1,current=null,pending=false}={}){
    const text=plain(question).replace(/[^\p{L}0-9 ]+/gu,' ').replace(/\s+/g,' ').trim(),tokens=split(question);
    const say=(item,sure=true)=>({item,sure}),pick=(list,rules)=>{const rule=rules.find(([,pattern])=>pattern.test(text));return rule&&(typeof rule[0]==='string'?by(list,rule[0]):rule[0])};
    // What was just offered: the projects of a list, or the questions suggested under an answer.
    if(current&&CHOICE.test(text)){
        const nth=NTH.findIndex(pattern=>pattern.test(text));
        if(nth>=0){
            const offered=current.list?.length>1?current.list.map(i=>projects[i]):(current.ask||[]).map(asked=>one(asked,{project}).item).filter(Boolean);
            const chosen=nth===4?offered.at(-1):offered[nth];
            if(chosen)return say(chosen);
        }
    }
    // "Go on", after a question that interrupted a tour, goes on with the tour.
    if(pending&&MORE.test(text))return {action:'resume',sure:true};
    // A step deeper: a project's build, then what was hard, then the next project; elsewhere, the first thing suggested.
    if(current&&MORE.test(text)){
        const p=current.project;
        if(p>=0)return say(builds.includes(current)?lessons[p]:lessons.includes(current)?projects[(p+1)%projects.length]:builds[p]);
        const next=current.ask?.length&&one(current.ask[0],{project}).item;
        if(next&&next!==unknown)return say(next);
    }
    const command=COMMANDS.find(([,pattern])=>pattern.test(text));
    if(command&&!(['open','repeat'].includes(command[0])&&project<0&&command[0]==='open'))return {action:command[0],sure:true};
    const about=(i,fallback)=>HARD.test(text)?lessons[i]:HOW.test(text)?builds[i]:fallback;
    const called=names(tokens),mine=called.find(item=>projects.includes(item));
    if(mine){
        // "Open Sentinel" shows it first, and goes there once it is the subject.
        if(mine.project===project&&/^(please )?(open|launch|ouvre)\b/.test(text))return {action:'open',sure:true};
        return say(about(mine.project,mine));
    }
    if(called.some(item=>internships.includes(item)))return say(called.find(item=>internships.includes(item)));
    const self=pick(talk,ABOUT_ORBIT);
    if(self)return say(self);
    if(called.length)return say(called[0]);
    // The project under discussion: "How is it built?", "What was hard?"
    if(project>=0&&(tokens.length<=4||/\b(it|its|this|that|project|projet|ce|cela|ca|celui|had|hada|hadak|hadchi|machro3)\b/.test(text))){
        const item=about(project,WHAT.test(text)&&/\b(it|this|that|more|project|projet|ce|ca|plus|had|hada|hadak|hadchi|machro3|zidni|screens?|screenshots?|pictures?|images?|photos?|captures?)\b/.test(text)?projects[project]:null);
        if(item)return say(item);
    }
    const summary=pick(summaries,SUMMARIES);
    if(summary)return say(summary);
    const found=pick(person,ABOUT_HIM);
    if(found)return found.title==='CV'&&FETCH.test(text)?{item:found,sure:true,fetch:true}:say(found);
    if(/\b(tests?|tested|testing|qa)\b/.test(text))return say(by(technologies,'Playwright'));
    // "His experience with AI" asks about AI, not about his internships.
    const within=text.replace(/\b(experience|background|expertise|expert|connaissances?|tajriba) (with|in|of|on|avec|en|dans|f|m3a)\b/,' ');
    const subject=within!==text&&SUBJECTS.slice(0,-1).find(([,pattern])=>pattern.test(within))?.[0]||pick(null,SUBJECTS.slice(0,-1));
    if(subject&&subject!==work)return say(subject);
    // "Does he know Rust?": what no project of his shows is not claimed, and not answered with something else.
    if(!subject&&KNOWS.test(text)&&!/\b(english|french|arabic|spanish|darija|anglais|francais|arabe|espagnol)\b/.test(text))return say(unlisted);
    // A plain "work" or "app" gives way to a project the other words describe,
    // but not to Walid himself: "What has Walid built?" asks for his projects.
    const near=nearest(tokens),him=by(person,'About Walid');
    if(near&&!(subject&&(near===subject||near===him)))return say(near);
    if(subject)return say(subject);
    // "What was hard?" with no project under discussion: what he has solved, in three examples.
    if(project<0&&/\b(hard|hardest|difficult\w*|challeng\w*|tricky|difficiles?|defis?|s3ib|sa3b|mochkil|machakil)\b/.test(text)&&!CHAT.some(([,pattern])=>pattern.test(text)))return say(by(summaries,'Challenges solved'));
    return say(pick(talk,CHAT)||pick(null,SUBJECTS.slice(-1))||unknown,CHAT.concat(SUBJECTS.slice(-1)).some(([,pattern])=>pattern.test(text)));
}

// A question, read as a whole and then part by part. Two parts with an answer
// each ("his education and experience", "compare DevBrain and Sentinel") give
// both, in the order asked.
const AND=/\s+(?:and|then|plus|vs|versus|et|puis|w)\s+|\s*[,;&]\s*|\s+و\s*/;
export function understand(question,context={}){
    const whole=one(question,context);
    if(whole.action||whole.fetch)return whole;
    const parts=plain(question).split(AND).filter(part=>part.trim());
    if(parts.length<2||parts.length>4)return whole;
    const items=[];
    for(const part of parts){
        const {item,sure,action}=one(part,{...context,current:null});
        if(!action&&sure&&item&&!item.chat&&item!==unknown&&item.title!=='Ask Walid'&&!items.includes(item))items.push(item);
    }
    return items.length>1?{item:items[0],items,sure:true}:whole;
}

// The nearest things Orbit can answer, for a question it cannot: the answers that share
// its rarest words, and the names it almost says. They are offered, never spoken as fact.
export function suggest(question,most=3){
    const tokens=split(question),found=names(tokens).map(item=>item.title);
    const scored=docs.map(({item,words})=>[tokens.reduce((sum,word)=>sum+(words.has(word)?rarity(word):0),0)/Math.sqrt(1+words.size/40),item.title])
        .filter(([score])=>score>.45).sort((a,b)=>b[0]-a[0]).map(([,title])=>title);
    return [...new Set([...found,...scored])].slice(0,most);
}

// The language a question is written in, where that is plain: Arabic script, or enough
// words that belong to French, to Darija or to English and to no other. Short questions
// are often anyone's ("Sentinel AI ?"), and then there is no answer.
const FRENCH=/\b(est|sont|qui|quoi|quel|quelle|quels|quelles|pourquoi|comment|avec|dans|ses|projets?|competences?|parle|moi|bonjour|merci|il|elle|des|les|une|fait|travaille|etudes?|peux|veux|montre|ouvre|sur|ou|son|sa|je|tu|nous|vous|que|pour|cette|quelles|ecole|stage)\b/g;
const DARIJA=/\b(wach|chno|chnou|achno|3lach|kifach|fou9ach|chkoun|dyal|dial|dyalo|bghit|3afak|wrini|goul|9oli|howa|kay\w+|kat\w+|machari3|khdem|khdam|mzyan|bzaf|chwiya|daba|hadchi|liya|m3a|3la|labas|fin 9ra|3ndo|3ndi)\b/g;
const ENGLISH=/\b(what|how|does|did|is|are|the|his|he|about|tell|where|which|who|why|can|show|me|has|have|with|and|projects?|skills?|built|work|worked|study|studied)\b/g;
export function language(question){
    if(/[\u0600-\u06FF]/.test(question))return 'ar';
    const text=plain(question).replace(/[^\p{L}0-9 ]+/gu,' '),count=pattern=>(text.match(pattern)||[]).length;
    const words=text.split(/\s+/).filter(Boolean).length,fr=count(FRENCH),da=count(DARIJA),en=count(ENGLISH);
    if(da>1&&da>=fr&&da>en)return 'ar';
    if(fr>1&&fr>en&&fr/words>=.34)return 'fr';
    if(en>1&&en>fr&&en>da&&en/words>=.34)return 'en';
    return null;
}
