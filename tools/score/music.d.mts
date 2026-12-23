interface Part { kind: string; bars?: string[] }
export const CUES: Record<string, { bpm: number; chords: string; base: Part[]; tune: Part[]; full: Part[] }>;
