// Bonecos com as peças do Blender: Stein de perto, corpo inteiro, Erik e gente na rua.
import { H } from './_h.mjs';
export default async (ctx) => {
  const { shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  await h.ev(() => { window.__STEIN__.setClock(15); window.__STEIN__.setFlags({ erikJoined: true }); });
  await wait(1200);
  const look = async (name, who, dist, yawOff, height, tgtY) => {
    await h.ev(([who, dist, yawOff, height, tgtY]) => {
      const g = window.__STEIN__.game;
      const e = who === 'erik' ? g.comp.erik : who === 'npc' ? g.npcs.list?.[0] || g.npcs.npcs?.[0] : g.player;
      const p = e.pos || e.group?.position;
      const hd = e.heading ?? 0;
      g.freezeCam = true;
      g.camera.position.set(p.x + Math.sin(hd + yawOff) * dist, height, p.z + Math.cos(hd + yawOff) * dist);
      g.camera.lookAt(p.x, tgtY, p.z);
    }, [who, dist, yawOff, height, tgtY]);
    await wait(500);
    await shot(name);
  };
  await look('pp_stein_corpo', 'stein', 2.4, 0.5, 1.0, 0.75);
  await look('pp_stein_rosto', 'stein', 0.75, 0.25, 1.32, 1.28);
  await look('pp_stein_costas', 'stein', 2.4, Math.PI - 0.6, 1.1, 0.75);
  await h.ev(() => { const g = window.__STEIN__.game; const P = g.player; const f = { x: Math.sin(P.heading), z: Math.cos(P.heading) }; g.comp.erik.place?.(P.pos.x + f.x * 1.5 - f.z * 0.6, P.pos.z + f.z * 1.5 + f.x * 0.6, P.heading + Math.PI); });
  await wait(600);
  await look('pp_erik', 'erik', 2.8, 0.3, 1.3, 0.95);
  await look('pp_erik_rosto', 'erik', 0.85, 0.2, 1.62, 1.58);
  // três NPCs "de elenco" (buildPerson) e três da multidão, um do lado do outro na frente da câmera
  const picked = await h.ev(() => {
    const g = window.__STEIN__.game;
    const P = g.player;
    const L = g.npcs.list;
    const cast = L.filter((n) => n.spec?.person).slice(0, 4);
    const crowd = L.filter((n) => !n.spec?.person).slice(0, 3);
    const all = [...cast, ...crowd];
    const f = { x: Math.sin(P.heading), z: Math.cos(P.heading) };
    all.forEach((n, i) => {
      const off = (i - (all.length - 1) / 2) * 0.9;
      const x = P.pos.x + f.x * 6 - f.z * off;
      const z = P.pos.z + f.z * 6 + f.x * off;
      n.behavior = 'static';
      n.speed = 0;
      n.x = x;
      n.z = z;
      n.heading = P.heading + Math.PI;
      n.group.position.set(x, 0, z);
      n.group.rotation.y = n.heading;
    });
    g.freezeCam = true;
    g.camera.position.set(P.pos.x + f.x * 2.2, 1.25, P.pos.z + f.z * 2.2);
    g.camera.lookAt(P.pos.x + f.x * 6, 0.95, P.pos.z + f.z * 6);
    return all.map((n) => n.id);
  });
  console.log('fila', JSON.stringify(picked));
  await wait(300);
  await shot('pp_fila');
  const n = await h.ev(() => { const g = window.__STEIN__.game; return Object.keys(g.npcs).filter((k) => Array.isArray(g.npcs[k])).map((k) => k + ':' + g.npcs[k].length); });
  console.log('npcs', JSON.stringify(n));
  await h.ev(() => { window.__STEIN__.game.freezeCam = false; });
};
