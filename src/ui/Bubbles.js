import * as THREE from 'three';

/** Balões de fala e etiquetas de nome presos a personagens 3D. */
export class Bubbles {
  constructor(root, game) {
    this.game = game;
    this.layer = document.createElement('div');
    this.layer.className = 'floaters';
    root.appendChild(this.layer);
    this.items = [];
    this.tags = new Map();
    this.v = new THREE.Vector3();
  }

  posOf(target, out) {
    if (target === 'stein') return this.game.player.headPoint(out).setY(this.game.player.inCar ? 2.2 : 1.75);
    if (target && target.rig) return this.game.npcs.headPoint(target, out);
    if (target && target.isVector3) return out.copy(target);
    return out.set(target.x, target.y ?? 2, target.z);
  }

  say(target, text, duration = 2.5, cls = '') {
    // um balão por personagem
    for (const it of this.items) if (it.target === target) it.t = it.dur;
    const e = document.createElement('div');
    e.className = 'bubble ' + cls;
    e.textContent = text;
    this.layer.appendChild(e);
    this.items.push({ target, el: e, t: 0, dur: duration });
  }

  clear() {
    for (const it of this.items) it.el.remove();
    this.items = [];
    this.setTags([]);
  }

  /** tags: [{ id, target, text, quest }] */
  setTags(list) {
    const seen = new Set();
    for (const t of list) {
      seen.add(t.id);
      let e = this.tags.get(t.id);
      if (!e) {
        e = document.createElement('div');
        e.className = 'tag';
        this.layer.appendChild(e);
        this.tags.set(t.id, e);
      }
      const html = (t.quest ? '<span class="q">!</span>' : '') + t.text;
      if (e._html !== html) {
        e.innerHTML = html;
        e._html = html;
      }
      e._target = t.target;
    }
    for (const [id, e] of this.tags) {
      if (!seen.has(id)) {
        e.remove();
        this.tags.delete(id);
      }
    }
  }

  update(dt, camera) {
    const W = innerWidth;
    const H = innerHeight;
    const place = (e, target, lift) => {
      this.posOf(target, this.v);
      this.v.y += lift;
      const d = this.v.distanceTo(camera.position);
      this.v.project(camera);
      if (this.v.z > 1 || d > 60) {
        e.style.display = 'none';
        return;
      }
      e.style.display = '';
      e.style.left = (this.v.x * 0.5 + 0.5) * W + 'px';
      e.style.top = (-this.v.y * 0.5 + 0.5) * H + 'px';
    };
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.t >= it.dur) {
        it.el.remove();
        this.items.splice(i, 1);
        continue;
      }
      place(it.el, it.target, 0.1);
      it.el.style.opacity = String(Math.min(1, (it.dur - it.t) * 3));
    }
    for (const e of this.tags.values()) {
      if (this.items.some((it) => it.target === e._target)) {
        e.style.display = 'none';
        continue;
      }
      place(e, e._target, -0.05);
    }
  }
}
