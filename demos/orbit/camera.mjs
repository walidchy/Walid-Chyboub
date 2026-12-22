// A perspective camera that orbits the origin for Orbit's 3D scene. Yaw turns
// the scene about its vertical axis and pitch tilts it toward the viewer. A drag
// leaves momentum behind, an idle drift keeps the scene turning, and a focus
// target eases the camera round to a direction along the shortest arc.
// World axes match the screen at rest: x right, y down, z away from the viewer.
const {sin,cos,exp,min,max,abs,atan2,sqrt,log,PI}=Math;
const tau=PI*2;
const wrap=a=>((a%tau)+tau+PI)%tau-PI;

export function makeCamera(){
    const cam={
        yaw:-.4,pitch:.1,zoom:1,
        // Where the camera is easing to, as {yaw,pitch}, or null to drift.
        aim:null,
        restPitch:.1,userZoom:1,targetZoom:1,
        velocity:0,     // yaw momentum left by a drag, radians per second
        drift:.045,     // idle turn, radians per second
        holding:false,  // a drag is in progress
        resting:false,  // the pointer rests on a topic tag, so hold still
        distance:9,
        cx:0,cy:0,scale:1,
        cosYaw:1,sinYaw:0,cosPitch:1,sinPitch:0
    };
    cam.step=dt=>{
        const ease=1-exp(-dt*2.4);
        if(cam.aim){
            cam.yaw+=wrap(cam.aim.yaw-cam.yaw)*ease;
            cam.pitch+=(cam.aim.pitch-cam.pitch)*ease;
        }else if(!cam.holding){
            const idle=cam.resting?0:cam.drift*max(0,1-abs(cam.velocity)/.5);
            cam.yaw+=(cam.velocity+idle)*dt;
            cam.velocity*=exp(-dt*2.2);
            cam.pitch+=(cam.restPitch-cam.pitch)*(1-exp(-dt*1.2));
        }
        cam.zoom+=(cam.targetZoom-cam.zoom)*(1-exp(-dt*4));
    };
    // Pixels dragged since the last event, and the seconds between them.
    cam.drag=(dx,dy,dt)=>{
        cam.aim=null;
        const turn=dx*.0065;
        cam.yaw+=turn;
        cam.pitch=cam.restPitch=max(-.6,min(.6,cam.pitch+dy*.0045));
        if(dt>0)cam.velocity=max(-3,min(3,cam.velocity*.35+turn/dt*.65));
    };
    // Bring the direction (x,y,z) round to face the viewer, offset `side`
    // radians to the right, tilting so regions above or below swing forward.
    cam.face=(x,y,z,side=0)=>{
        cam.aim={yaw:atan2(x,z)-(PI-side),pitch:max(-.5,min(.5,-y*.42))};
        cam.velocity=0;
    };
    cam.release=()=>{cam.aim=null;cam.restPitch=.1};
    // Jump straight to the targets, for paused or reduced-motion rendering.
    cam.snap=()=>{
        if(cam.aim){cam.yaw=cam.aim.yaw;cam.pitch=cam.aim.pitch}
        cam.zoom=cam.targetZoom;
    };
    cam.prepare=()=>{
        cam.cosYaw=cos(cam.yaw);cam.sinYaw=sin(cam.yaw);
        cam.cosPitch=cos(cam.pitch);cam.sinPitch=sin(cam.pitch);
    };
    // Writes screen x, screen y, perspective scale and camera depth (positive
    // behind the core's centre) to out[o] … out[o+3]. Call prepare() first.
    cam.project=(x,y,z,out,o=0)=>{
        const x1=x*cam.cosYaw-z*cam.sinYaw;
        const z1=x*cam.sinYaw+z*cam.cosYaw;
        const y2=y*cam.cosPitch-z1*cam.sinPitch;
        const z2=y*cam.sinPitch+z1*cam.cosPitch;
        const k=cam.distance/max(1.4,cam.distance+z2);
        const s=cam.scale*cam.zoom*k;
        out[o]=cam.cx+x1*s;
        out[o+1]=cam.cy+y2*s;
        out[o+2]=k;
        out[o+3]=z2;
    };
    return cam;
}

// A random direction, uniform over the sphere.
export function sphere(rand){
    const y=rand()*2-1,a=rand()*tau,r=sqrt(1-y*y);
    return [r*cos(a),y,r*sin(a)];
}

// A standard normal sample (Box–Muller).
export function gauss(rand){
    return sqrt(-2*log(rand()||1e-9))*cos(tau*rand());
}
