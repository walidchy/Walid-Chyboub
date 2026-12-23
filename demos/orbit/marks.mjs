// Labels that float around the core while a topic is open, in the WebGL scene:
// technologies riding their orbits, companies on their rocket stage, contact
// links. The scene says where each stands (gl/mind.mjs); this module keeps the
// buttons and links. A project's window is drawn in 3D, so its button is only
// for the keyboard and screen readers. Without WebGL the answer panel has it all.
import {tones} from './palette.mjs';

export function makeMarks(host,details,{choose,hold,point}){
    const layer=document.createElement('div');
    layer.id='marks';
    host.append(layer);
    let open=-1,items=[];
    function fill(topic){
        open=topic;
        layer.replaceChildren();
        hold(false);point(-1);
        layer.style.setProperty('--tone',tones[topic]||'#7be3ff');
        items=(details[topic]||[]).map(({label,href,note,project},i)=>{
            const e=document.createElement(href?'a':note||project?'button':'span');
            e.textContent=label;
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
            }
            // Hovering a technology slows its orbit, so it can be read.
            e.onpointerenter=()=>hold(true);
            e.onpointerleave=()=>hold(false);
            layer.append(e);
            return {e,w:0,h:0};
        });
        for(const item of items){item.w=item.e.offsetWidth;item.h=item.e.offsetHeight}
    }
    return {
        place(topic,anchors){
            if(topic!==open)fill(topic);
            const W=host.clientWidth;
            items.forEach(({e,w,h},i)=>{
                const a=anchors[i];
                if(!a||e.className)return;
                const x=Math.max(8,Math.min(W-w-8,a.x-w/2)),y=a.y-h/2;
                e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(.8+a.near*.24).toFixed(3)})`;
                e.style.opacity=(a.shown*(.6+a.near*.4)).toFixed(2);
                e.style.zIndex=1+Math.round(a.near*20);
            });
        }
    };
}
