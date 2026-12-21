/* Efeitos sonoros sintetizados com Web Audio (sem arquivos de áudio). */
import { S } from './state';

let AC: AudioContext | null = null;
function actx() {
  if (!AC) { try { AC = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch { /* sem áudio */ } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f: number, d: number, type: OscillatorType, vol: number, when = 0) {
  const a = actx(); if (!a) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .03);
}
function tick(freq: number, vol: number, when = 0) {
  const a = actx(); if (!a) return;
  const len = Math.floor(a.sampleRate * .045), buf = a.createBuffer(1, len, a.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = a.createBufferSource(), flt = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; flt.type = 'bandpass'; flt.frequency.value = freq; flt.Q.value = 0.9; g.gain.value = vol;
  src.connect(flt); flt.connect(g); g.connect(a.destination); src.start(a.currentTime + when);
}

export type Sfx = 'move' | 'capture' | 'castle' | 'check' | 'start' | 'end' | 'good' | 'bad';
export function sfx(kind: Sfx) {
  if (!S.sound) return;
  try {
    if (kind === 'move') { tick(1500, .9); tone(190, .07, 'sine', .14); }
    else if (kind === 'capture') { tick(1000, 1.3); tone(130, .11, 'triangle', .26); }
    else if (kind === 'castle') { tick(1400, .9); tick(1400, .9, .11); tone(170, .08, 'sine', .14); }
    else if (kind === 'check') { tick(1200, 1); tone(620, .16, 'square', .06); tone(470, .2, 'square', .05, .09); }
    else if (kind === 'start') { tone(392, .12, 'sine', .12); tone(523, .16, 'sine', .12, .1); }
    else if (kind === 'end') { tone(523, .16, 'sine', .16); tone(392, .16, 'sine', .16, .15); tone(330, .3, 'sine', .16, .3); }
    else if (kind === 'good') { tone(660, .09, 'sine', .1); tone(880, .14, 'sine', .1, .08); }
    else if (kind === 'bad') { tone(300, .14, 'triangle', .14); tone(220, .22, 'triangle', .14, .1); }
  } catch { /* ignora */ }
}
