// Cache the distant planet, stars and lens. Only the foreground craft and course change.
const flightArt = (() => {
    const {sin,cos,PI,min,max}=Math, tau=2*PI;
    const sky=document.createElement('canvas');
    const stars=Array.from({length:1550},()=>[Math.random(),Math.random(),Math.random()]);
    let w,h,dpr,span,cx,cy,planet,intro;

    function circle(c,x,y,r,fill,stroke,width=1) {
        c.beginPath();
        c.arc(x,y,r,0,tau);
        if(fill){ c.fillStyle=fill; c.fill(); }
        if(stroke){ c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
    }
    function glow(c,x,y,r,color) {
        const light=c.createRadialGradient(x,y,0,x,y,r);
        light.addColorStop(0,color);
        light.addColorStop(1,color.slice(0,7)+'00');
        circle(c,x,y,r,light);
    }
    function box(c,x,y,w,h,color) {
        c.fillStyle=color;
        c.fillRect(x,y,w,h);
    }

    // A rotating segmented habitat. Its axis and spokes are foreshortened together.
    function station(c,x,y,r,t,large) {
        c.save();
        c.translate(x,y);
        c.scale(r/100,r/100);
        c.rotate(-.53);
        c.scale(large ? .68 : 1,1);
        for(const offset of [large?14:5,0]) {
            c.save();
            c.translate(offset,0);
            c.rotate(t*.105);
            circle(c,0,0,91,null,offset?'#101119':'#a4a2a0',6);
            for(let i=0;i<16;i++){
                c.rotate(tau/16);
                const sun=.5+.5*sin(t*.105+(i+1)*tau/16);
                if(i%4===0){
                    box(c,-4,0,8,88,'#121722');
                    box(c,-4,0,2,84,'#9fa8ad');
                }
                box(c,-12,78,24,26,'#0c1017');
                if(offset) continue;
                const metal=c.createLinearGradient(-10,78,9,103);
                metal.addColorStop(0,'#eee6d8');
                metal.addColorStop(.35,'#8c969d');
                metal.addColorStop(1,'#323945');
                box(c,-11,79,22,23,metal);
                box(c,-11,79,22,23,'rgba(7,11,17,'+sun*.67+')');
                box(c,-8,84,16,11,'#171d27');
                for(let j=-6;j<8;j+=4) box(c,j,85,2,9,'#384653');
                box(c,-6,99,12,1.3,i%4?'#ffd098':'#76ffeb');
                if(large){
                    box(c,-11,79,22,1.4,'#ffd9a4');
                    box(c,-9,74,18,4,'#535561');
                    box(c,-13,87,26,1,'#090d12');
                    if(i%4===0) {
                        box(c,-.55,104,1.1,16,'#aaa195');
                        glow(c,0,120,6,'#ff8958');
                        circle(c,0,120,1,'#ffe1bf');
                    }
                }
            }
            circle(c,0,0,20,'#161e29','#cbbaa3',3);
            circle(c,0,0,13,'#090e14','#758297',2);
            circle(c,0,0,5,'#74fce7');
            c.restore();
        }
        c.restore();
    }

    function lens(c) {
        c.save();
        c.translate(cx,cy);
        c.rotate(-.2);
        const r=span*.119;
        glow(c,0,0,r*2.9,'#ff7b2ca6');
        for(let i=1;i<25;i++) circle(c,0,0,r*(1+i*.016),null,'rgba(255,181,102,'+.56/i+')',r*.032);
        circle(c,0,0,r,'#010103','#fff1cb',2);
        c.scale(1,.084);
        const band=c.createLinearGradient(-r*3,0,r*3,0);
        for(const [pos,color] of [[0,'#f5703100'],[.36,'#fdb463'],[.57,'#fff6cc'],[1,'#f5874800']]) band.addColorStop(pos,color);
        c.fillStyle=band;
        c.beginPath();
        c.ellipse(0,0,r*3,r,0,0,tau);
        c.fill();
        for(let i=0;i<95;i++){
            const a=i/95;
            circle(c,0,0,r*(1+a*1.9),null,'rgba(255,'+(215-a*119)+',96,'+(.53*(1-a)) +')',r*(.01+.025*sin(i*17)**2));
        }
        c.restore();
    }
    function resize(canvas,ready) {
        intro=ready;
        w=canvas.clientWidth;
        h=canvas.clientHeight;
        cx=w/2;
        const top=h<510?57:105, bottom=h<510?62:115;
        cy=(h+top-bottom)/2;
        span=max(80,min(w-28,h-top-bottom));
        dpr=min(2,devicePixelRatio,Math.sqrt(2600000/(w*h)));
        canvas.width=sky.width=Math.round(w*dpr);
        canvas.height=sky.height=Math.round(h*dpr);
        const c=sky.getContext('2d');
        c.scale(dpr,dpr);
        box(c,0,0,w,h,'#04070e');
        glow(c,w*.78,h*.54,h*.88,'#24395387');
        glow(c,w*.19,h*.27,w*.36,'#6a49341f');
        for(const [x,y,a] of stars) box(c,x*w,y*h,.4+a,.4+a,'rgba(255,249,224,'+a*.71+')');
        planet ??= createPlanet(1);
        const tall=w<h*.92;
        const R=max(w,h)*.94;
        const X=w*(tall ? .82 : 1.02);
        const Y=h*(ready ? .7 : 1.04)+R;
        paintPlanet(c,planet,X,Y,R,-1.84,false);
        const sunX=X-R*.24, sunY=Y-R*.971;
        glow(c,sunX,sunY,R*.37,ready?'#ffe6ae85':'#92b8df24');
        if(ready) {
            glow(c,sunX,sunY,R*.08,'#fff4cd');
            const earth=c.createLinearGradient(0,h*.68,0,h);
            earth.addColorStop(0,'#04152900');
            earth.addColorStop(.45,'#05183480');
            earth.addColorStop(1,'#01050fe8');
            box(c,0,0,w,h,earth);
            const shade=c.createLinearGradient(0,0,tall?0:w,tall?h:0);
            shade.addColorStop(0,'#030710d9');
            shade.addColorStop(.72,'#05091400');
            box(c,0,0,w,h,shade);
        } else {
            for(const r of [.22,.34,.46]) {
                c.setLineDash([2,7]);
                circle(c,cx,cy,span*r,null,'#dfeaff40');
            }
            c.setLineDash([]);
            c.strokeStyle='#a4ccff52';
            c.strokeRect(cx-span/2,cy-span/2,span,span);
            lens(c);
        }
    }

    function point([x,y]) { return [cx+(x-.5)*span,cy+(y-.5)*span]; }
    function aim(x,y) { return [.5+(x-cx)/span,.5+(y-cy)/span]; }

    function draw(c,run,path,index,t) {
        c.setTransform(dpr,0,0,dpr,0,0);
        c.drawImage(sky,0,0,w,h);
        if(intro) {
            const tall=w<h*.92;
            const compact=tall && h<720;
            station(c,w*(tall ? .67 : .735),h*(tall ? (compact ? .82 : .735) : .48),
                min(w*.245,h*(compact ? .135 : .305)),t,true);
            return;
        }
        const unit=min(1.45,max(.72,span/490));
        function tag(text,x,y,color) {
            c.font='600 '+max(10,unit*10)+'px "JetBrains Mono",monospace';
            c.textAlign='center';
            c.fillStyle=color;
            c.fillText(text,x,y+(y>cy+span*.34?-1:1)*36*unit);
        }
        const [dx,dy]=point(run.route.dock);
        const docked=!run.pods.length;
        if(docked) glow(c,dx,dy,57*unit,'#47fddb77');
        station(c,dx,dy,22*unit,t,false);
        tag('STATION',dx,dy,docked?'#80ffdf':'#b8c4d3');
        for(const pod of run.pods) {
            const [x,y]=point(pod);
            const pulse=(t*.56)%1;
            glow(c,x,y,45*unit,'#ffad496e');
            circle(c,x,y,(17+pulse*13)*unit,null,'rgba(255,185,104,'+(1-pulse)+')');
            c.save();
            c.translate(x,y);
            c.scale(unit,unit);
            c.rotate(.32);
            box(c,-7,-10,14,20,'#e8e2cd');
            box(c,-7,-6,14,9,'#202a38');
            box(c,-9,6,18,5,'#ff9d42');
            circle(c,0,-2,3,'#ffbc78');
            c.restore();
            tag('CREW',x,y,'#ffc286');
        }
        const end=path.at(-1);
        const color=['lost','late','adrift'].includes(end.event)?'#ff8d7b':end.event?'#71ffdc':'#dcecff';
        c.lineCap='round';
        c.strokeStyle=color;
        c.lineWidth=2;
        c.setLineDash([1,6]);
        c.beginPath();
        for(const p of path.slice(index)) c.lineTo(...point([p.x,p.y]));
        c.stroke();
        c.setLineDash([]);
        const [ax,ay]=point(run.aim);
        circle(c,ax,ay,7,null,'#ffffff8c');
        circle(c,...point([end.x,end.y]),4,color);
        const current=path[index];
        const [x,y]=point([current.x,current.y]);
        const prev=path[max(index-1,0)], next=path[min(index+1,path.length-1)];
        c.save();
        c.translate(x,y);
        c.rotate(Math.atan2(next.y-prev.y,next.x-prev.x));
        c.scale(unit,unit);
        if(index) glow(c,-13,0,20,'#68e1ff');
        c.beginPath();
        c.moveTo(17,0);
        c.lineTo(-12,11);
        c.lineTo(-7,0);
        c.lineTo(-12,-11);
        c.closePath();
        c.fillStyle='#fff5df';
        c.fill();
        c.strokeStyle='#111826';
        c.stroke();
        box(c,-6,-2,11,4,'#263149');
        box(c,-11,-4,3,8,'#69dcff');
        c.restore();
    }
    return {resize,draw,aim,station};
})();
