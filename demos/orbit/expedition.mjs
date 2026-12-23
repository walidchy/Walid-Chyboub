// Commands are local. Project names, technology names and route membership
// come from the same directory the visitor sees on the portfolio.
const normalize=s=>s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const compact=s=>normalize(s).replaceAll(' ','');
export function requestsFlight(text){
    const q=normalize(text);
    return /\b(star ?map|galaxy|universe|black ?hole|event horizon|journey|guided (?:tour|exploration)|space (?:tour|exploration)|take me to|fly to|travel to|navigate to|visit|inspect|land on|planets?|explore|carte stellaire|voyage)\b/.test(q)||
        /\b(?:show|find|highlight|connect)\b.*\bprojects?\b.*\b(?:with|using|in|built|use|that)\b/.test(q)||
        /^(?:orbit )?(?:show|find|highlight|connect) (?:me )?(?:walids )?(?:ai|python|react|laravel|java ?script|postgresql|next js|typescript|spring boot) projects?\b/.test(q);
}

export function instruction(text,data,filters){
    const q=normalize(text),key=compact(q);
    if(/\b(?:return|back|exit|leave|go)\b.*\b(?:orbit|ai mode|assistant|brain)\b|\b(?:exit|leave) space\b|^(exit|leave|close map|go back)$/.test(q))return {action:'return'};
    if(/\b(stop|pause|cancel|hold)\b/.test(q))return {action:'pause'};
    if(/\b(black ?hole|event horizon|singularity)\b/.test(q))return {action:'hole'};
    if(/\b(next(?! js)|forward|suivant)\b/.test(q))return {action:'next'};
    if(/\b(previous|last planet|go back one|precedent)\b/.test(q))return {action:'previous'};
    if(/\b(open|launch) (the |this )?(project|case study)\b/.test(q))return {action:'launch'};
    if(/\b(back to (the )?map|overview|reset|all projects|all worlds|zoom out)\b/.test(q))return {action:'reset'};
    const index=data.findIndex(p=>{
        const name=compact(p.name);
        return key.includes(name)||name.endsWith('ai')&&key.includes(name.slice(0,-2));
    });
    if(index>=0)return {action:'planet',index};
    const tour=/\b(tour|journey|resume|continue|start|voyage|guided)\b/.test(q);
    if(/\b(ai|artificial intelligence|machine learning|a i)\b/.test(q) && !/\bai mode\b/.test(q))return {action:'filter',key:'AI & ML',tour};
    const terms=[...filters.keys()].filter(Boolean).sort((a,b)=>b.length-a.length);
    const match=terms.find(t=>key.includes(compact(t))||
        t==='PostgreSQL'&&/\b(postgres|postgre sql|post gray sql)\b/.test(q)||
        t==='Docker Compose'&&/\bdocker\b/.test(q));
    if(match)return {action:'filter',key:match,tour};
    if(/\b(inspect|this planet|zoom in|closer)\b/.test(q))return {action:'inspect'};
    if(tour)return {action:'tour'};
    if(/\b(star ?map|galaxy|universe|space exploration|carte stellaire)\b/.test(q))return {action:'reset'};
    return {action:'unknown'};
}

const lines={
    departure:"Certainly. I've mapped Walid's engineering universe. Ten projects, ten destinations. Initiating space exploration.",
    horizon:'The bright ring is light bent by gravity. The hot gas on the approaching side of the disk appears brighter. Drag to change the viewing angle.',
    connections:"I've highlighted the matching worlds. Follow the illuminated paths to explore them.",
    'ai-route':"Three worlds stand out. DevBrain, Sentinel and NotebookCW. Let’s start with the evidence behind an answer.",
    return:'Welcome back. What else would you like to explore?'
};
export function recording(title){return {title,answer:lines[title]}}

export async function prepareFlight({input,sound,projects,paused,neurons,level,announce,stop,back,depart,lookup}){
    const [{mountAtlas},data]=await Promise.all([
        import('/js/atlas.js'),
        fetch('./expedition.json').then(r=>{if(!r.ok)throw Error('Map data unavailable');return r.json()})
    ]);
    const {destinations}=data;
    // This markup is generated only from the site's own static map template.
    const template=document.createElement('template');
    template.innerHTML=data.mapDialog;
    const map=template.content.querySelector('#atlas');
    map.classList.add('guided');
    const deck=document.createElement('div'),play=document.createElement('button');
    deck.className='flight-deck';play.className='tour-switch';
    map.querySelector('.map-shell').append(deck);
    const close=map.querySelector('.map-close');
    close.setAttribute('aria-label','Return to AI Mode');
    close.title='Return to AI Mode';
    document.body.append(map);
    const dock=input.parentElement,controls=sound.parentElement,placeholder=input.querySelector('input').placeholder;
    let touring=false,serial=0,timer,reply;
    function setTour(value){
        clearTimeout(timer);
        serial++;
        touring=value;
        play.setAttribute('aria-pressed',String(value));
        play.textContent=value?'Stop tour':'Start tour';
    }
    const atlas=mountAtlas(map,destinations,{
        paused,level,arrive:p=>{setTour(false);stop();depart(p.href)},
        onAction(_,reason){setTour(false);narrate(reason==='filter')},
        onClose(){
            setTour(false);stop();
            dock.append(input);controls.insertBefore(sound,document.getElementById('motion'));
            input.querySelector('input').placeholder=placeholder;
            back(reply);reply=null;
        }
    });
    function item(first){
        const {view,project,filter,indices}=atlas.describe();
        if(view==='hole')return recording('horizon');
        if(first&&view==='system'&&filter){
            const ai=filter==='AI & ML'&&indices.map(i=>destinations[i].slug).join(',')==='devbrain-ai,sentinel-ai,notebookcw';
            return recording(ai?'ai-route':'connections');
        }
        return projects.find(p=>p.title===project.name);
    }
    function narrate(first=false){
        const {indices,filter}=atlas.describe();
        const initial=first&&touring&&!filter&&destinations.length===10;
        const clip=initial?recording('departure'):item(first);
        const token=++serial;
        if(!clip){setTour(false);return}
        announce(clip,()=>{
            if(!touring||token!==serial||!map.open)return;
            timer=setTimeout(()=>{
                const next=first?0:indices.indexOf(destinations.indexOf(atlas.describe().project))+1;
                if(next>=indices.length){setTour(false);return}
                atlas.select(indices[next],'planet',false);narrate();
            },450);
        });
    }
    function pause(){setTour(false);stop()}
    function command(text){
        const cmd=instruction(text,destinations,atlas.filters);
        pause();
        if(!map.open){
            deck.append(play,input,sound);
            input.querySelector('input').placeholder='Next planet';
            atlas.open(0,paused()?null:neurons());
        }
        switch(cmd.action){
            case 'return':map.close();break;
            case 'pause':announce(null);break;
            case 'next':atlas.step(1);break;
            case 'previous':atlas.step(-1);break;
            case 'launch':
                if(atlas.describe().view==='hole')announce(null,null,'Select a planet to open its project.');
                else map.querySelector('.launch').click();
                break;
            case 'hole':atlas.select(destinations.indexOf(atlas.describe().project),'hole');break;
            case 'inspect':atlas.select(destinations.indexOf(atlas.describe().project),'planet');break;
            case 'planet':atlas.select(cmd.index,'planet');break;
            case 'filter':
                atlas.setFilter(cmd.key,false);setTour(!!cmd.tour);narrate(true);break;
            case 'reset':atlas.reset();break;
            case 'tour':
                atlas.setFilter(atlas.describe().filter,false);
                setTour(true);narrate(true);break;
            default:{
                const result=lookup(text);
                // A portfolio question interrupts the trip and opens its answer in Orbit.
                if(result.samples){reply=result;map.close()}
                else announce(null,null,'Try “Take me to Sentinel”, “Show Laravel projects” or “Back to AI Mode”.');
            }
        }
    }
    play.onclick=()=>command(touring?'stop tour':'start tour');
    return {command,pause,update:atlas.update,narrate,active:()=>map.open};
}
