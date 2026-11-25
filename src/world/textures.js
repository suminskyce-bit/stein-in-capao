import * as THREE from 'three';
import { rng } from '../core/util.js';

// Todas as texturas são desenhadas em canvas na hora (sem imagens externas).

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(canvas, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function speckle(ctx, w, h, r, count, colors, size = [1, 2.5], alpha = [0.15, 0.5]) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha[0] + r() * (alpha[1] - alpha[0]);
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    const s = size[0] + r() * (size[1] - size[0]);
    ctx.fillRect(r() * w, r() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

export function asphaltTexture() {
  const [c, x] = makeCanvas(512, 512);
  const r = rng(11);
  x.fillStyle = '#4c4f55';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) {
    x.globalAlpha = 0.06 + r() * 0.08;
    x.fillStyle = r() > 0.5 ? '#3a3c41' : '#5b5e63';
    x.beginPath();
    x.ellipse(r() * 512, r() * 512, 20 + r() * 70, 10 + r() * 40, r() * 3, 0, Math.PI * 2);
    x.fill();
  }
  speckle(x, 512, 512, r, 9000, ['#2f3135', '#6a6d73', '#7d8086', '#3d3f44'], [1, 2.2]);
  x.globalAlpha = 0.25;
  x.strokeStyle = '#2a2b2e';
  for (let i = 0; i < 6; i++) {
    x.lineWidth = 0.8 + r();
    x.beginPath();
    let px = r() * 512;
    let py = r() * 512;
    x.moveTo(px, py);
    for (let k = 0; k < 6; k++) {
      px += (r() - 0.5) * 60;
      py += (r() - 0.5) * 60;
      x.lineTo(px, py);
    }
    x.stroke();
  }
  x.globalAlpha = 1;
  return toTexture(c);
}

export function bikeLaneTexture() {
  const [c, x] = makeCanvas(256, 256);
  const r = rng(12);
  x.fillStyle = '#a5473e';
  x.fillRect(0, 0, 256, 256);
  speckle(x, 256, 256, r, 3500, ['#8a3a33', '#bd5a50', '#6f2f29', '#c9675c'], [1, 2]);
  return toTexture(c);
}

/** Calçadão de pedra portuguesa branca com as ondas pretas da orla. Tile = 8.5m x 12m. */
export function calcadaoTexture() {
  const W = 512;
  const H = 768;
  const [c, x] = makeCanvas(W, H);
  const r = rng(13);
  x.fillStyle = '#e9e6de';
  x.fillRect(0, 0, W, H);
  // pedrinhas
  for (let yy = 0; yy < H; yy += 7) {
    for (let xx = 0; xx < W; xx += 7) {
      const v = 215 + Math.floor(r() * 30);
      x.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
      x.fillRect(xx + r() * 1.5, yy + r() * 1.5, 5 + r() * 1.5, 5 + r() * 1.5);
    }
  }
  // ondas pretas (formas de "barbatana" que atravessam o calçadão)
  const band = (phase, amp, thick) => {
    x.beginPath();
    for (let yy = 0; yy <= H; yy += 4) {
      const t = (yy / H) * Math.PI * 2 + phase;
      const cx = W * (0.5 + amp * Math.sin(t));
      const th = W * thick * (0.55 + 0.45 * Math.cos(t * 2 + 0.6));
      if (yy === 0) x.moveTo(cx - th, yy);
      else x.lineTo(cx - th, yy);
    }
    for (let yy = H; yy >= 0; yy -= 4) {
      const t = (yy / H) * Math.PI * 2 + phase;
      const cx = W * (0.5 + amp * Math.sin(t));
      const th = W * thick * (0.55 + 0.45 * Math.cos(t * 2 + 0.6));
      x.lineTo(cx + th, yy);
    }
    x.closePath();
    x.fill();
  };
  x.save();
  x.fillStyle = '#2b2b2e';
  band(0, 0.27, 0.15);
  band(Math.PI, 0.3, 0.05);
  x.restore();
  // textura de pedrinha sobre o preto
  const img = x.getImageData(0, 0, W, H).data;
  for (let yy = 0; yy < H; yy += 7) {
    for (let xx = 0; xx < W; xx += 7) {
      const idx = (Math.min(H - 1, yy + 3) * W + Math.min(W - 1, xx + 3)) * 4;
      if (img[idx] < 90) {
        const v = 35 + Math.floor(r() * 30);
        x.fillStyle = `rgb(${v},${v},${v + 4})`;
        x.fillRect(xx + r() * 1.5, yy + r() * 1.5, 5 + r() * 1.5, 5 + r() * 1.5);
      }
    }
  }
  // rejunte
  x.globalAlpha = 0.18;
  x.fillStyle = '#9b958a';
  for (let yy = 0; yy < H; yy += 7) x.fillRect(0, yy, W, 1);
  for (let xx = 0; xx < W; xx += 7) x.fillRect(xx, 0, 1, H);
  x.globalAlpha = 1;
  return toTexture(c);
}

/** Mosaico da praça (rosa-dos-ventos e ondas) — usado no piso da Praça do Letreiro. */
export function pracaTexture() {
  const S = 1024;
  const [c, x] = makeCanvas(S, S);
  const r = rng(14);
  x.fillStyle = '#ece8df';
  x.fillRect(0, 0, S, S);
  for (let yy = 0; yy < S; yy += 8) {
    for (let xx = 0; xx < S; xx += 8) {
      const v = 214 + Math.floor(r() * 30);
      x.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
      x.fillRect(xx + r() * 2, yy + r() * 2, 6, 6);
    }
  }
  x.fillStyle = '#2d2d30';
  x.save();
  x.translate(S / 2, S / 2);
  for (let i = 0; i < 4; i++) {
    x.rotate(Math.PI / 2);
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(60, -60);
    x.lineTo(0, -430);
    x.lineTo(-60, -60);
    x.closePath();
    x.fill();
  }
  x.fillStyle = '#8f9196';
  for (let i = 0; i < 4; i++) {
    x.rotate(Math.PI / 2);
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(30, -30);
    x.lineTo(0, -220);
    x.closePath();
    x.fill();
  }
  x.restore();
  x.strokeStyle = '#2d2d30';
  x.lineWidth = 26;
  x.beginPath();
  x.arc(S / 2, S / 2, 470, 0, Math.PI * 2);
  x.stroke();
  return toTexture(c, { repeat: false });
}

export function grassTexture() {
  const [c, x] = makeCanvas(512, 512);
  const r = rng(15);
  x.fillStyle = '#6f9a4a';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    x.globalAlpha = 0.12 + r() * 0.15;
    x.fillStyle = r() > 0.5 ? '#5a843a' : '#8fae5c';
    x.beginPath();
    x.ellipse(r() * 512, r() * 512, 15 + r() * 60, 10 + r() * 40, r() * 3, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  for (let i = 0; i < 9000; i++) {
    const g = 100 + Math.floor(r() * 80);
    x.strokeStyle = `rgba(${g - 40},${g + 20},${g - 70},0.5)`;
    const px = r() * 512;
    const py = r() * 512;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + (r() - 0.5) * 3, py - 3 - r() * 4);
    x.stroke();
  }
  return toTexture(c);
}

export function sandTexture(wet = false) {
  const [c, x] = makeCanvas(512, 512);
  const r = rng(wet ? 17 : 16);
  x.fillStyle = wet ? '#b8a27c' : '#e3cf9f';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 50; i++) {
    x.globalAlpha = 0.08 + r() * 0.1;
    x.fillStyle = r() > 0.5 ? (wet ? '#a08a65' : '#d4bd8a') : wet ? '#c7b38e' : '#efdfb5';
    x.beginPath();
    x.ellipse(r() * 512, r() * 512, 20 + r() * 80, 10 + r() * 30, r() * 3, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 0.12;
  x.strokeStyle = wet ? '#8d7756' : '#c9b07c';
  for (let i = 0; i < 26; i++) {
    x.lineWidth = 1 + r() * 2;
    x.beginPath();
    const y0 = r() * 512;
    for (let xx = 0; xx <= 512; xx += 16) x.lineTo(xx, y0 + Math.sin(xx * 0.03 + i) * 6);
    x.stroke();
  }
  x.globalAlpha = 1;
  speckle(x, 512, 512, r, 7000, wet ? ['#9a8562', '#cbb994', '#7f6d50'] : ['#cdb684', '#f5e8c6', '#b89f6f', '#fff4d8'], [1, 2]);
  return toTexture(c);
}

export function sidewalkTexture() {
  const [c, x] = makeCanvas(256, 256);
  const r = rng(18);
  x.fillStyle = '#b9b6ae';
  x.fillRect(0, 0, 256, 256);
  speckle(x, 256, 256, r, 2500, ['#a4a199', '#cfccc4', '#97948d'], [1, 2]);
  x.strokeStyle = '#8f8c85';
  x.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i, 256);
    x.stroke();
    x.beginPath();
    x.moveTo(0, i);
    x.lineTo(256, i);
    x.stroke();
  }
  return toTexture(c);
}

export const FACADE_STYLES = [
  { id: 'branco', wall: '#eeeeea', trim: '#d6d6d0', glass: ['#5d7f96', '#7fa3b8'], balcony: true, frame: '#ffffff' },
  { id: 'vidroAzul', wall: '#2f6aa8', trim: '#dfe9f2', glass: ['#2b5d97', '#5f93c9'], curtain: true },
  { id: 'tijolo', wall: '#a2523c', trim: '#f1ebe0', glass: ['#3e4c58', '#6c8090'], brick: true, frame: '#f4efe6' },
  { id: 'verde', wall: '#d9e3d4', trim: '#4f8a6a', glass: ['#3c6f66', '#6fa59a'], balcony: true, frame: '#4f8a6a' },
  { id: 'bege', wall: '#d8c3a0', trim: '#7b5b3e', glass: ['#4f5d66', '#7c8c95'], balcony: true, frame: '#f2e8d6' },
  { id: 'cinza', wall: '#8d9399', trim: '#d0d4d8', glass: ['#28343f', '#4e6273'], curtain: true },
  { id: 'obra', wall: '#9a9792', trim: '#77736d', construction: true },
];

/** Fachada: tile de 4 vãos x 4 andares (14m x 12m). */
export function facadeTexture(style, seed = 1) {
  const S = 512;
  const [c, x] = makeCanvas(S, S);
  const r = rng(seed * 31 + 7);
  const cw = S / 4;
  const ch = S / 4;
  x.fillStyle = style.wall;
  x.fillRect(0, 0, S, S);
  if (style.brick) {
    for (let yy = 0; yy < S; yy += 8) {
      for (let xx = (yy / 8) % 2 ? -8 : 0; xx < S; xx += 16) {
        const v = r() * 30 - 15;
        x.fillStyle = `rgb(${162 + v},${82 + v * 0.5},${60 + v * 0.3})`;
        x.fillRect(xx + 1, yy + 1, 14, 6);
      }
    }
  }
  if (style.construction) {
    for (let fy = 0; fy < 4; fy++) {
      for (let fx = 0; fx < 4; fx++) {
        const px = fx * cw;
        const py = fy * ch;
        const open = r() < 0.35;
        if (open) {
          x.fillStyle = '#2c2a28';
          x.fillRect(px + 10, py + 14, cw - 20, ch - 22);
        } else {
          for (let yy = py + 14; yy < py + ch - 8; yy += 7) {
            for (let xx = px + 10 + ((yy / 7) % 2 ? 4 : 0); xx < px + cw - 10; xx += 12) {
              const v = r() * 40 - 20;
              x.fillStyle = `rgb(${178 + v},${74 + v * 0.4},${52})`;
              x.fillRect(xx, yy, 10, 5);
            }
          }
          if (r() < 0.4) {
            x.fillStyle = '#3a3734';
            x.fillRect(px + 40, py + 40, 48, 50);
          }
        }
        x.fillStyle = '#b5b2ab';
        x.fillRect(px, py + ch - 10, cw, 10);
        x.fillRect(px, py, 10, ch);
      }
    }
    return toTexture(c);
  }
  if (style.curtain) {
    for (let fy = 0; fy < 4; fy++) {
      const py = fy * ch;
      const grd = x.createLinearGradient(0, py, 0, py + ch);
      grd.addColorStop(0, style.glass[1]);
      grd.addColorStop(1, style.glass[0]);
      x.fillStyle = grd;
      x.fillRect(0, py + 10, S, ch - 12);
      x.fillStyle = style.trim;
      x.fillRect(0, py + ch - 12, S, 12);
      x.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 16; i++) x.fillRect(i * 32, py + 10, 3, ch - 22);
      x.fillStyle = 'rgba(255,255,255,0.10)';
      x.beginPath();
      x.moveTo(r() * S, py + 10);
      x.lineTo(r() * S + 80, py + 10);
      x.lineTo(r() * S, py + ch - 12);
      x.fill();
    }
    return toTexture(c);
  }
  for (let fy = 0; fy < 4; fy++) {
    for (let fx = 0; fx < 4; fx++) {
      const px = fx * cw;
      const py = fy * ch;
      const big = style.balcony && fx % 2 === 0;
      const wx = px + (big ? 12 : 26);
      const ww = cw - (big ? 24 : 52);
      const wy = py + 22;
      const wh = ch - (big ? 30 : 54);
      x.fillStyle = style.frame || style.trim;
      x.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      const grd = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
      grd.addColorStop(0, style.glass[1]);
      grd.addColorStop(1, style.glass[0]);
      x.fillStyle = grd;
      x.fillRect(wx, wy, ww, wh);
      // cortinas / persianas
      const k = r();
      if (k < 0.3) {
        x.fillStyle = ['#e8dcc6', '#f3f0ea', '#cfd8dc', '#f6e1c3'][Math.floor(r() * 4)];
        x.fillRect(wx, wy, ww * (0.3 + r() * 0.4), wh);
      } else if (k < 0.45) {
        x.fillStyle = '#c9c5bd';
        for (let yy = wy; yy < wy + wh * (0.4 + r() * 0.6); yy += 5) x.fillRect(wx, yy, ww, 3);
      }
      x.fillStyle = 'rgba(255,255,255,0.15)';
      x.fillRect(wx + 2, wy + 2, ww * 0.25, wh - 4);
      x.fillStyle = style.frame || style.trim;
      x.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      if (style.balcony) {
        x.fillStyle = style.trim;
        x.fillRect(px, py + ch - 14, cw, 14);
      }
    }
  }
  return toTexture(c);
}

const SHOP_NAMES = [
  ['PADARIA', '#c0392b'],
  ['FARMÁCIA', '#16a085'],
  ['SORVETERIA', '#e84393'],
  ['XIS DO LITORAL', '#e67e22'],
  ['IMOBILIÁRIA MAR', '#2c3e50'],
  ['SURF SHOP', '#2980b9'],
  ['AÇAÍ DA ORLA', '#6c3483'],
  ['MERCADINHO', '#27ae60'],
  ['LANCHERIA', '#d35400'],
  ['ÓTICA SOL', '#8e44ad'],
];

/** Térreo com lojas, garagens e portarias. Tile 28m x 4m (4 módulos). */
export function groundFloorTexture(seed = 1) {
  const W = 1024;
  const H = 146;
  const [c, x] = makeCanvas(W, H);
  const r = rng(seed * 13 + 3);
  x.fillStyle = '#d9d4ca';
  x.fillRect(0, 0, W, H);
  const mw = W / 4;
  for (let i = 0; i < 4; i++) {
    const px = i * mw;
    const kind = r();
    if (kind < 0.45) {
      const [name, color] = SHOP_NAMES[Math.floor(r() * SHOP_NAMES.length)];
      x.fillStyle = color;
      x.fillRect(px + 6, 8, mw - 12, 30);
      x.fillStyle = '#fff';
      x.font = 'bold 20px Nunito, Arial, sans-serif';
      x.textAlign = 'center';
      x.fillText(name, px + mw / 2, 30);
      const grd = x.createLinearGradient(0, 44, 0, H);
      grd.addColorStop(0, '#7f9fb3');
      grd.addColorStop(1, '#3d5466');
      x.fillStyle = grd;
      x.fillRect(px + 10, 44, mw - 20, H - 48);
      x.fillStyle = 'rgba(255,255,255,0.25)';
      x.fillRect(px + 14, 48, 30, H - 56);
      x.fillStyle = '#555';
      x.fillRect(px + mw / 2 - 2, 44, 4, H - 48);
      // toldo listrado
      for (let k = 0; k < 10; k++) {
        x.fillStyle = k % 2 ? '#ffffff' : color;
        x.fillRect(px + 6 + k * ((mw - 12) / 10), 38, (mw - 12) / 10, 8);
      }
    } else if (kind < 0.8) {
      x.fillStyle = '#9ea3a8';
      x.fillRect(px + 14, 30, mw - 28, H - 30);
      x.fillStyle = '#868b90';
      for (let yy = 34; yy < H; yy += 8) x.fillRect(px + 14, yy, mw - 28, 2);
      x.fillStyle = '#3c3c3c';
      x.font = 'bold 13px Arial';
      x.textAlign = 'center';
      x.fillText('GARAGEM', px + mw / 2, 24);
    } else {
      x.fillStyle = '#5b4636';
      x.fillRect(px + 70, 34, mw - 140, H - 34);
      x.fillStyle = '#c8a97e';
      x.fillRect(px + 74, 38, mw - 148, H - 42);
      x.fillStyle = '#2c3e50';
      x.font = 'bold 15px Nunito, Arial';
      x.textAlign = 'center';
      x.fillText(['ED. GAIVOTA', 'RES. ATLÂNTICO', 'ED. NORDESTÃO', 'RES. CORAIS', 'ED. MARESIA'][Math.floor(r() * 5)], px + mw / 2, 26);
      x.fillStyle = '#4f7a3a';
      x.fillRect(px + 8, H - 26, 56, 26);
      x.fillRect(px + mw - 64, H - 26, 56, 26);
    }
    x.fillStyle = '#bdb7ab';
    x.fillRect(px, 0, 4, H);
  }
  return toTexture(c);
}

/** Muro grafitado da obra (arte abstrata original, cores de verão). */
export function muralTexture(seed = 3) {
  const [c, x] = makeCanvas(1024, 128);
  const r = rng(seed);
  const grd = x.createLinearGradient(0, 0, 1024, 0);
  grd.addColorStop(0, '#ff6b6b');
  grd.addColorStop(0.25, '#feca57');
  grd.addColorStop(0.5, '#48dbfb');
  grd.addColorStop(0.75, '#ff9ff3');
  grd.addColorStop(1, '#1dd1a1');
  x.fillStyle = grd;
  x.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 40; i++) {
    x.globalAlpha = 0.5 + r() * 0.5;
    x.fillStyle = ['#222f3e', '#ee5253', '#0abde3', '#10ac84', '#ff9f43', '#5f27cd', '#fff'][Math.floor(r() * 7)];
    x.beginPath();
    const px = r() * 1024;
    const py = r() * 128;
    x.ellipse(px, py, 10 + r() * 60, 6 + r() * 40, r() * 3, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  x.lineWidth = 6;
  for (let i = 0; i < 8; i++) {
    x.strokeStyle = ['#222f3e', '#fff', '#5f27cd'][i % 3];
    x.beginPath();
    let px = r() * 1024;
    x.moveTo(px, r() * 128);
    for (let k = 0; k < 5; k++) x.quadraticCurveTo(px + 40, r() * 128, (px += 60), r() * 128);
    x.stroke();
  }
  x.font = 'bold 64px "Lilita One", Impact, sans-serif';
  x.fillStyle = '#fff';
  x.strokeStyle = '#222f3e';
  x.lineWidth = 8;
  x.strokeText('VERÃO', 380, 90);
  x.fillText('VERÃO', 380, 90);
  return toTexture(c);
}

export function signTexture(text, { bg = '#ffffff', fg = '#1b2a4a', w = 512, h = 128, font = 'Lilita One', size = 64, border } = {}) {
  const [c, x] = makeCanvas(w, h);
  x.fillStyle = bg;
  x.fillRect(0, 0, w, h);
  if (border) {
    x.strokeStyle = border;
    x.lineWidth = 10;
    x.strokeRect(5, 5, w - 10, h - 10);
  }
  x.fillStyle = fg;
  x.font = `${size}px "${font}", Impact, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const lines = String(text).split('\n');
  lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.05));
  return toTexture(c, { repeat: false });
}

export function cloudTexture(seed = 1) {
  const [c, x] = makeCanvas(256, 128);
  const r = rng(seed * 101);
  for (let i = 0; i < 22; i++) {
    const px = 40 + r() * 176;
    const py = 50 + r() * 40 - Math.abs(px - 128) * 0.15;
    const rad = 18 + r() * 34;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, rad, 0, Math.PI * 2);
    x.fill();
  }
  // base levemente acinzentada
  const shade = x.createLinearGradient(0, 40, 0, 128);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(120,135,160,0.35)');
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = shade;
  x.fillRect(0, 0, 256, 128);
  return toTexture(c, { repeat: false });
}

export function stripesTexture(a, b, n = 8) {
  const [c, x] = makeCanvas(256, 32);
  for (let i = 0; i < n; i++) {
    x.fillStyle = i % 2 ? b : a;
    x.fillRect((i * 256) / n, 0, 256 / n + 1, 32);
  }
  return toTexture(c);
}

export function roofTileTexture() {
  const [c, x] = makeCanvas(256, 256);
  const r = rng(19);
  x.fillStyle = '#a84a2c';
  x.fillRect(0, 0, 256, 256);
  for (let yy = 0; yy < 256; yy += 16) {
    for (let xx = (yy / 16) % 2 ? -10 : 0; xx < 256; xx += 20) {
      const v = r() * 30 - 15;
      const g = x.createLinearGradient(0, yy, 0, yy + 16);
      g.addColorStop(0, `rgb(${190 + v},${90 + v * 0.5},${55})`);
      g.addColorStop(1, `rgb(${130 + v},${55 + v * 0.3},${35})`);
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(xx + 10, yy + 8, 10, 9, 0, 0, Math.PI * 2);
      x.fill();
    }
  }
  return toTexture(c);
}

export function woodTexture() {
  const [c, x] = makeCanvas(128, 128);
  const r = rng(20);
  x.fillStyle = '#8a5a34';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    x.strokeStyle = `rgba(${60 + r() * 40},${35 + r() * 20},${15},0.4)`;
    x.beginPath();
    const yy = r() * 128;
    x.moveTo(0, yy);
    x.bezierCurveTo(40, yy + r() * 6, 80, yy - r() * 6, 128, yy);
    x.stroke();
  }
  return toTexture(c);
}

export function brickTexture() {
  const [c, x] = makeCanvas(128, 128);
  const r = rng(21);
  x.fillStyle = '#d6c9b5';
  x.fillRect(0, 0, 128, 128);
  for (let yy = 0; yy < 128; yy += 10) {
    for (let xx = (yy / 10) % 2 ? -11 : 0; xx < 128; xx += 22) {
      const v = r() * 30 - 15;
      x.fillStyle = `rgb(${165 + v},${85 + v * 0.5},${55})`;
      x.fillRect(xx + 1, yy + 1, 20, 8);
    }
  }
  return toTexture(c);
}

/** Grade frontal do HB20: padrão paramétrico escuro. */
export function grilleTexture() {
  const [c, x] = makeCanvas(256, 128);
  x.fillStyle = '#0d0f12';
  x.fillRect(0, 0, 256, 128);
  for (let yy = 0; yy < 128; yy += 12) {
    for (let xx = (yy / 12) % 2 ? 8 : 0; xx < 256; xx += 16) {
      x.fillStyle = '#2b3038';
      x.beginPath();
      x.moveTo(xx + 8, yy);
      x.lineTo(xx + 15, yy + 6);
      x.lineTo(xx + 8, yy + 12);
      x.lineTo(xx + 1, yy + 6);
      x.closePath();
      x.fill();
      x.fillStyle = 'rgba(160,170,185,0.35)';
      x.fillRect(xx + 7, yy + 2, 2, 2);
    }
  }
  return toTexture(c, { repeat: false });
}

/** Placa padrão Mercosul. */
export function plateTexture(text = 'STE1N50') {
  const [c, x] = makeCanvas(256, 84);
  x.fillStyle = '#f4f4f2';
  x.fillRect(0, 0, 256, 84);
  x.fillStyle = '#1f4aa8';
  x.fillRect(0, 0, 256, 20);
  x.fillStyle = '#fff';
  x.font = 'bold 14px Arial';
  x.textAlign = 'center';
  x.fillText('BRASIL', 128, 15);
  x.fillStyle = '#111';
  x.font = 'bold 50px "Arial Narrow", Arial, sans-serif';
  x.fillText(text, 128, 70);
  x.strokeStyle = '#222';
  x.lineWidth = 4;
  x.strokeRect(2, 2, 252, 80);
  return toTexture(c, { repeat: false });
}
