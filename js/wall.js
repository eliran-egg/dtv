// The wall of screens. Plain three.js: one draw for the screens, one for their bodies,
// one for the light they throw and one for their reflection in the floor.
import * as THREE from '../vendor/three.module.min.js';
import { LANGUAGES, GENRES } from './languages.js';
import { PALETTES, VERT, FRAG } from './programs.js';
import { CHANNELS } from './channels.js';
import { atlas, tile } from './tiles.js';

const ASPECT = 16 / 9, CELL = { w: 1.6, h: 0.9, gap: 0.075 };
const GROUND = '#060914';

// [column, row, span] — row 0 is the top. The 2×2 marked `gate` is the one the camera flies into.
const LANDSCAPE = {
  cols: 12, rows: 4, radius: 9.2, foot: 0.34,
  big: [[5, 1, 'gate'], [2, 0], [8, 0], [3, 2], [7, 2], [0, 2], [10, 2]],
  skip: [[0, 0], [11, 0], [5, 0], [6, 3]],
};
const PORTRAIT = {
  cols: 8, rows: 6, radius: 8, foot: 0.3,
  big: [[3, 2, 'gate'], [1, 0], [5, 1], [1, 3], [4, 4], [6, 4]],
  skip: [[0, 0], [7, 0], [3, 5]],
};

const GLOWS = LANGUAGES.flatMap((l) => CHANNELS[l.id].map((c) => c.glow));
// a phone whose browser bars leave little room above the text
const SHORT = {
  cols: 8, rows: 5, radius: 8, foot: 0.3,
  big: [[3, 1, 'gate'], [4, 3], [1, 1], [5, 1], [0, 3], [6, 3]],
  skip: [[0, 0], [7, 0], [3, 4]],
};

const ease = (x) => x * x * (3 - 2 * x);
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const mix = (a, b, t) => a + (b - a) * t;
const rand = (n) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };

export class Wall {
  constructor(canvas, { onPick, still, copy }) {
    this.copy = copy; this.canvas = canvas; this.onPick = onPick; this.still = still;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(GROUND);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0, inside: false };
    this.detail = 1; this.slow = 0; this.progress = 0; this.gate = 0; this.time = 0; this.lang = null; this.set = 1; this.nextZap = 3;
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    const loader = new THREE.TextureLoader();
    this.symbol = loader.load(new URL('../img/symbol.webp', import.meta.url).href, () => this.still && this.draw());
    this.symbol.anisotropy = 4;
    this.logos = loader.load(new URL('../img/channels.webp', import.meta.url).href, () => this.still && this.draw());
    this.logos.premultiplyAlpha = true; this.logos.anisotropy = 4;
    this.world = atlas(4, 4); this.sets = [null, atlas(4, 2), atlas(4, 2)];
    LANGUAGES.forEach((l, i) => tile(this.world, i, l.hello, l.he, l));
    this.world.texture.needsUpdate = true;
    const u = this.uniforms = {
      uTime: { value: 0 }, uGate: { value: 0 }, uFogNear: { value: 8 }, uFogFar: { value: 20 },
      uWorld: { value: this.world.texture }, uSetA: { value: this.sets[1].texture }, uSetB: { value: this.sets[2].texture },
      uSymbol: { value: this.symbol }, uChannels: { value: this.logos }, uGround: { value: new THREE.Color(GROUND).convertLinearToSRGB() },
      uPal: { value: PALETTES.flat().map((c) => new THREE.Color(c).convertLinearToSRGB()) },
    };
    this.screenMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...u, uMirror: { value: 0 } }, alphaToCoverage: true, side: THREE.DoubleSide });
    this.mirrorMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...u, uMirror: { value: 1 } }, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide });
    this.bodyMat = new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vec4 w = instanceMatrix * vec4(position,1.); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vP; void main(){ float t = clamp(vP.x * .09 + .5, 0., 1.); vec3 rim = mix(vec3(.02,.75,.8), vec3(.55,.15,.85), t); gl_FragColor = vec4(vec3(.02,.027,.055) + rim * .35 * pow(max(vN.y, 0.), 2.) + rim * .12 * abs(vN.x), 1.); }`,
    });
    this.glowMat = new THREE.ShaderMaterial({
      vertexShader: `attribute vec3 iGlow; varying vec3 vC; varying vec2 vUv; void main(){ vUv = uv; vC = iGlow; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position.xy * vec2(1.7, 2.1), -.95, 1.); }`,
      fragmentShader: `varying vec3 vC; varying vec2 vUv; void main(){ vec2 p = (vUv - .5) * 2.; vec2 d = max(abs(p) - vec2(.52, .44), 0.) / vec2(.48, .56); float g = pow(clamp(1. - length(d), 0., 1.), 2.4); gl_FragColor = vec4(vC * g, 1.); }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    });
    this.resize();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
  }

  // ---- building ----------------------------------------------------------
  build(layout) {
    this.layout = layout;
    for (const m of [this.screens, this.mirror, this.bodies, this.glow]) if (m) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); }
    const taken = new Set(layout.skip.map(([c, r]) => `${c},${r}`)), list = [];
    for (const [c, r, gate] of layout.big) { list.push({ c, r, n: 2, gate: !!gate }); for (const a of [0, 1]) for (const b of [0, 1]) taken.add(`${c + a},${r + b}`); }
    for (let r = 0; r < layout.rows; r++) for (let c = 0; c < layout.cols; c++) if (!taken.has(`${c},${r}`)) list.push({ c, r, n: 1 });
    const W = CELL.w + CELL.gap, H = CELL.h + CELL.gap, up = new THREE.Vector3(0, 1, 0);
    this.panels = list.map((p, i) => {
      const w = p.n * W - CELL.gap, h = p.n * H - CELL.gap;
      const arc = (p.c + p.n / 2 - layout.cols / 2) * W, y = layout.foot + (layout.rows - p.r - p.n / 2) * H;
      const a = arc / layout.radius, out = p.gate ? 0.12 : mix(-0.3, 0.42, rand(i + 5));
      const R = layout.radius - out, pos = new THREE.Vector3(Math.sin(a) * R, y, layout.radius - Math.cos(a) * R);
      const quat = new THREE.Quaternion().setFromAxisAngle(up, -a);
      return { ...p, i, w, h, arc, y, pos, quat, normal: new THREE.Vector3(0, 0, 1).applyQuaternion(quat), lift: 0, liftV: 0, kick: 0, swap: 1, wait: 0, power: this.still ? 1 : 0, delay: 0.25 + Math.hypot(arc, y - 2) * 0.085, cur: [8, 0, 0, 0], next: [8, 0, 0, 0], lang: 0, turn: 0, seed: rand(i + 40) };
    });
    const n = this.panels.length, plane = new THREE.PlaneGeometry(1, 1), attr = () => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aCur = attr(); this.aNext = attr(); this.aState = attr();
    plane.setAttribute('iCur', this.aCur); plane.setAttribute('iNext', this.aNext); plane.setAttribute('iState', this.aState);
    this.screens = new THREE.InstancedMesh(plane, this.screenMat, n);
    this.mirror = new THREE.InstancedMesh(plane, this.mirrorMat, n); this.mirror.instanceMatrix = this.screens.instanceMatrix;
    const body = new THREE.BoxGeometry(1, 1, 0.07); body.translate(0, 0, -0.042);
    this.bodies = new THREE.InstancedMesh(body, this.bodyMat, n); this.bodies.instanceMatrix = this.screens.instanceMatrix;
    const halo = new THREE.PlaneGeometry(1, 1); this.aGlow = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); halo.setAttribute('iGlow', this.aGlow);
    this.glow = new THREE.InstancedMesh(halo, this.glowMat, n); this.glow.instanceMatrix = this.screens.instanceMatrix;
    this.glow.renderOrder = 2; this.mirror.renderOrder = 1;
    for (const m of [this.mirror, this.bodies, this.screens, this.glow]) { m.frustumCulled = false; this.scene.add(m); }
    this.spread('genre', GENRES.length, 2); this.spread('home', LANGUAGES.length, 0); this.spread('brand', 2, 0);
    this.dress(this.lang); for (const p of this.panels) p.cur = p.next.slice();
  }

  // Deal `count` values over the wall so that equal ones land as far apart as they can.
  spread(key, count, first) {
    const order = [...this.panels].sort((a, b) => !!b.gate - !!a.gate || b.n - a.n || Math.abs(a.arc) - Math.abs(b.arc)), done = [];
    for (const p of order) {
      let best = first, far = -1;
      if (!p.gate) for (let v = 0; v < count; v++) {
        const same = done.filter((o) => o[key] === v), gap = Math.min(99 - same.length, ...same.map((o) => Math.hypot(o.arc - p.arc, o.y - p.y))) + rand(p.i * 13 + v) * 0.4;
        if (gap > far) { far = gap; best = v; }
      }
      p[key] = best; done.push(p);
    }
  }

  // ---- what each screen shows -------------------------------------------
  look(p, lang) {
    if (p.gate) return [8, 0, 0, 0];
    if (lang === null) { const k = p.lang, pal = (p.order * 5 + p.r + p.turn) % PALETTES.length; return p.logo >= 0 ? [9, pal, k * 8 + p.logo, 0] : [(p.genre + p.turn) % 8, (p.order * 5 + p.r + p.turn) % PALETTES.length, k, 0]; }
    // one language: the wall lines up into the logo's run, turquoise to purple
    const span = this.layout.cols * (CELL.w + CELL.gap), u = clamp(p.arc / (span * 0.62) + 0.5 - (p.y - 2.2) * 0.05);
    const pal = Math.min(Math.floor(u * PALETTES.length), PALETTES.length - 1); if (p.logo >= 0) return [9, pal, lang * 8 + p.logo, 0]; const g = p.genre;
    return [g, pal, g, this.set];
  }
  dress(lang) {
    const near = (p) => Math.abs(p.arc) - (p.n === 2 ? 2 : 0); // a big screen counts as closer than it is
    const order = [...this.panels].sort((a, b) => near(a) - near(b) || a.r - b.r);
    const used = {}; // the networks go to the screens nearest the middle first, each of them once
    order.forEach((p, k) => {
      p.order = k; if (lang === null) { p.lang = p.home; p.turn = 0; }
      const key = lang ?? p.lang; p.logo = -1; if (p.brand && !p.gate && (used[key] ?? 0) < 8) p.logo = used[key] = used[key] ?? 0, used[key]++;
    });
    for (const p of this.panels) p.next = this.look(p, lang);
  }

  /** lang: an index into LANGUAGES, or null for the whole world. from: the screen the change spreads out of. */
  show(lang, from) {
    if (lang === this.lang && !from) return;
    this.lang = lang;
    if (lang !== null) {
      this.set = this.set === 1 ? 2 : 1; const s = this.sets[this.set], l = LANGUAGES[lang];
      l.words.forEach((w, i) => tile(s, i, w, GENRES[i], l)); s.texture.needsUpdate = true;
    }
    const origin = from || this.panels.find((p) => p.gate);
    for (const p of this.panels) if (p.swap > 0.5) p.cur = p.next.slice();
    this.dress(lang);
    for (const p of this.panels) {
      if (this.still) { p.cur = p.next.slice(); p.swap = 1; continue; }
      p.swap = 0; p.wait = Math.hypot(p.arc - origin.arc, (p.y - origin.y) * 1.2) * 0.075; p.kicked = false;
    }
    this.nextZap = this.time + 4; if (this.still) this.draw();
  }

  zap() { // in the world view, one screen at a time wanders to another language
    const free = this.panels.filter((p) => !p.gate && p.swap === 1 && p !== this.hover); if (!free.length) return;
    const p = free[Math.floor(Math.random() * free.length)]; p.cur = p.next.slice(); p.lang = (p.lang + 1 + Math.floor(Math.random() * (LANGUAGES.length - 1))) % LANGUAGES.length;
    p.turn += 1 + Math.floor(Math.random() * 6);
    const spare = [...Array(8).keys()].filter((k) => !this.panels.some((o) => o !== p && o.lang === p.lang && o.logo === k)); p.logo = Math.random() < 0.55 && spare.length ? spare[Math.floor(Math.random() * spare.length)] : -1; p.next = this.look(p, null); p.swap = 0; p.wait = 0; p.kicked = true;
  }

  // ---- pointer -----------------------------------------------------------
  at(x, y) {
    const b = this.canvas.getBoundingClientRect(); this.ndc.set(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2);
    this.ray.setFromCamera(this.ndc, this.camera); let best = null, near = Infinity; const hit = new THREE.Vector3(), q = new THREE.Quaternion();
    for (const p of this.panels) { // against the wall at rest, so a lifted screen cannot slip out from under the pointer
      const o = this.ray.ray, d = o.direction.dot(p.normal); if (d >= 0) continue;
      const t = hit.copy(p.pos).sub(o.origin).dot(p.normal) / d; if (t <= 0 || t > near) continue;
      o.at(t, hit).sub(p.pos).applyQuaternion(q.copy(p.quat).invert());
      if (Math.abs(hit.x) < p.w / 2 && Math.abs(hit.y) < p.h / 2) { best = p; near = t; }
    }
    return best;
  }
  move(x, y) { const b = this.canvas.getBoundingClientRect(); this.pointer.tx = ((x - b.left) / b.width) * 2 - 1; this.pointer.ty = ((y - b.top) / b.height) * 2 - 1; this.hover = this.progress < 0.12 ? this.at(x, y) : null; return this.hover; }
  leave() { this.pointer.tx = this.pointer.ty = 0; this.hover = null; }
  tap(x, y) { const p = this.at(x, y); if (p) { p.kick = 1; this.onPick(p, this.lang === null && !p.gate ? p.lang : null); } return p; }

  // ---- frame -------------------------------------------------------------
  resize() {
    const b = this.canvas.parentElement.getBoundingClientRect(), w = Math.max(b.width, 1), h = Math.max(b.height, 1), tall = w / h < 0.95;
    // the wall ends where the text begins, so no words ever sit on a screen
    const fade = parseFloat(getComputedStyle(this.copy).paddingTop), words = h - this.copy.offsetHeight + fade, free = clamp((words - fade * 0.3) / h, 0.3, 0.8), head = tall ? 70 / h : 0.05;
    const layout = !tall ? LANDSCAPE : (free - head) * h < w * 0.85 ? SHORT : PORTRAIT; if (layout !== this.layout) this.build(layout);
    const cap = matchMedia('(pointer: coarse)').matches ? 1.75 : 2;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap, Math.max(1, Math.sqrt(4.2e6 / (w * h)))) * this.detail); this.renderer.setSize(w, h, false);
    const a = w / h; this.camera.aspect = a; this.tall = tall;
    const H = CELL.h + CELL.gap, top = layout.foot + layout.rows * H; this.top = top;
    if (tall) {
      this.camera.fov = 46; const t = Math.tan(THREE.MathUtils.degToRad(23)); // about three columns across
      this.dist = clamp(Math.max(5.5 / (2 * t * a), (top - layout.foot) / (2 * t * (free - head))), 11, 16); const see = 2 * t * this.dist; this.eyeY = top + see * head - see / 2;
    } else {
      this.camera.fov = 40; const t = Math.tan(THREE.MathUtils.degToRad(20));
      this.dist = clamp(Math.max(11.2 / (2 * t * a), (top - layout.foot) / (2 * t * (free - head))), 7.2, 12.5); const see = 2 * t * this.dist; this.eyeY = top + see * 0.055 - see / 2;
    }
    this.uniforms.uFogNear.value = this.dist + 0.5; this.uniforms.uFogFar.value = this.dist + 9;
    this.camera.updateProjectionMatrix(); if (this.still) this.draw();
  }

  place() {
    const gate = this.panels.find((p) => p.gate), k = this.pointer, f = this.progress, e = f < 1 ? f * f * (3 - 2 * f) : 1;
    const fit = gate.h / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), fitW = gate.w / 2 / (Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect);
    const end = gate.pos.z + Math.min(fit, fitW) * 0.5; // close enough that the screen is past every edge of the frame
    const y = mix(Math.max(this.eyeY, 0.25), gate.pos.y, ease(clamp(f * 1.5))), look = mix(this.eyeY, gate.pos.y, ease(clamp(f * 1.5))), calm = 1 - e;
    const sway = this.still ? 0 : Math.sin(this.time * 0.22) * 0.16;
    this.camera.position.set((k.x * 0.75 + sway) * calm, Math.max(y - k.y * 0.28 * calm, 0.2), mix(this.dist, end, Math.pow(e, 1.25)));
    this.camera.lookAt(k.x * 0.35 * calm, look, 0);
  }

  tick(dt) {
    if (this.lost) return;
    // a device that cannot keep up gets fewer pixels, not fewer frames
    this.slow = mix(this.slow, dt, 0.04); if (this.slow > 0.036 && this.time > 2 && this.detail > 0.6 && !this.fixed) { this.detail -= 0.15; this.slow = 0.016; this.resize(); }
    this.time += dt; const k = this.pointer, s = 1 - Math.exp(-dt * 4); k.x += (k.tx - k.x) * s; k.y += (k.ty - k.y) * s;
    if (this.lang === null && this.time > this.nextZap && this.progress < 0.5) { this.zap(); this.nextZap = this.time + 0.9 + Math.random() * 0.9; }
    for (const p of this.panels) {
      if (p.power < 1) { p.delay -= dt; if (p.delay <= 0) p.power = Math.min(1, p.power + dt / 0.55); }
      if (p.swap < 1) { p.wait -= dt; if (p.wait <= 0) { if (!p.kicked) { p.kick = 1; p.kicked = true; } p.swap = Math.min(1, p.swap + dt / 0.62); } }
      const goal = (p === this.hover ? 0.5 : 0) + p.kick * 0.42; p.kick = Math.max(0, p.kick - dt * 2.6);
      p.liftV += ((goal - p.lift) * 130 - p.liftV * 17) * Math.min(dt, 0.033); p.lift += p.liftV * Math.min(dt, 0.033);
    }
    this.draw();
  }

  draw() {
    if (!this.panels) return;
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), size = new THREE.Vector3(), c = new THREE.Color();
    for (const p of this.panels) {
      const bob = this.still ? 0 : Math.sin(this.time * (0.5 + p.seed * 0.4) + p.seed * 20) * 0.025;
      v.copy(p.pos).addScaledVector(p.normal, p.lift + bob); const g = 1 + p.lift * 0.05; m.compose(v, p.quat, size.set(p.w * g, p.h * g, 1)); this.screens.setMatrixAt(p.i, m);
      const light = (this.hover && this.hover !== p ? 0.72 : 1) ; p.light = mix(p.light ?? 1, light, 0.12);
      this.aCur.setXYZW(p.i, ...p.cur); this.aNext.setXYZW(p.i, ...p.next); this.aState.setXYZW(p.i, p.swap, ease(p.power), p.seed, p.light);
      const show = p.swap < 0.5 ? p.cur : p.next; c.set((show[0] === 9 && GLOWS[show[2]]) || PALETTES[show[1]][1]).convertLinearToSRGB(); const q = 0.5 * p.power * p.light * (1 - this.gate);
      this.aGlow.setXYZ(p.i, c.r * q, c.g * q, c.b * q);
    }
    for (const a of [this.aCur, this.aNext, this.aState, this.aGlow, this.screens.instanceMatrix]) a.needsUpdate = true;
    this.gate = ease(clamp((this.progress - 0.72) / 0.24)); this.uniforms.uGate.value = this.gate;
    this.uniforms.uTime.value = this.still ? 6 : this.time; this.place(); this.renderer.render(this.scene, this.camera);
  }
}
