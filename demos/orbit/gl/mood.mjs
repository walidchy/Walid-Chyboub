// The state tint the core's rings and atmosphere take: the strongest of
// listening, thinking and error, weighted by how far it has blended in.
// An error's first moment flares coral and fades over about a second, even
// while the tint of the state before it (often thinking) is still easing out.
export const ALARM_FADE=3.2;

export function alarmFlare(fx,t){
    return fx.alarm>=0&&t>=fx.alarm?Math.exp(-(t-fx.alarm)*ALARM_FADE):0;
}

export function moodTint(fx,t){
    const flare=alarmFlare(fx,t);
    let key='listening';
    for(const k of ['thinking','error'])if(fx.mood[k]>fx.mood[key])key=k;
    let weight=Math.min(1,fx.mood[key]);
    if(flare>.05&&flare>=weight){key='error';weight=Math.min(1,flare+fx.mood.error)}
    return {key,weight,flare};
}
