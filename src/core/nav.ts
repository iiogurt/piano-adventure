export type Pt = [number, number];
export type Poly = Pt[];

export function inside(poly: Poly, x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** The ground of one scene: where feet may stand, and how to get from one place to another. */
export class Ground {
  private static readonly CELL = 18;
  constructor(private floor: Poly, private blocks: Poly[] = []) {}

  walkable(x: number, y: number): boolean {
    return inside(this.floor, x, y) && !this.blocks.some((b) => inside(b, x, y));
  }

  /** Moves by dx, dy. Slides along an edge instead of stopping dead at it. */
  slide(x: number, y: number, dx: number, dy: number): Pt {
    if (this.walkable(x + dx, y + dy)) return [x + dx, y + dy];
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    for (const turn of [0.5, -0.5, 0.95, -0.95, 1.35, -1.35]) {
      const nx = x + Math.cos(angle + turn) * len * 0.75;
      const ny = y + Math.sin(angle + turn) * len * 0.75;
      if (this.walkable(nx, ny)) return [nx, ny];
    }
    return [x, y];
  }

  nearest(x: number, y: number): Pt | null {
    if (this.walkable(x, y)) return [x, y];
    for (let r = 12; r < 700; r += 12)
      for (let a = 0; a < 24; a++) {
        const px = x + Math.cos((a * Math.PI) / 12) * r;
        const py = y + Math.sin((a * Math.PI) / 12) * r;
        if (this.walkable(px, py)) return [px, py];
      }
    return null;
  }

  private clear(a: Pt, b: Pt): boolean {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8);
    for (let i = 0; i <= n; i++) if (!this.walkable(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
    return true;
  }

  /** A* over a grid, then straightened. Empty when there is no way. */
  path(from: Pt, to: Pt): Pt[] {
    const start = this.nearest(...from);
    const goal = this.nearest(...to);
    if (!start || !goal) return [];
    if (this.clear(start, goal)) return [goal];
    const C = Ground.CELL;
    const id = (cx: number, cy: number) => cx + cy * 1000;
    const at = (n: number): Pt => [(n % 1000) * C, Math.floor(n / 1000) * C];
    const end = [Math.round(goal[0] / C), Math.round(goal[1] / C)] as const;
    const h = (n: number) => Math.hypot((n % 1000) - end[0], Math.floor(n / 1000) - end[1]);
    const first = id(Math.round(start[0] / C), Math.round(start[1] / C));
    const cost = new Map([[first, 0]]);
    const came = new Map<number, number>();
    const open = new Set([first]);
    while (open.size) {
      let cur = -1;
      let best = Infinity;
      for (const n of open) {
        const f = cost.get(n)! + h(n);
        if (f < best) [best, cur] = [f, n];
      }
      if (h(cur) < 1.5) {
        const pts: Pt[] = [goal];
        for (let n: number | undefined = cur; n !== undefined; n = came.get(n)) pts.unshift(at(n));
        return this.straighten([start, ...pts.slice(1)]);
      }
      open.delete(cur);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          if (!dx && !dy) continue;
          const cx = (cur % 1000) + dx;
          const cy = Math.floor(cur / 1000) + dy;
          if (cx < 0 || cy < 0 || !this.walkable(cx * C, cy * C)) continue;
          const next = id(cx, cy);
          const c = cost.get(cur)! + Math.hypot(dx, dy);
          if (c < (cost.get(next) ?? Infinity)) {
            cost.set(next, c);
            came.set(next, cur);
            open.add(next);
          }
        }
    }
    return [];
  }

  private straighten(pts: Pt[]): Pt[] {
    const out: Pt[] = [];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.clear(pts[i]!, pts[j]!)) j--;
      out.push(pts[j]!);
      i = j;
    }
    return out;
  }
}
