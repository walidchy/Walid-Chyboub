// Orbit's neural core: a sphere with a cyan limb and six clusters of projected
// filaments. The globe, palette and filament geometry are the original design.
// Every part now moves on its own clock: clusters drift in opposite directions,
// ring segments turn independently, the surface rotates and a scan band sweeps it.
const {cos,sin,PI,min,max,abs}=Math;
const tau=PI*2;
export const colors=['#71ceff','#ff468d','#42fccc','#ab64ff','#508bff','#40ffff'];
const axes=[3.3,-1.33,1.45,.51,-.49,2.39];
// Signed drift of each cluster around the globe (radians per second).
const drift=[.031,-.046,.024,-.037,.042,-.028];
// Globe radius in core units (204 px of an 800 px sprite drawn 1.18 units wide).
const RHO=204/400*.59;

// Radial gradients are cached as sprites so hundreds of glows cost one drawImage each.
const sprites=new Map();
function sprite(color){
    let s=sprites.get(color);
    if(s)return s;
    s=document.createElement('canvas');
    s.width=s.height=128;
    const g=s.getContext('2d');
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,color);
    grad.addColorStop(.2,color+'65');
    grad.addColorStop(1,color+'00');
    g.fillStyle=grad;g.fillRect(0,0,128,128);
    sprites.set(color,s);
    return s;
}
export function bloom(c,x,y,r,color,brightness=1){
    if(brightness<=0||r<=0)return;
    c.globalAlpha=min(1,brightness);
    c.drawImage(sprite(color),x-r,y-r,r*2,r*2);
}

export function makeCore(ctx,rand){
    // The original globe sprite, baked once.
    const globe=document.createElement('canvas');
    globe.width=globe.height=800;
    const g=globe.getContext('2d');
    g.translate(400,400);
    function paintGlow(c,x,y,r,color){
        const grad=c.createRadialGradient(x,y,0,x,y,r);
        grad.addColorStop(0,color);grad.addColorStop(.2,color+'65');grad.addColorStop(1,color+'00');
        c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
    }
    paintGlow(g,-90,-10,300,'#095cff');
    g.beginPath();g.arc(0,0,204,0,tau);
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
    g.globalAlpha=1;
    g.strokeStyle='#74faff';g.lineWidth=2;g.stroke();
    g.globalCompositeOperation='lighter';
    paintGlow(g,-195,-50,106,'#44ffff');
    paintGlow(g,-118,162,65,'#178aff');

    // The original filament clusters.
    const cloud=[];
    for(let group=0;group<6;group++){
        for(let i=0;i<38;i++){
            const phase=rand()*tau;
            const a=axes[group]+(rand()-.5)*.94;
            const r=.47+rand()**1.6*.67;
            const spread=(rand()-.5)*.6;
            const width=rand();
            cloud.push({group,a,r,spread,phase,width,speed:.15+.22*rand(),
                tier:min(2,Math.floor(width*3)),shape:new Float32Array(6)});
        }
    }
    const clusters=colors.map((_,group)=>cloud.filter(line=>line.group===group));
    // The original 24 ring segments, each now with its own speed and direction.
    const arcs=Array.from({length:24},(_,i)=>{
        const f=(i*.618034)%1;
        return {offset:i*2.4,speed:(.28+.62*f)*(i%3===1?-1:1),length:.18+.16*((i*.37)%1)};
    });
    // Surface points rotate with the sphere, so the speckle field turns in depth.
    const surfacePoints=Array.from({length:520},()=>{
        const lon=rand()*tau,lat=Math.asin(rand()*2-1);
        return [lon,lat,rand()];
    });
    // Motes on inclined orbits pass in front of and behind the globe.
    const motes=Array.from({length:110},(_,i)=>({
        r:.34+rand()**1.4*.42,phase:rand()*tau,speed:(.18+rand()*.34)*(i%2?1:-1),
        incline:(rand()-.5)*1.5,node:rand()*tau,color:colors[i%6],size:.002+rand()*.004
    }));
    const wave=new Float32Array(160);

    function projectMote(m,time){
        const a=m.phase+time*m.speed;
        const x0=cos(a)*m.r,z0=sin(a)*m.r;
        const y=z0*sin(m.incline),z=z0*cos(m.incline);
        const cn=cos(m.node),sn=sin(m.node);
        return [x0*cn-y*sn,x0*sn+y*cn,z];
    }
    function drawMotes(time,front,energy,boot){
        for(const m of motes){
            const [x,y,z]=projectMote(m,time);
            if((z>0)!==front)continue;
            if(!front && x*x+y*y<RHO*RHO)continue;
            const s=m.size*(1+.35*z)*(1+energy*.6);
            bloom(ctx,x,y,s*4.5,m.color,(.32+.4*(z+.6))*boot);
            ctx.globalAlpha=.85*boot;ctx.fillStyle='#fff';ctx.fillRect(x-s/2,y-s/2,s,s);
        }
    }

    return function paint(size,cx,cy,time,angle,selected,energy,boot=1){
        const spin=.09*sin(time*.4)+angle;
        const breath=1+.014*sin(time*.72)+energy*.035;
        const grow=boot*boot*(3-2*boot);
        ctx.save();
        ctx.translate(cx,cy);
        ctx.scale(size*breath,size*breath);
        ctx.globalCompositeOperation='lighter';

        // Faint outer halo that slowly brightens and dims.
        bloom(ctx,0,0,1.05,'#0a3cb4',(.16+.06*sin(time*.5)+energy*.18)*grow);

        drawMotes(time,false,energy,grow);

        // Filament clusters. Each cluster drifts around the globe at its own rate
        // and breathes in length. Bright signals run outward along the curves,
        // and fainter ones flow back in toward the core.
        // Curves of similar weight share one path, so a cluster costs a handful of
        // strokes instead of one per filament.
        for(let group=0;group<6;group++){
            const lit=selected===group;
            const color=colors[group];
            const lines=clusters[group];
            for(const line of lines){
                const {a,r,spread,phase,speed,shape}=line;
                const t=time*speed+phase;
                const depth=.8+.2*cos(spin+phase+time*drift[group]*2);
                const reach=(lit?1.12:1)*(1+.045*sin(time*.9+group*1.7+phase*.3))*(1+energy*.06);
                const length=r*reach*depth*grow;
                const theta=a+spin*.25+time*drift[group]+sin(t)*.083;
                const x=length*cos(theta),y=length*sin(theta)*.91;
                shape[0]=.24*cos(theta+spread);shape[1]=.24*sin(theta+spread);
                shape[2]=x*.71+spread*sin(theta)*.64;shape[3]=y*.71-spread*cos(theta)*.64;
                shape[4]=x;shape[5]=y;
            }
            ctx.strokeStyle=color;
            // Links between neighbouring node tips flicker as a group.
            ctx.globalAlpha=(.15+energy*.17+.1*max(0,sin(time*1.3+group*4)))*grow;
            ctx.lineWidth=.0015;
            ctx.beginPath();
            for(let i=1;i<lines.length;i++){
                if(lines[i].width<=.2)continue;
                const p=lines[i-1].shape,s=lines[i].shape;
                ctx.moveTo(p[4],p[5]);ctx.lineTo(s[4],s[5]);
            }
            ctx.stroke();
            for(let tier=0;tier<3;tier++){
                const width=(tier+.5)/3;
                ctx.globalAlpha=((lit?.78:.31)*width+.08)*grow;
                ctx.lineWidth=(.001+width*.002)*(1+energy);
                ctx.beginPath();
                for(const {tier:k,shape:[u,v,mx,my,x,y]} of lines){
                    if(k!==tier)continue;
                    ctx.moveTo(u,v);ctx.bezierCurveTo(u*1.75,v*1.75,mx,my,x,y);
                }
                ctx.stroke();
            }
            ctx.globalAlpha=grow;ctx.fillStyle=color;
            ctx.beginPath();
            for(const {shape} of lines)ctx.rect(shape[4]-.003,shape[5]-.003,.006,.006);
            ctx.fill();
            for(const {phase,speed,width,shape:[u,v,mx,my,x,y]} of lines){
                // Node tips flare briefly as if receiving a packet.
                const flare=max(0,sin(time*1.7+phase*5))**18;
                if(flare>.05)bloom(ctx,x,y,.018+.02*flare,color,flare*grow);
                if(width<=.3)continue;
                const outward=width>.49;
                const p=outward?(time*speed+phase)%1:1-(time*speed*.8+phase)%1,q=1-p;
                const px=u*q*q*q+3*q*q*p*u*1.75+3*q*p*p*mx+p*p*p*x;
                const py=v*q*q*q+3*q*q*p*v*1.75+3*q*p*p*my+p*p*p*y;
                if(outward){
                    bloom(ctx,px,py,.029+energy*.016,color,.77*grow);
                    ctx.globalAlpha=grow;ctx.fillStyle='#fff';ctx.fillRect(px-.002,py-.002,.005,.005);
                }else bloom(ctx,px,py,.017+energy*.01,color,.42*grow);
            }
        }

        // The globe itself, scaled in during the boot sequence.
        ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
        const gs=1.18*(.55+.45*grow);
        ctx.drawImage(globe,-gs/2,-gs/2,gs,gs);
        ctx.globalCompositeOperation='lighter';
        const rho=RHO*(.55+.45*grow);

        // Rotating surface: points on the front hemisphere, plus turning meridians.
        ctx.save();
        ctx.beginPath();ctx.arc(0,0,rho*.995,0,tau);ctx.clip();
        const turn=time*.16+angle*.5;
        ctx.fillStyle='#9ff4ff';
        for(const [lon,lat,k] of surfacePoints){
            const l=lon+turn,cl=cos(lat);
            const z=cos(l)*cl;
            if(z<.05)continue;
            ctx.globalAlpha=z*(.18+.42*k)*grow;
            const s=.0028+.0022*k;
            ctx.fillRect(sin(l)*cl*rho-s/2,sin(lat)*rho-s/2,s,s);
        }
        ctx.lineWidth=.0012;ctx.strokeStyle='#7ff8ff';
        for(let i=0;i<6;i++){
            const l=turn+i*PI/6;
            ctx.globalAlpha=.07*abs(cos(l))*grow+.015;
            ctx.beginPath();ctx.ellipse(0,0,abs(sin(l)*rho),rho,0,0,tau);ctx.stroke();
        }
        for(const lat of [-.5,0,.5]){
            ctx.globalAlpha=.05*grow;
            ctx.beginPath();ctx.ellipse(0,rho*sin(lat),rho*cos(lat),rho*cos(lat)*.16,0,0,tau);ctx.stroke();
        }
        // Holographic scan band moving down the sphere.
        const sy=(((time*.21)%1.3)/1.3*2-1)*rho*1.1;
        const band=ctx.createLinearGradient(0,sy-rho*.18,0,sy+rho*.04);
        band.addColorStop(0,'#40ffff00');band.addColorStop(.85,'#40ffff38');band.addColorStop(1,'#d8ffff00');
        ctx.globalAlpha=grow;ctx.fillStyle=band;
        ctx.fillRect(-rho,sy-rho*.18,rho*2,rho*.22);
        ctx.globalAlpha=.55*grow;ctx.strokeStyle='#bfffff';ctx.lineWidth=.0016;
        const half=Math.sqrt(max(0,rho*rho-sy*sy));
        ctx.beginPath();ctx.moveTo(-half,sy);ctx.lineTo(half,sy);ctx.stroke();
        ctx.restore();

        // The original ring of 24 coloured segments, now independently rotating.
        ctx.lineWidth=.0016;
        arcs.forEach(({offset,speed,length},i)=>{
            const a=time*.58*speed+offset;
            ctx.beginPath();
            ctx.ellipse(0,0,.307+i*.002,.312+i*.002,0,a,a+length*(.6+.4*grow));
            ctx.strokeStyle=colors[i%6];ctx.globalAlpha=(.48+energy*.3)*grow;
            ctx.stroke();
        });
        // A finer counter-rotating tier and a slow tick ring, in the same palette.
        ctx.lineWidth=.0011;
        for(let i=0;i<12;i++){
            const a=-time*.19+i*tau/12;
            ctx.beginPath();ctx.arc(0,0,.372,a,a+.3);
            ctx.strokeStyle=colors[(i+3)%6];ctx.globalAlpha=(.16+.1*sin(time*.8+i))*grow;
            ctx.stroke();
        }
        ctx.strokeStyle='#8fe9ff';ctx.lineWidth=.001;
        const tickTurn=time*.07;
        ctx.beginPath();
        for(let i=0;i<96;i++){
            const a=tickTurn+i*tau/96;
            const long=i%8===0?.016:.007;
            ctx.moveTo(cos(a)*.405,sin(a)*.405);
            ctx.lineTo(cos(a)*(.405+long),sin(a)*(.405+long));
        }
        ctx.globalAlpha=.16*grow;ctx.stroke();
        // A scanning sweep travels around the tick ring.
        const head=(time*.45)%tau;
        for(let k=0;k<14;k++){
            const a=head-k*.035;
            ctx.globalAlpha=(1-k/14)*.5*grow;
            ctx.beginPath();ctx.arc(0,0,.412,a-.035,a);ctx.stroke();
        }
        bloom(ctx,cos(head)*.412,sin(head)*.412,.02,'#9cfcff',.8*grow);

        // Circular waveform. Idle it ripples quietly; speech or the microphone drives it.
        const amp=.0035+energy*.055;
        for(let i=0;i<wave.length;i++){
            const a=i/wave.length*tau;
            const target=amp*(sin(a*6+time*3.1)*.5+sin(a*11-time*4.3)*.3+sin(a*17+time*7)*.2)*(.6+.4*sin(time*2+i));
            wave[i]+=(target-wave[i])*.3;
        }
        ctx.beginPath();
        for(let i=0;i<=wave.length;i++){
            const a=i/wave.length*tau,r=.343+wave[i%wave.length];
            if(i)ctx.lineTo(cos(a)*r,sin(a)*r);else ctx.moveTo(cos(a)*r,sin(a)*r);
        }
        ctx.strokeStyle='#5ff6ff';ctx.lineWidth=.0014+energy*.002;
        ctx.globalAlpha=(.22+energy*.6)*grow;ctx.stroke();

        drawMotes(time,true,energy,grow);

        // The original limb glow and speech flare.
        bloom(ctx,-.26,-.065,.33,'#0970ff',(.58+.22*sin(time*2))*grow);
        if(energy>.01){
            ctx.save();
            ctx.scale(.37,1);
            bloom(ctx,-.5,0,.65,'#32ffff',energy);
            bloom(ctx,-.5,0,.48,'#ffffff',energy);
            ctx.restore();
        }
        ctx.restore();
        ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    };
}

// Screen direction of a cluster, used to pick a topic from a tap on the canvas.
export function clusterAngle(group,time,angle){
    const spin=.09*sin(time*.4)+angle;
    return axes[group]+spin*.25+time*drift[group];
}
