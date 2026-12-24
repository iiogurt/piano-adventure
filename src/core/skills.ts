export const SKILLS = ['Pulse', 'Touch', 'Ear', 'Reading', 'Hands together', 'Harmony', 'Ease', 'Imagination'] as const;
export type Skill = (typeof SKILLS)[number];
export type SkillLevels = Record<Skill, number>;

export const newSkills = (): SkillLevels => Object.fromEntries(SKILLS.map((s) => [s, 0])) as SkillLevels;

/** Skills only grow. A hard day still counts for something, and later gains are slower. */
export function grow(levels: SkillLevels, skill: Skill, evidence: number, weight = 1): SkillLevels {
  const e = Math.min(1, Math.max(0, evidence));
  return { ...levels, [skill]: Math.min(1, levels[skill] + (0.03 + 0.12 * e) * weight * (1 - levels[skill])) };
}

/** Pressing hard into a key after it has sounded is a sign of tension. */
export class EaseMeter {
  private sum = 0;
  private count = 0;
  add(level: number): void {
    this.sum += level;
    this.count++;
  }
  /** Null when the keyboard sent no pressure, so nothing is judged. */
  get ease(): number | null {
    return this.count ? 1 - this.sum / this.count : null;
  }
}
