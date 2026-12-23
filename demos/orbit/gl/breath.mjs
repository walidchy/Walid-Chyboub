// Orbit breathes. One slow rhythm, built from three incommensurate periods
// between 4 and 7 seconds so it never repeats exactly, drives six channels
// with offset phases: the core's scale leads, then its rim, the particle
// density, the atmosphere, the fibres and the rings' speed follow. Each
// channel is in [-1, 1]; layers choose their own small amplitude, and the
// core's scale stays within one percent either way.
const TAU=Math.PI*2;
const PERIODS=[5.4,6.9,4.3],WEIGHTS=[.5,.35,.15];
const CHANNELS=['scale','rim','density','atmosphere','fiber','ring'];

export function makeBreath(){
    const breath={scale:0,rim:0,density:0,atmosphere:0,fiber:0,ring:0,depth:1};
    return {
        update(view){
            // Reduced motion keeps the breath but makes it shallow.
            breath.depth=view.calm?.35:1;
            CHANNELS.forEach((name,k)=>{
                let v=0;
                for(let i=0;i<3;i++)v+=WEIGHTS[i]*Math.sin(view.t*TAU/PERIODS[i]+k*.55+i*1.7);
                breath[name]=v*breath.depth;
            });
            view.breath=breath;
        }
    };
}
