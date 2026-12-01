# Modelos 3D do jogo

O jogo carrega os arquivos listados em `manifest.json` por cima dos modelos feitos no código.
Sem o manifest (ou se um arquivo faltar), tudo continua funcionando com os modelos procedurais.

## O que está em uso

| Personagem | Arquivo | Base | Licença |
|---|---|---|---|
| Whisky (chihuahua) | `dog-shiba.glb` | Shiba Inu do pack *Ultimate Animated Animals* de **Quaternius** | CC0 (domínio público) |
| Jhonny (poodle) | `dog-shiba.glb` | mesmo modelo, com pelagem creme, pompons e laço azul | CC0 |
| Cadela | `dog-shiba.glb` | mesmo modelo, branca com laço rosa | CC0 |
| Whisky Monstro | `dog-wolf.glb` | Wolf do mesmo pack, preto, olhos vermelhos e espinhos | CC0 |

Os modelos vêm com 12 animações (Idle, Walk, Gallop, Attack, Gallop_Jump, Eating...), que o jogo troca
sozinho conforme o bicho está parado, andando, correndo ou atacando. As proporções de cada raça
(cabeça e orelhas de chihuahua, orelhas escondidas no poodle) são feitas mexendo na escala dos ossos
(`bones` no manifest); as cores, pelo nome do material (`colors`); os acessórios ficam em
`src/entities/dogExtras.js` e acompanham a animação.

Os arquivos foram convertidos pra GLB e comprimidos com meshopt (`gltf-transform resample` + `meshopt`).

## HB20 e Kombi

O HB20 azul e a Kombi do César são feitos no código (`src/entities/HB20.js` e `src/entities/kombi.js`).
Os modelos indicados no documento não puderam ser usados: o HB20 do Sketchfab ("Blue Hyundai Hatchback")
tem download desativado pelo autor, e os cachorros de lá são pagos.

## Como trocar um modelo

1. Exporte em `.glb` (de preferência leve: até ~50 mil triângulos).
2. Coloque aqui em `public/models/`.
3. Liste no `manifest.json`, por exemplo:

```json
{ "hb20": { "file": "meu-hb20.glb", "length": 3.94, "rotateY": 0, "keepWheels": false } }
```

Chaves aceitas: `hb20`, `whisky`, `jhonny`, `cadela`, `monster`. Se o modelo for CC-BY, ponha o crédito do autor aqui.
