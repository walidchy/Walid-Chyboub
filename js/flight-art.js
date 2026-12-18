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
    return {resize};
})();
