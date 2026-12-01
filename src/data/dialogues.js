// Árvores de diálogo. Campos dos nós:
// who, text (string ou fn), choices [{ t, fx, soc, set, tag, next, req, if, action, quiz }],
// next (string ou fn), fx, soc, set, give, action, end.
// fx = mudanças de atributos; soc = afinidade; tag 'pos'/'neg' = interação positiva/negativa.

const S = (g) => g.state;
const F = (g) => g.state.flags;

export const DIALOGUES = {
  // ------------------------------------------------------------------ VALDIR
  valdir_intro: {
    start: 'a',
    nodes: {
      a: {
        who: 'valdir',
        text: 'Bah, olha só! Um alemão de preto em pleno verão de Capão. Tu é corajoso ou é perdido, tchê?',
        choices: [
          { t: 'Corajoso. Meu nome é Stein. Grava esse nome.', fx: { charisma: 4 }, tag: 'pos', next: 'b' },
          { t: 'Perdido. A Alemanha fica pra que lado?', fx: { popularity: 2 }, tag: 'pos', next: 'c' },
          { t: 'Me vê um coco e poupa o papo, por favor.', fx: { charisma: -2 }, tag: 'neg', next: 'd' },
        ],
      },
      b: { who: 'valdir', text: 'Stein! Nome de pedra. Combina: daqui a pouco tu vai tá quente que nem pedra de churrasqueira.', next: 'sun' },
      c: { who: 'valdir', text: 'Pra lá, ó, depois do mar marrom. E não, o mar não é sujo: é de chocolate. Turista sempre acredita.', next: 'sun' },
      d: { who: 'valdir', text: 'Hm. Alemão é objetivo, né? Mas vou te dar um conselho de graça mesmo assim.', next: 'sun' },
      sun: {
        who: 'valdir',
        text: 'Esse sol de Capão derrete até picolé de ferro. Toma esse protetor. Quando apertar, procura sombra: quiosque, abrigo ou guarda-sol.',
        give: 'sunscreen',
        set: { metValdir: true },
        next: 'sun2',
      },
      sun2: { who: 'stein', text: 'Valeu, Seu Valdir. Na Alemanha a gente não tem sol assim. A gente tem... o conceito de sol.', end: true },
    },
  },
  valdir_menu: {
    start: 'a',
    nodes: {
      a: {
        who: 'valdir',
        text: (g) => ['E aí, alemão? Coco geladinho saindo!', 'Olha ele! O terror do grave!', 'Bah, tu tá vermelho, hein? Toma um coco.'][Math.floor(g.state.playTime) % 3],
        choices: [
          { t: 'Um coco bem gelado, por favor. 🥥', action: 'buyCoco', next: 'coco' },
          { t: 'Alguma fofoca da orla?', next: 'fofoca' },
          { t: 'Só passando, Seu Valdir.', end: true },
        ],
      },
      coco: { who: 'valdir', text: 'Aqui ó. Coco de verdade, não esses de caixinha. Hidrata até a alma.', end: true },
      fofoca: { who: 'valdir', text: (g) => g.hint(), end: true },
    },
  },
  // ------------------------------------------------------------------- JUCA
  juca: {
    start: (g) => (g.state.phase === 1 && !g.phases.done.estacionar ? 'a' : 'z'),
    nodes: {
      a: {
        who: 'juca',
        text: 'Ô alemão! No meio da Beira-Mar não pode deixar o carro, não! Vem, vem, que eu tenho uma vaga ali, ó, no círculo amarelo.',
        choices: [
          { t: 'Valeu, Juca! Já tô indo.', fx: { respect: 2 }, tag: 'pos', end: true },
          { t: 'E quanto custa essa vaga?', next: 'b' },
        ],
      },
      b: { who: 'juca', text: 'Pro senhor é na base da simpatia e da gorjeta. Mais da simpatia. Tá cuidado, tá cuidado!', end: true },
      z: {
        who: 'juca',
        text: (g) => ['Teu HB20 tá cuidado, alemão! Ninguém chega perto.', 'Bah, esse teu som é bom, mas o carro do lado tá tremendo.', 'Na Volta Final eu vou torcer por ti, alemão!'][g.state.phase % 3],
        end: true,
      },
    },
  },
  // ---------------------------------------------------------------- ARLINDO
  arlindo: {
    start: 'a',
    nodes: {
      a: {
        who: 'arlindo',
        text: (g) => g.hint(true),
        choices: [
          { t: 'Valeu pela dica, Seu Arlindo.', tag: 'pos', fx: { respect: 1 }, end: true },
          { t: 'O senhor sabe de tudo, hein?', next: 'b' },
        ],
      },
      b: { who: 'arlindo', text: 'Tô nesse banco desde 1987, guri. Digo... senhor. Já vi de tudo nessa orla. Até alemão de calça preta ao meio-dia.', end: true },
    },
  },
  // ----------------------------------------------------------------- CLEUSA
  cleusa: {
    start: (g) => {
      const f = F(g);
      if (g.state.phase !== 3) return 'fora';
      if (f.picolesDone && !f.cleusaRewarded) return 'reward';
      if (f.picolesDone) return 'depois';
      if (f.deliveryActive) return 'progresso';
      return 'start';
    },
    nodes: {
      fora: { who: 'cleusa', text: 'Olha o picolé! Fruta, coco, uva... Volta mais tarde, alemão, que o sol do meio-dia é quando o picolé vende igual água!', end: true },
      start: {
        who: 'cleusa',
        text: 'Ai, que bom que tu chegou! Meus picolés tão derretendo e a freguesia da areia tá esperando. Tu entrega pra mim? Um de cada vez, e corre que esse sol não perdoa!',
        choices: [
          { t: 'Deixa comigo, Tia Cleusa!', tag: 'pos', fx: { respect: 2 }, action: 'startDeliveries', end: true },
          { t: 'Correr? De calça preta? ...Tá bom, eu vou.', fx: { popularity: 1 }, action: 'startDeliveries', end: true },
        ],
      },
      progresso: { who: 'cleusa', text: 'Vai, vai, vai! Picolé não espera ninguém, nem alemão!', end: true },
      reward: {
        who: 'cleusa',
        text: 'Tu é um anjo, alemão! A freguesia tá falando bem de ti. Escolhe um picolé de presente:',
        set: { cleusaRewarded: true },
        choices: [
          { t: 'Limão. O clássico.', fx: { respect: 2 }, next: 'limao' },
          { t: 'Coco queimado, por favor.', fx: { charisma: 2 }, next: 'coco' },
          { t: 'O do palhacinho, com granulado e brinde surpresa! 🤡', set: { kidChoice: true }, fx: { popularity: 1 }, next: 'palhaco' },
        ],
      },
      limao: { who: 'cleusa', text: 'Homem de bom gosto! Aqui, ó.', end: true },
      coco: { who: 'cleusa', text: 'Esse é o mais pedido! Tu tem paladar de gaúcho.', end: true },
      palhaco: { who: 'cleusa', text: 'Esse é o das crianças... mas quem sou eu pra julgar, né? Aqui, com brinde: um apitinho.', next: 'palhaco2' },
      palhaco2: { who: 'stein', text: 'Fiiiiiu! ...Melhor brinde da minha vida adulta.', end: true },
      depois: { who: 'cleusa', text: 'Obrigada de novo, alemão! Se precisar de picolé, é só gritar.', end: true },
    },
  },
  entrega: {
    start: (g) => (g.deliveryTarget() === g.talkingTo ? 'ok' : 'nada'),
    nodes: {
      ok: { who: (g) => g.talkingTo, text: (g) => g.deliveryLine(), action: 'deliver', end: true },
      nada: { who: (g) => g.talkingTo, text: 'Oi, moço! Tá um calor, né? Se tu vir a Tia Cleusa, manda ela passar aqui.', end: true },
    },
  },
  // --------------------------------------------------------------- RONALDÃO
  ronaldao: {
    start: (g) => {
      const f = F(g);
      const p = g.state.phase;
      if (f.rgLost && !f.rgRecovered && f.metRonaldao) return 'rg';
      if (p < 3) return 'cedo';
      if (!f.metRonaldao) return 'intro';
      if (p >= 4) {
        if (!f.cuiaQuest && !f.cuiaReturned) return 'cuia';
        if (f.cuiaQuest && !f.cuiaFound) return 'cuiaBusca';
        if (f.cuiaFound && !f.cuiaReturned) return 'cuiaVolta';
        if (p >= 5 && g.state.social.ronaldao >= 3) return 'convite';
        return 'depois';
      }
      return 'depois';
    },
    nodes: {
      cedo: { who: 'ronaldao', text: 'Agora não, alemão, tô de olho no mar. Bandeira vermelha hoje! Volta mais tarde que a gente conversa.', end: true },
      intro: {
        who: 'ronaldao',
        text: 'Opa. Ronaldão, salva-vidas do Posto 9. Um metro e noventa e cinco de pura vigilância. E tu é...?',
        set: { metRonaldao: true },
        choices: [
          { t: 'Stein. Um metro e cinquenta de puro carisma.', fx: { charisma: 4 }, soc: { ronaldao: 1 }, tag: 'pos', next: 'ia' },
          { t: 'Tu me passa umas dicas de segurança?', fx: { respect: 3 }, soc: { ronaldao: 1 }, tag: 'pos', next: 'ib' },
          { t: 'Bah, que grandão. Tu come o quê, poste?', fx: { popularity: 1, charisma: -1 }, next: 'ic' },
        ],
      },
      ia: { who: 'ronaldao', text: 'Hahaha! Gostei de ti. A gente junto dá uma média de 1,72. Média nacional, tchê!', next: 'iz' },
      ib: { who: 'ronaldao', text: 'Respeita a bandeira, não entra no mar depois do xis e passa protetor nesse nariz, que já tá vermelho.', next: 'iz' },
      ic: { who: 'ronaldao', text: 'Como chimarrão e salvo turista. E tu, come o quê? Vento?', next: 'iz' },
      iz: { who: 'ronaldao', text: 'Qualquer coisa, apita. Ou grita. Ou desmaia perto de mim, que eu te carrego.', end: true },
      rg: {
        who: 'stein',
        text: 'Ronaldão... por acaso tu não achou uma carteira boiando por aí?',
        next: 'rg2',
      },
      rg2: {
        who: 'ronaldao',
        text: 'Achei! Boiando que nem isopor. "Stein, 34 anos." Trinta e quatro?! Tu é bem conservado, hein, alemão.',
        set: { rgRecovered: true },
        fx: { respect: 1 },
        next: (g) => (g.state.phase >= 4 && !g.state.flags.cuiaQuest && !g.state.flags.cuiaReturned ? 'cuia' : null),
        end: true,
      },
      cuia: {
        who: 'ronaldao',
        text: 'Bah, alemão, que tragédia! O nordestão levou minha cuia! Era da minha vó. Tu me ajuda a procurar?',
        choices: [
          { t: 'Claro! Nenhuma cuia fica pra trás.', tag: 'pos', fx: { respect: 2 }, action: 'cuiaQuest', next: 'cuiaDica' },
          { t: 'Cuia? Aquele copinho de chá?', next: 'cuiaCha' },
        ],
      },
      cuiaCha: { who: 'ronaldao', text: 'COPINHO DE CHÁ?! ...Respira, Ronaldão. Tá, me ajuda mesmo assim.', action: 'cuiaQuest', next: 'cuiaDica' },
      cuiaDica: { who: 'ronaldao', text: 'O vento soprou pros lados da quadra de vôlei. Ela é marrom, redondinha, com uma bomba prateada.', end: true },
      cuiaBusca: { who: 'ronaldao', text: 'E aí, achou? O nordestão levou pros lados da quadra de vôlei!', end: true },
      cuiaVolta: {
        who: 'ronaldao',
        text: 'MINHA CUIA! Tu é um herói, alemão! Senta aí que eu vou cevar um chimarrão pra nós.',
        set: { cuiaReturned: true },
        soc: { ronaldao: 1 },
        action: 'cuiaReturned',
        next: 'roda',
      },
      roda: {
        who: 'ronaldao',
        text: 'Toma. Tu conhece as regras da roda, né?',
        choices: [
          { t: 'Tomo até roncar e devolvo sem mexer na bomba.', fx: { charisma: 4 }, soc: { ronaldao: 1 }, tag: 'pos', next: 'rodaBoa' },
          { t: 'Vou dar uma mexidinha na bomba pra misturar.', fx: { respect: -3 }, tag: 'neg', next: 'rodaRuim' },
          { t: 'Obrigado! Ah, e... obrigado de novo.', fx: { charisma: 1 }, next: 'rodaObrigado' },
        ],
      },
      rodaBoa: { who: 'ronaldao', text: 'Bah! Tu é mais gaúcho que muito gaúcho! O pôr do sol aqui do Posto 9 é o mais bonito da orla, sabia? ...Só comentando.', end: true },
      rodaRuim: { who: 'ronaldao', text: 'NÃO MEXE NA BOMBA! ...Tá. Tu tá aprendendo. Devagarinho.', end: true },
      rodaObrigado: { who: 'ronaldao', text: 'Ué, já tá satisfeito? "Obrigado" na roda quer dizer que tu não quer mais, alemão. Mas valeu a intenção.', end: true },
      convite: { who: 'ronaldao', text: 'Vai lá fazer tua Volta Final, alemão. Eu vou tá aqui na guarita... caso tu queira ver o pôr do sol.', end: true },
      depois: {
        who: 'ronaldao',
        text: (g) => ['Tudo tranquilo, alemão? Bebe água, hein!', 'O mar tá agitado hoje. Tu fica no rasinho, que pra ti o rasinho já é fundo.', 'Se precisar, tô aqui no Posto 9.'][g.state.phase % 3],
        end: true,
      },
    },
  },
  // ----------------------------------------------------------------- BIANCA
  bianca: {
    start: (g) => {
      const f = F(g);
      if (g.state.flags.voltaFinal) return 'p5';
      if (f.biancaDone) return 'depois';
      if (f.biancaMet) return 'offer';
      return 'intro';
    },
    nodes: {
      intro: {
        who: 'bianca',
        text: 'Oi, oi! Tô gravando pros meus stories. Tu é o alemão do HB20 com o som, né? Tá viralizando no grupo do condomínio!',
        set: { biancaMet: true },
        choices: [
          { t: 'Viralizando? Querida, eu sou o algoritmo.', req: { charisma: 50 }, fx: { charisma: 5 }, soc: { bianca: 1 }, tag: 'pos', next: 'b1' },
          { t: 'Posso aparecer no teu vídeo? Eu faço a dancinha.', fx: { charisma: 2 }, tag: 'pos', next: 'b2' },
          { t: 'Influencer? Na Alemanha a gente chama isso de desempregada.', fx: { charisma: -6, respect: -4 }, soc: { bianca: -1 }, tag: 'neg', next: 'b3' },
        ],
      },
      b1: { who: 'bianca', text: 'Hahaha, gostei! Mas pra entrar nos meus stories tem que passar no teste: dancinha no ritmo do teu som.', next: 'offer' },
      b2: { who: 'bianca', text: 'Tá, mas não é qualquer dancinha, hein. Tem que ser no ritmo do teu som.', next: 'offer' },
      b3: { who: 'bianca', text: '...Nossa. Vou te marcar como "red flag" no vídeo. Se quiser se redimir, tem que dançar MUITO bem.', next: 'offer' },
      offer: {
        who: 'bianca',
        text: 'Liga o som do HB20 (entre 3 e 7), chega perto dele e dança no ritmo. Topa?',
        choices: [
          { t: 'Bora! Conta até quatro. 💃', action: 'minigame:danca', end: true },
          { t: 'Agora não, tô recuperando o fôlego.', end: true },
        ],
      },
      semSom: { who: 'bianca', text: 'Sem som não tem dancinha, né, alemão? Liga o som do HB20 entre 3 e 7 e chega mais perto dele.', end: true },
      win: {
        who: 'bianca',
        text: 'MEU DEUS, ele dança! Gente, o alemão tem ritmo! Postado, com 3 emojis de fogo.',
        set: { biancaDone: true },
        soc: { bianca: 1 },
        fx: { charisma: 6, popularity: 8 },
        choices: [
          { t: 'Me marca lá: @steinemcapao.', soc: { bianca: 1 }, tag: 'pos', fx: { popularity: 2 }, next: 'fim' },
          { t: 'Pode postar meu lado bom. Os dois.', soc: { bianca: 1 }, tag: 'pos', fx: { charisma: 2 }, next: 'fim' },
          { t: 'Agora tu me deve um açaí.', fx: { charisma: -3 }, tag: 'neg', next: 'acai' },
        ],
      },
      lose: { who: 'bianca', text: 'Hmm... vou postar como "tentativa". Treina e volta, alemão!', end: true },
      fim: { who: 'bianca', text: 'Hahaha! Tá, tu ganhou um seguidor. Uma seguidora. Eu.', end: true },
      acai: { who: 'bianca', text: 'Eu te devo... um unfollow. Brincadeira. Talvez.', end: true },
      depois: { who: 'bianca', text: 'Teu vídeo já tem 12 mil views! O povo quer saber se tu é solteiro, hein.', end: true },
      p5: { who: 'bianca', text: 'Vou transmitir tua Volta Final ao vivo! Capricha no som, mas sem exagero, senão a Brigada aparece no meu live.', end: true },
    },
  },
  // ------------------------------------------------------------------ CAROL
  carol: {
    start: (g) => {
      const f = F(g);
      if (g.state.flags.voltaFinal) return 'p5';
      if (f.carolDone) return 'depois';
      if (f.carolMet) return 'offer';
      return 'intro';
    },
    nodes: {
      intro: {
        who: 'carol',
        text: 'E aí, alemão! Tá faltando um pra fechar o time. Tu joga vôlei?',
        set: { carolMet: true },
        choices: [
          { t: 'Jogo. Meu saque é conhecido como "o míssil de Hamburgo".', fx: { charisma: 3 }, soc: { carol: 1 }, tag: 'pos', next: 'offer' },
          { t: 'Não jogo bem, mas aprendo rápido. Me ensina?', req: { respect: 45 }, fx: { respect: 5 }, soc: { carol: 1 }, tag: 'pos', next: 'offer' },
          { t: 'Vôlei? Com essa altura? Só se for vôlei de mesa.', fx: { popularity: 2 }, next: 'mesa' },
        ],
      },
      mesa: { who: 'carol', text: 'Hahaha! Altura não é documento. Mostra esse saque e a gente vê.', next: 'offer' },
      offer: {
        who: 'carol',
        text: 'Saca 3 vezes. Se acertar 2 na zona verde, tu tá no time. (Dica: sol demais deixa a zona menor!)',
        choices: [
          { t: 'Bora! 🏐', action: 'minigame:saque', end: true },
          { t: 'Depois, tô me alongando.', end: true },
        ],
      },
      win: {
        who: 'carol',
        text: 'QUE SAQUE! Passou por cima da rede e quase acertou o Seu Gervásio! Tu tá no time!',
        set: { carolDone: true },
        soc: { carol: 1 },
        fx: { respect: 6, popularity: 6 },
        choices: [
          { t: 'Time bom é time unido. Valeu, Carol!', soc: { carol: 1 }, tag: 'pos', fx: { respect: 2 }, next: 'fim' },
          { t: 'Viu? Altura não é documento.', soc: { carol: 1 }, tag: 'pos', fx: { charisma: 2 }, next: 'fim' },
          { t: 'Agora eu quero ser o capitão.', fx: { respect: -3 }, tag: 'neg', next: 'capitao' },
        ],
      },
      lose: { who: 'carol', text: 'Foi na rede, alemão. Treina um pouquinho e volta! E bebe água, que no sol a mão treme.', end: true },
      fim: { who: 'carol', text: 'É isso aí! Amanhã às oito tem treino. Não te atrasa.', end: true },
      capitao: { who: 'carol', text: 'Capitão? Tu acabou de chegar! Vai ser gandula primeiro.', end: true },
      depois: { who: 'carol', text: 'Meu parceiro de saque! Bate aqui. ✋', end: true },
      p5: { who: 'carol', text: 'Vou estar na torcida da Volta Final! Capricha, alemão!', end: true },
    },
  },
  // ------------------------------------------------------------------ JÚLIA
  julia: {
    start: (g) => {
      const f = F(g);
      if (g.state.flags.voltaFinal) return 'p5';
      if (f.juliaDone) return 'depois';
      if (f.juliaMet) return 'offer';
      return 'intro';
    },
    nodes: {
      intro: {
        who: 'julia',
        text: 'Buenas! Tu é o alemão do som? Te aviso: aqui é território de prenda. Pra ganhar meu respeito tem que entender de cultura gaúcha.',
        set: { juliaMet: true },
        choices: [
          { t: 'Bah, tchê! Eu sou praticamente gaúcho. Só nasci no lugar errado.', fx: { charisma: 3 }, soc: { julia: 1 }, tag: 'pos', next: 'offer' },
          { t: 'Me ensina? Prometo nunca chamar bergamota de mexerica.', req: { charisma: 55 }, fx: { charisma: 5 }, soc: { julia: 1 }, tag: 'pos', next: 'offer' },
          { t: 'Cultura gaúcha é aquele chá de canudinho de metal, né?', fx: { respect: -3 }, tag: 'neg', next: 'cha' },
        ],
      },
      cha: { who: 'julia', text: 'CHÁ?! ...Tá. Vou te dar uma chance. Uma.', next: 'offer' },
      offer: {
        who: 'julia',
        text: 'Quiz rápido: 3 perguntas. Acertou 2, ganha meu respeito.',
        choices: [
          { t: 'Manda!', action: 'quizStart', next: 'q1' },
          { t: 'Deixa eu estudar antes.', end: true },
        ],
      },
      q1: {
        who: 'julia',
        text: 'Pergunta 1: numa roda de chimarrão, o que NÃO se faz?',
        choices: [
          { t: 'Mexer na bomba.', quiz: true, next: 'q2' },
          { t: 'Dizer "obrigado" quando não quer mais.', next: 'q2' },
          { t: 'Passar a cuia pra quem tá do lado.', next: 'q2' },
        ],
      },
      q2: {
        who: 'julia',
        text: 'Pergunta 2: qual dessas palavras é bem gaúcha?',
        choices: [
          { t: 'Mexerica.', next: 'q3' },
          { t: 'Bergamota.', quiz: true, next: 'q3' },
          { t: 'Tangerina.', next: 'q3' },
        ],
      },
      q3: {
        who: 'julia',
        text: 'Última: quando o gaúcho diz "capaz!", ele quer dizer...',
        choices: [
          { t: '"Ele é muito capaz."', next: 'res' },
          { t: '"Talvez amanhã."', next: 'res' },
          { t: '"De jeito nenhum!"', quiz: true, next: 'res' },
        ],
      },
      res: { who: 'julia', text: (g) => `Tu acertou ${g.quizScore} de 3...`, next: (g) => (g.quizScore >= 2 ? 'win' : 'lose') },
      win: {
        who: 'julia',
        text: 'Bah, tu sabe das coisas! Respeito conquistado, alemão.',
        set: { juliaDone: true },
        soc: { julia: 1 },
        fx: { respect: 6, charisma: 4 },
        action: 'challengeWin',
        choices: [
          { t: 'Um dia tu me leva num CTG?', soc: { julia: 1 }, tag: 'pos', fx: { charisma: 2 }, next: 'ctg' },
          { t: 'Já posso usar bombacha?', soc: { julia: 1 }, tag: 'pos', fx: { popularity: 2 }, next: 'bombacha' },
          { t: 'Fácil demais. Pergunta algo difícil.', fx: { respect: -2 }, tag: 'neg', next: 'facil' },
        ],
      },
      lose: { who: 'julia', text: 'Hmm... estuda mais um pouquinho e volta, tchê. Dica: pergunta pro Ronaldão.', action: 'challengeLose', end: true },
      ctg: { who: 'julia', text: 'Levo! Mas tu vai ter que aprender a dançar vanerão. De verdade, não no som do carro.', end: true },
      bombacha: { who: 'julia', text: 'Com essa altura vai ter que fazer a barra. Mas pode, pode.', end: true },
      facil: { who: 'julia', text: 'Quanto é 1 + 1 em gauchês? "Dois, tchê." Pronto, difícil.', end: true },
      depois: { who: 'julia', text: 'Buenas, alemão gaúcho! Quer um chimarrão? Sem mexer na bomba, hein.', end: true },
      p5: { who: 'julia', text: 'Boa Volta Final, tchê! Que o vento te leve... devagar.', end: true },
    },
  },
  // -------------------------------------------------------------- GERVÁSIO
  gervasio: {
    start: (g) => (F(g).umbrellaReturned ? 'depois' : F(g).umbrellaCaught ? 'volta' : F(g).umbrellaFlying ? 'socorro' : 'oi'),
    nodes: {
      oi: { who: 'gervasio', text: 'Que vento, hein? Esse nordestão um dia ainda leva meu guarda-sol embora.', end: true },
      socorro: { who: 'gervasio', text: 'MEU GUARDA-SOL! O vento levou! Pega, alemão, pega!', end: true },
      volta: {
        who: 'gervasio',
        text: 'Meu guarda-sol de estimação! Tu salvou ele! Esse aí tem 22 verões, é praticamente da família!',
        set: { umbrellaReturned: true },
        fx: { respect: 10, popularity: 4 },
        tag: 'pos',
        action: 'umbrellaReturned',
        end: true,
      },
      depois: { who: 'gervasio', text: 'Meu herói! Vou contar pra orla inteira que um alemão de 1,50 m segurou meu guarda-sol no braço!', end: true },
    },
  },
  // --------------------------------------------------------------- FACUNDO
  facundo: {
    start: (g) => (F(g).metFacundo ? 'depois' : 'a'),
    nodes: {
      a: {
        who: 'facundo',
        text: '¡Che, alemán! ¿Tenés música de acá? Venimos de Córdoba y nos dijeron que la playa es de chocolate.',
        set: { metFacundo: true },
        choices: [
          { t: 'Tenho polca alemã. Serve?', tag: 'pos', fx: { popularity: 2 }, next: 'polca' },
          { t: 'Aqui é Capão, hermano. Aqui é vanerão!', tag: 'pos', fx: { charisma: 2 }, next: 'vanera' },
          { t: 'Por que vocês não foram pra Santa Catarina?', fx: { popularity: 2 }, next: 'sc' },
        ],
      },
      polca: { who: 'facundo', text: '¡Polca! ¡Sí, sí! Ponela y traé a toda la playa. ¡Oktoberfest en Capão!', end: true },
      vanera: { who: 'facundo', text: '¿Vanerão? ¡No sé qué es, pero ya me gusta!', end: true },
      sc: { who: 'facundo', text: '¡Porque allá está todo lleno de gaúchos, che!', end: true },
      depois: { who: 'facundo', text: '¡Alemán! ¿Cuándo ponés la polca de nuevo?', end: true },
    },
  },
  // -------------------------------------------------------- AMBIENTES (fase 2)
  amb_corredor: amb('Correndo na ciclovia desde as seis! E tu, alemão, corre?', [
    ['Só quando a Brigada aparece.', { popularity: 2 }, 'Hahaha! Então tu deve ser rápido.'],
    ['Correr? Eu sou mais de desfilar.', { charisma: 2 }, 'E desfila bem, hein! Que estilo.'],
  ]),
  amb_milho: amb('Olha o milho verde! Quentinho, com manteiga! Vai um, alemão?', [
    ['Me vê um, por favor!', { popularity: 1, respect: 1 }, 'Aí sim! Milho de Capão é outro nível.'],
    ['Na Alemanha a gente come batata. Muita batata.', { popularity: 2 }, 'Batata é bom, mas milho na praia é tradição, tchê!'],
  ]),
  amb_turista: amb('Nossa, o mar aqui é sempre dessa cor?', [
    ['É chocolate. Capão é patrocinada por uma fábrica.', { popularity: 3 }, 'Hahaha! Vou contar isso pra minha mãe.'],
    ['É a areia que é tímida e se mistura.', { charisma: 2 }, 'Que poético! Tu é poeta, alemão?'],
  ]),
  amb_senhora: amb('Moço, tu não tá com calor nessa roupa toda preta?', [
    ['Preto emagrece. E eu já sou compacto.', { charisma: 3 }, 'Hahaha! Compacto e engraçado.'],
    ['Tô derretendo, mas com estilo.', { popularity: 2 }, 'Então derrete na sombra, meu filho.'],
  ]),
  amb_surfista: amb('E aí, mano! Tem onda hoje?', [
    ['A única onda aqui é o meu som.', { charisma: 2, popularity: 1 }, 'Aí sim, brother! Onda sonora!'],
    ['Tem sim: onda de calor.', { popularity: 1 }, 'Hahaha, essa é a que mais tem.'],
  ]),
  amb_pescador: amb('Shh! Tu vai espantar os peixe com esse som, alemão.', [
    ['Desculpa! Vou baixar um pouquinho.', { respect: 4 }, 'Valeu, rapaz. Educação vale mais que grave.'],
    ['Os peixes adoram grave, confia.', { respect: -2, popularity: 1 }, 'Adoram nada! Tão tudo em Tramandaí agora.', 'neg'],
  ]),
  amb_casal: amb('A gente tá debatendo: Capão ou Tramandaí?', [
    ['Capão. Óbvio. Eu tô aqui, né?', { charisma: 3 }, 'Ponto pra Capão!'],
    ['Xangri-lá, se eu tivesse dinheiro.', { popularity: 2 }, 'Hahaha! Sincero, pelo menos.'],
  ]),
  amb_estudante: amb('Tu é o cara do HB20 azul? Meu tio tem um igualzinho!', [
    ['Igualzinho não: o meu tem paredão.', { popularity: 3 }, 'Bah, verdade! O do meu tio só tem pendrive.'],
    ['Manda um abraço pro teu tio.', { respect: 2 }, 'Mando! Ele vai achar que eu tô inventando.'],
  ]),
};

function amb(text, options) {
  const nodes = {
    a: {
      who: 'banhista',
      text,
      choices: options.map(([t, fx, _r, tag], i) => ({ t, fx, tag: tag || 'pos', next: 'r' + i })),
    },
  };
  options.forEach(([, , reply], i) => (nodes['r' + i] = { who: 'banhista', text: reply, end: true }));
  return { start: 'a', nodes };
}

/** Dicas do Seu Arlindo / fofocas do Valdir: ajudam o jogador a entender os finais. */
export function buildHints(g) {
  const s = g.state;
  const h = [];
  if (s.phase <= 2) h.push('No meu tempo o som era rádio de pilha. Mas ó: volume no meio-termo, entre 4 e 6, agrada mais gente e não chama a Brigada.');
  if (s.sound.warnings >= 1) h.push(`Tu já levou ${s.sound.warnings} advertência(s). Na terceira, a Brigada te leva junto com o paredão. Quando a viatura aparecer, baixa o som que eles passam reto.`);
  if (s.phase === 3) h.push('Nesse sol, o melhor amigo do homem é o guarda-sol. E o coco do Valdir. E o mar, mas só no rasinho, que pra ti o rasinho já é fundo.');
  if (s.phase >= 2) h.push('Os pontos com o símbolo ♪ no mapa são onde a galera se junta. Para o HB20 lá, som entre 4 e 7, e espera o povo chegar.');
  if (s.phase >= 3) h.push('O Ronaldão parece durão, mas é manteiga derretida. Ajuda ele quando precisar, respeita a roda de chimarrão, e tu ganha um amigo... ou mais.');
  if (s.phase >= 3) h.push('A turma do quiosque — Bianca, Carol e Júlia — é exigente: carisma 70, respeito, popularidade alta, som bem dosado, quase nenhuma reclamação e NADA de desmaiar no sol. É difícil, mas não impossível.');
  h.push('Dizem que num verão desses um alemão foi confundido com criança aqui. Perdeu o documento no mar, desmaiou no sol e ainda pediu picolé do palhacinho. Coisa de doido.');
  h.push('Quem desmaia três vezes no sol não volta pra casa com história: volta com insolação.');
  if (s.stats.popularity < 30 && s.phase >= 3) h.push('Tá meio sumido, hein? Sem som, sem conversa, sem gente... assim tu volta pra Porto Alegre chorando.');
  return h;
}
