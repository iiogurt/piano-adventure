import { FACES, RIGS, type Beat, type Rig } from '../content/rigs';

const MAX = 10;
const EDGE = 0.16;
/** Bends a drawing around its joints. Every pixel asks where it came from, so nothing tears. */
const SHADER = `#version 300 es
precision highp float;
in vec2 p0; out vec4 color;
uniform sampler2D pic; uniform vec2 size; uniform float t; uniform vec3 body;
uniform vec4 region[${MAX}], joint[${MAX}], shift[${MAX}]; uniform int parts;
uniform vec4 eye[2]; uniform float lid; uniform float cheek; uniform float light;
void main() {
  vec2 p = p0;
  p.y += body.z;
  float up = clamp((size.y - p.y) / size.y, 0., 1.2);
  p.x -= body.x * up * up;
  p.y = size.y - (size.y - p.y) / (1. + body.y);
  for (int i = 0; i < parts; i++) {
    float w = 1. - smoothstep(.35, 1., length((p - region[i].xy) / region[i].zw));
    if (w <= 0.) continue;
    vec2 q = p - shift[i].xy * w;
    float a = -joint[i].z * w;
    vec2 d = q - joint[i].xy;
    p = joint[i].xy + vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y);
    p.x += shift[i].z * w * sin(p.y * .045 - t * 1.7) ;
  }
  float lash = 0.;
  if (lid > 0.) for (int i = 0; i < 2; i++) {
    float dx = (p.x - eye[i].x) / eye[i].z;
    if (eye[i].z <= 0. || abs(dx) >= 1.) continue;
    float h = eye[i].w * sqrt(1. - dx * dx);
    float side = cheek > 0. ? -1. : 1.;
    float y = (p.y - eye[i].y) * side, fold = -h * 2.3, line = -h + lid * 2. * h;
    if (y > fold && y < line) {
      lash = max(lash, smoothstep(line - eye[i].w * .3, line, y) * .55 * lid);
      p.y = eye[i].y + side * (fold + (y - fold) / (line - fold) * (-h - fold));
    }
  }
  vec2 uv = p / size;
  // The detail comes from the screen, not from the bent place: where that jumps, a graphics card
  // would reach for the blurriest copy and draw a thin line around the picture.
  color = textureGrad(pic, uv, dFdx(p0) * .62 / size, dFdy(p0) * .62 / size);
  vec2 rim = smoothstep(vec2(0.), vec2(1.5), min(p, size - p));
  color *= rim.x * rim.y;
  color.rgb = min(color.rgb * light * (1. - lash), color.a);
}`;
const PLACE = `#version 300 es
in vec2 at; out vec2 p0; uniform vec4 frame;
void main() { p0 = frame.xy + at * frame.zw; gl_Position = vec4(at.x * 2. - 1., 1. - at.y * 2., 0., 1.); }`;

export const wander = (t: number, seed: number): number => (Math.sin(t + seed * 7.1) + Math.sin(t * 1.618 + seed * 3.3) * 0.7 + Math.sin(t * 0.43 + seed) * 0.5) / 2.2;
/** Eyes close about every four seconds, now and then twice. */
export const lid = (t: number): number => {
  const shut = (x: number) => (x < 0 || x > 0.2 ? 0 : x < 0.07 ? x / 0.07 : x < 0.1 ? 1 : (0.2 - x) / 0.1);
  const turn = Math.floor(t / 3.7);
  const x = t - turn * 3.7 - 1.2 * Math.abs(Math.sin(turn * 12.9));
  return Math.max(shut(x), turn % 4 === 1 ? shut(x - 0.3) : 0);
};
const offset = (id: string) => [...id].reduce((a, c) => a + c.charCodeAt(0) * 1.37, 0);

interface Mood { greeted: number; near: number }

/** Moves the villagers and the faces beside the words. Without WebGL 2 the drawings simply stand still. */
export class Puppets {
  private canvas = document.createElement('canvas');
  private gl: WebGL2RenderingContext | null = null;
  private spots = new Map<string, WebGLUniformLocation | null>();
  private pics = new Map<string, WebGLTexture>();
  private moods = new Map<string, Mood>();
  private t = 0;
  private music = 0;
  private speech = 0;

  constructor() {
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.gl = null;
    });
    this.canvas.addEventListener('webglcontextrestored', () => this.prepare());
    this.prepare();
  }
  private prepare(): void {
    this.pics.clear();
    this.spots.clear();
    const gl = this.canvas.getContext('webgl2', {
      premultipliedAlpha: true,
      // Without a graphics card this would cost more than it gives. The browser tests have none, and still want to see it.
      failIfMajorPerformanceCaveat: import.meta.env.MODE !== 'e2e',
    });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, PLACE], [gl.FRAGMENT_SHADER, SHADER]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.bindAttribLocation(program, 0, 'at');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return console.warn('The villagers stand still:', gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['size', 't', 'body', 'region', 'joint', 'shift', 'parts', 'eye', 'lid', 'cheek', 'light', 'frame']) this.spots.set(name, gl.getUniformLocation(program, name));
    this.gl = gl;
  }

  tick(dt: number): void {
    this.t += dt;
    this.music *= Math.exp(-dt * 5);
    this.speech = Math.max(0, this.speech - dt);
  }
  /** Everybody notices a note. */
  hear(): void {
    this.music = 1;
  }
  say(text: string): void {
    this.speech = Math.min(3.2, 0.5 + text.length * 0.028);
  }

  private beat(id: string, rig: Rig, close: boolean, talks: boolean): Beat {
    const t = this.t + offset(id);
    const m = this.moods.get(id) ?? { greeted: -99, near: 0 };
    this.moods.set(id, m);
    if (close && m.near < 0.02 && this.t - m.greeted > rig.act.lasts + 1) m.greeted = this.t;
    m.near += ((close ? 1 : 0) - m.near) * 0.06;
    const { lasts, every } = rig.act;
    const own = t % (every + lasts);
    const since = this.t - m.greeted;
    const u = since < lasts ? since / lasts : since > lasts + 1.5 && own < lasts ? own / lasts : 0;
    return {
      t, near: m.near, music: this.music,
      drift: (speed, seed = 0) => wander(t * speed, seed),
      act: Math.sin(Math.PI * u) ** 2,
      pulses: (n) => (u > 0 && u < 1 ? Math.sin(Math.PI * n * u) ** 2 : 0),
      talk: talks && this.speech > 0 ? Math.min(1, this.speech * 4) * Math.abs(Math.sin(t * 9.5) * (0.6 + 0.4 * Math.sin(t * 3.7))) : 0,
    };
  }
  /** Renders into the shared canvas. Returns whether that worked. */
  private render(key: string, pic: HTMLImageElement, rig: Rig, b: Beat, w: number, h: number, frame: [number, number, number, number]): boolean {
    const { gl } = this;
    if (!gl || gl.isContextLost()) return false;
    const { canvas } = this;
    if (canvas.width < w || canvas.height < h) {
      canvas.width = Math.max(canvas.width, w);
      canvas.height = Math.max(canvas.height, h);
    }
    let tex = this.pics.get(key);
    if (!tex) {
      this.pics.set(key, (tex = gl.createTexture()));
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.viewport(0, canvas.height - h, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const at = (n: string) => this.spots.get(n) ?? null;
    const moves = rig.parts.map((p) => p.move(b));
    const body = rig.body(b);
    gl.uniform2f(at('size'), pic.width, pic.height);
    gl.uniform1f(at('t'), b.t);
    gl.uniform3f(at('body'), body.lean ?? 0, body.stretch ?? 0, body.hop ?? 0);
    gl.uniform1i(at('parts'), rig.parts.length);
    gl.uniform4fv(at('region'), rig.parts.flatMap((p) => p.at));
    gl.uniform4fv(at('joint'), rig.parts.flatMap((p, i) => [...(p.joint ?? [p.at[0], p.at[1]]), moves[i]!.turn ?? 0, 0]));
    gl.uniform4fv(at('shift'), moves.flatMap((m) => [m.x ?? 0, m.y ?? 0, m.ripple ?? 0, 0]));
    gl.uniform4fv(at('eye'), [...(rig.eyes ?? []).flat(), 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 8));
    gl.uniform1f(at('lid'), rig.eyes ? lid(b.t) : 0);
    gl.uniform1f(at('cheek'), rig.cheek ? 1 : 0);
    gl.uniform1f(at('light'), rig.light ?? 1);
    gl.uniform4f(at('frame'), ...frame);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }
  /** Draws a villager with the feet at 0, 0. `scale` is how many real pixels one unit takes. */
  villager(g: CanvasRenderingContext2D, id: string, pic: HTMLImageElement, h: number, scale: number, close: boolean): boolean {
    const rig = RIGS[id];
    if (!rig) return false;
    const m = pic.height * EDGE;
    const k = h / pic.height;
    const [fw, fh] = [pic.width + 2 * m, pic.height + m];
    const [w, y] = [Math.ceil(fw * k * scale), Math.ceil(fh * k * scale)];
    if (!this.render(id, pic, rig, this.beat(id, rig, close, false), w, y, [-m, -m, fw, fh])) return false;
    g.drawImage(this.canvas, 0, 0, w, y, (-fw * k) / 2, -fh * k, fw * k, fh * k);
    return true;
  }
  /** Draws the face beside the words. */
  face(out: HTMLCanvasElement, who: string, pic: HTMLImageElement, still: boolean): void {
    const rig = FACES[who];
    const g = out.getContext('2d');
    const [cw, ch] = [out.clientWidth, out.clientHeight];
    if (!rig || !g || !cw) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.round(cw * dpr), Math.round(ch * dpr)];
    if (out.width !== w || out.height !== h) [out.width, out.height] = [w, h];
    const k = rig.wide / pic.width;
    const [x, y] = rig.shift ?? [(cw - rig.wide) / 2, 0];
    g.clearRect(0, 0, w, h);
    if (!still && this.render(`face ${who}`, pic, rig, this.beat(`face ${who}`, rig, false, true), w, h, [-x / k, -y / k, cw / k, ch / k])) g.drawImage(this.canvas, 0, 0, w, h, 0, 0, w, h);
    else g.drawImage(pic, x * dpr, y * dpr, rig.wide * dpr, pic.height * k * dpr);
  }
}
