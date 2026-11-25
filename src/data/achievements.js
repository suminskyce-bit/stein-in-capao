// Conquistas: todas desbloqueadas por ações reais (nada de botão mágico).
// check(state, ev, meta) é chamado a cada evento e periodicamente (ev.type === 'tick').

export const ACHIEVEMENTS = [
  // ---------------------------------------------------------------- iniciais
  { id: 'chegada', tier: 'Iniciais', icon: '🚗', name: 'Cheguei em Capão', desc: 'Estacione o HB20 na orla.', check: (s, e) => e.type === 'car:parked' },
  { id: 'passeio', tier: 'Iniciais', icon: '👟', name: 'Primeiro passeio na orla', desc: 'Caminhe 150 m pelo calçadão.', check: (s) => s.counters.walked >= 150 },
  { id: 'alemao', tier: 'Iniciais', icon: '👀', name: 'O alemão está na área', desc: 'Seja notado por 5 pessoas diferentes.', check: (s) => Object.keys(s.social.noticed).length >= 5 },
  { id: 'interacao', tier: 'Iniciais', icon: '💬', name: 'Primeira interação', desc: 'Converse com alguém na orla.', check: (s, e) => e.type === 'talk' },
  { id: 'somligado', tier: 'Iniciais', icon: '🔊', name: 'Som ligado', desc: 'Ligue o som do HB20.', check: (s, e) => e.type === 'stereo:on' },
  // ----------------------------------------------------------- intermediárias
  { id: 'rei', tier: 'Intermediárias', icon: '👑', name: 'Rei da Beira-Mar', desc: 'Faça show nos 3 pontos estratégicos.', check: (s) => s.counters.spots.length >= 3 },
  { id: 'mestre', tier: 'Intermediárias', icon: '🎚️', name: 'Mestre do volume', desc: 'Mantenha o som entre 4 e 6 por 2 minutos.', check: (s) => s.sound.sweetTime >= 120 },
  { id: 'sobrevivente', tier: 'Intermediárias', icon: '🥵', name: 'Sobrevivente do verão', desc: 'Termine a Fase 3 sem desmaiar.', check: (s, e) => e.type === 'phase:complete' && e.phase === 3 && !s.flags.faintedP3 },
  { id: 'terror', tier: 'Intermediárias', icon: '💥', name: 'O terror dos decibéis', desc: 'Volume 10 por 20 segundos seguidos.', check: (s) => s.sound.maxStreak10 >= 20 },
  { id: 'assunto', tier: 'Intermediárias', icon: '📣', name: 'Stein virou assunto', desc: 'Chegue a 60 de popularidade.', check: (s) => s.stats.popularity >= 60 },
  // ---------------------------------------------------------------- especiais
  { id: 'coracao', tier: 'Especiais', icon: '❤️', name: 'Coração conquistado', desc: 'Conquiste um coração na orla.', check: (s, e) => e.type === 'ending' && (e.id === 'coracao' || e.id === 'donjuan') },
  { id: 'popmax', tier: 'Especiais', icon: '⭐', name: 'Popularidade máxima', desc: 'Chegue a 100 de popularidade.', check: (s) => s.stats.popularity >= 100 },
  { id: 'fugitivo', tier: 'Especiais', icon: '🚓', name: 'Fugitivo do verão', desc: 'Despiste a Brigada 2 vezes baixando o som a tempo.', check: (s) => s.sound.escapes >= 2 },
  { id: 'lenda', tier: 'Especiais', icon: '🏆', name: 'Lenda de Capão', desc: 'Termine o jogo com 80+ de popularidade.', check: (s, e) => e.type === 'ending' && s.stats.popularity >= 80 },
  { id: 'inesperado', tier: 'Especiais', icon: '🧒', name: 'O final inesperado', desc: 'Descubra o final do mal-entendido.', check: (s, e) => e.type === 'ending' && e.id === 'crianca' },
  // -------------------------------------------------------------------- bônus
  { id: 'selfie', tier: 'Bônus', icon: '🤳', name: 'Turista profissional', desc: 'Tire uma selfie no letreiro.', check: (s, e) => e.type === 'selfie' },
  { id: 'coco', tier: 'Bônus', icon: '🥥', name: 'Sommelier de coco', desc: 'Tome 4 águas de coco.', check: (s) => s.counters.cocos >= 4 },
  { id: 'polca', tier: 'Bônus', icon: '🍺', name: 'Oktoberfest na praia', desc: 'Faça 6 pessoas curtirem a polca alemã.', check: (s, e) => e.type === 'polca:crowd' },
  { id: 'colecao', tier: 'Bônus', icon: '🎬', name: 'Colecionador de finais', desc: 'Veja os 7 finais.', check: (s, e, meta) => Object.keys(meta?.endings || {}).length >= 7 },
];
