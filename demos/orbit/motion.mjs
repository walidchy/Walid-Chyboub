// How things move in Orbit. Whatever belongs to an answer leaves the core on a
// spiral, passes its place a little and settles there; played backwards, it
// leans out for a moment and is drawn in again. Both renderers use this path.
const {min,max,sin,cos}=Math;
export const smooth=k=>{k=min(1,max(0,k));return k*k*(3-2*k)};
export const ramp=(from,to,k)=>smooth((k-from)/(to-from));
// 0 to 1 with a small overshoot near the end.
export const settle=k=>{k=min(1,max(0,k))-1;return 1+2.15*k*k*k+1.15*k*k};
const TURN=1.15;
// Where something bound for (x, y) is after k of its way.
export function path(x,y,k,way=1){
    const far=settle(k),a=way*TURN*(1-smooth(k)),c=cos(a)*far,s=sin(a)*far;
    return [x*c-y*s,x*s+y*c];
}
// A damped spring that rests at 0, or at the place step() is told. hit() pushes it; the
// core gathers itself this way before it gives something out.
export function spring(stiffness=95,damping=10.5){
    let x=0,v=0;
    return {
        hit(speed){v+=speed},
        rest(){x=v=0},
        step(dt,to=0){for(let left=min(dt,.1);left>0;left-=.008){const h=min(left,.008);v+=(stiffness*(to-x)-damping*v)*h;x+=v*h}return x}
    };
}
