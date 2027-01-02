// Everything Orbit can say. Each answer is written here from facts that the site
// and the CV already state, recorded once (tools/voice.py), and shown with what
// belongs to it: projects on windows, technologies by their logos, short labels.
// understand.mjs finds the answer to a question. Nothing is made up on the way.
import galleryPaths from './gallery-paths.mjs';
import {conversation} from './conversation.mjs';

const cv=['Download CV','/Walid-Chyboub-fr.pdf'];
const work=['All projects','/#archive'];
const write=[['Send email','mailto:chyboubwalid@gmail.com'],['Contact form','/#contact'],['LinkedIn','https://www.linkedin.com/in/walid-chyboub-0b2108297/']];
const slugOf=title=>title.toLowerCase().replaceAll(' ','-');

// A logo by name (images/tech.svg). A label with a logo can be pointed at, and
// chosen, when Orbit has something to say about that technology.
const ICONS={React:'react','Next.js':'nextjs',TypeScript:'typescript',JavaScript:'javascript',Flutter:'flutter',Laravel:'laravel','Spring Boot':'spring',FastAPI:'fastapi',
    Python:'python',PostgreSQL:'postgresql',Docker:'docker',Ollama:'ollama','scikit-learn':'scikit',Angular:'angular',Flask:'flask','Node.js':'node',Express:'express',
    'Tailwind CSS':'tailwind',Playwright:'playwright',Vite:'vite',MySQL:'mysql',HTML:'html',CSS:'css',Kotlin:'kotlin'};
const label=text=>ICONS[text]?{label:text,icon:ICONS[text]}:{label:text};

/* ---------- projects ---------- */
// Three answers for each: what it is, how it is built, and what was hard. The
// first brings out facts, the second the stack, the third what came of it.
// Then the screens on its windows: its preview, and a second one with a name.
const PROJECTS=[
    ['DevBrain AI',
        'DevBrain AI turns a repository into a map. You can follow a file to its imports, ask a local model about the code, and open the exact lines it cites.',
        ['A map of the repository','Every citation opens its line','Local model','Python and TypeScript'],
        'The pages are in Next.js and the API in Spring Boot. Workers read Python and TypeScript without running it, and PostgreSQL keeps the scans and the conversations.',
        ['Next.js','Spring Boot','Python','PostgreSQL'],
        'The hard part was trust. A small local model can answer with confidence and no source. DevBrain marks that answer as unverified, and still shows the code it retrieved.',
        ['No source','Marked unverified'],
        ['previews/devbrain-ai','assistant','Ask the code'],
        'dev brain code repository repositories developers citations source lines imports symbols embeddings'],
    ['Sentinel AI',
        'Sentinel AI watches an application for a whole day. You see when events arrive, when they fail and which alerts they raise, then follow an incident to its conclusion.',
        ['A 24-hour watch','Alerts','Measurements','Incidents'],
        'FastAPI stores the events in PostgreSQL. Rules and a model from scikit-learn score them, and the React console updates as they come in.',
        ['FastAPI','PostgreSQL','scikit-learn','React'],
        'Walid tested the model offline, on over eighty-two thousand network flows. Its F1 score was just over ninety-one percent. The catch? About eighteen in every hundred normal flows still raised an alert.',
        ['82,332 flows','91.35% F1','18.25% false alarms'],
        ['previews/sentinel-ai','alert-timeline','Follow an alert'],
        'cybersecurity detection detector intrusion intrusions alerts anomalies network traffic classification incidents'],
    ['NotebookCW',
        'NotebookCW helps students study their own PDFs. Ask a question, get a one-page briefing, or take a quiz. Every statement opens the page it comes from.',
        ['Questions','A one-page briefing','Quizzes','The cited page'],
        'The PDFs stay in the browser. An Express server on Node.js reads their text, and sends the model only the pages a question needs. The interface is React and TypeScript.',
        ['Express','Node.js','React','TypeScript'],
        'A model can cite a page that says something else. So NotebookCW looks for the closest sentence on that page, and tells you when there is none.',
        ['Closest sentence','Or none'],
        ['previews/notebookcw','quiz','Take a quiz'],
        'notebook documents pdf pdfs study students questions quiz quizzes briefing pages'],
    ['LifeOS',
        'LifeOS is a private workspace for a student’s whole day. Classes, plans, money, habits and notes share one view, laid out along the path of the sun.',
        ['Classes','Money','Habits','Notes'],
        'React and TypeScript in front, a Laravel API behind, and PostgreSQL underneath. Every request is limited to the data of the account that is signed in.',
        ['React','TypeScript','Laravel','PostgreSQL'],
        'Private data must never stay behind on the device. One test cuts the connection, and checks that nothing private reached the offline cache. It is one of twenty-seven browser scenarios.',
        ['Offline','27 scenarios','65 HTTP checks'],
        ['galleries/lifeos/dashboard','timetable','Plan the week'],
        'life os budget budgets semester tasks planner planning schedule habits journal finance offline'],
    ['AutoSphere',
        'AutoSphere rents and sells cars. Customers compare vehicles, check a quote and book, in English, French or Arabic. Staff follow each car from checkout to return.',
        ['Compare','Quote','Book','Return'],
        'The marketplace and the staff console are in React and TypeScript. Laravel decides what each branch may do, and PostgreSQL keeps the bookings.',
        ['React','TypeScript','Laravel','PostgreSQL'],
        'Two customers can want the same car at the same moment. A PostgreSQL constraint refuses the second booking, and still lets one start the minute another ends.',
        ['Same car','One booking'],
        ['previews/autosphere','fleet','Run the fleet'],
        'auto car cars vehicle vehicles rental rent booking bookings reservation marketplace fleet agency voiture voitures location'],
    ['Food Relay',
        'Food Relay brings surplus food from donors to kitchens. A coordinator plans the pickup, and the kitchen confirms what arrived.',
        ['Donors','Pickup','Delivery','Kitchen'],
        'React shows each role its own view. Laravel checks who may do what, PostgreSQL records every change, and Docker runs it all.',
        ['React','Laravel','PostgreSQL','Docker'],
        'Sometimes ten crates leave and nine arrive. Food Relay keeps that difference open until someone explains it, and locks the record, so that two people cannot overwrite each other.',
        ['Ten leave','Nine arrive'],
        ['previews/food-relay','dispatch','Plan a delivery'],
        'food rescue donation donations donor donors kitchen kitchens charity delivery pickup'],
    ['MovieSports',
        'MovieSports answers one question: what’s on tonight? Find a film with its trailer, check tonight’s matches, or follow the Formula One season. No account needed.',
        ['Films','Trailers','Matches','Formula 1'],
        'It is a React app, built with Vite and Tailwind CSS. A small server endpoint fetches the films and the schedules. What you save stays in your browser.',
        ['React','Vite','Tailwind CSS','JavaScript'],
        'A match can start today in one country and end tomorrow in another. MovieSports keeps the league’s date, and shows the kickoff in your own time zone.',
        ['League date','Your time zone'],
        ['previews/moviesports','races','Follow a race'],
        'movie movies film films cinema sport sports football nba basketball formula f1 race races match matches entertainment'],
    ['Security Lab',
        'Security Lab is a money app with twelve mistakes, made on purpose. A review marks each weak line, explains it, and shows the safe version beside it.',
        ['12 findings','The weak line','Its fix','Its test'],
        'The clients are in React and Angular, the service in Flask. The safe version needs only Python. A script builds the review from the source itself.',
        ['React','Angular','Flask','Python'],
        'A code review goes stale when the code moves. Here the build fails as soon as the two differ, and a test proves each fix. The lab itself stays on a private computer.',
        ['Checked on every push','A test per fix'],
        ['previews/security-lab','finding','Read a finding'],
        'vulnerability vulnerabilities vulnerable owasp passwords teaching education audit mistakes mistake twelve 12'],
    ['Books Library',
        'Books Library searches the Open Library catalogue by title and author. Keep what you like in reading lists, in English or Arabic.',
        ['Title and author','Reading lists','English and Arabic','Open Library'],
        'It is a React app with no server of its own, styled with Tailwind CSS. It asks Open Library directly, and keeps your lists on your device.',
        ['React','Tailwind CSS','JavaScript','Vite'],
        'A slow answer could arrive after a newer one and replace it. Books Library cancels the older request first, so the results always match what you typed.',
        ['Older request','Cancelled'],
        ['previews/library','lists','Keep a list'],
        'book books library reading read author authors catalogue catalog livres bibliotheque'],
    ['Daleel',
        'Daleel explains everyday procedures in Morocco, in French and Darija. Choose your situation, tick off the papers, and open the official service.',
        ['French and Darija','Your papers','Official sources','Works offline'],
        'Plain JavaScript, HTML and CSS, with no framework. The doors are drawn as SVG, your progress stays on the device, and the guides open offline.',
        ['JavaScript','HTML','CSS'],
        'Switch the language, and your ticks stay. Change who applies, and the list changes with it. Daleel keeps progress by situation, not by page.',
        ['Language','Situation'],
        ['previews/daleel','checklist','Prepare the papers'],
        'morocco moroccan maroc administration passport papers documents procedures services public darija guide guides'],
    ['GENESIS',
        'GENESIS is a world of digital organisms. Each one carries a genome and a small neural brain. They forage, reproduce with mutation and die, and the population evolves. Nothing is scripted. Every pattern comes from the rules.',
        ['Heritable genomes','Neural brains','Evolves live','Nothing scripted'],
        'A deterministic Python and NumPy engine runs the world and never touches the web. FastAPI and a WebSocket stream every tick to a React client that draws it on a canvas.',
        ['Python','NumPy','FastAPI','React'],
        'The hard part was staying deterministic and real-time at a thousand organisms. The engine steps in vectorized phases and sends only the latest frame, so the same seed always replays the same run.',
        ['Same seed, same run','A thousand minds'],
        ['previews/genesis','neural','Watch it evolve'],
        'genesis artificial life alife organisms evolution neural network simulation ecosystem genome mutation emergent biology'],
    ['NEXUS',
        'NEXUS is an assistant that lives on your computer, with Windows or on a Mac. You tell it what you want, in English, French or Darija. It works through the whole task, asks before anything that cannot be undone, and checks each step. With a model on the computer, it works offline.',
        ['Whole tasks','Asks permission','Checks each step','Works offline'],
        'NEXUS is two programs. A Python service, with FastAPI and SQLite, understands the order, plans, asks, acts and checks. A window made with Tauri, React and TypeScript only shows what the service says.',
        ['Python','FastAPI','React','TypeScript'],
        'The hard part was trust. A model can misread a task, and a web page can hide an order of its own. So code decides what may run, checks the result, and writes every action to a sealed log.',
        ['Code decides','A sealed log'],
        ['previews/nexus','center','See a task done'],
        'nexus assistant desktop windows mac macos apple jarvis local offline permission plan plans automations computer operating layer secure agent'],
    ['AMAN',
        'Aman checks messages, links and screenshots in your browser. It explains warning signs in four languages and suggests what to do if you have already paid or shared a code.',
        ['On device','Four languages','Warning signs','Recovery steps'],
        'React and TypeScript run on the device. Tesseract reads screenshots and a QR decoder extracts text. A set of local rules checks the words and the addresses without opening any links.',
        ['React','TypeScript','Tesseract','Local rules'],
        'A missing warning can sound like permission to pay. Aman explains the limits of every check and asks you to confirm the request through a channel you already trust.',
        ['No guarantee','Independent checks'],
        ['previews/aman','result','Read the warning signs'],
        'aman أمان امان arnaque escroquerie fraude scam fraud phishing qr sms messages suspicious scam detection anti scam'],
    ['ATHAR',
        'Athar keeps Moroccan crafts from being forgotten. It lists forty-six of them, and says how much is really known about each. Three are taught, zellige, weaving and joinery, each with a bench to practise on.',
        ['46 crafts','Zellige','Weaving','Joinery'],
        'The pages are in Next.js and TypeScript. Behind them, a FastAPI service in Python holds the rules, searches the lessons, and turns a recording into a draft lesson. Its speech model runs on the server itself.',
        ['Next.js','TypeScript','FastAPI','Python'],
        'A bench must answer while the piece is still in your hand, and its verdict must come from the server. So each bench has two engines, one in TypeScript and one in Python, and sixty-five recorded cases check that they agree.',
        ['Two engines','65 shared cases'],
        ['previews/athar','zellige','Finish the wheel'],
        'athar أثر اثر moroccan craft crafts handicraft artisan artisans artisanat metiers heritage patrimoine zellige zellij tiles mosaic loom weaving weave tissage joinery woodwork menuiserie carpentry stool apprentice'],
    ['Assas',
        'Assas puts a robot guard in front of the apps a parent locks. A child answers a few questions from school, and the door opens for fifteen minutes. At bedtime it stays shut. The guard speaks Darija, French and English.',
        ['A robot guard','Questions from school','Fifteen minutes','Bedtime'],
        'The app is written in Kotlin, with Jetpack Compose. Its rules live in a module of their own, with no Android inside, so they are tested without a phone. A small service hears which app comes to the front, and reads nothing else.',
        ['Kotlin','Jetpack Compose','Rules in a module','Tested without a phone'],
        'When the minutes run out, nothing moves on the screen, and Android stays silent. So the guard works out by himself when to look again. Tests on three versions of Android found the rest: a floating video beside him, and a home screen that he took for a game.',
        ['When to look again','Three versions of Android'],
        ['previews/assas','question','Answer a question'],
        'assas العساس عساس guard guardian robot parental control parents parent children child kids kid phone screen time limit bedtime lock locked apps android school questions homework controle parental enfants ecran']
];
const about=(title,i)=>[[title,'/projects/'+slugOf(title)+'/']];
export const projects=PROJECTS.map(([title,answer,facts,,,,,,samples],i)=>({title,answer,samples:title.toLowerCase()+' '+samples,links:about(title),project:i,labels:facts.map(label),
    ask:['How is it built?','What was hard?','Next project']}));
// The guard can be played with, here too.
projects.at(-1).ask=['How is it built?','Play the guard','Next project'];
export const builds=PROJECTS.map(([title,,,answer,stack],i)=>({title,answer,clip:title+' build',samples:'built architecture stack',links:about(title),project:i,labels:stack.map(label),ask:['What was hard?','What does it do?','Next project']}));
export const lessons=PROJECTS.map(([title,,,,,answer,result],i)=>({title,answer,clip:title+' lesson',samples:'hard challenge result',links:about(title),project:i,labels:result.map(label),ask:['How is it built?','What does it do?','Next project']}));
// What each one does not do, in the words of its own page.
const LIMITS={
    'DevBrain AI':'Its answers arrive in one piece, not word by word. And a citation shows where the model looked, not that it was right. The reader still has to check.',
    'Sentinel AI':'Its demo runs on made-up traffic, and the test says nothing about live performance. The newer model raises fewer false alarms, but it also misses more intrusions.',
    NotebookCW:'The demo online holds two sample documents, with answers prepared in advance. For your own, you run it yourself.',
    LifeOS:'It has no public demo. And its phone screens are tested in an emulator, not on a real phone.',
    AutoSphere:'It has no public demo, and the fifty-four cars inside are samples.',
    'Food Relay':'It has no public demo. You start it yourself, with Docker, and the donations in it are invented.',
    MovieSports:'What you save stays in one browser. Change device, and your list does not follow.',
    'Security Lab':'It has no public demo, on purpose. An app with twelve weak spots stays on a private computer.',
    'Books Library':'Your lists live on one device. You can download them, but there is no account to carry them.',
    Daleel:'It explains a procedure, and sends you to the official service. It is independent, so it cannot file anything for you.',
    GENESIS:'Some of its predictions failed, and its experiments say so. And a browser without graphics acceleration gets a flat map of the world.',
    NEXUS:'It is not signed yet, so your computer stops it the first time. The Mac version ran on test machines only, and the phone was a simulated iPhone.',
    AMAN:'Rules can miss a new scam, and a screenshot can be misread. So when Aman finds nothing, it does not say that you are safe.',
    ATHAR:'No craftsperson has been recorded yet. The recording in its pictures is a demonstration, and says so.',
    Assas:'It has run on three versions of Android in an emulator, and never yet on a real phone. No teacher has checked its questions either.'
};
const numberOf=title=>PROJECTS.findIndex(([name])=>name===title);
// An answer about one project. The kind is part of the clip's name, unless many projects share one recording.
const told=(kind,title,answer,more={})=>({title,answer,clip:title+' '+kind,samples:'',links:about(title),project:numberOf(title),labels:[],ask:['How is it built?','What was hard?','Next project'],...more});
export const limits=PROJECTS.map(([title])=>told('limits',title,LIMITS[title]));
// What was measured, where a project has such a test and no other answer that tells it.
export const proofs=[
    told('proof','NEXUS','Fifty-five tasks, in three languages, each checked on the machine afterwards. In the last five runs, fifty-three to fifty-five of them passed. The same tasks were used to find the faults, so it is no promise.',{labels:['55 tasks','53 to 55 passed'].map(label)}),
    told('proof','ATHAR','Forty-nine questions, written by hand. When the lessons held the answer, the right page came first eighty-two percent of the time. When they did not, it gave none.',{labels:['49 questions','82% first'].map(label)})
];
export const reasons=[
    told('why','DevBrain AI','He asked a local model about a function. It answered with confidence, and gave him no source. DevBrain began with that gap.'),
    told('why','AMAN','A text asks for a small delivery fee. Is the parcel real? Aman was built around that question.'),
    told('why','ATHAR','When the last person who knows a gesture stops, the gesture is gone. Athar is there to keep a trace of it.')
];
// Where a project can be opened, read and started: one recording for all of them, and links of their own (facts.mjs).
const shared=(clip,answer)=>PROJECTS.map(([title])=>told('',title,answer,{clip}));
export const online=shared('Online','It is online. The link is on the card.');
export const offline=shared('Not online','Not this one. Its page shows the screens, and its repository tells you how to run it.');
export const code=shared('Its code','The code is public. The link is on the card.');
export const install=shared('Running it','The steps are in its repository. The link is on the card.');
// The sign the core shows for each project (pictures.svg), and its windows.
export const signs=projects.map(({title})=>({label:title,icon:slugOf(title)}));
export const windows=PROJECTS.map(([title,,,,,,,[first,second,caption]])=>{
    const slug=slugOf(title);
    const folder=galleryPaths[slug];
    const screens=folder ? ['/'+folder+'preview.webp','/'+folder+second+'.webp']
        : ['/images/'+first+'.webp','/images/galleries/'+slug+'/'+second+'.webp'];
    return {title,screens,caption};
});
const at=(...titles)=>titles.map(title=>projects.findIndex(p=>p.title.startsWith(title)));
const links=list=>list.flatMap(i=>projects[i].links);

/* ---------- groups of projects ---------- */
const group=(title,samples,list,answer,ask)=>({title,samples,answer,list,topic:0,links:links(list),ask});
export const ai=group('AI projects','ai artificial intelligence ml machine learning ia intelligence artificielle model models',at('DevBrain','Sentinel','NotebookCW','NEXUS','ATHAR'),
    'Five projects use AI. DevBrain answers questions about code and shows its sources. Sentinel looks for intrusions in network traffic. NotebookCW answers from your PDFs, page by page. NEXUS takes orders on a computer, with speech and language models that stay on the machine. Athar writes down a recording with a speech model, and its mentor quotes only what a person has approved.',['DevBrain AI','Sentinel AI','NotebookCW']);
export const security=group('Security projects','security secure cybersecurity securite hacking attacks',at('Sentinel','Security Lab','AMAN'),
    'Three projects are about security. Aman helps people spot scams. Sentinel looks for signs of an attack in the events of an application. Security Lab explains twelve mistakes in a money app, each with its fix.',['Sentinel AI','Security Lab','AMAN']);
export const live=group('Live demos','live demo demos online try test play use',at('NotebookCW','MovieSports','Books','Daleel','AMAN','Assas'),
    'Six projects have live demos. Try Aman, Assas, NotebookCW, MovieSports, Books Library or Daleel. Open one and try it yourself.',['Assas','Daleel','AMAN']);

/* ---------- experience ---------- */
export const internships=[
    {company:'Canzi Tech',title:'Canzi Tech',samples:'canzi tech shop shops retail',topic:2,form:'2',links:[cv],labels:['Web platform','Flutter app','REST API'].map(label),ask:['And at OGEC?','Skills','Contact'],
     answer:'At Canzi Tech, Walid built a web platform and a Flutter app for running shops and selling online, and connected both to the REST API. That was in April and May 2026.'},
    {company:'OGEC',title:'OGEC',samples:'ogec association members',topic:2,form:'2b',links:[cv],labels:['Members','Activities','Documents','Roles'].map(label),ask:['And at Canzi Tech?','Education','Contact'],
     answer:'At OGEC, in April and May 2025, Walid built an app for members, activities and documents. Its API checks who you are, and what your role allows.'}
];
export const counts={
    projects:String(projects.length).padStart(2,'0'),
    internships:String(internships.length).padStart(2,'0')
};

/* ---------- the five topics ---------- */
const stack=['React','Next.js','TypeScript','Flutter','Laravel','Spring Boot','Python','PostgreSQL','Docker','Ollama','scikit-learn'];
export const topics=[
    {title:'Projects',samples:'projects project portfolio demos work works projets projet machari3 built software engineering apps مشاريع المشاريع',list:projects.map((_,i)=>i),links:[work,...links(at('DevBrain','LifeOS'))],ask:['AI projects','Live demos','Where should I start?'],
     answer:'Walid has built fifteen projects. They run from a local code assistant and network security to car rental, food rescue, Moroccan crafts, public services, artificial life, a desktop assistant and a guard for a child’s phone. Pick a window to look inside.'},
    {title:'Skills',samples:'skills skill stack technologies technology programming languages competence competences tools knows frameworks full frontend backend مهارات',links:[cv,work],labels:stack.map(label),ask:['Laravel','Python','How does he test?'],
     answer:'On screen, Walid works with React, Next.js, TypeScript and Flutter. Behind it, Laravel, Spring Boot and Python, with PostgreSQL and Docker. For AI, Ollama and scikit-learn.'},
    {title:'Experience',samples:'experience intern internship internships stage stages emploi jobs job previous positions history worked career company companies خبرة تجربة',links:[cv],labels:internships.map((item,i)=>({label:item.company,about:item})),ask:['Canzi Tech','OGEC','Education'],
     answer:'In April and May 2026, Walid interned at Canzi Tech. He built a web platform and a Flutter app for running shops. A year earlier, at OGEC, he built an app for members, activities and documents.'},
    {title:'Education',samples:'education study studies studying master masters university degree ensias school formation diplome etudes isil student قراية دراسة',links:[cv],labels:['Master’s','ENSIAS','Bachelor’s','Technician’s diploma'].map(label),ask:['Experience','Skills','Contact'],
     answer:'Walid is studying for a master’s in software engineering and artificial intelligence, at ENSIAS. Before that came a professional bachelor’s in software systems, and a technician’s diploma in full-stack development.'},
    {title:'Contact',samples:'contact email mail hire hiring available availability reach freelance recruit contacter embauche get touch message write job offer تواصل',links:write,labels:write.map(([text,href])=>({label:text,href})),ask:['Download his CV','GitHub','Why Walid?'],
     answer:'Walid is open to full-stack, software engineering and AI work. Send him an email, use the contact form, or find him on LinkedIn.'}
];
// The line under each topic's tag: facts from the records above, never figures
// from the animation.
export const captions=[
    projects.length+' projects',
    'React · Laravel · Python',
    internships.length+' internships · 2025 and 2026',
    'Master’s · ENSIAS',
    'Email · LinkedIn'
];

/* ---------- technologies ---------- */
// Where he used each one. Its logo stands in the core, and the projects around it.
const technology=(title,samples,list,answer,labels=[])=>({title,samples,answer,list,labels,topic:1,sign:label(title),links:links(list).slice(0,3),ask:['Skills',...list.slice(0,2).map(i=>projects[i].title)]});
export const technologies=[
    technology('React','react reactjs',at('Sentinel','NotebookCW','LifeOS','AutoSphere','Food','MovieSports','Security','Books','GENESIS','NEXUS','AMAN','ATHAR'),'Walid built twelve of these projects with React, from the Sentinel console to the PDF reader in NotebookCW.'),
    technology('Next.js','nextjs next',at('DevBrain','ATHAR'),'Two projects run on Next.js. In DevBrain, it draws a repository as a map, and opens the exact lines behind an answer. In Athar, it serves every page in English, French and Arabic.'),
    technology('TypeScript','typescript ts',at('DevBrain','Sentinel','NotebookCW','LifeOS','AutoSphere','GENESIS','NEXUS','AMAN','ATHAR'),'Walid writes TypeScript in nine projects: DevBrain, Sentinel, NotebookCW, LifeOS, AutoSphere, GENESIS, NEXUS, Aman and Athar.'),
    technology('JavaScript','javascript js',at('MovieSports','Books','Daleel','Assas'),'Four projects are in plain JavaScript: MovieSports, Books Library, Daleel, and the website of Assas. The last two use no framework at all.'),
    technology('Flutter','flutter dart mobile android ios phone',[],'Walid used Flutter at Canzi Tech, for the mobile app that goes with their shops.',[{label:'Canzi Tech',about:internships[0]}]),
    technology('Kotlin','kotlin jetpack compose android native',at('Assas'),'Walid wrote Assas in Kotlin, for Android. Jetpack Compose draws its guard, his alley, and the door with its bolts.'),
    technology('Laravel','laravel php',at('LifeOS','AutoSphere','Food'),'Laravel runs three projects: LifeOS, AutoSphere and Food Relay. It checks who you are and what you may see, and writes to PostgreSQL.'),
    technology('Spring Boot','spring springboot java',at('DevBrain'),'Spring Boot is the server behind DevBrain AI. Next.js sends it every request, and it keeps the scans and the conversations.'),
    technology('FastAPI','fastapi',at('Sentinel','GENESIS','NEXUS','ATHAR'),'Four projects use FastAPI. In Sentinel, it receives the events, stores them in PostgreSQL, and scores them. In GENESIS, it streams the simulation to the browser. In NEXUS, it is the local service that the window talks to. In Athar, it marks the exercises and searches the lessons.'),
    technology('Python','python',at('DevBrain','Sentinel','Security','GENESIS','NEXUS','ATHAR'),'Python works in six projects. It reads source code in DevBrain, trains the model in Sentinel, serves the Security Lab, runs the world of GENESIS, plans and acts in NEXUS, and judges the work on the benches of Athar.'),
    technology('PostgreSQL','postgresql postgres sql database databases',at('DevBrain','Sentinel','LifeOS','AutoSphere','Food','ATHAR'),'PostgreSQL holds the data of five projects, and Athar can run on it too. In AutoSphere, one of its constraints refuses two bookings for the same car at the same time.'),
    technology('Docker','docker containers container deployment deploy devops',at('Food','ATHAR'),'Walid packs his services with Docker. Food Relay runs on Docker Compose, behind a Caddy server. In Athar, one command starts everything, the database included.'),
    technology('Ollama','ollama llama llm local model gpt',at('DevBrain'),'DevBrain uses Ollama to run a language model on your own machine. So the code can stay there too.'),
    technology('scikit-learn','scikit sklearn random forest',at('Sentinel'),'Sentinel’s detector is a random forest from scikit-learn. On over eighty-two thousand test flows, its F1 score was just over ninety-one percent.'),
    technology('Angular','angular',at('Security'),'The pages of Security Lab exist twice, in React and in Angular, so that students can compare the two.'),
    technology('Flask','flask',at('Security'),'Flask serves both sides of the Security Lab: the app with its mistakes, and the safe version.'),
    technology('Node.js','node nodejs express expressjs',at('NotebookCW','Assas'),'The server of NotebookCW runs on Node.js, with Express. It reads each PDF page by page, and keeps the text for an hour. Assas has three small functions in Node.js, behind its website.'),
    technology('Tailwind CSS','tailwind tailwindcss',at('MovieSports','Books'),'MovieSports and Books Library are styled with Tailwind CSS.'),
    technology('Playwright','playwright test tests testing tested quality qa',at('LifeOS','AMAN','ATHAR'),'Walid tests in a real browser, with Playwright. In Aman he checks that a scan keeps the message on the device. In Athar, he works each of the three benches with the keyboard alone. LifeOS alone has twenty-seven scenarios and sixty-five HTTP checks.')
];
// On his CV, but no project here is built around it.
const listed={Vite:'vite',HTML:'html html5',CSS:'css css3',PHP:'',Java:'','Vue.js':'vue vuejs',MySQL:'mysql',MongoDB:'mongodb mongo',Oracle:'oracle',Jenkins:'jenkins',SonarQube:'sonarqube sonar',Git:'git'};
export const others=Object.entries(listed).filter(([,samples])=>samples).map(([title,samples])=>({title,samples,clip:'Listed skill',topic:1,list:[],sign:{label:title,icon:{'Vue.js':'vue',MongoDB:'mongodb',Oracle:'oracle',Jenkins:'jenkins',SonarQube:'sonarqube',Git:'git'}[title]||ICONS[title]},
    links:[cv],ask:['Skills','Projects','Contact'],answer:'Yes, that one is on his list of skills. No project here is built around it, so Walid is the best person to ask.'}));

/* ---------- about him ---------- */
export const person=[
    {title:'About Walid',samples:'walid chyboub who introduction introduce profile profil bio background شكون من',links:[['About','/#about'],cv],picture:{text:'Walid'},ask:['Projects','Education','Why Walid?'],
     answer:'Walid is a full-stack developer, studying software engineering and artificial intelligence. He builds web and mobile apps, from the first sketch to the API and the database behind them.'},
    {title:'Where to start',samples:'start best favourite favorite first recommend important impressive strongest',project:0,links:projects[0].links,labels:projects[0].labels,ask:['How is it built?','What was hard?','AI projects'],
     answer:'Start with DevBrain AI. It has a bit of everything Walid does: an interface, an API, a local model, and an honest label when that model has no source.'},
    {title:'Why Walid',samples:'why strengths strength good different special quality choose',links:write,picture:{icon:'shield'},ask:['How does he test?','Where should I start?','Contact'],
     answer:'He tests what he builds, and he says what does not work. Sentinel’s page tells you how often it is wrong. The code is public, so you can check for yourself.'},
    {title:'Languages',samples:'speak speaks spoken arabic french english langues parle',links:[cv],picture:{text:'مرحبا'},ask:['Education','Contact','Skills'],
     answer:'Walid speaks Arabic, French and English. Arabic is his mother tongue, and his CV is in French.'},
    {title:'Location',samples:'live lives located location based city country morocco remote relocate relocation',links:write,picture:{icon:'at'},ask:['Contact','Education','Languages he speaks'],
     answer:'Walid is in Morocco. For remote work, or a move, the best thing is to ask him directly.'},
    {title:'Design',samples:'design designs designer figma ui ux interface interfaces',links:[work],picture:{icon:'design'},ask:['Projects','React','Skills'],
     answer:'He sketches in Figma, then builds the interface in React, Next.js or Flutter, so that it holds up on a phone as well as on a desktop.'},
    {title:'CV',samples:'cv resume curriculum vitae download telecharger',links:[cv],picture:{icon:'cv'},ask:['Experience','Education','Contact'],
     answer:'Here is his CV. It is in French, and covers his internships, his education, his skills and his languages.'},
    {title:'GitHub',samples:'github repositories stats code source open',links:[['GitHub','https://github.com/walidchy']],picture:{icon:'github'},ask:['Projects','How does he test?','Contact'],
     answer:'His code is public, on GitHub. Here is his profile.'},
    {title:'Level',samples:'junior senior years level beginner experienced',links:[['GitHub','https://github.com/walidchy'],cv],picture:{icon:'github'},ask:['Experience','Strongest skills','Is he good?'],
     answer:'He is a master’s student, with two internships and fifteen projects behind him. Rather than count the years, look at the code.'},
    {title:'Favourite technology',samples:'favourite favorite prefers prefer',topic:1,sign:label('React'),links:[work],ask:['React','Strongest skills','Where should I start?'],
     answer:'He never told me. But twelve of his fifteen projects use React, so I have a theory.'},
    {title:'Newest',samples:'newest latest recent new last',project:projects.length-1,links:projects.at(-1).links,ask:['How is it built?','What can it not do?','His first projects'],
     answer:'The latest world on my map is Assas. A robot guard asks a child a few questions, before a game opens.'},
    {title:'Oldest',samples:'oldest first early beginning',topic:0,list:at('MovieSports','Books'),links:links(at('MovieSports','Books')),ask:['MovieSports','Books Library','Newest project'],
     answer:'MovieSports and Books Library. Both go back to 2024.'},
    {title:'Convince me',samples:'convince persuade reasons',links:write,labels:['Tests in a real browser','Publishes what fails','From sketch to database'].map(label),picture:{icon:'shield'},ask:['Why should I not hire him?','How does he test?','Contact'],
     answer:'Three reasons. He tests what he builds, in a real browser. He publishes what does not work, next to what does. And he can take a product from the first sketch to the database.'},
    {title:'Against',samples:'against downsides flaws',links:write,picture:{icon:'at'},ask:['Convince me','Education','Contact'],
     answer:'Two warnings. He is still studying for his master’s. And he will tell you when something does not work, even when it is his own.'},
    {title:'Is he good',samples:'good smart talented',links:[['GitHub','https://github.com/walidchy'],work],picture:{icon:'github'},ask:['Convince me','How does he test?','Strongest skills'],
     answer:'I live on his website, so I am hardly neutral. The code is public, and so are the measurements, including the bad ones.'},
    {title:'No portrait',samples:'photo picture portrait face',links:[work],picture:{text:'Walid'},ask:['Projects','About Walid','Contact'],
     answer:'I have no portrait of him. Only his work, which is a fair likeness.'},
    {title:'How he works',samples:'workflow process method',links:[work],labels:['Figma','The interface','The API','The database','Browser tests'].map(label),picture:{icon:'design'},ask:['How does he test?','Design','Strongest skills'],
     answer:'First a sketch in Figma. Then the interface, the API, and the database behind it. And before it ships, tests in a real browser.'},
    {title:'This site',samples:'site website portfolio',links:[['GitHub','https://github.com/walidchy']],picture:{icon:'javascript'},ask:['How were you made?','Take me on a journey','Projects'],
     answer:'Plain JavaScript, with no framework. Three.js draws the scenes in three dimensions, and more than a hundred browser tests watch over it.'},
    {title:'Ask Walid',samples:'salary price cost age phone number married girlfriend religion politics',links:write,picture:{icon:'at'},ask:['Contact','Projects','Skills'],
     answer:'That is a question for Walid himself. You can write to him from here.'},
    {title:'Ask Walid',clip:'Ask Walid 2',samples:'',links:write,picture:{icon:'at'},ask:['Contact','Projects','Skills'],
     answer:'My notes stop at his work. For the rest, ask the man himself.'}
];

/* ---------- for a recruiter ---------- */
// Answers that sum up. Every figure and claim in them is taken from an answer
// above: the technologies' counts, the projects' own lines and their lessons.
export const strongest={title:'Strongest skills',samples:'strongest main core key top technical strengths',topic:1,list:[],labels:['React','TypeScript','Laravel','Python','PostgreSQL','Playwright'].map(label),links:[cv,work],
    ask:['His three strongest projects','How does he test?','Education'],
    answer:'His strongest ground is the web, from the screen to the database. Twelve of his fifteen projects use React, and nine are written in TypeScript. Behind them, Laravel runs three, Python works in six, and PostgreSQL holds the data of five. He tests in a real browser, with Playwright.'};
export const trio=group('Three strongest','compare comparison three strongest top',at('DevBrain','Sentinel','LifeOS'),
    'His three strongest projects are DevBrain, Sentinel and LifeOS. DevBrain answers questions about code, and shows its sources. Sentinel scores the events of an application, and its page tells you how often it is wrong. LifeOS keeps a student’s whole day private, and twenty-seven browser scenarios check it. One is about trust, one about measurement, one about privacy.',
    ['How is DevBrain built?','What was hard in Sentinel?','Education and experience']);
export const challenges=group('Challenges solved','technical challenges problems solved obstacles overcome',at('DevBrain','AutoSphere','GENESIS'),
    'Three examples. In DevBrain, a small local model can answer with confidence and no source, so that answer is marked as unverified. In AutoSphere, two customers can want the same car at the same moment, and a PostgreSQL constraint refuses the second booking. In GENESIS, a thousand organisms run in real time, and the same seed always replays the same run.',
    ['How is AutoSphere built?','GENESIS','Why Walid?']);
export const summaries=[strongest,trio,challenges];

/* ---------- everything else ---------- */
export const talk=conversation({project:numberOf}).map(item=>item.project>=0?{...item,links:projects[item.project].links}:item);
export const opening={title:'Opening',answer:'Opening it now.',samples:'',links:[],chat:true};
// A skill that no project shows: said plainly, with what the projects do show.
export const unlisted={title:'Not in his portfolio',samples:'',answer:'Nothing in his portfolio shows that, so I will not claim it. What it does show, in working projects, is React, TypeScript, Laravel, Python and PostgreSQL. For anything else, ask Walid directly.',links:write,topic:1,list:[],labels:['React','TypeScript','Laravel','Python','PostgreSQL'].map(label),ask:['Strongest skills','Skills','Contact']};
export const unknown={title:'Try another question',answer:'I do not know that one. I can tell you about Walid’s projects, his skills, his internships, or how to reach him.',links:[work,cv],ask:['Where should I start?','Skills','Contact']};
// A second question in a row that it cannot place, and a third that it hears: perhaps it listens in the wrong language.
export const lost=[
    {...unknown,clip:'Try another question 2',answer:'I have nothing on that either. Ask what I can do, and I will show you.',ask:['What can I ask?','Show everything','Contact']},
    {title:'Another language',samples:'',links:[],chat:true,answer:'I keep missing you. If you speak French or Darija, change the language beside the microphone.',ask:['Listen in French','Listen in Arabic','What can I ask?']}
];

// Everything at once: the five topics come out as they are named.
export const overview={title:'Overview',answer:'Here is everything I keep about Walid. His projects, his skills, his experience, his education, and how to reach him. Pick one, or just ask.',
    labels:['projects','skills','experience','education','reach him'].map(label)};
export const greetings=['morning','afternoon','evening'].map(period=>({
    title:'Good '+period,answer:'Good '+period+'. Orbit, at your service. What would you like to know about Walid?'
}));
export const briefing=[
    {title:'Portfolio briefing',topic:0,list:projects.map((_,i)=>i),figures:['fifteen','two'],metrics:[[counts.projects,'Projects'],[counts.internships,'Internships']],links:[work,cv],
     answer:'Of course. I have pulled up fifteen projects and two internships. Let’s begin with Sentinel, Walid’s network security project.'},
    {title:'Sentinel AI',topic:0,figures:['over eighty-two','just over ninety-one','About eighteen'],metrics:[['82,332','Test flows'],['91.35%','F1 score'],['18.25%','False positives']],links:projects[1].links,
     answer:'Sentinel analysed over eighty-two thousand network flows offline. Its F1 score was just over ninety-one percent. The trade-off? About eighteen in every hundred benign flows triggered an alert.'},
    {title:'LifeOS',topic:0,figures:['twenty-seven','sixty-five'],metrics:[['27','Browser scenarios'],['65','HTTP checks']],links:[...projects[3].links,['Contact Walid','/#contact']],
     answer:'Next, LifeOS. Walid checks what happens when the connection drops, with twenty-seven browser scenarios and sixty-five HTTP checks. Which project shall we explore?'}
].map((step,i)=>({...step,project:step.title==='Portfolio briefing'?undefined:projects.findIndex(p=>p.title===step.title),clip:'Briefing '+(i+1)}));
// Every answer to a question. Others belong to a moment: the greetings, the
// briefing and the overview.
export const index=[...topics,ai,security,live,...summaries,...person,...projects,...builds,...lessons,...limits,...proofs,...reasons,...online,...offline,...code,...install,
    ...internships,...technologies,...others,...talk,opening,unlisted,unknown,...lost];
