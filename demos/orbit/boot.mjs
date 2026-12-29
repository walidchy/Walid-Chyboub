// Orbit's entrance, in six phases (milliseconds of a first visit):
//   darkness        0-300   deep space fades in from black
//   attraction    300-900   streaks of light fall in on a spiral, faster and faster
//   ignition      900-1500  the heart lights, and its lines shoot out of it on both sides
//   expansion    1500-2200  the lines close into a field and the rings draw themselves
//   interface    2200-2800  the HUD settles into place
//   consciousness 2800-3500 the network wakes and Orbit greets the visitor
// The timeline starts with the first rendered frame, so it is never spent on
// a canvas that is still compiling, and a frame advances it by at most 100 ms,
// so the long first frames after compiling cannot skip a phase. The HUD does
// not wait for it: it appears at the interface phase or three seconds after
// AI Mode opens, whichever is first. A key or a tap plays the rest of the
// entrance quickly. A repeat visit in the same session, or a wait of more
// than 1.2 seconds for the scene, plays it at a little under half the time.
// hold, for development and tests, stops the entrance at one moment.
export const PHASES=[['darkness',0,300],['attraction',300,900],['ignition',900,1500],
    ['expansion',1500,2200],['interface',2200,2800],['consciousness',2800,3500]];
export const END=3500;
const ORDER=[...PHASES.map(([name])=>name),'awake'],AWAKE_INDEX=ORDER.indexOf('consciousness');
const HUD=2200,HUD_CAP=3000,PATIENCE=1200,BRISK=.46,SKIP=8,LONGEST=100;

export function makeBoot({repeat=false,clock=()=>performance.now(),hold=null}={}){
    const start=clock();
    let scale=repeat?BRISK:1,rate=1;
    let elapsed=0,wall=0,waiting=true,phase='darkness',hud=false,awake=false;
    const listeners=new Set();
    const smooth=(from,to)=>{const x=(elapsed-from)/(to-from);return x<=0?0:x>=1?1:x*x*(3-2*x)};
    // What each part of the scene shows, from 0 to 1, and the ignition flash.
    // fall and grown run at an even pace: the core's shaders shape them.
    const values={space:0,gather:0,fall:0,grown:0,grow:0,reach:0,appear:0,aware:0,flash:0};
    const even=(from,to)=>Math.min(1,Math.max(0,(elapsed-from)/(to-from)));
    function compute(){
        values.space=smooth(0,600);
        values.gather=smooth(300,1100);
        values.fall=even(180,1010);
        values.grown=even(990,2450);
        values.grow=smooth(900,1500);
        values.reach=smooth(1500,2200);
        values.appear=smooth(1700,2500);
        values.aware=smooth(PHASES[AWAKE_INDEX][1],END);
        // A quick rise as the core ignites, then a slower fall.
        const f=(elapsed-990)/500;
        values.flash=f<=0||f>=1?0:Math.min(1,f*9)*(1-f)**2;
    }
    function emit(name){for(const listener of [...listeners])listener(name)}
    // Every phase is announced once and in order, even when a long frame or
    // a skip passes several at once.
    function advance(){
        compute();
        if(!hud&&(elapsed>=HUD||wall>=HUD_CAP&&hold===null)){hud=true;emit('hud')}
        const target=elapsed>=END?ORDER.length-1:PHASES.findLastIndex(([,from])=>elapsed>=from);
        for(let i=ORDER.indexOf(phase)+1;i<=target;i++){
            phase=ORDER[i];
            if(i>=AWAKE_INDEX)awake=true;
            emit(phase);
        }
    }
    return {
        values,
        get phase(){return phase},
        get elapsed(){return elapsed},
        get hud(){return hud},
        get awake(){return awake},
        get repeat(){return repeat},
        get brisk(){return scale<1},
        on(listener){listeners.add(listener);return()=>listeners.delete(listener)},
        // The scene can render: the timeline may start.
        ready(){
            if(!waiting)return;
            waiting=false;
            if(clock()-start>PATIENCE)scale=Math.min(scale,BRISK);
            if(hold!==null){elapsed=Math.min(END,Math.max(0,hold));advance()}
        },
        // Play the rest of the entrance quickly.
        skip(){if(phase!=='awake')rate=SKIP},
        // Play it once more, from the dark. The interface is there already.
        replay(){
            if(phase!=='awake'||hold!==null)return;
            phase='darkness';elapsed=150;rate=1;scale=.8;hud=true;compute();emit(phase);
        },
        // Jump to the end, for reduced motion and pausing.
        finish(){
            if(phase==='awake')return;
            waiting=false;elapsed=END;wall=Math.max(wall,HUD_CAP);
            advance();
        },
        // Advance by a frame's time in milliseconds.
        step(ms){
            if(phase==='awake')return;
            wall=clock()-start;
            if(!waiting&&hold===null)elapsed=Math.min(END,elapsed+Math.min(ms,LONGEST)*rate/scale);
            advance();
        }
    };
}
