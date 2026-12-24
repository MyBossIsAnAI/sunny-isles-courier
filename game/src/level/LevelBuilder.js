// Builds the whole archipelago from primitives: terrain, sea, roads, the
// market town, lighthouse, windmill, volcano, dock, Turtle Isle village,
// instanced palms/trees/rocks/coins, clouds, NPCs and the quest light beam.
import * as THREE from 'three';
import { WORLD, LANDMARKS, COLORS, COIN_COUNT } from '../core/Constants.js';
import { groundHeight, seededRandom } from './Terrain.js';

const mat = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, color, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function textSprite(text, bg = '#ff9f43') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 72px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 68);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  sp.scale.set(2.4, 2.4, 1);
  return sp;
}

export class LevelBuilder {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];   // {x,z,r}
    this.animated = {};    // windmill, beam, smoke, clouds, water, npcs
    this.coinPositions = [];
    this.buildTerrain(); this.buildSea(); this.buildRoads();
    this.buildTown(); this.buildLighthouse(); this.buildWindmill();
    this.buildVolcano(); this.buildDock(); this.buildTurtleIsle();
    this.scatterNature(); this.buildCoins(); this.buildClouds(); this.buildBeam();
  }
  addCollider(x, z, r) { this.colliders.push({ x, z, r }); }

  buildTerrain() {
    const W = 380, D = 300, SEG = 150;
    const geo = new THREE.PlaneGeometry(W, D, SEG, Math.round(SEG * D / W));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color(COLORS.sand), cGrass = new THREE.Color(COLORS.grass),
      cDry = new THREE.Color(COLORS.grassDry), cRock = new THREE.Color(COLORS.rock),
      cLava = new THREE.Color(0x5a4a52), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 40, z = pos.getZ(i);
      const h = groundHeight(x, z);
      pos.setX(i, x); pos.setY(i, h);
      if (h < 0.7) tmp.copy(cSand);
      else if (h < 6) tmp.copy(cGrass).lerp(cDry, Math.min(1, h / 6));
      else if (h < 13) tmp.copy(cDry).lerp(cRock, (h - 6) / 7);
      else tmp.copy(cRock).lerp(cLava, Math.min(1, (h - 13) / 10));
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    this.scene.add(ground);
  }
  buildSea() {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
      new THREE.MeshLambertMaterial({ color: COLORS.sea, transparent: true, opacity: 0.82 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(40, WORLD.waterY, 0);
    this.scene.add(sea);
    this.animated.sea = sea;
    // Foam rings hugging both shores.
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.97, 1.0, 72), foamMat);
    ring.rotation.x = -Math.PI / 2; ring.scale.set(WORLD.islandRx * 1.02, WORLD.islandRz * 1.02, 1);
    ring.position.y = 0.06; this.scene.add(ring);
    const ring2 = ring.clone();
    ring2.scale.set(WORLD.isle2.r * 1.03, WORLD.isle2.r * 1.03, 1);
    ring2.position.set(WORLD.isle2.x, 0.06, WORLD.isle2.z); this.scene.add(ring2);
    this.animated.foam = [ring, ring2];
  }
  ribbon(points, width, color, lift = 0.09) {
    // Flat ribbon following the terrain through a list of [x,z] waypoints.
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const N = Math.max(24, points.length * 14);
    const verts = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const p = curve.getPoint(i / N), t = curve.getTangent(i / N);
      const nx = -t.z, nz = t.x;
      for (const s of [-1, 1]) {
        const x = p.x + nx * width / 2 * s, z = p.z + nz * width / 2 * s;
        verts.push(x, Math.max(groundHeight(x, z), 0.1) + lift, z);
      }
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat(color));
    m.receiveShadow = true;
    this.scene.add(m);
    return curve;
  }
  buildRoads() {
    // Ring road around the main island + spurs to each landmark.
    const ringPts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ringPts.push([Math.cos(a) * 66, Math.sin(a) * 50]);
    }
    ringPts.push(ringPts[0]);
    this.ribbon(ringPts, 5.2, 0x6b6f7a);
    this.ribbon([[0, 46], [-24, 40], [-48, 26], [-70, 12]], 3.6, 0xd9c08a);      // market -> lighthouse
    this.ribbon([[0, 46], [26, 30], [46, 4], [58, -12]], 3.6, 0xd9c08a);          // market -> windmill
    this.ribbon([[0, 46], [4, 16], [6, -14], [8, -38]], 3.6, 0xd9c08a);           // market -> volcano
    this.ribbon([[0, 46], [28, 54], [52, 58], [62, 58]], 3.6, 0xd9c08a);          // market -> dock
    // Dashed centre line on the ring road reads as "route" in screenshots.
    const dashGeo = new THREE.BoxGeometry(0.5, 0.06, 2.2);
    const dashes = new THREE.InstancedMesh(dashGeo, mat(0xffffff), 64);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const x = Math.cos(a) * 66, z = Math.sin(a) * 50;
      e.set(0, -a + Math.PI / 2 + Math.atan2(Math.cos(a) * 50, Math.sin(a) * 66) * 0, 0);
      // heading along ellipse tangent
      const tx = -Math.sin(a) * 66, tz = Math.cos(a) * 50;
      e.set(0, Math.atan2(tx, tz), 0); q.setFromEuler(e);
      v.set(x, Math.max(groundHeight(x, z), 0.1) + 0.16, z);
      m4.compose(v, q, sc); dashes.setMatrixAt(i, m4);
    }
    this.scene.add(dashes);
  }
  house(x, z, rot, roofColor, wallColor, s = 1) {
    const g = new THREE.Group();
    const y = groundHeight(x, z);
    g.add(box(6 * s, 4 * s, 5 * s, wallColor, 0, 2 * s, 0));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6 * s, 2.6 * s, 4), mat(roofColor));
    roof.position.y = 5.3 * s; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
    g.add(roof);
    g.add(box(1.2 * s, 2.2 * s, 0.2, 0x7a4a21, 0, 1.1 * s, 2.55 * s));            // door
    g.add(box(1.1 * s, 1.1 * s, 0.15, 0xbfefff, -1.8 * s, 2.4 * s, 2.55 * s));   // windows
    g.add(box(1.1 * s, 1.1 * s, 0.15, 0xbfefff, 1.8 * s, 2.4 * s, 2.55 * s));
    g.position.set(x, y, z); g.rotation.y = rot;
    this.scene.add(g);
    this.addCollider(x, z, 3.6 * s);
    return g;
  }
  npc(x, z, shirt, label) {
    const g = new THREE.Group();
    const y = groundHeight(x, z);
    g.add(cyl(0.42, 0.55, 1.15, shirt)).children;
    g.children[0].position.y = 0.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), mat(0xffcf9e));
    head.position.y = 1.95; head.castShadow = true; g.add(head);
    const hat = cyl(0.62, 0.66, 0.16, 0xf7e731); hat.position.y = 2.28; g.add(hat);
    const sign = textSprite(label); sign.position.y = 3.6; g.add(sign);
    g.position.set(x, y, z);
    this.scene.add(g);
    (this.animated.npcs ??= []).push({ group: g, sign, baseY: y });
    return g;
  }
  buildTown() {
    const { x, z } = LANDMARKS.market;
    const rand = seededRandom(7);
    const spots = [[-13, -6], [-13, 6], [13, -6], [13, 6], [-7, -13], [7, -13], [-20, 0], [20, 0], [-7, 13], [7, 13]];
    spots.forEach(([dx, dz], i) => {
      this.house(x + dx, z + dz, Math.atan2(-dx, -dz),
        COLORS.roof[i % COLORS.roof.length], COLORS.wall[i % COLORS.wall.length], 0.9 + rand() * 0.35);
    });
    // Market stalls with striped awnings around the plaza.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const sx = x + Math.cos(a) * 9, sz = z + Math.sin(a) * 9;
      const stall = new THREE.Group();
      stall.add(box(3.2, 1.1, 1.8, 0xa9743f, 0, 0.55, 0));
      const awn = box(3.8, 0.18, 2.6, COLORS.roof[i % COLORS.roof.length], 0, 2.5, 0);
      awn.rotation.x = 0.22; stall.add(awn);
      for (const px of [-1.6, 1.6]) stall.add(box(0.16, 2.5, 0.16, 0x7a4a21, px, 1.25, 0.9));
      for (let f = 0; f < 5; f++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), mat([0xff9f43, 0xee5253, 0xf7e731][f % 3]));
        fruit.position.set(-1.2 + f * 0.6, 1.35, 0); stall.add(fruit);
      }
      stall.position.set(sx, groundHeight(sx, sz), sz);
      stall.rotation.y = -a + Math.PI / 2;
      this.scene.add(stall);
      this.addCollider(sx, sz, 2.0);
    }
    // Plaza fountain.
    const fy = groundHeight(x, z);
    const basin = cyl(3.4, 3.8, 0.9, 0xb8c4ce, 18); basin.position.set(x, fy + 0.45, z); this.scene.add(basin);
    const water = cyl(3.0, 3.0, 0.25, 0x48c7e8, 18); water.position.set(x, fy + 0.95, z); this.scene.add(water);
    const spire = cyl(0.25, 0.45, 2.6, 0xb8c4ce); spire.position.set(x, fy + 2.0, z); this.scene.add(spire);
    this.addCollider(x, z, 4.0);
    this.npc(x + 4.5, z + 3, 0xff9f43, '!');
  }
  buildLighthouse() {
    const { x, z } = LANDMARKS.lighthouse;
    const y = groundHeight(x, z);
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const seg = cyl(2.5 - i * 0.28, 2.8 - i * 0.28, 3.4, i % 2 ? 0xffffff : 0xee5253, 14);
      seg.position.y = 1.7 + i * 3.4; g.add(seg);
    }
    const lamp = cyl(1.5, 1.5, 2.0, 0xffe27a, 12); lamp.position.y = 18.2; g.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 12), mat(0x2f3542));
    cap.position.y = 20.3; cap.castShadow = true; g.add(cap);
    const beamGeo = new THREE.ConeGeometry(4.5, 34, 16, 1, true);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
      color: 0xfff3a0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    beam.rotation.z = Math.PI / 2 - 0.06; beam.position.set(17, 18.2, 0);
    const beamPivot = new THREE.Group(); beamPivot.add(beam); g.add(beamPivot);
    g.position.set(x, y, z);
    this.scene.add(g);
    this.animated.lighthouseBeam = beamPivot;
    this.addCollider(x, z, 3.4);
    this.house(x + 9, z + 7, -0.6, 0xee5253, 0xfff6e5, 0.85);
    this.npc(x + 5, z - 3, 0xee5253, '!');
  }
  buildWindmill() {
    const { x, z } = LANDMARKS.windmill;
    const y = groundHeight(x, z);
    const g = new THREE.Group();
    const tower = cyl(2.2, 3.4, 11, 0xfff6e5, 12); tower.position.y = 5.5; g.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 3.0, 12), mat(0xff9f43));
    cap.position.y = 12.4; cap.castShadow = true; g.add(cap);
    const blades = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const blade = box(1.1, 6.4, 0.14, 0xffffff, 0, 3.4, 0);
      const holder = new THREE.Group(); holder.add(blade);
      holder.rotation.z = (i / 4) * Math.PI * 2;
      blades.add(holder);
    }
    blades.position.set(0, 10.6, 2.6);
    g.add(blades);
    g.position.set(x, y, z); g.rotation.y = 0.5;
    this.scene.add(g);
    this.animated.windmill = blades;
    this.addCollider(x, z, 3.8);
    // Wheat field: instanced golden tufts.
    const rand = seededRandom(21);
    const wheat = new THREE.InstancedMesh(new THREE.ConeGeometry(0.35, 1.5, 5), mat(0xf2c94c), 130);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 130; i++) {
      const wx = x - 13 + rand() * 24, wz = z + 9 + rand() * 13;
      m4.makeTranslation(wx, groundHeight(wx, wz) + 0.7, wz);
      wheat.setMatrixAt(i, m4);
    }
    this.scene.add(wheat);
    this.house(x - 11, z - 6, 0.9, 0xf7e731, 0xfff6e5, 0.9);
    this.npc(x + 4, z + 4, 0xf2c94c, '!');
  }
  buildVolcano() {
    const { x, z } = LANDMARKS.volcano;
    const topY = groundHeight(x, z);
    const lava = cyl(3.2, 4.2, 1.2, 0xff5722, 14);
    lava.material = new THREE.MeshBasicMaterial({ color: 0xff6b35 });
    lava.position.set(x, topY - 0.4, z);
    this.scene.add(lava);
    this.animated.lava = lava;
    // Lookout platform + telescope on the south slope (quest drop-off).
    const lx = x, lz = z + 24, ly = groundHeight(lx, lz);
    const deck = box(7, 0.5, 7, 0xa9743f, lx, ly + 0.25, lz); this.scene.add(deck);
    const scope = cyl(0.28, 0.36, 2.4, 0xf7e731); scope.rotation.x = -0.7;
    scope.position.set(lx + 1.6, ly + 1.6, lz); this.scene.add(scope);
    this.npc(lx - 2, lz + 1, 0x8e44ad, '!');
    LANDMARKS.volcano.dropX = lx; LANDMARKS.volcano.dropZ = lz;
    // Smoke puffs rising from the crater.
    const smoke = [];
    const smokeMat = new THREE.MeshLambertMaterial({ color: 0xf1f2f6, transparent: true, opacity: 0.75 });
    for (let i = 0; i < 14; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.6 + i * 0.22, 10, 8), smokeMat);
      puff.position.set(x, topY + 2 + i * 2.1, z);
      this.scene.add(puff); smoke.push(puff);
    }
    this.animated.smoke = smoke;
    this.animated.volcanoTop = { x, z, y: topY };
  }
  buildDock() {
    const { x, z } = LANDMARKS.dock;
    for (let i = 0; i < 7; i++) {
      const px = x + i * 2.2, pz = z + i * 1.1;
      const plank = box(2.4, 0.35, 4.4, 0xa9743f, px, 0.75, pz);
      plank.rotation.y = -0.46; this.scene.add(plank);
      for (const s of [-1.8, 1.8]) {
        const post = cyl(0.18, 0.18, 1.8, 0x7a4a21);
        post.position.set(px + Math.sin(0.46) * s, 0.1, pz + Math.cos(0.46) * s);
        this.scene.add(post);
      }
    }
    this.house(x - 8, z - 6, 2.4, 0x48dbfb, 0xe8f6ff, 0.85);
    this.npc(x - 3, z + 2, 0x0984e3, '!');
  }
  buildTurtleIsle() {
    const { x, z } = LANDMARKS.isle2;
    const spots = [[-9, -7], [9, -7], [-11, 5], [11, 5], [0, -13], [-5, 12], [6, 12]];
    spots.forEach(([dx, dz], i) => {
      this.house(x + dx, z + dz, Math.atan2(-dx, -dz),
        COLORS.roof[(i + 2) % COLORS.roof.length], COLORS.wall[i % COLORS.wall.length], 0.85);
    });
    // Giant turtle statue — the island's namesake landmark.
    const ty = groundHeight(x, z - 2);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(4.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x1dd1a1));
    shell.position.set(x, ty + 0.4, z - 2); shell.castShadow = true; this.scene.add(shell);
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), mat(0x55d68f));
    head.position.set(x, ty + 1.6, z + 3.4); this.scene.add(head);
    this.addCollider(x, z - 2, 5.2);
    // West dock for arriving boats.
    for (let i = 0; i < 6; i++) {
      const plank = box(4.2, 0.35, 2.4, 0xa9743f, x - 30 - i * 2.1, 0.75, z);
      this.scene.add(plank);
    }
    this.npc(x + 4, z + 4, 0x00b894, '!');
  }
  scatterNature() {
    const rand = seededRandom(99);
    const spots = [];
    let guard = 0;
    while (spots.length < 250 && guard++ < 6000) {
      const onIsle2 = rand() < 0.18;
      const x = onIsle2 ? WORLD.isle2.x + (rand() - 0.5) * 70 : (rand() - 0.5) * 210;
      const z = onIsle2 ? WORLD.isle2.z + (rand() - 0.5) * 70 : (rand() - 0.5) * 170;
      const h = groundHeight(x, z);
      if (h < 0.9 || h > 11) continue;
      if (Object.values(LANDMARKS).some(p => Math.hypot(x - p.x, z - p.z) < 19)) continue;
      spots.push({ x, z, h, palm: h < 3.2 && rand() < 0.75, s: 0.55 + rand() * 0.5, rot: rand() * 6.28 });
    }
    const palms = spots.filter(s => s.palm), pines = spots.filter(s => !s.palm);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const place = (mesh, list, dy) => {
      list.forEach((s, i) => {
        e.set(0, s.rot, 0); q.setFromEuler(e);
        v.set(s.x, s.h + dy * s.s, s.z); sc.set(s.s, s.s, s.s);
        m4.compose(v, q, sc); mesh.setMatrixAt(i, m4);
      });
      mesh.castShadow = true; this.scene.add(mesh);
    };
    place(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 4.6, 6), mat(COLORS.trunk), palms.length), palms, 2.3);
    place(new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 1.6, 7), mat(0x27ae60), palms.length), palms, 5.0);
    place(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.4, 2.4, 6), mat(COLORS.trunk), pines.length), pines, 1.2);
    place(new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 4.6, 8), mat(0x1e8449), pines.length), pines, 4.2);
    // Rocks + flowers for ground detail.
    const rocks = [];
    guard = 0;
    while (rocks.length < 90 && guard++ < 2000) {
      const x = (rand() - 0.5) * 230, z = (rand() - 0.5) * 180;
      const h = groundHeight(x, z);
      if (h < 0.3) continue;
      rocks.push({ x, z, h, s: 0.5 + rand() * 1.4, rot: rand() * 6.28 });
    }
    place(new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.9), mat(0x9aa0ae), rocks.length),
      rocks.map(r => ({ ...r, palm: false })), 0.3);
  }
  buildCoins() {
    // 50 coins strung along the delivery routes and landmark approaches.
    const routes = [
      [[0, 46], [-24, 40], [-48, 26], [-70, 12]], [[-70, 12], [-40, -6], [0, -20], [40, -18], [58, -12]],
      [[58, -12], [36, -26], [16, -34], [8, -28]], [[8, -28], [24, 6], [44, 38], [60, 56]],
      [[150, 66], [168, 58], [178, 66], [186, 76]], [[0, 46], [0, 20], [2, -8], [6, -30]],
    ];
    const pts = [];
    for (const route of routes) {
      const curve = new THREE.CatmullRomCurve3(route.map(([x, z]) => new THREE.Vector3(x, 0, z)));
      const n = Math.ceil(COIN_COUNT / routes.length);
      for (let i = 0; i < n && pts.length < COIN_COUNT; i++) {
        const p = curve.getPoint((i + 0.5) / n);
        const off = (i % 2 ? 2.6 : -2.6);
        pts.push({ x: p.x + off, z: p.z + off * 0.4, taken: false });
      }
    }
    while (pts.length < COIN_COUNT) pts.push({ x: pts.length - 25, z: 30, taken: false });
    this.coinPositions = pts;
    const geo = new THREE.CylinderGeometry(0.85, 0.85, 0.22, 18);
    geo.rotateX(Math.PI / 2);
    this.coinMesh = new THREE.InstancedMesh(geo,
      new THREE.MeshLambertMaterial({ color: 0xffd32a, emissive: 0x8a6d00 }), COIN_COUNT);
    this.scene.add(this.coinMesh);
    this.refreshCoins(0);
  }
  refreshCoins(time) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    this.coinPositions.forEach((c, i) => {
      const bob = Math.sin(time * 2.4 + i) * 0.25;
      e.set(0, time * 2.2 + i * 0.7, 0); q.setFromEuler(e);
      v.set(c.x, Math.max(groundHeight(c.x, c.z), 0.4) + 1.5 + bob, c.z);
      const s = c.taken ? 0.0001 : 1;
      sc.set(s, s, s);
      m4.compose(v, q, sc);
      this.coinMesh.setMatrixAt(i, m4);
    });
    this.coinMesh.instanceMatrix.needsUpdate = true;
  }
  buildClouds() {
    const rand = seededRandom(5);
    this.animated.clouds = [];
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 16; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + Math.floor(rand() * 3);
      for (let p = 0; p < puffs; p++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(2.4 + rand() * 2.4, 10, 8), cloudMat);
        s.position.set(p * 3.2 - puffs * 1.6, rand() * 1.2, rand() * 2 - 1);
        s.scale.y = 0.55;
        cloud.add(s);
      }
      cloud.position.set(-140 + rand() * 380, 42 + rand() * 18, -110 + rand() * 220);
      this.scene.add(cloud);
      this.animated.clouds.push(cloud);
    }
  }
  buildBeam() {
    // Quest target light beam + ground ring: the route made visible.
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.4, 60, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd32a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 30;
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.1, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd32a, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25;
    const star = textSprite('★', '#f39c12'); star.position.y = 7; star.scale.set(3.4, 3.4, 1);
    this.beamGroup = new THREE.Group();
    this.beamGroup.add(beam, ring, star);
    this.scene.add(this.beamGroup);
    this.animated.beamStar = star;
  }
  setBeamTarget(x, z) {
    this.beamGroup.position.set(x, Math.max(groundHeight(x, z), 0.2), z);
    this.beamGroup.visible = true;
  }
  hideBeam() { this.beamGroup.visible = false; }
  update(time, dt) {
    const a = this.animated;
    if (a.windmill) a.windmill.rotation.z += dt * 0.9;
    if (a.lighthouseBeam) a.lighthouseBeam.rotation.y = time * 0.45;
    if (a.sea) a.sea.position.y = Math.sin(time * 0.8) * 0.07;
    a.foam?.forEach((f, i) => { f.material.opacity = 0.25 + Math.sin(time * 1.6 + i * 2) * 0.12; });
    a.clouds?.forEach((c, i) => { c.position.x += dt * (1.1 + (i % 4) * 0.35); if (c.position.x > 270) c.position.x = -160; });
    if (a.smoke && a.volcanoTop) {
      a.smoke.forEach((puff, i) => {
        const t = (time * 0.14 + i / a.smoke.length) % 1;
        puff.position.set(a.volcanoTop.x + t * 9, a.volcanoTop.y + 2 + t * 26, a.volcanoTop.z + t * 3);
        const s = 0.7 + t * 1.6; puff.scale.set(s, s, s);
      });
    }
    a.npcs?.forEach((n, i) => { n.sign.position.y = 3.6 + Math.sin(time * 2.6 + i * 1.7) * 0.22; });
    if (a.beamStar) a.beamStar.position.y = 7 + Math.sin(time * 2.2) * 0.5;
    this.refreshCoins(time);
  }
}
