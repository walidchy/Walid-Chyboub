// Orthographic projection of three floating circuit boards. The sky owns the clock.
(() => {
    const host = document.querySelector('#skills');
    const links = [...host.querySelectorAll('a')].reverse();
    const labels = ['Data','API','UI'];
    const buttons = [];
    const lift = [0,0,1], centers = [];
    let active = 2, changeTime = -10;
    function select(i) {
        active = i;
        changeTime = last;
        host.style.setProperty('--signal',colors[i]);
        links.forEach((link,j)=>{
            link.hidden = j !== i;
            buttons[j].setAttribute('aria-pressed', String(j===i));
        });
        if (document.documentElement.classList.contains('paused')) {
            lift.forEach((_,j)=>lift[j]=Number(i===j));
            if (ctx) render(last,0,0);
        }
    }
    let ctx, rotation = 0, drag, last = -1;
    const colors = ['#b78aff','#577eff','#57f4ff'];
    const {sin,cos,PI} = Math;
    const tau = 2*PI;
    // The heading names the section; the instructions are a line of their own.
    const heading = host.querySelector('h3'), hint = document.createElement('p');
    hint.className = 'stack-hint';
    hint.textContent = 'Drag to rotate, tap a layer';
    heading.classList.add('unseen');
    heading.after(hint);
    host.classList.add('stack-ready');
    for (let i=2;i>=0;i--) {
        const button = document.createElement('button');
        buttons[i]=button;
        button.type='button';
        button.textContent=labels[i];
        button.style.setProperty('--layer',colors[i]);
        button.onclick=()=>select(i);
        host.insertBefore(button,links[2]);
    }
    host.setAttribute('aria-live','polite');
    select(active);
    function mount() {
        const canvas = document.createElement('canvas');
        ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.width = 1120;
        canvas.height = 880;
        canvas.setAttribute('aria-hidden','true');
        host.prepend(canvas);
        canvas.onpointerdown = e => {
            if (!e.isPrimary) return;
            canvas.setPointerCapture(e.pointerId);
            drag = [e.clientX,rotation,e.clientY];
        };
        canvas.onpointermove = e => {
            if (drag && e.isPrimary && (drag.moved || Math.abs(e.clientX-drag[0])>5)) {
                drag.moved = true;
                rotation = drag[1]+(e.clientX-drag[0])*5/canvas.clientWidth;
                render(last,0,0);
            }
        };
        canvas.onpointerup = e => {
            if (!drag || !e.isPrimary || drag.moved || Math.abs(e.clientY-drag[2])>8) return;
            const rect = canvas.getBoundingClientRect();
            const y = (e.clientY-rect.top)*440/rect.height;
            const distances = centers.map(center=>Math.abs(y-center));
            const nearest = Math.min(...distances);
            if (nearest<72) select(distances.indexOf(nearest));
        };
        canvas.onlostpointercapture = () => { drag = null };
    }
    function render(t,x,y) {
        const blend = 1-Math.exp(-10*Math.max(0,t-last));
        lift.forEach((value,i)=>lift[i]+=blend*(Number(active===i)-value));
        last = t;
        const yaw = .72 + .32*sin(t*.38) + rotation + x*.19;
        const pitch = .39 + .045*sin(t*.56) + y*.055;
        const a = cos(yaw), b = sin(yaw), c = sin(pitch), d = cos(pitch);
        ctx.setTransform(2,0,0,2,560,464+7*sin(t));
        ctx.clearRect(-280,-250,560,490);
        function point(u,v,h) {
            return [a*u-b*v, (b*u+a*v)*c-h*d];
        }
        function path(points,stroke,fill,width=1) {
            ctx.beginPath();
            for (const p of points) ctx.lineTo(...p);
            if (fill) { ctx.closePath(); ctx.fillStyle=fill; ctx.fill() }
            if (stroke) { ctx.lineWidth=width; ctx.strokeStyle=stroke; ctx.stroke() }
        }
        function light([u,v],r,color) {
            const glow = ctx.createRadialGradient(u,v,0,u,v,r);
            glow.addColorStop(0,color);
            glow.addColorStop(1,color+'00');
            ctx.fillStyle=glow;
            ctx.fillRect(u-r,v-r,r*2,r*2);
        }
        function plate(size,h) {
            const k=size*.85;
            return [[-k,-size],[k,-size],[size,-k],[size,k],[k,size],[-k,size],[-size,k],[-size,-k]].map(([u,v])=>point(u,v,h));
        }
        function ring(r,h,start,length,color,width) {
            const n=Math.ceil(length*14);
            path(Array.from({length:n+1},(_,j)=>{
                const angle=start+length*j/n;
                return point(r*cos(angle),r*sin(angle),h);
            }),color,null,width);
        }
        light([0,0],214,'#123471');
        const gap=98+6*sin(t*1.3);
        ring(182,-gap-20,0,tau,'#987aff65',1);
        for(let j=0;j<60;j++) {
            const q=j*tau/60+t*.08;
            ring(190,-gap-20,q,.024,'#ae94ff90',j%5?2:5);
        }
        colors.forEach((color,i)=>{
            const h=(i-1)*gap+lift[i]*14;
            centers[i]=232+3.5*sin(t)-h*d;
            ctx.globalAlpha=.56+.44*lift[i];
            const top=plate(111,h), bottom=plate(111,h-12);
            path(bottom,color,'#070c26bb');
            for(let j=0;j<8;j++) {
                const k=(j+1)%8;
                if(top[k][0]<top[j][0])
                    path([top[j],top[k],bottom[k],bottom[j]],color+'99',color+'48');
            }
            const glass=ctx.createLinearGradient(-136,0,140,0);
            glass.addColorStop(0,color+'93');
            glass.addColorStop(.45,'#071636df');
            glass.addColorStop(1,color+'64');
            path(top,color,glass,1.6);
            path(plate(104,h),color+'90','#06163259');
            for(let j=-4;j<=4;j++){
                const z=j*20;
                path([point(z,-98,h),point(z,98,h)],color+'33');
                path([point(-98,z,h),point(98,z,h)],color+'33');
            }
            for(let j=0;j<4;j++){
                const u=cos(j*PI/2), v=sin(j*PI/2);
                for(let k=-2;k<=2;k++) {
                    const pin=(r,s)=>point(u*r-v*s,v*r+u*s,h);
                    path([pin(39,k*7),pin(59,k*7),pin(59+Math.abs(k*8),k*15),pin(92,k*15)],color+'af');
                    light(pin(92,k*15),3,color);
                }
            }
            ring(51,h,0,tau,color+'99',1);
            for(let j=0;j<3;j++) ring(45,h,t*(i%2?1:-1)+j*tau/3,1.35,color,2);
            path(plate(26,h+3),color,'#08132f');
            path(plate(20,h+6),'#ffffff',color+'ba');
            light(point(0,0,h+7),38,color);
            if(lift[i]>.01) {
                ctx.globalAlpha=lift[i];
                ctx.globalCompositeOperation='lighter';
                // A tilted pair of particle trails traces the selected board.
                for(let j=0;j<2;j++) {
                    const phase=t*1.65+j*PI;
                    for(let k=0;k<38;k++) {
                        const q=phase-k*.039;
                        const pos=point(156*cos(q),156*sin(q),h+16+17*sin(q*2));
                        ctx.globalAlpha=lift[i]*(1-k/38);
                        if(k===0) light(pos,19,color);
                        ctx.fillStyle=k<3?'white':color;
                        ctx.fillRect(pos[0]-1,pos[1]-1,3,3);
                    }
                }
                ctx.globalAlpha=lift[i];
                const wave=t-changeTime;
                if(wave<.85 && !document.documentElement.classList.contains('paused')) {
                    ctx.globalAlpha*=1-wave/.85;
                    ring(35+wave*220,h+8,0,tau,color,3);
                }
                ctx.globalCompositeOperation='source-over';
                ctx.globalAlpha=1;
            }
            ctx.globalAlpha=1;
            if(i<2) for(const u of [-64,0,64]) {
                const v=u*.6;
                path([point(u,v,h),point(u,v,h+gap)],color+'75',null,1);
                const p=(t*.72+u/160+i*.5+1)%1;
                const z=h+p*gap;
                path([point(u,v,z),point(u,v,z-9)],colors[i+1],null,2);
                light(point(u,v,z),10,colors[i+1]);
                light(point(u,v,z),3,'#ffffff');
            }
            const side=i===1?-1:1;
            const edge=top.reduce((p,q)=>side*q[0]>side*p[0]?q:p);
            const end=[side*202,-h*d-20];
            path([edge,[side*178,end[1]],end],color+'a0');
            ctx.fillStyle=color;
            ctx.font='bold 14px monospace';
            ctx.textAlign=side>0?'left':'right';
            ctx.fillText(['DATA','API','UI'][i],side*210,end[1]+5);
        });
    }
    window.drawStack = (time,x,y) => {
        if (!ctx) mount();
        if (ctx && (last<0 || Math.abs(time-last)>.03)) render(time,x,y);
    };
})();
