// Orthographic projection of three floating circuit boards. The sky owns the clock.
(() => {
    const host = document.querySelector('#skills');
    host.classList.add("stack-ready");
    let ctx, rotation = 0, drag, last = -1;
    const colors = ['#b78aff','#577eff','#57f4ff'];
    const {sin,cos,PI} = Math;
    const tau = 2*PI;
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
            drag = [e.clientX,rotation];
        };
        canvas.onpointermove = e => {
            if (drag && e.isPrimary) {
                rotation = drag[1]+(e.clientX-drag[0])*5/canvas.clientWidth;
                render(last,0,0);
            }
        };
        canvas.onlostpointercapture = () => { drag = null };
    }
    function render(t,x,y) {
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
            const h=(i-1)*gap;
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
