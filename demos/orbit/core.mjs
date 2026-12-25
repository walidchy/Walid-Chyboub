// Orbit's nucleus: the original globe, with its bright cyan limb, at the
// centre of a 3D scene. Its surface speckle is a real sphere of points, so it
// turns in depth with the camera as well as on its own axis.
import {glow} from './palette.mjs';
import {sphere,gauss} from './camera.mjs';
const {cos,sin,PI,asin,abs,hypot,min}=Math;
const tau=PI*2;
// Nucleus radius in world units.
export const R=.57;

export function makeCore(rand){
    // The original globe sprite, baked once: 204 px of radius in 800.
    const globe=document.createElement('canvas');
    globe.width=globe.height=800;
    const g=globe.getContext('2d');
    g.translate(400,400);
    function paintGlow(x,y,r,color){
        const grad=g.createRadialGradient(x,y,0,x,y,r);
        grad.addColorStop(0,color);grad.addColorStop(.2,color+'65');grad.addColorStop(1,color+'00');
        g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
    }
    paintGlow(-90,-10,300,'#3877d0');
    g.beginPath();g.arc(0,0,204,0,tau);
    g.fillStyle='#0c192c';g.fill();
    g.save();g.clip();
    const surface=g.createRadialGradient(84,28,15,75,30,310);
    for(const [f,c] of [[0,'#080f19'],[.52,'#112136'],[.76,'#2e5790'],[.86,'#3475d0'],[.91,'#86b4f3'],[.94,'#ffffff']])surface.addColorStop(f,c);
    g.fillStyle=surface;g.fillRect(-205,-205,410,410);
    for(let i=0;i<4300;i++){
        const x=rand()*410-205,y=rand()*410-205;
        g.globalAlpha=rand()*.5;g.fillStyle='#77aaf2';g.fillRect(x,y,1.8,1.8);
    }
    g.restore();
    g.globalAlpha=1;
    g.strokeStyle='#81b0f2';g.lineWidth=2;g.stroke();
    g.globalCompositeOperation='lighter';
    paintGlow(-195,-50,106,'#5595ee');
    paintGlow(-118,162,65,'#437fd3');

    // Points on the surface, as longitude, latitude and brightness.
    const points=Array.from({length:620},()=>[rand()*tau,asin(rand()*2-1),rand()]);
    const p=new Float32Array(4);
    // A shell of particles just above the surface, thicker in places, gives
    // the nucleus a soft and uneven edge like a cloud of charge.
    const shell=Array.from({length:900},()=>{
        const [x,y,z]=sphere(rand);
        const lift=1.015+abs(gauss(rand))*.07+(rand()<.09?rand()*.24:0);
        return [x*lift,y*lift,z*lift,rand()];
    });
    const shellAt=new Float32Array(shell.length*2);
    const shellTier=new Int8Array(shell.length);
    const shellTones=['#5092ee','#99bff5','#ffffff'];
    // A soft ring sprite for the bright rim, baked once.
    const ring=document.createElement('canvas');
    ring.width=ring.height=256;
    {
        const r=ring.getContext('2d');
        const grad=r.createRadialGradient(128,128,0,128,128,128);
        for(const [f,color] of [[0,'#578cd700'],[.68,'#578cd700'],[.79,'#5f9bef40'],[.84,'#cde0fad0'],[.88,'#5f9bef55'],[1,'#4681d300']])grad.addColorStop(f,color);
        r.fillStyle=grad;r.fillRect(0,0,256,256);
    }
    // The speech-reactive waveform around the nucleus.
    const wave=new Float32Array(160);

    // Three orbital rings in tilted planes around the nucleus, each with bright
    // arcs. They are drawn in the depth passes so the globe hides their far side.
    const orbits=[
        {rad:1.36,tilt:.42,turn:0,speed:.24,color:'#8bb6f3'},
        {rad:1.55,tilt:-.66,turn:1.9,speed:-.17,color:'#99bff5'},
        {rad:1.74,tilt:.2,turn:3.7,speed:.12,color:'#5d9aef'}];
    const STEPS=72;
    const orbitAt=orbits.map(()=>new Float32Array((STEPS+1)*4));
    // Colours of the states the rings take on.
    const moodColor={listening:'#a8c9f6',thinking:'#deebfc',error:'#ff9988'};

    // A narrow band of charged particles winds over the surface. The paths
    // share a magnetic axis, but each latitude travels at a different rate.
    // Only the near hemisphere is visible through the bright limb.
    const stream=new Float32Array(4);
    function aurora(c,cam,time,r,fx,grow){
        const axis=time*.31;
        const sa=sin(axis),ca=cos(axis);
        const strength=fx.signal?fx.energy:0;
        const radius=r/(cam.scale*cam.zoom);
        c.save();
        c.beginPath();c.arc(cam.coreX,cam.coreY,r,0,tau);c.clip();
        for(let belt=0;belt<2;belt++){
            const dir=belt?-1:1;
            c.strokeStyle=belt?'#6ca3f0':'#3073cf';
            c.lineWidth=Math.max(.55,r*.007);
            c.globalAlpha=(.14+strength*.17)*grow;
            c.beginPath();
            for(let j=0;j<8;j++){
                const track=(j-3.5)*.033;
                let visible=false;
                for(let k=0;k<=76;k++){
                    const a=k*tau/76+dir*time*(.26+j*.009);
                    const latitude=dir*(.28+track)+.26*sin(2*a+time*.56+track*3)+.07*cos(5*a-time*.4);
                    const x=cos(a)*cos(latitude),z=sin(a)*cos(latitude),y=sin(latitude);
                    cam.project((ca*x-sa*y)*radius,(sa*x+ca*y)*radius,z*radius,stream);
                    if(stream[3]>=0){visible=false;continue}
                    if(visible)c.lineTo(stream[0],stream[1]);else c.moveTo(stream[0],stream[1]);
                    if(k%23===0 && j%3===0){
                        c.fillStyle='#b7d2f8';c.fillRect(stream[0]-1,stream[1]-1,2,2);
                    }
                    visible=true;
                }
            }
            c.stroke();
        }
        c.restore();
    }

    // Radius of the nucleus on screen.
    const radius=(cam,grow)=>R*cam.scale*cam.zoom*(.55+.45*grow);

    // Project the rings for this frame.
    function update(cam,time,fx,grow){
        orbits.forEach((o,i)=>{
            const turn=o.turn+time*o.speed*.35,ct=cos(turn),st=sin(turn),cl=cos(o.tilt),sl=sin(o.tilt);
            const rad=R*o.rad*(.6+.4*grow)*(1+fx.bands[0]*.05);
            for(let k=0;k<=STEPS;k++){
                const a=k/STEPS*PI*2,x=cos(a)*rad,z0=sin(a)*rad;
                const y=-z0*sl,z=z0*cl;
                cam.project(x*ct-z*st,y,x*st+z*ct,orbitAt[i],k*4);
            }
        });
    }
    // Faint full rings with bright arcs that turn on their own clocks. Thinking
    // spins them faster; the voice's low band lengthens and brightens the arcs.
    function rings(c,pass,time,fx,grow){
        c.globalCompositeOperation='lighter';
        c.lineCap='round';
        const {mood,bands,energy}=fx;
        orbits.forEach((o,i)=>{
            const at=orbitAt[i];
            const color=mood.error>.4?moodColor.error:mood.listening>.5?moodColor.listening:mood.thinking>.5?moodColor.thinking:o.color;
            const trace=(from,to)=>{
                c.beginPath();
                let pen=false;
                for(let k=from;k<to;k++){
                    const j=((k%STEPS)+STEPS)%STEPS;
                    if(!pass.shows(at[j*4],at[j*4+1],at[j*4+3])){pen=false;continue}
                    if(!pen){c.moveTo(at[j*4],at[j*4+1]);pen=true}
                    c.lineTo(at[j*4+4],at[j*4+5]);
                }
                c.stroke();
            };
            c.strokeStyle=color;
            c.lineWidth=.8;
            c.globalAlpha=(.1+energy*.12)*grow;
            trace(0,STEPS);
            const spin=time*(.5+i*.17)*(i%2?-1:1);
            const length=(.08+bands[0]*.16+mood.thinking*.04)*STEPS;
            c.lineWidth=1.6+energy*1.4;
            c.globalAlpha=(.42+energy*.45)*grow;
            for(let n=0;n<3;n++){
                const from=Math.floor(spin/(PI*2)*STEPS+n*STEPS/3);
                trace(from,from+Math.ceil(length));
            }
        });
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }

    function draw(c,cam,time,energy,grow,fx){
        const r=radius(cam,grow),cx=cam.coreX,cy=cam.coreY;
        const breath=1+.012*sin(time*.72)+energy*.03;
        c.globalCompositeOperation='lighter';
        glow(c,cx,cy,r*2.9,'#2a5694',(.2+.06*sin(time*.5)+energy*.2)*grow);
        c.globalCompositeOperation='source-over';c.globalAlpha=1;
        const gs=r*breath*800/204;
        c.drawImage(globe,cx-gs/2,cy-gs/2,gs,gs);
        c.globalCompositeOperation='lighter';
        aurora(c,cam,time,r*breath,fx,grow);
        // The sphere turns on its own axis while the camera orbits it.
        const spin=time*.13,size=R*(.55+.45*grow)*breath;
        c.fillStyle='#a8c9f6';
        for(const [lon,lat,k] of points){
            const l=lon+spin,cl=cos(lat);
            cam.project(sin(l)*cl*size,-sin(lat)*size,cos(l)*cl*size,p);
            const facing=-p[3]/size;
            if(facing<.04)continue;
            c.globalAlpha=facing*(.16+.44*k)*grow;
            const s=.9+1.3*k;
            c.fillRect(p[0]-s/2,p[1]-s/2,s,s);
        }
        // Shell particles: project once, then fill in nine batches by tone and
        // brightness. Those behind the globe are hidden by it.
        const turn=-time*.07;
        const ct=cos(turn),st=sin(turn),lift=size*(1+fx.bands[0]*.12);
        for(let i=0;i<shell.length;i++){
            const [x,y,z,k]=shell[i];
            cam.project((x*ct-z*st)*lift,y*lift,(x*st+z*ct)*lift,p);
            const d=hypot(p[0]-cx,p[1]-cy)/r;
            shellAt[i*2]=p[0];shellAt[i*2+1]=p[1];
            if(p[3]>0&&d<.985){shellTier[i]=-1;continue}
            const edge=min(1,d)**4*.8+k*.35;
            shellTier[i]=edge>.72?2:edge>.42?1:0;
        }
        for(let tone=0;tone<3;tone++){
            c.fillStyle=shellTones[tone];
            for(let tier=0;tier<3;tier++){
                c.globalAlpha=[.1,.26,.55][tier]*grow*(tone===2?.8:1);
                const s=.9+tier*.55;
                c.beginPath();
                for(let i=tone;i<shell.length;i+=3){
                    if(shellTier[i]!==tier)continue;
                    c.rect(shellAt[i*2]-s/2,shellAt[i*2+1]-s/2,s,s);
                }
                c.fill();
            }
        }
        // Bright rim and the original limb glow on the cyan side.
        const rr=r*breath*(1.05/.84);
        c.globalAlpha=(.5+.12*sin(time*1.4)+energy*.4)*grow;
        c.drawImage(ring,cx-rr,cy-rr,rr*2,rr*2);
        glow(c,cx-r*.82,cy-r*.2,r*1.05,'#3877d0',(.55+.2*sin(time*2))*grow);
        glow(c,cx-r*.95,cy-r*.12,r*.45,'#5595ee',(.35+energy*.5)*grow);
        // Speech flares the limb outward.
        if(energy>.01&&fx.signal){
            c.save();
            // A bright meridian follows the turning volume during speech.
            const sweep=-cos(time*1.34);
            c.translate(cx+r*sweep,cy);c.scale(.29+.12*sweep*sweep,1);
            glow(c,0,0,r*2.1,'#598ed8',energy*.86);
            glow(c,0,0,r*1.5,'#ffffff',energy*.63);
            c.restore();
        }
        // Circular waveform. While a reply is analysed live it traces the voice's
        // own samples; otherwise a quiet ripple scaled by the measured loudness.
        const samples=fx.samples;
        if(samples){
            const stride=samples.length/wave.length;
            for(let i=0;i<wave.length;i++){
                const target=samples[Math.floor(i*stride)]*.38;
                wave[i]+=(target-wave[i])*.5;
            }
        }else{
            const amp=fx.signal?.012+energy*.17:.012;
            for(let i=0;i<wave.length;i++){
                const a=i/wave.length*PI*2;
                const target=amp*(sin(a*6+time*3.1)*.5+sin(a*11-time*4.3)*.3+sin(a*17+time*7)*.2)*(.6+.4*sin(time*2+i));
                wave[i]+=(target-wave[i])*.3;
            }
        }
        // The ring takes the state's colour; the ends of the loop meet smoothly.
        c.beginPath();
        for(let i=0;i<=wave.length;i++){
            const a=i/wave.length*PI*2,w=r*(1.3+wave[i%wave.length]);
            if(i)c.lineTo(cx+cos(a)*w,cy+sin(a)*w);else c.moveTo(cx+cos(a)*w,cy+sin(a)*w);
        }
        c.strokeStyle=fx.mood.listening>.5?moodColor.listening:fx.mood.thinking>.5?moodColor.thinking:'#6da4f1';
        c.lineWidth=1+energy*1.6;
        c.globalAlpha=(.16+energy*.6)*grow;c.stroke();
        // Ripples: outward from voice onsets while speaking, inward while listening.
        for(const [start,dir,strength] of fx.ripples){
            const age=(time-start)/1.1;
            if(age<0||age>1)continue;
            const w=dir>0?r*(1.12+age*1.5):r*(2.5-age*1.3);
            c.strokeStyle=dir>0?'#c5dbf9':moodColor.listening;
            c.lineWidth=1.2;
            c.globalAlpha=(1-age)*(.25+strength*.6)*grow;
            c.beginPath();c.arc(cx,cy,w,0,PI*2);c.stroke();
        }
        // A listening sweep remains inside the projected core.
        if(fx.mood.listening>.02){
            const y=.96*sin(time*2.25);
            const w=r*Math.sqrt(1-y*y);
            c.globalAlpha=(.26+energy*.5)*fx.mood.listening*grow;
            c.strokeStyle=moodColor.listening;
            c.lineWidth=1.25;
            c.beginPath();c.moveTo(cx-w,cy+y*r);c.lineTo(cx+w,cy+y*r);c.stroke();
            // Two brackets beside the core open with the sound it hears, as in the WebGL renderer.
            const open=.17+.38*Math.min(1,energy);
            c.globalAlpha=(.5+energy*.5)*fx.mood.listening*grow;c.lineWidth=1.6;
            for(const side of [0,PI]){c.beginPath();c.arc(cx,cy,r*1.36,side-open,side+open);c.stroke()}
        }
        // Thinking: a scanning arc sweeps around the nucleus.
        if(fx.mood.thinking>.02){
            const head=time*4.2;
            c.strokeStyle=moodColor.thinking;c.lineWidth=2;
            for(let k=0;k<10;k++){
                c.globalAlpha=(1-k/10)*.6*fx.mood.thinking*grow;
                c.beginPath();c.arc(cx,cy,r*1.22,head-k*.06-.06,head-k*.06);c.stroke();
            }
        }
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    return {draw,radius,update,rings};
}
