// Finds the answer to a question, in the browser and without a language model.
// It looks for what the question names (a project, a technology, a company), for
// what it wants to know, and remembers the project that was just discussed, so
// "How is it built?" works. Speech recognition bends names, so they also match
// by their usual mishearings and within a letter or two. English comes first,
// with the words a French or a Moroccan visitor is likely to use.
import {projects,builds,lessons,internships,technologies,others,topics,ai,security,live,person,talk,unknown,index} from './knowledge.mjs';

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
    ['stop',/^(orbit )?(stop|quiet|silence|shut up|enough|mute|be quiet|sket|skout|tais toi)( talking| it| please| now)*$/],
    ['repeat',/^(please )?(repeat|again|pardon|sorry|say (that|it) again|come again|what did you say|repete|3awd)( that| it| please)*$/],
    ['next',/^(show me |go to |and )?(the )?(next|another|following|suivante?|one more)( one| project| please)*$/],
    ['previous',/^(show me |go to )?(the )?(previous|last|precedente?)( one| project| please)*$/],
    ['open',/^(please )?(open|launch|start|visit|run|ouvre|7el)( it| this| that| the)?( project| demo| case study| page| website| site| one)?( please)?$|^(take me there|show me the (demo|page))$/],
    ['close',/^(close|back|go back|hide|cancel|done|fold away|retour|ferme)( it| this| that)?$/],
    ['briefing',/\b(briefing|recap|tour|brief me)\b/],
    ['everything',/\b(everything|all topics|menu|kolchi)\b|^tout$|كلشي/]
];
const ABOUT_ORBIT=[
    ['How are you',/\bhow (are you|is it going|do you do|you doing)\b|\b(labas|ca va|kidayr|cv labas)\b/],
    ['How I work',/\bhow (do|did) you (work|know|answer|do (that|this|it))\b|\b(chatgpt|gpt|claude|gemini|copilot)\b|\bare you (real|recorded|human|an? (bot|robot|machine|human|person|ai|real))\b|\byour voice\b/],
    ['Orbit',/\bwho are you\b|\byour name\b|\bare you (jarvis|orbit)\b|\bwhat are you\b|\bjarvis\b|\bwho (made|built|created) you\b|\bchkoun nta\b|\bqui es tu\b/],
    ['What to ask',/^help\b|\bwhat (can|should|do) (i|you) (ask|say|do)\b|\bhow can you help\b|\boptions\b/]
];
const ABOUT_HIM=[
    ['Ask Walid',/\b(salary|paid|price|cost|how old|age|phone|whatsapp|married|girlfriend|wife|religion|religious|politics|address|birthday|born)\b/],
    ['CV',/\b(cv|resume|curriculum)\b/],
    ['GitHub',/\bgit ?hub\b|\b(source code|open source|public repositories)\b/],
    ['Languages',/\b(speaks?|spoken|fluent|mother tongue|langues?)\b|\b(human|foreign) languages?\b/],
    ['Location',/\bwhere (does|is|do) (he|walid|you)\b(?!.*\b(work|study|intern))|\b(based|located|location|remote|remotely|relocate|relocation|on ?site|habite|sakn)\b|\bwhich (city|country)\b/],
    ['Why Walid',/\bwhy (walid|him|should|hire|choose)\b|\b(strengths?|stands? out|different|qualities)\b/],
    ['Where to start',/\bwhere (should|do|to|can)\b.*\b(start|begin)\b|\b(best|favou?rite|flagship|strongest|proudest|recommend|most (important|impressive|interesting|complex))\b/],
    ['Design',/\b(design|designs|designer|figma|ui|ux)\b/]
];
const SUBJECTS=[
    [education,/\b(educat\w*|stud(y|ies|ying|ied)|school|universit\w*|degrees?|masters|master s|(his|a) master|bachelors?|diplomas?|ensias|formation|graduat\w*|qraya)\b|قراي|دراس/],
    [contact,/\b(contact\w*|e ?mails?|hir(e|ing)|recruit\w*|availab\w*|reach|freelance|get in touch|message|write to|job offer|opportunit\w*|linkedin|embauch\w*)\b|تواصل/],
    [experience,/\b(experience|intern\w*|stages?|jobs?|career|worked|company|companies|employ\w*)\b|\bwhere (did|has) (he|walid) work\b|خبر|تجرب/],
    [ai,/\b(ai|a i|ia|ml|machine learning|artificial intelligence|intelligence artificielle|models?|llms?)\b/],
    [security,/\b(security|secure|cyber\w*|hack\w*|attacks?|securite)\b/],
    [live,/\b(live|online|demos?|try)\b/],
    [skills,/\b(skills?|stack|technolog\w*|programming|languages?|frameworks?|tools?|competences?|good at|front ?end|back ?end|full ?stack|libraries)\b|مهار/],
    [work,/\b(projects?|projets?|portfolio|work|works|built|build|apps?|applications?|websites?|sites?|machari3|mashari3)\b|مشاريع/],
    [by(person,'About Walid'),/\b(walid|chyboub|him|he)\b|وليد|شكون/]
];
const CHAT=[
    ['Thank you',/\b(thanks?|thank you|merci|shukran|choukran|chokran)\b|شكر/],
    ['Goodbye',/\b(bye|goodbye|good night|see you|ciao|au revoir|bslama)\b|بسلام/],
    ['A joke',/\b(joke|funny|laugh|blague|nokta)\b/],
    ['Kind words',/\b(cool|wow|nice|amazing|awesome|beautiful|impressive|great|love|well done|bravo|zwin|zwina|good job|perfect)\b/],
    ['Hello',/^(hi|hello|hey|yo|salam|slm|salut|bonjour|good (morning|afternoon|evening))\b|^سلام/]
];
// What is asked about one project.
const HOW=/\b(how|built|build|building|made|architecture|stack|technolog\w*|tech|behind|written|framework|coded|construit)\b/;
const HARD=/\b(hard|hardest|difficult\w*|challeng\w*|problems?|issues?|results?|scores?|f1|accura\w*|perform\w*|learn\w*|lessons?|tricky|tested|wrong|difficile|defi)\b/;
const WHAT=/\b(what|more|explain|describe|details?|about|tell)\b/;

// When nothing names its subject, the answer that shares the rarest words.
const docs=index.filter(item=>item.samples&&!item.chat).map(item=>({item,words:new Set(split(item.samples))}));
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
export function understand(question,{project=-1}={}){
    const text=plain(question).replace(/[^\p{L}0-9 ]+/gu,' ').replace(/\s+/g,' ').trim(),tokens=split(question);
    const say=(item,sure=true)=>({item,sure}),pick=(list,rules)=>{const rule=rules.find(([,pattern])=>pattern.test(text));return rule&&(typeof rule[0]==='string'?by(list,rule[0]):rule[0])};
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
    if(project>=0&&(tokens.length<=4||/\b(it|its|this|that|project)\b/.test(text))){
        const item=about(project,WHAT.test(text)&&/\b(it|this|that|more|project)\b/.test(text)?projects[project]:null);
        if(item)return say(item);
    }
    const found=pick(person,ABOUT_HIM);
    if(found)return say(found);
    if(/\b(tests?|tested|testing|qa)\b/.test(text))return say(by(technologies,'Playwright'));
    const subject=pick(null,SUBJECTS.slice(0,-1));
    if(subject&&subject!==work)return say(subject);
    // A plain "work" or "app" gives way to a project the other words describe.
    const near=nearest(tokens);
    if(near&&!(subject&&near===subject))return say(near);
    if(subject)return say(subject);
    return say(pick(talk,CHAT)||pick(null,SUBJECTS.slice(-1))||unknown,CHAT.concat(SUBJECTS.slice(-1)).some(([,pattern])=>pattern.test(text)));
}
