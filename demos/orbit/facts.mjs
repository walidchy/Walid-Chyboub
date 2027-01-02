// What can be asked of all projects at once, so that a question nobody wrote down
// ("Which live projects use React?", "Does Daleel use React?") is worked out.
// Everything built with, the links and the year repeat the project index on the
// homepage; a test compares them. The languages, and whom or what a project is
// for, are stated there too, in its text.
import {projects,ai,security,live,technologies} from './knowledge.mjs';

const github=name=>'https://github.com/walidchy/'+name;
// uses: "Built with" on its page. speaks: the languages of its interface, where they are named.
// run: the part of its repository that says how to start it.
const FACTS={
    'DevBrain AI':{uses:'Next.js, Spring Boot, PostgreSQL, Ollama, TypeScript, Python',code:github('DevBrain-AI'),run:'#getting-started'},
    'Sentinel AI':{uses:'React, FastAPI, Python, scikit-learn, PostgreSQL, TypeScript, SQLAlchemy, Recharts',code:github('Sentinel-AI'),run:'#install-on-windows'},
    NotebookCW:{uses:'React, TypeScript, PDF.js, Node.js, Express, Groq',code:github('NotebookCW'),run:'#run-locally',live:'/demos/notebookcw/',is:['students']},
    LifeOS:{uses:'React, TypeScript, Laravel, PostgreSQL, Laravel Sanctum, Recharts',code:github('lifeos'),run:'#three-ways-to-start',is:['students']},
    AutoSphere:{uses:'React, TypeScript, Laravel, PostgreSQL, Vite',speaks:['English','French','Arabic'],code:github('AutoSphere'),run:'#quick-start'},
    'Food Relay':{uses:'Laravel, React, PostgreSQL, Docker Compose, Caddy',speaks:['English','French'],code:github('food-relay'),run:'#choose-a-setup'},
    MovieSports:{uses:'React, JavaScript, Vite, Tailwind CSS',code:github('MovieSports'),run:'#start-with-no-keys',live:'https://movie-sports.vercel.app/',year:2024},
    'Security Lab':{uses:'Python, Flask, React, Angular, MySQL',code:github('security-lab'),run:'#try-the-safe-version',is:['students']},
    'Books Library':{uses:'React, JavaScript, Open Library, Tailwind CSS',speaks:['English','Arabic'],code:github('books-libary'),run:'#start-locally',live:'https://books-libary-two.vercel.app/',year:2024},
    Daleel:{uses:'JavaScript, HTML, CSS, Web Storage, Service Workers',speaks:['French','Darija'],code:github('Daleel'),run:'#run-it',live:'/demos/daleel/',is:['morocco','offline']},
    GENESIS:{uses:'Python, NumPy, FastAPI, WebSockets, React, TypeScript',also:['Three.js'],code:github('GENESIS'),run:'#getting-started-windows'},
    NEXUS:{uses:'Python, FastAPI, React, TypeScript, Tauri, Rust, Three.js, SQLAlchemy, SQLite, llama.cpp',speaks:['English','French','Darija'],code:github('NEXUS'),run:'#install',is:['offline']},
    AMAN:{uses:'React, TypeScript, Tesseract.js, jsQR, Vite, Playwright',speaks:['English','French','Arabic','Darija'],code:github('aman'),run:'#quick-start',live:'/demos/aman/'},
    ATHAR:{uses:'Next.js, TypeScript, FastAPI, Python, React, Three.js, PostgreSQL, Docker Compose, Playwright, faster-whisper',speaks:['English','French','Arabic'],code:github('ATHAR'),run:'#run-it',is:['morocco']},
    Assas:{uses:'Kotlin, Jetpack Compose, DataStore, JavaScript, Node.js, Robolectric',speaks:['English','French','Darija'],code:github('assas'),run:'#run-it',live:'/demos/assas/'}
};
export const facts=projects.map(({title})=>{const {uses,also=[],speaks=[],is=[],...rest}=FACTS[title];return {uses:[...uses.split(', '),...also],speaks,is,...rest}});

// What comes with something else: a page in Next.js is React underneath.
const UNDER={React:['Next.js'],'Node.js':['Express'],JavaScript:['TypeScript','React','Next.js','Express'],PHP:['Laravel'],Java:['Spring Boot'],Python:['FastAPI','Flask','scikit-learn'],Docker:['Docker Compose']};
// Names that the text of a question may use for what the index calls otherwise.
const SAME={Docker:['Docker Compose'],Sanctum:['Laravel Sanctum'],Tesseract:['Tesseract.js'],WebSocket:['WebSockets'],'Service Worker':['Service Workers'],Whisper:['faster-whisper']};

// Does a project use something: 'yes', 'underneath' or 'no'. The answers about a technology
// name projects of their own, so both sources count.
export function uses(project,name){
    const {uses:list}=facts[project],told=technologies.find(item=>item.title===name)?.list||[];
    if(told.includes(project)||[name,...SAME[name]||[]].some(title=>list.includes(title)))return 'yes';
    return (UNDER[name]||[]).some(title=>list.includes(title))?'underneath':'no';
}
// Everything that some project is built with.
export const parts=[...new Set(facts.flatMap(({uses})=>uses))];

// What a question can ask for besides a technology, and the words that say so.
const every=test=>projects.map((_,i)=>i).filter(test);
export const TRAITS=[
    ['AI',/\b(ai|a i|ia|artificial intelligence|machine learning|intelligence artificielle|dakaa|dhakaa)\b|ذكاء/,ai.list],
    ['Security',/\b(security|cybersecurity|cyber|securite|2aman|l2amn)\b|الامن|امن|حمايه/,security.list],
    ['Live',/\b(live|online|demos?|try|en ligne|essayer|njereb|njerreb)\b|اونلاين|نجرب|مباشر/,live.list],
    ['Arabic',/\b(arabic|arabe|l?3arbiya)\b|العربيه|بالعربيه|عربي/,every(i=>facts[i].speaks.includes('Arabic'))],
    ['French',/\b(french|francais|fran[cs]awiya|l?fransawiya)\b|الفرنسيه|بالفرنسيه|فرنسي/,every(i=>facts[i].speaks.includes('French'))],
    ['Darija',/\b(darija|darja|moroccan arabic)\b|الدارجه|بالدارجه|دارجه/,every(i=>facts[i].speaks.includes('Darija'))],
    ['Students',/\b(students?|etudiants?|toul+ab|talaba)\b|الطلبه|الطلاب|طلبه/,every(i=>facts[i].is.includes('students'))],
    ['Morocco',/\b(morocco|moroccan|maroc|marocains?|lmaghrib|meghribi)\b|المغرب|مغربي/,every(i=>facts[i].is.includes('morocco'))],
    ['Offline',/\b(offline|without (the )?internet|hors ligne|sans internet|bla internet)\b|بلا انترنت|بلا كونيكسيون/,every(i=>facts[i].is.includes('offline'))]
];

// What someone calls a project whose name they do not know: "the scam app", "the one with the cars".
const CALLED={
    'DevBrain AI':/\b(codebases?|repositor(y|ies)|(explains?|explaining|understands?|reads?|maps?|explore[sr]?) (the |your |a |some |my )?(source )?code|code (assistant|map|explorer|reader)|developer tools?|tools? for developers|outils? (pour )?(les )?developpeurs?)\b|(كيشرح|كيفهم) الكود/,
    'Sentinel AI':/\b(intrusions?|cyber ?attacks?|threats?|incidents?|alerts?|anomal(y|ies)|monitors?|monitoring|surveillance|detects? (attacks?|intrusions?|hackers?))\b|هجمات|الهجمات|مراقبه|المراقبه/,
    NotebookCW:/\b(pdfs?|summari[sz]es?|summari[sz]ing|summari[sz]er|revise|revision|reviser|exams?|examens?|(for|help\w*) study(ing)?|study (app|tool|helper|assistant)|documents? (assistant|reader))\b|تلخيص|الامتحان|امتحانات/,
    LifeOS:/\b(planners?|planning|agenda|habits?|budgets?|schedules?|timetables?|to ?do( list)?s?|organi[sz]e(r|s|d)?|organisation|productivity|productivite|daily life|every ?day life|emploi du temps|habitudes|tendim|tandim)\b|تنظيم|عادات|ميزانيه|البلانين/,
    AutoSphere:/\b(cars?|vehicles?|rentals?|rents?|renting|voitures?|location de voitures?|autos?|automobiles?|t[ou][mn]o?bil\w*|siyarat)\b|سيار\S*|طوموبيل\S*|طونوبيل\S*|تونوبيل\S*|كراء/,
    'Food Relay':/\b(food|meals?|donations?|donat(e|es|ing)|donors?|charity|charities|surplus|nourriture|gaspillage|repas|dons?|makla|lmakla|sada9a)\b|ماكله|الماكله|الطعام|الاكل|تبرع\S*|صدقه/,
    MovieSports:/\b(movies?|films?|cinema|trailers?|tv|series|football|soccer|nba|basketball|formula|f1|sports?|matchs?|matches|aflam|laflam|kora|lkora)\b|افلام|الافلام|فيلم|الكوره|رياضه|الرياضه|ماتشات|سينما/,
    'Security Lab':/\b(vulnerab\w+|pentest\w*|owasp|sql injection|injections?|xss|failles?|insecure|bank(ing)? app|money app)\b|ثغرات|الثغرات/,
    'Books Library':/\b(books?|novels?|reading|readers?|livres?|bibliotheque|lecture|ktoub|lktoub|ktab)\b|كتب|الكتب|مكتبه|المكتبه|القراءه/,
    Daleel:/\b(paper ?work|papers?|administrati\w*|procedures?|passports?|passeports?|prefecture|bureaucracy|official (papers|documents|services)|government|public services?|id cards?|carte nationale|papiers?|demarches?|l?wra9|l?wraq|l?idara|l?mo9ata3a)\b|وراق|الوراق|الاداره|وثايق|الوثايق|باسبور|الباسبور|مقاطعه|المقاطعه|اجراءات/,
    GENESIS:/\b(artificial life|digital life|life simulat\w+|simulat\w+|creatures?|organisms?|evolution\w*|evolves?|evolving|ecosystems?|genetics?|species|vie artificielle|organismes?)\b|محاكاه|المحاكاه|كاينات|الكاينات|الحياه الاصطناعيه|التطور/,
    NEXUS:/\b((voice|vocal|personal|desktop|windows) assistants?|assistants?( vocal| personnel)?|(with|by|has|uses?|using) (a )?voice|voice (control|commands?|recognition)|commandes? vocales?|controls? (the|your|my|a) (computer|pc|laptop)|l?m[ou]?sa3id)\b|مساعد|المساعد|بالصوت/,
    AMAN:/\b(scams?|scamm\w+|phishing|frauds?|fraudul\w+|suspicious|fake (messages?|links?|sms|sites?|websites?)|(messages?|links?|sms|sites?|websites?|e ?mails?) (is|are) (an? )?(fake|real|safe|scams?|dangerous)|arnaques?|arnaqueurs?|escroqueries?|hameconnage|n?nsb|nasb|nessaba?|nssaba?)\b|نصب|النصب|نصابه|النصابه|احتيال|الاحتيال/,
    ATHAR:/\b(crafts?|craftsm[ae]n|craftspeople|handicrafts?|artisan\w*|heritage|patrimoine|zelli[gj]\w*|pottery|weaving|woodwork\w*|metiers?|l?7iraf|l?7irfa|sna3a|sna3i\w*|sen3a)\b|حرف|الحرف|حرفه|الحرفه|صناعه تقليديه|الصناعه التقليديه|الصنعه|التراث|زليج|الزليج/,
    Assas:/\b(parental controls?|controle parental|screen ?time|temps d ?ecran|bedtime|guards?|(kids?|child(ren)?|enfants?)( s)? (phones?|telephones?|apps?|games?|screens?)|(phones?|apps?|games?|telephones?) (for|of|pour|des) (kids?|child(ren)?|enfants?)|lock(s|ed|ing)? (the |an? |some )?(apps?|games?|phones?)|d?drari|lwlad|lwlidat|tilifoun d(yal)? (d?drari|lwlad))\b|(تيليفون|تليفون|الهاتف) ديال (الدراري|الولاد)|الدراري|مراقبه الاطفال/
};
const APP=/\b(projects?|projets?|apps?|applications?|web ?sites?|sites?|platforms?|tools?|outils?|software|logiciels?|ones?|something|anything|stuff|thing|built|build|made|did|work(s|ed)?|celui|celle|truc|quelque chose|machro3|lmachro3|machari3|chi 7aja|lli|li|about|a propos|sur|3la)\b|مشروع|المشروع|مشاريع|تطبيق|التطبيق|ابليكاسيون|موقع|السيت|شي حاجه|اللي|على|علي/;
// The projects that a question without a name means, by what they are about.
export const meant=text=>APP.test(text)?every(i=>CALLED[projects[i].title].test(text)):[];
