// Destination-specific surface geometry. Landmarks are attached to a rotating
// globe in latitude and longitude, so they disappear at the dark limb.
const {cos,sin,PI}=Math;
export function survey(c,planet,r,time,spin,pitch,angle){
    const {rgb,kind}=planet,turn=time*planet.spin+spin;
    c.save();
    c.globalCompositeOperation='lighter';
    c.beginPath();c.arc(0,0,1,0,PI*2);c.clip();
    const cp=cos(pitch),sp=sin(pitch);
    function point(lon,lat){
        const a=lon+turn,l=cos(lat),z=cos(a)*l;
        return [sin(a)*l,sin(lat)*cp+z*sp,z*cp-sin(lat)*sp];
    }
    const line=(a,b,alpha)=>{
        if(a[2]<0||b[2]<0)return;
        c.globalAlpha=alpha;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
    };
    const pin=(x,y,size,alpha)=>{
        c.globalAlpha=alpha;c.beginPath();c.arc(x,y,size,0,2*PI);c.fill();
    };
    const grid=kind===1||kind===6;
    c.lineWidth=.006;
    c.strokeStyle='rgb('+rgb+')';c.fillStyle=kind===6?'#ffb37a':'#ceffff';
    if(grid){
        const step=.135;
        c.strokeStyle=kind===6?'#fe8057':'#62ffdd';
        for(let row=-9;row<=9;row++){
            let prev;
            for(let i=0;i<=42;i++){
                const l=i*PI/21+(row%2)*.072;
                const p=point(l,row*step);
                const scan=.2+.5*Math.max(0,cos(l-time*1.3))**16;
                if(prev)line(p,prev,scan);
                line(p,point(l+(kind===1?.072:0),(row+1)*step),scan);
                if(p[2]>0 && i%7===0)pin(p[0],p[1],.014,scan);
                prev=p;
            }
        }
    }else if([0,3,4,7,9].includes(kind)){
        for(let i=0;i<90;i++){
            const lon=i*.824,lat=.85*sin(i*65.4),u=.48*cos(i*.207),v=.34*sin(i*.746);
            const start=point(lon,lat);
            if(start[2]<=0)continue;
            const flicker=.5+.5*Math.sin(time*1.6+i*17);
            pin(start[0],start[1],.009+.009*flicker,.94);
            pin(start[0],start[1],.033,.17);
            let prev=start;
            for(let j=1;j<=7;j++){
                const k=j/7;
                const p=point(lon+u*k,lat+v*k+.052*Math.sin(k*PI));
                line(prev,p,.28+flicker*.44);prev=p;
            }
            const f=(i*.328+time*.4)%1;
            const light=point(lon+u*f,lat+v*f+.052*Math.sin(f*PI));
            if(light[2]>0)pin(light[0],light[1],.012,.94);
        }
    }else{
        c.lineWidth=.003;
        for(let j=0;j<18;j++){
            let prev;
            for(let i=0;i<=100;i++){
                const a=i*PI/50;
                const p=point(a+time*.046,.052*j-.5+.043*cos(a*4+j*.28)+.015*sin(15*a));
                if(prev)line(prev,p,.24+.17*cos(j*.14+time*.42));
                prev=p;
            }
        }
    }
    // Sunward haze and a thin opposing rim.
    const atm=c.createRadialGradient(0,0,.74,0,0,1);
    atm.addColorStop(0,'rgba('+rgb+',0)');atm.addColorStop(.91,'rgba('+rgb+',.17)');atm.addColorStop(1,'rgba('+rgb+',.72)');
    c.globalAlpha=1;c.fillStyle=atm;c.fillRect(-1,-1,2,2);
    c.restore();
    if(![0,1,2,7].includes(kind))return;
    // Small moons and research craft cross in front of their parent world.
    const phase=.43*time+kind*.75+spin;
    const x=cos(phase)*1.42,y=.5*sin(phase)+.27*x;
    if(sin(phase)<0 && x*x+y*y<1)return;
    c.save();c.translate(x,y);
    if(kind===2){
        const moon=c.createRadialGradient(.04*cos(angle),.04*sin(angle),0,0,0,.08);
        moon.addColorStop(0,'#ffedc0');moon.addColorStop(1,'#261f31');
        c.fillStyle=moon;c.beginPath();c.arc(0,0,.08,0,2*PI);c.fill();
    }else{
        c.rotate(phase);c.fillStyle='#bfe7ff';c.fillRect(-.024,-.024,.048,.048);
        c.fillStyle='#659deb';c.fillRect(-.088,-.017,.054,.034);c.fillRect(.034,-.017,.054,.034);
    }
    c.restore();
}
