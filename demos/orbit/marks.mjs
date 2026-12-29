// Labels that float around the core with an answer, in the WebGL scene: facts,
// technologies, companies and contact links. Pointing at a technology or a
// company puts it in the picture, and choosing it asks about it. The scene says
// where each stands (gl/mind.mjs); this module keeps the buttons and links. A
// project's window is drawn in 3D, so its button is only for the keyboard and
// screen readers. Some are things to say to Orbit, like the choices of a quiz.
// Without WebGL the answer has it all.
import {ice} from './palette.mjs';

export function makeMarks(host,{choose,hold,point}){
    const layer=document.createElement('div');
    layer.id='marks';
    host.append(layer);
    let open=null,items=[];
    function fill(labels){
        open=labels;
        layer.replaceChildren();
        hold(false);point(-1);
        layer.style.setProperty('--tone',ice);
        items=(labels||[]).map((mark,i)=>{
            const {label,href,about,project,icon,ask}=mark,e=document.createElement(href?'a':about||project||icon||ask?'button':'span');
            if(icon)e.insertAdjacentHTML('beforeend',`<svg aria-hidden="true"><use href="/images/tech.svg#${icon}"/></svg>`);
            e.append(label);
            if(href){
                e.href=href;
                if(!href.startsWith('mailto:'))e.target='_top';
            }
            if(project){
                e.className='unseen';
                e.onclick=()=>choose?.(project);
                e.onfocus=()=>point(i);
                e.onblur=()=>point(-1);
            }else if(icon||about){
                // Pointing at a technology slows its ring and puts it in the picture.
                e.onpointerenter=e.onfocus=()=>{hold(true);point(i)};
                e.onpointerleave=e.onblur=()=>{hold(false);point(-1)};
                e.onclick=()=>choose?.(mark);
            }else if(ask){
                // Something to say, for the visitor to pick: it slows down under the pointer.
                e.onpointerenter=e.onfocus=()=>hold(true);
                e.onpointerleave=e.onblur=()=>hold(false);
                e.onclick=()=>choose?.(mark);
            }
            layer.append(e);
            return {e,w:0,h:0};
        });
        for(const item of items){item.w=item.e.offsetWidth;item.h=item.e.offsetHeight}
    }
    return {
        // W is the width of the scene, which the caller knows: asked here, it would cost a layout in every frame.
        place(labels,anchors,W,showing=-1,first=0){
            if(labels!==open)fill(labels);
            items.forEach(({e,w,h},i)=>{
                const a=anchors[i-first];
                if(!a||e.classList.contains('unseen'))return;
                const x=Math.max(8,Math.min(W-w-8,a.x-w/2)),y=a.y-h/2;
                e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(.8+a.near*.24).toFixed(3)})`;
                e.style.opacity=(a.shown*(.6+a.near*.4)).toFixed(2);
                e.style.visibility=a.shown>.02?'':'hidden';
                e.classList.toggle('in',a.shown>.02);
                e.style.zIndex=1+Math.round(a.near*20);
                e.classList.toggle('now',i-first===showing);
                e.classList.toggle('fresh',a.heat>.25);
            });
        }
    };
}
