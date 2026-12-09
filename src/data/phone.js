// Mensagens do celular do Stein. Cada mensagem chega num dia (e/ou quando uma condição vale) e
// pode ter respostas com consequências: atributos, dinheiro, relacionamento, flags e missões.
// at: 'day' (durante o dia) ou 'night' (chega no Dia da Conquista, na pausa entre os dias).

export const CONTACTS = {
  suminsky: { name: 'Eduardo Suminsky', emoji: '💼' },
  erik: { name: 'Erik', emoji: '🧢' },
  mutti: { name: 'Mutti (mãe)', emoji: '👩‍🍳' },
  renan: { name: 'Renan', emoji: '😏' },
  tonho: { name: 'Forno Pizzas', emoji: '🍕' },
  pereira: { name: 'Treinador Pereira', emoji: '🏊' },
  felipe: { name: 'Felipe', emoji: '🏋️' },
  caletti: { name: 'Caletti', emoji: '🖤' },
  cesar: { name: 'César Detergentes', emoji: '🧴' },
  derick: { name: 'Derick (Jack Brownies)', emoji: '🍫' },
  giovani: { name: 'Giovani', emoji: '👕' },
  luana: { name: 'Luana', emoji: '💃' },
  duda: { name: 'Duda', emoji: '🍹' },
  manu: { name: 'Manu', emoji: '🌺' },
  bianca: { name: 'Bianca', emoji: '📱' },
  ronaldao: { name: 'Ronaldão', emoji: '🛟' },
  alexander: { name: 'Alexander (perdido)', emoji: '🎒' },
  gacki: { name: 'Gacki', emoji: '😒' },
  jv: { name: 'JV (JNV)', emoji: '🚣' },
  holfaker: { name: 'Holfaker', emoji: '🥊' },
  luiz: { name: 'Luiz (Boina)', emoji: '🎸' },
  desconhecido: { name: 'Número desconhecido', emoji: '❓' },
};

const F = (s) => s.flags;

export const MESSAGES = [
  // ------------------------------------------------------------------ dia 1
  { id: 'mutti1', from: 'mutti', day: 1, at: 'day', when: (s) => s.clock.hour > 10.5, text: 'Steinzinho, passou protetor? Não vai voltar torrado igual o ano passado. E não liga o som alto que dá multa!!', replies: [{ t: 'Passei, Mutti ❤️', fx: { charisma: 1 } }, { t: 'Para, mãe 🙄 tô de boa', fx: { respect: 1 } }] },
  { id: 'renan1', from: 'renan', day: 1, at: 'day', when: (s) => s.clock.hour > 17, text: 'E aí alemão! Sou o Renan, todo mundo me conhece. Hoje tem festa na Laje do Capão, 22h. Cola que eu te apresento as gurias 😏', invite: { title: 'Festa na Laje do Capão', when: '22h às 2h', place: 'boate' }, replies: [{ t: 'Tô dentro 🔥', rel: { renan: 2 }, set: { partyInvite: true } }, { t: 'Vou pensar...', rel: { renan: 0 } }] },
  {
    id: 'sum1', from: 'suminsky', day: 1, at: 'night',
    text: 'Boa noite, Stein. Aqui é o Eduardo Suminsky, CEO da Concolores. A cidade inteira está falando de um alemão com um HB20 que treme vidro. Quero te conhecer amanhã de manhã, no prédio da Concolores (o das faixas verde, vermelha e amarela). Não se atrase.',
    replies: [
      { t: 'Tô lá, chefe! 🫡', rel: { suminsky: 3 }, fx: { respect: 2 }, set: { sumPolite: true } },
      { t: 'Quanto paga?', rel: { suminsky: 1 }, set: { sumMoney: true } },
      { t: 'Quem te deu meu número?', rel: { suminsky: -2 }, fx: { respect: -1 } },
    ],
  },
  // ------------------------------------------------------------------ dia 2
  { id: 'luana1', from: 'luana', day: 2, at: 'day', when: (s) => (s.rel.luana || 0) >= 2, text: 'Oi alemão 😊 tu dança bem pra alguém de 1,50. Vai na festa hoje?', replies: [{ t: 'Só se tu for 😎', rel: { luana: 3 }, req: { charisma: 35 } }, { t: 'Vou levar o Whisky!', rel: { luana: 1 } }, { t: 'Não sei dançar, aquilo foi um espasmo', rel: { luana: 2 }, fx: { popularity: 1 } }] },
  {
    id: 'forno1', from: 'tonho', day: 2, at: 'night',
    text: 'Fala, alemão famoso! Aqui é o Tonho da Forno Pizzas. Te pago R$ 80 pra tu fazer uma publi: foto tua mordendo uma pizza com o slogan "O ALEMÃO APROVA: A MASSA É DE RESPEITO". Vai virar OUTDOOR. Topa?',
    replies: [
      { t: 'Fechado! Manda o PIX 💸', money: 80, fx: { respect: -2, popularity: 2 }, set: { forno1: true }, rel: { tonho: 3 } },
      { t: 'Minha imagem não tá à venda.', fx: { respect: 2 }, rel: { tonho: -1 } },
    ],
  },
  {
    id: 'erik1', from: 'erik', day: 2, at: 'night',
    text: 'BAH ALEMÃO chego amanhã de manhã! Já tenho uma aposta pra nós: a Casa do Medo, o escape room mais assustador do litoral. Quem sair primeiro paga o xis. Tu entra?',
    replies: [
      { t: 'Eu?? Nem morto. Nem vivo.', set: { steinAfraid: true }, rel: { erik: 1 } },
      { t: 'Claro que entro... (não entro)', set: { steinAfraid: true, steinLied: true }, rel: { erik: 2 } },
    ],
  },
  // ------------------------------------------------------------------ dia 3
  { id: 'pereira1', from: 'pereira', day: 3, at: 'day', when: (s) => s.clock.hour > 9, text: 'Alemão, te vi boiando no mar que nem uma rolha. Sou o Pereira, treinador de natação do Posto 8. Se quiser respeito no mar, me procura na beira da água.', replies: [{ t: 'Bora treinar! 🏊', rel: { pereira: 2 }, set: { pereiraInvite: true } }, { t: 'Eu boio com estilo.', rel: { pereira: 0 } }] },
  { id: 'felipe1', from: 'felipe', day: 3, at: 'day', when: (s) => s.clock.hour > 12, text: 'Opa, aqui é o Felipe da Academia. Tu é o alemão do HB20? Primeira semana é por conta da casa. Mas tem que treinar DE VERDADE, hein!', replies: [{ t: 'Vou ficar monstro 💪', rel: { felipe: 2 }, set: { felipeInvite: true } }, { t: 'Eu já nasci definido.', rel: { felipe: 1 }, fx: { popularity: 1 } }] },
  {
    id: 'forno2', from: 'tonho', day: 3, at: 'night', when: (s) => !!s.flags.forno1,
    text: 'O outdoor bombou!! 😂 Campanha nova: tu de bigode falso dançando em cima de uma pizza gigante. R$ 130. Vai ser o assunto do verão.',
    replies: [
      { t: 'Bigode falso? ...Pelo dobro do queijo, topo.', money: 130, fx: { respect: -4, popularity: 4 }, set: { forno2: true }, rel: { tonho: 3 } },
      { t: 'Chega de vergonha, Tonho.', fx: { respect: 2 } },
    ],
  },
  // ------------------------------------------------------------------ dia 4
  { id: 'caletti1', from: 'caletti', day: 4, at: 'day', when: (s) => s.clock.hour > 9, text: 'Stein... preciso de ajuda. Acho que a Kelly tá me traindo. Tu tem carro e cara de quem não chama atenção (mentira, chama MUITA). Me acha no calçadão perto da Laje.', replies: [{ t: 'Conta comigo, irmão 🖤', rel: { caletti: 3 }, set: { calettiAsked: true } }, { t: 'Detetive particular cobra, hein', rel: { caletti: 1 }, set: { calettiAsked: true } }] },
  { id: 'cesar1', from: 'cesar', day: 4, at: 'day', when: (s) => s.clock.hour > 10, text: 'Bom dia, rapaz. Aqui é o César, da Kombi dos Detergentes, lá no estacionamento da orla norte. O Alisson disse que tu vende até gelo pra pinguim. Tenho uma proposta comercial.', replies: [{ t: 'Negócio é comigo!', rel: { cesar: 2 }, set: { cesarAsked: true } }, { t: 'Detergente? Sério?', rel: { cesar: 0 }, set: { cesarAsked: true } }] },
  {
    id: 'forno3', from: 'tonho', day: 4, at: 'night', when: (s) => !!s.flags.forno2,
    text: 'ÚLTIMA campanha, prometo: "STEIN COME FORNO E RECOMENDA PRA SUA AVÓ", com tu de fralda. R$ 200.',
    replies: [
      { t: 'De fralda NÃO. ...R$ 200 mesmo?', money: 200, fx: { respect: -6, popularity: 5 }, set: { forno3: true } },
      { t: 'Tonho, eu tenho limites.', fx: { respect: 3 } },
    ],
  },
  // ------------------------------------------------------------------ dia 5
  { id: 'sum5', from: 'suminsky', day: 5, at: 'day', text: 'Stein. Tenho um serviço discreto: levar uma camisa do Aimoré pro Giovani, no Beco da Concolores (ao lado do prédio). Passa aqui pegar. Pago R$ 500.', replies: [{ t: 'Discreto é meu sobrenome.', rel: { suminsky: 1 } }, { t: 'Camisa do Aimoré? Que mistério...', rel: { suminsky: 0 } }] },
  { id: 'derick5', from: 'derick', day: 5, at: 'day', when: (s) => !!s.flags.metGiovani, text: 'Fiquei sabendo que tu tá de papinho com o Giovani. Passa na Jack Brownies. Tenho uma proposta melhor. E traz fome.', replies: [{ t: 'Tô indo.', rel: { derick: 1 } }, { t: 'Tua proposta tem brownie "especial"?', rel: { derick: -1 } }] },
  // ------------------------------------------------------------------ dia 6
  { id: 'caletti6', from: 'caletti', day: 6, at: 'day', when: (s) => s.clock.hour > 9, text: 'STEIN SOCORRO o Alisson e o Sesso tão atrás de mim por causa daquele carro!!! tô escondido perto da Kombi do César, orla norte. VEM LOGO', replies: [{ t: 'Tô indo, segura aí!', rel: { caletti: 2 } }, { t: 'Quem mandou vender carro por R$ 300...', rel: { caletti: -1 } }] },
  { id: 'erik6', from: 'erik', day: 6, at: 'day', when: (s) => s.clock.hour > 9.5, text: 'Tô contigo nessa, irmão. Se der ruim a gente corre. Se der MUITO ruim, o Whisky late.', replies: [{ t: '❤️', rel: { erik: 2 } }] },
  // ------------------------------------------------- relacionamentos (qualquer dia)
  { id: 'duda1', from: 'duda', day: 2, at: 'night', when: (s) => (s.rel.duda || 0) >= 3, text: 'Ontem foi divertido 🍹 tu pagou a bebida e ainda contou piada de alemão. Repete?', replies: [{ t: 'Repito tudo, até a piada ruim', rel: { duda: 3 } }, { t: 'Só se for no Ceboly 🍝', rel: { duda: 4 }, req: { charisma: 45 } }] },
  { id: 'manu1', from: 'manu', day: 3, at: 'night', when: (s) => (s.rel.manu || 0) >= 3, text: 'Alemão, tu é engraçado. Bobo, mas engraçado 🌺', replies: [{ t: 'Bobo e engraçado é meu combo', rel: { manu: 3 } }, { t: 'Engraçado e ALTO, né', rel: { manu: 1 } }] },
  { id: 'luana2', from: 'luana', day: 4, at: 'night', when: (s) => (s.rel.luana || 0) >= 5, text: 'Tava pensando em ti 🙈 amanhã tem pôr do sol bonito no letreiro...', replies: [{ t: 'Eu levo o coco 🥥', rel: { luana: 4 } }, { t: 'Vou estar ocupado salvando Capão.', rel: { luana: -1 } }] },
  { id: 'ronaldao1', from: 'ronaldao', day: 4, at: 'night', when: (s) => (s.social.ronaldao || 0) >= 2, text: 'Tchê, a cuia tá cevada. Amanhã às sete? 🧉', replies: [{ t: 'Às sete em ponto 🧉', rel: { ronaldao: 3 } }, { t: 'Às sete eu tô dormindo, Ronaldão', rel: { ronaldao: 0 } }] },
  { id: 'renan4', from: 'renan', day: 4, at: 'night', text: 'Alemão, tenho um esquema pra ti. Hoje na Laje. Confia no pai 😏', replies: [{ t: 'Confio (não confio)', rel: { renan: 1 } }] },
  { id: 'desc5', from: 'desconhecido', day: 5, at: 'night', text: '"Quem vigia o vigia?" — 🍫', replies: [{ t: '???', set: { creepy: true } }] },
];

/** Manchetes da Gazeta do Litoral (geradas a partir do que aconteceu). */
export function headlines(s) {
  const f = s.flags;
  const c = s.counters;
  const out = [];
  const add = (day, t, sub) => out.push({ day, t, sub });
  add(1, 'Alemão de 1,50 m chega a Capão com HB20 "que treme os vidros"', 'Testemunhas dizem que o grave foi ouvido em Xangri-Lá.');
  if (s.phase >= 2) add(2, 'CEO da Concolores procura "o alemão do som"', 'Eduardo Suminsky quer saber quem está movimentando a cidade.');
  if (f.whiskyAdopted) add(2, 'Cachorro do CEO é visto passeando com alemão', '"É o cachorro do alemão... então ele é amigo do CEO?", pergunta a orla.');
  if (f.whiskyCaught && !f.whiskyAdopted) add(2, 'Chihuahua foge da Concolores e é resgatado por baixinho de preto', 'O CEO agradeceu e pagou a recompensa.');
  if (c.runover) add(s.phase, `${c.runover} banhista(s) "atropelado(s) por HB20 azul"`, 'Todos passam bem e saíram correndo, segundo a Brigada.');
  if (c.punches) add(s.phase, 'Brigas na Beira-Mar: "foi um alemão baixinho", dizem vítimas', 'A Brigada promete reforço no calçadão.');
  if (c.arrests) add(s.phase, `Alemão preso ${c.arrests}x paga fiança de R$ 50 e sai sorrindo`, '"Na Alemanha a cadeia é mais organizada", disse.');
  if (c.hides) add(s.phase, 'HB20 azul some em beco e Brigada fica "no vácuo"', 'Viatura passou reto. Duas vezes.');
  if (f.forno1) add(2, 'Outdoor do "alemão da pizza" vira meme no litoral', '"A massa é de respeito", diz o anúncio. A população discorda.');
  if (f.forno2) add(3, 'Alemão de bigode falso dança em pizza gigante', 'Forno Pizzas bate recorde de vendas.');
  if (f.forno3) add(4, 'Outdoor de fralda causa engarrafamento na Paraguassú', '"Constrangedor e hipnotizante", resumiu um motorista.');
  if (f.erikArrived) add(3, 'Erik chega a Capão e já aposta com o amigo', 'O alvo: a temida Casa do Medo.');
  if (f.escapeWon) add(3, 'Erik vence a Casa do Medo; Stein assiste do lado de fora', 'O alemão alega que "estava cuidando do carro".');
  if (f.escapeLost) add(3, 'Grito de Erik é ouvido do outro lado da Paraguassú', 'A Casa do Medo continua invicta.');
  if (f.pereiraDone) add(s.phase, 'Treinador Pereira elogia "alemão golfinho"', 'Stein atravessou todas as argolas do Posto 8.');
  if (f.felipeDone) add(s.phase, 'Academia do Felipe tem novo "monstro" de 1,50 m', '"O shape dele assusta", disse o Felipe.');
  if (f.luizDone) add(s.phase, 'Dupla improvável: Luiz Gaudério e o alemão tocam na orla', 'O chapéu (a boina!) voltou pra cabeça certa.');
  if (f.brownieDone) add(s.phase, 'Entregas da Jack Brownies chegam a todos os cantos de Capão', 'O entregador era "um alemão com cachorro no ombro".');
  if (f.kombiDone) add(s.phase, 'Kombi dos detergentes vira trio elétrico na orla', 'Ação comercial autorizada: a Brigada só assistiu.');
  if (f.calettiCarSold) add(s.phase, 'Carro de Caletti é vendido por R$ 300 e some', 'O comprador seria "um careca de amarelo".');
  if (f.endGD === 'giovani') add(5, 'Giovani domina o comércio de camisas do litoral', 'A Jack Brownies fecha as portas "por tempo indeterminado".');
  if (f.endGD === 'derick') add(5, 'Derick assume o "mercado paralelo" de camisas', 'Giovani foi visto saindo de Capão de madrugada.');
  if (f.endGD === 'policia') add(5, 'Brigada prende Giovani e Derick após "surra pedagógica"', 'Um alemão entregou os dois na delegacia. Capão agradece.');
  if (f.monsterSeen) add(6, 'CRIATURA GIGANTE É VISTA NA ORLA NORTE', 'Especialistas suspeitam de "um chihuahua muito bravo".');
  if (f.walletLost) add(s.phase, 'Alemão acorda sem carteira e jura que lutou com "um Renan gigante"', 'A Brigada registrou como "pesadelo".');
  if (f.underwear) add(s.phase, 'Homem é encontrado de cueca dentro de HB20 azul', 'Ele pediu pra não ser fotografado. Foi fotografado.');
  return out.reverse();
}
