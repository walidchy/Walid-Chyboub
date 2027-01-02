"""Records Orbit's voice.

Reads every answer from demos/orbit, speaks the ones whose words changed, and
writes voice/*.mp3, levels.mjs (how loud each clip is, 20 times a second) and
cues.mjs (when each sentence starts, and when each thing that belongs to the
answer is named, so the scene can bring it out at that moment). The small
recordings that answers worked out on the spot are put together from go to
voice/bits (demos/orbit/bits.mjs says which, and in which sentence).

    python tools/voice.py                 every clip that changed
    python tools/voice.py hello skills    these clips, changed or not
    python tools/voice.py --bits          the small recordings, all of them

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
          ('dˈɑːɹɪdʒə', 'dˈaɹiʒə'), ('wˈɑːɹ ɐlˈeɪkəm azsˈalam', 'wɐ ɐlˈeɪkʊm əs sɐlˈɑːm'), ('θɹˈiː.dʒˌeɪˈɛs', 'θɹˈiː dʒˌeɪˈɛs'), ('pˌiːdˌiːˈɛf', 'pˌiːdˌiːˈɛfs'), ('ˈɛnsiəz', 'ˈɛnsias'), ('zˈɛlaɪdʒ', 'zɛlˈiːʒ'),
          ('ˈasəz', 'asˈaːs')]

# Sounds that end without a breath of noise.
SOFT = 'nmŋliəuɔɑʊɪaeɛɒɐɜːoʌɹjw'

# What to say, and the words at which each piece comes out: the windows of a
# project or of a list, then the labels, then the figures of the briefing.
SCRIPT = """
const {index,overview,greetings,briefing,projects}=await import(process.argv[1]+'/knowledge.mjs');
const {lines}=await import(process.argv[1]+'/expedition.mjs');
const clips={};
const short=i=>projects[i].title.replace(/ AI$/,'');
for(const item of [...index,overview,...greetings,...briefing,...Object.entries(lines).map(([title,answer])=>({title,answer}))]){
    const windows=item.project>=0?['^','~']:(item.list||[]).map(short);
    clips[(item.clip||item.title).toLowerCase().replace(/[^a-z0-9]+/g,'-')]={text:item.answer,pieces:[...windows,...(item.labels||[]).map(mark=>mark.label)],figures:item.figures||[],...(item.gap&&{gap:item.gap})};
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


def clean(wave, rate, sounds):
    """The model sometimes ends a short sentence with a hiss: "nine" comes out as "nines", and "eight" as "eights".
    After a soft sound it goes, and after a hard one no more than a breath of it stays."""
    said = sounds.rstrip(' .!?,;:”')
    soft, hard = said[-1:] in SOFT, said[-1:] in 'tkp' and said[-2:-1] not in 'sʃfk'
    if not (soft or hard):
        return wave
    hop, count = rate // 100, len(wave) // (rate // 100)
    frames = wave[:count * hop].reshape(count, hop)
    level = 20 * np.log10(np.maximum(np.sqrt((frames ** 2).mean(1)), 1e-7))
    power, pitch = np.abs(np.fft.rfft(frames * np.hanning(hop), axis=1)) ** 2, np.fft.rfftfreq(hop, 1 / rate)
    bright = (power * pitch).sum(1) / np.maximum(power.sum(1), 1e-12)
    # After the last moment that is still voiced there should be nothing left but silence.
    voiced = np.flatnonzero((bright < 1700) & (level > level.max() - 20))
    last = voiced[-1] + 1 if len(voiced) else count
    noise = last + np.flatnonzero((bright[last:] > 2600) & (level[last:] > level.max() - 40))
    if len(noise) < (3 if soft else 12):
        return wave
    end, fade = (last, 2) if soft else (noise[0] + 9, 4)
    kept = wave[:end * hop].copy()
    kept[-hop * fade:] *= np.linspace(1, 0, hop * fade)
    return np.concatenate([kept, np.zeros(hop * 3)])


class Speaker:
    def __init__(self):
        self.kokoro = Kokoro(str(MODELS / 'kokoro-v1.0.onnx'), str(MODELS / 'voices-v1.0.bin'))
        self.style = sum(self.kokoro.get_voice_style(name) * share for name, share in VOICE.items()).astype(np.float32)

    def sounds(self, text):
        said = self.kokoro.tokenizer.phonemize(text, 'en-gb')
        for heard, meant in SOUNDS:
            said = said.replace(heard, meant)
        return said

    def say(self, text, gap=GAP):
        """Speak sentence by sentence, with so many seconds between them. Returns the samples and a clock: the second at which a character of the text is spoken."""
        parts = re.split(r'(?<=[.!?])\s+(?=[A-Z0-9“])', text)
        wave, spans, at = [np.zeros(1440)], [], 0
        for i, part in enumerate(parts):
            samples, rate = self.kokoro.create(self.sounds(part), voice=self.style, speed=SPEED, is_phonemes=True)
            samples, _ = librosa.effects.trim(clean(samples, rate, self.sounds(part)), top_db=44)
            start = sum(map(len, wave)) / rate
            at = text.index(part, at)
            spans.append((at, part, start, len(samples) / rate))
            wave.append(samples)
            if i < len(parts) - 1:
                wave.append(np.zeros(int(rate * (gap + (.1 if part.endswith('?') else 0)))))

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


TAKES = "process.stdout.write(JSON.stringify((await import(process.argv[1]+'/bits.mjs')).takes))"
# The finish for many short recordings: one level for all of them, measured first, instead of one that follows each.
LEVEL = 'loudnorm=I=-16:TP=-1.5:LRA=7'


def breath(wave, rate, near):
    """Where the voice pauses around a time: the start and end of the longest silence, in samples. None if it only runs on.
    The moment inside "fifty" where the mouth is closed is a silence too, but a short one."""
    hop = rate // 200
    loud = np.array([np.sqrt(np.mean(wave[i:i + 2 * hop] ** 2)) for i in range(0, len(wave) - hop, hop)])
    quiet, best, k = loud < loud.max() * .012, None, 1
    while k < len(quiet) - 1:
        if quiet[k]:
            end = k
            while end < len(quiet) and quiet[end]:
                end += 1
            if near - .5 < (k + end) / 2 * hop / rate < near + .3 and end < len(quiet) and end - k > (best[1] - best[0] if best else 8):
                best = (k, end)
            k = end
        k += 1
    return best and (best[0] * hop, best[1] * hop + hop)


def cut(speaker, before, said, after):
    """The middle of a sentence as it is spoken there. Where the voice makes no pause at a comma it is asked for one."""
    for mark in (',', ':', '...', '. '):
        lead, middle = (part[:-1] + mark if part[-1:] in ',:' and part and (part is not said or after) and mark != ',' else part for part in (before, said))
        text = ' '.join(filter(None, [lead, middle, after]))
        wave, rate = speaker.kokoro.create(speaker.sounds(text), voice=speaker.style, speed=SPEED, is_phonemes=True)
        wave, _ = librosa.effects.trim(wave, top_db=54)
        share = lambda part: len(speaker.sounds(part)) / len(speaker.sounds(text)) * len(wave) / rate
        first, last = breath(wave, rate, share(lead)) if before else (0, 0), breath(wave, rate, share(' '.join(filter(None, [lead, middle])))) if after else (len(wave), 0)
        if first and last and first[1] < last[0]:
            # A little of the silence is kept: "fifty" and "six" begin almost without a sound.
            piece = wave[max(0, first[1] - int(rate * .04)):last[0] + int(rate * .04)]
            return clean(piece, rate, speaker.sounds(said)), rate, mark
    # It cannot be parted from its neighbours, so it is spoken by itself.
    wave, rate = speaker.kokoro.create(speaker.sounds(said), voice=speaker.style, speed=SPEED, is_phonemes=True)
    return clean(librosa.effects.trim(wave, top_db=54)[0], rate, speaker.sounds(said)), rate, 'alone'


def bits(speaker, wanted):
    """The small recordings. Each is spoken inside its sentence and cut out where the voice pauses; all are finished together."""
    out = subprocess.run(['node', '--input-type=module', '-e', TAKES, str(ORBIT)], capture_output=True, text=True, check=True)
    takes, folder = json.loads(out.stdout), ORBIT / 'voice/bits'
    folder.mkdir(parents=True, exist_ok=True)
    chosen = [take for take in takes if not wanted or take['name'] in wanted]
    waves, places, at, rate = [np.zeros(24000)], [], 24000, 24000
    for take in chosen:
        piece, rate, mark = cut(speaker, take['before'], take['said'], take['after'])
        # Soft edges, so that no cut is heard.
        edge = min(len(piece) // 4, int(rate * .006))
        piece = piece.copy()
        piece[:edge] *= np.linspace(0, 1, edge)
        piece[-edge:] *= np.linspace(1, 0, edge)
        places.append((take['name'], at, len(piece)))
        waves += [piece, np.zeros(int(rate * .6))]
        at += len(piece) + int(rate * .6)
        print(f"{take['name']}: {len(piece) / rate:.2f} s{'' if mark == ',' else ' ' + mark}", flush=True)
    with tempfile.TemporaryDirectory() as room:
        raw, done = room + '/raw.wav', room + '/done.wav'
        sf.write(raw, np.concatenate(waves), rate)
        shape = f'rubberband=pitch={PITCH}:formant=preserved:pitchq=quality,' + FINISH.rsplit(',', 1)[0]
        heard = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', shape + ',' + LEVEL + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
        level = json.loads(heard[heard.rindex('{'):heard.rindex('}') + 1])
        measured = ':'.join(f'measured_{key}={level["input_" + name]}' for key, name in (('I', 'i'), ('TP', 'tp'), ('LRA', 'lra'), ('thresh', 'thresh')))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', f'{shape},{LEVEL}:{measured}:linear=true', '-ar', '24000', '-ac', '1', done], check=True)
        finished, _ = sf.read(done)
        for name, start, length in places:
            sf.write(room + '/piece.wav', finished[max(0, start - 480):start + length + 1200], 24000)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', room + '/piece.wav', '-map_metadata', '-1', '-ar', '24000', '-ac', '1', '-b:a', '56k', str(folder / (name + '.mp3'))], check=True)
    for stale in set(path.stem for path in folder.glob('*.mp3')) - set(take['name'] for take in takes):
        (folder / (stale + '.mp3')).unlink()
        print('removed', stale)
    print(len(chosen), 'small recordings', flush=True)


def main():
    if '--bits' in sys.argv:
        return bits(Speaker(), set(sys.argv[1:]) - {'--bits'})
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
        wave, rate, clock, sentences = speaker.say(clip['text'], clip.get('gap', GAP))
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
