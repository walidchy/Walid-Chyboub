// Orbit's nucleus: the original globe, with its bright cyan limb, at the
// centre of a 3D scene. Its surface speckle is a real sphere of points, so it
// turns in depth with the camera as well as on its own axis.
import {glow} from './palette.mjs';
const {cos,sin,PI,asin}=Math;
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
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    return {draw,radius};
}
