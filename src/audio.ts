// Sound: made in code, started on the first input, muted with M. The wind rises with your speed.
import { audioContext } from './hook';
import type { Sounds } from './game/types';
import { tune } from './config';
import { scene, state } from './game/sim';
import { clamp } from './game/maths';

// ---- Audio: started on first input, mute on M --------------------------------------------
export let audio: { ac: AudioContext; out: GainNode } | null = null, muted = false;
export function startAudio(): void {
  if (!audio) {
    const ac = audioContext();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume;
    out.connect(ac.destination); audio = { ac, out };
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
}
export function setMuted(m: boolean): void { muted = m; if (audio) audio.out.gain.value = m ? 0 : tune.volume; }
addEventListener('tune', () => setMuted(muted)); // the tweak panel (an add-on), when added, moved a value: the volume follows
function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.3): void {
  if (!audio || muted) return;
  const t = audio.ac.currentTime, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}

/** Slides a note from one pitch to another. */
function slide(a: number, b: number, dur: number, type: OscillatorType = 'triangle', vol = 0.2, delay = 0): void {
  if (!audio || muted) return;
  const t = audio.ac.currentTime + delay, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}
export const sfx: Sounds = {
  jump: () => slide(300, 560, 0.12, 'triangle', 0.12), land: () => slide(130, 70, 0.08, 'sine', 0.2),
  slide: () => slide(700, 180, 0.35, 'sawtooth', 0.05),
  ram: k => { slide(190 + k * 60, 50, 0.16, 'square', 0.12); slide(900, 300, 0.08, 'triangle', 0.08); },
  thud: () => slide(95, 40, 0.25, 'square', 0.2), hurt: () => { slide(620, 240, 0.3, 'sawtooth', 0.13); },
  treat: n => slide(660 * Math.pow(1.06, n), 700 * Math.pow(1.06, n), 0.07, 'triangle', 0.07),
  level: () => [523, 659, 784, 1047].forEach((f, i) => slide(f, f, 0.25, 'triangle', 0.13, i * 0.06)),
  spit: () => slide(420, 160, 0.09, 'square', 0.05), meow: () => { slide(440, 820, 0.18, 'sawtooth', 0.09); slide(820, 330, 0.35, 'sawtooth', 0.09, 0.18); },
  screech: () => slide(1300, 800, 0.16, 'sawtooth', 0.04), hiss: () => slide(500, 900, 0.5, 'sawtooth', 0.05),
  king: () => { slide(110, 45, 0.9, 'sawtooth', 0.25); slide(75, 40, 1.1, 'square', 0.2, 0.2); },
  bass: f => slide(f, f * 0.98, 0.16, 'triangle', 0.13), tick: () => slide(2400, 1800, 0.03, 'square', 0.015),
};

let wind: { f: BiquadFilterNode; g: GainNode } | { f: null } | null = null;
export function blowWind(): void { // the wind rises with your speed
  if (!audio) return;
  if (!wind) { try { const ac = audio.ac, b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let s = 3; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; } const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = b; n.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; g.gain.value = 0; n.connect(f).connect(g).connect(audio.out); n.start(); wind = { f, g }; } catch (e) { wind = { f: null }; } }
  if (wind.f) { const k = scene === 'play' ? clamp(state.cat.s / 26, 0, 1.2) : 0; wind.g.gain.value = k * k * 0.16; wind.f.frequency.value = 300 + k * 1100; }
}
