"""Records Orbit's voice.

Reads every answer from demos/orbit, speaks the ones whose words changed, and
writes voice/*.mp3, levels.mjs (how loud each clip is, 20 times a second) and
cues.mjs (when each sentence starts, and when each thing that belongs to the
answer is named, so the scene can bring it out at that moment).

    python tools/voice.py                 every clip that changed
    python tools/voice.py hello skills    these clips, changed or not

Needs kokoro-onnx, librosa, soundfile, ffmpeg with rubberband, Node.js, and the
model files kokoro-v1.0.onnx and voices-v1.0.bin in the folder KOKORO names.
The voice is a blend of three British voices, set a little lower and finished
like a calm assistant in a small room. It imitates no real person.
"""
import hashlib, json, os, re, subprocess, sys, tempfile, warnings
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

warnings.filterwarnings('ignore')
ROOT = Path(__file__).resolve().parent.parent
ORBIT = ROOT / 'demos/orbit'
MODELS = Path(os.environ.get('KOKORO', '/tmp/tts'))
VOICE = {'bm_george': .6, 'bm_lewis': .22, 'bm_fable': .18}
SPEED, PITCH, GAP = .96, .9, .36
FINISH = ('highpass=f=70,bass=g=2.4:f=125,equalizer=f=380:t=q:w=1:g=-2,equalizer=f=2900:t=q:w=1.1:g=2.4,treble=g=1.8:f=8000,'
          'acompressor=threshold=-21dB:ratio=2.8:attack=7:release=130:makeup=2,aecho=1:0.92:13|23|37:0.06|0.045|0.03,'
          'alimiter=limit=0.92,loudnorm=I=-16:TP=-1.5:LRA=7')
# Names the voice would otherwise read the English way.
SOUNDS = [('wˈalɪd', 'wˈaliːd'), ('pˈəʊstɡəɹ ˌɛskjˌuːˈɛl', 'pˈəʊstɡɹɛs kjˌuːˈɛl'), ('sˈɪkɪtlˈɜːn', 'sˈaɪkɪt lˈɜːn'), ('ˈəʊdʒək', 'ˈəʊdʒɛk'), ('dˈaliːl', 'dalˈiːl'),
          ('dˈɑːɹɪdʒə', 'dˈaɹiʒə'), ('pˌiːdˌiːˈɛf', 'pˌiːdˌiːˈɛfs'), ('ˈɛnsiəz', 'ˈɛnsias'), ('zˈɛlaɪdʒ', 'zɛlˈiːʒ')]

# What to say, and the words at which each piece comes out: the windows of a
# project or of a list, then the labels, then the figures of the briefing.
SCRIPT = """
const {index,overview,greetings,briefing,projects}=await import(process.argv[1]+'/knowledge.mjs');
const {lines}=await import(process.argv[1]+'/expedition.mjs');
const clips={};
const short=i=>projects[i].title.replace(/ AI$/,'');
for(const item of [...index,overview,...greetings,...briefing,...Object.entries(lines).map(([title,answer])=>({title,answer}))]){
    const windows=item.project>=0?['^','~']:(item.list||[]).map(short);
    clips[(item.clip||item.title).toLowerCase().replace(/[^a-z0-9]+/g,'-')]={text:item.answer,pieces:[...windows,...(item.labels||[]).map(mark=>mark.label)],figures:item.figures||[]};
}
process.stdout.write(JSON.stringify(clips));
"""


def script():
    out = subprocess.run(['node', '--input-type=module', '-e', SCRIPT, str(ORBIT)], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def table(path):
    """The object a generated module exports."""
    match = re.search(r'export default (\{.*\});?\s*$', path.read_text(), re.S) if path.exists() else None
    return json.loads(match[1]) if match else {}


class Speaker:
    def __init__(self):
        self.kokoro = Kokoro(str(MODELS / 'kokoro-v1.0.onnx'), str(MODELS / 'voices-v1.0.bin'))
        self.style = sum(self.kokoro.get_voice_style(name) * share for name, share in VOICE.items()).astype(np.float32)

    def sounds(self, text):
        said = self.kokoro.tokenizer.phonemize(text, 'en-gb')
        for heard, meant in SOUNDS:
            said = said.replace(heard, meant)
        return said

    def say(self, text):
        """Speak sentence by sentence. Returns the samples and a clock: the second at which a character of the text is spoken."""
        parts = re.split(r'(?<=[.!?])\s+(?=[A-Z0-9“])', text)
        wave, spans, at = [np.zeros(1440)], [], 0
        for i, part in enumerate(parts):
            samples, rate = self.kokoro.create(self.sounds(part), voice=self.style, speed=SPEED, is_phonemes=True)
            samples, _ = librosa.effects.trim(samples, top_db=44)
            start = sum(map(len, wave)) / rate
            at = text.index(part, at)
            spans.append((at, part, start, len(samples) / rate))
            wave.append(samples)
            if i < len(parts) - 1:
                wave.append(np.zeros(int(rate * (GAP + (.1 if part.endswith('?') else 0)))))

        def clock(char):
            first, part, start, length = next(span for span in reversed(spans) if span[0] <= char)
            before, whole = len(self.sounds(part[:char - first]) if char > first else ''), len(self.sounds(part))
            return start + length * min(1, before / whole)
        return np.concatenate(wave + [np.zeros(int(rate * .35))]), rate, clock, [span[2] for span in spans]


def moments(clip, clock, sentences, length):
    """A second for every piece: where its name is spoken, or its share of the way when it has none."""
    low, pieces, used = clip['text'].lower(), clip['pieces'], 0
    times = []
    for i, piece in enumerate(pieces):
        found = re.search(r'(?<!\w)' + re.escape(piece.lower()), low) if piece not in '^~' else None
        times.append(.15 if piece == '^' else length * .46 if piece == '~' else clock(found.start()) if found else None)
    unnamed = [i for i, time in enumerate(times) if time is None]
    for order, i in enumerate(unnamed):
        times[i] = length * (.12 + .76 * (order + .5) / len(unnamed))
    return [round(max(0, time - .12), 2) for time in times]


def main():
    wanted, clips = sys.argv[1:], script()
    levels, cues, speaker = table(ORBIT / 'levels.mjs'), table(ORBIT / 'cues.mjs'), Speaker()
    recipe = json.dumps([VOICE, SPEED, PITCH, GAP, FINISH])

    def save():
        keep = lambda data: json.dumps({name: data[name] for name in sorted(clips) if name in data}, separators=(',', ':'))
        (ORBIT / 'levels.mjs').write_text('// RMS envelope of each clip in 50 ms frames. Written by tools/voice.py.\nexport default ' + keep(levels) + ';\n')
        (ORBIT / 'cues.mjs').write_text('// When each sentence of a clip starts, and when each piece or figure of its answer is\n// named, in seconds. Written by tools/voice.py.\nexport default ' + keep(cues) + ';\n')
    (ORBIT / 'voice').mkdir(exist_ok=True)
    for name, clip in clips.items():
        # A clip is spoken again when its sounds, its pieces or the voice changed.
        spoken = json.dumps([speaker.sounds(clip['text']), clip], sort_keys=True)
        said, out = hashlib.sha1((recipe + spoken).encode()).hexdigest()[:10], ORBIT / 'voice' / (name + '.mp3')
        if name not in wanted if wanted else cues.get(name, {}).get('said') == said and out.exists():
            continue
        wave, rate, clock, sentences = speaker.say(clip['text'])
        with tempfile.NamedTemporaryFile(suffix='.wav') as raw:
            sf.write(raw.name, wave, rate)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw.name, '-af', f'rubberband=pitch={PITCH}:formant=preserved:pitchq=quality,' + FINISH,
                            '-map_metadata', '-1', '-ar', '24000', '-ac', '1', '-b:a', '56k', str(out)], check=True)
        heard, heard_rate = librosa.load(out, sr=None)
        step = heard_rate // 20
        loud = np.array([np.sqrt(np.mean(heard[i:i + step] ** 2)) for i in range(0, len(heard), step)])
        levels[name] = [int(round(v)) for v in loud / loud.max() * 100]
        length = len(wave) / rate
        cues[name] = {'said': said, 'sentences': [round(max(0, time - .1), 2) for time in sentences]}
        if clip['pieces']:
            cues[name]['pieces'] = moments(clip, clock, sentences, length)
        if clip['figures']:
            cues[name]['figures'] = [round(clock(clip['text'].index(figure)), 2) for figure in clip['figures']]
        # Saved after every clip, so an interrupted run goes on where it stopped.
        save()
        print(f'{name}: {length:.1f} s', flush=True)
    for stale in set(path.stem for path in (ORBIT / 'voice').glob('*.mp3')) - set(clips):
        (ORBIT / 'voice' / (stale + '.mp3')).unlink()
        print('removed', stale)
    save()


if __name__ == '__main__':
    main()
