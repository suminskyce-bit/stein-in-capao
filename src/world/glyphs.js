import * as THREE from 'three';

// Letras geométricas próprias para o letreiro "CAPÃO DA CANOA" (sem depender de fontes 3D).
// Unidade: altura 1. Retorna { shape, w }.

function poly(pts) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}
function holePoly(pts) {
  const p = new THREE.Path();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

export function glyph(ch) {
  switch (ch) {
    case 'C': {
      const s = new THREE.Shape();
      const cx = 0.48;
      const cy = 0.5;
      const R = 0.5;
      const r = 0.25;
      const a0 = 0.7;
      const a1 = Math.PI * 2 - 0.7;
      s.moveTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
      s.absarc(cx, cy, R, a0, a1, false);
      s.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
      s.absarc(cx, cy, r, a1, a0, true);
      s.closePath();
      return { shape: s, w: 0.96 };
    }
    case 'A': {
      const s = poly([
        [0, 0], [0.3, 0], [0.37, 0.22], [0.63, 0.22], [0.7, 0], [1, 0], [0.64, 1], [0.36, 1],
      ]);
      s.holes.push(holePoly([[0.43, 0.4], [0.5, 0.66], [0.57, 0.4]]));
      return { shape: s, w: 1.0 };
    }
    case 'P': {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(0.28, 0);
      s.lineTo(0.28, 0.36);
      s.lineTo(0.54, 0.36);
      s.absarc(0.54, 0.68, 0.32, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(0, 1);
      s.closePath();
      const h = new THREE.Path();
      h.moveTo(0.28, 0.56);
      h.lineTo(0.52, 0.56);
      h.absarc(0.52, 0.68, 0.12, -Math.PI / 2, Math.PI / 2, false);
      h.lineTo(0.28, 0.8);
      h.closePath();
      s.holes.push(h);
      return { shape: s, w: 0.88 };
    }
    case 'O': {
      const s = new THREE.Shape();
      s.absellipse(0.48, 0.5, 0.48, 0.5, 0, Math.PI * 2, false);
      const h = new THREE.Path();
      h.absellipse(0.48, 0.5, 0.22, 0.27, 0, Math.PI * 2, true);
      s.holes.push(h);
      return { shape: s, w: 0.96 };
    }
    case 'D': {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(0.44, 0);
      s.absarc(0.44, 0.5, 0.5, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(0, 1);
      s.closePath();
      const h = new THREE.Path();
      h.moveTo(0.27, 0.25);
      h.lineTo(0.44, 0.25);
      h.absarc(0.44, 0.5, 0.25, -Math.PI / 2, Math.PI / 2, false);
      h.lineTo(0.27, 0.75);
      h.closePath();
      s.holes.push(h);
      return { shape: s, w: 0.95 };
    }
    case 'N': {
      const s = poly([
        [0, 0], [0.26, 0], [0.26, 0.56], [0.7, 0], [0.95, 0], [0.95, 1], [0.69, 1], [0.69, 0.44], [0.25, 1], [0, 1],
      ]);
      return { shape: s, w: 0.95 };
    }
    case '~': {
      const s = new THREE.Shape();
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const x = 0.18 + (i / 16) * 0.64;
        pts.push([x, 1.12 + Math.sin((i / 16) * Math.PI * 2) * 0.05]);
      }
      pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      for (let i = pts.length - 1; i >= 0; i--) s.lineTo(pts[i][0], pts[i][1] + 0.1);
      s.closePath();
      return { shape: s, w: 1.0 };
    }
    default:
      return null;
  }
}
