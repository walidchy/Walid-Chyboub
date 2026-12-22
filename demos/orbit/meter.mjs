// Mirror microphone amplitude only during a user-initiated recognition session.
export async function meter(stream,signal) {
    const surface=document.getElementById('wave');
    const audio=new AudioContext();
    const source=audio.createMediaStreamSource(stream);
    const analyser=audio.createAnalyser();
    source.connect(analyser);
    analyser.fftSize=256;
    const samples=new Uint8Array(analyser.fftSize);
    const pen=surface.getContext('2d');
    let frame;
    function draw(){
        analyser.getByteTimeDomainData(samples);
        signal(Math.min(1, Math.max(...samples.map(v=>Math.abs(v-128)))/58));
        pen.clearRect(0,0,320,48);
        pen.strokeStyle='#8cecff';
        pen.lineWidth=2;
        pen.beginPath();
        samples.forEach((v,i)=>pen.lineTo(i*320/255,24+(v-128)*.65));
        pen.stroke();
        frame=requestAnimationFrame(draw);
    }
    surface.hidden=false;
    draw();
    return ()=>{
        cancelAnimationFrame(frame);
        surface.hidden=true;
        source.disconnect();
        audio.close();
    };
}
