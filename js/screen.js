// The one big screen beside the list of programmes. Same picture engine as the wall, one quad.
import * as THREE from '../vendor/three.module.min.js';
import { LANGUAGES, GENRES } from './languages.js';
import { PALETTES, FRAG } from './programs.js';
import { atlas, tile } from './tiles.js';

const MIXED = [1, 2, 3, 4, 5, 6, 4, 2]; // until a language is chosen, every programme speaks another one
const COLOURS = [1, 0, 5, 3, 4, 2, 0, 5];

export class Screen {
  constructor(canvas, { still }) {
    this.still = still; this.time = 3; this.swap = 1; this.now = 0;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    this.renderer.setPixelRatio(1); this.renderer.setSize(innerWidth < 760 ? 960 : 1440, innerWidth < 760 ? 540 : 810, false);
    this.words = atlas(4, 2); this.speak(null);
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
    this.u = {
      uTime: { value: 0 }, uMirror: { value: 0 }, uGate: { value: 0 }, uFogNear: { value: 50 }, uFogFar: { value: 60 },
      uWorld: { value: blank }, uSetA: { value: this.words.texture }, uSetB: { value: blank }, uSymbol: { value: blank }, uChannels: { value: blank },
      uGround: { value: new THREE.Color(0) }, uPal: { value: PALETTES.flat().map((c) => new THREE.Color(c).convertLinearToSRGB()) },
      cur: { value: new THREE.Vector4(...this.look(0)) }, next: { value: new THREE.Vector4(...this.look(0)) }, state: { value: new THREE.Vector4(1, 1, 0, 1) },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.u, fragmentShader: FRAG, depthTest: false,
      vertexShader: `uniform vec4 cur, next, state; varying vec2 vUv; varying vec4 vCur; varying vec4 vNext; varying vec4 vState; varying float vDepth; varying float vDrop;
        void main() { vUv = uv; vCur = cur; vNext = next; vState = state; vDepth = 0.; vDrop = 0.; gl_Position = vec4(position.xy, 0., 1.); }`,
    });
    this.scene = new THREE.Scene(); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material); quad.frustumCulled = false; this.scene.add(quad);
    this.camera = new THREE.Camera(); this.draw();
  }
  look(g) { return [g, COLOURS[g], g, 1]; }
  get light() { return PALETTES[COLOURS[this.now]][1]; }

  speak(lang) {
    GENRES.forEach((name, g) => { const l = LANGUAGES[lang ?? MIXED[g]]; tile(this.words, g, l.words[g], l.id === 'he' ? '' : name, l); });
    this.words.texture.needsUpdate = true; if (this.u) this.draw();
  }
  show(g) {
    if (g === this.now) return;
    this.u.cur.value.set(...this.look(this.now)); this.u.next.value.set(...this.look(g)); this.now = g; this.swap = this.still ? 1 : 0; this.draw();
  }
  tick(dt) { this.time += dt; this.swap = Math.min(1, this.swap + dt / 0.42); this.draw(); }
  draw() { this.u.uTime.value = this.time; this.u.state.value.x = this.swap; this.renderer.render(this.scene, this.camera); }
}
