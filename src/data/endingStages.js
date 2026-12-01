import * as THREE from 'three';

// Encenação dos finais novos (posição dos personagens e câmera). Usado pelo Cinematics.

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function billboard(g, x, z, lines, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 400;
  const k = c.getContext('2d');
  k.fillStyle = bg;
  k.fillRect(0, 0, 1024, 400);
  k.fillStyle = fg;
  k.textAlign = 'center';
  lines.forEach((l, i) => {
    k.font = `900 ${i ? 56 : 92}px "Lilita One", Impact, sans-serif`;
    k.fillText(l, 512, 130 + i * 110);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const grp = new THREE.Group();
  const b = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.9), new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3 }));
  b.position.y = 5;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 5, 8), new THREE.MeshStandardMaterial({ color: '#555' }));
  pole.position.y = 2.5;
  grp.add(b, pole);
  grp.position.set(x, 0, z);
  grp.rotation.y = -Math.PI / 2;
  g.scene.add(grp);
  return grp;
}

export function endingStage(cine, g, id) {
  const npcs = g.npcs;
  const P = g.player;
  const keep = (...ids) => npcs.hideAll(ids);
  const room = (rid) => {
    g.places.activate(rid);
    return g.places.rooms[rid];
  };
  const partner = g.state.flags.finalPartner;
  switch (id) {
    case 'vice':
    case 'dedicado': {
      const sx = 4;
      const sz = 8;
      return {
        setup: () => {
          keep(id === 'vice' ? 'suminsky' : 'felipe', 'secretario');
          g.places.activate(null);
          cine.statue = cine.makeStatue(sx, sz);
          if (id === 'dedicado') cine.extra = billboard(g, -2, 20, ['SE O ALEMÃO DE 1,50 CONSEGUE,', 'TU TAMBÉM CONSEGUE! 💪', 'ACADEMIA DO FELIPE'], '#ffb703', '#111');
          P.place(sx - 1.6, sz - 2.4, -Math.PI * 0.6);
          P.setPose('flex', 99);
          npcs.stage(id === 'vice' ? 'suminsky' : 'felipe', sx - 3.2, sz + 0.5, Math.PI * 0.6, id === 'vice' ? 'talk' : 'cheer');
          npcs.stage('secretario', sx - 3.4, sz - 4.4, Math.PI * 0.3, 'wave');
          const crowd = npcs.list.filter((n) => n.ambient).slice(0, 9);
          crowd.forEach((n, i) => npcs.stage(n.id, sx - 8 - (i % 3) * 1.3, sz - 4 + Math.floor(i / 3) * 2.6, Math.PI / 2, i % 2 ? 'cheer' : 'wave'));
          cine.fwTimer = setInterval(() => cine.burst(V(sx, 3.4, sz), cine.sparkTex, 6, { size: 0.3, speed: 2, life: 1.6, gravity: 1.5 }), 400);
        },
        camFn: (i) => ({ from: [sx - 7 + i * 0.6, 1.6 + i * 0.3, sz - 6 + i], to: [sx - 6 + i * 0.6, 2 + i * 0.2, sz - 5 + i], look: [sx - 0.5, 1.6, sz - 1] }),
      };
    }
    case 'golpe':
    case 'derrota': {
      return {
        setup: () => {
          keep('suminsky', 'seguranca');
          const R = room('ceo');
          const c = R.spots.front;
          P.place(c.x + 1.6, c.z + 0.5, -Math.PI / 2);
          npcs.stage('suminsky', c.x - 1, c.z, Math.PI / 2, id === 'golpe' ? 'knock' : 'flex');
          npcs.stage('seguranca', c.x + 0.4, c.z - 2, 0, id === 'golpe' ? 'knock' : 'cheer');
          P.setPose(id === 'golpe' ? 'flex' : 'knock', 99);
          cine.burst(V(c.x - 1, 1, c.z), cine.sparkTex, 20, { size: 0.4, speed: 2, color: id === 'golpe' ? 0x2fbf71 : 0xff3d3d });
        },
        camFn: (i) => {
          const R = g.places.rooms.ceo;
          const c = R.spots.front;
          return { from: [c.x + 3 - i * 0.3, 1.9, c.z + 3 - i * 0.4], to: [c.x + 2.6 - i * 0.3, 1.7, c.z + 2.4 - i * 0.4], look: [c.x, 1, c.z] };
        },
      };
    }
    case 'fortuna':
    case 'nocaute': {
      return {
        setup: () => {
          keep('felipe');
          const R = room('academia');
          const c = R.spots.felipe;
          P.place(c.x + 1.4, c.z, -Math.PI / 2);
          npcs.stage('felipe', c.x - 0.6, c.z, Math.PI / 2, id === 'fortuna' ? 'knock' : 'flex');
          P.setPose(id === 'fortuna' ? 'flex' : 'knock', 99);
        },
        camFn: (i) => {
          const c = g.places.rooms.academia.spots.felipe;
          return { from: [c.x + 2.5, 1.8 + i * 0.1, c.z + 3], to: [c.x + 2, 1.6, c.z + 2.4], look: [c.x + 0.4, 1, c.z] };
        },
      };
    }
    case 'casamento':
    case 'garota':
    case 'ricardao':
    case 'pegadinha': {
      const who = id === 'ricardao' ? 'ricardao' : id === 'pegadinha' ? null : partner;
      return {
        setup: () => {
          keep(...(who ? [who] : []));
          const R = room('ceboly');
          P.place(R.spots.seatA.x, R.spots.seatA.z, Math.PI / 2);
          P.setPose('sit', 99);
          P.seat = 0.45;
          if (who) npcs.stage(who, R.spots.seatB.x, R.spots.seatB.z, -Math.PI / 2, 'sit', { seat: 0.45 });
          if (id === 'pegadinha') {
            g.erik.group.visible = true;
            g.erik.scripted = true;
            g.erik.place(R.spots.seatB.x + 0.4, R.spots.seatB.z + 1.4, -Math.PI * 0.7);
            g.erik.setPose('cheer', 99);
          }
          if (id === 'casamento' || id === 'garota') cine.heartTimer = setInterval(() => cine.burst(V(R.spots.date.x, 1.3, R.spots.date.z), cine.heartTex, 2, { size: 0.25, speed: 0.6, life: 1.8 }), 500);
        },
        camFn: (i) => {
          const R = g.places.rooms.ceboly;
          const d = R.spots.date;
          return { from: [d.x + 1.8 - (i % 2) * 3.6, 1.6, d.z + 2.2], to: [d.x + 1.5 - (i % 2) * 3, 1.45, d.z + 1.8], look: [d.x, 1.0, d.z] };
        },
      };
    }
    case 'preso': {
      return {
        setup: () => {
          keep('tadeu');
          const R = room('delegacia');
          P.place(R.spots.cell.x, R.spots.cell.z - 2, Math.PI / 2);
          P.setPose('sad', 99);
          P.seat = 0.45;
          npcs.stage('tadeu', R.spots.guard.x, R.spots.guard.z, -Math.PI / 2, 'talk');
        },
        camFn: (i) => {
          const R = g.places.rooms.delegacia;
          return { from: [R.ox + 3, 1.8, R.oz + 2.5 - i * 0.5], to: [R.ox + 2.5, 1.6, R.oz + 2 - i * 0.5], look: [R.ox - 2.5, 0.8, R.oz - 1.5] };
        },
      };
    }
    default:
      return null;
  }
}
