// A quiet, user-initiated soundtrack. No samples or network requests.
(() => {
    const toggle = document.querySelector('#sound');
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;
    const chords = [
        [55, 82.41, 110, 164.81, 246.94],
        [65.41, 98, 130.81, 164.81, 220],
        [49, 73.42, 98, 146.83, 220],
        [43.65, 65.41, 110, 164.81, 261.63],
        [55, 82.41, 130.81, 196, 246.94],
        [65.41, 98, 130.81, 164.81, 293.66],
        [43.65, 87.31, 130.81, 174.61, 220]
    ];
    let audio, master, echo, stopTimer, enabled = false, scene = 0;
    const layers = [];

    function build() {
        audio = new AudioEngine();
        master = audio.createGain();
        master.gain.value = 0;
        master.connect(audio.destination);
        echo = audio.createDelay();
        echo.delayTime.value = .36;
        const decay = audio.createGain();
        decay.gain.value = .39;
        echo.connect(decay);
        decay.connect(echo);
        decay.connect(master);
        chords[scene].forEach((pitch,i) => {
            const voice = audio.createOscillator();
            const level = audio.createGain();
            const drift = audio.createOscillator();
            const depth = audio.createGain();
            voice.frequency.value = pitch;
            level.gain.value = .045/(1+i*.42);
            drift.frequency.value = .061+i*.018;
            depth.gain.value = .0038;
            drift.connect(depth).connect(level.gain);
            voice.connect(level).connect(master);
            drift.start();
            voice.start();
            layers.push(voice);
        });
    }

    function chime(frequency) {
        const now = audio.currentTime;
        const note = audio.createOscillator();
        const env = audio.createGain();
        note.frequency.value = frequency;
        env.gain.setValueAtTime(0,now);
        env.gain.linearRampToValueAtTime(.019,now+.055);
        env.gain.exponentialRampToValueAtTime(.0001,now+1.8);
        note.connect(env).connect(master);
        env.connect(echo);
        note.start();
        note.stop(now+2);
    }

    function tune() {
        layers.forEach((voice,i) => {
            voice.frequency.setTargetAtTime(chords[scene][i], audio.currentTime, .26);
        });
    }

    function update() {
        clearTimeout(stopTimer);
        if (enabled && !document.hidden) {
            audio.resume();
            tune();
            master.gain.setTargetAtTime(.83, audio.currentTime, .26);
        } else {
            master.gain.setTargetAtTime(0, audio.currentTime, .04);
            stopTimer = setTimeout(() => audio.suspend(), 280);
        }
    }

    toggle.hidden = false;
    toggle.onclick = () => {
        if (!audio) build();
        enabled = !enabled;
        toggle.setAttribute('aria-pressed', String(enabled));
        toggle.querySelector('.sound-label').textContent = enabled ? 'Sound on' : 'Sound off';
        update();
        if (enabled) chime(chords[scene][4]*2);
    };

    document.addEventListener('visibilitychange', () => { if (audio) update(); });
    const tones = [220,246.94,293.66,329.63,392,440,493.88,587.33,659.25,783.99];
    let lastNote = 0;
    document.addEventListener('orbit:planet', ({ detail }) => {
        if (!enabled || document.hidden || audio.currentTime-lastNote<.09) return;
        lastNote = audio.currentTime;
        chime(tones[detail % tones.length]);
    });
    document.addEventListener('orbit:jump', () => {
        if (!enabled || document.hidden) return;
        const now = audio.currentTime;
        const sweep = audio.createOscillator();
        const env = audio.createGain();
        sweep.frequency.setValueAtTime(82.41,now);
        sweep.frequency.exponentialRampToValueAtTime(329.63,now+.62);
        env.gain.setValueAtTime(0,now);
        env.gain.linearRampToValueAtTime(.022,now+.41);
        env.gain.exponentialRampToValueAtTime(.0001,now+.85);
        sweep.connect(env).connect(master);
        env.connect(echo);
        sweep.start();
        sweep.stop(now+.9);
    });

    let settle;
    document.addEventListener('orbit:change', event => {
        scene = event.detail;
        clearTimeout(settle);
        if (!enabled) return;
        tune();
        settle = setTimeout(() => {
            if (enabled && !document.hidden) chime(chords[scene][3]*2);
        }, 360);
    });
})();
