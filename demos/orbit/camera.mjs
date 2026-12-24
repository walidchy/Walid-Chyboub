// A perspective camera that orbits the origin for Orbit's 3D scene. Yaw turns
// the scene about its vertical axis and pitch tilts it toward the viewer. A drag
// leaves momentum behind and an idle drift keeps the scene turning. Focusing a
// topic glides the camera round along the shortest arc and dollies it closer,
// in 700 to 1200 ms depending on how far it turns; closing the topic glides
// back to the pose the visitor left. A drag in between hands control to the
// visitor, so there is nothing to restore.
// World axes match the screen at rest: x right, y down, z away from the viewer.
const {sin,cos,exp,min,max,abs,atan2,sqrt,log,PI}=Math;
const tau=PI*2;
const wrap=a=>((a%tau)+tau+PI)%tau-PI;
// Camera distance at rest and while a topic is in focus.
export const DISTANCE=9,FOCUS_DISTANCE=8.2;
const easeInOut=x=>x<.5?4*x*x*x:1-(2-2*x)**3/2;

export function makeCamera(){
    const cam={
        yaw:0,pitch:.1,zoom:1,
        // Where the camera is easing to, as {yaw,pitch}, or null to drift.
        aim:null,
        // A timed glide in progress, the pose to return to after a focus, and
        // the pose a glide back is heading for.
        glide:null,saved:null,returning:null,
        restPitch:.1,userZoom:1,targetZoom:1,
        velocity:0,     // yaw momentum left by a drag, radians per second
        drift:.045,     // how briskly it sways while idle
        swing:0,        // the sway's own clock
        holding:false,  // a drag is in progress
        resting:false,  // the pointer rests on a topic tag, so hold still
        distance:DISTANCE,
        // The principal point on screen, and the camera's sideways offset in
        // view units for pointer parallax: near things shift more than far
        // ones and deep space not at all. core is the nucleus on screen.
        cx:0,cy:0,scale:1,ox:0,oy:0,coreX:0,coreY:0,
        // The part of scale that closing takes away as the scene implodes
        // into the core; deep space does not fall in.
        implode:1,
        // How far the topics stand from the core, across and up: a tall screen
        // brings them closer at the sides and further apart above and below.
        wide:[1,1],
        cosYaw:1,sinYaw:0,cosPitch:1,sinPitch:0
    };
    cam.step=dt=>{
        const ease=1-exp(-dt*2.4);
        if(cam.glide){
            const g=cam.glide;
            g.t=min(g.duration,g.t+dt*1000);
            const k=easeInOut(g.t/g.duration);
            cam.yaw=g.from.yaw+g.turn*k;
            cam.pitch=g.from.pitch+(g.to.pitch-g.from.pitch)*k;
            cam.distance=g.from.distance+(g.to.distance-g.from.distance)*k;
            if(g.t>=g.duration){cam.glide=null;g.done?.()}
        }else{
            if(cam.aim){
                cam.yaw+=wrap(cam.aim.yaw-cam.yaw)*ease;
                cam.pitch+=(cam.aim.pitch-cam.pitch)*ease;
            }else if(!cam.holding){
                // The scene sways about its front instead of turning on, so the
                // topics stay around the core; after a drag it drifts back.
                const idle=cam.resting?0:max(0,1-abs(cam.velocity)/.5);
                cam.swing+=dt*idle;
                cam.yaw+=cam.velocity*dt+wrap(sin(cam.swing*cam.drift*3.6)*.3-cam.yaw)*(1-exp(-dt*cam.drift*9))*idle;
                cam.velocity*=exp(-dt*2.2);
                cam.pitch+=(cam.restPitch-cam.pitch)*(1-exp(-dt*1.2));
            }
            // Outside a glide the distance settles where the aim, or rest, puts it.
            cam.distance+=((cam.aim?.distance??DISTANCE)-cam.distance)*(1-exp(-dt*2));
        }
        cam.zoom+=(cam.targetZoom-cam.zoom)*(1-exp(-dt*4));
    };
    // Pixels dragged since the last event, and the seconds between them. A
    // drag hands the camera to the visitor: no glide, aim or pose to return to.
    cam.drag=(dx,dy,dt)=>{
        cam.aim=cam.glide=cam.saved=cam.returning=null;
        const turn=dx*.0065;
        cam.yaw+=turn;
        cam.pitch=cam.restPitch=max(-.6,min(.6,cam.pitch+dy*.0045));
        if(dt>0)cam.velocity=max(-3,min(3,cam.velocity*.35+turn/dt*.65));
    };
    // Glide to a pose; returns the glide's duration in milliseconds, longer
    // for longer turns.
    cam.glideTo=(to,done)=>{
        const turn=wrap(to.yaw-cam.yaw);
        const duration=700+500*min(1,max(abs(turn),abs(to.pitch-cam.pitch)*2)/PI);
        cam.glide={from:{yaw:cam.yaw,pitch:cam.pitch,distance:cam.distance},to,turn,t:0,duration,done};
        return duration;
    };
    // Bring the direction (x,y,z) round to face the viewer, offset `side`
    // radians to the right, tilting so regions above or below swing forward,
    // and move closer. The pose before the first focus is kept for restore(),
    // also when a new topic interrupts the way back.
    cam.face=(x,y,z,side=0)=>cam.turn({yaw:atan2(x,z)-(PI-side),pitch:max(-.5,min(.5,-y*.42)),distance:FOCUS_DISTANCE});
    // Turn to a pose and hold it until restore(), remembering where to return.
    cam.turn=pose=>{
        cam.saved||=cam.returning||{yaw:cam.yaw,pitch:cam.pitch,distance:cam.distance};
        cam.returning=null;
        cam.aim=pose;
        cam.velocity=0;
        return cam.glideTo(cam.aim);
    };
    // Glide back to the pose before the focus, then drift on from there.
    cam.restore=()=>{
        const pose=cam.saved;
        cam.saved=null;
        if(!pose){cam.release();return 0}
        cam.aim=cam.returning=pose;cam.velocity=0;
        return cam.glideTo(pose,()=>{cam.aim=cam.returning=null;cam.restPitch=pose.pitch});
    };
    cam.release=()=>{cam.aim=cam.glide=cam.saved=cam.returning=null;cam.restPitch=.1};
    // Jump straight to the targets, for paused or reduced-motion rendering.
    cam.snap=()=>{
        if(cam.glide){
            const {to,done}=cam.glide;
            cam.glide=null;
            cam.yaw=to.yaw;cam.pitch=to.pitch;
            done?.();
        }
        if(cam.aim){cam.yaw=cam.aim.yaw;cam.pitch=cam.aim.pitch}
        cam.distance=cam.aim?.distance??DISTANCE;
        cam.zoom=cam.targetZoom;
    };
    cam.prepare=()=>{
        cam.cosYaw=cos(cam.yaw);cam.sinYaw=sin(cam.yaw);
        cam.cosPitch=cos(cam.pitch);cam.sinPitch=sin(cam.pitch);
        cam.coreX=cam.cx-cam.ox*cam.scale*cam.zoom;
        cam.coreY=cam.cy-cam.oy*cam.scale*cam.zoom;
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
        out[o]=cam.cx+(x1-cam.ox)*s;
        out[o+1]=cam.cy+(y2-cam.oy)*s;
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
