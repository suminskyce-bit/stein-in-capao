// Memória dos personagens importantes (Prompt Master §4): quando o Stein (ou o Erik/Whisky) passa
// perto, eles comentam o que LEMBRAM das escolhas e dos acontecimentos — só do que já aconteceu.
// O vínculo muda o tom (amigo, neutro ou de cara fechada).

const L = (f, rel, good, bad) => ({ f, rel, good, bad });

const MEM = {
  pereira: [L((f) => f.pereiraDone, 0, 'E aí, golfinho alemão! Ainda tô contando pra todo mundo das manobras.', 'Tu passou nas argolas, mas cadê a humildade, alemão?'), L((f) => f.investDone, 0, 'Graças a vocês a luta vai ser limpa. Te devo uma, Stein.', null)],
  holfaker: [L((f) => f.motoDone, 0, 'A moto tá voando! Fala pro Erik que a primeira fila é dele sempre.', null), L((f) => f.investDone, 0, 'Revanche limpa com o Pereira semana que vem. Graças a vocês três.', null)],
  suminsky: [L((f) => f.investDone, 4, 'As fotos de vocês derrubaram o Nestor. A Concolores não esquece.', 'Ainda tô avaliando se tu é confiável, Stein.'), L((f) => f.sequestroDone, 0, 'Erik inteiro? Ótimo. Ninguém mexe com quem trabalha comigo.', null), L((f) => f.whiskyReturned, 0, 'O Whisky te adora. Isso diz muito sobre ti. Ou sobre ele.', null)],
  ronaldao: [L((f) => f.jvDone, 0, 'O JV... ele era o melhor de nós no mar. Obrigado por ter tentado, alemão.', null), L((f) => f.metRonaldao, 6, 'Meu parceiro de resgate! Bandeira vermelha hoje, cuidado.', 'Tu de novo? Fica longe da água funda.')],
  cesar: [L((f) => f.kombiDone, 0, 'Vendedor nato! A Kombi sente tua falta, rapaz.', null), L((f) => f.calettiCarSold, 0, 'Ouvi umas histórias de um sedã vendido pro Alisson... não é contigo, né?', null)],
  alisson: [L((f) => f.calettiCarSold, 0, 'Psiu! O sedã vermelho? Já virou peça. Tu não me viu.', null)],
  caletti: [L((f) => f.calettiCalm, 0, 'Franja nova, vida nova. Valeu por me segurar aquele dia.', null), L((f) => f.calettiCarSold, 0, 'A Kelly ainda tá procurando o carro. Hehe.', null)],
  luiz: [L((f) => f.luizPaid, 0, 'O Whisky achou minha boina numa MÁQUINA! Esse cachorro é lenda!', null)],
  derick: [L((f) => f.brownieQuest === 'done', 3, 'Meu entregador preferido! Brownie por conta da casa? ...Não, é brincadeira, R$ 8.', 'Hm. Tu de novo.')],
  giovani: [L((f) => f.camisasDone, 3, 'As camisas tão vendendo que nem água! Parceiro é parceiro.', 'Tá me olhando torto por quê?')],
  alexander: [L((f) => f.sewerDone, 0, 'Ainda sonho com aqueles ratos. Teu cachorro é um herói, Stein!', null)],
  gacki: [L((f) => f.sewerDone, 0, '...Tá, eu admito. O chihuahua foi incrível. Não conta pra ninguém.', null)],
  renan: [L((f) => f.renanDealDone, 0, 'Bah, alemão... foi mal aquela da festa. Sem ressentimento?', null)],
  felipe: [L((f) => f.felipeDone, 0, 'OLHA ESSE BRAÇO! Meu aluno mais dedicado!', null), L((f) => f.investDone, 0, 'Brigada na MINHA academia... mas foi pra limpar. Valeu, Stein.', null)],
};

export class NpcMemory {
  constructor(g) {
    this.g = g;
    this.cool = {};
  }

  tick() {
    const g = this.g;
    if (g.mode !== 'play' || g.place?.id === 'escape') return;
    const me = g.ctrlPos();
    const f = g.state.flags;
    const t = g.t;
    for (const [id, list] of Object.entries(MEM)) {
      if ((this.cool[id] || 0) > t) continue;
      const n = g.npcs.get(id);
      if (!n?.active || n.staged || n.talking || !n.group.visible) continue;
      const d = Math.hypot(n.x - me.x, n.z - me.z);
      if (d > 5 || d < 1.2) continue;
      const opts = list.filter((m) => {
        try {
          return m.f(f);
        } catch {
          return false;
        }
      });
      if (!opts.length) continue;
      const m = opts[Math.floor(Math.random() * opts.length)];
      const rel = g.state.rel[id] || 0;
      const line = rel < m.rel && m.bad ? m.bad : m.good;
      if (!line) continue;
      this.cool[id] = t + 75;
      n.heading = Math.atan2(me.x - n.x, me.z - n.z);
      n.body = rel < m.rel && m.bad ? 'annoyed' : 'wave';
      n.bodyT = 2;
      g.bubbles.say(n, line, 3.4, rel < m.rel && m.bad ? 'bad' : 'good');
      return; // um comentário por vez
    }
  }
}
