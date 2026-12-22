// Orbit's nucleus: the original globe, with its bright cyan limb, at the
// centre of a 3D scene. Its surface speckle is a real sphere of points, so it
// turns in depth with the camera as well as on its own axis.
import {glow} from './palette.mjs';
import {sphere,gauss} from './camera.mjs';
const {cos,sin,PI,asin,abs,hypot,min}=Math;
const tau=PI*2;
// Nucleus radius in world units.
export const R=.78;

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
    paintGlow(-90,-10,300,'#095cff');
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
    paintGlow(-195,-50,106,'#44ffff');
    paintGlow(-118,162,65,'#178aff');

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
    const shellTones=['#3fa6ff','#8ff2ff','#ffffff'];

    // Radius of the nucleus on screen.
    const radius=(cam,grow)=>R*cam.scale*cam.zoom*(.55+.45*grow);

    function draw(c,cam,time,energy,grow){
        const r=radius(cam,grow),{cx,cy}=cam;
        const breath=1+.012*sin(time*.72)+energy*.03;
        c.globalCompositeOperation='lighter';
        glow(c,cx,cy,r*2.9,'#0a3cb4',(.2+.06*sin(time*.5)+energy*.2)*grow);
        c.globalCompositeOperation='source-over';c.globalAlpha=1;
        const gs=r*breath*800/204;
        c.drawImage(globe,cx-gs/2,cy-gs/2,gs,gs);
        c.globalCompositeOperation='lighter';
        // The sphere turns on its own axis while the camera orbits it.
        const spin=time*.13,size=R*(.55+.45*grow)*breath;
        c.fillStyle='#9ff4ff';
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
        const ct=cos(turn),st=sin(turn),lift=size*(1+energy*.08);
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
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    return {draw,radius};
}
