// IA SOCIAL (Prompt Master §4 e §5): conversas com personalidade, memória e relacionamento.
// Funciona sem internet: a "IA" é um motor de estados com personalidade (gostos, humor, paciência),
// memória por personagem (o que já conversaram, o que viram o Stein fazer, como terminou a última
// conversa) e variáveis de relacionamento. Cada conversa tem rodadas com perguntas, piadas, elogios,
// flerte e convites; a resposta depende de QUEM é a pessoa, do humor dela, do carisma e do visual
// do Stein, do que já aconteceu na história e do que ela lembra. Dá pra ser rejeitado.

const R = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- personalidades
export const PERSONAS = {
  luana: {
    nome: 'Luana',
    jeito: 'extrovertida, dançarina, ri fácil',
    gosta: { danca: 3, piada: 2, elogio: 1, whisky: 2, pergunta: 1, flerte: 1, convite: 2, musica: 3 },
    paciencia: 3,
    abertura: ['Oiê! O alemão do HB20! Tu dança ou só fica parado do lado do som?', 'Luana, prazer! Tu é aquele que fez o calçadão inteiro dançar, né?', 'Bah, tu de novo! Já tava sentindo falta da tua cara de turista 😄'],
    perguntas: ['Tu dança desde quando?', 'Qual a tua música preferida pra dançar?', 'Tu é daqui ou veio de fora também?'],
    respostas: {
      bom: ['HAHAHA tu é muito bobo, adorei!', 'Ai, para! 🙈 Fala mais.', 'Isso! Eu sabia que tu tinha ritmo!'],
      neutro: ['Hmm, entendi... e aí?', 'Haha, tá, tá.', 'Pode ser!'],
      ruim: ['Hm... não curti muito essa.', 'Eita. Próxima pergunta.', 'Tá forçando, alemão 😅'],
    },
    sobreMim: ['Danço desde os 6 anos. Minha mãe dava aula de dança gaúcha, e eu fugia pro funk.', 'Música pra dançar? Qualquer uma que tu não consiga ficar parado.', 'Sou de Osório, mas passo o verão TODO aqui.'],
    tchau: ['Vou lá dançar! Aparece na pista 💃', 'Me chama pra dançar depois!'],
    rejeita: ['Ah... vou lá com as gurias, tá? Tchau!', 'Acho que não, alemão. Mas boa festa!'],
    numero: 'Anota aí meu número, alemão! Me manda mensagem 💃',
  },
  duda: {
    nome: 'Duda',
    jeito: 'sarcástica, inteligente, odeia cantada pronta',
    gosta: { danca: 0, piada: 2, elogio: -1, whisky: 1, pergunta: 3, flerte: -2, convite: 1, sinceridade: 3 },
    paciencia: 2,
    abertura: ['Deixa eu adivinhar: tu vai dizer que meus óculos combinam com meus olhos.', 'Oi. Tu tem cara de quem tem uma cantada decorada.', 'Ah, o famoso Stein. Me surpreende.'],
    perguntas: ['O que tu tá lendo agora?', 'Tu surfa mesmo ou só usa a prancha de enfeite?', 'Por que tu odeia cantada?'],
    respostas: {
      bom: ['Hm. Essa foi boa, admito.', 'Ok, tu não é tão previsível.', 'Haha, tá. Tu ganhou um ponto.'],
      neutro: ['Uhum.', 'Sei.', 'Tá, e?'],
      ruim: ['Nossa. Clássica de verão.', 'Vou fingir que não ouvi.', 'Essa aí tu tirou de qual filme ruim?'],
    },
    sobreMim: ['Tô lendo um livro sobre polvos. Eles têm três corações. Mais que muita gente aqui.', 'Surfo sim. Pior que as ondas, só os caras que tentam ensinar sem saber.', 'Cantada pronta é preguiça. Prefiro alguém que fale a verdade.'],
    tchau: ['Tá. Foi menos chato do que eu esperava.', 'Te vejo por aí, Stein.'],
    rejeita: ['Não, obrigada. Sério.', 'Vou ali pegar ar. Sozinha.'],
    numero: 'Tá. Te passo meu número. Não manda bom dia com GIF.',
  },
  manu: {
    nome: 'Manu',
    jeito: 'direta, competitiva, joga vôlei, gosta de coragem',
    gosta: { danca: 1, piada: 1, elogio: 1, whisky: 2, pergunta: 2, flerte: 1, convite: 3, coragem: 3 },
    paciencia: 3,
    abertura: ['E aí, alemão! Tu é forte ou só parece?', 'Manu. Vôlei de praia, posto 10. E tu, faz o quê além de som alto?', 'Se tu vencer na queda de braço, eu te pago um açaí.'],
    perguntas: ['Tu treina onde?', 'Qual foi a coisa mais corajosa que tu já fez?', 'Tu topa um desafio?'],
    respostas: {
      bom: ['ISSO! Gostei da atitude!', 'Hahaha, tu é dos meus!', 'Coragem! Respeito.'],
      neutro: ['Beleza.', 'Ok, ok.', 'Pode crer.'],
      ruim: ['Fraco, alemão.', 'Ih, amarelou?', 'Esperava mais.'],
    },
    sobreMim: ['Treino na areia todo dia às 7. Chuva ou sol.', 'Mais corajoso? Mergulhei no meio da bandeira vermelha pra pegar a bola. Burrice, mas corajoso.', 'Eu sempre topo desafio. Sempre.'],
    tchau: ['Bora marcar um vôlei!', 'Te vejo na quadra!'],
    rejeita: ['Hm, não rolou. Valeu!', 'Vou nessa, alemão.'],
    numero: 'Toma meu número. Se furar o vôlei, te bloqueio.',
  },
};

// falas do Stein por categoria (cada persona reage diferente)
const OPCOES = {
  pergunta: (P) => R(P.perguntas).replace(/^/, '❓ '),
  piada: () => R(['😂 "Sabe por que o alemão não briga com o mar? Porque ele sempre leva a pior onda."', '😂 "Eu tenho 1,50 m, mas meu som tem 5000 W."', '😂 "Meu cachorro tem mais seguidor que eu. E ele não sabe ler."']),
  elogio: () => R(['😊 "Teu sorriso é a coisa mais bonita dessa festa."', '😊 "Tu tem um estilo muito massa."', '😊 "Tu é muito engraçada."']),
  flerte: () => R(['😏 "Tu não é a Alemanha, mas eu me sinto em casa contigo."', '😏 "Se beleza desse multa, tu tava presa."', '😏 "Tu acredita em amor à primeira vista ou eu passo de novo?"']),
  convite: (P, g) => (['boate', 'laje'].includes(g.place?.id) ? '💃 "Bora dançar?"' : R(['🌅 "Bora ver o pôr do sol no letreiro amanhã?"', '🥥 "Te pago um coco no quiosque do Seu Valdir?"', '🏐 "Topa um vôlei amanhã?"'])),
  sinceridade: () => '🙂 "Vou ser sincero: eu não sei paquerar. Só queria conversar contigo."',
  coragem: () => '💪 "Hoje eu enfrentei dois ratos gigantes e uma tempestade. Foi um dia normal."',
  whisky: () => '🐶 "Quer conhecer o Whisky? Ele é meu sócio."',
  musica: () => '🎵 "Qual música tu quer que eu toque no meu HB20?"',
};

export class Social {
  constructor(g) {
    this.g = g;
    this.conv = null;
  }

  mem(id) {
    const s = this.g.state;
    s.social.mem ||= {};
    return (s.social.mem[id] ||= { talks: 0, lastDay: 0, used: [], liked: [], status: 'estranho', mood: 0, last: null, number: false });
  }

  has(id) {
    return !!PERSONAS[id];
  }

  /** Status do relacionamento conforme vínculo e memória. */
  status(id) {
    const r = this.g.state.rel[id] || 0;
    const m = this.mem(id);
    if (m.status === 'rejeitou' && m.lastDay === this.g.state.phase) return 'rejeitou';
    if (r >= 16 && m.number) return 'crush';
    if (r >= 9) return 'amiga';
    if (r >= 3 || m.talks) return 'conhecida';
    return 'estranho';
  }

  // ---------------------------------------------------------------- abertura com memória
  opener(id) {
    const g = this.g;
    const P = PERSONAS[id];
    const m = this.mem(id);
    const f = g.state.flags;
    const st = this.status(id);
    const fala = [];
    // ela lembra do que o Stein fez pela cidade (só o que já aconteceu)
    const feitos = [];
    if (f.sewerDone) feitos.push('Me contaram que teu cachorro virou um MONSTRO no esgoto e salvou dois perdidos. É verdade?');
    if (f.investDone) feitos.push('Tu tava na academia na noite da batida da Brigada? Todo mundo tá falando.');
    if (f.sequestroDone) feitos.push('Tu salvou teu amigo na praia sul? Isso é coisa de filme, Stein.');
    if (f.jvDone) feitos.push('Sinto muito pelo JV. Ele salvou as crianças... e tu também ajudou. A cidade não esquece.');
    if (f.calettiCarSold) feitos.push('Ouvi uma história de um sedã vermelho... não foi tu, né? 🤨');
    const look = g.wardrobe?.compliment();
    if (st === 'rejeitou') return R(P.rejeita);
    if (m.talks === 0) fala.push(R(P.abertura));
    else if (m.last === 'ruim') fala.push(R(['Ah, tu. Da última vez tu forçou a barra, hein.', 'Tu de novo? Vamos ver se hoje tu melhora.']));
    else if (st === 'amiga' || st === 'crush') fala.push(R([`${P.nome === 'Duda' ? 'Ah, oi.' : 'STEIN!'} Tava esperando tu aparecer 😊`, 'Olha quem chegou! Senta aí.']));
    else fala.push(R(['Oi de novo, alemão!', 'E aí, Stein?']));
    if (feitos.length && Math.random() < 0.7) fala.push(R(feitos));
    else if (look && Math.random() < 0.6) fala.push(look);
    if (g.state.flags.renanDealDone && id !== 'duda' && Math.random() < 0.4) fala.push('Aquele lance do Renan... deixa pra lá. Tu não tem culpa do que ele faz.');
    return fala.join(' ');
  }

  // ---------------------------------------------------------------- uma rodada de opções
  options(id, round) {
    const g = this.g;
    const P = PERSONAS[id];
    const m = this.mem(id);
    const cats = ['pergunta', 'piada', 'elogio', 'flerte', 'convite'];
    if (P.gosta.sinceridade) cats.push('sinceridade');
    if (P.gosta.coragem && (g.state.flags.sewerDone || g.state.flags.investDone || g.state.flags.sequestroDone)) cats.push('coragem');
    if (g.whiskyWith && !m.used.includes('whisky')) cats.push('whisky');
    if (P.gosta.musica) cats.push('musica');
    // embaralha e pega 3 categorias diferentes (evita repetir na mesma conversa)
    const used = this.conv?.used || [];
    const pool = cats.filter((c) => !used.includes(c)).sort(() => Math.random() - 0.5).slice(0, 3);
    return pool.map((c) => ({ cat: c, t: OPCOES[c](P, g) }));
  }

  /** Avalia a escolha: personalidade + carisma + visual + humor + memória − repetição. */
  judge(id, cat) {
    const g = this.g;
    const P = PERSONAS[id];
    const m = this.mem(id);
    let s = P.gosta[cat] ?? 0;
    s += (g.effectiveStat('charisma') - 35) / 20;
    s += m.mood * 0.5 + (this.conv?.mood || 0) * 0.6;
    if (m.liked.includes(cat)) s += 0.6; // ela lembra que gostou
    if (m.used.filter((c) => c === cat).length >= 2) s -= 1.5; // repetitivo
    if (cat === 'flerte' && (g.state.rel[id] || 0) < 4) s -= 1.2; // cedo demais
    if (cat === 'convite' && (g.state.rel[id] || 0) < 3) s -= 1;
    if (g.state.sun.exposure > 70) s -= 0.8; // torrado do sol
    s += (Math.random() - 0.5) * 1.2;
    return s >= 1.6 ? 'bom' : s >= 0 ? 'neutro' : 'ruim';
  }

  /** Árvore de diálogo gerada na hora (cada conversa é diferente). */
  tree(id) {
    const self = this;
    const g = this.g;
    const P = PERSONAS[id];
    this.conv = { id, round: 0, used: [], mood: 0, bad: 0, good: 0 };
    const m = this.mem(id);
    if (m.lastDay !== g.state.phase) m.mood = clamp(m.mood * 0.5, -1, 1);
    const roundNode = (txt) => {
      const c = self.conv;
      const opts = self.options(id, c.round);
      return {
        who: id,
        text: txt,
        choices: [...opts.map((o, i) => ({ t: o.t, next: `r${c.round}:${o.cat}:${i}` })), { t: '👋 "Bom, vou nessa. Até mais!"', next: 'fim' }],
      };
    };
    const nodes = new Proxy({}, {
      get(_, key) {
        const c = self.conv;
        if (key === 'abre') {
          const rejeitou = self.status(id) === 'rejeitou';
          const txt = self.opener(id);
          m.talks++;
          m.lastDay = g.state.phase;
          if (rejeitou) return { who: id, text: txt, end: true };
          return roundNode(txt);
        }
        if (key === 'fim') return self.closing(id);
        if (typeof key === 'string' && key.startsWith('r')) {
          const [, cat] = key.split(':');
          c.used.push(cat);
          m.used.push(cat);
          if (m.used.length > 30) m.used.shift();
          const res = self.judge(id, cat);
          const dRel = res === 'bom' ? 3 : res === 'neutro' ? 1 : -2;
          g.addRel(id, dRel);
          c.mood += res === 'bom' ? 0.5 : res === 'ruim' ? -0.7 : 0;
          if (res === 'bom') {
            c.good++;
            if (!m.liked.includes(cat)) m.liked.push(cat);
          }
          if (res === 'ruim') c.bad++;
          self.body(id, res, cat);
          if (res === 'bom' && (cat === 'elogio' || cat === 'flerte')) g.audio.sfx('heart');
          if (cat === 'convite' && res === 'bom') g.state.flags['date_' + id] = g.state.phase + 1;
          let txt = R(P.respostas[res]);
          if (cat === 'pergunta') txt = R(P.sobreMim) + (res === 'ruim' ? ' ...Mas por que tu quer saber?' : '');
          if (cat === 'convite') txt = res === 'bom' ? (['boate', 'laje'].includes(g.place?.id) ? 'BORA! 💃' : 'Fechado! Amanhã, então 😊') : res === 'neutro' ? 'Quem sabe... me chama mais perto.' : 'Ih, calma lá, a gente mal se conhece.';
          if (cat === 'whisky') txt = res !== 'ruim' ? 'AI QUE COISA MAIS FOFA! Ele é teu sócio mesmo? 🥰' : 'Eu tenho alergia a cachorro, desculpa...';
          c.round++;
          // paciência: duas respostas ruins e ela encerra (rejeição)
          if (c.bad >= Math.max(2, P.paciencia - 1) || c.mood < -1.2) {
            m.status = 'rejeitou';
            m.last = 'ruim';
            g.addRel(id, -1);
            g.applyFx({ charisma: -1 }, true);
            return { who: id, text: txt + ' ' + R(P.rejeita), end: true };
          }
          if (c.round >= 3) return { who: id, text: txt, next: 'fim' };
          return roundNode(txt);
        }
        return undefined;
      },
    });
    return { start: 'abre', nodes };
  }

  closing(id) {
    const g = this.g;
    const P = PERSONAS[id];
    const m = this.mem(id);
    const c = this.conv;
    const r = g.state.rel[id] || 0;
    m.last = c.good > c.bad ? 'bom' : c.bad > c.good ? 'ruim' : 'neutro';
    m.mood = clamp(m.mood + (c.good - c.bad) * 0.3, -1.5, 1.5);
    g.state.flags[`flirt_${id}_d${g.state.phase}`] = true;
    g.bus.emit('talk', { npc: id });
    if (['boate', 'laje'].includes(g.place?.id)) g.bus.emit('party', { kind: 'flirt', who: id });
    // número no celular: a amizade continua nos outros dias (mensagens dela no celular)
    if (!m.number && r >= 7 && c.good >= 2) {
      m.number = true;
      g.hud.toast('📱', 'NÚMERO NOVO NO CELULAR', P.nome);
      g.audio.sfx('heart');
      return { who: id, text: P.numero, end: true };
    }
    return { who: id, text: R(P.tchau), end: true };
  }

  body(id, res, cat) {
    const n = this.g.npcs.get(id);
    if (!n) return;
    n.body = res === 'bom' ? (cat === 'piada' ? 'cheer' : cat === 'convite' && ['boate', 'laje'].includes(this.g.place?.id) ? 'dance' : 'wave') : res === 'ruim' ? 'annoyed' : 'talk';
    n.bodyT = 2.4;
    this.g.bubbles.say(n, res === 'bom' ? R(['😄', '🥰', '😂', '✨']) : res === 'ruim' ? R(['🙄', '😬', '😑']) : R(['🙂', '🤔']), 1.6, res === 'ruim' ? 'bad' : 'good');
  }

  /** Mensagens que elas mandam nos dias seguintes (continuidade, mesmo depois do Renan). */
  messages() {
    const g = this.g;
    const s = g.state;
    const out = [];
    for (const id of Object.keys(PERSONAS)) {
      const m = this.mem(id);
      if (!m.number) continue;
      const k = `ia_${id}_d${s.phase}`;
      if (s.phone.got[k]) continue;
      const P = PERSONAS[id];
      const st = this.status(id);
      const date = s.flags['date_' + id] === s.phase;
      const text = date
        ? { luana: 'Hoje tem o nosso pôr do sol no letreiro, hein? 🌅 Não fura!', duda: 'Combinado é combinado: hoje. E nada de cantada.', manu: 'Vôlei hoje no posto 10! Se tu faltar, perdeu.' }[id]
        : st === 'crush'
          ? { luana: 'Tô pensando em ti desde a festa 🙈', duda: 'Não conta pra ninguém, mas tu é o único cara legal desse litoral.', manu: 'Tu é mais corajoso do que eu achava. E mais bonito. Pronto, falei.' }[id]
          : { luana: 'Bom dia, alemão! Hoje tem festa? 💃', duda: 'Terminei o livro dos polvos. Tu ia gostar. Ou não.', manu: 'Treino às 7. Tu não vai, eu sei.' }[id];
      out.push({ id: k, from: id, text, replies: [{ t: '😊 Responder com carinho', rel: { [id]: 2 } }, { t: '😎 Mandar um áudio engraçado', rel: { [id]: P.gosta.piada >= 2 ? 3 : 1 } }, { t: 'Visualizar e não responder', rel: { [id]: -2 } }] });
    }
    return out;
  }
}
