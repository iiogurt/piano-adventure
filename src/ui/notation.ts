import type { Step } from '../core/phrase';

const LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const E4 = 2 + 7 * 5;
const BLACK = new Set([1, 3, 6, 8, 10]);
/** Diatonic steps above the bottom line of the treble staff (E4). */
export const staffStep = (midi: number): number => LETTER[midi % 12]! + 7 * Math.floor(midi / 12) - E4;

/** Draws a treble staff. The current step glows, played steps change colour. */
export function drawStaff(steps: Step[], index: number, label: string): string {
  const sp = 15;
  const w = 1000;
  // Music written far from the treble staff is shown an octave or two closer, marked with 8 or 15.
  const lowest = Math.min(...steps.flatMap((s) => s.notes));
  const shift = lowest < 57 ? 12 * Math.ceil((60 - lowest) / 12) : lowest > 79 ? -12 * Math.floor((lowest - 60) / 12) : 0;
  const top = 50;
  const bottom = top + 4 * sp;
  const y = (s: number) => bottom - (s * sp) / 2;
  const out: string[] = [];
  for (let i = 0; i < 5; i++) out.push(`<path class="line" d="M0 ${top + i * sp}H${w}"/>`);
  out.push(`<text class="clef" x="6" y="${top + 3 * sp}">&#119070;</text>`);
  if (shift) out.push(`<text class="finger" x="26" y="${shift > 0 ? bottom + 40 : top - 26}">${Math.abs(shift) > 12 ? 15 : 8}</text>`);
  out.push(`<text class="meter" x="76" y="${top + 2 * sp - 2}">4</text><text class="meter" x="76" y="${bottom - 2}">4</text>`);
  let beats = 0;
  const width = (b: number) => b ** 0.62;
  let units = 0;
  steps.forEach((s, i) => {
    units += width(s.beats);
    beats += s.beats;
    if (beats % 4 === 0 && i < steps.length - 1) units += 0.45;
  });
  const u = (w - 125) / units;
  let x = 112;
  beats = 0;
  let from: number | null = null;
  steps.forEach((s, i) => {
    const cls = i < index ? 'played' : i === index ? 'now' : 'next';
    const pos = s.notes.map((n) => staffStep(n + shift));
    const cx = x + u * 0.28;
    const lo = Math.min(...pos);
    const hi = Math.max(...pos);
    out.push(`<g class="${cls}">`);
    if (i === index) out.push(`<circle class="halo" cx="${cx}" cy="${y((lo + hi) / 2)}" r="${sp * (1.8 + (hi - lo) / 5)}"/>`);
    for (const p of pos) {
      const cy = y(p);
      out.push(`<ellipse class="${s.beats < 2 ? 'full' : 'open'}" cx="${cx}" cy="${cy}" rx="${sp * 0.62}" ry="${sp * 0.45}" transform="rotate(-20 ${cx} ${cy})"/>`);
      for (let l = -2; l >= p; l -= 2) out.push(`<path class="line" d="M${cx - sp * 1.05} ${y(l)}h${sp * 2.1}"/>`);
      for (let l = 10; l <= p; l += 2) out.push(`<path class="line" d="M${cx - sp * 1.05} ${y(l)}h${sp * 2.1}"/>`);
      if (s.beats === 1.5) out.push(`<circle class="full" cx="${cx + sp * 1.2}" cy="${cy - sp * 0.3}" r="2.6"/>`);
    }
    if (s.beats < 4) {
      const up = 4 - lo >= hi - 4;
      const sx = up ? cx + sp * 0.58 : cx - sp * 0.58;
      const tip = up ? y(hi) - sp * 3.3 : y(lo) + sp * 3.3;
      out.push(`<path class="stem" d="M${sx} ${up ? y(lo) : y(hi)}V${tip}"/>`);
      if (s.beats === 0.5) out.push(`<path class="stem" d="M${sx} ${tip}q2 ${up ? 9 : -9} 11 ${up ? 15 : -15}q5 ${up ? 6 : -6} 1 ${up ? 14 : -14}"/>`);
    }
    if (s.join === 'short') out.push(`<circle class="full" cx="${cx}" cy="${4 - lo >= hi - 4 ? y(lo) + sp * 0.95 : y(hi) - sp * 0.95}" r="3.2"/>`);
    if (s.touch && s.touch !== 'medium' && s.touch !== steps[i - 1]?.touch) out.push(`<text class="dynamic" x="${cx - sp * 1.5}" y="${top - 20}">${s.touch === 'soft' ? 'p' : 'f'}</text>`);
    if (s.fingers) out.push(`<text class="finger" x="${cx}" y="${bottom + sp * (steps.some((o) => o.join === 'short') ? 3.6 : 3.1)}">${s.fingers}</text>`);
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
    if (beats % 4 === 0 && i < steps.length - 1) {
      out.push(`<path class="bar" d="M${x + u * 0.05} ${top}V${bottom}"/>`);
      x += u * 0.45;
    }
  });
  return `<svg viewBox="0 0 ${w} 172" role="img" aria-label="${label}">${out.join('')}</svg>`;
}

/** Draws the part of the keyboard in use, with the wanted and held keys marked. */
export function drawKeys(low: number, high: number, wanted: number[], held: Set<number>): string {
  while (BLACK.has(low % 12)) low--;
  while (BLACK.has(high % 12)) high++;
  const whites: number[] = [];
  for (let n = low; n <= high; n++) if (!BLACK.has(n % 12)) whites.push(n);
  const kw = 1000 / whites.length;
  const cls = (n: number) => (held.has(n) ? ' held' : wanted.includes(n) ? ' wanted' : '');
  const w = whites.map((n, i) => `<rect class="white${cls(n)}" x="${i * kw + 1}" y="0" width="${kw - 2}" height="150" rx="6"/>${n % 12 === 0 ? `<text class="keyname" x="${(i + 0.5) * kw}" y="138">C${n / 12 - 1}</text>` : ''}`);
  const b = whites.flatMap((n, i) =>
    BLACK.has((n + 1) % 12) && n < high ? [`<rect class="black${cls(n + 1)}" x="${(i + 1) * kw - kw * 0.29}" y="0" width="${kw * 0.58}" height="92" rx="4"/>`] : []);
  return `<svg viewBox="0 0 1000 150" aria-hidden="true">${w.join('')}${b.join('')}</svg>`;
}
