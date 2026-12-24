import { esc } from './html';

export interface Option { label: string; note?: string; off?: boolean; /** The best thing one can do right now. */ gold?: boolean; html?: string }
/** White keys C to B answer the first seven options, in any octave. */
const KEYS = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = 'CDEFGAB';

/**
 * Every decision in the game is answered here: by mouse, number, arrows, pad or piano key.
 * The key names on the buttons teach the keyboard a little with every conversation.
 */
export class Choice {
  private resolve: ((i: number) => void) | null = null;
  private options: Option[] = [];
  /** Keys that arrive before this moment belong to what came before. */
  private from = 0;
  private cancel = false;
  private at = 0;
  /** The buttons show piano keys, so the same letters answer on a computer keyboard. */
  letters = false;

  constructor(private root: HTMLElement) {
    root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pick]');
      if (b) this.pick(Number(b.dataset.pick), true);
    });
  }
  get active(): boolean {
    return this.resolve !== null;
  }
  /** Only one way on, so anything goes. */
  get only(): boolean {
    return this.options.length === 1;
  }
  /** The buttons. Draw them before asking. */
  html(options: Option[]): string {
    const first = options.findIndex((o) => !o.off);
    return options.map((o, i) => {
      const badge = options.length === 1 ? '<kbd class="n">Space</kbd><kbd class="k">Any key</kbd>' : `${i < 9 ? `<kbd class="n">${i + 1}</kbd>` : ''}${i < 7 ? `<kbd class="k">${LETTERS[i]}</kbd>` : ''}`;
      return `<button class="pick ${i === first && options.length > 1 ? 'at' : ''} ${o.gold ? 'gold' : ''}" data-pick="${i}" ${o.off ? 'disabled' : ''}>${badge}<span>${o.html ?? esc(o.label)}${o.note ? `<small>${esc(o.note)}</small>` : ''}</span></button>`;
    }).join('');
  }
  /** Resolves with the option's number, or -1 when `cancel` is allowed and used. */
  ask(options: Option[], cancel = false): Promise<number> {
    this.options = options;
    this.cancel = cancel;
    this.at = Math.max(0, options.findIndex((o) => !o.off));
    this.from = Math.max(this.from, performance.now() + 120);
    return new Promise((r) => (this.resolve = r));
  }
  /** After a piece: a key still ringing from the last phrase must not answer the next question. */
  settle(ms: number): void {
    this.from = performance.now() + ms;
  }
  pick(i: number, now = false): void {
    if (!this.resolve || (!now && performance.now() < this.from)) return;
    if (i >= this.options.length || this.options[i]?.off || (i < 0 && !this.cancel)) return;
    const r = this.resolve;
    this.resolve = null;
    r(i);
  }
  /** Moves the frame to the next answer that can be chosen. */
  move(by: 1 | -1): void {
    const n = this.options.length;
    for (let k = 1; k <= n; k++) {
      const i = (this.at + by * k + n * k) % n;
      if (this.options[i]!.off) continue;
      this.at = i;
      break;
    }
    this.root.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => {
      const on = Number(b.dataset.pick) === this.at;
      b.classList.toggle('at', on);
      if (on) b.scrollIntoView?.({ block: 'nearest' });
    });
  }
  confirm(): void {
    this.pick(this.at);
  }
  /** White keys answer. The first two black keys move the frame, and F sharp takes the framed answer. */
  note(note: number): void {
    if (this.options.length === 1) return this.pick(0);
    const p = note % 12;
    if (p === 1 || p === 3) return this.move(p === 1 ? -1 : 1);
    if (p === 6) return this.confirm();
    const i = KEYS.indexOf(p);
    if (i >= 0) this.pick(i);
  }
  /** A key of the computer keyboard. Returns whether it was used. */
  key(code: string): boolean {
    if (this.options.length === 1 && !/^(Tab|Shift|Control|Alt|Meta|F\d)/.test(code)) this.pick(0);
    else if (/^(Digit|Numpad)[1-9]$/.test(code)) this.pick(Number(code.at(-1)) - 1);
    else if (this.letters && /^Key[A-G]$/.test(code)) this.pick(LETTERS.indexOf(code.at(-1)!));
    else if (code === 'ArrowDown' || code === 'ArrowRight') this.move(1);
    else if (code === 'ArrowUp' || code === 'ArrowLeft') this.move(-1);
    else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.confirm();
    else return false;
    return true;
  }
}
