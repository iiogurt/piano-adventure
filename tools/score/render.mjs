// Renders music.mjs with GeneralUser GS into public/music and public/ins. Needs ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SoundBankLoader, SpessaSynthProcessor } from 'spessasynth_core';
import { CUES, KIT, SETS } from './music.mjs';

const RATE = 44100;
const TAIL = 4;
const out = new URL('../../public/', import.meta.url).pathname;
const file = readFileSync(new URL('./node_modules/generaluser/GeneralUser.sf2', import.meta.url));
const bank = SoundBankLoader.fromArrayBuffer(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (n) => {
  const [, l, s, o] = /^([A-G])([#b]?)(\d)$/.exec(n);
  return STEP[l] + (s === '#' ? 1 : s ? -1 : 0) + 12 * (Number(o) + 1);
};
const KINDS = { '': [0, 4, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 7: [0, 4, 7, 10], sus4: [0, 5, 7], add9: [0, 2, 4, 7], m9: [0, 2, 3, 7, 10] };
const chord = (name) => {
  const [, l, s, kind, under] = /^([A-G])([#b]?)([^/]*)(?:\/(.+))?$/.exec(name);
  const root = (pitch(`${l}${s}4`)) % 12;
  return { tones: KINDS[kind].map((i) => (root + i) % 12), low: under ? pitch(`${under}4`) % 12 : root, fifth: (root + 7) % 12 };
};
let seed = 11;
const human = (size) => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * size;

/** Notes of one part: [beat, beats, pitch, velocity]. */
function notes(part, chords) {
  const list = [];
  let last = null;
  chords.forEach((c, bar) => {
    const t = bar * 4;
    const swell = 1 + 0.12 * Math.sin((Math.PI * (bar % 4)) / 3); // phrases of four bars breathe
    const v = part.velocity * swell;
    if (part.kind === 'line') {
      let at = t;
      for (const w of part.bars[bar].split(' ')) {
        const [n, beats] = w.split(':');
        if (n !== 'r') list.push([at, Number(beats) * 0.97, pitch(n) + part.shift, v * (at === t ? 1.05 : 0.97)]);
        at += Number(beats);
      }
      if (at !== t + 4) throw new Error(`Bar ${bar + 1} has ${at - t} beats: ${part.bars[bar]}`);
    } else if (part.kind === 'pad') {
      // The position closest to the chord before, so the voices move as little as possible.
      const options = [];
      for (let base = part.low; base < part.low + 12; base++) {
        const up = [];
        for (let n = base; up.length < c.tones.length && n <= part.high; n++) if (c.tones.includes(n % 12)) up.push(n);
        if (up.length === c.tones.length) options.push(up);
      }
      const far = (o) => (last ? o.reduce((s, n, i) => s + Math.abs(n - (last[i] ?? last.at(-1))), 0) : Math.abs(o[0] - part.low));
      last = options.reduce((a, b) => (far(b) < far(a) ? b : a));
      last.forEach((n) => list.push([t, 4.05, n, v]));
    } else if (part.kind === 'bass') list.push([t, 3.95, 36 + c.low + (c.low < 4 ? 12 : 0) + part.shift + (part.shift ? 0 : 0), v]);
    else {
      const ladder = [];
      for (let n = part.low ?? 72; ladder.length < 8; n++) if (c.tones.includes(n % 12)) ladder.push(n);
      part.pattern.split(' ').forEach((p, i) => {
        if (p === '.') return;
        const n = p === 'b' ? 36 + c.low : p === 'f' ? 36 + c.fifth : ladder[Number(p)];
        list.push([t + i / 2, part.kind === 'roll' && part.program === 46 ? 2 : 0.9, n, v * (i ? 0.9 : 1)]);
      });
    }
  });
  return list;
}

async function synth() {
  const s = new SpessaSynthProcessor(RATE, {});
  await s.processorInitialized;
  s.soundBankManager.addSoundBank(bank, 'main');
  return s;
}
function run(s, events, seconds) {
  const n = Math.round(seconds * RATE);
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  events.sort((a, b) => a[0] - b[0]);
  let e = 0;
  for (let i = 0; i < n; i += 128) {
    while (e < events.length && events[e][0] * RATE <= i) events[e++][1]();
    s.process(l, r, i, Math.min(128, n - i));
  }
  return [l, r];
}
async function layer(cue, parts) {
  const s = await synth();
  const beat = 60 / cue.bpm;
  const events = [];
  const chords = cue.chords.split(' ').map(chord);
  parts.forEach((p, k) => {
    const ch = k >= 9 ? k + 1 : k; // channel 10 is drums
    s.programChange(ch, p.program);
    s.controllerChange(ch, 7, p.volume);
    s.controllerChange(ch, 10, p.pan);
    s.controllerChange(ch, 91, p.hall);
    for (const [at, beats, n, v] of notes(p, chords)) {
      const t = Math.max(0, at * beat + human(p.kind === 'pad' ? 0.02 : 0.009));
      const vel = Math.max(1, Math.min(120, Math.round(v + human(4))));
      events.push([t, () => s.noteOn(ch, n, vel)], [t + beats * beat, () => s.noteOff(ch, n)]);
      // Held winds and strings open and close, like breath and bow.
      if (p.kind === 'line' && beats >= 1.5) for (let q = 0; q <= 8; q++) events.push([t + (beats * beat * q) / 8, () => s.controllerChange(ch, 11, Math.round(96 + 28 * Math.sin((Math.PI * q) / 8)))]);
    }
  });
  return run(s, events, chords.length * 4 * beat + TAIL);
}

const tmp = join(tmpdir(), `score-${process.pid}.f32`);
function save(path, channels, gain, kbps, filter) {
  const n = channels[0].length;
  const all = new Float32Array(n * channels.length);
  for (let i = 0; i < n; i++) channels.forEach((c, k) => (all[i * channels.length + k] = c[i] * gain));
  writeFileSync(tmp, Buffer.from(all.buffer));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', String(channels.length), '-i', tmp, '-af', filter, '-b:a', `${kbps}k`, path]);
}
const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
const peak = (a) => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

const only = process.argv[2];
mkdirSync(`${out}music`, { recursive: true });
for (const [id, cue] of Object.entries(CUES)) {
  if (only && only !== id) continue;
  const parts = await Promise.all(['base', 'tune', 'full'].map((k) => layer(cue, cue[k])));
  const mix = parts[0][0].map((x, i) => x + parts[1][0][i] + parts[2][0][i]);
  const gain = Math.min(0.09 / rms(mix), 0.8 / peak(mix)); // the same for all three, so the balance holds
  // A little air for the strings, a soft ceiling so nothing turns sharp, and no rumble.
  ['base', 'tune', 'full'].forEach((k, i) => save(`${out}music/${id}-${k}.mp3`, parts[i], gain, 112, 'highpass=f=35,treble=f=2600:g=4,lowpass=f=9500:p=1'));
  console.log(id, `${((cue.chords.split(' ').length * 240) / cue.bpm).toFixed(1)} s`, 'levels', parts.map((p) => (rms(p[0]) * gain).toFixed(3)).join(' '), 'peak', (peak(mix) * gain).toFixed(2));
}
for (const [id, set] of Object.entries(SETS)) {
  if (only && only !== id) continue;
  mkdirSync(`${out}ins/${id}`, { recursive: true });
  const takes = [];
  for (const name of set.notes.split(' ')) {
    const s = await synth();
    s.programChange(0, set.program);
    s.controllerChange(0, 91, 0); // the game adds its own room
    s.controllerChange(0, 93, 0);
    const n = pitch(name);
    takes.push([n, run(s, [[0, () => s.noteOn(0, n, set.velocity)], [set.seconds - 0.4, () => s.noteOff(0, n)]], set.seconds)]);
  }
  const loud = Math.max(...takes.map(([, c]) => peak(c[0])));
  for (const [n, c] of takes) save(`${out}ins/${id}/${n}.mp3`, c, 0.7 / loud, 80, `afade=t=out:st=${set.seconds - 0.4}:d=0.4`);
  console.log(id, takes.length, 'notes');
}
if (!only || only === 'kit') {
  mkdirSync(`${out}ins/kit`, { recursive: true });
  for (const [id, [program, key, seconds, velocity]] of Object.entries(KIT)) {
    const s = await synth();
    s.programChange(9, program);
    s.controllerChange(9, 91, 0);
    s.controllerChange(9, 93, 0);
    const c = run(s, [[0, () => s.noteOn(9, key, velocity)]], seconds);
    const mono = [c[0].map((x, i) => (x + c[1][i]) / 2)];
    save(`${out}ins/kit/${id}.mp3`, mono, 0.8 / peak(mono[0]), 96, `afade=t=out:st=${seconds * 0.6}:d=${seconds * 0.4}`);
  }
  console.log('kit', Object.keys(KIT).length, 'hits');
}
rmSync(tmp, { force: true });
