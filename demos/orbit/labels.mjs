// Topic tags that float beside their regions, joined to them by leader lines,
// with a line of facts about each topic. On phones the same buttons fall
// back to a static grid. Positions are whole pixels and only written when they
// change, so a resting tag is perfectly still.
const {hypot,min,max,round,abs}=Math;

export function makeLabels(host,nodes,brain,hover){
    const nav=host.querySelector('nav');
    const box=nodes.map(()=>({x:NaN,y:NaN,w:0,h:0}));
    const lines=new Float32Array(nodes.length*4);
    let docked=false,stacked=false,measured=false,panel=null,panelCheck=0;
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
        if(panel&&panel.left>W*.45)right=Math.floor(min(right,panel.left-14));
        return stacked?{left:6,top:96,right:W-6,bottom:H-150}:{left:18,top:84,right,bottom:H-196};
    }
    // Try the desired anchor first. When projected clusters cross, or a tag
    // would cover an obstacle such as a hologram, search the free edges of
    // the occupied rectangles for the nearest open space.
    function separate(i,x,y,w,h,area,obstacles){
        const pad=8,taken=[...box.slice(0,i),...obstacles];
        function fits(left,top){
            if(left<area.left || top<area.top || left+w>area.right || top+h>area.bottom)return false;
            for(const b of taken){
                if(left<b.x+b.w+pad && left+w+pad>b.x && top<b.y+b.h+pad && top+h+pad>b.y)return false;
            }
            return true;
        }
        if(fits(x,y))return [x,y];
        const xs=[x,area.left,area.right-w],ys=[y,area.top,area.bottom-h];
        for(const b of taken){
            xs.push(b.x-w-pad,b.x+b.w+pad);
            ys.push(b.y-h-pad,b.y+b.h+pad);
        }
        let distance=Infinity,bestX=x,bestY=y;
        for(const left of xs)for(const top of ys){
            const d=(left-x)**2+(top-y)**2;
            if(d<distance && fits(left,top)){
                distance=d;bestX=left;bestY=top;
            }
        }
        return [bestX,bestY];
    }
    // Place every tag beside its region and return the leader lines to draw.
    function place(cam,W,H,visible,obstacles=[]){
        // A shallow window docks the tags in a column. On a phone each stands
        // under its region; elsewhere beside it.
        const shallow=H<550,under=W<640&&!shallow;
        if(shallow!==docked||under!==stacked){
            docked=shallow;stacked=under;
            nav.classList.toggle('docked',shallow);nav.classList.toggle('under',under);
            nodes.forEach((b,i)=>{b.style.transform='';box[i].x=box[i].y=NaN});
            measured=false;
        }
        if(shallow)return null;
        if(!measured)measure();
        const area=safe(W,H);
        brain.regions.forEach((r,i)=>{
            const [hx,hy,hk]=r.hub;
            let dx=hx-cam.coreX,dy=hy-cam.coreY;
            const l=hypot(dx,dy)||1;dx/=l;dy/=l;
            const reach=cam.scale*cam.zoom*hk*.34+26;
            const ax=hx+dx*reach,ay=hy+dy*reach;
            const {w,h}=box[i];
            // A tag stands beside its region, on the outer side; above or below the
            // core that is the right.
            let x=dx<-.35?ax-w:ax,y=ay-h/2;
            if(abs(dx)<=.35){x=hx+reach-14;y=hy-h/2}
            if(under){x=hx-w/2;y=hy+cam.scale*cam.zoom*hk*.33}
            x=round(max(area.left,min(area.right-w,x)));
            y=round(max(area.top,min(area.bottom-h,y)));
            [x,y]=separate(i,x,y,w,h,area,obstacles);
            if(x!==box[i].x||y!==box[i].y){
                box[i].x=x;box[i].y=y;
                nodes[i].style.transform=`translate(${x}px,${y}px)`;
            }
            // The leader runs from the region's edge to the near side of the tag.
            const tx=hx>x+w/2?x+w:x,ty=y+h/2,far=hypot(tx-hx,ty-hy)||1,edge=min(far,cam.scale*cam.zoom*hk*.33);
            lines[i*4]=hx+(tx-hx)/far*edge;lines[i*4+1]=hy+(ty-hy)/far*edge;
            lines[i*4+2]=tx;lines[i*4+3]=ty;
        });
        return visible&&!under?lines:null;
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
