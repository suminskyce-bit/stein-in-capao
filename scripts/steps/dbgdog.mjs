import { H } from './_h.mjs';
export default async (ctx) => {
  const { wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await wait(1500);
  console.log(JSON.stringify(await h.ev(() => {
    const g = window.__STEIN__.game;
    const d = g.comp.whisky;
    let sk = null;
    d.custom.traverse((o) => { if (o.isSkinnedMesh) sk = o; });
    const hb = sk.skeleton.bones.find((b) => b.name === 'Head');
    let travHead = null;
    d.custom.traverse((o) => { if (o.isBone && o.name === 'Head') travHead = o; });
    const V = sk.position.constructor;
    const wp = (o) => { const v = new V(); o.getWorldPosition(v); return v.toArray().map((x) => +x.toFixed(3)); };
    return { same: hb === travHead, headScale: hb.scale.x, skinnedVisible: sk.visible, nBones: sk.skeleton.bones.length, headW: wp(hb), dogW: wp(d.group || d.rig.root), childW: hb.children[0] ? wp(hb.children[0]) : null, childScale: hb.children[0]?.scale.x, weightsFromHead: (() => { const idx = sk.skeleton.bones.indexOf(hb); const si = sk.geometry.attributes.skinIndex, sw = sk.geometry.attributes.skinWeight; let n = 0; for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === idx && sw.getComponent(i, k) > 0.5) n++; return [idx, n, si.count]; })() };
  })));
};
