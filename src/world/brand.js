import { makeCanvas, toTexture } from './textures.js';
import { rng } from '../core/util.js';
import { PHOTOS } from '../data/photos.js';

// Marca da Concolores: o escudo oficial (public/textures/concolores.png, sem metadados) e os
// quadros ilustrados da sala do CEO. As texturas nascem com um desenho provisório e se redesenham
// quando o escudo termina de carregar, então nada precisa esperar o download.

const CREST_URL = `${import.meta.env?.BASE_URL || '/'}textures/concolores.png`;
let crestImg = null;
const waiting = [];

function withCrest(fn) {
  if (typeof Image === 'undefined') return;
  if (crestImg?.complete && crestImg.naturalWidth) {
    fn(crestImg);
    return;
  }
  waiting.push(fn);
  if (crestImg) return;
  crestImg = new Image();
  crestImg.onload = () => waiting.splice(0).forEach((f) => f(crestImg));
  crestImg.src = CREST_URL;
}


/** Troca o desenho provisório pela foto quando ela carregar (recorte "cover" + legenda). */
function swapToPhoto(c, x, tex, url, caption, extra) {
  if (typeof Image === 'undefined') return;
  const img = new Image();
  img.onload = () => {
    const { width: w, height: h } = c;
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * k;
    const ih = img.naturalHeight * k;
    x.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
    if (caption) {
      x.fillStyle = 'rgba(0,0,0,0.45)';
      x.fillRect(0, h - 34, w, 34);
      x.fillStyle = '#fff';
      x.font = '700 20px "Lilita One", sans-serif';
      x.textAlign = 'left';
      x.fillText(caption, 12, h - 10);
    }
    extra?.();
    tex.needsUpdate = true;
  };
  img.src = url;
}

const GREEN = '#1f6b2e';
const RED = '#e3161b';
const YELLOW = '#f5c518';

function tricolor(x, x0, y, w, h) {
  [GREEN, RED, YELLOW].forEach((c, i) => {
    x.fillStyle = c;
    x.fillRect(x0 + (w / 3) * i, y, w / 3 + 1, h);
  });
}

// placa larga: escudo + nome (topo do prédio, recepção)
export function logoTexture(w = 1024, h = 256) {
  const [c, x] = makeCanvas(w, h);
  const tex = toTexture(c, { repeat: false });
  const draw = (img) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#0b1410';
    x.fillRect(0, 0, w, h);
    const ch = h * 0.9;
    const cw = img ? ch * (img.naturalWidth / img.naturalHeight) : ch * 0.74;
    if (img) x.drawImage(img, h * 0.12, (h - ch) / 2, cw, ch);
    else {
      x.fillStyle = GREEN;
      x.beginPath();
      x.moveTo(h * 0.12, h * 0.1);
      x.lineTo(h * 0.12 + cw, h * 0.1);
      x.lineTo(h * 0.12 + cw, h * 0.6);
      x.lineTo(h * 0.12 + cw / 2, h * 0.95);
      x.lineTo(h * 0.12, h * 0.6);
      x.fill();
    }
    const tx = h * 0.24 + cw;
    x.font = `900 ${h * 0.44}px "Lilita One", Impact, sans-serif`;
    x.textBaseline = 'middle';
    x.lineWidth = h * 0.05;
    x.strokeStyle = RED;
    x.strokeText('CONCOLORES', tx, h * 0.46);
    x.fillStyle = '#ffffff';
    x.fillText('CONCOLORES', tx, h * 0.46);
    tricolor(x, tx, h * 0.76, w - tx - h * 0.12, h * 0.06);
    tex.needsUpdate = true;
  };
  draw(null);
  withCrest(draw);
  return tex;
}

// só o escudo (camisas, quadrinhos, parede)
export function crestTexture(bg = null, w = 256, h = 340) {
  const [c, x] = makeCanvas(w, h);
  const tex = toTexture(c, { repeat: false });
  const draw = (img) => {
    x.clearRect(0, 0, w, h);
    if (bg) {
      x.fillStyle = bg;
      x.fillRect(0, 0, w, h);
    }
    if (img) {
      const k = Math.min(w / img.naturalWidth, h / img.naturalHeight) * (bg ? 0.86 : 1);
      const iw = img.naturalWidth * k;
      const ih = img.naturalHeight * k;
      x.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
    } else {
      x.fillStyle = GREEN;
      x.fillRect(w * 0.15, h * 0.1, w * 0.7, h * 0.75);
    }
    tex.needsUpdate = true;
  };
  draw(null);
  withCrest(draw);
  return tex;
}

// Quadro "foto do time" na parede do CEO: a galera da Concolores de camisa preta e gola vermelha
// na escadaria, com luz de fim de tarde. Ilustração (não é foto de ninguém).
export function teamPhotoTexture(w = 640, h = 676) {
  const [c, x] = makeCanvas(w, h);
  const tex = toTexture(c, { repeat: false });
  const r = rng(77);
  const draw = (img) => {
    // fundo: árvores douradas e paredes
    const sky = x.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f2c46b');
    sky.addColorStop(0.45, '#b88a4a');
    sky.addColorStop(1, '#4a4038');
    x.fillStyle = sky;
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      x.globalAlpha = 0.35;
      x.fillStyle = ['#f7d774', '#e0a84a', '#c98b3a', '#fff0b0'][i % 4];
      x.beginPath();
      x.arc(r() * w, r() * h * 0.35, 12 + r() * 30, 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;
    x.fillStyle = '#8a3a2e';
    x.fillRect(w * 0.82, 0, w * 0.18, h);
    x.fillStyle = '#6b5f55';
    x.fillRect(0, h * 0.2, w * 0.14, h);
    // escadaria
    const steps = 9;
    for (let i = 0; i < steps; i++) {
      const y = h * 0.22 + i * (h * 0.78) / steps;
      const inset = (steps - i) * 12;
      x.fillStyle = i % 2 ? '#9a948c' : '#857f78';
      x.fillRect(w * 0.14 + inset, y, w * 0.68 - inset * 2, h * 0.78 / steps + 1);
      x.fillStyle = 'rgba(0,0,0,0.18)';
      x.fillRect(w * 0.14 + inset, y, w * 0.68 - inset * 2, 4);
    }
    // corrimão
    x.strokeStyle = '#3a3a3a';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(w * 0.5, h * 0.2);
    x.lineTo(w * 0.5, h);
    x.stroke();
    // a galera (de trás pra frente, maiores na frente)
    const skins = ['#f1cbb0', '#e3b190', '#c99572', '#f3d0b6', '#b57a52', '#efc5a5', '#8a5636', '#f2d2bc'];
    const hairs = ['#141414', '#2a1d15', '#5a3a22', '#8a6844', '#121212', '#3a2618', '#e6c768'];
    const rows = [
      { y: 0.36, n: 4, s: 0.62 },
      { y: 0.55, n: 4, s: 0.78 },
      { y: 0.78, n: 5, s: 0.95 },
    ];
    for (const row of rows) {
      for (let k = 0; k < row.n; k++) {
        const cx = w * 0.2 + (w * 0.58) * ((k + 0.5) / row.n) + (r() - 0.5) * 20;
        const cy = h * row.y;
        const s = row.s * h * 0.11;
        const sitting = r() < 0.5;
        // corpo: camisa preta, gola vermelha, filetes verde/amarelo
        x.fillStyle = '#121212';
        x.beginPath();
        x.roundRect(cx - s * 0.75, cy, s * 1.5, s * (sitting ? 1.2 : 1.6), s * 0.3);
        x.fill();
        x.fillStyle = RED;
        x.beginPath();
        x.moveTo(cx - s * 0.32, cy + 1);
        x.lineTo(cx, cy + s * 0.34);
        x.lineTo(cx + s * 0.32, cy + 1);
        x.lineTo(cx + s * 0.22, cy + 1);
        x.lineTo(cx, cy + s * 0.2);
        x.lineTo(cx - s * 0.22, cy + 1);
        x.fill();
        x.fillStyle = YELLOW;
        x.fillRect(cx - s * 0.7, cy + s * 0.2, s * 0.05, s * 0.9);
        x.fillStyle = GREEN;
        x.fillRect(cx + s * 0.65, cy + s * 0.2, s * 0.05, s * 0.9);
        if (img) x.drawImage(img, cx + s * 0.15, cy + s * 0.32, s * 0.3, s * 0.4);
        // pernas
        x.fillStyle = '#1b1b22';
        x.fillRect(cx - s * 0.5, cy + s * (sitting ? 1.15 : 1.55), s * 0.38, s * (sitting ? 0.5 : 0.8));
        x.fillRect(cx + s * 0.12, cy + s * (sitting ? 1.15 : 1.55), s * 0.38, s * (sitting ? 0.5 : 0.8));
        // cabeça + cabelo
        x.fillStyle = skins[Math.floor(r() * skins.length)];
        x.beginPath();
        x.ellipse(cx, cy - s * 0.42, s * 0.36, s * 0.44, 0, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = hairs[Math.floor(r() * hairs.length)];
        x.beginPath();
        const hv = r();
        if (hv < 0.35) x.ellipse(cx, cy - s * 0.66, s * 0.42, s * 0.3, 0, Math.PI, 0);
        else if (hv < 0.7) x.ellipse(cx, cy - s * 0.62, s * 0.46, s * 0.36, 0, Math.PI * 1.05, Math.PI * -0.05);
        else x.ellipse(cx, cy - s * 0.7, s * 0.38, s * 0.2, 0, Math.PI, 0);
        x.fill();
      }
    }
    // tom de foto
    const vg = x.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(30,15,0,0.45)');
    x.fillStyle = vg;
    x.fillRect(0, 0, w, h);
    if (img) x.drawImage(img, w - 86, h - 108, 70, 94);
    x.fillStyle = '#fff';
    x.font = '700 22px "Lilita One", sans-serif';
    x.fillText('TIME CONCOLORES', 18, h - 18);
    tex.needsUpdate = true;
  };
  draw(null);
  // a foto de verdade do time na escadaria substitui a ilustração assim que carrega
  swapToPhoto(c, x, tex, PHOTOS.time, 'TIME CONCOLORES', () => withCrest((im) => {
    x.drawImage(im, w - 70, h - 120, 56, 75);
    tex.needsUpdate = true;
  }));
  return tex;
}

// Porta-retrato da amada do CEO na mesa: ilustração em tons quentes com um ursinho de pelúcia.
export function lovedPhotoTexture(w = 220, h = 280) {
  const [c, x] = makeCanvas(w, h);
  const g = x.createRadialGradient(w * 0.6, h * 0.3, 10, w * 0.5, h * 0.5, h * 0.8);
  g.addColorStop(0, '#ffc27a');
  g.addColorStop(1, '#5a2e14');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  // cabelo longo escuro
  x.fillStyle = '#2a1810';
  x.beginPath();
  x.ellipse(w * 0.62, h * 0.42, w * 0.3, h * 0.42, 0.1, 0, Math.PI * 2);
  x.fill();
  // rosto
  x.fillStyle = '#e9b48e';
  x.beginPath();
  x.ellipse(w * 0.62, h * 0.32, w * 0.17, h * 0.15, 0.1, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#2a1810';
  x.beginPath();
  x.ellipse(w * 0.6, h * 0.2, w * 0.2, h * 0.08, 0.15, Math.PI, 0);
  x.fill();
  x.fillStyle = '#3a2418';
  for (const sx of [-1, 1]) x.fillRect(w * 0.62 + sx * w * 0.06 - 4, h * 0.31, 8, 3);
  x.strokeStyle = '#a8463c';
  x.lineWidth = 3;
  x.beginPath();
  x.arc(w * 0.62, h * 0.37, 9, 0.2, Math.PI - 0.2);
  x.stroke();
  // ursinho marrom (genérico)
  x.fillStyle = '#b5743a';
  x.beginPath();
  x.ellipse(w * 0.36, h * 0.72, w * 0.26, h * 0.24, 0, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.ellipse(w * 0.34, h * 0.46, w * 0.18, h * 0.14, 0, 0, Math.PI * 2);
  x.fill();
  for (const sx of [-1, 1]) {
    x.beginPath();
    x.arc(w * 0.34 + sx * w * 0.14, h * 0.35, w * 0.06, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = '#e8c49a';
  x.beginPath();
  x.ellipse(w * 0.34, h * 0.5, w * 0.08, h * 0.05, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#1a1010';
  for (const sx of [-1, 1]) {
    x.beginPath();
    x.arc(w * 0.34 + sx * w * 0.06, h * 0.44, 3.5, 0, Math.PI * 2);
    x.fill();
  }
  x.beginPath();
  x.arc(w * 0.34, h * 0.49, 4, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#e9b48e';
  x.beginPath();
  x.ellipse(w * 0.55, h * 0.7, w * 0.08, h * 0.05, -0.4, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#fff';
  x.font = '700 20px "Lilita One", sans-serif';
  x.textAlign = 'center';
  x.fillText('Luiza ♥', w / 2, h - 12);
  const tex = toTexture(c, { repeat: false });
  swapToPhoto(c, x, tex, PHOTOS.luiza, 'Luiza ♥');
  return tex;
}
