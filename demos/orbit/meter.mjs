// Mirror microphone amplitude only during a user-initiated recognition session.
// The level drives the waveform under the console; the bands (60-250 Hz,
// 250-2000 Hz, 2000-8000 Hz, as for Orbit's voice) let the scene listen.
// With reduced motion the microphone is measured all the same, since hearing
// the visitor is not an animation; only the moving trace is left out.
import {bandReader} from './audio.mjs';
export async function meter(stream,signal,calm=()=>false) {
    const surface=document.getElementById('wave');
    const audio=new AudioContext();
    const source=audio.createMediaStreamSource(stream);
    const analyser=audio.createAnalyser();
    source.connect(analyser);
    const reader=bandReader(analyser,audio.sampleRate);
    const samples=new Uint8Array(analyser.fftSize);
    const pen=surface.getContext('2d');
    let frame;
    function draw(){
        analyser.getByteTimeDomainData(samples);
        let peak=0;
        for(const v of samples)peak=Math.max(peak,Math.abs(v-128));
        signal(Math.min(1,peak/58),reader.bands(),reader.spectrum());
        frame=requestAnimationFrame(draw);
        if(surface.hidden!==calm())surface.hidden=calm();
        if(surface.hidden)return;
        pen.clearRect(0,0,320,48);
        pen.strokeStyle='#96bef5';
        pen.lineWidth=2;
        pen.beginPath();
        // Every fourth sample is plenty for a 160 px trace.
        for(let i=0;i<samples.length;i+=4)pen.lineTo(i*320/(samples.length-1),24+(samples[i]-128)*.65);
        pen.stroke();
    }
    draw();
    return ()=>{
        cancelAnimationFrame(frame);
        surface.hidden=true;
        source.disconnect();
        audio.close();
    };
}
