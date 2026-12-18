// Signal Run: cache the distant sky and render the foreground in camera space.
const flightArt = (() => {
    const TAU = Math.PI*2;
    const { cos, sin, abs, min, max, pow } = Math;
    const sky = document.createElement('canvas');
    const stars = Array.from({length:340}, () => [Math.random(),Math.random(),Math.random()]);
    let w,h,cx,horizon,span,density,planet;
    function line(c,x,y,X,Y,color,width=1) {
        c.beginPath();
        c.moveTo(x,y);
        c.lineTo(X,Y);
        c.strokeStyle=color;
        c.lineWidth=width;
        c.stroke();
    }
    function glow(c,x,y,r,color) {
        const light=c.createRadialGradient(x,y,0,x,y,r);
        light.addColorStop(0,color);
        light.addColorStop(1,'transparent');
        c.fillStyle=light;
        c.fillRect(x-r,y-r,2*r,2*r);
    }

    function resize(canvas) {
        w=canvas.clientWidth;
        h=canvas.clientHeight;
        cx=w*.5;
        horizon=h*.445;
        span=min(w*.39,h*.77);
        density=min(1.65,devicePixelRatio,Math.sqrt(2300000/(w*h)));
        canvas.width=sky.width=Math.round(w*density);
        canvas.height=sky.height=Math.round(h*density);
        const c=sky.getContext('2d');
        c.setTransform(density,0,0,density,0,0);
        const gradient=c.createLinearGradient(0,0,0,horizon);
        for(const [at,color] of [[0,'#030417'],[.36,'#101339'],[.65,'#382263'],
            [.84,'#a84770'],[.97,'#ff9d66'],[1,'#ffe4ac']]) gradient.addColorStop(at,color);
        c.fillStyle=gradient;
        c.fillRect(0,0,w,horizon+2);
        glow(c,cx,horizon,h*.45,'#ffac5eae');
        glow(c,w*.16,h*.17,h*.26,'#193b9966');
        for (const [x,y,lum] of stars) {
            c.fillStyle='rgba(245,245,255,'+lum*.88+')';
            c.fillRect(x*w,y*horizon,lum*1.8,lum*1.8);
        }
        planet ??= createPlanet(7);
        const radius=min(h*.14,w*.16);
        paintPlanet(c, w>h ? planet : {...planet,rings:true},w*.74,h*.235,radius,2.33,false);
        c.fillStyle='#ffebca';
        c.beginPath();
        c.arc(cx,horizon,min(h*.091,w*.13),0,TAU);
        c.fill();
        // The jagged ridges fade into the light around the pass.
        for(let i=0;i<4;i++){
            c.beginPath();
            c.moveTo(0,horizon);
            for(let pixel=0;pixel<=w+2;pixel+=2) {
                const u=pixel/w+i*.31;
                const steep=pow(abs(pixel-cx)/cx,.62);
                const ridge=.55+.21*sin(26*u)+.12*cos(61*u)+.055*cos(174*u)+.025*sin(497*u);
                c.lineTo(pixel,horizon-h*(.245-i*.052)*steep*ridge);
            }
            c.lineTo(w,horizon+2);
            c.lineTo(0,horizon+2);
            c.fillStyle=['#7b3d72a6','#502868cb','#281949e6','#110f32'][i];
            c.fill();
        }
    }
    function landscape(c, distance, position, calm) {
        c.setTransform(density,0,0,density,0,0);
        c.drawImage(sky,0,0,w,h);
        const road=c.createLinearGradient(0,horizon,0,h);
        road.addColorStop(0,'#bb6272');
        road.addColorStop(.06,'#463062');
        road.addColorStop(.36,'#101537');
        road.addColorStop(1,'#02081c');
        c.fillStyle=road;
        c.fillRect(0,horizon,w,h);
        const water=c.createRadialGradient(cx,horizon,0,cx,horizon,h*.48);
        water.addColorStop(0,'#ffbf86d9');
        water.addColorStop(.42,'#fe866728');
        water.addColorStop(1,'#ff6f4500');
        c.fillStyle=water;
        c.fillRect(0,horizon,w,h);
        const phase=calm ? 0 : distance;
        const eye=position*.29;
        const floor=.38*h;
        // Project a strip at each depth. Tiles cross the near plane and recycle behind the pass.
        for(let i=-10;i<=10;i++){
            const ray=(i*.215-eye)*span;
            line(c,cx+ray/18,horizon+floor/18,cx+ray*1.6,horizon+floor*1.6,
                abs(i)===5 ? '#5df7ffcc':'#647eff4d',abs(i)===5 ? 2 : 1);
        }
        const step=.28;
        const start=Math.floor(phase/step);
        for(let i=48;i>=2;i--){
            const row=start+i;
            const z=row*step-phase;
            const y=horizon+floor/z;
            if(y>h) continue;
            const side=span/z;
            line(c,0,y,w,y,'rgba(119,133,255,'+min(.42,1/z)+')',min(1.6,1.55/z));
            const sparkle=sin(row*137)*side*.09;
            line(c,cx+sparkle-side*.13,y,cx+sparkle+side*.13,y,'#ffc79066',1);
            for(const sign of [-1,1]){
                const X=cx+(1.08*sign-eye)*side;
                const Y=horizon+floor/(z+.11);
                line(c,X,y,cx+(1.08*sign-eye)*span/(z+.11),Y,'#e1fbff',max(1,4/z));
                if (i>35 || row%2) continue;
                const x=cx+(1.27*sign-eye)*side;
                const height=h*(.14+.09*cos(row*.62+sign))/z;
                const color=sign===1?'#ff827d':'#70e6ff';
                line(c,x,y,x,y-height,'#090d24',max(1,9/z));
                line(c,x,y-height,x,y-height*.68,color,max(1,3/z));
                glow(c,x,y-height,20/z,sign===1?'#ff464599':'#25e3ff9c');
            }
        }
    }

    function ship(c, position, bank, time, thrust) {
        const X=cx+position*.71*span, Y=horizon+h*.295;
        const unit=min(span*.205,h*.111);
        const tilt=bank*.51;
        const faces=[];
        function vertex([x,y,z]){
            const ax=x*cos(tilt)-y*sin(tilt), ay=x*sin(tilt)+y*cos(tilt);
            const scale=unit/(1+z*.13);
            return [X+(ax+bank*z*.13)*scale,Y+(ay-.4*z)*scale,z];
        }
        function face(color,...points) {
            faces.push({color,points:points.map(vertex),depth:points.reduce((s,p)=>s+p[2],0)/points.length});
        }
        // White ceramic hull, dark glass canopy and two split stabilizers.
        const nose=[0,0,1.75], spine=[0,-.18,-.62], glass=[0,-.31,.19];
        for(const side of [-1,1]){
            const root=[side*.21,0,.26], rear=[side*.23,.08,-.68];
            const tip=[side*1.2,-.06,-.72],mid=[side*.67,.015,-.35];
            const fin=[side*.46,-.5,-.83], tail=[side*.32,.02,-.78];
            face('#b7c8e6',root,nose,glass);
            face('#384471',root,rear,tail,mid);
            face(side>0?'#b3bcd9':'#edf2ff',root,tip,mid);
            face('#7580ab',mid,tip,tail);
            face('#ff733b',tip,[side*.87,-.03,-.51],[side*.95,0,-.72]);
            face('#192444',glass,spine,root);
            face(side>0?'#455379':'#8aaccb',root,spine,rear);
            face('#141732',rear,spine,[0,.11,-.82]);
            face('#f8eff6',tail,fin,[side*.42,0,.14]);
            face('#fb5922',fin,[side*.54,-.06,-.45],tail);
        }
        faces.sort((a,b)=>b.depth-a.depth);
        for(const {points,color} of faces) {
            c.fillStyle=color;
            c.beginPath();
            for (const [x,y] of points) c.lineTo(x,y);
            c.closePath();
            c.fill();
        }
        c.save();
        c.globalCompositeOperation='lighter';
        for(const side of [-1,1]){
            const [x,y]=vertex([side*.27,.04,-.82]);
            const length=unit*(1.34+thrust*.85+.08*sin(time*52));
            const jet=c.createLinearGradient(x,y,x,y+length);
            jet.addColorStop(0,'#fff');
            jet.addColorStop(.09,'#89faff');
            jet.addColorStop(.4,'#217effa9');
            jet.addColorStop(1,'#244fff00');
            c.fillStyle=jet;
            c.beginPath();
            c.moveTo(x-.115*unit,y);
            c.lineTo(x+.115*unit,y);
            c.lineTo(x-bank*.61*unit,y+length);
            c.fill();
            glow(c,x,y,unit*.42,'#00d9ff');
            const [tx,ty]=vertex([side*1.18,-.06,-.71]);
            glow(c,tx,ty,unit*.17,'#ff4a1a');
        }
        c.restore();
    }

    function gate(c, lane, position, remaining, title, time, success) {
        const z=1+remaining*.85;
        if (z<.25 || z>6.7) return;
        const x=cx+(lane-position*.29)*span/z;
        const y=horizon+h*.295/z;
        const r=.245*span/z;
        const target=abs(lane-position)<=.245;
        const active=remaining>=0 && remaining<3.25;
        const color=success || (target && active) ? '#57ffdc' : '#ffac61';
        const heat=color==='#57ffdc'?'#00dfff':'#ff6628';
        c.save();
        c.globalAlpha=remaining<0 ? max(0,1+remaining*1.3) : active?1:.28;
        if (active && !target) {
            const end=cx+(lane-position*.29)*span;
            c.setLineDash([5,9]);
            line(c,x,y+r*.86,end,horizon+h*.38,'#ffe7bb9c',1.8);
            c.setLineDash([]);
            line(c,end-12,horizon+h*.38,end+12,horizon+h*.38,color,3);
        }
        c.translate(x,y);
        c.lineWidth=max(1.5,r*.053);
        c.strokeStyle=color;
        c.shadowColor=heat;
        c.shadowBlur=active?13:0;
        c.beginPath();
        c.arc(0,0,r,0,TAU);
        c.stroke();
        c.shadowBlur=0;
        for(let i=0;i<12;i++) {
            const a=i*TAU/12+time*.58;
            c.strokeStyle=i%3?'#ffffffa6':'#fff';
            c.lineWidth=max(1,r*(i%3 ? .015 : .04));
            c.beginPath();
            c.arc(0,0,1.14*r,a,a+.35);
            c.stroke();
        }
        if (active) {
            c.font='600 '+min(17,max(12,w*.011))+'px "JetBrains Mono",monospace';
            c.textAlign='center';
            const label=title.toUpperCase(), width=c.measureText(label).width+26;
            const ax=max(width/2+5-x,min(w-x-width/2-5,0));
            const ay=-r*1.17-24;
            c.fillStyle='#080d22eb';
            c.fillRect(ax-width/2,ay-15,width,28);
            c.fillStyle=color;
            c.fillText(label,ax,ay+4);
        }
        if (success && remaining<0) {
            for(let i=0;i<66;i++) {
                const angle=i*2.4, d=r*(-remaining*(2.15+sin(i)));
                line(c,cos(angle)*d,sin(angle)*d,cos(angle)*d*1.17,sin(angle)*d*1.17,color,1.8);
            }
        }
        c.restore();
    }

    return {resize, landscape, ship, gate};
})();
