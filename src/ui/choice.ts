import { esc } from './html';

export interface Option { label: string; note?: string; off?: boolean; html?: string }
/** White keys C to B answer the first seven options, in any octave. */
const KEYS = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = 'CDEFGAB';

/**
 * Every decision in the game is answered here: by mouse, number, pad or piano key.
 * The key names on the buttons teach the keyboard a little with every conversation.
 */
export class Choice {
  private resolve: ((i: number) => void) | null = null;
  private options: Option[] = [];
  private since = 0;
  private cancel = false;

  constructor(root: HTMLElement) {
    root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pick]');
      if (b) this.pick(Number(b.dataset.pick), true);
    });
  }
  get active(): boolean {
    return this.resolve !== null;
  }
  html(options: Option[], cls = ''): string {
    return options.map((o, i) => `<button class="pick ${cls}" data-pick="${i}" ${o.off ? 'disabled' : ''}>${i < 7 ? `<kbd>${LETTERS[i]}</kbd>` : ''}<span>${o.html ?? esc(o.label)}${o.note ? `<small>${esc(o.note)}</small>` : ''}</span></button>`).join('');
  }
  /** Resolves with the option's number, or -1 when `cancel` is allowed and used. */
  ask(options: Option[], cancel = false): Promise<number> {
    this.options = options;
    this.cancel = cancel;
    this.since = performance.now();
    return new Promise((r) => (this.resolve = r));
  }
  pick(i: number, now = false): void {
    // A key still ringing from the last phrase must not answer the next question.
    if (!this.resolve || (!now && performance.now() - this.since < 450)) return;
    if (i >= this.options.length || this.options[i]?.off || (i < 0 && !this.cancel)) return;
    const r = this.resolve;
    this.resolve = null;
    r(i);
  }
  note(note: number): void {
    const i = KEYS.indexOf(note % 12);
    if (i >= 0) this.pick(this.options.length === 1 ? 0 : i);
  }
}
