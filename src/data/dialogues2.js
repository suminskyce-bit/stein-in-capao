// Diálogos do elenco novo. Ações (action) disparam missões e compras em quests.js.

const F = (g) => g.state.flags;
const D = (g) => g.state.phase;
const pick = (g, arr) => arr[Math.floor((g.state.playTime * 7 + g.state.phase) % arr.length)];
const today = (g, k) => !!F(g)[`${k}_d${D(g)}`];

export const DIALOGUES2 = {
  // --------------------------------------------------------- ALEXANDER E GACKI (os perdidos da rodoviária)
  perdido: {
    start: 'a',
    nodes: {
      a: {
        who: 'alexander',
        text: (g) => pick(g, ['Ainda faltam umas horas pro ônibus de Alvorada. O Gacki já contou os azulejos duas vezes.', 'Capão é bonito, hein? Pena que não é Alvorada.', 'Se tu ver um ônibus escrito ALVORADA, grita.']),
        choices: [
          { t: 'Querem um coco enquanto esperam?', next: 'coco' },
          { t: 'Qualquer coisa me chamem no celular.', next: 'cel' },
          { t: 'Boa viagem, guris!', end: true },
        ],
      },
      coco: { who: 'gacki', text: 'Coco. Pra mim. Num banco de rodoviária. ...Tá, eu aceito. Mas não vou sorrir.', rel: { gacki: 2 }, end: true },
      cel: { who: 'alexander', text: 'Pode deixar! Se der ruim, tu é o primeiro que eu chamo. Do jeito que o Gacki é pé-frio...', rel: { alexander: 1 }, end: true },
    },
  },
  jv: {
    start: 'a',
    nodes: {
      a: { who: 'jv', text: (g) => pick(g, ['JNV na área: João, Navio e Vitor. Eu sou o V... de Vitor. Me chamam de JV.', 'Tu já remou no mar de Capão com bandeira amarela? Não? Então tu não conhece Capão.']), end: true },
    },
  },
  // --------------------------------------------------------------- CALOHENAN (loja roxa)
  calohenan: {
    start: 'a',
    nodes: {
      a: {
        who: 'atendente',
        text: (g) => g.wardrobe?.compliment() || pick(g, ['Bem-vindo à Calohenan! Tudo roxo, tudo estiloso. Bonés, óculos, correntes... e até roupinha pro teu chihuahua.', 'E aí, alemão! Chegou coleção nova. O roxo tá em alta no litoral.']),
        choices: [
          { t: '🛍️ Ver as roupas e acessórios', action: 'shop:calohenan', end: true },
          { t: '🪞 Usar o provador (trocar o que já comprei)', action: 'shop:provador', end: true },
          { t: 'Só tô olhando, valeu!', end: true },
        ],
      },
    },
  },
  // --------------------------------------------------------------- SUMINSKY
  suminsky: {
    start: (g) => (D(g) === 2 && !F(g).whiskyCaught ? 'cedo' : 'menu'),
    nodes: {
      cedo: { who: 'suminsky', text: 'Chega mais, alemão. Eu não mordo. O Whisky morde.', end: true },
      menu: {
        who: 'suminsky',
        text: (g) => pick(g, ['Stein. Como vai a vida de celebridade?', 'A Concolores está de olho em ti. No bom sentido. Por enquanto.', 'O timer continua parado em 20 segundos. Como eu gosto.']),
        choices: [
          { t: 'Tem algum serviço pra mim, chefe?', next: 'servico' },
          { t: 'Me conta da Luiza.', next: 'luiza' },
          { t: 'Como tá o Jhonny?', next: 'jhonny' },
          { t: 'Até mais, chefe.', end: true },
        ],
      },
      servico: { who: 'suminsky', text: (g) => (D(g) < 5 ? 'Paciência. Quando eu precisar, tu vai saber. Pelo celular. Eu sou CEO, não mando carta.' : 'O serviço de hoje já foi dado. E tu sabe qual é.'), end: true },
      luiza: { who: 'suminsky', text: 'A Luiza é a pessoa que me faz esquecer o timer. Um dia tu vai entender, alemão. Ou não. Tu namora um HB20.', fx: { charisma: 1 }, end: true },
      jhonny: { who: 'jhonny', text: '...', next: 'jhonny2' },
      jhonny2: { who: 'suminsky', text: 'O Jhonny é um poodle toy. A função dele na empresa é existir embaixo da minha mesa. E ele é excelente nisso.', end: true },
    },
  },
  recep: {
    start: 'a',
    nodes: {
      a: { who: 'recep', text: (g) => pick(g, ['Bem-vindo à Concolores! O elevador é ali no fundo. Andar dos devs ou sala do CEO.', 'O Sr. Suminsky gosta de pontualidade. E de cachorros. E de verde, vermelho e amarelo.', 'Se for no andar dos devs, cuidado com o Rabelinni.']), end: true },
    },
  },
  // -------------------------------------------------------------- DEVS
  lucas: {
    start: 'a',
    nodes: {
      a: {
        who: 'lucas',
        text: (g) => pick(g, ['De novo esse alemão de bolso?! Sai daqui, tampinha, tô em reunião com o meu código!', 'Ah não, o cara do HB20 barulhento. Teu som travou meu deploy, ô projeto de gente!', 'Quem deixou o anão de jardim subir? VAZA!', 'Stein, tu é o bug que eu não consigo corrigir. SOME!']),
        choices: [
          { t: 'Bah, que mau humor, Lucas...', fx: { respect: -1 }, end: true },
          { t: 'Tua mesa é a mais organizada do andar, hein!', next: 'b' },
        ],
      },
      b: { who: 'lucas', text: 'É ORGANIZADA PORQUE TU NÃO ENCOSTA NELA. Sai!', end: true },
    },
  },
  leandro: {
    start: 'a',
    nodes: {
      a: { who: 'leandro', text: '*continua digitando sem nem olhar pra ti*', choices: [{ t: 'Oi? Leandro? Alô?', next: 'b' }, { t: 'Deixa quieto.', end: true }] },
      b: { who: 'leandro', text: '*ajeita a franja tigelinha, coça o queixo e continua digitando*', next: 'c' },
      c: { who: 'stein', text: 'Nem um "oi". Esse aqui me ignora em 4K.', end: true },
    },
  },
  rabelinni: {
    start: 'a',
    nodes: {
      a: { who: 'rabelinni', text: 'Yo yo yo... quem tá pisando na minha pizza? É o alemão?', choices: [{ t: 'Oi, Rabelinni! Que cachos, hein.', next: 'b' }, { t: 'Desculpa, eu já tô indo.', end: true }] },
      b: { who: 'rabelinni', text: 'No meu andar, quem fala comigo leva um CONTRAGOLPE no flow! SAI DO MEU ANDAR!', action: 'rabelinniKick', end: true },
    },
  },
  // ------------------------------------------------------------ CIDADE
  renan: {
    start: (g) => (g.place?.id === 'boate' && !F(g).renanDealDone && !F(g).renanDealPending ? 'festa' : 'rua'),
    nodes: {
      rua: { who: 'renan', text: (g) => pick(g, ['Fala, alemão! Hoje à noite tem festa na Laje do Capão, 22h. O Renan aqui conhece todo mundo.', 'Essas espinhas? É charme, irmão. A mulherada ama.', 'Se precisar de qualquer coisa — QUALQUER coisa — fala com o Renan.']), end: true },
      festa: {
        who: 'renan',
        text: 'Alemãozinho! Olha, eu conheço todas as gurias dessa festa. Me dá R$ 100 e eu te arrumo a mais linda da Laje. Palavra de Renan.',
        choices: [
          { t: '💸 Fechado (R$ 100). Confio em ti... eu acho.', action: 'renanDeal', end: true, if: (g) => g.state.money >= 100 },
          { t: 'Palavra de Renan vale quanto?', next: 'vale' },
          { t: 'Não, valeu. Eu me viro sozinho.', fx: { respect: 2 }, end: true },
        ],
      },
      vale: { who: 'renan', text: 'Metade das vezes, tudo. A outra metade... é melhor tu não saber. 50% é muito, alemão!', end: true },
    },
  },
  mulher: {
    start: (g) => (today(g, 'flirt_' + g.talkingTo) ? 'ja' : 'a'),
    nodes: {
      ja: { who: (g) => g.talkingTo, text: (g) => pick(g, ['Já falamos hoje, alemão 😊 Mas tu é insistente, hein.', 'Bah, de novo? Vai lá curtir que depois a gente se vê.', 'Te vejo na festa, quem sabe 😉']), end: true },
      a: {
        who: (g) => g.talkingTo,
        text: (g) => (g.place?.id === 'boate' ? 'Oi! Tu é o alemão do HB20, né? A festa tá boa?' : pick(g, ['Oi... tu que é o famoso Stein?', 'Bah, que calor. E tu de preto?', 'Ah, tu de novo! Oi 😊'])),
        choices: [
          { t: '🍹 Te pago um drinque? (R$ 15)', if: (g) => g.place?.id === 'boate' && g.state.money >= 15, action: 'drink', next: 'drink' },
          { t: '"Tu não é a Alemanha, mas eu me sinto em casa contigo." 😏', req: { charisma: 40 }, next: 'boa', tag: 'pos' },
          { t: '"Eu tenho 1,50 m, mas meu som tem 5000 W."', next: 'meh' },
          { t: 'Quer conhecer o Whisky? 🐶', if: (g) => g.whiskyWith, next: 'dog', tag: 'pos' },
          { t: 'Nada não, só passando. Tchau!', end: true },
        ],
      },
      drink: { who: (g) => g.talkingTo, text: 'Opa, gentil! Saúde, alemão 🍹', action: 'flirtGood', end: true },
      boa: { who: (g) => g.talkingTo, text: 'Hahaha, essa foi boa! Tu é engraçado. Me chama depois 😉', action: 'flirtGood', end: true },
      meh: { who: (g) => g.talkingTo, text: (g) => (g.state.stats.charisma > 55 ? 'Hahaha, que confiança! Gostei.' : 'Ah... que bom pra ti e pro teu som.'), action: 'flirtMeh', end: true },
      dog: { who: (g) => g.talkingTo, text: 'AI QUE COISA MAIS LINDA! O dono é fofo também 🥰', action: 'flirtGood', end: true },
    },
  },
  giovani: {
    start: 'a',
    nodes: {
      a: { who: 'giovani', text: (g) => (F(g).endGD === 'giovani' ? 'Meu parceiro! Qualquer camisa que tu quiser, é por conta da casa.' : 'Tá olhando o quê? Isso aqui é um beco, não é ponto turístico.'), end: true },
    },
  },
  derick: {
    start: (g) => (F(g).brownieQuest === 'active' ? 'ativo' : !F(g).brownieDone && D(g) >= 3 ? 'oferta' : 'a'),
    nodes: {
      a: { who: 'derick', text: (g) => pick(g, ['Jack Brownies! O brownie mais polêmico do litoral. Opa, quer dizer... mais GOSTOSO.', 'Eu sou o Derick, mas pode me chamar de Jack Brownie. É marketing.', 'Tu e eu, Stein, a mesma altura, o mesmo charme. Os goblins do litoral!']), end: true },
      oferta: {
        who: 'derick',
        text: 'Alemão! Tu tem carro e tu tem fama. Meus entregadores sumiram. Me ajuda a entregar 3 caixas de brownie pela cidade? Pago R$ 90. E cada entrega tem... emoção.',
        choices: [
          { t: '🍫 Bora! Me passa as caixas.', action: 'quest:brownie', end: true },
          { t: 'Depois, Derick.', end: true },
        ],
      },
      ativo: { who: 'derick', text: 'As caixas não se entregam sozinhas, alemão! Segue a estrela!', end: true },
    },
  },
  caletti: {
    start: (g) => (F(g).calettiDone ? 'depois' : D(g) >= 4 ? 'pedido' : 'a'),
    nodes: {
      a: { who: 'caletti', text: '...', end: true },
      pedido: {
        who: 'caletti',
        text: 'Stein... eu não durmo há dois dias. A Kelly anda saindo "pra caminhar" toda tarde, toda arrumada. Me ajuda a seguir ela? Sem ela perceber.',
        choices: [
          { t: '🕵️ Conta comigo, Caletti. Operação Kelly.', action: 'quest:caletti', end: true },
          { t: 'Isso não é da minha conta...', fx: { charisma: -1 }, end: true },
        ],
      },
      depois: { who: 'caletti', text: (g) => (F(g).calettiCarSold ? 'Valeu pela ajuda, Stein. Os R$ 300 do carro já foram embora. Igual a Kelly.' : 'Tô tentando seguir em frente. Com franja nova.'), end: true },
    },
  },
  cesar: {
    start: (g) => (F(g).kombiDone ? 'depois' : F(g).cesarQuest === 'active' ? 'ativo' : 'oferta'),
    nodes: {
      oferta: {
        who: 'cesar',
        text: 'Guten Tag! Hehe, sei falar alemão também. Rapaz, eu e o Alisson vendemos detergente nessa Kombi. Vende 3 frascos pra mim pela orla e eu te empresto a Kombi por DOIS DIAS. Com caixa de som no teto!',
        choices: [
          { t: '🧴 Negócio fechado, Seu César!', action: 'quest:cesar', end: true },
          { t: 'Detergente? Na praia?', next: 'b' },
        ],
      },
      b: { who: 'cesar', text: 'É ação COMERCIAL, rapaz. Propaganda autorizada. Com a Kombi tu pode botar o som no talo que a Brigada não te prende. Tá no contrato.', end: true },
      ativo: { who: 'cesar', text: 'Vai lá, rapaz! Chega nos banhistas e oferece [E]. Sorriso no rosto!', end: true },
      depois: { who: 'cesar', text: (g) => ((g.state.flags.kombiUntil || 0) >= D(g) ? 'Cuida bem da minha Kombi, hein! E aumenta esse som!' : 'Obrigado pela força, rapaz. A Kombi já voltou pra casa.'), end: true },
    },
  },
  alisson: {
    start: 'a',
    nodes: {
      a: { who: 'alisson', text: (g) => pick(g, ['Detergente concentrado, rende mais que o teu som, alemão!', 'O César é o cérebro. Eu sou os músculos. E a careca.', 'Se precisar de qualquer coisa — carro, peça, detergente — fala comigo.']), end: true },
    },
  },
  sesso: {
    start: 'a',
    nodes: { a: { who: 'sesso', text: 'Tá olhando o quê? Nunca viu magro, não?', end: true } },
  },
  felipe: {
    start: (g) => (F(g).felipeDone ? 'monstro' : 'menu'),
    nodes: {
      menu: {
        who: 'felipe',
        text: (g) => `Bora treinar, alemão! Hoje tu ainda pode: ${['supino', 'esteira', 'halteres'].filter((k) => !today(g, 'gym_' + k)).join(', ') || 'NADA, já treinou tudo! Descansa o músculo'}. Teu físico tá em ${Math.round(g.state.stats.physique)}/70 pra virar MONSTRO.`,
        choices: [
          { t: '🏋️ Supino (força)', if: (g) => !today(g, 'gym_supino'), action: 'gym:supino', end: true },
          { t: '🏃 Esteira (condicionamento)', if: (g) => !today(g, 'gym_esteira'), action: 'gym:esteira', end: true },
          { t: '💪 Halteres (força)', if: (g) => !today(g, 'gym_halteres'), action: 'gym:halteres', end: true },
          { t: 'Tu tá gordinho mas é forte, hein Felipe?', next: 'gordo' },
          { t: 'Hoje não, Felipão.', end: true },
        ],
      },
      gordo: { who: 'felipe', text: 'Gordinho é o apelido, FORTE é o sobrenome. Felipe Forte. Tá no RG. Quase.', end: true },
      monstro: { who: 'felipe', text: 'OLHA O SHAPE DESSE ALEMÃO! Tu é o aluno mais dedicado que eu já tive! Ainda dá pra treinar mais, se quiser.', choices: [{ t: 'Treinar mais 💪', next: 'menu2' }, { t: 'Valeu, Felipão!', end: true }] },
      menu2: { who: 'felipe', text: 'Escolhe!', choices: [{ t: 'Supino', if: (g) => !today(g, 'gym_supino'), action: 'gym:supino', end: true }, { t: 'Esteira', if: (g) => !today(g, 'gym_esteira'), action: 'gym:esteira', end: true }, { t: 'Halteres', if: (g) => !today(g, 'gym_halteres'), action: 'gym:halteres', end: true }, { t: 'Depois.', end: true }] },
    },
  },
  pereira: {
    start: (g) => (F(g).pereiraDone ? 'depois' : 'oferta'),
    nodes: {
      oferta: {
        who: 'pereira',
        text: 'Ô alemão! Tu nada ou só boia? Respeito no mar se conquista na água. Passa pelas 8 argolas em 80 segundos. Nas DOURADAS, aperta [Espaço] pra fazer a manobra do golfinho!',
        choices: [
          { t: '🏊 Bora! Água no peito e fé.', action: 'quest:pereira', end: true },
          { t: 'Eu afundo rápido, Pereira. Sou denso.', next: 'b' },
        ],
      },
      b: { who: 'pereira', text: 'Denso é o teu som. Volta quando tiver coragem!', end: true },
      depois: { who: 'pereira', text: 'Meu golfinho alemão! Respeito total no Posto 8.', choices: [{ t: 'Quero nadar de novo!', action: 'quest:pereira', end: true }, { t: 'Valeu, treinador!', end: true }] },
    },
  },
  luiz: {
    start: (g) => (F(g).luizDone ? 'depois' : F(g).boinaFound ? 'devolve' : F(g).boinaQuest ? 'procurando' : 'oferta'),
    nodes: {
      oferta: {
        who: 'luiz',
        text: 'Bah, tchê... perdi minha boina. Era do meu avô! Sem ela eu não toco nada, fico sem inspiração. Acho que o vento levou lá pra perto da guarita do Posto 7...',
        choices: [{ t: '🧢 Eu acho tua boina, Luiz!', action: 'quest:luiz', end: true }, { t: 'Toca sem boina mesmo, Luiz.', next: 'sem' }],
      },
      sem: { who: 'luiz', text: 'Sem boina?! Tu tocaria sem o teu HB20? Pois é.', end: true },
      procurando: { who: 'luiz', text: 'Achou minha boina? Perto da guarita do Posto 7, na areia, pro norte...', end: true },
      devolve: {
        who: 'luiz',
        text: 'A MINHA BOINA! Tu é um anjo de 1,50, tchê! Toma R$ 60. Sabe que quando ela sumiu eu fiz até uma música? "Boina de Matheus Luiz". Bora tocar e cantar juntos? Eu puxo, tu vai no ritmo e no refrão!',
        action: 'luizReward',
        choices: [{ t: '🎸 Bora tocar!', action: 'quest:guitar', end: true }, { t: 'Depois a gente toca.', end: true }],
      },
      depois: { who: 'luiz', text: 'Quando quiser cantar "Boina de Matheus Luiz" de novo, é só chegar, parceiro!', choices: [{ t: '🎸 Tocar "Boina" com o Luiz', action: 'quest:guitar', end: true }, { t: 'Valeu, Luiz!', end: true }] },
    },
  },
  tonho: {
    start: 'a',
    nodes: {
      a: {
        who: 'tonho',
        text: (g) => (F(g).forno1 ? 'O garoto-propaganda! Tu é a cara da Forno Pizzas! Pizza por conta?' : 'Bem-vindo à Forno Pizzas! Massa de respeito, forno a lenha, desde 1998.'),
        choices: [
          { t: '🍕 Uma fatia (R$ 15)', if: (g) => g.state.money >= 15, action: 'buy:pizza', end: true },
          { t: 'Vocês fazem publi?', next: 'publi' },
          { t: 'Só olhando, Seu Tonho.', end: true },
        ],
      },
      publi: { who: 'tonho', text: 'Fazemos! Te mando as propostas pelo celular. Algumas são... ousadas.', end: true },
    },
  },
  iston: {
    start: 'a',
    nodes: {
      a: {
        who: 'iston',
        text: (g) => (today(g, 'corte') ? 'Já te dei um tapa no visual hoje, campeão. Amanhã tem mais!' : 'Bem-vindo à Barbearia Iston! Cabelo alemão liso é o mais fácil de alinhar. Um corte? R$ 40. Sai daqui com mais carisma, garantido.'),
        choices: [
          { t: '💈 Corta! (R$ 40, +carisma)', if: (g) => !today(g, 'corte') && g.state.money >= 40, action: 'buy:haircut', end: true },
          { t: 'O cabelo liso tá perfeito, obrigado.', end: true },
        ],
      },
    },
  },
  morcego: {
    start: 'a',
    nodes: {
      a: { who: 'morcego', text: (g) => (F(g).escapeWon ? 'O garoto Erik... escapou. Poucos escapam. A casa lembra.' : 'Bem-vindo... à Casa do Medo. Só entra quem tem coragem.'), end: true },
    },
  },
};
