// A sphere with a cyan limb and six rotating clusters of projected filaments.
export function makeCore(ctx,rand){
    const {cos,sin,PI}=Math;
    const cloud=[];
    const colors=['#71ceff','#ff468d','#42fccc','#ab64ff','#508bff','#40ffff'];
    const axes=[3.3,-1.33,1.45,.51,-.49,2.39];
    const globe=document.createElement('canvas');
    globe.width=globe.height=800;
    const g=globe.getContext('2d');
    g.translate(400,400);
    function bloom(c,x,y,r,color,brightness=1) {
        const grad=c.createRadialGradient(x,y,0,x,y,r);
        grad.addColorStop(0,color);
        grad.addColorStop(.2,color+'65');
        grad.addColorStop(1,color+'00');
        c.globalAlpha=brightness;c.fillStyle=grad;
        c.fillRect(x-r,y-r,r*2,r*2);
    }
    bloom(g,-90,-10,300,'#095cff');
    g.beginPath();g.arc(0,0,204,0,2*PI);
    g.fillStyle='#020f36';g.fill();
    g.save();g.clip();
    const surface=g.createRadialGradient(84,28,15,75,30,310);
    for(const [f,c] of [[0,'#03091e'],[.52,'#061441'],[.76,'#103eae'],[.86,'#058cff'],[.91,'#7affff'],[.94,'#ffffff']])surface.addColorStop(f,c);
    g.fillStyle=surface;g.fillRect(-205,-205,410,410);
    for(let i=0;i<4300;i++){
        const x=rand()*410-205,y=rand()*410-205;
        g.globalAlpha=rand()*.5;g.fillStyle='#6adfff';g.fillRect(x,y,1.8,1.8);
    }
    g.restore();
    g.strokeStyle='#74faff';g.lineWidth=2;g.stroke();
    g.globalCompositeOperation='lighter';
    bloom(g,-195,-50,106,'#44ffff');
    bloom(g,-118,162,65,'#178aff');
    for(let group=0;group<6;group++){
        for(let i=0;i<38;i++){
            const phase=rand()*PI*2;
            const a=axes[group]+(rand()-.5)*.94;
            const r=.47+rand()**1.6*.67;
            const spread=(rand()-.5)*.6;
            cloud.push({group,a,r,spread,phase,width:rand(),speed:.15+.22*rand()});
        }
    }
    return function paint(W,H,R,time,angle,selected,energy){
        const mobile=W<=920;
        const size=mobile?Math.min(W*.54,H*.27):Math.min(H*.42,W*.32);
        ctx.save();
        ctx.translate(W/2,H*(mobile ? .397:.445));
        const spin=.09*sin(time*.4)+angle;
        ctx.scale(size,size);
        ctx.globalCompositeOperation='lighter';
        // The node arcs expand when a topic is selected or a reply is playing.
        let last=-1,prev;
        for(const line of cloud){
            const {group,a,r,spread,phase,width,speed}=line;
            const lit=selected===group;
            const color=colors[group];
            const t=time*speed+phase;
            const depth=.8+.2*cos(spin+phase);
            const length=r*(lit?1.12:1)*depth;
            const theta=a+spin*.25+sin(t)*.083;
            const x=length*cos(theta),y=length*sin(theta)*.91;
            const midX=x*.71+spread*sin(theta)*.64,midY=y*.71-spread*cos(theta)*.64;
            const u=.24*cos(theta+spread),v=.24*sin(theta+spread);
            ctx.strokeStyle=color;
            if(last===group && width>.2){
                ctx.globalAlpha=.21+energy*.17;
                ctx.lineWidth=.0015;
                ctx.beginPath();ctx.moveTo(...prev);ctx.lineTo(x,y);ctx.stroke();
            }
            last=group;prev=[x,y];
            ctx.globalAlpha=(lit ? .78:.31)*width+.08;
            ctx.lineWidth=(.001+width*.002)*(1+energy);
            ctx.beginPath();ctx.moveTo(u,v);
            ctx.bezierCurveTo(u*1.75,v*1.75,midX,midY,x,y);ctx.stroke();
            ctx.fillStyle=color;
            ctx.fillRect(x,y,.006,.006);
            if(width>.49) {
                const p=(time*speed+phase)%1,q=1-p;
                const s=q*q*(q+5.25*p),f=3*q*p*p;
                const px=u*s+midX*f+x*p**3,py=v*s+midY*f+y*p**3;
                bloom(ctx,px,py,.029+energy*.016,color,.77);
                ctx.fillStyle='#fff';ctx.fillRect(px-.002,py-.002,.005,.005);
            }
        }
        ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
        ctx.drawImage(globe,-.59,-.59,1.18,1.18);
        ctx.globalCompositeOperation='lighter';
        for(let i=0;i<24;i++){
            const a=time*.58+i*2.4;
            ctx.beginPath();
            ctx.ellipse(0,0,.307+i*.002,.312+i*.002,0,a,a+.25);
            ctx.strokeStyle=colors[i%6];ctx.globalAlpha=.48;ctx.lineWidth=.0016;
            ctx.stroke();
        }
        bloom(ctx,-.26,-.065,.33,'#0970ff',.58+.22*sin(time*2));
        if(energy>.01){
            ctx.scale(.37,1);
            bloom(ctx,-.5,0,.65,'#32ffff',energy);
            bloom(ctx,-.5,0,.48,'#ffffff',energy);
        }
        ctx.restore();
    };
}
