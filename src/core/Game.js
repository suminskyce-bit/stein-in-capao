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
import { buildHints, DIALOGUES } from '../data/dialogues.js';
import { DIALOGUES2 } from '../data/dialogues2.js';
import { stepClock, resetDay, sunStrength, fmtHour, isParty, DAY_END } from '../systems/Clock.js';
import { Places } from '../world/Places.js';
import { Rodoviaria, RODO } from '../world/Rodoviaria.js';
import { ShowPraia, SHOW } from '../world/ShowPraia.js';
import { Story } from '../systems/Story.js';
import { Combat } from '../systems/Combat.js';
import { Companions } from '../systems/Companions.js';
import { Specials } from '../systems/Specials.js';
import { Missions } from '../systems/Missions.js';
import { Social } from '../systems/Social.js';
import { Ragdoll } from '../systems/Ragdoll.js';
import { NpcMemory } from '../systems/NpcMemory.js';
import { DIALOGUES as DLG } from '../data/dialogues.js';
import { Wardrobe } from '../systems/Wardrobe.js';
import { ShopUI } from '../ui/Shop.js';
import { buildMemorial } from '../chapters/remo.js';
import { jvGhost } from '../chapters/ghost.js';
import { Switcher } from '../systems/Switcher.js';
import { Phone } from '../ui/Phone.js';
import { MiniGames2 } from '../ui/Minigames2.js';
import { DAY_SCRIPTS, dayIntro } from '../data/days.js';
import { questAction, renanNightmare, ratsQuest } from '../data/quests.js';
import { FINAL_DAY } from '../data/phases.js';
import { finalOptions, romanceOutcome } from '../systems/Endings.js';
import { PLACES, inAlley } from '../world/layout.js';
import { ModelLib } from '../entities/ModelLib.js';

Object.assign(DIALOGUES, DIALOGUES2);

// sala → estabelecimento (porta na rua)
const ROOM_PLACE = { laje: 'boate', calohenan: 'calohenan', lobby: 'concolores', devs: 'concolores', ceo: 'concolores', academia: 'academia', barbearia: 'barbearia', brownies: 'brownies', forno: 'forno', ceboly: 'ceboly', medo: 'medo', escape: 'medo', boate: 'boate', delegacia: 'delegacia', rival: null };
const PLACE_ROOM = { concolores: 'lobby', calohenan: 'calohenan', academia: 'academia', barbearia: 'barbearia', brownies: 'brownies', forno: 'forno', ceboly: 'ceboly', medo: 'medo', boate: 'boate', delegacia: 'delegacia' };

const DELIVERY_ORDER = ['zuleica', 'lauro', 'tati'];
const DELIVERY_LINES = {
  zuleica: 'Ai, que amor! Um alemão delivery! Vou contar pra todas as minhas amigas do grupo da hidroginástica.',
  lauro: 'Finalmente! Achei que tinha virado suco. Valeu, alemão, tu é dos bons.',
  tati: 'Tu é o cara do HB20 com o som, né? Picolé e show? Que serviço completo!',
};
const CUIA_SPOT = { x: 26, z: -84 };

const FP_ZOOM = 0.5; // zoom de primeira pessoa

export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.mode = 'boot';
    this.t = 0;
    this.camYaw = Math.PI * 0.75;
    this.camPitch = 0.32;
    this.camDist = 4.6;
    this.camZoom = 4.6; // alvo do zoom (estilo Roblox: rodinha / I e O; no mínimo vira 1ª pessoa)
    this.camUserT = 0;
    this.quizScore = 0;
    this.cooldowns = {};
    this.picker = new LinePicker(4);
    this.currentMarkers = [];
    this.ctrl = 'stein';
    this.place = null;
    this.slowmo = 0;
    this.wdt = 0;
    this.shake = 0;
    this.dayMainDone = false;
    this.storyInteract = new Map();
  }

  // ------------------------------------------------------------ atalhos
  get clock() {
    return this.state.clock;
  }
  get erik() {
    return this.comp.erik;
  }
  get whisky() {
    return this.comp.whisky;
  }
  get monster() {
    return this.comp.monster;
  }
  get whiskyWith() {
    return this.comp.whiskyWith;
  }
  ctrlEnt() {
    if (this.ctrl === 'whisky' && this.specials?.monsterT > 0) return this.comp.monster;
    return this.ctrl === 'erik' ? this.comp.erik : this.ctrl === 'whisky' ? this.comp.whisky : this.player;
  }
  ctrlPos() {
    if (this.ctrl === 'stein' && this.player.inCar) return this.car.pos;
    return this.ctrlEnt().pos;
  }
  ctrlHead() {
    const e = this.ctrlEnt();
    if (e.headPoint) return e.headPoint();
    return e.pos.clone().setY(0.9);
  }
  addRel(id, v) {
    if (!id || !v) return;
    const r = this.state.rel;
    r[id] = (r[id] || 0) + v;
  }
  setCtrl(id) {
    if (id === this.ctrl) return;
    const prev = this.ctrlEnt();
    this.ctrl = id;
    const e = this.ctrlEnt();
    if (prev && prev.speed !== undefined) prev.speed = 0;
    if (id === 'whisky') {
      e.mode = 'control';
      if (this.player.inCar) this.exitCar(true);
      // desce do ombro/aparece do lado de quem estava sendo jogado (nunca em outro cômodo)
      const from = prev && prev !== e ? prev : this.player;
      if (e.pos.distanceTo(from.pos) > 3) e.place(from.pos.x + 0.8, from.pos.z, from.heading);
    }
    if (id === 'erik' && this.player.inCar) this.exitCar(true);
    // a câmera volta pras costas do personagem novo (em vez de ficar encarando a cara dele contra a parede)
    if (!(id === 'stein' && this.player.inCar)) {
      this.camYaw = e.heading + Math.PI;
      this.camPitch = clamp(this.camPitch, 0.05, 0.5);
    }
    const names = { stein: '😎 Stein', erik: '🧢 Erik', whisky: '🐶 Whisky' };
    this.hud?.alert(`Jogando com: ${names[id]}`, id === 'erik' ? 'O Erik encara o que o Stein tem medo e tem lábia própria.' : id === 'whisky' ? 'Fareja, late, caça rato e apronta. [C] volta.' : '', 'info', 2.5);
    this.audio.sfx('click');
  }
  /** Com quem dá pra trocar agora (dentro de um lugar, só quem está no mesmo cômodo). */
  switchPool() {
    const ent = { stein: this.player, erik: this.comp.erik, whisky: this.comp.whisky };
    // quem está preso numa cena da história (scripted) não pode ser escolhido
    const list = this.comp.available().filter((id) => id === this.ctrl || !ent[id]?.scripted);
    if (!this.place) return list;
    return list.filter((id) => {
      const e = ent[id];
      const r = e && this.places.roomAt(e.pos.x, e.pos.z);
      return r && r.id === this.place.id && (id !== 'stein' || !this.player.scripted);
    });
  }
  cycleCtrl() {
    const list = this.comp.available();
    if (list.length < 2) {
      this.hud.alert('Só o Stein por enquanto', 'O Erik chega no Dia 3. O Whisky... depende do CEO.', 'info', 2.5);
      return;
    }
    let pool = list;
    if (this.place) {
      // dentro de um lugar só dá pra trocar com quem está no mesmo cômodo (senão a câmera ia parar em outro lugar)
      pool = this.switchPool();
      if (pool.length < 2) {
        const msg = this.place.id === 'escape' ? ['Aqui o Erik tá sozinho!', 'O Stein ficou lá fora tremendo (e o Whisky junto). Ache as chaves e saia!'] : ['Só tu tá aqui dentro', 'Saia do lugar pra trocar de personagem.'];
        this.hud.alert(msg[0], msg[1], 'info', 2.5);
        return;
      }
    }
    const i = pool.indexOf(this.ctrl);
    this.setCtrl(pool[(i + 1) % pool.length]);
  }
  fadeFlash(color = '#ffffff', a = 0.5) {
    this.fadeEl.className = 'fade';
    this.fadeEl.style.transition = 'none';
    this.fadeEl.style.background = color;
    this.fadeEl.style.opacity = a;
    requestAnimationFrame(() => {
      this.fadeEl.style.transition = 'opacity 0.35s';
      this.fadeEl.style.opacity = 0;
      setTimeout(() => (this.fadeEl.style.background = ''), 400);
    });
  }
  setClock(h) {
    if (h < 6) h += 24; // 1h = 25h no relógio do dia
    this.state.clock.hour = h;
    this.world.setHour(h, { finale: !!this.state.flags.voltaFinal, force: true });
    this.car.setHeadlights(h >= 18.6);
    this.npcs.setNight(h >= 20);
  }
  skipTo(h) {
    if (this.clock.hour >= h) return;
    this.phone.close();
    this.story.run(async (g, S) => {
      await S.fade(true, 0.5);
      g.setClock(h);
      g.npcs.relocate(['renan', 'luana', 'duda', 'manu'], g.state.phase);
      await S.fade(false, 0.5);
      g.hud.alert(`🕙 ${fmtHour(h)}`, h >= 21.9 ? 'A festa na Laje do Capão começou! (pista oeste, perto da Delegacia)' : '', 'info', 4);
    });
  }
  requestSleep() {
    this.phone.close();
    if (!this.dayMainDone && this.clock.hour < DAY_END - 0.1) {
      this.hud.alert('Ainda tem missão do dia!', 'Termine a missão principal antes de dormir (ou espere as 2h).', 'danger', 3);
      return;
    }
    this.endDay('sono');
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
    this.places = new Places(this);
    this.car = new HB20(this.scene);
    this.player = new Stein(this.scene);
    this.player.inCar = false;
    this.state = createRunState();
    this.npcs = new NPCManager(this);
    this.rodoviaria = new Rodoviaria(this);
    this.show = new ShowPraia(this);
    this.traffic = new Traffic(this);
    this.comp = new Companions(this);
    this.specials = new Specials(this);
    this.missions = new Missions(this);
    this.wardrobe = new Wardrobe(this);
    this.social = new Social(this);
    this.ragdoll = new Ragdoll(this);
    this.npcMemory = new NpcMemory(this);
    this.shop = new ShopUI(this.uiRoot, this);
    this.switcher = new Switcher(this);
    this.comp.placeJhonny();
    this.models = new ModelLib(this);
    this.models.init();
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
    this.story = new Story(this);
    this.combat = new Combat(this);
    this.phone = new Phone(this.uiRoot, this);
    this.mini2 = new MiniGames2(this.uiRoot, this);
    this.slowEl = document.createElement('div');
    this.slowEl.className = 'slowmo hidden';
    this.slowEl.innerHTML = '<div class="sm-t">⚡ ACELERA A VELOCIDADE E DEIXA NO 2x!</div>';
    this.uiRoot.appendChild(this.slowEl);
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
    this.syncLuiz();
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
    return k === 'charisma' ? v - sunEffects(this.state.sun.exposure).charismaPenalty + (this.wardrobe?.charismaBonus() || 0) : v;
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
        this.deliveryEvt = false;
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
        return questAction(this, a, immediate);
    }
  }

  /** Minigames novos (HTML). Retorna uma Promise com o resultado. */
  minigame(kind, opts) {
    const prev = this.mode;
    this.mode = 'minigame';
    this.minigameKind = kind;
    this.input.releaseLock();
    return this.mini2.start(kind, opts).then((r) => {
      if (this.mode === 'minigame') this.mode = prev === 'minigame' ? 'play' : prev === 'dialog' ? 'play' : prev;
      return r;
    });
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
    this.story.reset();
    this.combat.reset();
    this.storyInteract.clear();
    this.phone.close();
    this.mini2.el.classList.add('hidden');
    this.mini2.active = null;
    this.mini2.clip?.stop();
    this.cinema.stopTimers();
    this.cinema.clearFx();
    if (this.cinema.active) this.cinema.finish();
    this.exitPlaceNow();
    this.ctrl = 'stein';
    this.slowmo = 0;
    this.nightmare(false);
    this.comp.erik.group.visible = false;
    this.comp.whisky.setVisible(false);
    this.comp.monster.setVisible(false);
    this.car.setSkin('hb20');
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
    s.hp = 100;
    s.wanted = 0;
    const f = s.flags;
    f.deliveryActive = false;
    f.umbrellaFlying = false;
    f.umbrellaCaught = false;
    f.voltaFinal = false;
    this.show?.stop();
    if (f.cuiaQuest && !f.cuiaReturned) f.cuiaFound = false;
    this.resetQuestFlags();
    this.story.reset();
    this.combat.reset();
    this.storyInteract.clear();
    this.phone.close();
    this.exitPlaceNow();
    this.ctrl = 'stein';
    this.slowmo = 0;
    this.dayMainDone = false;
    this.dayEnding = false;
    this.nightmare(false);
    resetDay(s.clock, n);
    this.cinema.stopTimers();
    this.cinema.clearFx();
    this.removeCuia();
    this.removeUmbrella();
    this.traffic.resetPolice();
    this.audio.setSiren(false);
    this.world.setHour(8, { force: true });
    this.npcs.configure(n);
    this.syncLuiz();
    this.car.setHeadlights(false);
    this.car.setSkin(f.kombiUntil >= n ? 'kombi' : 'hb20');
    this.car.trunkTarget = 0;
    this.player.group.visible = true;
    this.player.clearPose();
    this.player.inCar = false;
    this.player.resting = false;
    this.player.seat = undefined;
    this.player.scripted = false;
    this.player.setSunburn(s.sun.exposure);
    this.player.setPhysique((s.stats.physique || 0) / 100);
    if (n === 1) {
      this.car.place(-11, 62, Math.PI);
      const d = this.car.doorPoint(0.55);
      this.player.place(d.x, d.z, -Math.PI / 2);
    } else {
      // acordou dentro do HB20, na vaga do Juca
      this.car.place(STALLS.chegada.x - 0.6, STALLS.chegada.z, PARK.angle);
      const d = this.car.doorPoint(0.55);
      this.player.place(d.x, d.z, this.car.heading - Math.PI / 2);
    }
    const E = this.comp.erik;
    E.scripted = false;
    if (f.erikJoined) E.place(this.player.pos.x + 1.2, this.player.pos.z - 1.4, this.player.heading);
    const W = this.comp.whisky;
    W.scripted = false;
    W.forcePose = null;
    W.mode = 'follow';
    if (this.comp.whiskyWith) W.place(this.player.pos.x - 0.8, this.player.pos.z + 0.6, this.player.heading);
    this.comp.monster.setVisible(false);
    this.comp.cadela.setVisible(false);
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
    const go = () => {
      this.mode = 'play';
      this.hud.show(true);
      this.mobile.show(true);
      this.input.allowLock = true;
      this.phaseHint(n);
      this.phone.deliver('day');
      this.story.run(DAY_SCRIPTS[n]);
      this.story.run((g, S) => this.backgroundScripts(g, S));
      this.missions.onDayStart();
      this.wardrobe.apply();
      this.spawnMemorial();
      this.story.run((g, S) => jvGhost(g, S));
    };
    this.menus.showPhaseIntro(this.phases.def, () => {
      if (n === 1) return go();
      this.mode = 'cutscene';
      this.cinema.play(dayIntro(this, n), {
        skippable: true,
        onDone: () => {
          this.player.clearPose();
          this.player.seat = undefined;
          go();
        },
      });
    });
  }

  buyBrownie() {
    const s = this.state;
    const k = 'brownies_d' + s.phase;
    s.flags[k] = s.flags[k] || 0;
    if (s.flags[k] >= 3) {
      this.bubbles.say(this.npcs.get('derick') || 'stein', 'Mais que três por dia faz mal, alemão! Volta amanhã.', 2.6);
      return;
    }
    if (s.money < 8) return this.hud.alert('💸 Sem grana', 'O brownie custa R$ 8.', 'danger', 2);
    s.money -= 8;
    s.flags[k]++;
    s.stamina = 100;
    s.brownieT = 60;
    s.sun.hydration = Math.max(0, s.sun.hydration - 5);
    this.player.setPose('drink', 1.4);
    this.audio.sfx('drink');
    this.hud.floater(this.player.headPoint(), '🍫 FÔLEGO CHEIO! (corre mais por 60s)', '#e9c46a');
    this.addRel('derick', 1);
  }

  partyStairs(to) {
    this.audio.sfx('step');
    this.fadeFlash('#000000', 0.6);
    this.enterPlaceNow(to);
    const sp = this.places.rooms[to].spots.escada;
    this.player.place(sp.x - (to === 'laje' ? 0.8 : 1.2), sp.z, to === 'laje' ? -Math.PI / 2 : -Math.PI / 2);
    if (this.comp.whiskyWith) this.whisky.place(sp.x - 1.4, sp.z + 0.5, this.player.heading);
    this.snapCamera();
    this.hud.alert(to === 'laje' ? '🌌 A laje: céu aberto, vista pro mar e o varal de lâmpadas' : '🪩 De volta pra pista', '', 'info', 2.2);
  }

  partyDrink(kind) {
    const s = this.state;
    const price = kind === 'agua' ? 5 : 15;
    if (s.money < price) return this.hud.alert('💸 Sem grana', `Custa R$ ${price}.`, 'danger', 2);
    s.money -= price;
    this.audio.sfx('drink');
    this.player.setPose('drink', 1.6);
    if (kind === 'agua') {
      s.sun.hydration = Math.min(100, s.sun.hydration + 30);
      this.hud.floater(this.player.headPoint(), '💧 Hidratado!', '#7bdff2');
    } else {
      this.applyFx({ charisma: 1 }, true);
      this.hud.floater(this.player.headPoint(), '🍹 Drinque de maracujá! +1 carisma', '#ff9f1c');
      this.bus.emit('party', { kind: 'drink', who: null });
    }
  }

  /** Remo do JV fincado na areia do Posto 8 (depois da missão do remo). */
  spawnMemorial() {
    if (!this.state.flags.jvDone) {
      if (this.memorial) this.scene.remove(this.memorial);
      this.memorial = null;
      return;
    }
    if (this.memorial) return;
    this.memorial = buildMemorial();
    this.memorial.position.set(76 - 4.5, 0, -34);
    this.scene.add(this.memorial);
  }

  /** Missões interrompidas (prisão, novo dia) podem ser pegas de novo com quem deu. */
  resetQuestFlags() {
    const f = this.state.flags;
    if (f.brownieQuest === 'active') f.brownieQuest = null;
    if (f.cesarQuest === 'active') f.cesarQuest = null;
    if (f.boinaQuest && !f.boinaFound) f.boinaQuest = false;
  }

  /** Roteiros que rodam em todos os dias (ratos do Whisky, avisos de festa...). */
  async backgroundScripts(g, S) {
    const f = g.state.flags;
    if (g.state.phase >= 3 && g.state.phase <= 5 && f.whiskyAdopted && !f.ratsDone && f.ratsTry !== g.state.phase) {
      await S.until(() => g.clock.hour > 11 && g.mode === 'play' && !g.place);
      await ratsQuest(g, S);
    }
  }

  syncLuiz() {
    const L = this.npcs.get('luiz');
    if (L?.rig.boina) L.rig.boina.visible = !!this.state.flags.luizPaid;
  }

  /** Pesadelo do Renan: céu vermelho e névoa. */
  nightmare(on) {
    this.inNightmare = on;
    const sky = this.world.sky;
    if (on) {
      this.world.setHour(23.5, { force: true });
      this.scene.fog.color.set('#5a0b10');
      this.scene.fog.near = 20;
      this.scene.fog.far = 90;
      sky.skyMat.uniforms.uTop.value.set('#2a0003');
      sky.skyMat.uniforms.uHorizon.value.set('#8a1010');
      sky.sun.color.set('#ff3a2a');
      sky.sun.intensity = 1.6;
    } else if (this.scene.fog) {
      this.scene.fog.near = 140;
      this.scene.fog.far = 620;
      if (this.state) this.world.setHour(this.state.clock?.hour || 10, { force: true, finale: !!this.state.flags?.voltaFinal });
    }
  }

  phaseHint(n) {
    const hints = {
      1: ['Bem-vindo a Capão! (Dia 1 de 6)', 'WASD anda, mouse gira a câmera. O dia vai das 8h às 2h. [P] abre o celular.'],
      2: ['O CEO quer te conhecer 💼', 'Vá até o prédio da Concolores. Dá pra descer de carro na areia pelas rampas!'],
      3: ['Sol a pino e o Erik chegando! ☀️', 'A insolação é séria: 3 desmaios e o Stein morre. Sombra, água, coco e protetor.'],
      4: ['Capão precisa de ti 💬', 'Procure quem tem ! na cabeça. Missões secundárias mudam o teu final.'],
      5: ['A camisa do Aimoré 👕', 'O Suminsky tem um serviço "discreto". Prepare os punhos: [F] soco, [Espaço] esquiva.'],
      6: ['O último dia 🌅', 'As escolhas voltam pra cobrar. Depois, a Volta Final e o destino.'],
    };
    const [a, b] = hints[n] || hints[1];
    this.hud.alert(a, b, 'info', 7);
  }

  onPhaseObjectivesDone(phase) {
    if (phase === FINAL_DAY) return;
    const def = this.phases.def;
    setTimeout(() => {
      if (this.state.phase !== phase) return;
      this.dayMainDone = true;
      this.state.flags['phase' + phase + 'Done'] = true;
      this.bus.emit('phase:complete', { phase });
      const after = () => {
        this.hud.alert('✅ MISSÃO DO DIA COMPLETA!', `Curta Capão até as 02h (festa na Laje às 22h) ou encerre o dia: [E] no HB20 ou 😴 no celular [P].`, 'info', 8);
        this.audio.sfx('achievement');
      };
      if (def.outro && (this.mode === 'play' || this.mode === 'dialog') && !this.place) {
        if (this.dialogue.active) this.dialogue.end();
        this.story.run(async (g, S) => {
          await S.until(() => g.mode === 'play' && !g.combat.fight);
          await S.scene(def.outro);
          after();
        });
      } else after();
    }, 1200);
  }

  /** Fim do dia: (pesadelo do Renan) → Dia da Conquista → celular → próximo dia. */
  endDay(reason) {
    if (this.dayEnding || this.mode === 'ending') return;
    this.dayEnding = true;
    const s = this.state;
    const n = s.phase;
    this.combat.cancelFight();
    this.story.reset();
    this.storyInteract.clear();
    this.story.run(async (g, S) => {
      if (g.dialogue.active) g.dialogue.end();
      g.mode = 'cutscene';
      g.hud.show(false);
      g.mobile.show(false);
      g.input.releaseLock();
      await S.fade(true, 0.8);
      if (g.player.inCar) g.exitCar(true);
      g.exitPlaceNow();
      g.setCtrl('stein');
      if (!g.dayMainDone) s.flags['missed' + n] = true;
      g.mode = 'play';
      if (s.flags.renanDealPending) {
        g.hud.show(true);
        await renanNightmare(g, S);
        await S.fade(true, 0.6);
      }
      if (n === FINAL_DAY) {
        // o último dia acabou sem encarar o destino: o destino vem até ele
        await S.fade(false, 0.4);
        g.dayEnding = false;
        g.finalTrigger(true);
        return;
      }
      g.mode = 'conquest';
      await S.fade(false, 0.4);
      g.showConquest(n, reason);
    });
  }

  /** Dia da Conquista: resumo do dia + decisão que empurra pra um dos finais. */
  showConquest(n, reason) {
    const s = this.state;
    const st = s.stats;
    const missed = s.flags['missed' + n];
    const decisions = {
      1: { q: 'O que o Stein quer desse verão?', opts: [['⭐ Fama: ser o nome mais falado de Capão', 'fama', { popularity: 5 }], ['💪 Físico: voltar pra Porto Alegre trincado', 'fisico', { respect: 2 }, 'physique', 6], ['❤️ Coração: achar alguém especial', 'amor', { charisma: 5 }]] },
      2: { q: s.flags.whiskyAdopted ? 'O Whisky dormiu no teu pé no HB20. E agora?' : 'O cachê do Suminsky tá no bolso. O que fazer com ele?', opts: [['🏢 Mandar mensagem pro Suminsky agradecendo', 'fama', { respect: 3 }, 'rel:suminsky', 2], ['🏋️ Investir no corpo: pacote de academia', 'fisico', {}, 'physique', 6], ['🍝 Guardar pra um jantar especial no Ceboly', 'amor', { charisma: 3 }]] },
      3: { q: s.flags.escapeWon ? 'O Erik não para de falar da Casa do Medo. Tu...' : 'Dia quente. O corpo tá pedindo arrego. Tu...', opts: [['📸 Posta tudo nas redes', 'fama', { popularity: 6 }], ['🏃 Corre na orla de madrugada', 'fisico', {}, 'physique', 7], ['💌 Manda mensagem pra quem tu mais gostou de conversar', 'amor', { charisma: 3 }, 'rel:best', 2]] },
      4: { q: 'Capão te conhece. Qual é o teu próximo passo?', opts: [['🏢 Pedir uma vaga na Concolores', 'fama', { respect: 3 }, 'rel:suminsky', 2], ['💪 Treino em dobro com o Felipe amanhã', 'fisico', {}, 'physique', 7], ['🌅 Convidar alguém pra ver o pôr do sol', 'amor', { charisma: 4 }, 'rel:best', 2]] },
      5: { q: 'Amanhã é o último dia. O que tu promete pra ti mesmo?', opts: [['👑 Sair de Capão como uma LENDA', 'fama', { popularity: 6, respect: 2 }], ['🗿 Virar estátua de academia', 'fisico', {}, 'physique', 8], ['💍 Não voltar sozinho pra Porto Alegre', 'amor', { charisma: 5 }, 'rel:best', 3]] },
    }[n];
    const lines = [
      reason === '2h' ? '🕑 Duas da manhã. O Stein apagou no banco do HB20.' : '😴 O Stein reclinou o banco do HB20 e dormiu.',
      missed ? '⚠️ A missão do dia ficou pendente — isso vai pesar no final.' : '✅ Missão do dia cumprida.',
    ];
    this.mode = 'conquest';
    this.hud.show(false);
    this.mobile.show(false);
    this.menus.showConquest(n, lines, s, decisions, (opt) => {
      const [, path, fx, extra, amount] = opt;
      s.path[path] = (s.path[path] || 0) + 1;
      if (fx) this.applyFx(fx, true);
      if (extra === 'physique') {
        st.physique = Math.min(100, st.physique + amount);
        this.player.setPhysique(st.physique / 100);
      } else if (extra && extra.startsWith('rel:')) {
        let who = extra.slice(4);
        if (who === 'best') who = Object.entries(s.rel).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (who) this.addRel(who, amount);
      }
      this.menus.hide();
      this.phone.deliver('night');
      this.phone.openPhone({ onNext: () => {
        this.phone.close();
        this.startPhase(n + 1);
      } });
    });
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
    this.mode = this.pausedFrom === 'chapter' && this.chapter ? 'chapter' : 'play';
    this.pausedFrom = null;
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
    if (this.social.has(n.id)) {
      // conversa gerada pela IA social (personalidade + memória + relacionamento)
      DLG['ia_' + n.id] = this.social.tree(n.id);
      return this.openDialog('ia_' + n.id, n.id);
    }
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
  nextSandSpot() {
    const done = this.state.counters.spots;
    const sand = Object.values(SPOTS).filter((s) => /^areia/.test(s.id) && !done.includes(s.id));
    if (!sand.length) return this.nextSpot();
    const p = this.ctrlPos ? this.ctrlPos() : this.player.pos;
    return sand.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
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
      case 'suminsky':
        return (p === 2 && !f.whiskyReturned) || (p === 5 && !f.hasCamisa);
      case 'recep':
        return p === 2 && !f.d2recep;
      case 'derick':
        return (p >= 3 && !f.brownieDone && f.brownieQuest !== 'active') || (p === 5 && f.metGiovani && !f.heardDerick);
      case 'pereira':
        return p >= 3 && !f.pereiraDone;
      case 'luiz':
        return p >= 3 && !f.luizDone;
      case 'cesar':
        return p >= 4 && !f.kombiDone && f.cesarQuest !== 'active';
      case 'caletti':
        return p >= 4 && !f.calettiDone;
      case 'felipe':
        return !f.felipeDone && ['supino', 'esteira', 'halteres'].some((k) => !f[`gym_${k}_d${p}`]);
      case 'renan':
        return this.place?.id === 'boate' && !f.renanDealDone && !f.renanDealPending;
      case 'giovani':
        return p === 5 && !f.metGiovani;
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
    if (s.sun.faints >= 3) {
      // terceira insolação: o Stein realmente morre
      this.bus.emit('faint', { n: s.sun.faints });
      this.combat.cancelFight();
      this.triggerEnding('insolacao');
      return;
    }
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
        this.hud.alert(`🥵 INSOLAÇÃO ${s.sun.faints}/3`, s.sun.faints >= 2 ? 'Mais UMA e o Stein morre. Sombra, água, coco e protetor!' : 'Fique na sombra, beba água e use protetor.', 'danger', 5);
      },
    });
  }

  // ================================================================= finais
  /** Dia da Conquista final: o jogador escolhe o caminho; o desempenho decide o desfecho. */
  finalTrigger(late = false) {
    this.bus.emit('final:trigger', {});
    const s = this.state;
    this.story.run(async (g, S) => {
      g.mode = 'cutscene';
      if (g.player.inCar) g.exitCar(true);
      if (g.show?.on) {
        // suspense: o público grita, a música para, o destino espera
        const P = g.player;
        P.place(SHOW.mic.x - 3.2, SHOW.mic.z, -Math.PI / 2);
        const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
        await S.cut([
          { dur: 3.2, say: ['erik', 'Olha isso, alemão. A praia INTEIRA veio te ver. Seis dias atrás tu não sabia estacionar.'], cam: { from: V3(34, 7, -10), look: V3(50, 1.5, 10) } },
          { dur: 3.0, say: ['stein', 'STEIN! STEIN! STEIN!... ah, sou eu que tô gritando.'], cam: { from: V3(SHOW.mic.x - 7, 1.7, SHOW.mic.z + 3), look: V3(SHOW.mic.x - 3.2, 1.45, SHOW.mic.z) } },
          { dur: 3.4, do: () => g.audio.sfx('heartbeat'), say: ['narrador', 'A música para. Mil celulares apontados pro alemão. Agora é a hora da verdade...'], cam: { from: V3(SHOW.mic.x - 5, 1.4, SHOW.mic.z - 1), look: V3(SHOW.mic.x - 3.2, 1.5, SHOW.mic.z) } },
        ]);
      }
      const o = finalOptions(s);
      const st = s.stats;
      const path = s.path;
      let pick = null;
      while (!pick || pick === 'locked') {
        if (pick === 'locked') g.hud.alert('🔒 Caminho trancado', 'Tu não cumpriu os requisitos desse final.', 'danger', 3);
        g.mode = 'cutscene';
        pick = await S.choose(
          late ? '🕑 2h da manhã do último dia — O DESTINO' : '🌅 DIA DA CONQUISTA — O DESTINO DE STEIN',
          `Popularidade ${Math.round(st.popularity)} • Respeito ${Math.round(st.respect)} • Carisma ${Math.round(st.charisma)} • Físico ${Math.round(st.physique)} • Força ${Math.round(st.strength)} • R$ ${Math.round(s.money)}<br><small>Teu verão apontou mais pra: ${['fama', 'fisico', 'amor'].sort((a, b) => (path[b] || 0) - (path[a] || 0))[0].replace('fisico', 'físico').toUpperCase()}</small>`,
          [
            { label: o.vice ? '🏢 Aceitar ser VICE-CEO da Concolores' : '🔒 Vice-CEO (respeito 50 + vínculo com o Suminsky)', value: o.vice ? 'vice' : 'locked' },
            { label: '🎯 Comprar a arma de paintball do Renan e tomar a Concolores', value: 'golpe' },
            { label: o.dedicado ? '🏋️ Receber a estátua do mais dedicado da academia' : '🔒 Estátua da academia (físico 70)', value: o.dedicado ? 'dedicado' : 'locked' },
            { label: '🥊 Desafiar o Felipe pela fortuna das academias', value: 'fortuna' },
            { label: '❤️ Deixar a fama de lado e ficar mais um dia por um novo amor', value: 'amor' },
            { label: '⭐ Ser a lenda do verão (o destino decide)', value: 'lenda' },
          ],
        );
      }
      s.flags.finalPath = pick;
      if (pick === 'vice' || pick === 'dedicado') return g.triggerEnding(pick);
      if (pick === 'lenda') return g.triggerEnding(evaluateEnding(s, g.achievements.count()));
      if (pick === 'golpe') return g.finalGolpe(S);
      if (pick === 'fortuna') return g.finalFelipe(S);
      if (pick === 'amor') return g.finalAmor(S);
    });
  }

  async finalGolpe(S) {
    const g = this;
    const s = this.state;
    g.mode = 'play';
    g.hud.show(true);
    g.npcs.stage('renan', g.player.pos.x + 1.6, g.player.pos.z + 0.6, -Math.PI / 2, 'talk');
    const price = Math.min(150, s.money);
    await S.scene([
      ['renan', 'Psiu, alemão. Fiquei sabendo que tu quer a Concolores. Arma de paintball TURBO: R$ 150. ' + (s.money < 150 ? 'Tu não tem? Faço fiado. Palavra de Renan.' : 'Pix ou dinheiro.')],
      ['stein', 'Paintball. Sem ninguém se machucar de verdade. Só o orgulho do Suminsky.'],
      ['erik', 'Tu é louco, alemão. Eu vou junto. Alguém tem que filmar.'],
    ]);
    s.money -= price;
    g.npcs.get('renan').staged = false;
    await S.fade(true);
    g.enterPlaceNow('ceo');
    const R = g.places.rooms.ceo;
    const c = R.spots.front;
    g.player.place(R.ox + 3.6, R.oz + 4.6, -Math.PI * 0.75);
    g.player.setPose('kneel', 999);
    g.npcs.stage('suminsky', c.x - 1.6, c.z, Math.PI / 2, 'kneel');
    g.npcs.stage('seguranca', c.x - 0.4, c.z - 3.4, Math.PI * 0.3, 'kneel');
    g.npcs.stage('rabelinni', c.x - 0.4, c.z + 3.4, Math.PI * 0.7, 'kneel');
    await S.fade(false);
    await S.scene([
      ['suminsky', 'Stein?! Com uma arma de paintball na MINHA sala?! Segurança! Rabelinni! Defendam a Concolores!'],
      ['rabelinni', 'Yo, é o alemão de novo! Hoje ele não sai do andar inteiro!'],
      ['stein', 'Garra gaúcha, Suminsky. Hoje a Concolores muda de cor.'],
    ]);
    const ids = ['seguranca', 'rabelinni', 'suminsky'];
    const poses = { hidden: 'kneel', aim: 'aim', shoot: 'aim', reload: 'idle', down: 'knock' };
    const r = await S.game('shootout', {
      enemies: [{ name: 'Segurança', hp: 2 }, { name: 'Rabelinni', hp: 2 }, { name: 'Suminsky (CEO)', hp: 4 }],
      onState: (i, st) => {
        g.npcs.stagePose(ids[i], poses[st] || 'idle');
        if (st === 'shoot') g.audio.sfx('shot');
      },
      onPeek: (p) => g.player.setPose(p ? 'aim' : 'kneel', 999),
    });
    g.player.clearPose();
    g.triggerEnding(r?.ok ? 'golpe' : 'derrota');
  }

  async finalFelipe(S) {
    const g = this;
    const s = this.state;
    await S.fade(true);
    g.enterPlaceNow('academia');
    const R = g.places.rooms.academia;
    const c = R.spots.felipe;
    g.player.place(c.x + 2.5, c.z, -Math.PI / 2);
    g.npcs.get('felipe').staged = false;
    g.mode = 'play';
    g.hud.show(true);
    await S.fade(false);
    await S.scene([
      ['stein', 'Felipe. Eu quero a fortuna das academias. E vou ganhar no soco.'],
      ['felipe', 'Tu?! Contra MIM?! ...Respeito a coragem. Mas eu vou te dobrar igual toalha de praia.'],
    ]);
    const res = await S.fight({ enemies: [{ id: 'felipe', hp: 230, dmg: 13, speed: 3.0, boss: true, x: c.x - 1, z: c.z, name: '🏋️ FELIPE' }], allies: s.flags.erikJoined ? ['erik'] : [], title: '🥊 A LUTA PELAS ACADEMIAS' });
    g.triggerEnding(res === 'win' ? 'fortuna' : 'nocaute');
  }

  async finalAmor(S) {
    const g = this;
    const s = this.state;
    await S.fade(true, 0.8);
    g.setClock(20);
    s.flags.cebolyDate = true;
    const out = romanceOutcome(s);
    s.flags.finalPartner = out.partner;
    await S.fade(false, 0.5);
    await S.cut([
      { dur: 3.4, say: ['narrador', 'O Stein ficou mais um dia em Capão. Às 19h, uma mensagem: "Mesa pra dois no Ristorante Ceboly, 20h. Não se atrasa."'], cam: { from: [40, 18, 30], to: [30, 14, 10], look: [-30, 4, -110] } },
      { dur: 2.6, say: ['stein', 'Não sei quem é. Mas eu sei que vou. De camiseta preta. Passada.'], cam: { from: () => g.player.pos.clone().add(new THREE.Vector3(2, 1.6, 2)), look: () => g.player.pos.clone().setY(1.3) } },
    ]);
    g.triggerEnding(out.id);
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
    this.combat.cancelFight();
    this.storyInteract.clear();
    this.phone.close();
    this.slowmo = 0;
    this.slowEl.classList.add('hidden');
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
    this.exitPlaceNow();
    if (!['casamento', 'garota', 'ricardao', 'pegadinha'].includes(id)) this.world.setTime(5);
    this.nightmare(false);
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

  // ======================================================= estabelecimentos
  /** Teleporta pra dentro de uma sala (sem fade). who: 'erik' entra só o Erik. */
  enterPlaceNow(roomId, { who = null } = {}) {
    const R = this.places.activate(roomId);
    if (!R) return;
    this.place = R;
    document.body.classList.toggle('horror', roomId === 'escape');
    const ent = who === 'erik' ? this.comp.erik : this.ctrlEnt();
    if (who === 'erik') this.ctrl = 'erik';
    ent.place(R.spawn.x, R.spawn.z, R.spawn.h);
    if (ent === this.player) {
      this.player.inCar = false;
      this.player.group.visible = true;
      // o Erik entra junto
      if (this.comp.erikJoined && !this.comp.erik.scripted) this.comp.erik.place(R.spawn.x - 0.6, R.spawn.z + 1.1, R.spawn.h);
    }
    this.camYaw = Math.PI / 2;
    this.camPitch = 0.28;
    this.snapCamera();
    this.audio.setEngine(false);
    this.bus.emit('place:enter', { id: roomId });
  }

  async enterPlace(roomId, opts = {}) {
    await this.story.fade(true, 0.35);
    this.enterPlaceNow(roomId, opts);
    await this.story.fade(false, 0.35);
  }

  /** Sai pra rua, na porta do estabelecimento (sem fade). */
  exitPlaceNow() {
    const R = this.place;
    this.place = null;
    document.body.classList.remove('horror');
    this.places.activate(null);
    if (!R) return;
    const pid = ROOM_PLACE[R.id];
    const P = PLACES[pid];
    // salas sem fachada própria (ex.: loja rival, porta dos fundos no beco) saem num ponto definido
    const x = R.exitTo ? R.exitTo.x : -38.3;
    const z = R.exitTo ? R.exitTo.z : P.door;
    const ent = this.ctrlEnt();
    ent.place(x, z, Math.PI / 2);
    if (ent !== this.player) this.player.place(x - 0.3, z + 1, Math.PI / 2);
    if (this.comp.erikJoined && this.ctrl !== 'erik') this.comp.erik.place(x + 0.4, z - 1.1, Math.PI / 2);
    this.camYaw = -Math.PI / 2;
    this.snapCamera();
    this.bus.emit('place:exit', { id: R.id });
  }

  async exitPlace(force = false, { to = null } = {}) {
    await this.story.fade(true, 0.35);
    if (to) {
      const was = this.ctrl;
      this.enterPlaceNow(to);
      if (was === 'erik') {
        this.ctrl = 'stein';
        const R = this.place;
        this.comp.erik.place(R.spawn.x - 0.4, R.spawn.z - 1, R.spawn.h);
      }
    } else this.exitPlaceNow();
    await this.story.fade(false, 0.35);
  }

  /** Preso! Fiança de R$ 50 — sem dinheiro, é fim de jogo. */
  goToJail(reason = '') {
    this.state.wanted = 0;
    if (this.combat.chase) this.combat.chase = null;
    this.traffic.resetPolice();
    this.audio.setSiren(false);
    this.story.reset();
    this.storyInteract.clear();
    this.combat.cancelFight();
    this.story.run(async (g, S) => {
      g.mode = 'cutscene';
      await S.fade(true, 0.6);
      if (g.player.inCar) g.exitCar(true);
      g.setCtrl('stein');
      g.enterPlaceNow('delegacia');
      const R = g.places.rooms.delegacia;
      g.player.place(R.spots.cell.x, R.spots.cell.z, Math.PI / 2);
      g.npcs.stage('tadeu', R.spots.guard.x, R.spots.guard.z, -Math.PI / 2, 'talk');
      g.mode = 'play';
      await S.fade(false, 0.6);
      const s = g.state;
      await S.scene([
        ['tadeu', `Cidadão Stein. Motivo: ${reason || 'bagunça na orla'}. A fiança é de R$ 50.`],
        ['stein', s.money >= 50 ? 'Tá aqui. Cinquenta reais. Pode ficar com o troco da minha dignidade.' : 'Cinquenta?! Eu tenho... um cupom da Forno Pizzas e um chiclete.'],
      ]);
      const n = g.npcs.get('tadeu');
      n.staged = false;
      n.active = false;
      n.group.visible = false;
      if (s.money < 50) return g.triggerEnding('preso');
      s.money -= 50;
      g.applyFx({ respect: -4 }, true);
      await S.fade(true, 0.5);
      g.exitPlaceNow();
      await S.fade(false, 0.5);
      g.hud.alert('🚔 Liberado! (-R$ 50)', 'A Brigada te soltou. Comporte-se... ou pelo menos se esconda melhor.', 'info', 5);
      g.resetQuestFlags();
      g.story.run(DAY_SCRIPTS[s.phase]);
      g.story.run((gg, SS) => gg.backgroundScripts(gg, SS));
    });
  }

  /** Elevador da Concolores. */
  elevator() {
    this.story.run(async (g, S) => {
      const to = await S.choose('🛗 Elevador da Concolores', 'Pra onde?', [
        { label: '🏢 Térreo (recepção)', value: 'lobby' },
        { label: '💻 Andar 7 — Desenvolvedores', value: 'devs' },
        { label: '💼 Andar 12 — Sala do CEO', value: 'ceo' },
        { label: '✕ Ficar aqui', value: null },
      ]);
      if (!to || to === g.place?.id) return;
      g.audio.sfx('blip', { pitch: 880 });
      await g.enterPlace(to);
    });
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
        // vaga do show na areia (qualquer ângulo)
        if (this.show?.on && Math.hypot(car.pos.x - SHOW.car.x, car.pos.z - SHOW.car.z) < 4) spot = 'show';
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
    // especial 2x: o mundo anda devagar, o Stein não
    if (this.slowmo > 0) {
      this.slowmo -= dt;
      if (this.slowmo <= 0) {
        this.slowEl.classList.add('hidden');
        this.hud?.alert('⚡ Especial acabou', `Restam ${this.specials?.uses('stein') ?? 0} uso(s) no jogo.`, 'info', 1.5);
      }
    }
    this.wdt = dt * (this.slowmo > 0 && this.mode === 'play' ? 0.4 : 1);
    try {
      this.update(dt);
    } catch (e) {
      console.error(e);
    }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.8);
      const k = this.shake * 0.12;
      this.camera.position.x += (Math.random() - 0.5) * k;
      this.camera.position.y += (Math.random() - 0.5) * k;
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
    this.switcher?.update(dt);
    this.specials?.update(dt);
    if (this.mode === 'play') this.updatePlay(dt);
    else if (m === 'dialog') {
      this.dialogUI.update(dt, input);
      this.updateCamera(dt, false);
    } else if (m === 'minigame') {
      this.minigames.update(dt, input);
      this.mini2.update(dt, input);
      this.updateCamera(dt, false);
    } else if (m === 'paused') {
      if (input.hit('Escape')) this.resume();
    } else if (m === 'shop') {
      if (input.hit('Escape')) this.shop.close();
      this.updateCamera(dt, false);
    } else if (m === 'phone') {
      if (input.hit('Escape', 'KeyP')) this.phone.close();
      this.updateCamera(dt, false);
    } else if (m === 'cutscene' || m === 'ending') {
      this.cinema.update(dt);
      if (input.hit('Escape') && this.cinema.active) this.cinema.skip();
    } else if (m === 'chapter') {
      // capítulos de ação (esgoto, resgate, remo...) controlam câmera e personagem por conta própria
      if (input.hit('Escape')) {
        this.pausedFrom = 'chapter';
        this.mode = 'paused';
        this.input.releaseLock();
        this.menus.showPause();
      } else this.chapter?.update(dt, input);
    } else if (m === 'phaseIntro') {
      if (input.hit('Space', 'Enter', 'KeyE')) this.menus.skipFn?.();
    }
    // histórias, lutas, companheiros e lugares
    if (m !== 'paused' && m !== 'menu' && m !== 'phone') {
      this.story.update(dt);
      this.combat.update(dt, this.wdt);
    }
    if (m !== 'paused' && m !== 'menu') this.comp.update(dt, this.wdt);
    this.places.update(dt, this.t);
    this.rodoviaria?.update(dt);
    this.wardrobe?.update(this.t);
    this.show?.update(dt, this.t);
    if (this.place?.dimHemi != null) this.world.sky.hemi.intensity = this.place.dimHemi;
    // animações sempre vivas
    if (m !== 'paused') {
      const s = this.state;
      const so = s.sound;
      const pulse = this.audio.bassPulse() * (so.on ? so.volume / 10 : 0);
      const isStereo = this.mode === 'play' || this.mode === 'dialog' || this.mode === 'minigame';
      this.car.update(dt, isStereo ? pulse : 0, isStereo && so.on);
      if (!this.player.inCar && !this.player.inBoat) {
        const dCar = Math.hypot(this.player.pos.x - this.car.pos.x, this.player.pos.z - this.car.pos.z);
        const danceOk = so.on && so.volume >= 4 && dCar < soundRadius(so.volume) * 0.6 && !this.place;
        const swimming = !this.place && this.player.pos.x > this.world.shoreAt(this.player.pos.z) + 3.2;
        this.player.update(dt, {
          swimming,
          guard: !!this.combat.fight && this.ctrl === 'stein',
          carrying: this.comp.whisky.mode === 'shoulder' && this.comp.whisky.visible && this.state.phase === 2 && !this.state.flags.whiskyReturned,
          dance: (isStereo && danceOk) || (this.mode === 'minigame' && this.minigameKind === 'danca'),
          beat: this.audio.beat(),
          talking: this.player.talking,
          seat: this.player.seat,
          waterDepth: Math.max(0, this.player.pos.x - this.world.shoreAt(this.player.pos.z) - 1),
          onStep: () => this.audio.sfx('step', { sand: this.world.surfaceAt(this.player.pos.x, this.player.pos.z) === 'sand' }),
        });
      }
      this.npcs.update(this.wdt, this.camera.position);
      this.ragdoll?.update(dt);
      if ((m === 'play' || m === 'dialog' || m === 'minigame' || m === 'menu' || (m === 'chapter' && !this.chapter?.offMap)) && !this.place) this.traffic.update(this.wdt, !this.inNightmare);
      else this.traffic.updateLightsOnly(dt);
      let cf = null;
      try {
        cf = this.chapter?.focus?.();
      } catch {
        cf = null;
      }
      const focus = cf ? cf : this.place ? this.ctrlPos() : this.ctrl !== 'stein' ? this.ctrlPos() : this.player.inCar ? this.car.pos : this.player.pos;
      this.world.update(dt, this.camera, m === 'menu' ? new THREE.Vector3(0, 0, 10) : focus);
      if (m !== 'play') {
        if (this.lastMode === 'play') {
          this.bubbles.setTags([]);
          this.world.setMarkers([]);
        }
      }
      this.lastMode = m;
      this.bubbles.update(dt, this.camera);
      if (this.hud && (m === 'play' || m === 'dialog' || m === 'minigame' || m === 'chapter')) this.hud.update(dt);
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
    const inCar = this.player.inCar && this.ctrl === 'stein';
    const target = inCar ? this.car.pos.clone().setY(1.2) : this.ctrlEnt().pos.clone().setY(1.25);
    const d = inCar ? Math.max(4.2, this.camDist + 2.6) : this.place ? Math.min(3.5, this.camDist) : this.camDist;
    this.camera.position.set(target.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * d, target.y + Math.sin(this.camPitch) * d, target.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * d);
    this.camera.lookAt(target);
  }

  /** Primeira pessoa? (zoom todo pra dentro, estilo Roblox) */
  isFirstPerson() {
    return this.camZoom <= FP_ZOOM + 0.01;
  }

  updateCamera(dt, allowInput = true) {
    if (this.freezeCam) return; // câmera parada (usada nos testes/fotos)
    if (this.camOverride) {
      // transição da troca de personagem (câmera pelo céu)
      this.camera.position.copy(this.camOverride.pos);
      this.camera.lookAt(this.camOverride.look);
      return;
    }
    const input = this.input;
    const sens = this.meta.settings.sensitivity;
    const fpNow = this.isFirstPerson();
    if (allowInput) {
      if (input.mouseDX || input.mouseDY) this.camUserT = 2;
      this.camYaw -= input.mouseDX * 0.0028 * sens;
      this.camPitch = clamp(this.camPitch + input.mouseDY * 0.0022 * sens, fpNow ? -1.25 : -0.1, fpNow ? 1.3 : 1.15);
      // zoom estilo Roblox: rodinha do mouse ou I/O; passo proporcional à distância; o último passo entra em 1ª pessoa
      const z = Math.sign(input.wheel) + (input.hit('KeyO') ? 1 : 0) - (input.hit('KeyI') ? 1 : 0);
      if (z) {
        if (z < 0 && this.camZoom <= 1.7) this.camZoom = FP_ZOOM;
        else if (z > 0 && this.camZoom <= FP_ZOOM + 0.01) this.camZoom = 1.9;
        else this.camZoom = clamp(this.camZoom + z * Math.max(0.55, this.camZoom * 0.2), FP_ZOOM, 16);
        if (this.camZoom <= FP_ZOOM + 0.01 && this.camPitch > 0.6) this.camPitch = 0.12;
      }
    }
    this.camUserT -= dt;
    this.camDist = damp(this.camDist, this.camZoom, 14, dt);
    const fp = this.isFirstPerson() && this.camDist < 0.95;
    this.setFirstPersonView(fp);
    const inCar = this.player.inCar && this.ctrl === 'stein';
    let target;
    let dist;
    let pitch = this.camPitch;
    if (inCar) {
      if (this.camUserT <= 0) {
        const behind = this.car.heading + Math.PI + (this.car.speed < -0.5 && !fp ? Math.PI : 0);
        this.camYaw = dampAngle(this.camYaw, behind, fp ? 4 : 2.5, dt);
      }
      if (fp) {
        // banco do motorista (lado esquerdo), olhando pra frente; o mouse olha em volta
        const h = this.car.heading;
        const lx = 0.37;
        const lz = -0.16;
        if (this.camUserT <= 0) this.camPitch = damp(this.camPitch, 0.1, 3, dt);
        this.camPitch = clamp(this.camPitch, -0.6, 0.7);
        pitch = this.camPitch;
        const eye = new THREE.Vector3(this.car.pos.x + Math.cos(h) * lx + Math.sin(h) * lz, 1.21 + (this.car.chassis?.position.y || 0), this.car.pos.z - Math.sin(h) * lx + Math.cos(h) * lz);
        const look = new THREE.Vector3(-Math.sin(this.camYaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(this.camYaw) * Math.cos(pitch));
        this.camera.position.copy(eye);
        this.camera.lookAt(eye.clone().add(look));
        return;
      }
      target = this.car.pos.clone().setY(1.25);
      dist = clamp(this.camDist + 2.6, 4.2, 18);
      pitch = Math.max(0.18, Math.min(0.6, this.camPitch));
    } else {
      const E = this.ctrlEnt();
      const tall = this.ctrl === 'whisky' ? 0.6 : this.ctrl === 'erik' ? 1.45 : 1.25;
      if (fp) {
        // olho do personagem; o corpo vira junto com a câmera
        const eyeH = this.ctrl === 'whisky' ? 0.3 : this.ctrl === 'erik' ? 1.62 : 1.36;
        const fx = -Math.sin(this.camYaw);
        const fz = -Math.cos(this.camYaw);
        const eye = new THREE.Vector3(E.pos.x + fx * 0.08, eyeH - (E.sink || 0), E.pos.z + fz * 0.08);
        const look = new THREE.Vector3(fx * Math.cos(pitch), -Math.sin(pitch), fz * Math.cos(pitch));
        this.camera.position.copy(eye);
        this.camera.lookAt(eye.clone().add(look));
        return;
      }
      const fera = this.ctrl === 'whisky' && this.specials?.monsterT > 0;
      target = E.pos.clone().setY(fera ? 3.2 : tall - (E.sink || 0));
      dist = fera ? Math.max(9, this.camDist) : this.ctrl === 'whisky' ? Math.min(this.camDist, 3.0) : this.place ? Math.min(this.camDist, 4.2) : this.camDist;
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
    // dentro dos lugares: paredes internas (corredores da Casa do Medo, divisórias) também seguram a câmera
    if (this.place) {
      const R = this.place;
      const walls = R.camWalls || [];
      outer: for (let k = 0.3; k <= dist; k += 0.15) {
        const px = target.x + dir.x * k;
        const pz = target.z + dir.z * k;
        // parede de fora e teto: a câmera chega mais perto em vez de ir pro teto olhando de cima (estilo Roblox)
        if (Math.abs(px - R.ox) > R.w / 2 - 0.35 || Math.abs(pz - R.oz) > R.d / 2 - 0.35 || target.y + dir.y * k > R.h - 0.3) {
          d = Math.min(d, k - 0.1);
          break;
        }
        for (const w of walls) {
          if (px > w.minX - 0.22 && px < w.maxX + 0.22 && pz > w.minZ - 0.22 && pz < w.maxZ + 0.22) {
            d = Math.min(d, k - 0.2);
            break outer;
          }
        }
      }
    }
    const desired = target.clone().addScaledVector(dir, Math.max(this.place ? 0.45 : 1.2, d));
    desired.y = Math.max(desired.y, 0.4);
    if (this.place) {
      const R = this.place;
      desired.x = clamp(desired.x, R.ox - R.w / 2 + 0.35, R.ox + R.w / 2 - 0.35);
      desired.z = clamp(desired.z, R.oz - R.d / 2 + 0.35, R.oz + R.d / 2 - 0.35);
      desired.y = Math.min(desired.y, R.h - 0.3);
    }
    // saindo da 1ª pessoa (ou trocando de personagem/lugar) a câmera pula direto em vez de atravessar parede
    const jump = this.camera.position.distanceTo(desired) > 6;
    if (jump) this.camera.position.copy(desired);
    else this.camera.position.lerp(desired, 1 - Math.exp(-14 * dt));
    this.camera.lookAt(target);
  }

  /** Liga/desliga o jeito 1ª pessoa: plano de corte perto (não ver o próprio rosto) e a mira no meio da tela. */
  setFirstPersonView(on) {
    if (!this.fpDot) {
      this.fpDot = document.createElement('div');
      this.fpDot.className = 'fp-dot';
      document.body.appendChild(this.fpDot);
    }
    const disp = on && this.mode === 'play' ? 'block' : 'none';
    if (this.fpDot.style.display !== disp) this.fpDot.style.display = disp;
    if (this.fpOn === on) return;
    this.fpOn = on;
    this.camera.near = on ? 0.22 : 0.1;
    this.camera.updateProjectionMatrix();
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
    this.missionTick = (this.missionTick || 0) - dt;
    if (this.missionTick <= 0) {
      this.missionTick = 0.5;
      this.missions.tick();
      this.npcMemory.tick();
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
    // relógio do dia (8h → 2h)
    for (const e of stepClock(s.clock, this.wdt)) {
      if (e.type === 'party') {
        this.npcs.relocate(['renan', 'luana', 'duda', 'manu'], s.phase);
        this.hud.alert('🪩 22h: COMEÇOU A FESTA NA LAJE DO CAPÃO!', 'Pista oeste, perto da Delegacia. Até as 2h. Leva dinheiro pras bebidas!', 'info', 6);
      } else if (e.type === 'night') {
        this.car.setHeadlights(true);
        this.npcs.setNight(true);
        this.hud.alert('🌙 Anoiteceu em Capão', 'O sol foi embora: sem risco de insolação até amanhã.', 'info', 4);
      } else if (e.type === 'end') return this.endDay('2h');
      else if (e.type === 'hour') {
        this.phone.deliver('day');
        if (e.hour === 1) this.hud.alert('🕐 1h da manhã', 'Às 2h o Stein apaga no HB20 e o dia acaba.', 'danger', 4);
      }
    }
    this.skyT = (this.skyT || 0) - dt;
    if (this.skyT <= 0 && !this.inNightmare) {
      this.skyT = 0.5;
      this.world.setHour(s.clock.hour, { finale: !!s.flags.voltaFinal });
    }
    // celular, troca de personagem, especial e soco
    if (input.hit('KeyP')) {
      this.mode = 'phone';
      this.input.releaseLock();
      this.hud.show(false);
      this.phone.openPhone();
      return;
    }
    // [C] (toque/segurar) e [G] ficam com a troca estilo GTA (systems/Switcher.js)
    if (input.hit('KeyX')) this.activateSpecial();
    if (input.hit('KeyF') && this.ctrl !== 'whisky') this.combat.tryPunch();
    if (this.ctrl !== 'stein') return this.updateOther(dt);

    const sunFx = sunEffects(s.sun.exposure);
    const dyn = [...this.traffic.obstacles(), ...this.combat.obstacles()];
    let running = false;
    if (p.scripted) {
      // parado esperando (ex.: do lado de fora da Casa do Medo)
    } else if (p.inCar) {
      car.drive(dt * (this.slowmo > 0 ? 1.3 : 1), input, this.world.colliders, dyn, this.world.surfaceAt(car.pos.x, car.pos.z));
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
        const carObs = this.place ? [] : [{ x: car.pos.x + car.forward.x * 1.2, z: car.pos.z + car.forward.z * 1.2, r: 0.95 }, { x: car.pos.x - car.forward.x * 1.2, z: car.pos.z - car.forward.z * 1.2, r: 0.95 }];
        const swim = !this.place && p.pos.x > this.world.shoreAt(p.pos.z) + 3.2;
        // fôlego (stamina): correr cansa; brownie da Jack Brownies recupera e deixa o fôlego durar mais
        s.stamina ??= 100;
        s.brownieT = Math.max(0, (s.brownieT || 0) - dt);
        if (p.ragdoll) p.speed = 0; // caído no chão (ragdoll): espera levantar
        else running = p.move(dt, input, this.camYaw, this.world.colliders, { speedMul: sunFx.speedMul * (swim ? 0.85 : 1) * (this.combat.fight ? 0.9 : 1), canRun: sunFx.canRun && s.stamina > 3, boost: this.slowmo > 0 ? 2 : 1, dynamic: this.place ? [] : [...dyn, ...carObs] });
        if (running) s.stamina = Math.max(0, s.stamina - dt * (s.brownieT > 0 ? 5 : 11));
        else s.stamina = Math.min(100, s.stamina + dt * (p.speed > 0.3 ? 9 : 16));
        if (s.stamina <= 3 && running && (this.cooldowns.tired || 0) <= 0) {
          this.cooldowns.tired = 6;
          this.bubbles.say('stein', 'Ufa... sem fôlego. Um brownie agora...', 2, 'stein');
        }
        if (this.fpOn) p.heading = this.camYaw + Math.PI;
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
    this.inShade = p.inCar || !!this.place || this.world.isShaded(px, pz);
    const resting = !!p.resting && this.inShade;
    if (!p.inCar && this.inShade) this.bus.emit('shade', { dt });
    if (resting) this.bus.emit('rest', { dt });
    if (inWater) this.throttleEmit('zone-sea', 0.5, 'zone', { id: 'sea' });
    if (!p.inCar && Math.hypot(px - (LANDMARKS.letreiro.x - 3), pz) < 9) this.throttleEmit('zone-let', 0.5, 'zone', { id: 'letreiro' });
    if (!p.inCar && px > X.calc0 && px < X.calc1) s.counters.walked += p.speed * dt;
    if (inWater && px > shore + 5.5 && s.phase >= 3 && !s.flags.rgLost && !s.flags.rgRecovered && !this.story.quests.has('resgate') && !this.story.quests.has('pereira')) {
      s.flags.rgLost = true;
      this.audio.sfx('splash');
      this.hud.alert('😱 A carteira com o RG escorregou do bolso!', 'A água já tá no peito do Stein... Talvez o salva-vidas encontre.', 'danger', 5);
    }
    if (inWater && !this.wasInWater) this.audio.sfx('splash');
    this.wasInWater = inWater;

    // sol
    const sunI = this.place || this.inNightmare ? 0 : sunStrength(s.clock.hour) * (s.phase === 3 ? 1.25 : 1);
    const sunEv = stepSun(s.sun, this.wdt, { intensity: sunI, inShade: this.inShade || sunI === 0, resting, inWater, running, hat: this.wardrobe?.sunFactor() ?? 1 });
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
      policeEnabled: s.phase >= 2 && !this.kombiActive() && !this.place,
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

    // fase 3: entregas (cada uma com um imprevisto diferente, pra não ficar repetitivo)
    if (s.flags.deliveryActive && !this.deliveryEvt && this.deliveryTimer < 62) {
      this.deliveryEvt = true;
      this.story.run((g, S) => this.deliveryEvent(g, S, s.counters.deliveries));
    }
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
    if (s.flags.voltaFinal && p.inCar && s.counters.checkpoints < GATES.length) {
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

  /** Imprevistos das entregas de picolé (um diferente em cada entrega). */
  async deliveryEvent(g, S, k) {
    const P = g.player;
    if (k === 0) {
      g.npcs.stage('amb3', P.pos.x + 1.4, P.pos.z + 0.8, -Math.PI / 2, 'sad');
      const v = await S.talk('amb3', [['banhista', '(um guri chorando) Moço... me dá um pedacinho do picolé? Meu caiu na areia...']], [
        { t: '🍦 Dar uma mordida pro guri (perde 10s)', v: 'dar', fx: { charisma: 3, popularity: 2 }, tag: 'pos' },
        { t: 'Desculpa, campeão, é encomenda!', v: 'nao', fx: { popularity: -1 } },
      ]);
      if (v === 'dar') g.deliveryTimer = Math.max(8, g.deliveryTimer - 10);
      const n = g.npcs.get('amb3');
      n.staged = false;
    } else if (k === 1) {
      g.audio.sfx('seagull');
      g.hud.alert('🐦 GAIVOTA NO PICOLÉ!', 'Aperte [Espaço] várias vezes pra espantar!', 'danger', 3);
      let hits = 0;
      const ok = await S.until(() => {
        if (g.input.hit('Space')) {
          hits++;
          P.setPose('cheer', 0.2);
        }
        return hits >= 6;
      }, 3.5);
      if (ok === 'timeout') {
        g.deliveryTimer = Math.max(5, g.deliveryTimer - 22);
        g.hud.alert('🐦 A gaivota levou um pedaço!', 'O picolé derreteu mais rápido...', 'danger', 3);
      } else {
        g.applyFx({ respect: 2 });
        g.hud.alert('💪 Espantou a gaivota!', '', 'info', 2);
      }
    } else {
      g.npcs.stage('facundo', P.pos.x + 1.4, P.pos.z - 0.8, -Math.PI / 2, 'talk');
      const v = await S.talk('facundo', [['facundo', '¡Che, alemán! Te pago quince reales por ese helado. ¡Hace un calor bárbaro!']], [
        { t: '💸 Vender por R$ 15 (e voltar pegar outro)', v: 'vender' },
        { t: 'No, no, es para la señora Tati!', v: 'nao', fx: { respect: 2 } },
      ]);
      g.npcs.get('facundo').staged = false;
      if (v === 'vender') {
        S.money(15, 'picolé vendido');
        g.state.flags.deliveryActive = false;
        g.hud.alert('🍦 Vendeu o picolé!', 'Volte na Tia Cleusa pra pegar outro.', 'info', 4);
      }
    }
  }

  kombiActive() {
    return (this.state.flags.kombiUntil || 0) >= this.state.phase;
  }

  /** Especial do personagem atual (2 usos cada no jogo inteiro) — systems/Specials.js. */
  activateSpecial() {
    return this.specials.activate();
  }

  /** Controle do Erik ou do Whisky. */
  updateOther(dt) {
    const input = this.input;
    const s = this.state;
    const E = this.ctrlEnt();
    if (this.ctrl === 'erik') {
      const swim = !this.place && E.pos.x > this.world.shoreAt(E.pos.z) + 3.2;
      E.move(dt, input, this.camYaw, this.world.colliders, { speedMul: swim ? 0.9 : 1.05, canRun: true, dynamic: this.place ? [] : this.traffic.obstacles() });
      if (this.fpOn) E.heading = this.camYaw + Math.PI;
      E.update(dt, { swimming: swim, guard: !!this.combat.fight, onStep: () => this.audio.sfx('step', { sand: this.world.surfaceAt(E.pos.x, E.pos.z) === 'sand' }) });
    } else {
      E.control(dt, input, this.camYaw, this.world.colliders);
      if (input.hit('Space')) {
        E.bark(0.8);
        this.audio.sfx('bark');
        const n = this.npcs.list.find((x) => x.active && !x.staged && Math.hypot(x.x - E.pos.x, x.z - E.pos.z) < 4);
        if (n) this.bubbles.say(n, this.picker.pick('dogfan', ['Que cachorrinho bravo!', 'Ai que fofo, ele tá latindo pra mim!', 'É o Whisky do alemão!', 'Cuidado, ele morde?']), 2);
      }
    }
    this.handleOtherInteractions(dt);
    this.updateCamera(dt, true);
    this.updateMarkers();
    if ((this.cooldowns.tick || 0) <= 0) {
      this.cooldowns.tick = 0.4;
      this.bus.emit('tick', {});
    }
  }

  handleOtherInteractions() {
    const input = this.input;
    const E = this.ctrlEnt();
    const P = E.pos;
    const opts = [];
    const add = (d, text, fn) => opts.push({ d, text, fn });
    for (const [id, it] of this.storyInteract) {
      const q = it.pos();
      if (!q) continue;
      const d = Math.hypot(q.x - P.x, q.z - P.z);
      if (d < it.r) add(d - 0.5, it.text, it.fire);
    }
    if (this.ctrl === 'whisky') {
      const pol = this.traffic.police;
      if (pol.group.visible && Math.hypot(pol.group.position.x - P.x, pol.group.position.z - P.z) < 3 && !this.state.flags.xixi) add(0.5, '🐶 Fazer xixi no pneu da viatura', () => {
        this.state.flags.xixi = true;
        this.applyFx({ popularity: 4, respect: -1 });
        this.hud.toast('🐶', 'EASTER EGG', 'O Whisky batizou a viatura da Brigada.');
      });
      const L = LANDMARKS.letreiro;
      if (Math.hypot(P.x - (L.x - 2), P.z) < 4 && !this.state.flags['cavar' + this.state.phase]) add(1, '🐶 Cavar na areia do letreiro', () => {
        this.state.flags['cavar' + this.state.phase] = true;
        this.state.money += 20;
        this.hud.toast('🐶', 'O WHISKY ACHOU R$ 20!', 'Enterrados no letreiro. Capão é generosa.');
        this.audio.sfx('coin');
      });
      const r = this.npcs.get('renan');
      if (r?.active && Math.hypot(r.x - P.x, r.z - P.z) < 2.5) add(0.8, '🐶 Rosnar pro Renan', () => {
        E.forcePose = 'bark';
        setTimeout(() => (E.forcePose = null), 900);
        this.audio.sfx('bark');
        this.bubbles.say(r, 'Ô cachorro, eu sou do bem! ...Mais ou menos.', 2.4);
      });
    } else if (!this.place) {
      for (const dd of this.places.doors) {
        const d = Math.hypot(dd.x - P.x, dd.z - P.z);
        if (d < 2.4 && !['delegacia', 'boate'].includes(dd.place)) add(d, `🚪 Entrar: ${dd.name}`, () => this.enterPlace(PLACE_ROOM[dd.place]));
      }
    } else {
      const R = this.place;
      const d = Math.hypot(R.exit.x - P.x, R.exit.z - P.z);
      if (d < 1.8 && R.id !== 'escape') add(d, '🚪 Sair', () => this.exitPlace());
    }
    opts.sort((a, b) => a.d - b.d);
    const prompts = [];
    if (opts.length) prompts.push({ key: 'E', text: opts[0].text });
    if (this.switchPool().length > 1) prompts.push({ key: 'C', text: 'Trocar personagem' });
    if (this.ctrl === 'whisky') prompts.push({ key: 'Espaço', text: 'Latir' });
    if (this.ctrl === 'erik') prompts.push({ key: 'F', text: 'Soco' });
    this.hud.setPrompts(prompts);
    if (input.hit('KeyE') && opts.length) opts[0].fn();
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
    if (s.flags.voltaFinal || this.place) {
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
    const foc = this.missions?.focus();
    if (foc) {
      // missão principal rodando: só os marcadores dela
      for (const [k, fn] of this.story.markers) {
        if (k !== foc.qid && !k.startsWith(foc.qid)) continue;
        const m = fn(this);
        if (m) list.push({ x: m.x, z: m.z, kind: 'beam', color: '#ffd23f' });
      }
      this.world.setMarkers(list);
      this.currentMarkers = list;
      return;
    }
    for (const o of this.phases.active()) {
      if (!o.marker) continue;
      const m = o.marker(this);
      if (m) list.push({ x: m.x, z: m.z, kind: 'beam', color: '#ffd23f' });
    }
    const s = this.state;
    if (!s.flags.voltaFinal) for (const sp of Object.values(SPOTS)) if (!s.counters.spots.includes(sp.id)) list.push({ x: sp.x, z: sp.z, kind: 'ring', color: '#2ec4b6', r: sp.r });
    for (const fn of this.story.markers.values()) {
      const m = fn(this);
      if (m) list.push({ x: m.x, z: m.z, kind: 'beam', color: '#ff9f1c' });
    }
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

    // roteiros de missão
    for (const [id, it] of this.storyInteract) {
      const q = it.pos();
      if (!q) continue;
      const d = Math.hypot(q.x - P.x, q.z - P.z);
      if (d < it.r) add(d - 0.6, it.text, it.fire);
    }
    if (this.place) {
      // dentro de um estabelecimento
      const R = this.place;
      const dx = Math.hypot(R.exit.x - P.x, R.exit.z - P.z);
      if (dx < 1.8 && R.id !== 'delegacia' && R.id !== 'escape') add(dx, R.id === 'devs' || R.id === 'ceo' ? '🛗 Elevador' : '🚪 Sair pra rua', () => (R.id === 'devs' || R.id === 'ceo' ? this.elevator() : this.exitPlace()));
      // festa: escada pra laje (terraço) e bar com bebidas
      if (R.id === 'boate' || R.id === 'laje') {
        const es = R.spots.escada;
        const de = Math.hypot(es.x - P.x, es.z - P.z);
        if (de < 1.8) add(de, R.id === 'boate' ? '🪜 Subir pra laje (terraço)' : '⬇️ Descer pra pista', () => this.partyStairs(R.id === 'boate' ? 'laje' : 'boate'));
        const dr = R.spots.drink;
        const dd = Math.hypot(dr.x - P.x, dr.z - P.z);
        if (dd < 1.8) {
          add(dd, '🍹 Pedir um drinque sem álcool (R$ 15)', () => this.partyDrink('drinque'));
          add(dd + 0.05, '💧 Pedir água (R$ 5)', () => this.partyDrink('agua'));
        }
      }
      if (R.id === 'brownies') {
        const bs = R.spots.balcao;
        const db = Math.hypot(bs.x - P.x, bs.z - P.z);
        if (db < 1.9) add(db, '🍫 Comprar um brownie (R$ 8) — recupera o fôlego', () => this.buyBrownie());
      }
      if (R.id === 'calohenan') {
        for (const k of ['provador', 'espelho']) {
          const sp = R.spots[k];
          const d = Math.hypot(sp.x - P.x, sp.z - P.z);
          if (d < 1.6) add(d, k === 'provador' ? '🪞 Provador (vestir o que já comprou)' : '🛍️ Ver a coleção Calohenan', () => this.shop.open(k === 'provador' ? 'provador' : 'loja'));
        }
      }
      const el = R.spots.elevator;
      if (el) {
        const de = Math.hypot(el.x - P.x, el.z - P.z);
        if (de < 2) add(de, '🛗 Pegar o elevador', () => this.elevator());
      }
    } else {
      const skin = this.car.skin === 'kombi' ? 'Kombi' : 'HB20';
      const dDoor = Math.min(Math.hypot(P.x - car.doorPoint(0.7).x, P.z - car.doorPoint(0.7).z), Math.hypot(P.x - car.pos.x, P.z - car.pos.z) - 0.8);
      if (dDoor < 1.9) add(dDoor + 0.3, `Entrar na ${skin === 'Kombi' ? 'Kombi' : 'no HB20'}`.replace('na no', 'no'), () => this.enterCar());
      if (dDoor < 2.2 && this.dayMainDone && s.phase < FINAL_DAY) add(dDoor + 0.45, '😴 Dormir no carro (encerrar o dia)', () => this.requestSleep());
      for (const dd of this.places.doors) {
        const d = Math.hypot(dd.x - P.x, dd.z - P.z);
        if (d > 2.6) continue;
        if (dd.place === 'delegacia') add(d + 0.2, '🚔 Delegacia (só entra preso 😅)', () => this.hud.alert('🚔 Brigada Militar', 'Melhor não. Sério.', 'info', 2));
        else if (dd.place === 'boate' && !isParty(s.clock.hour)) add(d, '🪩 Laje do Capão — abre às 22h', () => this.hud.alert('🪩 Fechado', `A festa começa às 22h. Agora são ${fmtHour(s.clock.hour)}. (Celular [P] → esperar a festa)`, 'info', 3));
        else add(d, `${dd.icon} Entrar: ${dd.name}`, () => this.enterPlace(PLACE_ROOM[dd.place]));
      }
      const al = inAlley(P.x, P.z);
      if (al && (this.state.wanted || 0) >= 1) this.hud.setSpot(`🅿 ${al.name}: fique parado pra se esconder`, 0);
    }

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
    // o final agora é no SHOW NA PRAIA, de frente pro público
    if (this.phases.current()?.id === 'destino' && Math.hypot(P.x - SHOW.mic.x, P.z - SHOW.mic.z) < 4) add(0.1, '🎤 Subir no palco e encarar o destino', () => this.finalTrigger());
    const L = LANDMARKS.letreiro;
    const dL = Math.hypot(P.x - (L.x - 2), P.z);
    if (dL < 6) {
      if (!s.flags['selfie' + s.phase])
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
    const dTrunk = this.place ? 99 : Math.hypot(P.x - car.trunkPoint(0.5).x, P.z - car.trunkPoint(0.5).z);
    let space = null;
    if (this.combat.fight) space = { text: 'Esquivar', fn: () => {} };
    else if (dTrunk < 2.4) space = { text: s.sound.on ? 'Desligar o som 🔇' : 'Ligar o som 🔊', fn: () => this.toggleStereo() };
    else {
      const watchers = this.npcs.list.filter((n) => n.active && !n.staged && Math.hypot(n.x - P.x, n.z - P.z) < 9).length;
      if (watchers >= 2 && !p.resting) space = { text: 'Fazer pose 😎', fn: () => this.strikePose(watchers) };
    }
    if (space) prompts.push({ key: 'Espaço', text: space.text });
    if (this.combat.fight) prompts.push({ key: 'F', text: 'Soco' });
    if (p.resting) prompts.length = 0;
    if (p.resting) prompts.push({ key: 'WASD', text: this.inShade ? 'Descansando na sombra... (mova-se para levantar)' : 'Sentado no sol! Isso não refresca.' });
    this.hud.setPrompts(prompts);
    if (input.hit('KeyE') && eOpts.length && !p.resting) eOpts[0].fn();
    else if (input.hit('Space') && space && !this.combat.fight) space.fn();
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
        if (g.player.inCar && g.ctrl === 'stein') g.car.place(x, z, g.car.heading);
        else g.ctrlEnt().place(x, z);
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
      setClock: (h) => g.setClock(h),
      enter: (id) => g.enterPlaceNow(id),
      exit: () => g.exitPlaceNow(),
      ctrl: (id) => g.setCtrl(id),
      endDay: () => g.endDay('debug'),
      setMoney: (v) => (g.state.money = v),
      story: () => [...g.story.quests.values()],
      special: () => g.activateSpecial(),
      punch: () => g.combat.tryPunch(),
      fight: () => g.combat.fight && { hp: g.state.hp, enemies: g.combat.fight.enemies.map((e) => [e.id, e.hp, e.st]) },
      killEnemies: () => g.combat.fight?.enemies.forEach((e) => (e.hp = 0, e.st = 'down')),
      wanted: (v) => (g.state.wanted = v),
      interact: () => [...g.storyInteract.keys()],
      fireInteract: (k) => g.storyInteract.get(k)?.fire(),
      phone: () => g.phone,
      places: () => g.places,
      final: () => g.finalTrigger(),
      quest: (a) => questAction(g, a, false),
      missions: () => g.missions,
      mission: (id) => g.missions.begin(id),
      acceptMission: (id) => g.missions.accept(id),
      rats: () => { g.story.run((gg, SS) => ratsQuest(gg, SS)); return true; },
    };
  }
}
