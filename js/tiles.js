// The words on the screens, drawn once into a canvas and read by the shader.
import * as THREE from '../vendor/three.module.min.js';

const TILE = { w: 512, h: 288 };

export function atlas(cols, rows) {
  const c = document.createElement('canvas'); c.width = cols * TILE.w; c.height = rows * TILE.h;
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.NoColorSpace; texture.anisotropy = 8; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { ctx: c.getContext('2d'), texture, cols };
}

// One screen's words: large in its own language, small in Hebrew.
export function tile(atlas, i, big, small, lang) {
  const { ctx, cols } = atlas, x = (i % cols) * TILE.w, y = Math.floor(i / cols) * TILE.h;
  const plain = /^[A-Za-z\u0590-\u05ff ]+$/.test(big), pad = 30, side = lang.rtl;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, TILE.w, TILE.h); ctx.clip(); ctx.fillStyle = '#000'; ctx.fillRect(x, y, TILE.w, TILE.h);
  ctx.fillStyle = '#fff'; ctx.direction = side ? 'rtl' : 'ltr'; ctx.textAlign = side ? 'right' : 'left'; ctx.textBaseline = 'alphabetic';
  const face = (s) => plain ? `800 ${s}px "Leon Wide", sans-serif` : `800 ${s}px "Noto World", "Leon Wide", sans-serif`;
  let size = plain ? 84 : 92; ctx.font = face(size);
  size = Math.min(size, size * (TILE.w - pad * 2) / ctx.measureText(big).width); ctx.font = face(size);
  ctx.fillText(big, side ? x + TILE.w - pad : x + pad, y + TILE.h - 40);
  ctx.direction = 'rtl'; ctx.textAlign = side ? 'right' : 'left'; ctx.font = '600 27px "Leon Product", sans-serif';
  ctx.fillText(small, side ? x + TILE.w - pad : x + pad, y + TILE.h - 48 - size * (side || lang.id === 'ar' ? 1.02 : 0.86));
  ctx.restore();
}
