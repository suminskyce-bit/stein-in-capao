# ROADMAP — STEIN IN CAPÃO

Acompanhamento do "Prompt Master" (atualização geral) e do documento `OQUE MELHORAR NO GAME (4).pdf`.
Legenda: ✅ feito e testado no jogo · 🟡 feito em versão funcional (falta polir) · ⏳ pendente

## Diagnóstico (Etapa 1)
- Motor: Three.js r187 + Vite; sem engine de física (colisão própria em `world/Colliders.js`).
- Esqueleto dos bonecos procedural (`entities/rig.js`) com peças do Blender (`models/people.glb`).
- História em 6 dias (`data/phases.js` + `data/days.js`), missões em `data/missions.js` + `systems/Missions.js`,
  capítulos de ação em `src/chapters/*.js`, celular em `ui/Phone.js`, IA social em `systems/Social.js`.
- **Blender conectado**: o conector "Blender" do Claude Desktop agora fala com o Blender 5.3 do PC do Eduardo
  pelo add-on `tools/blender/stein_mcp_bridge.py` (porta 9876; instalado em Preferências → Add-ons).
  Quando o PC está desligado, os mesmos scripts `tools/blender/*.py` rodam no Blender 5.3 (bpy) daqui.

## Etapa 2 — Sistemas fundamentais
- ✅ Troca de personagem estilo GTA (`systems/Switcher.js`) + troca dentro dos capítulos (C / 1-2-3)
- ✅ **Missões pelo celular** (`systems/Missions.js`, `data/missions.js`): convite chega → app 🗺️ Missões com
  ✔ Aceitar / ✖ Recusar → marcador no mapa e na lateral → ao chegar: cartão "MISSÃO PRINCIPAL" + cena de
  introdução → objetivos que atualizam → cartão "MISSÃO COMPLETA" com dinheiro/vínculos/atributos ganhos.
  Durante a missão principal a lateral e o mapa mostram SÓ ela. O caminho antigo (falar com o NPC) cai no mesmo sistema.
- ✅ Especiais com 2 usos (Stein 2x, Erik Tanque, Whisky Fera) + HUD
- ✅ Fera do Whisky com **modelo próprio do Blender** (`tools/blender/fera.py`): 4 patas, costelas, espinhos,
  orelhas de morcego, olhos brilhando, esqueleto e 4 animações (idle/walk/run/attack)
- ✅ Celular físico: o Stein pega o aparelho (tela acesa) na mão e olha pra ele; a câmera chega no ombro
- ✅ **IA social** (`systems/Social.js`): Luana, Duda e Manu com personalidades diferentes, memória (o que
  conversaram, do que gostaram, como acabou a última conversa, o que o Stein fez na cidade), humor,
  linguagem corporal, conversa em 3 rodadas (pergunta, piada, elogio, flerte, convite...), rejeição, número no
  celular e mensagens nos dias seguintes (continua depois do episódio do Renan)
- ✅ Memória dos personagens importantes (`systems/NpcMemory.js`): Pereira, Holfaker, Suminsky, Ronaldão, César,
  Alisson, Caletti, Luiz, Derick, Giovani, Alexander, Gacki, Renan e Felipe comentam o que lembram quando o
  Stein passa perto, com tom conforme o vínculo (só sobre o que já aconteceu)
- ✅ Ragdoll simplificado (`systems/Ragdoll.js`): queda com gravidade, membros em mola com limites e levantada suave
- ✅ Fôlego (stamina) do Stein ao correr, na barra de cima (🏃)

## Etapa 3 — Visual (Blender)
- ✅ HB20 2023, corpos/rostos/cabelos, rodoviária + ônibus, loja rival, palco do show
- ✅ Ratos-chefes Bolota e Doutor Roedor (`ratos.py`), Fera (`fera.py`), barco da JNV (`barco.py`),
  detalhes do esgoto (`esgoto.py`), academia na noite da luta (`academia_luta.py`), Calohenan (`calohenan.py`),
  festa maior (pista + laje, `festa.py`) — prévias renderizadas com `tools/blender/preview.py`

## Etapa 4 — Novas áreas e missões (todas aceitas pelo celular)
- ✅ Rodoviária, chegada do Erik, Alexander e Gacki
- ✅ Camisas do Giovani (dia 2, noite)
- ✅ **O Esgoto de Capão** (`chapters/sewer.js`): cutscene do Alexander/Gacki presos com o Dr. Kranz; plataforma 3D
  (pulo duplo, esquiva, plataformas móveis, pedras no canal, escadaria de canos, caminho alternativo com ossinhos,
  barra giratória, checkpoints, 12 ossinhos); combate (ataque leve/pesado, esquiva com invencibilidade, stamina,
  vida); chefes cooperando (investida que atordoa no pilar, pisão, frascos que deixam poça, "Plano B" combinado,
  escudo canalizado, fase 2 com reforços); a Fera de graça quando o soro vaza; os dois ratos morrem no fim
- ✅ **A Moto do Holfaker** (Erik): corrente, vela e pneu com minigames no mundo
- ✅ **Noite da Luta: Investigação** (os três): Stein no duto, Whisky no túnel/ralo, Erik distraindo
  (assunto certo pra cada um), barra de atenção, segurança que vai checar o vestiário, 3 flagras = falha;
  fotos pro Suminsky, Brigada interrompe o evento
- ✅ **Resgate na Praia**: sequestro do Erik na frente da Concolores, praia noturna, carros/barco/tronco como
  cobertura, mira no ombro, capangas com IA (cobertura, rajadas, flanco), 2ª onda, desamarrar o Erik
  (paintball de choque: quem cai fica atordoado e é preso)
- ✅ **O Remo do JV**: remada A/D com ritmo, a lenda (objeto escuro → chata abandonada, contada com respeito,
  sem citar vítima real), 3 pistas, tempestade, resgate de 3 crianças, sacrifício do JV (sem mostrar a morte),
  memorial com o remo e flores no Posto 8; easter egg raro da figura na beira da praia à noite

## Etapa 5 — Correções e complementos
- ✅ Kombi do César: dirigir até 3 lugares, pegar a caixa no porta-malas e vender de verdade
- ✅ Operação Kelly: roubar o sedã de verdade (alarme, estrela de procurado) e levar ao Alisson no Beco da Obra
- ✅ Boina do Luiz: Whisky entra na máquina dos fundos da Concolores (esteiras, pistões, engrenagem) e leva a boina
- ✅ **Calohenan** (loja roxa, atendente Thiago) + roupas/acessórios do Stein, Erik e Whisky que aparecem no
  modelo, ficam salvos e dão carisma (chapéu de palha reduz o sol); provador pra trocar
- ✅ Brownies (R$ 8, até 3 por dia) enchem o fôlego e fazem durar mais por 60 s; crianças brincando na lancheria
- ✅ Festa maior: pista com DJ/telão/caixas/bar/lounge, escada pra **laje** (terraço a céu aberto), público
  dançando e conversando, drinques sem álcool e água no bar
- ✅ Fuga do Whisky: quando trava num carro/obstáculo ele pula por cima (não fica mais preso)
- ✅ Economia rebalanceada (publis da Forno 80/130/200, entrega do Suminsky 300, beco 200, Casa do Medo 150,
  investigação 120, show do Luiz até 100, drinque 15, roupas 30–120, brownie 8)

## Etapa 6 — Final
- ✅ Show na praia (palco, telão, público, fogos, suspense, todos os finais); o telão homenageia o JV e cita os
  capítulos que o jogador fez

## Pendências / limitações honestas
- Os capítulos novos são missões opcionais aceitas pelo celular (não travam os 6 dias); os finais continuam
  baseados em atributos e relacionamentos.
- Ragdoll é procedural (sem motor de física); a Fera e os ratos usam peças rígidas presas em ossos (sem pele deformável).
- Testes automáticos rodam no navegador sem placa de vídeo (~2 FPS); a jogabilidade foi validada por roteiro,
  não por uma pessoa jogando com teclado em tempo real.

## Como testar
- `npm run dev` e abrir `http://localhost:5173/?debug=1` (no site: https://stein-in-capao.vercel.app).
- Atalhos de teste no console: `__STEIN__.acceptMission('esgoto')`, `__STEIN__.mission('remo')`, `__STEIN__.gotoPhase(4)`.
- Playtests automáticos: `node scripts/play2.mjs <passo>` — `missoes` (celular + esgoto completo), `caps` com
  `CAP=moto|invest|seq|remo|kombi|boina|caletti`, `loja`, `social`, `rodo`, `switch`, `heist`, `show`.
- Testes de lógica: `npx vitest run`.
- Modelos: `python3 tools/blender/<script>.py <saida.glb> [arquivo.blend]`, depois `gltf-transform meshopt`.
  No Blender do PC: instalar `tools/blender/stein_mcp_bridge.py` (Preferências → Add-ons → Instalar do disco).
