// When the shells of the fireworks leave the core and how long it all takes, in seconds, for
// both renderers. The WebGL scene draws them in gl/fireworks.mjs; Canvas 2D draws them here.
export const SHELLS=7,EVERY=.34,RISE=.42,LASTS=SHELLS*EVERY+RISE+1.9;
const {sin,cos,exp,PI,max}=Math,hash=n=>{const x=sin(n)*43758.5453;return x-Math.floor(x)};
// since: seconds since the first shell left. unit: the core's own unit in pixels, about .35 of the camera's.
export function drawFireworks(c,cam,since,narrow){
    if(since<0||since>LASTS)return;
    const unit=cam.scale*cam.zoom*.352,SPARKS=34;
    c.save();c.translate(cam.coreX,cam.coreY);c.globalCompositeOperation='lighter';c.lineCap='round';
    for(let shell=0;shell<SHELLS;shell++){
        const k=since-shell*EVERY,turn=shell*2.4+.5,x=cos(turn)*(2.7+.7*hash(shell*5.3))*(narrow?.72:1)*unit,y=-(sin(turn)*(1.45+.5*hash(shell*9.7))+.3)*unit;
        if(k<=0)continue;
        c.strokeStyle=shell%2?'#ffc36b':'#a9d4ff';
        if(k<RISE){
            const on=u=>1-(1-u)**2,u=on(k/RISE),v=on(max(0,k/RISE-.16));
            c.globalAlpha=.9;c.lineWidth=2;c.beginPath();c.moveTo(x*v,y*v);c.lineTo(x*u,y*u);c.stroke();
            continue;
        }
        for(let spark=0;spark<SPARKS;spark++){
            const luck=hash(shell*31+spark*7.7),a=(spark+luck)/SPARKS*2*PI,speed=(.5+.72*hash(spark*3.1+shell))*2.15*unit,q=k-RISE,u=q/(1.05+.75*luck);
            if(u>=1)continue;
            const at=q=>[x+cos(a)*speed*(1-exp(-q*2.7)),y+sin(a)*speed*(1-exp(-q*2.7))+.24*q*q*unit],[x0,y0]=at(max(0,q-.09)),[x1,y1]=at(q);
            c.globalAlpha=(1-u)**2*(.7+.3*sin(q*46+luck*90));c.lineWidth=1.3+luck;
            c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
        }
    }
    c.restore();
}
