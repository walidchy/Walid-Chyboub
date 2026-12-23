// Labels that float around the core while a topic is open, in the WebGL scene:
// technologies riding their rings, companies, contact links. Pointing at a
// technology or a company puts it in the picture. The scene says where each stands (gl/mind.mjs); this module keeps the
// buttons and links. A project's window is drawn in 3D, so its button is only
// for the keyboard and screen readers. Without WebGL the answer panel has it all.
import {tones,ice} from './palette.mjs';

export function makeMarks(host,details,{choose,hold,point}){
    const layer=document.createElement('div');
    layer.id='marks';
    // While the core daydreams, a caption under it says about what.
    const thought=document.createElement('button');
    thought.id='thought';thought.hidden=true;
    host.append(layer,thought);
    let open=-1,items=[],pinned=-1,dream=null;
    function fill(topic){
        open=topic;pinned=-1;
        layer.replaceChildren();
        hold(false);point(-1);
        layer.style.setProperty('--tone',tones[topic]||ice);
        items=(details[topic]||[]).map(({label,href,note,project,icon,tone},i)=>{
            const e=document.createElement(href?'a':note||project||icon?'button':'span');
            e.textContent=label;
            if(tone)e.style.setProperty('--tone',tone);
            if(href){
                e.href=href;
                if(!href.startsWith('mailto:'))e.target='_top';
            }
            if(note)e.onclick=()=>{document.querySelector('#content p').textContent=note};
            if(project){
                e.className='unseen';
                e.onclick=()=>choose?.(project);
                e.onfocus=()=>point(i);
                e.onblur=()=>point(-1);
            }else if(icon||note){
                // Pointing at a technology slows its ring and puts it in the picture.
                e.onpointerenter=e.onfocus=()=>{hold(true);point(i)};
                e.onpointerleave=e.onblur=()=>{hold(false);if(pinned<0)point(-1);else point(pinned)};
                e.addEventListener('click',()=>{pinned=pinned===i&&!note?-1:i;point(pinned)});
            }
            layer.append(e);
            return {e,w:0,h:0};
        });
        for(const item of items){item.w=item.e.offsetWidth;item.h=item.e.offsetHeight}
    }
    return {
        think(next,x,y){
            if(next!==dream){
                dream=next;
                thought.hidden=!dream;
                if(dream){
                    thought.textContent=dream.label;
                    thought.style.setProperty('--tone',dream.tone||ice);
                    thought.onclick=()=>choose?.(dream);
                }
            }
            if(dream)thought.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`;
        },
        place(topic,anchors,showing=-1){
            if(topic!==open)fill(topic);
            const W=host.clientWidth;
            items.forEach(({e,w,h},i)=>{
                const a=anchors[i];
                if(!a||e.classList.contains('unseen'))return;
                const x=Math.max(8,Math.min(W-w-8,a.x-w/2)),y=a.y-h/2;
                e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(.8+a.near*.24).toFixed(3)})`;
                e.style.opacity=(a.shown*(.6+a.near*.4)).toFixed(2);
                e.style.zIndex=1+Math.round(a.near*20);
                e.classList.toggle('now',i===showing);
            });
        }
    };
}
