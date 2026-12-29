// Orbit's states. The guide reports what Orbit is doing (standby, listening,
// thinking, speaking or error); the director adds the states only the scene
// knows: initializing until the entrance completes, focusing while the view
// turns to a topic, and closing on the way out. One state is current, but
// every state also has a weight that eases toward 1 while it is current and
// back to 0 after, at its own pace, so the scene blends between states
// instead of switching, and no clock is ever reset by a change of state.
export const STATES=['initializing','idle','listening','thinking','speaking','focusing','asleep','error','closing'];
export const LABELS={initializing:'INITIALIZING',idle:'STANDBY',listening:'LISTENING',thinking:'THINKING',
    speaking:'SPEAKING',focusing:'FOCUSING',asleep:'ASLEEP',error:'ERROR',closing:'CLOSING'};
// How quickly each state's weight follows (per second).
const RATE={initializing:3,idle:3,listening:6,thinking:6,speaking:5,focusing:4,asleep:2,error:5,closing:4};
// The guide's states.
const FROM={standby:'idle',listening:'listening',thinking:'thinking',speaking:'speaking',error:'error'};

export function makeDirector(){
    let state='initializing',base='idle',booted=false,closing=false,asleep=false,focusUntil=0;
    const weights=Object.fromEntries(STATES.map(s=>[s,s==='initializing'?1:0]));
    const listeners=new Set();
    function resolve(now=performance.now()){
        // Closing wins, then the entrance, then sleep and a focus move while otherwise idle.
        const next=closing?'closing':!booted&&base==='idle'?'initializing':asleep&&base==='idle'?'asleep':base==='idle'&&now<focusUntil?'focusing':base;
        if(next===state)return;
        const previous=state;
        state=next;
        for(const listener of listeners)listener(state,previous);
    }
    return {
        weights,
        get state(){return state},
        get label(){return LABELS[state]},
        listen(listener){listeners.add(listener);return()=>listeners.delete(listener)},
        // The guide's state: standby, listening, thinking, speaking or error.
        report(coarse){base=FROM[coarse]||'idle';resolve()},
        booted(){booted=true;resolve()},
        get ready(){return booted},
        focus(ms=1000){focusUntil=performance.now()+ms;resolve()},
        rest(value){asleep=value;resolve()},
        // Opened again after a self-destruction, it starts as on the way in.
        close(value=true){closing=value;if(!value)booted=false;resolve()},
        // Ease every weight; dt 0 snaps them (paused or reduced motion).
        step(dt){
            resolve();
            for(const key of STATES){
                const target=key===state?1:0;
                weights[key]+=(target-weights[key])*(dt?1-Math.exp(-dt*RATE[key]):1);
            }
        }
    };
}
