import * as THREE from 'three';
import { EventBus } from './EventBus.js';
import { Input } from './Input.js';
import { AudioEngine, TRACKS } from './AudioEngine.js';
import { SaveManager } from './Save.js';
import { createRunState, STAT_LABELS } from './state.js';
import { clamp, damp, dampAngle, deepCopy, LinePicker } from './util.js';
import { World } from '../world/World.js';
import { X, SPOTS, STALLS, PARK, LANDMARKS, GATES } from '../world/layout.js';
import { MASK } from '../world/Colliders.js';
import { HB20 } from '../entities/HB20.js';
import { Stein } from '../entities/Stein.js';
import { NPCManager } from '../entities/NPCManager.js';
import { Traffic } from '../entities/Traffic.js';
import { stepSound, resolvePatrol, soundRadius } from '../systems/SoundSystem.js';
import { stepSun, sunEffects, applyFaint, drink, applySunscreen, PHASE_INTENSITY } from '../systems/SunSystem.js';
import { evaluateEnding } from '../systems/Endings.js';
import { AchievementSystem } from '../systems/Achievements.js';
import { PhaseManager } from '../systems/PhaseManager.js';
import { Dialogue } from '../systems/Dialogue.js';
import { Cinematics } from '../systems/Cinematics.js';
import { HUD } from '../ui/HUD.js';
import { Bubbles } from '../ui/Bubbles.js';
import { DialogUI } from '../ui/DialogUI.js';
import { Menus } from '../ui/Menus.js';
import { MiniGames } from '../ui/MiniGames.js';
import { MobileControls } from '../ui/Mobile.js';
import { SPEAKERS } from '../data/characters.js';
import { ENDINGS } from '../data/endings.js';
import { LINES, STEIN_POSES } from '../data/lines.js';
import { buildHints } from '../data/dialogues.js';

const DELIVERY_ORDER = ['zuleica', 'lauro', 'tati'];
const DELIVERY_LINES = {
  zuleica: 'Ai, que amor! Um alemão delivery! Vou contar pra todas as minhas amigas do grupo da hidroginástica.',
  lauro: 'Finalmente! Achei que tinha virado suco. Valeu, alemão, tu é dos bons.',
  tati: 'Tu é o cara do HB20 com o som, né? Picolé e show? Que serviço completo!',
};
const CUIA_SPOT = { x: 26, z: -84 };

export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.mode = 'boot';
    this.t = 0;
    this.camYaw = Math.PI * 0.75;
    this.camPitch = 0.32;
    this.camDist = 4.6;
    this.camUserT = 0;
    this.quizScore = 0;
    this.cooldowns = {};
    this.picker = new LinePicker(4);
    this.currentMarkers = [];
  }

  // =================================================================== boot
  boot() {
    const bar = document.querySelector('#boot .boot-bar i');
    const step = (p) => bar && (bar.style.width = p + '%');
    this.bus = new EventBus();
    this.save = new SaveManager();
    this.meta = this.save.loadMeta();
    this.input = new Input(this.canvas);
    // celular: começa na qualidade leve
    if (this.input.isTouch && !this.meta.settings.qualityChosen) this.meta.settings.quality = 'baixa';
    this.audio = new AudioEngine();

    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' }));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1600);
    this.applyQuality();
    step(25);

    this.world = new World(this.scene, renderer);
    step(60);
    this.car = new HB20(this.scene);
    this.player = new Stein(this.scene);
    this.player.inCar = false;
    this.state = createRunState();
    this.npcs = new NPCManager(this);
    this.traffic = new Traffic(this);
    step(80);

    this.phases = new PhaseManager(this.bus, () => this);
    this.achievements = new AchievementSystem(this.bus, () => this.state, this.meta, (a) => this.onAchievement(a));

    // interface
    this.hud = new HUD(this.uiRoot, this);
    this.bubbles = new Bubbles(this.uiRoot, this);
    this.dialogUI = new DialogUI(this.uiRoot, this.audio);
    this.dialogue = new Dialogue(this, this.dialogUI);
    this.minigames = new MiniGames(this.uiRoot, this);
    this.cinema = new Cinematics(this, this.uiRoot);
    this.menus = new Menus(this.uiRoot, this);
    this.mobile = new MobileControls(this.uiRoot, this.input, this);
    this.fadeEl = document.createElement('div');
    this.fadeEl.className = 'fade';
    this.uiRoot.appendChild(this.fadeEl);
    this.epiEl = document.createElement('div');
    this.epiEl.className = 'epilogue interactive hidden';
    this.uiRoot.appendChild(this.epiEl);

    this.car.onCrash = (impact) => this.onCrash(impact);
    this.input.onUnexpectedUnlock = () => {
      if (this.mode === 'play') this.pause();
    };
    this.bindBus();
    this.world.setTime(1);
    this.npcs.configure(1);
    this.car.place(STALLS.chegada.x - 0.6, STALLS.chegada.z, PARK.angle);
    this.player.place(-3, 26, Math.PI / 2);
    window.addEventListener('resize', () => this.resize());
    this.resize();
    // primeiro gesto do usuário libera o áudio
    const unlock = () => {
      this.audio.resume();
      this.audio.setMasterVolume(this.meta.settings.volume);
      if (this.mode === 'menu') this.audio.setMode('menu', 1);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    step(100);
    setTimeout(() => document.getElementById('boot')?.classList.add('fade'), 150);
    setTimeout(() => document.getElementById('boot')?.remove(), 900);
    this.toMenu();
    this.last = performance.now();
    renderer.setAnimationLoop(() => this.frame());
  }

  applyQuality() {
    const q = this.meta.settings.quality;
    this.renderer.setPixelRatio(q === 'alta' ? Math.min(devicePixelRatio, 1.75) : 1);
    this.renderer.shadowMap.enabled = true;
    if (this.world) {
      const s = q === 'alta' ? 2048 : 1024;
      const sh = this.world.sky.sun.shadow;
      if (sh.mapSize.x !== s) {
        sh.mapSize.set(s, s);
        sh.map?.dispose();
        sh.map = null;
      }
    }
    this.resize?.();
  }

  setSetting(k, v) {
    this.meta.settings[k] = v;
    if (k === 'quality') this.meta.settings.qualityChosen = true;
    this.save.saveMeta(this.meta);
    if (k === 'volume') this.audio.setMasterVolume(v);
    if (k === 'quality') this.applyQuality();
  }

  resize() {
    if (!this.renderer) return;
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 72 : 58;
    this.camera.updateProjectionMatrix();
  }

  // ================================================================= eventos
  bindBus() {
    const b = this.bus;
    b.on('phase:objectivesDone', ({ phase }) => this.onPhaseObjectivesDone(phase));
    b.on('objective:done', () => {
      this.audio.sfx('success');
      this.state.counters.missions++;
    });
  }

  onAchievement(a) {
    this.save.saveMeta(this.meta);
    this.hud?.toast(a.icon, 'CONQUISTA DESBLOQUEADA', a.name);
    this.audio.sfx('achievement');
  }

  applyFx(fx, silent = false) {
    const s = this.state.stats;
    let y = 0;
    for (const [k, v] of Object.entries(fx)) {
      if (!v || s[k] === undefined) continue;
      s[k] = clamp(s[k] + v, 0, 100);
      if (k === 'popularity' && v > 0) s.fame += v;
      if (!silent) {
        const icon = { popularity: '⭐', charisma: '✨', respect: '🛡️' }[k] || '';
        const pos = this.player.headPoint().add(new THREE.Vector3(0, 0.35 + y, 0));
        this.hud.floater(pos, `${v > 0 ? '+' : ''}${v} ${icon} ${STAT_LABELS[k]}`, v > 0 ? '#ffd23f' : '#ff7a7a');
        y += 0.3;
      }
    }
    if (!silent) this.audio.sfx(Object.values(fx).some((v) => v < 0) ? 'statdown' : 'stat');
    this.bus.emit('stat', {});
  }

  effectiveStat(k) {
    const v = this.state.stats[k] ?? 0;
    return k === 'charisma' ? v - sunEffects(this.state.sun.exposure).charismaPenalty : v;
  }

  sunPenaltyFactor() {
    const l = sunEffects(this.state.sun.exposure).level;
    return [1, 0.9, 0.7, 0.5][l];
  }

  give(item) {
    const sun = this.state.sun;
    if (item === 'sunscreen') {
      applySunscreen(sun);
      this.hud.floater(this.player.headPoint().add(new THREE.Vector3(0, 0.4, 0)), '🧴 Protetor solar (90s)', '#5aa9ff');
      this.bus.emit('item', { kind: 'sunscreen' });
    } else if (item === 'coco' || item === 'water') {
      drink(sun, item);
      if (item === 'coco') this.state.counters.cocos++;
      else this.state.counters.waters++;
      this.audio.sfx('drink');
      this.player.setPose('drink', 1.4);
      this.hud.floater(this.player.headPoint().add(new THREE.Vector3(0, 0.4, 0)), item === 'coco' ? '🥥 Água de coco!' : '💧 Água gelada!', '#5aa9ff');
      this.bus.emit('item', { kind: item });
    }
  }

  hint(arlindo = false) {
    const list = buildHints(this);
    return this.picker.pick(arlindo ? 'arlindo' : 'valdir', list);
  }

  /** Ações disparadas pelos diálogos. Retorna true se foi executada já (imediata). */
  runAction(a, immediate) {
    const s = this.state;
    const f = s.flags;
    switch (a) {
      case 'buyCoco':
        this.give('coco');
        this.applyFx({ popularity: 1 }, true);
        return true;
      case 'startDeliveries':
        f.deliveryActive = true;
        this.deliveryTimer = 80;
        this.hud.alert(`🍦 Picolé em mãos! Leve para ${SPEAKERS[this.deliveryTarget()].name}`, 'Siga a estrela no mapa — ele derrete em 80 segundos!', 'info', 5);
        return true;
      case 'deliver': {
        f.deliveryActive = false;
        s.counters.deliveries++;
        this.applyFx({ popularity: 4, respect: 3, charisma: 2 });
        this.bus.emit('delivery', { n: s.counters.deliveries });
        if (s.counters.deliveries >= 3) {
          f.picolesDone = true;
          this.hud.alert('🍦 Entregas completas!', 'Volte na Tia Cleusa para ganhar um presente.', 'info', 4);
        } else this.hud.alert(`🍦 Entregue! (${s.counters.deliveries}/3)`, 'Volte na Tia Cleusa para pegar o próximo picolé.', 'info', 4);
        return true;
      }
      case 'cuiaQuest':
        f.cuiaQuest = true;
        this.spawnCuia();
        return true;
      case 'cuiaReturned':
        this.removeCuia();
        s.counters.challenges++;
        this.bus.emit('challenge', { id: 'cuia', success: true });
        return true;
      case 'umbrellaReturned':
        this.removeUmbrella();
        s.counters.challenges++;
        this.bus.emit('challenge', { id: 'guardasol', success: true });
        return true;
      case 'quizStart':
        this.quizScore = 0;
        return true;
      case 'challengeWin':
        s.counters.challenges++;
        this.bus.emit('challenge', { id: 'quiz', success: true });
        return true;
      case 'challengeLose':
        this.bus.emit('challenge', { id: 'quiz', success: false });
        return true;
      case 'minigame:danca':
      case 'minigame:saque':
        if (immediate) return false;
        this.startMinigame(a.split(':')[1]);
        return true;
      default:
        return true;
    }
  }

  startMinigame(kind) {
    const who = kind === 'danca' ? 'bianca' : 'carol';
    if (kind === 'danca') {
      const so = this.state.sound;
      const d = Math.hypot(this.player.pos.x - this.car.pos.x, this.player.pos.z - this.car.pos.z);
      if (!so.on || so.volume < 3 || so.volume > 7 || d > soundRadius(so.volume)) {
        this.openDialog('bianca', 'bianca', 'semSom');
        return;
      }
    }
    this.mode = 'minigame';
    this.minigameKind = kind;
    this.input.releaseLock();
    this.minigames.start(kind, (ok) => {
      if (ok) {
        this.state.counters.challenges++;
        this.bus.emit('challenge', { id: kind, success: true });
      } else this.bus.emit('challenge', { id: kind, success: false });
      this.mode = 'play';
      this.openDialog(who, who, ok ? 'win' : 'lose');
    });
  }

  // ============================================================= fluxo geral
  toMenu() {
    this.cinema.stopTimers();
    this.cinema.clearFx();
    if (this.cinema.active) this.cinema.finish();
    this.mode = 'menu';
    this.hud.show(false);
    this.mobile.show(false);
    this.epiEl.classList.add('hidden');
    this.dialogUI.hide();
    this.bubbles.clear();
    this.audio.setSiren(false);
    this.audio.setEngine(false);
    this.audio.setMode('menu', 1);
    this.input.releaseLock();
    this.input.allowLock = false;
    this.traffic.resetPolice();
    this.state = createRunState();
    this.world.setTime(1);
    this.npcs.configure(1);
    this.car.place(STALLS.chegada.x - 0.6, STALLS.chegada.z, PARK.angle);
    this.car.trunkTarget = 0;
    this.player.group.visible = true;
    this.player.place(-3, 26, Math.PI / 2);
    this.player.clearPose();
    this.menus.showMain();
  }

  newGame() {
    this.save.clearRun();
    this.state = createRunState();
    this.achievements.runUnlocked.clear();
    this.menus.hide();
    this.cinema.clearFx();
    this.audio.resume();
    this.mode = 'cutscene';
    this.hud.show(false);
    this.world.setTime(1);
    this.npcs.configure(1);
    this.cinema.play(this.cinema.introScript(), {
      onDone: () => this.startPhase(1),
    });
  }

  continueGame() {
    const data = this.save.loadCheckpoint();
    if (!data) return this.newGame();
    this.state = deepCopy(data.state);
    this.achievements.runUnlocked.clear();
    this.menus.hide();
    this.startPhase(this.state.phase, { fromSave: true });
  }

  restartPhase() {
    const data = this.save.loadCheckpoint();
    if (data) this.state = deepCopy(data.state);
    this.menus.hide();
    this.startPhase(this.state.phase, { fromSave: true });
  }

  startPhase(n, { fromSave = false } = {}) {
    const s = this.state;
    s.phase = n;
    s.phaseTime = 0;
    s.sound.disturbance = 0;
    s.sound.risk = 0;
    s.sound.armed = [true, true, true];
    s.sound.on = false;
    s.sun.exposure = Math.min(s.sun.exposure, 20);
    const f = s.flags;
    f.deliveryActive = false;
    f.umbrellaFlying = false;
    f.umbrellaCaught = false;
    if (f.cuiaQuest && !f.cuiaReturned) f.cuiaFound = false;
    this.cinema.stopTimers();
    this.cinema.clearFx();
    this.removeCuia();
    this.removeUmbrella();
    this.traffic.resetPolice();
    this.audio.setSiren(false);
    this.world.setTime(n);
    this.npcs.configure(n);
    this.car.setHeadlights(n === 5);
    this.car.trunkTarget = 0;
    this.player.group.visible = true;
    this.player.clearPose();
    this.player.inCar = false;
    this.player.resting = false;
    this.player.seat = undefined;
    this.player.setSunburn(s.sun.exposure);
    if (n === 1) {
      this.car.place(-11, 62, Math.PI);
      const d = this.car.doorPoint(0.55);
      this.player.place(d.x, d.z, -Math.PI / 2);
    } else {
      this.car.place(STALLS.chegada.x - 0.6, STALLS.chegada.z, PARK.angle);
      const starts = { 2: [-3, 31, Math.PI], 3: [6, -36, Math.PI / 2], 4: [2, 6, Math.PI / 2], 5: [-12.6, 33, Math.PI] };
      const [x, z, h] = starts[n];
      this.player.place(x, z, h);
    }
    const away = Math.hypot(this.player.pos.x - this.car.pos.x, this.player.pos.z - this.car.pos.z) < 4;
    this.camYaw = away ? Math.atan2(this.player.pos.x - this.car.pos.x, this.player.pos.z - this.car.pos.z) : this.player.heading + Math.PI;
    if (n === 4 && f.cuiaQuest && !f.cuiaReturned) this.spawnCuia();
    this.phases.start(n);
    this.save.saveCheckpoint(deepCopy(s));
    this.bus.emit('phase:start', { phase: n });
    this.mode = 'phaseIntro';
    this.hud.show(false);
    this.audio.setMode('off');
    this.audio.sfx('phase');
    this.snapCamera();
    this.menus.showPhaseIntro(this.phases.def, () => {
      this.mode = 'play';
      this.hud.show(true);
      this.mobile.show(true);
      this.input.allowLock = true;
      this.phaseHint(n);
    });
  }

  phaseHint(n) {
    const hints = {
      1: ['Bem-vindo a Capão!', 'WASD para andar, mouse para a câmera. O Juca está acenando perto da vaga.'],
      2: ['Hora do som! 🔊', 'Pare o HB20 nas áreas ♪ do mapa, som entre 4 e 7, e espere a galera chegar. Cuidado com a Brigada!'],
      3: ['Sol a pino! ☀️', 'A exposição sobe rápido. Sombra, água, coco, protetor e o mar são seus amigos.'],
      4: ['Hora da conquista 💬', 'Boas escolhas de diálogo e desafios definem seu destino. Fique de olho no Diário [J].'],
      5: ['A Volta Final 🌅', 'Passe pelos 4 portais de torcida com o som na medida e estacione na Vaga de Honra.'],
    };
    const [a, b] = hints[n];
    this.hud.alert(a, b, 'info', 6);
  }

  onPhaseObjectivesDone(phase) {
    if (phase === 5) return;
    const def = this.phases.def;
    setTimeout(() => {
      if (this.mode !== 'play' && this.mode !== 'dialog') return;
      const finish = () => {
        this.mode = 'phaseEnd';
        this.state.flags['phase' + phase + 'Done'] = true;
        this.bus.emit('phase:complete', { phase });
        this.hud.show(false);
        this.mobile.show(false);
        this.input.releaseLock();
        this.audio.sfx('phase');
        const lines = { 1: 'A orla já sabe: tem um alemão novo na área.', 2: 'O som da Beira-Mar agora tem dono.', 3: 'O sol tentou, mas o Stein resistiu.', 4: 'Corações, cuias e guarda-sóis: a tarde foi intensa.' }[phase];
        this.menus.showPhaseComplete(def, lines, () => {
          this.menus.hide();
          this.startPhase(phase + 1);
        });
      };
      if (this.dialogue.active) this.dialogue.end();
      if (this.player.inCar) this.exitCar(true);
      this.traffic.resetPolice();
      this.audio.setSiren(false);
      if (def.outro) {
        this.mode = 'cutscene';
        this.hud.show(false);
        const steps = def.outro.map((l) => ({
          dur: Math.max(3, l[1].length * 0.055),
          say: l,
          cam: { from: (g) => g.player.pos.clone().add(new THREE.Vector3(Math.sin(g.player.heading) * 3.2 + 1, 1.8, Math.cos(g.player.heading) * 3.2 + 1)), look: (g) => g.player.pos.clone().setY(1.2) },
        }));
        this.player.inCar = false;
        this.player.group.visible = true;
        this.player.setPose('cheer', 2);
        this.cinema.play(steps, { onDone: finish });
      } else finish();
    }, 1200);
  }

  pause() {
    if (this.mode !== 'play') return;
    this.mode = 'paused';
    this.input.releaseLock();
    this.menus.showPause();
    this.audio.setListener({ distance: 0, radius: 1, duck: 0.25 });
  }

  resume() {
    this.menus.hide();
    this.mode = 'play';
  }

  // ================================================================ diálogos
  openDialog(treeId, npcId, node = null) {
    const ok = this.dialogue.start(
      treeId,
      npcId,
      () => {
        if (this.mode === 'dialog') this.mode = 'play';
      },
      node,
    );
    if (ok) {
      this.mode = 'dialog';
      this.input.releaseLock();
    }
    return ok;
  }

  talkTo(n) {
    const s = this.state;
    const tree = n.named ? n.def.dialog(this) : n.dialog;
    this.talkingTo = n.id;
    // vira um para o outro
    const p = this.player.pos;
    this.player.heading = Math.atan2(n.x - p.x, n.z - p.z);
    this.player.sync();
    if (!n.home?.pose || n.home.pose === 'idle' || n.behavior !== 'static') n.heading = Math.atan2(p.x - n.x, p.z - n.z);
    if (n.ambient && !n.named) {
      if (s.social.talked[n.id]) {
        this.bubbles.say(n, this.picker.pick('again', ['Bah, tu de novo, alemão!', 'Boa praia pra ti!', 'Aproveita o verão!', 'Cuidado com o sol!']), 2.4);
        return;
      }
      n.talkPause = 4;
    }
    s.social.talked[n.id] = true;
    this.bus.emit('talk', { npc: n.id });
    this.openDialog(tree, n.id);
  }

  deliveryTarget() {
    const f = this.state.flags;
    if (!f.deliveryActive) return null;
    return DELIVERY_ORDER[this.state.counters.deliveries] || null;
  }
  deliveryLine() {
    return DELIVERY_LINES[this.talkingTo] || 'Valeu, alemão!';
  }
  deliveryMarker() {
    const f = this.state.flags;
    const t = this.deliveryTarget();
    if (t) return this.npcs.posOf(t);
    if (!f.cleusaRewarded) return this.npcs.posOf('cleusa');
    return null;
  }
  nextSpot() {
    const done = this.state.counters.spots;
    return Object.values(SPOTS).find((s) => !done.includes(s.id)) || null;
  }
  nextTurma() {
    const t = this.state.social.talked;
    const id = ['bianca', 'carol', 'julia'].find((k) => !t[k]);
    return id ? this.npcs.posOf(id) : null;
  }

  npcHasQuest(id) {
    const s = this.state;
    const f = s.flags;
    const p = s.phase;
    switch (id) {
      case 'valdir':
        return !f.metValdir;
      case 'juca':
        return p === 1 && !this.phases.done.estacionar;
      case 'cleusa':
        return p === 3 && !f.deliveryActive && !f.cleusaRewarded;
      case 'ronaldao':
        return (f.rgLost && !f.rgRecovered) || (p >= 3 && !f.metRonaldao) || (p >= 4 && f.cuiaFound && !f.cuiaReturned) || (p === 4 && !f.cuiaQuest);
      case 'bianca':
        return p === 4 && !f.biancaDone;
      case 'carol':
        return p === 4 && !f.carolDone;
      case 'julia':
        return p === 4 && !f.juliaDone;
      case 'gervasio':
        return !!f.umbrellaCaught && !f.umbrellaReturned;
      case 'arlindo':
        return false;
      default:
        return this.deliveryTarget() === id;
    }
  }

  // =============================================================== objetos
  spawnCuia() {
    if (this.cuiaObj || this.state.flags.cuiaFound) return;
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshStandardMaterial({ color: '#5a3a1e' }));
    c.scale.set(1, 1.1, 1);
    c.position.y = 0.12;
    const bomba = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.35, 6), new THREE.MeshStandardMaterial({ color: '#dfe3e8', metalness: 1, roughness: 0.2 }));
    bomba.position.set(0.03, 0.3, 0);
    bomba.rotation.z = -0.3;
    g.add(c, bomba);
    g.position.set(CUIA_SPOT.x, 0, CUIA_SPOT.z);
    g.rotation.z = 0.5;
    this.scene.add(g);
    this.cuiaObj = g;
  }
  removeCuia() {
    if (this.cuiaObj) {
      this.scene.remove(this.cuiaObj);
      this.cuiaObj = null;
    }
  }
  spawnUmbrella() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2, 6), new THREE.MeshStandardMaterial({ color: '#fff' }));
    pole.position.y = -0.8;
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.5, 12, 1, true), this.world.mats.umb2);
    g.add(pole, top);
    g.position.set(47, 2, -21);
    this.scene.add(g);
    this.umbrellaObj = g;
    this.umbrellaPath = { t: 0 };
  }
  removeUmbrella() {
    if (this.umbrellaObj) {
      this.umbrellaObj.parent?.remove(this.umbrellaObj);
      this.umbrellaObj = null;
    }
  }

  // ============================================================= callbacks
  onCrash() {
    this.audio.sfx('crash');
    this.state.counters.crashes++;
    this.bubbles.say('stein', this.picker.pick('crash', LINES.crash), 2, 'stein');
    if (this.state.counters.crashes % 2 === 0) this.applyFx({ respect: -1 });
  }

  onPoliceDispatched() {
    this.hud.alert('🚓 A BRIGADA ESTÁ VINDO!', 'Baixe o volume para 6 ou menos antes da viatura chegar!', 'danger', 3);
    this.audio.sfx('complaint');
  }

  onPoliceArrive() {
    const s = this.state;
    const result = resolvePatrol(s.sound);
    this.hud.clearAlert();
    if (result === 'escape') {
      this.bubbles.say({ x: this.traffic.police.group.position.x, y: 2.2, z: this.traffic.police.group.position.z }, this.picker.pick('patrol', LINES.patrolPass), 3);
      this.hud.toast('😎', 'DESPISTOU A BRIGADA', 'Som na medida, viatura passou reto!');
      this.applyFx({ respect: 2 }, true);
      this.bus.emit('police:escape', {});
      return;
    }
    this.bus.emit('police:warning', { n: s.sound.warnings });
    this.applyFx({ popularity: -5, respect: -6 }, true);
    if (this.player.inCar) this.exitCar(true);
    if (s.sound.warnings >= 3) {
      this.triggerEnding('decibeis');
      return;
    }
    this.mode = 'cutscene';
    this.hud.show(false);
    this.input.releaseLock();
    this.cinema.play(this.cinema.policeScript('warning', s.sound.warnings), {
      skippable: true,
      onDone: () => {
        for (const id of ['tadeu', 'katia']) {
          const n = this.npcs.get(id);
          n.staged = false;
          n.active = false;
          n.group.visible = false;
        }
        this.audio.setSiren(false);
        this.mode = 'play';
        this.hud.show(true);
        this.hud.alert(`⚠️ Advertência ${s.sound.warnings}/3`, 'Na terceira advertência, a Brigada leva o Stein e o paredão.', 'danger', 4);
      },
    });
  }

  faint() {
    const s = this.state;
    if (this.mode !== 'play') return;
    if (this.player.inCar) return;
    this.mode = 'cutscene';
    this.hud.show(false);
    this.input.releaseLock();
    this.player.resting = false;
    applyFaint(s.sun);
    if (s.phase === 3) s.flags.faintedP3 = true;
    s.flags.carriedLikeKid = true;
    this.bus.emit('faint', { n: s.sun.faints });
    this.cinema.play(this.cinema.faintScript(), {
      skippable: false,
      onDone: () => {
        this.fadeEl.style.opacity = 0;
        const r = this.npcs.get('ronaldao');
        r.staged = false;
        r.x = r.home.x;
        r.z = r.home.z;
        r.heading = r.home.h;
        this.player.clearPose();
        this.applyFx({ popularity: -6 }, true);
        this.mode = 'play';
        this.hud.show(true);
        this.hud.alert(`🥵 Desmaio ${s.sun.faints}`, s.sun.faints >= 2 ? 'Cuidado: 3 desmaios e é insolação na certa.' : 'Fique na sombra, beba água e use protetor.', 'danger', 4);
      },
    });
  }

  // ================================================================= finais
  finalTrigger() {
    this.bus.emit('final:trigger', {});
    const id = evaluateEnding(this.state, this.achievements.count());
    this.triggerEnding(id);
  }

  triggerEnding(id) {
    if (id === 'escolha') {
      this.mode = 'ending';
      this.hud.show(false);
      this.input.releaseLock();
      this.menus.showChoice(
        'Seu coração está dividido...',
        'Você conquistou o Ronaldão E a turma do quiosque. Onde o Stein vai ver o pôr do sol?',
        [
          { label: '🧉 Na guarita do Posto 9, com o Ronaldão', value: 'coracao' },
          { label: '⭐ No letreiro, com a Bianca, a Carol e a Júlia', value: 'donjuan' },
        ],
        (pick) => {
          this.menus.hide();
          this.triggerEnding(pick);
        },
      );
      return;
    }
    const e = ENDINGS[id];
    this.mode = 'ending';
    this.endingId = id;
    this.hud.show(false);
    this.mobile.show(false);
    this.dialogUI.hide();
    this.input.releaseLock();
    this.traffic.resetPolice();
    this.audio.setSiren(false);
    this.audio.setEngine(false);
    this.player.inCar = false;
    this.player.group.visible = true;
    this.bubbles.clear();
    this.world.setTime(5);
    this.meta.endings[id] = (this.meta.endings[id] || 0) + 1;
    this.save.saveMeta(this.meta);
    this.bus.emit('ending', { id });
    if (e.music === 'stereo') {
      this.audio.setMode('off');
    } else this.audio.setMode(e.music, e.track ?? 1);
    this.cinema.play(this.cinema.endingScript(id), {
      skippable: true,
      onDone: () => this.showEpilogue(id),
    });
  }

  showEpilogue(id) {
    const e = ENDINGS[id];
    this.cinema.stopTimers();
    this.audio.setSiren(false);
    this.epiEl.innerHTML = `<div><div class="t1">${e.epilogue}</div>${e.epilogue2 ? `<div class="t2">${e.epilogue2}</div>` : ''}<div class="t2" style="margin-top:28px;font-size:14px">clique para continuar</div></div>`;
    this.epiEl.classList.remove('hidden');
    requestAnimationFrame(() => this.epiEl.classList.add('show'));
    let done = false;
    const next = () => {
      if (done) return;
      done = true;
      this.epiEl.classList.remove('show');
      setTimeout(() => this.epiEl.classList.add('hidden'), 600);
      this.menus.showEnding(id, (action) => {
        this.cinema.clearFx();
        this.player.setSunburn(this.state.sun.exposure);
        if (action === 'again') this.newGame();
        else if (action === 'phase5') this.continueGame();
        else this.toMenu();
      });
    };
    this.epiEl.onclick = next;
    this.epiTimer = setTimeout(next, 6500);
  }

  // ============================================================ carro
  enterCar() {
    this.player.inCar = true;
    this.player.group.visible = false;
    this.player.resting = false;
    this.audio.sfx('door');
    this.audio.setEngine(true);
    this.bus.emit('car:enter', {});
  }

  exitCar(force = false) {
    if (!force && Math.abs(this.car.speed) > 1.5) return;
    const c = this.world.colliders;
    let p = this.car.doorPoint(0.55);
    if (c.blocked(p.x, p.z, 0.35)) {
      const c2 = { x: 2 * this.car.pos.x - p.x, z: 2 * this.car.pos.z - p.z };
      p = c.blocked(c2.x, c2.z, 0.35) ? this.car.trunkPoint(0.8) : c2;
    }
    this.player.place(p.x, p.z, this.car.heading - Math.PI / 2);
    this.player.inCar = false;
    this.player.group.visible = true;
    this.car.speed = 0;
    this.audio.sfx('door');
    this.audio.setEngine(false);
    this.bus.emit('car:exit', {});
  }

  toggleStereo() {
    const s = this.state.sound;
    s.on = !s.on;
    if (s.on && s.volume === 0) s.volume = 3;
    this.audio.sfx('click');
    this.bus.emit(s.on ? 'stereo:on' : 'stereo:off', {});
    this.hud.floater(this.car.pos.clone().setY(2.4), s.on ? `🔊 ${TRACKS[s.track].name}` : '🔇 Som desligado', '#ffffff');
  }

  checkParking(dt) {
    const car = this.car;
    if (this.parkedEmitted && this.parkEval && Math.hypot(car.pos.x - this.parkEval.x, car.pos.z - this.parkEval.z) > 1) this.parkedEmitted = false;
    if (Math.abs(car.speed) < 0.35) {
      this.stillT = (this.stillT || 0) + dt;
      if (this.stillT > 0.5 && !this.parkedEmitted) {
        this.parkedEmitted = true;
        this.parkEval = { x: car.pos.x, z: car.pos.z };
        let spot = 'any';
        for (const st of [STALLS.chegada, STALLS.honra]) {
          const d = Math.hypot(car.pos.x - (st.x - 0.6), car.pos.z - st.z);
          const a = Math.abs(((car.heading - PARK.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          const aligned = a > Math.PI - 0.7 || a < 0.7;
          if (d < 2.0 && aligned) spot = st.id;
        }
        if (car.pos.x < X.park1 + 0.4 && car.pos.x > X.park0 - 1 && spot === 'any') spot = 'vaga';
        if (spot !== 'any') {
          this.bus.emit('car:parked', { spot });
          if (spot === 'chegada' || spot === 'honra') {
            this.audio.sfx('success');
            this.hud.floater(car.pos.clone().setY(2.6), spot === 'honra' ? '🏁 Vaga de Honra!' : '🅿️ Estacionado!', '#8bd450');
          }
        }
      }
    } else if (Math.abs(car.speed) > 1) {
      this.stillT = 0;
      this.parkedEmitted = false;
    }
  }

  // ================================================================== loop
  frame() {
    const now = performance.now();
    let dt = (now - this.last) / 1000;
    this.realDt = dt;
    this.last = now;
    dt = Math.min(dt, 0.05) * (this.timeScale || 1);
    this.t += dt;
    try {
      this.update(dt);
    } catch (e) {
      console.error(e);
    }
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
    this.fpsAcc = this.fpsAcc ? this.fpsAcc * 0.95 + (1 / Math.max(1e-3, this.realDt)) * 0.05 : 30;
    this.fps = Math.round(this.fpsAcc);
  }

  update(dt) {
    const input = this.input;
    const m = this.mode;
    if (m === 'menu') {
      const a = Math.sin(this.t * 0.07);
      this.camera.position.set(-24 + Math.abs(a) * 6, 8 + a * 2, a * 26);
      this.camera.lookAt(14, 3.5, a * 6);
    }
    if (m === 'play') this.updatePlay(dt);
    else if (m === 'dialog') {
      this.dialogUI.update(dt, input);
      this.updateCamera(dt, false);
    } else if (m === 'minigame') {
      this.minigames.update(dt, input);
      this.updateCamera(dt, false);
    } else if (m === 'paused') {
      if (input.hit('Escape')) this.resume();
    } else if (m === 'cutscene' || m === 'ending') {
      this.cinema.update(dt);
      if (input.hit('Escape') && this.cinema.active) this.cinema.skip();
    } else if (m === 'phaseIntro') {
      if (input.hit('Space', 'Enter', 'KeyE')) this.menus.skipFn?.();
    }
    // animações sempre vivas
    if (m !== 'paused') {
      const s = this.state;
      const so = s.sound;
      const pulse = this.audio.bassPulse() * (so.on ? so.volume / 10 : 0);
      const isStereo = this.mode === 'play' || this.mode === 'dialog' || this.mode === 'minigame';
      this.car.update(dt, isStereo ? pulse : 0, isStereo && so.on);
      if (!this.player.inCar) {
        const dCar = Math.hypot(this.player.pos.x - this.car.pos.x, this.player.pos.z - this.car.pos.z);
        const danceOk = so.on && so.volume >= 4 && dCar < soundRadius(so.volume) * 0.6;
        this.player.update(dt, {
          dance: (isStereo && danceOk) || (this.mode === 'minigame' && this.minigameKind === 'danca'),
          beat: this.audio.beat(),
          talking: this.player.talking,
          seat: this.player.seat,
          waterDepth: Math.max(0, this.player.pos.x - this.world.shoreAt(this.player.pos.z) - 1),
          onStep: () => this.audio.sfx('step', { sand: this.world.surfaceAt(this.player.pos.x, this.player.pos.z) === 'sand' }),
        });
      }
      this.npcs.update(dt, this.camera.position);
      if (m === 'play' || m === 'dialog' || m === 'minigame' || m === 'menu') this.traffic.update(dt, true);
      else this.traffic.updateLightsOnly(dt);
      const focus = this.player.inCar ? this.car.pos : this.player.pos;
      this.world.update(dt, this.camera, m === 'menu' ? new THREE.Vector3(0, 0, 10) : focus);
      if (m !== 'play') {
        if (this.lastMode === 'play') {
          this.bubbles.setTags([]);
          this.world.setMarkers([]);
        }
      }
      this.lastMode = m;
      this.bubbles.update(dt, this.camera);
      if (this.hud && (m === 'play' || m === 'dialog' || m === 'minigame')) this.hud.update(dt);
      this.updateAudio();
    }
  }

  updateAudio() {
    const s = this.state.sound;
    const m = this.mode;
    if (m === 'play' || m === 'dialog' || m === 'minigame') {
      this.audio.setMode(s.on ? 'stereo' : 'off', s.track);
      this.audio.setTrack(s.track);
      this.audio.setLevel(s.volume);
      const d = this.player.inCar ? 0 : Math.hypot(this.player.pos.x - this.car.pos.x, this.player.pos.z - this.car.pos.z);
      this.audio.setListener({ distance: d, radius: soundRadius(s.volume), inCar: this.player.inCar, duck: m === 'dialog' ? 0.55 : 1 });
      const px = this.player.inCar ? this.car.pos.x : this.player.pos.x;
      this.audio.setAmbience(clamp(0.12 + (px + 10) / 110, 0.1, 0.75) * 0.5);
    } else if (m === 'menu' || m === 'cutscene' || m === 'ending') {
      this.audio.setListener({ distance: 0, radius: 30, inCar: true, duck: 1 });
      this.audio.setAmbience(m === 'menu' ? 0.2 : 0.3);
    }
  }

  snapCamera() {
    const target = this.player.inCar ? this.car.pos.clone().setY(1.2) : this.player.pos.clone().setY(1.25);
    const d = this.player.inCar ? 7 : this.camDist;
    this.camera.position.set(target.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * d, target.y + Math.sin(this.camPitch) * d, target.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * d);
    this.camera.lookAt(target);
  }

  updateCamera(dt, allowInput = true) {
    const input = this.input;
    const sens = this.meta.settings.sensitivity;
    if (allowInput) {
      if (input.mouseDX || input.mouseDY) this.camUserT = 2;
      this.camYaw -= input.mouseDX * 0.0028 * sens;
      this.camPitch = clamp(this.camPitch + input.mouseDY * 0.0022 * sens, -0.1, 1.15);
      this.camDist = clamp(this.camDist + input.wheel * 0.5, 2.4, 9);
    }
    this.camUserT -= dt;
    const inCar = this.player.inCar;
    let target;
    let dist;
    let pitch = this.camPitch;
    if (inCar) {
      target = this.car.pos.clone().setY(1.25);
      dist = 7.2;
      pitch = Math.max(0.18, Math.min(0.6, this.camPitch));
      if (this.camUserT <= 0) {
        const behind = this.car.heading + Math.PI + (this.car.speed < -0.5 ? Math.PI : 0);
        this.camYaw = dampAngle(this.camYaw, behind, 2.5, dt);
      }
    } else {
      target = this.player.pos.clone().setY(1.25 - this.player.sink);
      dist = this.camDist;
    }
    const dir = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.camYaw) * Math.cos(pitch));
    // colisão da câmera com os prédios
    let d = dist;
    for (const b of this.world.buildings) {
      if (b.minX > target.x + 12 || b.maxX < target.x - 12 || b.minZ > target.z + 12 || b.maxZ < target.z - 12) continue;
      for (let k = 0.6; k <= dist; k += 0.3) {
        const px = target.x + dir.x * k;
        const py = target.y + dir.y * k;
        const pz = target.z + dir.z * k;
        if (px > b.minX - 0.3 && px < b.maxX + 0.3 && pz > b.minZ - 0.3 && pz < b.maxZ + 0.3 && py < b.h) {
          d = Math.min(d, k - 0.3);
          break;
        }
      }
    }
    const desired = target.clone().addScaledVector(dir, Math.max(1.2, d));
    desired.y = Math.max(desired.y, 0.4);
    this.camera.position.lerp(desired, 1 - Math.exp(-14 * dt));
    this.camera.lookAt(target);
  }

  // ========================================================== jogabilidade
  updatePlay(dt) {
    const input = this.input;
    const s = this.state;
    const p = this.player;
    const car = this.car;
    s.playTime += dt;
    s.phaseTime += dt;
    for (const k of Object.keys(this.cooldowns)) this.cooldowns[k] -= dt;

    if (input.hit('Escape')) return this.pause();
    if (input.hit('Tab')) {
      this.mode = 'paused';
      this.input.releaseLock();
      this.menus.showAchievements(() => this.resume());
      return;
    }
    if (input.hit('KeyJ')) {
      this.mode = 'paused';
      this.input.releaseLock();
      this.menus.showJournal(() => this.resume());
      return;
    }
    // volume e faixa (controle pelo celular do Stein)
    const so = s.sound;
    if (input.hit('KeyR', 'Equal', 'NumpadAdd')) {
      so.volume = Math.min(10, so.volume + 1);
      if (!so.on) this.hud.alert('🔇 O som está desligado', 'Ligue com [Espaço] perto do porta-malas (ou dentro do carro).', 'info', 2.5);
      this.audio.sfx('blip', { pitch: 400 + so.volume * 60 });
      this.bus.emit('volume', { v: so.volume });
    }
    if (input.hit('KeyQ', 'Minus', 'NumpadSubtract')) {
      so.volume = Math.max(0, so.volume - 1);
      this.audio.sfx('blip', { pitch: 400 + so.volume * 60 });
      this.bus.emit('volume', { v: so.volume });
    }
    if (input.hit('KeyT')) {
      so.track = (so.track + 1) % TRACKS.length;
      this.hud.floater(car.pos.clone().setY(2.4), '♪ ' + TRACKS[so.track].name, '#ffffff');
      this.bus.emit('track', { track: so.track });
    }
    if (input.hit('KeyH') && p.inCar) {
      this.audio.sfx('horn');
      if (Math.random() < 0.5) this.bubbles.say('stein', 'Fom fom! 📯', 1.4, 'stein');
    }

    const sunFx = sunEffects(s.sun.exposure);
    const dyn = this.traffic.obstacles();
    let running = false;
    if (p.inCar) {
      car.drive(dt, input, this.world.colliders, dyn);
      this.audio.setEngineLoad(Math.abs(car.speed) / 15, Math.abs(car.throttle));
      this.checkParking(dt);
      this.hud.setPrompts([
        { key: 'E', text: Math.abs(car.speed) > 1.5 ? 'Pare para sair' : 'Sair do carro' },
        { key: 'Espaço', text: so.on ? 'Desligar o som' : 'Ligar o som' },
        { key: 'H', text: 'Buzina' },
      ]);
      if (input.hit('KeyE')) this.exitCar();
      else if (input.hit('Space')) this.toggleStereo();
    } else {
      if (p.resting) {
        const ax = input.axis();
        if (Math.hypot(ax.x, ax.y) > 0.1 || input.hit('KeyE')) {
          p.resting = false;
          p.seat = undefined;
          p.clearPose();
          input.consume('KeyE');
        }
      } else {
        running = p.move(dt, input, this.camYaw, this.world.colliders, { speedMul: sunFx.speedMul, canRun: sunFx.canRun, dynamic: [...dyn, { x: car.pos.x + car.forward.x * 1.2, z: car.pos.z + car.forward.z * 1.2, r: 0.95 }, { x: car.pos.x - car.forward.x * 1.2, z: car.pos.z - car.forward.z * 1.2, r: 0.95 }] });
      }
      this.handleInteractions(dt);
    }
    this.updateCamera(dt, true);
    if (this.mode !== 'play') return;
    car.trunkTarget = so.on && !p.inCar && Math.abs(car.speed) < 0.5 ? 1 : 0;

    // superfície, sombra, mar
    const px = p.inCar ? car.pos.x : p.pos.x;
    const pz = p.inCar ? car.pos.z : p.pos.z;
    const shore = this.world.shoreAt(pz);
    const inWater = !p.inCar && px > shore;
    this.inShade = p.inCar || this.world.isShaded(px, pz);
    const resting = !!p.resting && this.inShade;
    if (!p.inCar && this.inShade) this.bus.emit('shade', { dt });
    if (resting) this.bus.emit('rest', { dt });
    if (inWater) this.throttleEmit('zone-sea', 0.5, 'zone', { id: 'sea' });
    if (!p.inCar && Math.hypot(px - (LANDMARKS.letreiro.x - 3), pz) < 9) this.throttleEmit('zone-let', 0.5, 'zone', { id: 'letreiro' });
    if (!p.inCar && px > X.calc0 && px < X.calc1) s.counters.walked += p.speed * dt;
    if (inWater && px > shore + 5.5 && s.phase >= 3 && !s.flags.rgLost && !s.flags.rgRecovered) {
      s.flags.rgLost = true;
      this.audio.sfx('splash');
      this.hud.alert('😱 A carteira com o RG escorregou do bolso!', 'A água já tá no peito do Stein... Talvez o salva-vidas encontre.', 'danger', 5);
    }
    if (inWater && !this.wasInWater) this.audio.sfx('splash');
    this.wasInWater = inWater;

    // sol
    const sunEv = stepSun(s.sun, dt, { intensity: PHASE_INTENSITY[s.phase], inShade: this.inShade, resting, inWater, running });
    p.setSunburn(s.sun.exposure);
    for (const e of sunEv) {
      if (e.type === 'faint') return this.faint();
      if (e.type === 'level' && e.up && e.level >= 2) {
        this.hud.alert(e.level === 3 ? '🔥 EXPOSIÇÃO CRÍTICA!' : '🥵 Exposição solar elevada', e.level === 3 ? 'O Stein vai desmaiar! Sombra, água ou mar, AGORA.' : 'Procure sombra, água ou passe protetor.', 'danger', 3.5);
        this.bubbles.say('stein', this.picker.pick('sun', LINES.sun), 2.5, 'stein');
      }
    }

    // som
    const dCar = p.inCar ? 0 : Math.hypot(px - car.pos.x, pz - car.pos.z);
    const R = soundRadius(so.on ? so.volume : 0);
    const spot = this.updateSpots(dt);
    const neusa = LANDMARKS.neusa;
    const sensitivity = Math.hypot(car.pos.x - neusa.x, car.pos.z - neusa.z) < 50 ? 1.6 : Math.hypot(car.pos.x, car.pos.z) < 30 ? 0.7 : 1;
    const { events, popDelta } = stepSound(so, dt, {
      listeners: this.npcs.listeners,
      annoyed: this.npcs.annoyed,
      sensitivity,
      playerNear: dCar < Math.max(R, 10),
      atSpot: !!spot,
      policeEnabled: s.phase >= 2,
      patrolActive: this.traffic.patrolActive,
      decayEnabled: s.phase >= 2,
      sunPenalty: sunFx.popMul,
    });
    if (popDelta) this.applyFx({ popularity: popDelta }, true);
    for (const e of events) {
      if (e.type === 'complaint') this.onComplaint(e.level, sensitivity > 1);
      if (e.type === 'dispatch') this.traffic.dispatchPolice();
    }
    if (this.traffic.police.active && this.traffic.police.state === 'coming') {
      const v = so.on ? so.volume : 0;
      this.hud.alert(v >= 7 ? '🚓 A BRIGADA ESTÁ VINDO!' : '🚓 Viatura passando...', v >= 7 ? `Baixe o volume para 6 ou menos! Chegada em ${Math.ceil(this.traffic.police.eta)}s` : 'Som na medida. Fica tranquilo, alemão.', v >= 7 ? 'danger' : 'info', 0.3);
    }
    if (so.maxStreak10 >= 20 && !s.flags.terrorShown) s.flags.terrorShown = true;

    // fase 3: entregas
    if (s.flags.deliveryActive) {
      this.deliveryTimer -= dt;
      if (this.deliveryTimer <= 0) {
        s.flags.deliveryActive = false;
        this.applyFx({ popularity: -1 });
        this.hud.alert('💧 O picolé virou suco!', 'Volte na Tia Cleusa para pegar outro.', 'danger', 4);
      } else if (Math.floor(this.deliveryTimer) % 10 === 0 && this.deliveryTimer % 1 < dt) this.hud.alert(`🍦 Picolé derretendo: ${Math.ceil(this.deliveryTimer)}s`, `Leve para ${SPEAKERS[this.deliveryTarget()].name}`, 'info', 2);
    }
    // fase 4: guarda-sol voador
    if (s.phase === 4 && s.phaseTime > 50 && !s.flags.umbrellaFlying && !s.flags.umbrellaReturned) {
      s.flags.umbrellaFlying = true;
      this.spawnUmbrella();
      this.hud.alert('🌬️ NORDESTÃO! O guarda-sol do Seu Gervásio saiu voando!', 'Corra até ele e aperte [E] para agarrar!', 'danger', 5);
      const gv = this.npcs.get('gervasio');
      if (gv) this.bubbles.say(gv, 'MEU GUARDA-SOL! PEGA, ALEMÃO!', 3, 'bad');
    }
    if (this.umbrellaObj && !s.flags.umbrellaCaught) {
      const u = this.umbrellaPath;
      u.t += dt;
      const k = Math.min(1, u.t / 22);
      this.umbrellaObj.position.set(47 + Math.sin(u.t * 0.7) * 6 + k * 10, 0.9 + Math.abs(Math.sin(u.t * 2.2)) * 1.6 * (1 - k * 0.7), -21 + k * 55);
      this.umbrellaObj.rotation.set(Math.sin(u.t * 3) * 0.6, u.t * 4, Math.cos(u.t * 2) * 0.5);
    }
    // fase 5: portais
    if (s.phase === 5 && p.inCar && s.counters.checkpoints < GATES.length) {
      const g = GATES[s.counters.checkpoints];
      if (Math.hypot(car.pos.x - g.x, car.pos.z - g.z) < 7) this.passGate(g);
    }
    // marcadores, etiquetas e falas
    this.updateMarkers();
    this.updateTags();
    if (!p.inCar && p.idleTime > 10 && (this.cooldowns.idleLine || 0) <= 0) {
      this.cooldowns.idleLine = 25;
      this.bubbles.say('stein', this.picker.pick('steinIdle', LINES.steinIdle), 2.6, 'stein');
    }
    // juca acenando
    if (s.phase === 1 && !this.phases.done.estacionar && (this.cooldowns.juca || 0) <= 0) {
      this.cooldowns.juca = 6;
      const j = this.npcs.get('juca');
      if (Math.hypot(j.x - px, j.z - pz) < 45) this.bubbles.say(j, this.picker.pick('juca', LINES.juca), 2.4);
    }
    if ((this.cooldowns.tick || 0) <= 0) {
      this.cooldowns.tick = 0.4;
      this.bus.emit('tick', {});
    }
  }

  throttleEmit(key, every, type, payload) {
    if ((this.cooldowns[key] || 0) > 0) return;
    this.cooldowns[key] = every;
    this.bus.emit(type, payload);
  }

  onComplaint(level, nearNeusa) {
    const s = this.state;
    this.applyFx({ respect: -2, popularity: -1 }, true);
    this.audio.sfx('complaint');
    if (nearNeusa || level >= 1) this.bubbles.say({ x: LANDMARKS.neusa.x, y: LANDMARKS.neusa.y + 1.8, z: LANDMARKS.neusa.z }, this.picker.pick('neusa', LINES.neusa), 3, 'bad');
    const n = this.npcs.list.find((x) => x.reaction === 'annoyed');
    if (n) this.bubbles.say(n, this.picker.pick('annoyed', LINES.annoyed), 2.5, 'bad');
    if (!s.flags.firstComplaint) {
      s.flags.firstComplaint = true;
      this.hud.alert('📣 Reclamação!', 'Volume alto demais irrita a vizinhança. Reclamações aumentam o risco da Brigada (🚓).', 'danger', 5);
    } else this.hud.alert(`📣 Reclamação nº ${s.sound.complaints}`, 'Baixe o som para acalmar a orla.', 'danger', 2.5);
  }

  passGate(g) {
    const s = this.state;
    const so = s.sound;
    const v = so.on ? so.volume : 0;
    s.counters.checkpoints++;
    this.audio.sfx('cheer');
    if (v >= 4 && v <= 7) {
      this.applyFx({ popularity: 6, charisma: 2 });
      this.hud.alert(`🎉 ${g.name}: a galera vibra!`, 'Som na medida certa.', 'info', 2.5);
    } else if (v >= 8) {
      this.applyFx({ popularity: 3 });
      so.disturbance = Math.min(100, so.disturbance + 25);
      this.hud.alert(`🔊 ${g.name}: ALTO DEMAIS!`, 'A galera gostou, a vizinhança não.', 'danger', 2.5);
    } else {
      this.applyFx({ popularity: -3 });
      this.hud.alert(`😴 ${g.name}: que som de geladeira!`, 'Aumenta esse volume, alemão!', 'danger', 2.5);
    }
    if (Math.abs(this.car.speed) > 12.5) {
      this.applyFx({ respect: -4 });
      this.bubbles.say({ x: g.x, y: 3, z: g.z }, 'Devagar, Schumacher!', 2.5, 'bad');
    }
    this.bus.emit('checkpoint', { i: s.counters.checkpoints });
  }

  updateSpots(dt) {
    const s = this.state;
    const so = s.sound;
    const car = this.car;
    if (s.phase < 2 || s.phase === 5) {
      this.npcs.setGather(null);
      this.hud.setSpot(null);
      return null;
    }
    const spot = Object.values(SPOTS).find((sp) => Math.hypot(car.pos.x - sp.x, car.pos.z - sp.z) < sp.r);
    const stopped = Math.abs(car.speed) < 0.5;
    if (!spot || !stopped || !so.on) {
      this.npcs.setGather(null);
      if (spot && stopped && !s.counters.spots.includes(spot.id)) this.hud.setSpot(`♪ ${spot.name}: ligue o som [Espaço]`, 0);
      else this.hud.setSpot(null);
      return null;
    }
    const done = s.counters.spots.includes(spot.id);
    this.npcs.setGather({ x: car.pos.x + 6, z: car.pos.z });
    if (done) {
      this.hud.setSpot(null);
      return spot;
    }
    this.spotProgress ||= {};
    const okVol = so.volume >= 4 && so.volume <= 7;
    if (okVol && this.npcs.listeners >= 3) this.spotProgress[spot.id] = (this.spotProgress[spot.id] || 0) + dt;
    const prog = Math.min(1, (this.spotProgress[spot.id] || 0) / 15);
    const msg = !okVol ? `♪ ${spot.name}: volume ideal entre 4 e 7` : this.npcs.listeners < 3 ? `♪ ${spot.name}: esperando a galera chegar (${this.npcs.listeners}/3)` : `♪ Show na ${spot.name}!`;
    this.hud.setSpot(msg, prog);
    if (prog >= 1) {
      s.counters.spots.push(spot.id);
      this.applyFx({ popularity: 8, charisma: 3 });
      this.audio.sfx('cheer');
      this.hud.alert(`🎤 Show na ${spot.name} concluído!`, `${s.counters.spots.length}/3 pontos estratégicos`, 'info', 3.5);
      this.bus.emit('spot:done', { spot: spot.id });
    }
    return spot;
  }

  updateMarkers() {
    const list = [];
    for (const o of this.phases.active()) {
      if (!o.marker) continue;
      const m = o.marker(this);
      if (m) list.push({ x: m.x, z: m.z, kind: 'beam', color: '#ffd23f' });
    }
    const s = this.state;
    if (s.phase >= 2 && s.phase <= 4) for (const sp of Object.values(SPOTS)) if (!s.counters.spots.includes(sp.id)) list.push({ x: sp.x, z: sp.z, kind: 'ring', color: '#2ec4b6', r: sp.r });
    if (this.cuiaObj) list.push({ x: CUIA_SPOT.x, z: CUIA_SPOT.z, kind: 'beam', color: '#ff9f1c' });
    if (this.umbrellaObj && !s.flags.umbrellaCaught) list.push({ x: this.umbrellaObj.position.x, z: this.umbrellaObj.position.z, kind: 'beam', color: '#ff5d8f' });
    if (s.flags.umbrellaCaught && !s.flags.umbrellaReturned) {
      const gv = this.npcs.posOf('gervasio');
      if (gv) list.push({ ...gv, kind: 'beam', color: '#ff5d8f' });
    }
    if (s.flags.cuiaFound && !s.flags.cuiaReturned) {
      const r = this.npcs.posOf('ronaldao');
      if (r) list.push({ ...r, kind: 'beam', color: '#ff9f1c' });
    }
    if (s.flags.rgLost && !s.flags.rgRecovered && s.flags.metRonaldao) {
      const r = this.npcs.posOf('ronaldao');
      if (r && Math.random() < 1) list.push({ ...r, kind: 'ring', color: '#ff5d5d', r: 1.4 });
    }
    this.world.setMarkers(list);
    this.currentMarkers = list.filter((m) => m.kind === 'beam');
  }

  updateTags() {
    const p = this.player.inCar ? this.car.pos : this.player.pos;
    const tags = [];
    for (const n of this.npcs.list) {
      if (!n.active || n.staged) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (n.named && SPEAKERS[n.id] && d < 16 && !['martin', 'tadeu', 'katia', 'secretario'].includes(n.id)) tags.push({ id: n.id, target: n, text: SPEAKERS[n.id].name, quest: this.npcHasQuest(n.id) });
      else if (n.ambient && n.dialog && !this.state.social.talked[n.id] && d < 9 && this.state.phase >= 2) tags.push({ id: n.id, target: n, text: '💬 Puxar papo' });
    }
    this.bubbles.setTags(tags);
  }

  // ========================================================== interações
  handleInteractions(dt) {
    const input = this.input;
    const s = this.state;
    const p = this.player;
    const P = p.pos;
    const car = this.car;
    const eOpts = [];
    const add = (d, text, fn) => eOpts.push({ d, text, fn });

    const dDoor = Math.min(Math.hypot(P.x - car.doorPoint(0.7).x, P.z - car.doorPoint(0.7).z), Math.hypot(P.x - car.pos.x, P.z - car.pos.z) - 0.8);
    if (dDoor < 1.9) add(dDoor + 0.3, 'Entrar no HB20', () => this.enterCar());

    let best = null;
    let bd = 2.7;
    for (const n of this.npcs.talkables()) {
      const d = Math.hypot(n.x - P.x, n.z - P.z);
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    if (best) {
      const name = best.named ? SPEAKERS[best.id]?.name || 'alguém' : 'banhista';
      add(bd, `Conversar com ${name}`, () => this.talkTo(best));
    }
    for (const b of this.world.points.bebedouros) {
      const d = Math.hypot(b.x - P.x, b.z - P.z);
      if (d < 1.7)
        add(d, (this.cooldowns[b.id] || 0) > 0 ? `Bebedouro (aguarde ${Math.ceil(this.cooldowns[b.id])}s)` : 'Beber água no bebedouro 💧', () => {
          if ((this.cooldowns[b.id] || 0) > 0) return;
          this.cooldowns[b.id] = 12;
          this.give('water');
        });
    }
    for (const b of this.world.points.protetor) {
      const d = Math.hypot(b.x - P.x, b.z - P.z);
      if (d < 1.7)
        add(d, (this.cooldowns[b.id] || 0) > 0 ? `Protetor (aguarde ${Math.ceil(this.cooldowns[b.id])}s)` : 'Passar protetor solar 🧴', () => {
          if ((this.cooldowns[b.id] || 0) > 0) return;
          this.cooldowns[b.id] = 40;
          this.give('sunscreen');
        });
    }
    for (const b of [...this.world.points.benches, ...this.world.points.chairs]) {
      const d = Math.hypot(b.x - P.x, b.z - P.z);
      if (d < 1.5)
        add(d + 0.4, 'Sentar e descansar', () => {
          p.place(b.x, b.z, b.heading);
          p.resting = true;
          p.seat = b.seat;
          p.setPose('sit', 9999);
        });
    }
    const L = LANDMARKS.letreiro;
    const dL = Math.hypot(P.x - (L.x - 2), P.z);
    if (dL < 6) {
      const finalActive = this.phases.current()?.id === 'destino';
      if (finalActive) add(0.1, '🌅 Encarar o destino no letreiro', () => this.finalTrigger());
      else if (!s.flags['selfie' + s.phase])
        add(dL + 0.5, 'Tirar selfie no letreiro 🤳', () => {
          s.flags['selfie' + s.phase] = true;
          s.counters.selfies++;
          p.setPose('flex', 1.8);
          this.audio.sfx('selfie');
          this.fadeEl.className = 'fade white';
          this.fadeEl.style.opacity = 0.8;
          setTimeout(() => (this.fadeEl.style.opacity = 0), 120);
          this.applyFx({ popularity: 3 });
          this.bubbles.say('stein', 'Postado: #CapãoDaCanoa #1m50DeCarisma', 2.6, 'stein');
          this.bus.emit('selfie', {});
        });
    }
    if (this.cuiaObj && !s.flags.cuiaFound) {
      const d = Math.hypot(P.x - CUIA_SPOT.x, P.z - CUIA_SPOT.z);
      if (d < 1.8)
        add(d, 'Pegar a cuia do Ronaldão 🧉', () => {
          s.flags.cuiaFound = true;
          this.removeCuia();
          this.audio.sfx('success');
          this.hud.alert('🧉 Achou a cuia!', 'Leve de volta para o Ronaldão no Posto 9.', 'info', 4);
        });
    }
    if (this.umbrellaObj && !s.flags.umbrellaCaught) {
      const u = this.umbrellaObj.position;
      const d = Math.hypot(P.x - u.x, P.z - u.z);
      if (d < 2.4)
        add(d, 'Agarrar o guarda-sol! ⛱️', () => {
          s.flags.umbrellaCaught = true;
          this.audio.sfx('success');
          this.umbrellaObj.position.set(0, 2.6, 0);
          this.umbrellaObj.rotation.set(0, 0, 0);
          this.umbrellaObj.scale.setScalar(0.6);
          this.player.group.add(this.umbrellaObj);
          this.hud.alert('⛱️ Pegou!', 'Devolva para o Seu Gervásio.', 'info', 3);
        });
    }
    eOpts.sort((a, b) => a.d - b.d);
    const prompts = [];
    if (eOpts.length) prompts.push({ key: 'E', text: eOpts[0].text });
    // ação contextual (Espaço)
    const dTrunk = Math.hypot(P.x - car.trunkPoint(0.5).x, P.z - car.trunkPoint(0.5).z);
    let space = null;
    if (dTrunk < 2.4) space = { text: s.sound.on ? 'Desligar o som 🔇' : 'Ligar o som 🔊', fn: () => this.toggleStereo() };
    else {
      const watchers = this.npcs.list.filter((n) => n.active && !n.staged && Math.hypot(n.x - P.x, n.z - P.z) < 9).length;
      if (watchers >= 2 && !p.resting) space = { text: 'Fazer pose 😎', fn: () => this.strikePose(watchers) };
    }
    if (space) prompts.push({ key: 'Espaço', text: space.text });
    if (p.resting) prompts.length = 0;
    if (p.resting) prompts.push({ key: 'WASD', text: this.inShade ? 'Descansando na sombra... (mova-se para levantar)' : 'Sentado no sol! Isso não refresca.' });
    this.hud.setPrompts(prompts);
    if (input.hit('KeyE') && eOpts.length && !p.resting) eOpts[0].fn();
    else if (input.hit('Space') && space) space.fn();
  }

  strikePose(watchers) {
    if ((this.cooldowns.pose || 0) > 0) {
      this.player.setPose('flex', 1.2);
      return;
    }
    this.cooldowns.pose = 8;
    this.player.setPose('flex', 1.8);
    this.bubbles.say('stein', this.picker.pick('poses', STEIN_POSES), 2.4, 'stein');
    if (watchers >= 3) this.applyFx({ charisma: 1, popularity: 1 });
    else this.applyFx({ popularity: 1 }, true);
  }

  // ================================================================= debug
  debugApi() {
    const g = this;
    return {
      game: g,
      state: () => g.state,
      mode: () => g.mode,
      teleport: (x, z) => {
        if (g.player.inCar) g.car.place(x, z, g.car.heading);
        else g.player.place(x, z);
      },
      setStats: (o) => Object.assign(g.state.stats, o),
      setFlags: (o) => Object.assign(g.state.flags, o),
      setSocial: (o) => Object.assign(g.state.social, o),
      setSound: (o) => Object.assign(g.state.sound, o),
      setSun: (o) => Object.assign(g.state.sun, o),
      completePhase: () => g.phases.forceCompleteAll(),
      gotoPhase: (n) => {
        g.menus.hide();
        g.startPhase(n);
      },
      skipIntro: () => {
        g.menus.skipFn?.();
        if (g.cinema.active) g.cinema.skip();
      },
      ending: (id) => g.triggerEnding(id),
      evaluate: () => evaluateEnding(g.state, g.achievements.count()),
      press: (code) => g.input.tap(code),
      hold: (code, on) => g.input.hold(code, on),
      objectives: () => g.phases.list(),
      achievements: () => g.achievements.list().filter((a) => a.unlocked).map((a) => a.id),
      camYaw: (y) => (g.camYaw = y),
      timeScale: (k) => (g.timeScale = k),
      fps: () => g.fps,
      placeCar: (x, z, h) => g.car.place(x, z, h),
    };
  }
}
