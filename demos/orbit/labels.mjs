// Topic tags that float beside their regions, joined to them by leader lines,
// with live neuron counts and firing rates. On phones the same buttons fall
// back to a static grid. Positions are whole pixels and only written when they
// change, so a resting tag is perfectly still.
const {hypot,min,max,round}=Math;

export function makeLabels(host,nodes,brain,hover){
    const nav=host.querySelector('nav');
    const box=nodes.map(()=>({x:NaN,y:NaN,w:0,h:0}));
    const lines=new Float32Array(nodes.length*4);
    let docked=false,lastStats=0,measured=false,panel=null,panelCheck=0;
    nodes.forEach((b,i)=>{
        b.setAttribute('aria-label',b.textContent);
        // Resting on a tag lights its region and holds the scene still.
        b.addEventListener('pointerenter',()=>hover(i));
        b.addEventListener('pointerleave',()=>hover(-1));
        b.addEventListener('focus',()=>hover(i));
        b.addEventListener('blur',()=>hover(-1));
    });

    function measure(){
        nodes.forEach((b,i)=>{box[i].w=b.offsetWidth;box[i].h=b.offsetHeight});
        measured=true;
    }
    // Keep tags clear of the header, the question bar and an open answer.
    function safe(W,H){
        let right=W-18;
        if(--panelCheck<0){
            panelCheck=20;
            const p=document.getElementById('panel');
            panel=p&&!p.hidden?p.getBoundingClientRect():null;
        }
        if(panel&&panel.left>W*.45)right=min(right,panel.left-14);
        return {left:18,top:84,right,bottom:H-196};
    }
    function stats(now){
        if(now-lastStats<600)return;
        lastStats=now;
        nodes.forEach((b,i)=>{
            const {neurons,firing}=brain.stats(i);
            b.dataset.stats=neurons+' neurons · firing '+firing.toFixed(1)+'%';
        });
        measured=false;
    }
    // Place every tag beside its region and return the leader lines to draw.
    function place(cam,W,H,now,visible){
        const mobile=W<=920;
        if(mobile!==docked){
            docked=mobile;
            nav.classList.toggle('docked',mobile);
            nodes.forEach((b,i)=>{b.style.transform='';box[i].x=box[i].y=NaN});
            measured=false;
        }
        if(mobile)return null;
        stats(now);
        if(!measured)measure();
        const area=safe(W,H);
        brain.regions.forEach((r,i)=>{
            const [hx,hy,hk]=r.hub;
            let dx=hx-cam.cx,dy=hy-cam.cy;
            const l=hypot(dx,dy)||1;dx/=l;dy/=l;
            const reach=cam.scale*cam.zoom*hk*.62+26;
            const ax=hx+dx*reach,ay=hy+dy*reach;
            const {w,h}=box[i];
            let x=dx<0?ax-w:ax,y=ay-h/2;
            x=round(max(area.left,min(area.right-w,x)));
            y=round(max(area.top,min(area.bottom-h,y)));
            // Nearby projected regions can coincide while turning the scene.
            // Try the nearest clear line above or below before moving a tag.
            for(let j=0;j<=i*2;j++){
                const top=y+(j%2?1:-1)*Math.ceil(j/2)*(h+5);
                if(top<area.top||top+h>area.bottom)continue;
                if(!box.some((other,k)=>k<i&&x<other.x+other.w+4&&x+w+4>other.x&&
                    top<other.y+other.h+4&&top+h+4>other.y)){
                    y=top;
                    break;
                }
            }
            if(x!==box[i].x||y!==box[i].y){
                box[i].x=x;box[i].y=y;
                nodes[i].style.transform=`translate(${x}px,${y}px)`;
            }
            // The leader runs from the region's heart to the near edge of the tag.
            lines[i*4]=hx;lines[i*4+1]=hy;
            lines[i*4+2]=dx<0?x+w:x;lines[i*4+3]=y+h/2;
        });
        return visible?lines:null;
    }
    function draw(c,lines,colors,alpha){
        if(!lines)return;
        c.globalCompositeOperation='lighter';
        c.lineWidth=1;
        for(let i=0;i<colors.length;i++){
            const [x1,y1,x2,y2]=lines.subarray(i*4,i*4+4);
            c.strokeStyle=colors[i];
            c.globalAlpha=.55*alpha;
            c.beginPath();c.moveTo(x1,y1);
            // An elbow: diagonal out of the region, then level into the tag.
            const ex=x2+(x1<x2?-18:18);
            c.lineTo(ex,y2);c.lineTo(x2,y2);c.stroke();
            c.globalAlpha=alpha;c.fillStyle=colors[i];
            c.fillRect(x1-2,y1-2,4,4);
        }
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    return {place,draw,invalidate(){measured=false;panelCheck=0}};
}
