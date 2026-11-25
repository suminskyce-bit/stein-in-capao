# ☀️ STEIN IN CAPÃO

> Uma aventura 3D de verão, decibéis e decisões questionáveis na orla de Capão da Canoa (RS).

Stein — 1,50 m, conjunto preto, tatuagem no pescoço e um HB20 azul com paredão no porta-malas — chega à Av. Beira-Mar com um objetivo: virar **a lenda mais comentada de Capão da Canoa**. Para isso precisa dosar o som, sobreviver ao sol, conquistar a orla e fugir da Brigada.

## Como jogar

| Tecla | Ação |
|---|---|
| **W A S D** | Andar / dirigir |
| **Shift** | Correr |
| **Mouse** | Câmera (clique para travar o mouse; roda = zoom) |
| **E** | Interagir, conversar, entrar/sair do HB20 |
| **Espaço** | Ação contextual: ligar o som, fazer pose, minigames |
| **R / Q** | Aumentar / baixar volume |
| **T** | Trocar música (Funk, Vanerão Eletrônico, Polca) |
| **H** | Buzina |
| **Tab / J** | Conquistas / Diário (finais e caminhos) |
| **Esc** | Pausa |

No celular há joystick virtual, botões de ação e arrastar para girar a câmera.

## As 5 fases

1. **Chegada em Capão** (10:00) — tutorial: estacionar onde o flanelinha indica, ligar o som, caminhar até o letreiro, falar com o Seu Valdir e aprender a sombra.
2. **O Som da Beira-Mar** (11:30) — shows com o HB20 em 3 pontos estratégicos ♪, conversas e popularidade. Entra a Brigada.
3. **O Calor do Verão** (13:30) — sol intenso: entregas de picolé contra o relógio, hidratação, mar e descanso.
4. **A Hora da Conquista** (16:00) — Ronaldão (salva-vidas), Bianca, Carol e Júlia: diálogos com escolhas, quiz gaúcho, saque de vôlei, dancinha no ritmo e o guarda-sol voador.
5. **O Destino de Stein** (18:20) — a Volta Final de HB20 pelos 4 portais de torcida, Vaga de Honra e o destino no letreiro.

## Os 7 finais (cada um com cutscene e texto de desfecho)

| # | Final | Desfecho |
|---|---|---|
| 1 | Stein volta chorando | “Você voltou pra Porto Alegre chorando no HB20 pela freeway inteira.” |
| 2 | O coração improvável | “Você voltou pra Porto Alegre e se casou com um homem.” |
| 3 | O Don Juan da Beira-Mar (o mais difícil) | “Você não voltou pra Porto Alegre: virou a lenda da Beira-Mar…” |
| 4 | O Rei dos Decibéis | “Você não voltou pra Porto Alegre e foi preso.” |
| 5 | Confundido com uma criança | “Você voltou pra Porto Alegre com o carnê do HB20 na mão…” |
| 6 | A lenda de 1,50 m | “Você voltou pra Porto Alegre famoso: sua estátua ficou em Capão…” |
| 7 | Insolação | “Você pegou insolação.” |

O Diário (**J**) mostra os requisitos de cada final e o progresso atual.

## Mecânicas

- **FAMA DO SOM**: volume 0–10 com alcance real em metros. NPCs curtem ou reclamam conforme a tolerância e o gosto musical. Faixa ideal 4–6. Perturbação → reclamações → risco → viatura. Se o som estiver baixo quando a viatura chega, ela passa reto; se estiver alto, advertência. Três advertências = prisão.
- **EXPOSIÇÃO SOLAR**: sobe no sol (mais forte na fase 3), cai na sombra **real** (prédios, abrigos, guarda-sóis — calculada pela direção do sol), no mar e descansando. Protetor, água e coco ajudam. O Stein fica vermelho conforme queima. Desmaio não é game over.
- **Popularidade, Carisma, Respeito e Fama**, 19 conquistas (15 pedidas + 4 bônus), salvamento automático por fase no navegador (localStorage).

## Tecnologia

- **Vite + JavaScript (ES modules) + Three.js** — tudo procedural: modelos 3D, texturas em canvas, céu, mar com shader próprio.
- **Web Audio API** — 3 músicas originais, sirene, motor, efeitos e ambiente gerados em tempo real (sem arquivos de áudio).
- **Vitest** (testes de lógica) e **Playwright** (teste de ponta a ponta jogando as 5 fases e os 7 finais).

```
src/
  core/      Game (loop e fluxo), Input, AudioEngine, Save, EventBus, estado
  world/     World (orla), layout (planta da Av. Beira-Mar), Sky, Sea, texturas, colisões
  entities/  Stein, HB20, carros, NPCs, trânsito e viatura, esqueleto/animações
  systems/   Som, Sol, Fases, Conquistas, Finais, Diálogos, Cinemáticas
  ui/        HUD, minimapa, menus, diálogos, minigames, balões, controles mobile
  data/      fases, conquistas, diálogos, personagens, finais, falas
tests/       testes unitários (Vitest)
scripts/     e2e.mjs (playthrough no navegador — requer `npm i -D playwright`)
```

## Rodar localmente

```bash
npm install
npm run dev        # http://localhost:5173  (adicione ?debug=1 para a API de testes)
npm test           # testes unitários
npm run build      # gera dist/ para produção
```

## Publicar na Vercel

O projeto já tem `vercel.json` (framework Vite, saída `dist`). Basta importar o repositório na Vercel ou rodar `npx vercel --prod`.

---
Feito para a orla de Capão da Canoa. Nenhum alemão de 1,50 m foi ferido na produção deste jogo (só ficou um pouco vermelho).
