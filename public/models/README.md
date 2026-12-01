# Modelos 3D externos (opcional)

O jogo funciona com modelos procedurais. Para trocar pelos modelos do Sketchfab, coloque os
arquivos `.glb` nesta pasta e liste no `manifest.json`:

```json
{
  "hb20":    { "file": "hb20.glb",    "length": 3.94, "rotateY": 0 },
  "whisky":  { "file": "whisky.glb",  "length": 0.42 },
  "jhonny":  { "file": "jhonny.glb",  "length": 0.5 },
  "monster": { "file": "monster.glb", "length": 4.6 },
  "cadela":  { "file": "cadela.glb",  "length": 0.4 }
}
```

- `length`: comprimento em metros (o modelo é escalado e apoiado no chão automaticamente).
- `rotateY`: graus, se o modelo vier virado (a frente do jogo é +Z).
- Se o GLB tiver animação (walk/run), ela toca sozinha.

Referências pedidas no documento:
- HB20: https://sketchfab.com/3d-models/blue-hyundai-hatchback-527a311106734316966fdd59b4c037d5
- Whisky: https://sketchfab.com/3d-models/chihuahua-dog-24-68829ae86f104394ba9c8c93ebd19940
- Jhonny: https://sketchfab.com/3d-models/poodle-dog-big-ffa39efdcd5741a69f9a54a97d2e8d1e
- Whisky Monstro: https://sketchfab.com/3d-models/monster-dog-4605f7402da542f3af1a84a9fd6d416f

Situação verificada em 01/12/2026 (API do Sketchfab):
- HB20 ("Blue Hyundai Hatchback", Tonhinho_do_3d): **download desativado pelo autor** (e tem ~1 milhão de faces, pesado demais pra web).
- Chihuahua dog 24 / 20, Funny dog 29, Lying dog 42 (deep3dstudio): **pagos** (US$ 35–40, licença Standard da loja).
- Poodle Dog Big (animod): **pago** (US$ 9,99). Monster Dog (JoseDiaz): **pago** (US$ 10).

Por isso o jogo usa os modelos procedurais (o Whisky foi refeito com base nas fotos: chocolate, pelo longo e
gravatinha xadrez). Se comprar algum, exporte em `.glb`, coloque aqui e liste no `manifest.json`.
Confira a licença de cada modelo (CC-BY exige crédito ao autor nos créditos do jogo).
