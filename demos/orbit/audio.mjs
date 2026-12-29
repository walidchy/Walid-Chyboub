// Live analysis of Orbit's own voice. A clip routed through an analyser gives
// its real loudness, three frequency bands and its waveform, frame by frame.
// Browsers only run audio graphs after a gesture, so until then (for example
// the greeting that opens AI Mode) the caller falls back to the clip's
// measured loudness envelope.
let ctx=null;
const AudioContext=window.AudioContext||window.webkitAudioContext;

// Start the audio graph on the first gesture so later replies can be analysed.
export function prime(){
    if(!AudioContext)return;
    try{
        ctx||=new AudioContext();
        if(ctx.state!=='running')ctx.resume().catch(()=>{});
    }catch{ctx=null}
}

// Voice bands: low (60-250 Hz, the body of the voice), mid (250-2000 Hz,
// vowels) and high (2000-8000 Hz, consonants). Each band's mean level is
// mapped from a floor and a span measured on Orbit's own recordings, so
// pauses read as zero and speech spans roughly 0.15 to 0.95. The scene adds
// attack and release; the analyser itself barely smooths.
const BANDS=[[60,250,.35,.55],[250,2000,.05,.58],[2000,8000,.02,.5]];
export function bandReader(analyser,sampleRate){
    analyser.fftSize=1024;
    analyser.smoothingTimeConstant=.2;
    analyser.minDecibels=-85;
    analyser.maxDecibels=-25;
    const freq=new Uint8Array(analyser.frequencyBinCount);
    const time=new Float32Array(analyser.fftSize);
    const hz=sampleRate/analyser.fftSize;
    const ranges=BANDS.map(([from,to,floor,span])=>[Math.max(1,Math.round(from/hz)),Math.min(freq.length-1,Math.round(to/hz)),floor,span]);
    const bands=new Float32Array(3);
    let stamp=-1,level=0;
    function read(){
        const now=performance.now();
        if(now===stamp)return;
        stamp=now;
        analyser.getByteFrequencyData(freq);
        analyser.getFloatTimeDomainData(time);
        ranges.forEach(([a,b,floor,span],i)=>{
            let sum=0;
            for(let k=a;k<=b;k++)sum+=freq[k];
            bands[i]=Math.min(1,Math.max(0,(sum/((b-a+1)*255)-floor)/span));
        });
        // Loudness from the RMS of the waveform, mapped the same way.
        let energy=0;
        for(let k=0;k<time.length;k++)energy+=time[k]*time[k];
        level=Math.min(1,Math.max(0,(Math.sqrt(energy/time.length)-.01)/.15));
    }
    return {
        level(){read();return level},
        bands(){read();return bands},
        wave(){read();return time},
        spectrum(){read();return freq}
    };
}

// A reader for the clip, or null when the graph is not running yet. loudness 1 is how the
// clip was recorded; above that a limiter keeps the louder voice from breaking up.
export function analyse(player,loudness=1){
    if(!ctx||ctx.state!=='running')return null;
    try{
        const source=ctx.createMediaElementSource(player);
        const analyser=ctx.createAnalyser();
        source.connect(analyser);
        const out=[analyser];
        if(loudness!==1){const gain=ctx.createGain();gain.gain.value=loudness;out.push(gain)}
        if(loudness>1){
            const limit=ctx.createDynamicsCompressor();
            limit.threshold.value=-5;limit.knee.value=3;limit.ratio.value=20;limit.attack.value=.002;limit.release.value=.1;
            out.push(limit);
        }
        [...out,ctx.destination].reduce((from,to)=>from.connect(to));
        const reader=bandReader(analyser,ctx.sampleRate);
        return {
            level(){return player.paused?0:reader.level()},
            bands:reader.bands,
            wave:reader.wave,
            spectrum:reader.spectrum,
            close(){try{source.disconnect();for(const node of out)node.disconnect()}catch{}}
        };
    }catch{return null}
}

export function dispose(){
    if(ctx && ctx.state!=='closed')ctx.close().catch(()=>{});
    ctx=null;
}
