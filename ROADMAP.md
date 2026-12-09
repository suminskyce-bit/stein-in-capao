# ROADMAP — STEIN IN CAPÃO

Acompanhamento do "Prompt Master" (atualização geral) e do documento `OQUE MELHORAR NO GAME (4).pdf`.
Legenda: ✅ feito e testado no jogo · 🟡 feito em versão funcional (falta polir) · ⏳ pendente

## Diagnóstico (Etapa 1)
- Motor: Three.js r187 + Vite; sem engine de física (colisão própria em `world/Colliders.js`).
- Esqueleto dos bonecos procedural (`entities/rig.js`) com peças do Blender (`models/people.glb`).
- História em 6 dias (`data/phases.js` + `data/days.js`), missões secundárias em `data/quests.js`,
  celular em `ui/Phone.js` + `data/phone.js`, diálogos em `data/dialogues*.js`, salvamento em `core/Save.js`.
- Blender: o conector MCP do Blender do Eduardo aparece, mas o servidor do add-on (porta 9876) não responde.
  Fluxo real usado: Blender 5.3 (bpy) roda os scripts de `tools/blender/*.py`, exporta `.glb` (meshopt) para
  `public/models/`, e o jogo carrega. Os `.blend` e scripts ficam em `Downloads\stein-blender` do PC do Eduardo.

## Etapa 2 — Sistemas fundamentais
- ⏳ Troca de personagem estilo GTA (roda de seleção, transição pelo céu, personagens independentes)
- ⏳ Missões: aceitar pelo celular → mapa + lateral + introdução + "MISSÃO COMPLETA"; foco na missão principal
- ⏳ Especiais com 2 usos (Stein velocidade, Erik resistência, Whisky monstro) + HUD
- ⏳ Celular físico na mão do Stein
- ⏳ IA de diálogo com estados/memória/relacionamento (mulheres da festa e elenco)

## Etapa 3 — Visual (Blender)
- ✅ HB20 2023 (`tools/blender/hb20.py`)
- ✅ Corpos, mãos, tênis, cabeças e cabelos (`tools/blender/people.py`)
- ⏳ Rodoviária + ônibus
- ⏳ Ragdoll

## Etapa 4 — Novas áreas e missões
- ⏳ Rodoviária, chegada do Erik, Alexander e Gacki ("Aqui é Alvorada?")
- ⏳ Capítulo do Whisky: esgoto (plataforma 3D), dois ratos chefes, transformação
- ⏳ Giovani e as camisas (invasão à loja rival à noite)
- ⏳ Pereira × Holfaker, moto do Holfaker, investigação com os 3 personagens
- ⏳ Erik sequestrado (resgate na praia)
- ⏳ JV e a missão do remo (com respeito à lenda) + aparição rara
- ⏳ Erik e os brownies: laboratório subterrâneo (backrooms)

## Etapa 5 — Correções e complementos
- ⏳ Kombi do César com entregas de verdade · Caletti roubando o carro e levando ao Alisson · boina do Luiz com parkour do Whisky
- ⏳ Loja Calohenan (roxa) + personalização de Stein/Erik/Whisky
- ⏳ Economia rebalanceada
- ⏳ Festa maior (andares, laje, DJ, pista)
- ⏳ Brownies que dão stamina + crianças na Jack Brownies
- ⏳ Fuga do Whisky sem ficar preso no carro

## Etapa 6 — Final
- ⏳ Show na praia no lugar da passarela, mantendo todos os finais
