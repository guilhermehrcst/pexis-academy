// Draws the last picture of the Home (src/lib/home/neural.ts) with WebGL 2, and plays it once. It comes with the page only when its
// place is near (page.ts). What it costs is paid once: all the lines are added up in a texture, a part at each frame, for as long as the
// device does it in time, and how many there are is what it managed. From then on a frame is that texture, the signals and the neurons.
// The curves never go back, so to show the lines up to a height of the page is to show them growing: nothing of the web is drawn twice.
// The dark theme adds light to the page; the light one takes it away, as ink does. Where this cannot be drawn, or stops being so, the
// still that came with the page is in its place.
import { columnAt, CROSSES, FORMS, LINE, lines, linesFor, MOMENTS, neurons, reach, shapeFor, signals, signalsFor, type Shape } from '../../lib/home/neural.ts';
import { still } from './seen.ts';

const STEPS = 24;
const f = (n: number): string => n.toFixed(4);
const HEAD = `#version 300 es
precision highp float;
uniform vec2 uSize; uniform float uPx, uHalf, uTime, uGaps; uniform vec2 uColumns; uniform vec3 uInk[6]; uniform bool uDark;
float column(float l) { return (uColumns.x + uColumns.y * l) * uSize.x; }
vec4 place(vec2 p) { return vec4(p / uSize * 2. - 1., 0., 1.); }
`;
// A strip along a curve between two neurons. \`span\` is the part of it that is drawn and \`wide\` how far from its middle.
const CURVE = `
layout(location=0) in vec4 aWay; layout(location=1) in vec3 aMore;
vec2 curve(float t, out vec2 side) {
  float x0 = column(aWay.x), w = column(aWay.x + 1.) - x0, y0 = uSize.y * .5 - aWay.y * uHalf, h = -(aWay.z - aWay.y) * uHalf, k = aMore.y, s = 1. - t;
  vec2 p = vec2(x0 + w * (3. * s * s * t * k + 3. * s * t * t * (1. - k) + t * t * t), y0 + h * (3. * s * t * t + t * t * t));
  vec2 v = vec2(w * (3. * s * s * k + 6. * s * t * (1. - 2. * k) + 3. * t * t * k), h * 6. * s * t);
  side = normalize(vec2(-v.y, v.x) + vec2(0., 1e-4)); return p;
}
`;
const SHADERS = {
  web: [`${HEAD}${CURVE}
uniform float uMore; out float vOff; out vec3 vInk; flat out float vHalf;
void main() {
  float t = float(gl_VertexID >> 1) / ${f(STEPS)}, e = float(gl_VertexID & 1) * 2. - 1.; vec2 side; vec2 p = curve(t, side);
  vHalf = uPx * (aMore.z > 3. ? .5 : .36); vOff = e * (vHalf + 1.);
  vec3 ink = mix(uInk[int(aWay.w)], uInk[int(aMore.x)], smoothstep(.2, .8, t));
  vInk = (uDark ? ink : 1. - ink) * aMore.z * uMore;
  gl_Position = place(p + side * vOff);
}`, `#version 300 es
precision highp float; in float vOff; in vec3 vInk; flat in float vHalf; out vec4 o;
void main() { o = vec4(vInk * clamp(vHalf + .5 - abs(vOff), 0., 1.), 1.); }`],
  page: [`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`, `${HEAD}
uniform sampler2D uWeb; uniform vec3 uPage; uniform float uWork, uGain; out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy; float l = (p.x / uSize.x - uColumns.x) / uColumns.y, gap = floor(l), u = l - gap, y = abs(p.y / uSize.y - .5) * 2.;
  float front = (uTime - gap * ${f(FORMS.column)} - y * .07 - .12 - .2 * fract(sin(floor(p.y / (uPx * 1.5)) * 12.99 + gap * 7.1) * 43758.5)) / ${f(FORMS.line)} * 1.12;
  float there = smoothstep(u, u + .1, front), tip = there * (1. - smoothstep(.0, .35, front - u)) * step(front, 1.5);
  // While it works, waves of more and less light go from edge to edge.
  float wave = pow(.5 + .5 * sin(6.2832 * (l * .31 - uTime * 1.25) + y * 1.4), 3.);
  vec3 a = texelFetch(uWeb, ivec2(p), 0).rgb * uGain * there * (1. + tip * .9 + uWork * (wave * .9 - .12));
  if (uDark) { o = vec4(uPage + (1. - uPage) * (1. - exp(-a)), 1.); return; }
  // Ink over ink of every colour would be black: where they all cross it is held to a grey.
  float most = max(a.r, max(a.g, a.b)), least = min(a.r, min(a.g, a.b));
  o = vec4(uPage * (1. - a / max(most, 1e-4) * (1. - exp(-most)) * mix(.96, .5, smoothstep(.1, .75, least / max(most, 1e-4)))), 1.);
}`],
  signal: [`${HEAD}${CURVE}
out vec2 vAt; out vec3 vInk; flat out float vHalf;
const float LASTS = ${f(CROSSES)};
void main() {
  float long_ = LASTS / uGaps, head = (uTime - aMore.z) / long_, tail = head - .85;
  if (head <= 0. || tail >= 1.) { gl_Position = vec4(2., 2., 0., 1.); return; }
  float q = float(gl_VertexID >> 1) / ${f(STEPS)}, e = float(gl_VertexID & 1) * 2. - 1., t = mix(max(tail, 0.), min(head, 1.), q); vec2 side; vec2 p = curve(t, side);
  vHalf = uPx * .7; float wide = vHalf + uPx * 3.; vAt = vec2(e * wide, 1. - (head - t) / .85); vInk = uInk[int(aWay.w)];
  gl_Position = place(p + side * vAt.x);
}`, `#version 300 es
precision highp float; uniform bool uDark; uniform float uPx, uFade; in vec2 vAt; in vec3 vInk; flat in float vHalf; out vec4 o;
void main() {
  float d = abs(vAt.x), core = clamp(vHalf + .5 - d, 0., 1.), halo = exp(-d * d / (uPx * uPx * 2.2)) * (uDark ? .2 : .1), k = vAt.y * vAt.y * uFade;
  vec3 ink = uDark ? mix(vInk, vec3(1.), .45 * vAt.y * vAt.y * vAt.y) : vInk;
  float c = (core * .9 + halo) * k; o = vec4(ink * c, c);
}`],
  // A neuron, or the light of one that a signal has just reached.
  neuron: [`${HEAD}
layout(location=0) in vec2 aAt; layout(location=1) in vec2 aLit; uniform float uDot[12]; uniform bool uLit; out vec2 vAt; flat out float vR, vThere; flat out vec3 vInk; uniform vec3 uText;
void main() {
  int l = int(aAt.x); vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float since = uTime - aLit.y;
  vR = uDot[l] * (uLit ? 1.9 : 1.);
  vThere = uLit ? (since < 0. || uTime < .01 ? 0. : exp(-since * 7.)) : smoothstep(0., .16, uTime - aAt.x * ${f(FORMS.column)} - abs(aAt.y) * .07);
  vInk = uLit ? uInk[int(aLit.x)] : uText;
  if (vThere < .01) { gl_Position = vec4(2., 2., 0., 1.); return; }
  float wide = vR + 1.; vAt = q * wide; gl_Position = place(vec2(column(aAt.x), uSize.y * .5 - aAt.y * uHalf) + vAt);
}`, `#version 300 es
precision highp float; uniform bool uDark, uLit; uniform float uFade; in vec2 vAt; flat in float vR, vThere; flat in vec3 vInk; out vec4 o;
void main() {
  float c = clamp(vR + .5 - length(vAt), 0., 1.) * vThere * (uLit ? uFade : uDark ? .82 : .6);
  o = vec4(mix(vInk, vec3(1.), uLit && uDark ? .35 : 0.) * c, c);
}`],
} as const;
type Name = keyof typeof SHADERS;
interface Made { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }

const between = (a: number, b: number, t: number): number => { const s = Math.min(1, Math.max(0, (t - a) / (b - a))); return s * s * (3 - 2 * s); };
/** A computed colour: rgb(36, 85, 214), or color(srgb 0.14 0.33 0.84) when it was mixed. */
const rgb = (said: string): number[] => (said.match(/[\d.]+/g) ?? []).slice(0, 3).map((n) => Number(n) / (said.startsWith('color(') ? 1 : 255));

/** What it is painted with, read from the page: its ground, its text, the six colours, and the six that write, for what runs over them. */
export interface Paint { dark: boolean; page: number[]; text: number[]; inks: number[]; pens: number[] }
export interface Limits { lines: number; signals: number; ratio: number }

export class Net {
  readonly gl: WebGL2RenderingContext;
  private made = {} as Record<Name, Made>;
  private shape!: Shape;
  private web: { target: WebGLFramebuffer; texture: WebGLTexture } | null = null;
  private vaos = {} as Record<'web' | 'signal' | 'neuron' | 'lit' | 'page', WebGLVertexArrayObject>;
  private buffers: WebGLBuffer[] = [];
  private count = { lines: 0, signals: 0, parts: 0, neurons: 0 };
  private size = { w: 0, h: 0, px: 1, css: 0 };
  private paint!: Paint;
  /** How many lines are in the web. */
  drawn = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly most: Limits) {
    // All of it is painted, but it does not say so: of an opaque canvas that goes under the fixed header, Chromium leaves the foot empty.
    const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('no WebGL 2');
    this.gl = gl;
    this.build();
  }
  /** All that lives in the device: made at the start, and again if the device takes it away. */
  build(): void {
    const { gl } = this;
    // The sum of thousands of faint lines needs more than eight bits. What was asked for is forgotten with the context.
    if (!(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('no place to add the lines up');
    this.web = null; this.shape = { layers: 0, rows: 0 }; this.buffers = [];
    for (const [name, [vertex, fragment]] of Object.entries(SHADERS) as [Name, readonly [string, string]][]) {
      const id = gl.createProgram()!;
      for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(id, s); gl.deleteShader(s); }
      gl.linkProgram(id);
      const known = new Map<string, WebGLUniformLocation | null>();
      this.made[name] = { id, at: (n) => { if (!known.has(n)) known.set(n, gl.getUniformLocation(id, n)); return known.get(n)!; } };
    }
    for (const name of ['web', 'signal', 'neuron', 'lit', 'page'] as const) this.vaos[name] = gl.createVertexArray()!;
  }
  /** Whether the device has made the shaders. They are made beside the page, which goes on answering, where it can tell when they are done. */
  ready(): boolean {
    const { gl } = this, beside = gl.getExtension('KHR_parallel_shader_compile'), all = Object.values(this.made);
    if (beside && !all.every(({ id }) => gl.getProgramParameter(id, beside.COMPLETION_STATUS_KHR))) return false;
    for (const { id } of all) if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`it does not link: ${gl.getProgramInfoLog(id)}`);
    return true;
  }
  private fill(vao: WebGLVertexArrayObject, data: Float32Array, fields: readonly (readonly [size: number, from: number])[], stride: number): void {
    const { gl } = this, buffer = gl.createBuffer()!;
    this.buffers.push(buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.hold(vao, fields, stride);
  }
  private hold(vao: WebGLVertexArrayObject, fields: readonly (readonly [number, number])[], stride: number): void {
    const { gl } = this;
    gl.bindVertexArray(vao);
    fields.forEach(([n, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, from * 4); gl.vertexAttribDivisor(i, 1); });
  }
  /** A new size, or new colours: the web has to be added up again. */
  set(width: number, height: number, ratio: number, paint: Paint): void {
    const { gl, most } = this, px = Math.min(ratio, most.ratio, Math.sqrt(5e6 / (width * height)));
    this.paint = paint;
    this.size = { w: Math.round(width * px), h: Math.round(height * px), px, css: width };
    const shape = shapeFor(width);
    if (shape.layers !== this.shape.layers) {
      this.shape = shape;
      for (const b of this.buffers) gl.deleteBuffer(b);
      this.buffers = [];
      const gaps = shape.layers - 1, all = signals(shape, most.signals), dots = neurons(shape);
      this.count = { lines: most.lines, signals: most.signals, parts: gaps, neurons: dots.length / 2 };
      this.fill(this.vaos.web, lines(shape, most.lines), [[4, 0], [3, 4]], LINE);
      this.fill(this.vaos.neuron, dots, [[2, 0]], 2);
      this.fill(this.vaos.signal, all, [[4, 0], [3, 4]], LINE);
      // The neuron where each part of the way begins: [layer, height, flow, when].
      const lit = new Float32Array((all.length / LINE) * 4);
      for (let k = 0, i = 0; k < all.length; k += LINE) { lit[i++] = all[k]!; lit[i++] = all[k + 1]!; lit[i++] = all[k + 3]!; lit[i++] = all[k + 6]!; }
      this.fill(this.vaos.lit, lit, [[2, 0], [2, 2]], 4);
    }
    this.release();
    const texture = gl.createTexture()!, target = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, texture); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, this.size.w, this.size.h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('no place to add it up');
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    this.web = { target, texture };
    this.drawn = 0;
  }
  private use(name: Name, time: number): Made {
    const { gl, size, paint, shape } = this, p = this.made[name];
    gl.useProgram(p.id);
    gl.uniform2f(p.at('uSize'), size.w, size.h); gl.uniform1f(p.at('uPx'), size.px); gl.uniform1f(p.at('uHalf'), size.h * 0.45);
    gl.uniform1f(p.at('uTime'), time); gl.uniform1f(p.at('uGaps'), shape.layers - 1);
    gl.uniform2f(p.at('uColumns'), columnAt(shape, 0), columnAt(shape, 1) - columnAt(shape, 0));
    gl.uniform3fv(p.at('uInk'), name === 'web' ? paint.inks : paint.pens); gl.uniform1i(p.at('uDark'), Number(paint.dark));
    return p;
  }
  get full(): boolean { return this.drawn >= this.count.lines; }
  /** Adds the next lines to the web. */
  add(n: number): void {
    const { gl, web } = this, from = this.drawn, many = Math.min(n, this.count.lines - from);
    if (!web || many <= 0) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, web.target); gl.viewport(0, 0, this.size.w, this.size.h);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(this.use('web', 0).at('uMore'), 1 / 64);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]!);
    gl.bindVertexArray(this.vaos.web);
    // A list begins where the last part ended: WebGL 2 has no first instance, so the buffer is read from there.
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, LINE * 4, from * LINE * 4); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, LINE * 4, (from * LINE + 4) * 4);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2, many);
    this.drawn += many;
  }
  /** One moment of it. After the last one nothing changes. `share` is the part of the signals that the device can take. */
  draw(time: number, share = 1): void {
    const { gl, canvas, size, web, paint, shape } = this, { wakes, works, settles, ends } = MOMENTS;
    if (!web) return;
    if (canvas.width !== size.w || canvas.height !== size.h) { canvas.width = size.w; canvas.height = size.h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, size.w, size.h);
    gl.disable(gl.BLEND);
    const page = this.use('page', time), busy = between(wakes, works, time) * (1 - between(settles, ends, time));
    gl.uniform3fv(page.at('uPage'), paint.page); gl.uniform1f(page.at('uWork'), busy);
    // The light of the whole is the same with few lines or with many, on a small page or on a large one.
    const thick = (this.drawn / (shape.layers - 1)) * 0.72 * size.px / (size.h * 0.9);
    gl.uniform1f(page.at('uGain'), (64 * (paint.dark ? 0.62 : 0.66)) / Math.max(thick, 0.35));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, web.texture); gl.uniform1i(page.at('uWeb'), 0);
    gl.bindVertexArray(this.vaos.page); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    if (paint.dark) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const some = Math.round(this.count.signals * share) * this.count.parts, plays = time > wakes && time < ends;
    const fade = 1 - between(ends - 0.25, ends, time);
    if (plays) { gl.uniform1f(this.use('signal', time).at('uFade'), fade); gl.bindVertexArray(this.vaos.signal); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2, some); }
    const dot = this.use('neuron', time);
    gl.uniform3fv(dot.at('uText'), paint.text); gl.uniform1f(dot.at('uFade'), fade);
    gl.uniform1fv(dot.at('uDot'), Array.from({ length: 12 }, (_, l) => Math.min((size.css < 600 ? 1.35 : 1.7) * size.px, (reach(shape, Math.min(l, shape.layers - 1)) * size.h * 0.9 / shape.rows) * 0.34)));
    if (plays) { gl.uniform1i(dot.at('uLit'), 1); gl.bindVertexArray(this.vaos.lit); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, some); }
    gl.uniform1i(dot.at('uLit'), 0); gl.bindVertexArray(this.vaos.neuron); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count.neurons);
  }
  /** The web is the one large thing it keeps, and a still needs it no more. */
  release(): void { if (this.web) { this.gl.deleteTexture(this.web.texture); this.gl.deleteFramebuffer(this.web.target); this.web = null; } }
  end(): void { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** Fewer lines than this are not a network. */
const FEWEST = 600;
/** Takes the place of the still, and plays once if `plays`. When it cannot, it throws, or gives the place back. */
export function start(box: HTMLElement, plays: boolean): void {
  const drawing = box.querySelector<SVGSVGElement>('svg')!, hues = [...drawing.querySelectorAll<SVGPathElement>('path[data-hue]')];
  const canvas = document.createElement('canvas');
  const width = box.clientWidth;
  const net = new Net(canvas, { lines: linesFor(width, navigator.hardwareConcurrency || 4), signals: signalsFor(width), ratio: 2 });
  const { gl } = net;
  let time: number = plays && !still.matches ? 0 : MOMENTS.ends;
  let share = 1, visible = false, lost = false, frame = 0, before = 0, later = 0;
  let between: number[] = [];
  /** At rest it is drawn twice: of one frame alone, after a pause, WebKit goes on showing the one before. */
  let owed = true;
  /** The web while it is being added up: how many lines at once, since when, and the sign that the device has done the last ones. */
  let adding: { many: number; since: number; began: number; done: WebGLSync | null } | null = null;

  const live = (on: boolean): void => { box.toggleAttribute('data-live', on); drawing.style.visibility = ''; };
  const paint = (): Paint => {
    const dark = document.documentElement.dataset['theme'] === 'dark', own = getComputedStyle(box);
    const inks = hues.flatMap((p) => rgb(getComputedStyle(p).stroke));
    return { dark, page: rgb(own.backgroundColor), text: rgb(own.color), inks, pens: dark ? inks : hues.flatMap((p) => rgb(getComputedStyle(p).color)) };
  };
  let made = false;
  /** It cannot go on: the still stays. */
  const give = (): void => { lost = true; adding = null; cancelAnimationFrame(frame); frame = 0; live(false); };
  const again = (): void => {
    if (lost) return;
    net.set(box.clientWidth, box.clientHeight, devicePixelRatio || 1, paint());
    adding = { many: 1000, since: performance.now(), began: 0, done: null }; owed = true;
    wake();
  };
  /** Adds lines for as long as they come in time. True when there is a web to show. */
  function add(now: number): boolean {
    const a = adding!;
    if (a.done) {
      if (gl.clientWaitSync(a.done, 0, 0) === gl.TIMEOUT_EXPIRED) return false;
      gl.deleteSync(a.done); a.done = null;
      const took = now - a.began;
      a.many = took < 26 ? Math.min(8000, a.many * 2) : took > 50 ? Math.max(250, a.many >> 1) : a.many;
    }
    // Who came straight here waits less.
    const enough = net.drawn >= FEWEST && now - a.since > (visible ? 350 : 900);
    if (net.full || enough) { adding = null; return true; }
    a.began = now; net.add(a.many);
    a.done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    return false;
  }
  function step(now: number): void {
    frame = 0;
    if (lost || document.hidden) return;
    // The time that passed, however late the frame: it ends when it was said to.
    const since = now - (before || now);
    before = now;
    if (!made) {
      try { made = net.ready(); } catch (e) { give(); throw e; }
      if (adding) adding.since = now;
      if (!made) { wake(); return; }
    }
    if (adding) { if (!add(now)) { wake(); return; } between = []; net.draw(time, share); live(true); }
    else if (time >= MOMENTS.ends) { owed = false; net.draw(time); }
    else if (visible) {
      time = Math.min(MOMENTS.ends, time + since / 1000);
      net.draw(time, share);
      // When frames come late there are fewer signals: the web costs the same whatever it holds.
      between.push(since);
      if (between.length === 12) { if (between.sort((a, b) => a - b)[6]! > 24) share = Math.max(0.2, share * 0.6); between = []; }
    }
    if (!adding && time >= MOMENTS.ends && !owed) { net.release(); return; }
    wake();
  }
  /** One frame at a time, and none when there is nothing to do or nobody to see it. */
  function wake(): void { if (!frame && !lost && !document.hidden && (adding || (time < MOMENTS.ends ? visible : owed))) frame = requestAnimationFrame(step); }

  box.append(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); give(); });
  // What had been seen of it is not played again.
  canvas.addEventListener('webglcontextrestored', () => { lost = false; made = false; time = MOMENTS.ends; try { net.build(); again(); } catch { give(); } });
  new IntersectionObserver((entries) => { visible = entries.at(-1)!.isIntersecting; before = 0; wake(); }, { threshold: 0.35 }).observe(box);
  document.addEventListener('visibilitychange', () => { before = 0; wake(); });
  still.addEventListener('change', () => { if (still.matches && time < MOMENTS.ends) { time = MOMENTS.ends; owed = true; wake(); } });
  let wide = width;
  // Out of the page it has no width, and nothing to draw.
  new ResizeObserver(() => { if (!box.clientWidth || box.clientWidth === wide) return; wide = box.clientWidth; clearTimeout(later); later = window.setTimeout(again, 200); }).observe(box);
  // The still has the colours of the new theme at once; it holds the place until the web has them too.
  new MutationObserver(() => { live(false); if (time > 0) time = MOMENTS.ends; again(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  addEventListener('pagehide', (e) => { if (!e.persisted) net.end(); });
  again();
}
