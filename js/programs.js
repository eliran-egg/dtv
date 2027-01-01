// What plays on the screens. Ids 0–7 are programmes drawn by the shader and match GENRES in
// languages.js (news … cooking); 8 is the D-TV screen in the middle of the wall; 9 is a
// network's ident: its logo out of img/channels.webp, untouched, on a plain ground.

export const PALETTES = [
  // deep, main, second, light — all taken from the logo's turquoise → purple run
  ['#02323d', '#05dcdf', '#1f7fe6', '#d6fffb'],
  ['#08245c', '#2391f2', '#05dcdf', '#d3f1ff'],
  ['#141a6b', '#4f6cf0', '#21c4ea', '#dfe6ff'],
  ['#27116b', '#7a42ee', '#35a9f0', '#ebe0ff'],
  ['#3c0a66', '#a42ae4', '#5b62f2', '#f6dcff'],
  ['#4b0757', '#cf35e8', '#7c3cf0', '#ffe0fb'],
];

export const VERT = /* glsl */ `
  attribute vec4 iCur;    // programme, palette, tile, atlas
  attribute vec4 iNext;
  attribute vec4 iState;  // swap 0–1, power 0–1, seed, brightness
  uniform float uMirror;
  varying vec2 vUv; varying vec4 vCur; varying vec4 vNext; varying vec4 vState;
  varying float vDepth; varying float vDrop;
  void main() {
    vUv = uv; vCur = iCur; vNext = iNext; vState = iState;
    vec4 world = instanceMatrix * vec4(position, 1.0);
    vDrop = world.y;
    if (uMirror > .5) world.y = -world.y;
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

export const FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime, uMirror, uGate, uFogNear, uFogFar;
  uniform sampler2D uWorld, uSetA, uSetB, uSymbol, uChannels;
  uniform vec3 uPal[24];
  uniform vec3 uGround;
  varying vec2 vUv; varying vec4 vCur; varying vec4 vNext; varying vec4 vState;
  varying float vDepth; varying float vDrop;

  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  float fill(float d, float s) { return 1. - smoothstep(-s, s, d); }

  vec3 news(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    vec3 col = mix(a, b, smoothstep(0., 1.5, p.x + p.y * .6));
    vec2 q = (p - vec2(.72, .58)) * vec2(1.78, 1.); float r = length(q) / .46;
    col = mix(col, mix(c, l, .25), (1. - smoothstep(1.0, 1.02, r)) * .9);
    if (r < 1.) {
      float z = sqrt(1. - r * r); vec2 s = q / .46;
      float lon = atan(s.x, z) + t * .35, lat = asin(clamp(s.y, -1., 1.));
      float g = max(smoothstep(.43, .47, abs(fract(lon * 1.91) - .5)), smoothstep(.42, .47, abs(fract(lat * 1.91) - .5)));
      float land = smoothstep(.1, .25, sin(lon * 2.3 + 1.2 * sin(lat * 3.)) * cos(lat * 2.7 + sin(lon * 1.7)));
      col = mix(col, b, land * .75); col = mix(col, l, g * .55); col *= .62 + .38 * z;
    }
    return col;
  }
  vec3 sport(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    float hz = .7; vec3 col = mix(a, mix(a, c, .6), smoothstep(hz, 1.1, p.y));
    for (int i = 0; i < 4; i++) { vec2 k = (p - vec2(.14 + .24 * float(i), .93)) * vec2(1.78, 1.); col += l * .016 / (dot(k, k) * 22. + .05); }
    if (p.y < hz) {
      float d = .34 / (hz - p.y + .02); float x = (p.x - .5) * d * 2.1;
      col = mix(b, mix(b, a, .38), mix(step(.5, fract(d * .9 + t * .25)), .5, smoothstep(1.2, 3.2, d)));
      float ring = abs(length(vec2(x, (d - 1.05) * 1.5)) - .62);
      col = mix(col, l, 1. - smoothstep(.02, .045, ring)); col = mix(col, l, 1. - smoothstep(.015, .035, abs(d - 1.05)));
    }
    float u = fract(t * .28 + .2); vec2 k = (p - vec2(-.1 + u * 1.2, .34 + 2. * u * (1. - u))) * vec2(1.78, 1.);
    return mix(col, vec3(1.), fill(length(k) - .055, .006));
  }
  vec3 film(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    vec3 col = mix(l, b, smoothstep(.25, .95, p.y)); vec2 q = (p - vec2(.34, .6)) * vec2(1.78, 1.);
    col = mix(col, vec3(1.), fill(length(q) - .19, .006));
    for (int i = 0; i < 4; i++) {
      float f = float(i), x = p.x * (1.3 + f * .5) + t * .03 * (1. + f) + f * 7.3;
      float h = .62 - f * .145 + .09 * sin(x * 3.1) + .05 * sin(x * 7.3 + 1.) + .02 * sin(x * 17.);
      col = mix(col, mix(c, a, f / 3.), fill(p.y - h, .006));
    }
    return col;
  }
  vec3 series(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    vec3 col = mix(c, a, smoothstep(.1, 1.05, p.y)); vec2 q = (p - vec2(.76, .76)) * vec2(1.78, 1.);
    col = mix(col, l, fill(length(q) - .12, .006));
    for (int i = 0; i < 3; i++) {
      float f = float(i), n = 9. - f * 2., x = p.x * n + t * .1 * (1. + f) + f * 31., id = floor(x), h = .3 + .42 * hash(id + f * 9.) - f * .1;
      vec2 cell = vec2(fract(x), p.y); vec3 body = mix(b, a, .35 + f * .32);
      vec2 w = vec2(cell.x * 4., p.y * 20.); float lit = step(.52, hash(floor(w.x) + floor(w.y) * 13. + id * 7. + floor(t * .25 + hash(id) * 4.)));
      vec2 wf = fract(w); lit *= step(.25, wf.x) * step(wf.x, .78) * step(.3, wf.y) * step(wf.y, .74);
      body = mix(body, l, lit * (.35 + f * .3)); col = mix(col, body, step(p.y, h) * step(.04, cell.x));
    }
    return col;
  }
  vec3 kids(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    vec3 col = b; vec2 s = p * vec2(1.78, 1.);
    col = mix(col, mix(b, l, .35), step(.5, fract(atan(s.y - .1, s.x - .9) * 2.55 + t * .05)));
    for (int i = 0; i < 4; i++) {
      float f = float(i), j = abs(sin(t * (1.5 + f * .23) + f * 1.7)); vec2 q = s - vec2(.26 + f * .43, .56 + .22 * j);
      float sq = 1. + .16 * (j - .5); q *= vec2(sq, 1. / sq); float r = .155 + .03 * hash(f + 2.);
      vec3 k = i == 0 ? a : i == 1 ? c : i == 2 ? l : a; col = mix(col, k, fill(box(q, vec2(r), r * (i == 2 ? .5 : 1.)), .006));
      vec2 e = vec2(abs(q.x) - .05, q.y - .035); col = mix(col, vec3(1.), fill(length(e) - .036, .005));
      col = mix(col, vec3(.03, .03, .12), fill(length(e - vec2(0., -.006)) - .018, .004));
    }
    return col;
  }
  vec3 music(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    vec3 col = mix(a, a * .6, p.y); float n = 15., x = p.x * n, id = floor(x);
    float h = .13 + .3 * abs(sin(t * (1.6 + hash(id) * 2.2) + id)) + .16 * abs(sin(t * 3.1 + id * .6));
    vec2 q = vec2((fract(x) - .5) * 1.78 / n, p.y - .55); col = mix(col, mix(b, l, smoothstep(0., n, id)), fill(box(q, vec2(.036, h * .8), .036), .004));
    return mix(col, c, fill(abs(length((p - vec2(.5, .55)) * vec2(1.78, 1.)) - .2 - fract(t * .5) * .95) - .008, .004) * (1. - fract(t * .5)));
  }
  vec3 nature(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    vec3 col = mix(b, l, smoothstep(.55, 1.05, p.y));
    for (int i = 0; i < 5; i++) {
      float f = float(i), h = .8 - f * .17 + .05 * sin(p.x * (5. + f) + t * (.5 + f * .16) + f * 2.) + .018 * sin(p.x * 15. - t + f);
      vec3 k = mix(mix(b, l, .4), a, f / 4.); col = mix(col, mix(k, l, .6 * smoothstep(.022, 0., abs(p.y - h))), fill(p.y - h, .006));
    }
    return col;
  }
  vec3 cooking(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    vec3 col = mix(a, a * .55, length(p - .5) * 1.2); vec2 q = (p - vec2(.5, .56)) * vec2(1.78, 1.); float r = length(q), g = atan(q.y, q.x);
    float f = .1 + .035 * sin(g * 16. + sin(t * 3.) * .6) + .022 * sin(g * 9. - t * 5.) + .014 * sin(t * 9. + g * 4.);
    float in0 = .27; float body = smoothstep(in0 - .01, in0, r) * (1. - smoothstep(in0 + f * .7, in0 + f * 1.25, r));
    col = mix(col, mix(l, b, smoothstep(in0, in0 + f, r)), body); col = mix(col, c, fill(abs(r - .22) - .022, .005));
    return mix(col, b, fill(abs(r - .1) - .012, .005));
  }
  vec3 dtv(vec2 p, float t, vec3 a, vec3 b, vec3 c, vec3 l) {
    vec2 q = (p - .5) * vec2(1.78, 1.); vec3 col = vec3(.022, .032, .078);
    vec2 d = vec2(max(q.x - .05, 0.), q.y); float r = q.x < .05 ? max(abs(q.y), -q.x + .0) : length(d);
    float w = fract(r * 3.4 - t * .3), fade = smoothstep(.36, .62, r);
    vec3 run = mix(vec3(.02, .88, .89), vec3(.64, .13, .88), clamp(p.x * .7 + (1. - p.y) * .45, 0., 1.));
    col = mix(col, run, (1. - smoothstep(.035, .06, abs(w - .5))) * fade * .9);
    vec2 s = q / .78 + .5; if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1.) { vec4 k = texture2D(uSymbol, s); col = mix(col, k.rgb, k.a); }
    return col;
  }

  vec3 ident(vec2 p, float t, float tile, vec3 a, vec3 b, vec3 c, vec3 l) {
    // the network's own ground where the sheet has one, the wall's colour where it is clear
    vec3 col = mix(a, mix(b, c, .5), clamp(.18 + .5 * p.y + .22 * p.x, 0., .78));
    float push = 1.07 + .05 * sin(t * .5); vec2 q = clamp((p - .5) / push + .5, .006, .994), cell = vec2(mod(tile, 8.), floor(tile / 8. + .001));
    vec4 k = texture2D(uChannels, vec2((cell.x + q.x) / 8., 1. - (cell.y + 1. - q.y) / 7.), uMirror * 2.5); // premultiplied
    col = col * (1. - k.a) + k.rgb;
    float sweep = fract(t * .13) * 2.6 - .8, band = p.x + (p.y - .5) * .5 - sweep; // a light passing over the glass
    return col + vec3(.10, .12, .15) * smoothstep(.16, 0., abs(band));
  }

  vec3 programme(vec4 who, vec2 p, float seed) {
    int id = int(who.x + .5), k = int(who.y + .5) * 4; float t = uTime + seed * 20.;
    vec3 a = uPal[k], b = uPal[k + 1], c = uPal[k + 2], l = uPal[k + 3], col;
    if (id == 0) col = news(p, t, a, b, c, l); else if (id == 1) col = sport(p, t, a, b, c, l);
    else if (id == 2) col = film(p, t, a, b, c, l); else if (id == 3) col = series(p, t, a, b, c, l);
    else if (id == 4) col = kids(p, t, a, b, c, l); else if (id == 5) col = music(p, t, a, b, c, l);
    else if (id == 6) col = nature(p, t, a, b, c, l); else if (id == 7) col = cooking(p, t, a, b, c, l);
    else if (id == 8) return dtv(p, t, a, b, c, l); else return ident(p, t, floor(who.z + .5), a, b, c, l);
    // the word sits on its own darkened ground, whatever is playing behind it
    col = mix(col, a * .55, smoothstep(.62, .0, p.y) * .86);
    float tile = floor(who.z + .5); vec2 cell = vec2(mod(tile, 4.), floor(tile / 4. + .001)); vec2 inset = clamp(p, .004, .996);
    float ink; // canvas rows run down, v runs up
    if (who.w < .5) ink = texture2D(uWorld, vec2((cell.x + inset.x) / 4., 1. - (cell.y + 1. - inset.y) / 4.), uMirror * 2.5).r;
    else { vec2 v = vec2((cell.x + inset.x) / 4., 1. - (cell.y + 1. - inset.y) / 2.); ink = who.w < 1.5 ? texture2D(uSetA, v, uMirror * 2.5).r : texture2D(uSetB, v, uMirror * 2.5).r; }
    return mix(col, vec3(1.), ink);
  }

  void main() {
    vec2 p = vUv; vec2 c = (p - .5) * vec2(1.78, 1.);
    float aa = fwidth(c.y) * .8, edge = box(c, vec2(.89, .5), .045), alpha = fill(edge, aa);
    if (alpha < .02) discard;
    // changing channel: the picture folds to a line of light and the next one opens out of it
    float s = vState.x, open = s < .5 ? 1. - s * 2. : s * 2. - 1.; open = open * open * (3. - 2. * open) * vState.y;
    vec2 q = vec2(p.x, (p.y - .5) / max(open, .004) + .5);
    vec3 col = vec3(.012, .016, .035);
    if (q.y > 0. && q.y < 1.) col = programme(s < .5 ? vCur : vNext, q, vState.z);
    float shut = 1. - open; col += vec3(.75, .95, 1.) * exp(-abs(p.y - .5) * mix(8., 90., shut)) * shut * smoothstep(0., .25, open + vState.y * .2) * 1.3;
    col *= vState.w;
    col = mix(col, vec3(.02, .863, .875), uGate * step(7.5, vCur.x) * step(vCur.x, 8.5));
    float rim = smoothstep(-.016, -.006, edge); col = mix(col, vec3(.01, .014, .03), rim * (1. - uGate));
    col += vec3(.35, .55, .75) * smoothstep(-.005, -.001, edge) * .35 * (1. - uGate);
    col = mix(col, uGround, smoothstep(uFogNear, uFogFar, vDepth) * .8);
    if (uMirror > .5) { float f = exp(-vDrop * .95) * .42; gl_FragColor = vec4(pow(col, vec3(1.15)) * f * alpha, 1.); }
    else gl_FragColor = vec4(col, alpha);
  }
`;
