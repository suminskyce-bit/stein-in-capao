import * as THREE from 'three';
import { buildNPC, animateRig, NPC_PALETTE } from './rig.js';
import { buildPerson } from './people.js';
import { NAMED, AMBIENT_TALK } from '../data/characters.js';
import { LINES } from '../data/lines.js';
import { soundRadius } from '../systems/SoundSystem.js';
import { X, LANDMARKS, GATES } from '../world/layout.js';
import { rng, damp, dampAngle, angleDiff, LinePicker } from '../core/util.js';

const SHIRTS = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#ffafcc', '#90be6d', '#f8f9fa', '#ff7b00', '#9b5de5', '#00bbf9', '#f15bb5', '#1d3557'];
const BOTTOMS = ['#264653', '#1d3557', '#6d6875', '#e76f51', '#f1faee', '#3d405b', '#83c5be'];

/** População da orla: personagens nomeados + banhistas com rotinas e reações ao som. */
export class NPCManager {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.list = [];
    this.byId = new Map();
    this.picker = new LinePicker(5);
    this.logicT = 0;
    this.bubbleGate = 0;
    this.listeners = 0;
    this.annoyed = 0;
    this.gatherPoint = null;
    this.spawnNamed();
    this.spawnAmbient();
  }

  add(npc) {
    this.list.push(npc);
    this.byId.set(npc.id, npc);
    this.scene.add(npc.group);
    return npc;
  }

  make(id, spec, extra = {}) {
    const rig = spec.person ? buildPerson(spec) : buildNPC(spec);
    const npc = {
      id, rig, group: rig.root, spec, x: 0, z: 0, heading: 0, speed: 0, behavior: 'static', pose: 'idle',
      home: { x: 0, z: 0, h: 0 }, tolerance: 6 + Math.random() * 3, taste: [Math.random(), Math.random(), Math.random()],
      reaction: 'none', bubbleCd: Math.random() * 5, noticeCd: 0, look: undefined, staged: false, visible: true, active: true,
      pauseT: 0, dir: 1, danceT: 0, ...extra,
    };
    rig.root.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    return npc;
  }

  spawnNamed() {
    for (const def of NAMED) {
      const npc = this.make(def.id, def.spec, { named: true, def, tolerance: def.id === 'facundo' || def.id === 'martin' ? 9 : 7.5 });
      if (def.id === 'facundo' || def.id === 'martin') npc.taste = [0.5, 0.6, 1];
      this.add(npc);
    }
  }

  spawnAmbient() {
    const r = rng(99);
    const skins = NPC_PALETTE.SKINS;
    const hairs = NPC_PALETTE.HAIRS;
    const mk = (i, behavior, extra = {}) => {
      const female = r() < 0.5;
      const spec = {
        height: (female ? 1.58 : 1.68) + r() * 0.2,
        skin: skins[Math.floor(r() * skins.length)],
        shirt: SHIRTS[Math.floor(r() * SHIRTS.length)],
        bottom: BOTTOMS[Math.floor(r() * BOTTOMS.length)],
        hair: hairs[Math.floor(r() * hairs.length)],
        hairStyle: female ? ['long', 'ponytail', 'bun'][Math.floor(r() * 3)] : ['short', 'short', 'bald'][Math.floor(r() * 3)],
        style: female ? ['tank', 'dress', 'tee'][Math.floor(r() * 3)] : ['tee', 'tank', 'bare', 'polo'][Math.floor(r() * 4)],
        hat: r() < 0.3 ? ['cap', 'straw', 'bucket'][Math.floor(r() * 3)] : null,
        hatColor: SHIRTS[Math.floor(r() * SHIRTS.length)],
        glasses: r() < 0.35,
        build: ['slim', 'avg', 'avg', 'heavy'][Math.floor(r() * 4)],
        female,
        barefoot: behavior === 'beach' || behavior === 'lie',
        ...extra.spec,
      };
      const npc = this.make('amb' + i, spec, { behavior, ambient: true, ...extra });
      npc.base = { behavior, ...extra };
      return this.add(npc);
    };
    let i = 0;
    // calçadão
    for (let k = 0; k < 11; k++) {
      const z0 = -200 + r() * 330;
      mk(i++, 'walk', { route: { x: -4.6 + r() * 3.6, z0, z1: z0 + 50 + r() * 70 }, speedBase: 1.0 + r() * 0.5 });
    }
    // ciclovia (corredores)
    for (let k = 0; k < 3; k++) mk(i++, 'jog', { route: { x: -6.8, z0: -210, z1: 210 }, speedBase: 3.2 + r() * 0.8, spec: { style: 'tank' } });
    // beira d'água
    for (let k = 0; k < 5; k++) {
      const z0 = -180 + r() * 300;
      mk(i++, 'beach', { route: { x: 69 + r() * 5, z0, z1: z0 + 40 + r() * 60 }, speedBase: 0.9 + r() * 0.4 });
    }
    // vendedor de milho na areia
    mk(i++, 'vendor', { route: { x: 50, z0: -160, z1: 160 }, speedBase: 0.8, spec: { hat: 'straw', shirt: '#f4f1de' }, barks: 'milho' });
    // tomando sol e sentados nos guarda-sóis
    const umbs = this.game.world.umbrellas.filter((u) => Math.abs(u.z) < 190);
    for (let k = 0; k < 7; k++) {
      const u = umbs[Math.floor(r() * umbs.length)];
      mk(i++, 'lie', { spot: { x: u.x + 1.4, z: u.z - 0.6, h: Math.PI / 2 } });
    }
    for (let k = 0; k < 5; k++) {
      const u = umbs[Math.floor(r() * umbs.length)];
      mk(i++, 'sit', { spot: { x: u.x - 0.8, z: u.z + 0.25, h: Math.PI / 2, seat: 0.3 } });
    }
    // vôlei
    const v = LANDMARKS.volei;
    for (const [dx, dz] of [
      [-4, -2.5],
      [-4, 2.5],
      [4, 0],
    ])
      mk(i++, 'volley', { spot: { x: v.x + dx, z: v.z + dz, h: dx < 0 ? Math.PI / 2 : -Math.PI / 2 }, spec: { style: 'bare', barefoot: true } });
    // conversando na praça e no gramado
    for (const [x, z] of [
      [2, 10],
      [10, -60],
      [-2, 90],
    ]) {
      mk(i++, 'chat', { spot: { x, z, h: Math.PI / 2 } });
      mk(i++, 'chat', { spot: { x: x + 1.3, z: z + 0.2, h: -Math.PI / 2 } });
    }
    // quem dá pra puxar conversa (fase 2)
    const talkers = this.list.filter((n) => n.ambient && ['walk', 'sit', 'chat', 'vendor'].includes(n.behavior));
    AMBIENT_TALK.forEach((d, k) => {
      const n = talkers[(k * 3) % talkers.length];
      if (n && !n.dialog) n.dialog = d;
      else talkers.find((t) => !t.dialog).dialog = d;
    });
  }

  /** Reposiciona todos para o dia (finale = multidão da Volta Final). */
  configure(phase, opts = {}) {
    this.gatherPoint = null;
    for (const n of this.list) {
      n.staged = false;
      n.gather = null;
      n.reaction = 'none';
      n.poseOverride = null;
      n.knockT = 0;
      n.hitT = 0;
      n.fleeT = 0;
      n.lift = 0;
      n.fighter = null;
      if (n.named) {
        const active = n.def.phases.includes(phase);
        n.active = active;
        n.group.visible = active;
        if (!active) continue;
        let at = n.def.at(phase, this.game);
        if (at.umbrellaNear) {
          const [ux, uz] = at.umbrellaNear;
          let best = this.game.world.umbrellas[0];
          let bd = 1e9;
          for (const u of this.game.world.umbrellas) {
            const d = (u.x - ux) ** 2 + (u.z - uz) ** 2;
            if (d < bd) {
              bd = d;
              best = u;
            }
          }
          at = { x: best.x - 0.8, z: best.z + 0.25, h: Math.PI / 2, pose: at.pose, seat: at.seat };
        }
        n.home = { x: at.x, z: at.z, h: at.h ?? 0, pose: at.pose || 'idle', seat: at.seat };
        n.x = at.x;
        n.z = at.z;
        n.heading = at.h ?? 0;
        n.behavior = 'static';
        n.pose = n.home.pose;
      } else {
        n.active = true;
        n.group.visible = true;
        n.behavior = n.base.behavior;
        if (n.route) {
          const t = Math.random();
          n.x = n.route.x;
          n.z = n.route.z0 + (n.route.z1 - n.route.z0) * t;
          n.dir = Math.random() < 0.5 ? 1 : -1;
          n.heading = n.dir > 0 ? 0 : Math.PI;
        } else if (n.spot) {
          n.x = n.spot.x;
          n.z = n.spot.z;
          n.heading = n.spot.h;
        }
        n.home = { x: n.x, z: n.z, h: n.heading };
      }
    }
    if (opts.finale) {
      // a orla inteira se junta para a Volta Final
      const crowd = this.list.filter((n) => n.ambient && ['walk', 'beach', 'chat', 'vendor'].includes(n.base.behavior));
      crowd.forEach((n, i) => {
        const g = GATES[i % GATES.length];
        const side = g.x > -20 ? -6.6 : (i % 2 ? -36.8 : -23);
        n.behavior = 'crowd';
        n.x = side + (Math.random() - 0.5) * 1.2;
        n.z = g.z + ((i / GATES.length) | 0) * 2.2 - 4 + Math.random();
        n.heading = g.x > -20 ? -Math.PI / 2 : side < -30 ? Math.PI / 2 : -Math.PI / 2;
        n.home = { x: n.x, z: n.z, h: n.heading };
        n.gate = GATES.indexOf(g);
      });
    }
    if (!opts.finale) this.setNight((this.game.state?.clock?.hour ?? 10) >= 20);
    for (const n of this.list) this.sync(n);
  }

  /** De noite a areia esvazia (quem tomava sol, o vôlei e o vendedor vão embora) e sobra pouca gente correndo;
   *  o calçadão, quem caminha na beira d'água e as rodinhas de conversa continuam (dá pra fazer show na areia). */
  setNight(on) {
    this.nightMode = on;
    const gone = ['lie', 'sit', 'volley', 'vendor'];
    let jog = 1;
    for (const n of this.list) {
      if (!n.ambient || n.staged || !n.base) continue;
      const b = n.base.behavior;
      let hide = on && gone.includes(b);
      if (on && b === 'jog') hide = jog-- <= 0;
      if (hide) {
        n.active = false;
        n.group.visible = false;
      } else if (!n.active && !on) {
        n.active = true;
      }
    }
  }

  get(id) {
    return this.byId.get(id);
  }

  /** Reposiciona alguns personagens nomeados (ex.: quando começa a festa às 22h). */
  relocate(ids, day) {
    for (const id of ids) {
      const n = this.byId.get(id);
      if (!n || n.staged || !n.def.phases.includes(day)) continue;
      const at = n.def.at(day, this.game);
      n.home = { x: at.x, z: at.z, h: at.h ?? 0, pose: at.pose || 'idle', seat: at.seat };
      n.x = at.x;
      n.z = at.z;
      n.heading = at.h ?? 0;
      n.pose = n.home.pose;
      n.active = true;
      this.sync(n);
    }
  }
  posOf(id) {
    const n = this.byId.get(id);
    return n && n.active ? { x: n.x, z: n.z } : null;
  }

  /** Para cutscenes: coloca um NPC num lugar com uma pose fixa. */
  stage(id, x, z, h, pose = 'idle', extra = {}) {
    const n = this.byId.get(id);
    if (!n) return null;
    n.staged = true;
    n.active = true;
    n.group.visible = true;
    n.x = x;
    n.z = z;
    n.heading = h;
    n.pose = pose;
    n.stageSeat = extra.seat;
    n.lift = extra.lift || 0;
    this.sync(n);
    return n;
  }
  stagePose(id, pose) {
    const n = this.byId.get(id);
    if (n) n.pose = pose;
  }
  hideAll(except = []) {
    for (const n of this.list) {
      if (except.includes(n.id)) continue;
      n.group.visible = false;
      n.active = false;
    }
  }

  setGather(point) {
    this.gatherPoint = point;
  }

  talkables() {
    return this.list.filter((n) => n.active && !n.staged && (n.named ? n.def.dialog : n.dialog));
  }

  sync(n) {
    n.group.position.set(n.x, n.lift || 0, n.z);
    n.group.rotation.y = n.heading;
  }

  update(dt, camPos) {
    const g = this.game;
    const st = g.state;
    const s = st?.sound;
    const v = s && s.on ? s.volume : 0;
    const R = soundRadius(v);
    const car = g.car.pos;
    const player = g.player.pos;
    const beat = g.audio.beat();
    this.logicT += dt;
    const doLogic = this.logicT > 0.25;
    if (doLogic) this.logicT = 0;
    this.bubbleGate -= dt;
    let listeners = 0;
    let annoyed = 0;
    let polca = 0;

    for (const n of this.list) {
      if (!n.active) continue;
      const dCam = Math.hypot(n.x - camPos.x, n.z - camPos.z);
      const near = dCam < (g.meta?.settings.quality === 'baixa' ? 55 : 85);
      n.group.visible = near || n.staged;
      const castNow = dCam < 32 || n.staged;
      if (n.castShadow !== castNow) {
        n.castShadow = castNow;
        n.group.traverse((o) => o.isMesh && (o.castShadow = castNow));
      }
      if (n.staged) {
        animateRig(n.rig, dt, { pose: n.pose, beat, seat: n.stageSeat, speed: n.speed || 0, mouth: n.talking ? 1 : 0, punchT: n.punchT, look: n.look });
        if (n.punchT !== undefined) n.punchT = Math.min(1, n.punchT + dt * 3);
        this.sync(n);
        continue;
      }
      // reação ao som
      if (doLogic && st) {
        const dCar = Math.hypot(n.x - car.x, n.z - car.z);
        const inRange = v > 0 && dCar < R;
        if (!inRange) n.reaction = 'none';
        else if (v > n.tolerance) n.reaction = 'annoyed';
        else if (n.taste[s.track] > 0.33 || v <= 6) n.reaction = 'vibe';
        else n.reaction = 'none';
        if (n.behavior === 'crowd') n.reaction = v > 0 && dCar < R + 15 ? (v > 8 ? 'annoyed' : 'vibe') : 'none';
        // falas
        n.bubbleCd -= 0.25;
        if (n.bubbleCd <= 0 && this.bubbleGate <= 0 && dCam < 40) {
          let key = null;
          if (n.reaction === 'annoyed') key = 'annoyed';
          else if (n.reaction === 'vibe' && Math.random() < 0.35) key = s.track === 2 ? 'vibePolca' : 'vibe';
          else if (n.barks && Math.random() < 0.25) key = n.barks;
          else if (n.named && n.def.barks && Math.random() < 0.2) key = n.def.barks;
          if (key) {
            g.bubbles.say(n, this.picker.pick(key, LINES[key]), 2.6, key === 'annoyed' ? 'bad' : '');
            n.bubbleCd = 6 + Math.random() * 6;
            this.bubbleGate = 0.8;
            if (key === 'annoyed') g.audio.sfx('complaint');
          } else n.bubbleCd = 2 + Math.random() * 3;
        }
        // notar o Stein
        const dP = Math.hypot(n.x - player.x, n.z - player.z);
        n.noticeCd -= 0.25;
        if (dP < 6.5 && !g.player.inCar && g.mode === 'play') {
          if (!st.social.noticed[n.id] && n.noticeCd <= 0 && this.bubbleGate <= 0) {
            st.social.noticed[n.id] = true;
            const key = st.stats.popularity > 55 ? 'famous' : 'notice';
            g.bubbles.say(n, this.picker.pick(key, LINES[key]), 2.4, 'notice');
            this.bubbleGate = 0.8;
            n.noticeCd = 20;
            g.bus.emit('noticed', { npc: n.id });
          }
        }
      }
      if (n.reaction === 'vibe') {
        listeners++;
        if (s.track === 2) polca++;
      }
      if (n.reaction === 'annoyed') annoyed++;
      if (near) this.behave(n, dt, beat, player);
    }
    if (doLogic) {
      this.listeners = listeners;
      this.annoyed = annoyed;
      if (polca >= 6) g.bus.emit('polca:crowd', { n: polca });
    }
  }

  behave(n, dt, beat, player) {
    let pose = 'idle';
    let moving = false;
    // apanhou / foi atropelado: cai, levanta e sai correndo
    if (n.knockT > 0 || n.hitT > 0 || n.fleeT > 0 || n.returning) {
      if (n.knockT > 0) {
        n.knockT -= dt;
        pose = 'knock';
        if (n.kv) {
          n.x += n.kv.x * dt;
          n.z += n.kv.z * dt;
          n.kv.x *= Math.exp(-4 * dt);
          n.kv.z *= Math.exp(-4 * dt);
          n.lift = Math.max(0, (n.lift || 0) + (n.kvy || 0) * dt);
          n.kvy = (n.kvy || 0) - 18 * dt;
          if (n.lift <= 0) n.kvy = 0;
        }
        if (n.knockT <= 0) {
          n.lift = 0;
          n.fleeT = 5 + Math.random() * 2;
          this.game.bubbles.say(n, this.picker.pick('flee', LINES.flee || ['SOCORRO!']), 2, 'bad');
        }
      } else if (n.hitT > 0) {
        n.hitT -= dt;
        pose = 'hit';
      } else if (n.fleeT > 0) {
        n.fleeT -= dt;
        const dx = n.x - player.x;
        const dz = n.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        moving = this.moveTo(n, n.x + (dx / d) * 4, n.z + (dz / d) * 4, 5.2, dt);
        this.game.world.colliders.resolve(n, 0.3, 1, 1);
        pose = 'run';
        if (n.fleeT <= 0) n.returning = !n.route;
      } else if (n.returning) {
        moving = this.moveTo(n, n.home.x, n.home.z, 1.6, dt);
        this.game.world.colliders.resolve(n, 0.3, 1, 1);
        pose = moving ? 'walk' : 'idle';
        if (!moving) {
          n.returning = false;
          n.heading = n.home.h;
        }
      }
      n.pose = pose;
      animateRig(n.rig, dt, { pose, speed: n.speed, beat });
      this.sync(n);
      return;
    }
    const gp = this.gatherPoint;
    const dP = Math.hypot(n.x - player.x, n.z - player.z);
    const canGather = gp && ['walk', 'beach', 'jog', 'vendor', 'chat'].includes(n.behavior) && Math.hypot(n.x - gp.x, n.z - gp.z) < 55;
    if (canGather) {
      if (!n.gather) {
        const a = Math.random() * Math.PI * 2;
        const rr = 4.5 + Math.random() * 3;
        n.gather = { x: gp.x + Math.cos(a) * rr, z: gp.z + Math.sin(a) * rr };
      }
      moving = this.moveTo(n, n.gather.x, n.gather.z, 2.2, dt);
      if (!moving) n.heading = dampAngle(n.heading, Math.atan2(gp.x - n.x, gp.z - n.z), 5, dt);
      pose = moving ? 'walk' : n.reaction === 'annoyed' ? 'annoyed' : 'dance';
    } else {
      if (n.gather) n.gather = null;
      switch (n.behavior) {
        case 'walk':
        case 'beach':
        case 'jog':
        case 'vendor': {
          if (n.talkPause > 0) {
            n.talkPause -= dt;
            n.heading = dampAngle(n.heading, Math.atan2(player.x - n.x, player.z - n.z), 6, dt);
            pose = 'talk';
            break;
          }
          if (n.reaction === 'vibe' && n.behavior !== 'jog' && n.danceT < 8) {
            n.danceT += dt;
            pose = 'dance';
            break;
          }
          if (n.reaction !== 'vibe') n.danceT = Math.max(0, n.danceT - dt * 0.5);
          const r = n.route;
          const tz = n.dir > 0 ? r.z1 : r.z0;
          moving = this.moveTo(n, r.x, tz, n.speedBase, dt);
          if (!moving) n.dir *= -1;
          pose = moving ? (n.behavior === 'jog' ? 'run' : 'walk') : 'idle';
          if (n.reaction === 'annoyed' && n.behavior !== 'jog' && Math.random() < 0.002) n.talkPause = 0;
          break;
        }
        case 'lie':
          pose = n.reaction === 'annoyed' ? 'lie' : 'lie';
          break;
        case 'sit':
          pose = n.reaction === 'vibe' ? 'dance' : 'sit';
          if (pose === 'dance') pose = 'sit';
          break;
        case 'volley':
          pose = Math.sin(n.rig.t * 0.9 + n.x) > 0.85 ? 'cheer' : n.reaction === 'vibe' ? 'dance' : 'idle';
          break;
        case 'chat':
          pose = n.reaction === 'vibe' ? 'dance' : n.reaction === 'annoyed' ? 'ears' : 'talk';
          break;
        case 'crowd': {
          const carD = Math.hypot(n.x - this.game.car.pos.x, n.z - this.game.car.pos.z);
          pose = carD < 16 && this.game.player.inCar ? 'cheer' : n.reaction === 'vibe' ? 'dance' : 'wave';
          n.heading = dampAngle(n.heading, Math.atan2(this.game.car.pos.x - n.x, this.game.car.pos.z - n.z), 2, dt);
          break;
        }
        default: {
          pose = n.home.pose || 'idle';
          if (n.talking) pose = n.home.pose === 'sit' ? 'sit' : 'talk';
          else if (n.reaction === 'annoyed' && pose === 'idle') pose = 'annoyed';
          else if (n.reaction === 'vibe' && pose === 'idle' && n.def?.id !== 'ronaldao') pose = 'dance';
        }
      }
    }
    // olhar para o Stein quando ele passa perto
    let look;
    if (dP < 7 && !moving && !['lie', 'sit'].includes(pose)) {
      const want = Math.atan2(player.x - n.x, player.z - n.z);
      look = Math.max(-1, Math.min(1, angleDiff(n.heading, want)));
    }
    // linguagem corporal das conversas (IA social): ri, se anima, revira os olhos...
    if (n.bodyT > 0) {
      n.bodyT -= dt;
      pose = n.body;
    }
    n.pose = pose;
    animateRig(n.rig, dt, { pose, speed: n.speed, beat: beat + n.x * 0.01, look, seat: n.home?.seat ?? n.spot?.seat, mouth: n.talking ? 1 : 0 });
    this.sync(n);
  }

  moveTo(n, tx, tz, speed, dt) {
    const dx = tx - n.x;
    const dz = tz - n.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) {
      n.speed = damp(n.speed, 0, 8, dt);
      return false;
    }
    n.speed = damp(n.speed, speed, 4, dt);
    n.x += (dx / d) * n.speed * dt;
    n.z += (dz / d) * n.speed * dt;
    n.heading = dampAngle(n.heading, Math.atan2(dx, dz), 6, dt);
    // não atravessar o Stein
    const p = this.game.player.pos;
    const px = n.x - p.x;
    const pz = n.z - p.z;
    const pd = Math.hypot(px, pz);
    if (pd < 0.65 && pd > 1e-3 && !this.game.player.inCar) {
      n.x = p.x + (px / pd) * 0.65;
      n.z = p.z + (pz / pd) * 0.65;
    }
    return true;
  }

  headPoint(n, out = new THREE.Vector3()) {
    return out.set(n.x, (n.spec.height || 1.7) + 0.25 + (n.lift || 0), n.z);
  }
}

export { X };
