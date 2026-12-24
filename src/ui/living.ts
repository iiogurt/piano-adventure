import type { Life } from '../content/life';
import type { Sky } from '../core/weather';

/**
 * Makes one painting move: leaves sway, clouds drift, water falls, strings glint, and the weather passes over.
 * What moves is written in a second small picture with three bands: leaves, clouds and falling water,
 * then strings, ground and sky, then water, lamps and northern lights.
 */
const SHADER = `#version 300 es
precision highp float;
in vec2 at; out vec4 color;
uniform sampler2D pic, life; uniform vec2 size; uniform float t, shown, pulse, bow;
uniform float wind, mist, rain, sun, wet, snow, runs, swell, roof;
uniform vec2 sunAt, bowAt, stream, heart;
uniform vec4 swings[6], chest[2]; uniform vec2 rises;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.3) * .29 + noise(p * 4.3 + 1.7) * .16; }
vec3 band(vec2 p, float n) { vec2 u = clamp(p / size, .002, .998); return texture(life, vec2(u.x, (u.y + n) / 3.)).rgb; }
vec3 what(vec2 p) { return band(p, 0.); }
vec3 where_(vec2 p) { return band(p, 1.); }
vec3 paint(vec2 p) { return texture(pic, p / size).rgb; }
/** Something that flows for ever: two copies on their way, each fading in while the other fades out. */
vec4 flow(vec2 p, vec2 way, float turns, int kind) {
  float a = fract(t * turns), b = fract(a + .5), w = abs(2. * a - 1.);
  vec2 pa = p - way * (a - .5), pb = p - way * (b - .5);
  float ma = what(pa)[kind] * (1. - where_(pa).r), mb = what(pb)[kind] * (1. - where_(pb).r);
  return vec4(mix(paint(pa), paint(pb), w), min(ma, mb));
}
void main() {
  vec2 p = at * size;
  vec3 m = what(p), g = where_(p), e = band(p, 2.);
  float water = e.r * runs;
  float beat = pulse * exp(-pow((distance(p, heart) - (1. - pulse) * 1500.) / 210., 2.));
  float gust = wind * (.35 + .9 * noise(vec2(p.x * .0016 - t * .45, p.y * .0012 + t * .05)));
  vec2 sway = vec2(sin(t * 1.5 + p.x * .011 + p.y * .007) + .5 * sin(t * 2.9 + p.y * .023), .45 * cos(t * 1.9 + p.x * .015));
  sway += .35 * vec2(sin(t * 5.1 + p.x * .09 + p.y * .05), cos(t * 4.3 + p.y * .08));
  vec2 q = p + (sway + vec2(gust * 1.4, 0.)) * m.r * (.9 + 4.2 * gust);

  // Water bends what is seen in it. It is squeezed, because we look at it from the side.
  vec2 bend = vec2(noise(p * vec2(.022, .06) - stream * vec2(.022, .06) * t + vec2(0., t * .5)), noise(p * vec2(.028, .075) - stream * vec2(.028, .075) * t + vec2(9., -t * .6))) - .5;
  q += bend * (7. + 6. * rain + 26. * beat) * water;
  q += swell * vec2(sin(t * .8 + p.x * .007 + p.y * .012), .8 * cos(t * .95 + p.x * .009 - p.y * .006)) * water;

  // Whatever hangs swings a little, more in the wind, and more when somebody plays.
  for (int i = 0; i < 6; i++) {
    vec4 s = swings[i];
    if (s.w == 0.) break;
    vec2 d = p - s.xy;
    float on = smoothstep(1., .78, abs(d.x) / s.z) * step(0., d.y) * (1. - smoothstep(1., 1.12, d.y / s.w));
    float k = float(i);
    float a = (.01 + .016 * wind + .05 * pulse) * sin(t * (1.5 + .23 * k) + k * 2.1);
    q += vec2(a * d.y, -a * d.x) * on;
  }
  // A chest that rises, and a head.
  for (int i = 0; i < 2; i++) if (chest[i].z > 0.) q.y += (i == 0 ? rises.x : rises.y) * smoothstep(1., .45, length((p - chest[i].xy) / chest[i].zw));
  vec3 c = paint(q);
  vec4 sky = flow(p, vec2(54., -5.), .042 + .02 * wind, 1);
  c = mix(c, sky.rgb, m.g * sky.a * (1. - g.r));
  vec4 falls = flow(p, vec2(2., 58.), .85, 2);
  c = mix(c, falls.rgb, m.b * falls.a);
  c += m.b * .3 * smoothstep(.45, .95, noise(vec2(p.x * .3, p.y * .035 - t * 4.2)));

  // Light runs along the strings, and a wave of it answers whenever somebody plays.
  float run = pow(noise(vec2(p.x * .007 - t * .5, p.y * .004 + 3.)), 3.) * 1.7;
  c += vec3(1., .76, .36) * g.r * (run + 2.2 * beat) * (.3 + .7 * shown);

  // Water glitters, along the way it runs.
  vec2 w = p - stream * t;
  float glint = smoothstep(.6, .86, noise(w * vec2(.045, .19) + vec2(t * .25, 0.))) * smoothstep(.35, .75, noise(w * vec2(.011, .03) + vec2(4., t * .45)));
  c += vec3(.8, .92, .95) * glint * water * (.1 + .16 * sun + .1 * dot(c, vec3(.33)));
  c += vec3(.7, .85, .8) * beat * water * .16;

  // Lamps and fires flicker, each in its own way.
  float flick = noise(vec2(p.x * .011 + t * 2.6, p.y * .013 + t * .7));
  c *= 1. + e.g * vec3(.5, .38, .2) * (flick - .35 + 1.2 * beat);

  // Northern lights hang in folds.
  float fold = noise(vec2(p.x * .006 + .6 * noise(vec2(p.x * .004, t * .12)) - t * .03, t * .05));
  float curtain = smoothstep(.35, .8, fold) * (.6 + .4 * noise(vec2(p.x * .06 + t * .3, p.y * .004)));
  c += mix(vec3(.2, .95, .6), vec3(.6, .35, .9), smoothstep(150., 0., p.y)) * curtain * e.b * (.34 + .5 * pulse) * shown;

  // Shadows of clouds wander over the stones.
  float solid = 1. - g.b;
  c *= 1. - .3 * sun * solid * (1. - roof) * smoothstep(.46, .7, fbm(p * vec2(.0017, .0026) - vec2(t * .022, t * .006)));
  // Wet stone is darker, and holds pieces of the sky.
  float pool = g.g * wet * smoothstep(.5, .62, fbm(p * vec2(.007, .014)));
  float ring = rain * .5 * sin(40. * noise(p * vec2(.05, .09) + t * 1.4));
  c *= 1. - .2 * wet * solid;
  c = mix(c, vec3(.62, .66, .68) * (.9 + .12 * ring) + .1 * sun, pool * .38);
  c *= mix(vec3(1.), vec3(.66, .74, .82), rain * (.75 - .5 * snow));

  // A rainbow, behind everything that stands in front of the sky.
  float band = (distance(p, bowAt) - 760.) / 74.;
  vec3 hues = clamp(vec3(1.5 - abs(band * 4. - 3.), 1.4 - abs(band * 4. - 2.), 1.5 - abs(band * 4. - 1.)), 0., 1.);
  c += hues * bow * .22 * m.g * smoothstep(0., .15, band) * smoothstep(1., .85, band);

  // Sun between the clouds, falling in from the upper right.
  vec2 ray = p - sunAt;
  float turn = atan(ray.x, ray.y);
  float beam = smoothstep(.3, .75, noise(vec2(turn * 13. + t * .03, t * .06))) * (.55 + .45 * noise(vec2(turn * 37. - t * .05, 2.)));
  beam *= exp(-length(ray) / 1500.) * sun;
  c = 1. - (1. - c) * (1. - vec3(1., .8, .5) * beam * .42);

  float veil = (1. - .7 * roof) * smoothstep(.36, .82, fbm(p * vec2(.0019, .0034) + vec2(-t * .016, t * .004)) + .12 * sin(t * .1));
  c = mix(c, vec3(.74, .8, .82), clamp(veil * mist * (.62 - .25 * g.g), 0., 1.));

  // Before a place wakes, it is grey.
  float l = dot(c, vec3(.2126, .7152, .0722));
  vec3 grey = ((mix(vec3(l), c, .18) * .66 - .5) * .95 + .5) * .72 + vec3(.157, .243, .345) * .28;
  color = vec4(mix(grey, c, shown), 1.);
}`;
const PLACE = `#version 300 es
in vec2 p; out vec2 at; void main() { at = vec2(p.x, p.y); gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); }`;

/** Everything the painting needs to know about this moment. */
export interface Moment {
  life: Life;
  t: number;
  shown: number;
  /** Fades from 1 after every note. */
  pulse: number;
  sky: Sky;
  bow: number;
  /** Where the note was played. */
  heart: readonly [number, number];
  runs: boolean;
  /** Parts that breathe, and how far up they are. */
  sleeper?: readonly { at: readonly number[]; up: number }[];
}

/** Without a graphics card, or on one that cannot keep up, the painting simply stands still. */
export class Living {
  readonly canvas = document.createElement('canvas');
  private gl: WebGL2RenderingContext | null = null;
  private spots = new Map<string, WebGLUniformLocation | null>();
  private held: HTMLImageElement | null = null;
  private films: WebGLTexture[] = [];
  private slow = 0;
  private last = 0;
  /** 1 paints every frame, 2 every other one, 0 gives up. */
  private every = 1;
  private n = 0;

  constructor(private w: number, private h: number) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.gl = null;
    });
    this.canvas.addEventListener('webglcontextrestored', () => this.prepare());
    this.prepare();
  }
  private prepare(): void {
    this.held = null;
    this.films = [];
    this.spots.clear();
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: import.meta.env.MODE !== 'e2e' });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, PLACE], [gl.FRAGMENT_SHADER, SHADER]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return console.warn('The painting stands still:', gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['pic', 'life', 'size', 't', 'shown', 'pulse', 'bow', 'wind', 'mist', 'rain', 'sun', 'wet', 'snow', 'runs', 'swell', 'roof', 'sunAt', 'bowAt', 'stream', 'heart', 'swings', 'chest', 'rises']) this.spots.set(name, gl.getUniformLocation(program, name));
    gl.uniform1i(this.spots.get('pic')!, 0);
    gl.uniform1i(this.spots.get('life')!, 1);
    gl.uniform2f(this.spots.get('size')!, this.w, this.h);
    this.gl = gl;
  }
  private hold(pic: HTMLImageElement, life: HTMLImageElement): void {
    const gl = this.gl!;
    for (const [unit, image] of [[0, pic], [1, life]] as const) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, (this.films[unit] ??= gl.createTexture()!));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    }
    this.held = pic;
  }
  /** Paints this moment. False if the still picture has to do. */
  paint(pic: HTMLImageElement, map: HTMLImageElement, now: Moment): boolean {
    const { life, t, shown, pulse, sky, bow } = now;
    const { gl } = this;
    if (!gl || gl.isContextLost() || !this.every) return false;
    if (import.meta.env.MODE !== 'e2e') {
      // A long frame now and then is normal. Two seconds of them are not. The clock counts, because `dt` is capped.
      const clock = performance.now();
      const real = (clock - this.last) / 1000;
      this.last = clock;
      if (real < 3) this.slow = Math.max(0, this.slow + (real > 1 / 26 ? real : -real));
      if (this.slow > 2) {
        this.slow = 0;
        this.every = this.every === 1 && real < 0.1 ? 2 : 0;
        if (!this.every) return false;
      }
    }
    if (this.held !== pic) this.hold(pic, map);
    else if (this.n++ % this.every) return true;
    const set = (name: string, v: number) => gl.uniform1f(this.spots.get(name)!, v);
    set('t', t);
    set('shown', shown);
    set('pulse', pulse);
    set('bow', life.bow ? bow : 0);
    set('snow', life.climate === 'snow' ? 1 : 0);
    set('roof', life.climate === 'indoors' ? 1 : 0);
    set('runs', now.runs ? 1 : 0);
    set('swell', life.swell ?? 0);
    const spot = (name: string, [x, y]: readonly [number, number]) => gl.uniform2f(this.spots.get(name)!, x, y);
    spot('sunAt', life.sun);
    spot('bowAt', life.bow ?? [0, 0]);
    spot('stream', life.stream ?? [0, 0]);
    spot('heart', now.heart);
    const hung = new Float32Array(24);
    life.swings?.forEach((s, i) => hung.set(s, i * 4));
    gl.uniform4fv(this.spots.get('swings')!, hung);
    const chest = new Float32Array(8);
    now.sleeper?.forEach((s, i) => chest.set(s.at, i * 4));
    gl.uniform4fv(this.spots.get('chest')!, chest);
    gl.uniform2f(this.spots.get('rises')!, now.sleeper?.[0]?.up ?? 0, now.sleeper?.[1]?.up ?? 0);
    for (const k of ['wind', 'mist', 'rain', 'sun', 'wet'] as const) set(k, sky[k]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }
}
