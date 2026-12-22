// Local nearest-neighbour intent classification, with answers grounded in the CV and project index.
const cv=['Download CV','/Walid-Chyboub-fr.pdf'];
const work=['All projects','/#archive'];
const record=(title,samples,answer,links)=>({title,samples,answer,links});
const project=(title,slug,samples,text)=>record(title,samples,text,[[title,'/projects/'+slug+'/']]);
const projects=[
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
 project('Orbit','orbit assistant voice galaxy','Orbit maps your question to local portfolio records using term weighting and cosine similarity.')
];
const links=items=>items.flatMap(p=>p.links);
export const topics=[
 record('Projects','projects project portfolio demos work projets machari3 show projects built software engineering مشاريع','Explore eleven projects, including a booking system, an offline-aware planner and this interactive guide.',[work,...links(projects.slice(3,5))]),
 record('AI projects','ai artificial intelligence ml machine learning ia ai projects projets ia','Walid’s AI work spans local code retrieval, network classification and document-based study tools.',links(projects.slice(0,3))),
 record('Skills','skills stack technologies programming languages competence competences tools knows frameworks full stack frontend backend technologies مهارات','Walid works with React, Next.js, Flutter, Laravel, Spring Boot, Python and PostgreSQL. His AI tools include Ollama and scikit-learn.',[cv,work]),
 record('Experience','experience intern internship internships stage emploi jobs previous positions canzi tech ogec stages work history worked خبرة','Walid interned at Canzi Tech in April and May 2026, building web and Flutter retail tools. In April 2026 he also worked on member management and access control at OGEC.',[cv]),
 record('Education','education study studies master university degree ensias school formation diplome etudes isil قراية','Walid lists Master 1 at ENSIAS, a Bachelor ISIL at EST Essaouira and a full-stack web diploma in Laâyoune.',[cv]),
 record('Contact','email contact hire hiring available reach freelance contacter embauche get touch تواصل','Walid is open to full-stack, software engineering and AI work. Contact him at chyboubwalid@gmail.com.',[['Send email','mailto:chyboubwalid@gmail.com'],['Contact form','/#contact'],['LinkedIn','https://www.linkedin.com/in/walid-chyboub-0b2108297/']])
];
const index=[...topics,
 record('About Walid','walid chyboub about who developer introduction profile profil tell me about walid شكون','Walid Chyboub is a full-stack developer, software engineer and AI engineer based in Marrakech. His portfolio spans 20+ projects over 3+ years.',[['About','/#about'],cv]),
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
    if(any('education','school','university','study','studies','degree','ensias','formation'))return topics[4];
    if(any('experience','internship','internships','intern','stage','stages','ogec','canzi'))return topics[3];
    if(q.includes("technologies")||q.includes("skills"))return topics[2];
    if(!q.length && /walid|chyboub|about/i.test(question))return index[6];
    if(q.includes('github'))return index[8];
    if(q.includes('cv')||q.includes('resume'))return index[7];
    if(any('ai','ia','ml','intelligence','learning'))return topics[1];
    if(any('projects','projets','demos','portfolio','work'))return topics[0];
    const ranked=docs.map((d,i)=>({item:index[i],score:q.filter(w=>d.includes(w)).reduce((sum,w)=>sum+weights.get(w)**2,0)/(norm(d)*norm(q))}));
    ranked.sort((a,b)=>b.score-a.score);
    return ranked[0].score>0?ranked[0].item:record('Try another question','','I can look up Walid’s projects, skills, internships, education and contact details. Try “Show me his AI projects”.',[work,cv]);
}
