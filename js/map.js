// Only create the launcher on the homepage. Orbit can reuse the same
// accessible planet buttons without starting another homepage sky.
export function planetButton(p,i){
    const b=document.createElement('button'),label=document.createElement('span');
    b.className='world';
    b.setAttribute('aria-label',p.name);
    label.textContent=p.name;
    label.dataset.number=String(i+1).padStart(2,'0');
    b.append(label);
    return b;
}

const directory=[...document.querySelectorAll('.directory details')];
if(directory.length){
    const map=document.getElementById('atlas'),viewer=document.getElementById('viewer');
    const assistant=document.getElementById('assistant');
    const data=directory.map(entry=>({
        name:entry.querySelector('strong').textContent,preview:entry.querySelector('.report img').src,
        topic:entry.querySelector('summary strong+span').textContent,summary:entry.dataset.summary,
        types:entry.dataset.type.split(' '),stack:entry.querySelector('h4 + p').textContent.split(', '),
        github:entry.querySelector('a[href*="github.com/"]')?.href,
        live:[...entry.querySelectorAll('.actions a')].find(a=>a.textContent==='Live demo')?.href,
        slug:entry.querySelector('.report').dataset.gallery,
        href:'/projects/'+entry.querySelector('.report').dataset.gallery+'/'
    }));
    document.querySelectorAll('.map-count,#map-total').forEach(el=>el.textContent=data.length);
    const featured=document.querySelectorAll('.feature').length;
    let atlas,loading,index=0,trigger;
    map.querySelector('.map-close').onclick=()=>map.close();
    map.addEventListener('close',()=>trigger?.focus({preventScroll:true}));
    // Keep the controls responsive even while fetching the renderer.
    map.addEventListener('keydown',e=>{
        if(atlas||!['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();
        index=(index+data.length+(e.key==='ArrowLeft'?-1:1))%data.length;
        map.querySelector('.coordinates h3').textContent=data[index].name;
    });
    // The map takes the whole screen when it opens, where the browser allows it. It is asked for here, in
    // the click itself, because a browser grants full screen only to a gesture; refused, the map opens in
    // the window as before. Closing the map gives the screen back.
    let screened=false;
    function fill(){
        if(!document.fullscreenEnabled||document.fullscreenElement)return;
        document.documentElement.requestFullscreen({navigationUI:'hide'}).then(()=>{screened=true;if(!map.open)empty()}).catch(()=>{});
    }
    function empty(){
        if(screened&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
        screened=false;
    }
    map.addEventListener('close',empty);
    function open(e){
        if(document.querySelector('dialog[open]'))return;
        fill();
        trigger=e?.currentTarget||document.activeElement;
        // The featured projects open the index, in the order of their scenes.
        if(active>=1&&active<=featured)index=active-1;
        const shared=e?.detail?.technology;
        if(shared)trigger=e.detail.trigger;
        if(atlas){atlas.open(index);if(shared)atlas.setFilter(shared,false);return}
        const worlds=map.querySelector('.worlds');
        if(!worlds.children.length)worlds.append(...data.map(planetButton));
        map.querySelector('#system').setAttribute('aria-busy','true');
        map.showModal();
        loading??=import('./atlas.js').then(({mountAtlas})=>{
            atlas=mountAtlas(map,data,{viewer,paused:()=>paused,
                onAction:({project})=>{index=data.indexOf(project)},
                arrive:(_,i)=>directory[i].querySelector('summary').click()});
            if(map.open){atlas.open(index);if(shared)atlas.setFilter(shared,false)}
        }).catch(()=>{
            loading=null;
            map.close();
            location.hash='archive';
        });
    }
    document.querySelectorAll('[data-map]').forEach(button=>{button.hidden=false;button.onclick=open});
    // About asks for the worlds that share a technology.
    document.addEventListener('starmap',open);
    document.addEventListener('keydown',e=>{
        if(e.key.toLowerCase()!=='m'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||
            e.target.closest('input,textarea,select,[contenteditable]')||viewer.open||assistant?.open)return;
        if(map.open)map.close();else open();
    });
}
