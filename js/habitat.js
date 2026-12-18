// Rotating habitat on the home scene.
const habitat = (() => {
    const {sin,PI}=Math, tau=2*PI;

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
    return station;
})();
