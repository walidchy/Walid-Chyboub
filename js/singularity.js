// The black hole at the centre of the star map. Accretion light is in units of the
// shadow radius: the lensed disk is baked once, then hot spots are carried round the
// visible and far sides at Keplerian speeds. This is Orbit's original accretion
// renderer, moved here so the star map owns the black hole.
function singularityGlow(c,x,y,r,color,alpha=1){
    const f=c.createRadialGradient(x,y,0,x,y,r);
    f.addColorStop(0,color);
    f.addColorStop(.14,color+'80');
    f.addColorStop(.44,color+'28');
    f.addColorStop(1,color+'00');
    c.globalAlpha=alpha;
    c.fillStyle=f;
    c.fillRect(x-r,y-r,2*r,2*r);
}

// Per-frame glows reuse a cached sprite of the same gradient.
const singularitySprites=new Map();
function singularitySprite(c,x,y,r,color,alpha=1){
    if(alpha<=0)return;
    let sprite=singularitySprites.get(color);
    if(!sprite){
        sprite=document.createElement('canvas');
        sprite.width=sprite.height=128;
        singularityGlow(sprite.getContext('2d'),64,64,64,color);
        singularitySprites.set(color,sprite);
    }
    c.globalAlpha=Math.min(1,alpha);
    c.drawImage(sprite,x-r,y-r,2*r,2*r);
}

export function createSingularity() {
    const {sin,cos,PI,pow}=Math;
    const tau=2*PI;
    let seed=1921;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    function lens(r,s){
        // The far image bends up over the horizon. The near plane crosses the shadow.
        return s<0?s*(.135*r+1.07*pow(-s,1.55)*pow(1/r,.58)):.135*r*s;
    }
    const layer=document.createElement('canvas');
    layer.width=1680;layer.height=880;
    const g=layer.getContext('2d');
    g.translate(840,440);g.scale(180,180);
    g.globalCompositeOperation='lighter';
    singularityGlow(g,-.36,0,2.43,'#ff9844',.58);
    singularityGlow(g,.48,0,2.05,'#227bff',.52);
    // Thin turbulent arcs rather than a solid elliptical ring.
    function stream(front){
        for(let i=0;i<2100;i++){
            const r=1.04+rand()**1.64*3.44;
            const start=(front?0:PI)+rand()*PI;
            const end=Math.min(start+.04+rand()*.81,front?PI:tau);
            const y=(rand()-.5)*.18;
            g.lineWidth=.004+.017*rand()**3;
            g.globalAlpha=(.04+.28*rand())*pow(1.05/r,1.7)*(1-.64*cos(start));
            g.strokeStyle=r<1.31?'#fff9e2':r<1.94?'#ffcb81':rand()<.6?'#ff8b42':'#ffddae';
            g.beginPath();
            for(let a=start;a<end;a+=.014){
                g.lineTo(r*cos(a),lens(r,sin(a))+y+.009*sin(9*a+r*17));
            }
            g.stroke();
        }
    }
    stream(false);
    g.globalCompositeOperation='source-over';
    g.globalAlpha=1;
    g.beginPath();g.arc(0,0,1,0,tau);
    const rim=g.createRadialGradient(.07,0,.1,.04,0,1.05);
    for(const [at,color] of [[0,'#01020a'],[.68,'#030416'],[.88,'#121536'],[.95,'#2358a6'],[.98,'#58ecff'],[1,'#ffffff']])rim.addColorStop(at,color);
    g.fillStyle=rim;g.fill();
    g.lineWidth=.019;g.strokeStyle='#fff3d7';g.stroke();
    g.globalCompositeOperation='lighter';
    for(let j=0;j<320;j++){
        g.globalAlpha=.11*rand();g.strokeStyle='#ffb460';
        const r=1+rand()**2*.42;
        g.beginPath();g.ellipse(0,0,r,1+(r-1)*.56,0,0,PI);g.stroke();
    }
    stream(true);
    singularityGlow(g,-1,0,1.48,'#ff902b',.84);
    singularityGlow(g,-1,0,.66,'#fff3bb');
    singularityGlow(g,-.84,-.56,.91,'#219aff',.74);
    const currents=Array.from({length:560},()=>{
        const radius=1.04+rand()**1.8*2.8;
        return [radius,rand()*tau,(rand()-.5)*.16,rand(),1.4/radius**1.5];
    });
    // Brightness tiers let the hot spots share four strokes instead of 560.
    const tiers=[0,1,2,3].map(k=>currents.filter(([,,,l])=>Math.min(3,Math.floor(l*4))===k));
    // The 1680 px bake is resampled once per size, not on every frame.
    let scaled,scaledSize=0;
    function fitted(c){
        const m=c.getTransform();
        const px=Math.ceil(Math.hypot(m.a,m.b)*1680/180/32)*32;
        if(px>=1680)return layer;
        if(!scaled||Math.abs(px-scaledSize)>2){
            scaled??=document.createElement('canvas');
            scaled.width=Math.max(2,px);scaled.height=Math.max(2,Math.round(px*880/1680));
            const g=scaled.getContext('2d');
            g.imageSmoothingQuality='high';
            g.drawImage(layer,0,0,scaled.width,scaled.height);
            scaledSize=px;
        }
        return scaled;
    }
    return (c,t,roll,energy,opening,focus=0)=>{
        c.save();c.rotate(roll);
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
        c.drawImage(fitted(c),-840/180,-440/180,1680/180,880/180);
        c.globalCompositeOperation='lighter';
        c.strokeStyle='#fff5d6';
        tiers.forEach((group,k)=>{
            const l=(k+.5)/4;
            c.globalAlpha=.12+.52*l;
            c.lineWidth=.005+.014*l;
            c.beginPath();
            for(const [r,phase,off,,speed] of group){
                const a=phase+speed*t;
                for(let j=0;j<7;j++){
                    const u=a-j*.022;
                    const s=sin(u);
                    const x=r*cos(u),y=lens(r,s)+off+opening*s*r*(s>0?1:.5);
                    if(j)c.lineTo(x,y);else c.moveTo(x,y);
                }
            }
            c.stroke();
        });
        // Follow individual knots as their image rises over the far limb,
        // then streaks across the near face. The inner knots orbit faster.
        if(focus>0){
            for(let j=0;j<18;j++){
                const r=1.22+(j%7)*.31;
                const a=j*2.4+t*1.45/pow(r,1.5),s=sin(a);
                const x=r*cos(a),y=lens(r,s)+opening*s*r*(s>0?1:.5);
                const gain=focus*(.23-.16*cos(a));
                singularitySprite(c,x,y,.25,'#ffa154',gain);
                singularitySprite(c,x,y,.059,'#ffefd4',gain*1.8);
            }
        }
        // Sweep the illuminated limb between the two hemispheres.
        const side=t*.83;
        c.save();
        c.rotate(side);
        for(let i=0;i<4;i++){
            const a=PI*i*.5;
            const strength=energy*(.7+.3*cos(t*5+i));
            singularitySprite(c,cos(a),sin(a),1.26,'#007aff',strength);
            singularitySprite(c,cos(a),sin(a),.74,'#5bffff',strength);
            c.lineWidth=.02+strength*.09;c.strokeStyle='#94faff';
            c.globalAlpha=strength;
            c.beginPath();c.arc(0,0,1.018,a-.61,a+.61);c.stroke();
        }
        c.restore();
        singularitySprite(c,-.93,.03,.76+.12*sin(t*2)+energy,'#ffe0a4',.77);
        singularitySprite(c,1,.11,.65+energy,'#377fff',.8);
        c.scale(1,.047);
        singularitySprite(c,-1,.2,3.7,'#ffc77f',.65+energy*.3);
        c.scale(.14,21);
        singularitySprite(c,-6.8,0,1.92,'#16beff',Math.min(1,.23+energy));
        singularitySprite(c,6.8,0,1.68,'#50bcff',energy);
        singularitySprite(c,6.8,0,1.15,'#caffff',energy*.83);
        singularitySprite(c,-6.8,0,1.08,'#edffff',energy);
        c.restore();
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    };
}
