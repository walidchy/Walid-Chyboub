// Local nearest-neighbour intent classification, with answers grounded in the CV and project index.
const cv=['Download CV','/Walid-Chyboub-fr.pdf'];
const work=['All projects','/#archive'];
const record=(title,samples,answer,links)=>({title,samples,answer,links});
const project=(title,samples,text)=>record(title,samples,text,[[title,'/projects/'+title.toLowerCase().replaceAll(' ','-')+'/']]);
export const projects=[
 project('DevBrain AI','dev brain devbrain code repository java spring boot ollama local citations','DevBrain AI indexes Python and TypeScript code, then lets developers verify an Ollama answer against the source.'),
 project('Sentinel AI','sentinel cybersecurity detection alerts classification network security python fastapi','Sentinel AI traces alerts to events. Its offline random forest test measured 91.35% F1 with an 18.25% false-positive rate.'),
 project('NotebookCW','notebookcw notebook documents pdf study questions','NotebookCW helps students collect PDFs and draft study questions.'),
 project('LifeOS','lifeos life os budget semester tasks study react laravel','LifeOS combines study planning and budgets. Its service worker excludes private API responses from offline storage.'),
 project('AutoSphere','autosphere auto sphere rental cars bookings marketplace','AutoSphere uses PostgreSQL constraints and transaction locks to protect vehicle availability.'),
 project('Food Relay','food relay rescue donations','Food Relay coordinates donations from pickup to confirmed receipt.'),
 project('MovieSports','moviesports movie sports entertainment','MovieSports combines film searches and local kickoff times.'),
 project('Security Lab','security lab authentication','Security Lab compares sign-in interfaces in an isolated teaching environment.'),
 project('Books Library','books library reading','Books Library supports bilingual discovery and reading lists.'),
 project('Daleel','daleel darija services maroc public','Daleel guides visitors through Moroccan services in French and Darija.'),
];
export const internships=[
    {company:'Canzi Tech',work:'Walid interned at Canzi Tech in April and May 2026, building web and Flutter retail tools.'},
    {company:'OGEC',work:'A year earlier, he worked on member management and access control at OGEC.'}
];
export const counts={
    projects:String(projects.length).padStart(2,'0'),
    internships:String(internships.length).padStart(2,'0')
};
const links=items=>items.flatMap(p=>p.links);
// The AI work is part of Projects. Questions about it keep their own answer and
// recording, and light its projects' windows.
export const ai=record('AI projects','ai artificial intelligence ml machine learning ia ai projects projets ia','Walid’s AI work spans local code retrieval, network classification and document-based study tools.',links(projects.slice(0,3)));
export const isAI=project=>ai.links.some(([title])=>title===project.title);
export const topics=[
 record('Projects','projects project portfolio demos work projets machari3 show projects built software engineering مشاريع','Explore '+projects.length+' projects, including a booking system, an offline-aware planner and a local AI assistant.',[work,...links(projects.slice(3,5))]),
 record('Skills','skills stack technologies programming languages competence competences tools knows frameworks full stack frontend backend technologies مهارات','Walid builds interfaces with React, Next.js and Flutter. On the server, he works with Laravel, Spring Boot, Python and PostgreSQL. His AI tools include Ollama and scikit-learn.',[cv,work]),
 record('Experience','experience intern internship internships stage emploi jobs previous positions canzi tech ogec stages work history worked خبرة',internships.map(item=>item.work).join(' '),[cv]),
 record('Education','education study studies master university degree ensias school formation diplome etudes isil قراية','Walid is studying for a master’s degree in software engineering and artificial intelligence at ENSIAS. He previously studied information systems and full-stack development.',[cv]),
 record('Contact','email contact hire hiring available reach freelance contacter embauche get touch تواصل','Walid is open to full-stack, software engineering and AI work. You can reach him by email or LinkedIn.',[['Send email','mailto:chyboubwalid@gmail.com'],['Contact form','/#contact'],['LinkedIn','https://www.linkedin.com/in/walid-chyboub-0b2108297/']])
];
// The line under each topic tag: facts from the records above, never figures
// from the animation.
export const captions=[
    projects.length+' projects',
    'React · Laravel · Python',
    internships.length+' internships · 2025 and 2026',
    'Master’s · ENSIAS',
    'Email · LinkedIn'
];
// What the core pictures, and in which colour: every technology by its logo
// (images/tech.svg), and every project by a sign of its own (pictures.svg).
const stack=[['React','react','#61dafb'],['Next.js','nextjs','#dfe9ff'],['TypeScript','typescript','#4f9bea'],['Flutter','flutter','#54c5f8'],
    ['Laravel','laravel','#ff4b3e'],['Spring Boot','spring','#7cc750'],['Python','python','#ffd65c'],['PostgreSQL','postgresql','#7f9dff'],
    ['Docker','docker','#3fa4f5'],['Ollama','ollama','#e8f0ff'],['scikit-learn','scikit','#f99b3c']];
const signTones=['#b78aff','#31f7aa','#6db1ff','#ffc46b','#ff7d5c','#5fe08a','#f07df0','#ff9a4d','#ffd98a','#4fe0d2'];
export const signs=projects.map((p,i)=>({label:p.title,project:p,icon:p.title.toLowerCase().replaceAll(' ','-'),tone:signTones[i]}));
// Left alone, the core daydreams about them in turn.
export const dreams=signs.flatMap((sign,i)=>stack[i]?[sign,{label:stack[i][0],icon:stack[i][1],tone:stack[i][2],topic:1}]:[sign]);
// What floats around the core while a topic is open: technologies on their
// rings, companies, fields of study and ways to get in touch. Projects have
// their windows. Order and number match the forms in gl/mind.mjs.
export const details=[
    projects.map(project=>({label:project.title,project})),
    stack.map(([label,icon,tone])=>({label,icon,tone})),
    internships.map(item=>({label:item.company,note:item.work})),
    ['ENSIAS','Software engineering','Artificial intelligence'].map(label=>({label})),
    topics[4].links.map(([label,href])=>({label,href}))
];
export const index=[...topics,ai,
 record('About Walid','walid chyboub about who developer introduction profile profil tell me about walid شكون','Walid is a full-stack developer and software engineer. He builds web and mobile apps, and works on AI tools for developers and students.',[['About','/#about'],cv]),
 record('CV','cv resume curriculum vitae download telecharger','Walid’s French CV includes his internships, education, skills and languages.',[cv]),
 record('GitHub','github repositories stats','View Walid’s public repositories and activity.',[['GitHub','https://github.com/walidchy']]),
 ...projects];
const words=s=>[...new Set(s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').match(/[\p{L}0-9]+/gu)||[])];
const docs=index.map(item=>words(item.samples));
const weights=new Map(docs.flat().map(w=>[w,1+Math.log(index.length/docs.filter(d=>d.includes(w)).length)]));
const norm=d=>Math.sqrt(d.reduce((v,w)=>v+weights.get(w)**2,0))||1;
export function lookup(question){
    const q=words(question).filter(w=>weights.has(w)&&!['walid','chyboub','about','tell','me','show','get'].includes(w));
    const compact=words(question).join('');
    const name=projects.find(p=>compact.includes(words(p.title).filter(w=>w!=='ai').join('')));
    if(name)return name;
    const any=(...terms)=>terms.some(w=>q.includes(w));
    if(any('education','school','university','study','studies','degree','ensias','formation'))return topics[3];
    if(any('experience','internship','internships','intern','stage','stages','ogec','canzi'))return topics[2];
    if(q.includes("technologies")||q.includes("skills"))return topics[1];
    if(!q.length && /walid|chyboub|about/i.test(question))return index[6];
    if(q.includes('github'))return index[8];
    if(q.includes('cv')||q.includes('resume'))return index[7];
    if(any('ai','ia','ml','intelligence','learning'))return ai;
    if(any('projects','projets','demos','portfolio','work'))return topics[0];
    const ranked=docs.map((d,i)=>({item:index[i],score:q.filter(w=>d.includes(w)).reduce((sum,w)=>sum+weights.get(w)**2,0)/(norm(d)*norm(q))}));
    ranked.sort((a,b)=>b.score-a.score);
    return ranked[0].score>0?ranked[0].item:record('Try another question','','I can look up Walid’s projects, skills, internships, education and contact details. Try “Show me his AI projects”.',[work,cv]);
}

export const greetings=['morning','afternoon','evening'].map(period=>({
    title:'Good '+period,answer:'Good '+period+'. Pulling up Walid’s portfolio now. How may I help?'
}));
export const briefing=[
    {title:'Portfolio briefing',topic:0,cues:[1.35,2.48],metrics:[[counts.projects,'Projects'],[counts.internships,'Internships']],links:[work,cv],
     answer:'Of course. I’ve pulled up '+projects.length+' projects and '+internships.length+' internships. Let’s begin with Sentinel, Walid’s network security project.'},
    {title:'Sentinel AI',topic:0,cues:[.95,4.2,8.1],metrics:[['82,332','Test flows'],['91.35%','F1 score'],['18.25%','False positives']],links:projects[1].links,
     answer:'Sentinel analysed over eighty-two thousand network flows offline. Its F1 score was just over ninety-one percent. The trade-off? About eighteen in every hundred benign flows triggered an alert.'},
    {title:'LifeOS',topic:0,cues:[7.3,10.7],metrics:[['24','Browser scenarios'],['65','HTTP checks']],links:[...projects[3].links,['Contact Walid','/#contact']],
     answer:'Next, LifeOS. Walid tests what happens when the connection drops. The app keeps private responses out of the cache. That’s one of twenty-four browser scenarios. Which project shall we explore?'}
].map((step,i)=>({...step,clip:'Briefing '+(i+1)}));
