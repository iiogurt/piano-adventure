import { lowsOf, type Step } from '../core/phrase';
import type { Mark } from '../core/take';

const LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const E4 = 2 + 7 * 5;
const FLAT = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
const BLACK = new Set([1, 3, 6, 8, 10]);
/** Diatonic steps above the bottom line of the treble staff (E4). */
export const staffStep = (midi: number, flats = false): number => (flats ? FLAT : LETTER)[midi % 12]! + 7 * Math.floor(midi / 12) - E4;

const SHARPS = ['C', 'C\u266F', 'D', 'D\u266F', 'E', 'F', 'F\u266F', 'G', 'G\u266F', 'A', 'A\u266F', 'B'];
const FLATS = ['C', 'D\u266D', 'D', 'E\u266D', 'E', 'F', 'G\u266D', 'G', 'A\u266D', 'A', 'B\u266D', 'B'];
export const letterOf = (midi: number, flats = false): string => (flats ? FLATS : SHARPS)[midi % 12]!;

/** From the bottom line of the treble staff (E4) down to the bottom line of the bass staff (G2). */
const TO_BASS = 12;
const SP = 15;

/**
 * Draws the music. One hand gets one staff, treble or bass. Two hands get both, joined.
 * The current step glows, played steps change colour.
 */
export function drawStaff(steps: Step[], index: number, label: string, { meter = 4, marks, words = false, flats = false, names = 'none', bars }: { /** Every bar can be pressed. They are counted from here. */ bars?: number; /** Which notes carry their letter. */ names?: 'none' | 'now' | 'all'; meter?: number; /** How each step went, for playing in time. */ marks?: Mark[]; /** Says early, late or missed under the note. */ words?: boolean; /** Black keys are written as flats. */ flats?: boolean } = {}): string {
  const sp = SP;
  const taught = steps.some((s) => s.hand);
  const low = steps.some((s) => s.hand === 'left' || s.hand === 'both');
  const high = !taught || steps.some((s) => s.hand !== 'left');
  // Music written far from the treble staff is shown an octave or two closer, marked with 8 or 15.
  const lowest = Math.min(...steps.flatMap((s) => s.notes));
  const shift = taught ? 0 : lowest < 57 ? 12 * Math.ceil((60 - lowest) / 12) : lowest > 79 ? -12 * Math.floor((lowest - 60) / 12) : 0;
  const top = 50;
  /** Chords in the left hand reach higher, so the staffs move apart. */
  const extra = names === 'none' ? 0 : 20;
  const room = (steps.some((s) => lowsOf(s).length > 1) ? 22 : 0) + extra;
  const under = high && low ? 168 + room : top; // top line of the lower staff
  const staffs = [...(high ? [{ top, bass: false }] : []), ...(low ? [{ top: under, bass: true }] : [])];
  const out: string[] = [];
  let beats = 0;
  const width = (b: number) => b ** 0.62;
  let units = 0;
  steps.forEach((s, i) => {
    units += width(s.beats);
    beats += s.beats;
    if (beats % meter === 0 && i < steps.length - 1) units += 0.45;
  });
  /** A short phrase is drawn larger instead of leaving the page half empty. */
  const w = Math.round(Math.min(1000, Math.max(staffs.length > 1 ? 900 : 560, 125 + units * 74)));
  for (const s of staffs) {
    for (let i = 0; i < 5; i++) out.push(`<path class="line" d="M0 ${s.top + i * sp}H${w}"/>`);
    out.push(s.bass ? `<text class="clef" x="6" y="${s.top + 3.6 * sp}">&#119074;</text>` : `<text class="clef" x="6" y="${s.top + 4 * sp}">&#119070;</text>`);
    out.push(`<text class="meter" x="76" y="${s.top + 2 * sp - 2}">${meter}</text><text class="meter" x="76" y="${s.top + 4 * sp - 2}">4</text>`);
  }
  if (shift) out.push(`<text class="finger" x="26" y="${shift > 0 ? top + 4 * sp + 40 : top - 26}">${Math.abs(shift) > 12 ? 15 : 8}</text>`);
  if (staffs.length > 1) out.push(`<path class="bar" d="M1 ${top}V${under + 4 * sp}"/>`);
  const u = (w - 125) / units;
  let x = 112;
  beats = 0;
  let from: number | null = null;
  /** Notes raised by a sharp in this bar. */
  let raised = new Set<string>();
  /** One note or chord on one staff. */
  const draw = (s: Step, i: number, cx: number, notes: number[], long: number, finger: string | undefined, bass: boolean) => {
    const staff = bass ? under : top;
    const bottom = staff + 4 * sp;
    const y = (p: number) => bottom - (p * sp) / 2;
    const pos = notes.map((n) => staffStep(n + shift, flats) + (bass ? TO_BASS : 0));
    const lo = Math.min(...pos);
    const hi = Math.max(...pos);
    if (taught) out.push(`<g class="${bass ? 'lh' : 'rh'}">`);
    if (i === index) out.push(`<circle class="halo" cx="${cx}" cy="${y((lo + hi) / 2)}" r="${sp * (1.8 + (hi - lo) / 5)}"/>`);
    for (const p of pos) {
      const cy = y(p);
      out.push(`<ellipse class="${long < 2 ? 'full' : 'open'}" cx="${cx}" cy="${cy}" rx="${sp * 0.62}" ry="${sp * 0.45}" transform="rotate(-20 ${cx} ${cy})"/>`);
      const line = `${bass}${p}`;
      const black = BLACK.has(notes[pos.indexOf(p)]! % 12);
      if (black !== raised.has(line)) {
        out.push(`<text class="sign" x="${cx - sp * 1.5}" y="${cy + 8}">${black ? (flats ? '\u266D' : '\u266F') : '\u266E'}</text>`);
        if (black) raised.add(line);
        else raised.delete(line);
      }
      for (let l = -2; l >= p; l -= 2) out.push(`<path class="line" d="M${cx - sp * 1.05} ${y(l)}h${sp * 2.1}"/>`);
      for (let l = 10; l <= p; l += 2) out.push(`<path class="line" d="M${cx - sp * 1.05} ${y(l)}h${sp * 2.1}"/>`);
      if (long === 1.5 || long === 3) out.push(`<circle class="full" cx="${cx + sp * 1.2}" cy="${cy - sp * 0.3}" r="2.6"/>`);
    }
    const up = 4 - lo >= hi - 4;
    if (long < 4) {
      const sx = up ? cx + sp * 0.58 : cx - sp * 0.58;
      const tip = up ? y(hi) - sp * 3.3 : y(lo) + sp * 3.3;
      out.push(`<path class="stem" d="M${sx} ${up ? y(lo) : y(hi)}V${tip}"/>`);
      if (long === 0.5) out.push(`<path class="stem" d="M${sx} ${tip}q2 ${up ? 9 : -9} 11 ${up ? 15 : -15}q5 ${up ? 6 : -6} 1 ${up ? 14 : -14}"/>`);
    }
    if (s.join === 'short') out.push(`<circle class="full" cx="${cx}" cy="${up ? y(lo) + sp * 0.95 : y(hi) - sp * 0.95}" r="3.2"/>`);
    const row = bottom + extra + sp * (steps.some((o) => o.join === 'short') ? 3.6 : 3.1);
    if (names === 'all' || (names === 'now' && i === index)) {
      const says = notes.map((n) => letterOf(n, flats)).join(' ');
      out.push(`<text class="letter" x="${cx}" y="${up ? y(lo) + sp * (s.join === 'short' ? 2.3 : 1.75) : y(hi) - sp * (s.join === 'short' ? 1.5 : 0.95)}">${says}</text>`);
    }
    const mark = words ? marks?.[i] : undefined;
    if (mark && mark !== 'good' && mark !== 'wait') out.push(`<text class="finger" x="${cx}" y="${row}">${mark}</text>`);
    else if (finger) out.push(`<text class="finger" x="${cx}" y="${row}">${finger}</text>`);
    if (taught) out.push('</g>');
  };
  /** A staff that waits for a whole bar shows a rest, as printed music does. */
  let bar = { from: x, used: new Set<boolean>() };
  const boxes: string[] = [];
  const waits = (to: number) => {
    if (staffs.length > 1) for (const s of staffs) if (!bar.used.has(s.bass)) out.push(`<rect class="rest" x="${(bar.from + to) / 2 - 12}" y="${s.top + sp}" width="24" height="${sp * 0.55}"/>`);
  };
  /** Where the pedal went down, drawn as a line that closes at the next change. */
  let foot: number | null = null;
  const floor = staffs.at(-1)!.top + 4 * sp + extra + sp * 4.1;
  const pedal = (a: number, b: number) => `<path class="pedal" d="M${a} ${floor - 8}V${floor}H${b}V${floor - 8}"/>`;
  steps.forEach((s, i) => {
    const cx = x + u * 0.28;
    const mark = marks?.[i];
    const look = mark === 'missed' ? 'missed' : mark === 'early' || mark === 'late' ? 'off' : mark === 'good' ? 'right' : i === index ? 'now' : !marks && i < index ? 'played' : 'next';
    out.push(`<g class="${look}" data-x="${cx}">`);
    if (s.torn) {
      // A ragged hole, right through the page.
      const a = x - u * 0.02;
      const b = x + u * width(s.beats) - u * 0.12;
      const y0 = staffs[0]!.top - 16;
      const y1 = staffs.at(-1)!.top + 4 * sp + 16;
      const rag = (k: number) => 5 * Math.sin(k * 2.7) + 4 * Math.sin(k * 5.3 + 1);
      const n = 9;
      const edge = [...Array.from({ length: n }, (_, k) => [a + ((b - a) * k) / n, y0 + rag(k)]), ...Array.from({ length: n }, (_, k) => [b + rag(k + 3), y0 + ((y1 - y0) * k) / n]),
        ...Array.from({ length: n }, (_, k) => [b - ((b - a) * k) / n, y1 + rag(k + 6)]), ...Array.from({ length: n }, (_, k) => [a + rag(k + 8), y1 - ((y1 - y0) * k) / n])];
      out.push(`<path class="torn" d="M${edge.map(([ex, ey]) => `${ex!.toFixed(1)} ${ey!.toFixed(1)}`).join('L')}z"/>`);
      for (let k = 0; k < s.beats; k++) out.push(`<circle class="beat" cx="${a + ((b - a) * (k + 0.5)) / s.beats}" cy="${(y0 + y1) / 2}" r="5"/>`);
      bar.used.add(true).add(false);
    } else if (!s.notes.length) {
      const [glyph, down] = s.beats >= 4 ? ['\u{1D13B}', 1.4] : s.beats >= 2 ? ['\u{1D13C}', 2] : s.beats >= 1 ? ['\u{1D13D}', 2.6] : ['\u{1D13E}', 2.5];
      const y = (s.hand === 'left' ? under : top) + down * sp;
      out.push(`<text class="silence" x="${cx}" y="${y}">${glyph}${s.beats === 3 || s.beats === 1.5 ? '.' : ''}</text>`);
      bar.used.add(s.hand === 'left');
    } else if (s.hand === 'both') {
      const lows = lowsOf(s);
      draw(s, i, cx, lows, s.low ?? s.beats, s.lowFinger, true);
      draw(s, i, cx, s.notes.slice(lows.length), s.beats, s.fingers, false);
      bar.used.add(true).add(false);
    } else {
      draw(s, i, cx, s.notes, s.beats, s.fingers, s.hand === 'left');
      bar.used.add(s.hand === 'left');
    }
    if (s.pedal) {
      if (foot !== null) out.push(pedal(foot, cx - 5));
      foot = cx;
    }
    if (s.touch && s.touch !== 'medium' && s.touch !== steps[i - 1]?.touch) out.push(`<text class="dynamic" x="${cx - sp * 1.5}" y="${top - 20}">${s.touch === 'soft' ? 'p' : 'f'}</text>`);
    out.push('</g>');
    if (s.join === 'smooth') {
      from ??= cx;
      if (steps[i + 1]?.join !== 'smooth') {
        const h = top - 18;
        if (cx > from) out.push(`<path class="slur" d="M${from} ${h}Q${(from + cx) / 2} ${h - 34} ${cx} ${h}Q${(from + cx) / 2} ${h - 28} ${from} ${h}z"/>`);
        from = null;
      }
    }
    x += u * width(s.beats);
    beats += s.beats;
    if (beats % meter === 0 || i === steps.length - 1) {
      waits(x);
      if (bars !== undefined) {
        const n = bars + boxes.length;
        const a = boxes.length ? bar.from - u * 0.4 : 2;
        boxes.push(`<rect class="box" data-bar="${n}" tabindex="0" role="button" aria-label="Bar ${n + 1}" x="${a}" y="4" width="${x + u * 0.05 - a}" height="${staffs.at(-1)!.top + 4 * sp + 50 + extra}" rx="6"/>`);
      }
    }
    if (beats % meter === 0) raised = new Set();
    if (beats % meter === 0 && i < steps.length - 1) {
      out.push(`<path class="bar" d="M${x + u * 0.05} ${staffs[0]!.top}V${staffs.at(-1)!.top + 4 * sp}"/>`);
      x += u * 0.45;
      bar = { from: x, used: new Set() };
    }
  });
  if (foot !== null) out.push(pedal(foot, x - u * 0.1));
  return `<svg class="paper${staffs.length > 1 ? ' grand' : ''}" viewBox="-20 0 ${w + 40} ${(staffs.length > 1 ? 290 + room + extra : 172 + extra) + (foot !== null ? 10 : 0)}" role="img" aria-label="${label}"${boxes.length ? ' data-boxes' : ''}>${boxes.join('')}${out.join('')}<path id="p-head" class="head" d="M0 ${top - 14}V${staffs.at(-1)!.top + 4 * sp + 14}" visibility="hidden"/></svg>`;
}

/** Draws the part of the keyboard in use, with the wanted and held keys marked. Keys for the `left` hand have their own colour. */
export interface KeyNotes { /** Written on the keys instead of the names of the Cs. */ labels: Map<number, string>; /** Found already. */ done: Set<number> }
export function drawKeys(low: number, high: number, wanted: number[], held: Set<number>, left = new Set<number>(), right?: Set<number>, notes?: KeyNotes, flats = false): string {
  while (BLACK.has(low % 12)) low--;
  while (BLACK.has(high % 12)) high++;
  const whites: number[] = [];
  for (let n = low; n <= high; n++) if (!BLACK.has(n % 12)) whites.push(n);
  const kw = 1000 / whites.length;
  const cls = (n: number) => (held.has(n) ? (right?.has(n) ? ' held right' : ' held') : wanted.includes(n) ? ` wanted${left.has(n) ? ' left' : ''}` : notes?.done.has(n) ? ' found' : '');
  /** Few keys are drawn longer, as they would look from nearer. */
  const tall = notes || whites.length > 11 ? 150 : 225;
  const size = (n: number) => Math.min(notes ? 30 : wanted.includes(n) ? 42 : 24, kw * (notes ? 0.9 : 0.62));
  const name = (n: number) => (notes ? notes.labels.get(n) : wanted.includes(n) ? letterOf(n, flats) : n % 12 === 0 ? `C${n / 12 - 1}` : undefined);
  const w = whites.map((n, i) => `<rect class="white${cls(n)}" x="${i * kw + 1}" y="0" width="${kw - 2}" height="${tall}" rx="6"/>${name(n) ? `<text class="keyname" style="font-size:${size(n)}px" x="${(i + 0.5) * kw}" y="${tall - 13}">${name(n)}</text>` : ''}`);
  const b = whites.flatMap((n, i) =>
    BLACK.has((n + 1) % 12) && n < high ? [`<rect class="black${cls(n + 1)}" x="${(i + 1) * kw - kw * 0.29}" y="0" width="${kw * 0.58}" height="${tall * 0.61}" rx="4"/>`] : []);
  return `<svg viewBox="0 0 1000 ${tall}" aria-hidden="true">${w.join('')}${b.join('')}</svg>`;
}
