"""音楽を作り、ナレーションと合わせて動画に入れる。音はすべてこの中で合成する（外部の音源は使わない）。
使い方: python3 concept/mix.py   … out/work/concept/{video.mp4,voice.wav,timings.json} → out/videos/01_コンセプト.mp4"""
import json, os, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'out'); W = os.path.join(OUT, 'work', 'concept'); SR = 48000
T = json.load(open(os.path.join(W, 'timings.json'))); S = {s['id']: s for s in T['scenes']}; total = T['total']
n = int(total * SR); t = np.arange(n) / SR; rng = np.random.default_rng(3)
BPM = 96; beat = 60 / BPM
hz = lambda semi: 220 * 2 ** (semi / 12)
filt = lambda x, f, kind: sosfilt(butter(2, f, kind, fs=SR, output='sos'), x, axis=0)

def add(buf, at, x, gain=1.0, pan=0.5):
    i = int(at * SR)
    if i >= n or i < 0: return
    x = x[: n - i]; buf[i:i + len(x), 0] += gain * np.cos(pan * np.pi / 2) * 1.41 * x; buf[i:i + len(x), 1] += gain * np.sin(pan * np.pi / 2) * 1.41 * x

start = S['s3']['start'] + 2.0      # 情報がまとまる瞬間から、拍が入る
end = S['s11']['start']            # 「〜人に」で拍を止め、締めの言葉でもう一度鳴らす
last = S['s12']['start'] + .5
pad, pulse, low, fx = (np.zeros((n, 2)) for _ in range(4))

# 和音: Dm9 – B♭maj7 – F – C（A=0 からの半音）。前半は1つの和音で待つ
chords = [[-19, -7, -4, 0, 5], [-23, -11, -4, 0, 5], [-16, -4, 0, 3, 8], [-21, -9, -2, 3, 7]]
bar = beat * 8
at, k = start - bar * np.ceil(start / bar), 0
while at < total:
    notes = chords[0] if at < start - .1 else chords[k % 4]
    d = bar + 1.6; tt = np.arange(int(d * SR)) / SR
    env = np.clip(tt / 1.1, 0, 1) ** 1.3 * np.clip((d - tt) / 1.6, 0, 1)
    for j, semi in enumerate(notes):
        for side in (0, 1):
            f = hz(semi) * (1 + (.0022 if side else -.0022)); saw = sum(np.sin(2 * np.pi * f * h * tt + j * h) / h for h in range(1, 7 if j else 4))
            i0 = max(0, int(at * SR)); off = i0 - int(at * SR); seg = (saw * env)[off:][: n - i0]
            if len(seg): pad[i0:i0 + len(seg), side] += (.5 if j == 0 else .26) * seg
    if at >= start - .1:
        k += 1
        for b in range(8):                      # 低音
            tt2 = np.arange(int(beat * .95 * SR)) / SR; f = hz(notes[0]) / (1 if notes[0] < -18 else 2)
            if at + b * beat < end: add(low, at + b * beat, (np.sin(2 * np.pi * f * tt2) + .3 * np.sin(4 * np.pi * f * tt2)) * np.exp(-tt2 * 3.2) * np.clip(tt2 / .006, 0, 1), .8)
        arp = [notes[1] + 12, notes[2] + 12, notes[3] + 12, notes[4] + 12, notes[3] + 24, notes[4] + 12, notes[3] + 12, notes[2] + 12]
        for q in range(32):                     # 16分の粒
            when = at + q * beat / 4
            if when > end: break
            tt3 = np.arange(int(.5 * SR)) / SR; f = hz(arp[q % 8]); ramp = np.clip((when - start) / 14, .25, 1)
            tone = (np.sin(2 * np.pi * f * tt3) + .35 * np.sin(4 * np.pi * f * tt3)) * np.exp(-tt3 * 9) * np.clip(tt3 / .004, 0, 1)
            add(pulse, when, tone, .34 * ramp * (1 if q % 4 == 0 else .62), .28 + .44 * ((q % 8) / 7))
    at += bar

# 低い打音と、場面の切り替わりの風切り音
def boom(at, gain):
    tt = np.arange(int(2.6 * SR)) / SR; f = 34 + 62 * np.exp(-tt * 9)
    add(fx, at, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 1.9), gain)
    add(fx, at, filt(rng.standard_normal(len(tt)), 900, 'low') * np.exp(-tt * 5), gain * .35)
def rise(at, d, gain):
    m = int(d * SR); x = rng.standard_normal(m); e = (np.arange(m) / m) ** 2.6
    x = filt(x, [700, 5200], 'band') * e; i = int((at - d) * SR)
    if i >= 0: add(fx, at - d, x, gain, .5)
rise(start, 2.4, .5); boom(start, 1.25)
for s in ('s4', 's5', 's6', 's7', 's8', 's9', 's10', 's11'): rise(S[s]['start'], .8, .2); boom(S[s]['start'], .38)
rise(last, 2.6, .5); boom(last, 1.3)
# 困りごとの間は、時計のような音と低い打音だけで落ち着かなくさせ、Brain Pro の直前で止める
for s in ('q2', 'q3', 'q4'): boom(S[s]['start'], .55)
q = S['q2']['start']
while q < S['s3']['start'] - .1:
    h = np.arange(int(.04 * SR)) / SR; add(fx, q, filt(rng.standard_normal(len(h)), [2600, 6200], 'band') * np.exp(-h * 150), .34 if round((q - S['q2']['start']) / beat) % 2 else .2, .42)
    q += beat
q = start
while q < end - .2:                              # 拍
    tt = np.arange(int(.3 * SR)) / SR; add(low, q, np.sin(2 * np.pi * np.cumsum(46 + 90 * np.exp(-tt * 42)) / SR) * np.exp(-tt * 13), .85)
    h = np.arange(int(.05 * SR)) / SR; add(pulse, q + beat / 2, filt(rng.standard_normal(len(h)), 7000, 'high') * np.exp(-h * 90), .16, .6)
    q += beat

cut = np.interp(t, [0, start - 3, start, end, total], [.35, .4, 1, 1, .8])[:, None]
pad = filt(pad, 1500, 'low') * cut
ir_t = np.arange(int(2.4 * SR)) / SR; ir = rng.standard_normal((len(ir_t), 2)) * np.exp(-ir_t * 2.6)[:, None]; ir /= np.sqrt((ir ** 2).sum(0))
wet = lambda x, g: x + g * np.stack([fftconvolve(x[:, c], ir[:, c])[:n] for c in (0, 1)], 1)
music = .34 * wet(pad, .5) + .62 * wet(pulse, .55) + .5 * low + .62 * wet(fx, .35)
music *= (np.clip(t / 1.2, 0, 1) * np.clip((total - t) / 2.2, 0, 1))[:, None]
music = np.tanh(music / (np.sqrt(np.mean(music ** 2)) * 4.2)) * .5

def load(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16) / 32768; return np.pad(x, (0, max(0, n - len(x))))[:n]
voice = load(os.path.join(W, 'voice.wav'))
# 話している間は音楽を下げる
talk = np.zeros(n)
for s in T['scenes']: talk[int((s['voice'] - .25) * SR):int((s['voiceEnd'] + .15) * SR)] = 1
w = int(.35 * SR); talk = np.convolve(np.pad(talk, w), np.hanning(2 * w + 1) / np.hanning(2 * w + 1).sum(), 'same')[w:-w] if n < 1 else fftconvolve(talk, np.hanning(2 * w + 1) / np.hanning(2 * w + 1).sum(), 'same')
music *= (10 ** (np.interp(talk, [0, 1], [-5, -15]) / 20))[:, None]
mix = np.clip(music + voice[:, None], -.98, .98)
with wave.open(os.path.join(W, 'mix.wav'), 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((mix * 32767).astype(np.int16).tobytes())
rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
on = talk > .9; print('話している間  声 %.1f dB / 音楽 %.1f dB、間の音楽 %.1f dB' % (rms(voice[on]), rms(music[on]), rms(music[talk < .1])))
target = os.path.join(OUT, 'videos', '01_コンセプト.mp4')
if os.path.exists(os.path.join(W, 'video.mp4')):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', os.path.join(W, 'video.mp4'), '-i', os.path.join(W, 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
                    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', str(total), target], check=True)
    print(target, round(os.path.getsize(target) / 1e6, 1), 'MB')
