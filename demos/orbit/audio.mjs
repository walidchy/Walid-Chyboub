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

// A reader for the clip, or null when the graph is not running yet.
export function analyse(player){
    if(!ctx||ctx.state!=='running')return null;
    try{
        const source=ctx.createMediaElementSource(player);
        const analyser=ctx.createAnalyser();
        analyser.fftSize=512;
        analyser.smoothingTimeConstant=.55;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        const freq=new Uint8Array(analyser.frequencyBinCount);
        const time=new Float32Array(analyser.fftSize);
        const hz=ctx.sampleRate/analyser.fftSize;
        // Voice bands: body (80–300 Hz), vowels (300–2000 Hz), consonants (2–6 kHz).
        const span=(from,to)=>[Math.max(1,Math.round(from/hz)),Math.round(to/hz)];
        const ranges=[span(80,300),span(300,2000),span(2000,6000)];
        const bands=new Float32Array(3);
        let stamp=-1,level=0;
        function read(){
            const now=performance.now();
            if(now===stamp)return;
            stamp=now;
            analyser.getByteFrequencyData(freq);
            analyser.getFloatTimeDomainData(time);
            ranges.forEach(([a,b],i)=>{
                let sum=0;
                for(let k=a;k<=b&&k<freq.length;k++)sum+=freq[k];
                bands[i]=Math.min(1,sum/((b-a+1)*255)*1.6);
            });
            let peak=0;
            for(let k=0;k<time.length;k++)peak=Math.max(peak,Math.abs(time[k]));
            level=Math.min(1,peak*1.5);
        }
        return {
            level(){read();return player.paused?0:level},
            bands(){read();return bands},
            wave(){read();return time},
            close(){try{source.disconnect();analyser.disconnect()}catch{}}
        };
    }catch{return null}
}

export function dispose(){
    if(ctx && ctx.state!=='closed')ctx.close().catch(()=>{});
    ctx=null;
}
