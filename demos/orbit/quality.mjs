// Orbit's quality tiers for the WebGL scene, chosen from the device and then
// adjusted from measured frame times, with hysteresis so the scene never
// flickers between tiers. Each tier sets the particle budgets, line counts,
// render scale and bloom (see the layers in gl/ and gl/post.mjs).
//
// Start: software renderers begin low; phones begin medium (low with little
// memory); integrated GPUs begin medium; others begin high.
// Down: about 2.5 seconds of frames slower than the budget (51 fps on
// desktops, 42 on phones) steps down one tier.
// Up: 8 seconds of comfortable headroom steps up one tier, at most once every
// 20 seconds, and never back to a tier that has failed twice.
// Floor: if even the low tier cannot keep its budget, frames are paced at
// 30 fps so motion stays even instead of stuttering.
export const TIERS=['low','medium','high'];

export function describeDevice(gl){
    let gpu='';
    try{
        const info=gl?.getExtension('WEBGL_debug_renderer_info');
        gpu=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER)||'');
    }catch{}
    const coarse=matchMedia('(pointer: coarse)').matches;
    const mobile=navigator.userAgentData?.mobile??(coarse&&Math.min(screen.width,screen.height)<900);
    return {gpu,mobile,memory:navigator.deviceMemory||0,
        software:/swiftshader|llvmpipe|softpipe|basic render|software/i.test(gpu)};
}

export function startTier({gpu,mobile,memory,software}){
    if(software)return 'low';
    if(mobile)return memory&&memory<=3?'low':'medium';
    if(/intel|uhd|iris|mali|adreno|powervr|videocore/i.test(gpu))return 'medium';
    return 'high';
}

export function makeGovernor(start,{mobile=false,fixed=false}={}){
    let tier=start,average=1000/60,slow=0,easy=0,lastUp=-Infinity,clock=0;
    const recent=Array(5).fill(1000/60);
    let cap30=false,cappedAt=0,probe=20000;
    const failures={low:0,medium:0,high:0};
    const budget=mobile?24:19.5,comfort=mobile?18:17.4;
    return {
        get tier(){return tier},
        get cap30(){return cap30},
        // One frame interval in milliseconds; returns the new tier when it changes.
        frame(ms){
            // Hidden tabs and long pauses are not frames.
            if(fixed||!(ms>0)||ms>250)return null;
            clock+=ms;
            // While paced at 30 fps headroom cannot be measured, so after a
            // while try full rate again; each failed probe waits twice as long.
            if(cap30){
                if(clock-cappedAt>probe){cap30=false;average=1000/60;slow=0;probe=Math.min(probe*2,160000)}
                return null;
            }
            // The middle one of the last five frames counts. A single long frame is another
            // program or a picture being decoded, and says nothing about this screen.
            recent.push(ms);recent.shift();
            average+=([...recent].sort((a,b)=>a-b)[2]-average)*.06;
            if(average>budget){slow+=ms;easy=0}
            else{slow=Math.max(0,slow-ms*.5);easy=average<comfort?easy+ms:0}
            if(slow>2500){
                slow=0;
                const i=TIERS.indexOf(tier);
                average=1000/60;
                if(i>0){failures[tier]++;tier=TIERS[i-1];return tier}
                // Already at the floor: pace evenly at 30 fps.
                cap30=true;cappedAt=clock;
                return null;
            }
            if(easy>8000&&clock-lastUp>20000){
                easy=0;
                const i=TIERS.indexOf(tier),next=TIERS[i+1];
                if(next&&failures[next]<2){lastUp=clock;tier=next;return tier}
            }
            return null;
        }
    };
}
