// A spinning pressure ring. Draw into a small supersampled buffer so the fine
// edges of the modules stay steady as the station moves across the hero.
const habitat = (() => {
    const {sin, cos, PI} = Math, arc = 2*PI/12;
    let tile, last = NaN;
    function paint(c, t) {
        c.resetTransform();
        c.clearRect(0, 0, 256, 256);
        c.translate(128, 128);
        c.rotate(-.5 + .085*sin(.048*t));
        const tilt = .83 + .19*sin(.072*t), face = cos(tilt), depth = sin(tilt);
        c.scale(face, 1);
        const offset = depth/face;
        const line = (x,y,u,v,color,width) => {
            c.beginPath(); c.moveTo(x,y); c.lineTo(u,v);
            c.strokeStyle=color; c.lineWidth=width; c.stroke();
        };
        function ring(z,r,w,color) {
            c.beginPath(); c.arc(z*offset,0,r,0,2*PI);
            c.lineWidth=w; c.strokeStyle=color; c.stroke();
        }
        function metal(z,r) {
            const g=c.createLinearGradient(z*offset-r,-r,z*offset+r,r);
            g.addColorStop(0,'#fff7dc'); g.addColorStop(.24,'#b9c6d1');
            g.addColorStop(.49,'#53677c'); g.addColorStop(.72,'#1e2d43');
            g.addColorStop(.97,'#9eb3c9');
            return g;
        }
        function lamp(x,y,r,hue) {
            c.save(); c.translate(x,y); c.scale(1/face,1);
            const g=c.createRadialGradient(0,0,0,0,0,r);
            g.addColorStop(0,'#ffffff'); g.addColorStop(.16,hue);
            g.addColorStop(.47,hue+'6a'); g.addColorStop(1,hue+'00');
            c.fillStyle=g; c.fillRect(-r,-r,2*r,2*r); c.restore();
        }
        const angle=t*.093;
        // Rim and braces behind the modules.
        for(const z of [10,-8]) {
            ring(z,87,12,'#070f1d');
            ring(z,90,3,metal(z,90));
            ring(z,84,2,'#8194a5');
            ring(z,74,1.5,'#84909c');
        }
        for(let i=0;i<6;i++) {
            c.save(); c.rotate(angle+i*arc*2);
            const width=i%2?3:6;
            line(12,0,85,0,'#071528',width*2+3);
            for (const s of [-1,1]) {
                line(16,s*width,84,s*width,'#8499ab',2);
                line(55,s*width,80,s*19,'#82909b',1.5);
            }
            for(let j=0;j<5;j++) line(20+j*10,(-1)**j*width,30+j*10,(-1)**(j+1)*width,'#a6bdc9',1.8);
            if(!(i%2)) line(14,0,80,0,'#dbe2e3',3);
            c.restore();
        }
        // The back and front plates are joined by the shaded sides of each bay.
        for(let i=0;i<12;i++) {
            const a=angle+i*arc, x=cos(a), y=sin(a);
            const light=.5-.5*cos(a-.85);
            c.save(); c.rotate(a);
            const shape=[[-13,-13],[-8,-18],[8,-21],[14,-15],[14,15],[8,21],[-8,18],[-13,13]];
            const dx=offset*x, dy=-offset*y;
            const point=([u,v],z)=>[88+u+z*dx,v+z*dy];
            const fill=(pts,color)=>{
                c.beginPath(); for(const p of pts)c.lineTo(...p);
                c.closePath(); c.fillStyle=color; c.fill();
            };
            shape.forEach((p,k)=>{
                const q=shape[(k+1)%shape.length];
                if ((q[1]-p[1])*dx < (q[0]-p[0])*dy) return;
                const side=[point(p,-10),point(q,-10),point(q,10),point(p,10)];
                fill(side,k%2?'#243447':'#101d30');
                line(...side[2],...side[3],light>.5?'#ffe3b6':'#8799ae',2.2);
                for(const z of [0,5]) line(...point(p,z),...point(q,z),'#627487',1.5);
            });
            c.translate(88-10*dx,-10*dy);
            const g=c.createLinearGradient(-x*17,-y*17,x*17,y*17);
            g.addColorStop(0,'#ffefd2'); g.addColorStop(.38,'#c4d4df');
            g.addColorStop(.5,'#899eb2'); g.addColorStop(1,'#344259');
            fill(shape,g); fill(shape,'rgba(5,16,36,'+(.51*(1-light))+')');
            c.fillStyle='#091627'; c.fillRect(-7,-14,14,28);
            c.fillStyle=i%3?'#476682':'#966336';
            for(let j=-12;j<=12;j+=6)c.fillRect(-5,j,10,3);
            line(10,-14,10,14,'#f5fcff',1.6);
            line(-10,-11,-10,11,i%3?'#accbde':'#ffb95e',2);
            if(i%3===0) {
                line(13,0,31,0,'#c4d7e9',1.8);
                c.save(); c.translate(31,0); c.rotate(-a);
                lamp(0,0,8+3*sin(t*2+i),'#ff8143'); c.restore();
            } else {
                line(7,-5,7,6,'#b6faff',2.5);
            }
            c.restore();
        }
        // A long coaxial docking collar, separate from the rotating ring.
        for(const [z,r] of [[18,18],[8,22],[-3,22],[-12,18],[-21,14],[-27,13]]) {
            ring(z,r*.5,r,'#0f192a');
            ring(z,r,3.5,metal(z,r));
        }
        ring(-27,9,2.5,'#5fbded');
        lamp(-27*offset,0,17,'#3dccff');
        lamp(-27*offset,0,7,'#c7fcff');
    }
    return {
        paint,
        // Half the width of its picture, for a ring of radius r.
        reach: r => r*1.28,
        // It turns slowly. A new picture is due once its rim has moved by a fifth of a pixel or so, and at most
        // fifteen times for each second of its clock.
        due: (painted,t,r) => !(Math.abs(t-painted) < .9/Math.min(15,r*.5)),
        draw(c,x,y,r,t) {
            if(!tile) { tile=document.createElement('canvas'); tile.width=tile.height=256; }
            if(this.due(last,t,r)) { paint(tile.getContext('2d'),t); last=t; }
            const size=this.reach(r);
            c.save(); c.imageSmoothingQuality='high';
            c.drawImage(tile,x-size,y-size,2*size,2*size); c.restore();
        }
    };
})();
