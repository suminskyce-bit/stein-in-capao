// Estado serializável de uma partida. Tudo que importa para fases, finais e save fica aqui.

export function createRunState() {
  return {
    version: 2,
    phase: 1,
    stats: { popularity: 5, respect: 30, charisma: 30, fame: 0, physique: 12, strength: 10 },
    money: 250, // o Stein chega em Capão com R$ 250
    hp: 100,
    wanted: 0,
    clock: { hour: 8, day: 1, partyAnnounced: false, nightAnnounced: false },
    rel: {}, // vínculos com cada personagem (quem ele mais interagiu)
    phone: { got: {}, unread: {}, replied: {} },
    done: [],
    path: { fama: 0, fisico: 0, amor: 0 },
    sound: {
      on: false,
      volume: 0,
      track: 0,
      disturbance: 0,
      risk: 0,
      complaints: 0,
      warnings: 0,
      escapes: 0,
      loudTime: 0,
      sweetTime: 0,
      onTime: 0,
      streak10: 0,
      maxStreak10: 0,
      hype: 0,
      armed: [true, true, true],
    },
    sun: { exposure: 0, hydration: 100, sunscreen: 0, faints: 0, maxExposure: 0, level: 0 },
    social: {
      talked: {},
      noticed: {},
      positive: 0,
      negative: 0,
      ronaldao: 0,
      bianca: 0,
      carol: 0,
      julia: 0,
    },
    flags: {},
    counters: {
      cocos: 0,
      waters: 0,
      selfies: 0,
      spots: [],
      deliveries: 0,
      challenges: 0,
      checkpoints: 0,
      crashes: 0,
      walked: 0,
      missions: 0,
      punches: 0,
      runover: 0,
      arrests: 0,
      hides: 0,
    },
    playTime: 0,
    phaseTime: 0,
  };
}

export function createMeta() {
  return {
    achievements: {},
    endings: {},
    settings: { volume: 0.8, quality: 'alta', sensitivity: 1, music: 1 },
  };
}

export const STAT_LABELS = {
  popularity: 'Popularidade',
  respect: 'Respeito',
  charisma: 'Carisma',
  fame: 'Fama',
  physique: 'Físico',
  strength: 'Força',
};
