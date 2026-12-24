// Builds the whole archipelago from soft, rounded primitives: smooth
// terrain, pastel sea, curved roads, the market town, lighthouse, windmill,
// volcano, dock, Turtle Isle village, instanced round trees / palms /
// boulders / coins, fluffy clouds, NPCs and the quest light beam.
// Visual direction: healing pastel island — spheres, capsules, tori and
// rounded boxes everywhere; no sharp low-poly edges.
import * as THREE from 'three';
import { WORLD, LANDMARKS, COLORS, COIN_COUNT } from '../core/Constants.js';
import { groundHeight, seededRandom } from './Terrain.js';

const mat = (color, opts = {}) =>
  new THREE.MeshLambertMaterial({ color, ...opts });
function mesh(geo, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z); m.castShadow = false; m.receiveShadow = true;
  return m;
}
// Rounded box via an extruded rounded rectangle with bevel — soft corners
// on every building, crate and plank.
function rbox(w, h, d, r, color, x = 0, y = 0, z = 0) {
  r = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  const s = new THREE.Shape(), hw = w / 2 - r, hh = h / 2 - r;
  s.moveTo(-hw - r, -hh); // start at bottom-left arc
  s.absarc(-hw, -hh, r, Math.PI, Math.PI * 1.5, false);
  s.absarc(hw, -hh, r, Math.PI * 1.5, Math.PI * 2, false);
  s.absarc(hw, hh, r, 0, Math.PI * 0.5, false);
  s.absarc(-hw, hh, r, Math.PI * 0.5, Math.PI, false);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.01, d - 2 * r), bevelEnabled: true,
    bevelThickness: r, bevelSize: r * 0.92, bevelSegments: 1, curveSegments: 4,
  });
  geo.center();
  return mesh(geo, color, x, y, z);
}
function ball(r, color, x = 0, y = 0, z = 0, sy = 1) {
  const m = mesh(new THREE.SphereGeometry(r, 11, 8), color, x, y, z);
  m.scale.y = sy;
  return m;
}
function cyl(rt, rb, h, color, seg = 16) {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color);
}
function torus(R, t, color, x = 0, y = 0, z = 0) {
  return mesh(new THREE.TorusGeometry(R, t, 8, 16), color, x, y, z);
}
function textSprite(text, bg = '#ffb26b') {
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
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class LevelBuilder {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.animated = {};
    this.coinPositions = [];
    this.buildTerrain(); this.buildSea(); this.buildRoads();
    this.buildTown(); this.buildLighthouse(); this.buildWindmill();
    this.buildVolcano(); this.buildDock(); this.buildTurtleIsle();
    this.scatterNature(); this.buildCoins(); this.buildClouds(); this.buildBeam();
  }
  addCollider(x, z, r) { this.colliders.push({ x, z, r }); }

  buildTerrain() {
    const W = 380, D = 300, SEG = 105;
    const geo = new THREE.PlaneGeometry(W, D, SEG, Math.round(SEG * D / W));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color(COLORS.sand), cGrass = new THREE.Color(COLORS.grass),
      cDry = new THREE.Color(COLORS.grassDry), cRock = new THREE.Color(COLORS.rock),
      cLava = new THREE.Color(0x8a7a86), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 40, z = pos.getZ(i);
      const h = groundHeight(x, z);
      pos.setX(i, x); pos.setY(i, h);
      // Wide smoothstep blends: beach melts into meadow, meadow into rock.
      tmp.copy(cSand).lerp(cGrass, smooth(0.25, 2.1, h));
      tmp.lerp(cDry, smooth(3.2, 7.5, h) * 0.8);
      tmp.lerp(cRock, smooth(7.5, 14, h));
      tmp.lerp(cLava, smooth(15, 24, h));
      const vary = 1 + Math.sin(x * 0.9 + z * 1.3) * 0.018; // gentle mottling
      colors.set([tmp.r * vary, tmp.g * vary, tmp.b * vary], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo,
      new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    this.scene.add(ground);
  }
  buildSea() {
    const sea = new THREE.Mesh(
      new THREE.CircleGeometry(460, 48),
      new THREE.MeshLambertMaterial({ color: COLORS.sea, transparent: true, opacity: 0.8 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(40, WORLD.waterY, 0);
    this.scene.add(sea);
    this.animated.sea = sea;
    // Two soft foam rings hugging both shores.
    this.animated.foam = [];
    const foam = (cx, cz, rx, rz, op) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.965, 1.0, 96),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.scale.set(rx, rz, 1);
      ring.position.set(cx, 0.06, cz); this.scene.add(ring);
      this.animated.foam.push(ring);
    };
    foam(0, 0, WORLD.islandRx * 1.015, WORLD.islandRz * 1.015, 0.4);
    foam(0, 0, WORLD.islandRx * 1.07, WORLD.islandRz * 1.07, 0.18);
    foam(WORLD.isle2.x, WORLD.isle2.z, WORLD.isle2.r * 1.03, WORLD.isle2.r * 1.03, 0.4);
    foam(WORLD.isle2.x, WORLD.isle2.z, WORLD.isle2.r * 1.1, WORLD.isle2.r * 1.1, 0.18);
  }
  ribbon(points, width, color, lift = 0.09) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const N = Math.max(32, points.length * 18);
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
    const ringPts = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      ringPts.push([Math.cos(a) * 66, Math.sin(a) * 50]);
    }
    ringPts.push(ringPts[0]);
    this.ribbon(ringPts, 5.2, 0x9298ab);
    this.ribbon([[0, 46], [-24, 40], [-48, 26], [-70, 12]], 3.6, 0xe8d29e);
    this.ribbon([[0, 46], [26, 30], [46, 4], [58, -12]], 3.6, 0xe8d29e);
    this.ribbon([[0, 46], [4, 16], [6, -14], [8, -38]], 3.6, 0xe8d29e);
    this.ribbon([[0, 46], [28, 54], [52, 58], [62, 58]], 3.6, 0xe8d29e);
    // Rounded capsule dashes on the ring road read as "route" in screenshots.
    const dashGeo = new THREE.CapsuleGeometry(0.32, 1.5, 2, 8);
    dashGeo.rotateX(Math.PI / 2); dashGeo.scale(1, 0.22, 1);
    const dashes = new THREE.InstancedMesh(dashGeo, mat(0xffffff), 64);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
      v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const x = Math.cos(a) * 66, z = Math.sin(a) * 50;
      const tx = -Math.sin(a) * 66, tz = Math.cos(a) * 50;
      e.set(0, Math.atan2(tx, tz), 0); q.setFromEuler(e);
      v.set(x, Math.max(groundHeight(x, z), 0.1) + 0.17, z);
      m4.compose(v, q, sc); dashes.setMatrixAt(i, m4);
    }
    this.scene.add(dashes);
  }
  house(x, z, rot, roofColor, wallColor, s = 1) {
    const g = new THREE.Group();
    const y = groundHeight(x, z);
    const body = rbox(6 * s, 4 * s, 5 * s, 0.55 * s, wallColor, 0, 2 * s, 0);
    body.castShadow = true; g.add(body);
    // Domed mushroom roof with a soft eave ring and finial ball.
    const roof = mesh(new THREE.ConeGeometry(4.7 * s, 3.0 * s, 18), roofColor, 0, 5.4 * s, 0);
    roof.castShadow = true;
    roof.scale.z = 0.88; g.add(roof);
    const eave = torus(4.35 * s, 0.34 * s, roofColor, 0, 4.05 * s, 0);
    eave.rotation.x = Math.PI / 2; eave.scale.set(1, 0.88, 1); g.add(eave);
    g.add(ball(0.42 * s, 0xffffff, 0, 7.05 * s, 0));
    // Arched door: rounded slab + half-dome top.
    g.add(rbox(1.25 * s, 2.1 * s, 0.24, 0.3 * s, 0xa9744f, 0, 1.05 * s, 2.52 * s));
    // Round windows with torus frames and flower boxes.
    for (const wx of [-1.85, 1.85]) {
      const win = ball(0.6 * s, 0xcdf1ff, wx * s, 2.55 * s, 2.5 * s); win.scale.z = 0.3; g.add(win);
      g.add(torus(0.58 * s, 0.11 * s, 0xffffff, wx * s, 2.55 * s, 2.56 * s));
      const blooms = ball(0.42 * s, 0xff9ecb, wx * s, 1.95 * s, 2.62 * s, 0.62);
      blooms.scale.x = 1.7; g.add(blooms);
    }
    // Puff chimney with a smoke ball.
    g.add(cyl(0.34 * s, 0.42 * s, 1.5 * s, 0xd8cfc8, 14)).children;
    g.children[g.children.length - 1].position.set(1.9 * s, 6.1 * s, -0.8 * s);
    g.position.set(x, y, z); g.rotation.y = rot;
    this.scene.add(g);
    this.addCollider(x, z, 3.6 * s);
    return g;
  }
  npc(x, z, shirt, label) {
    const g = new THREE.Group();
    const y = groundHeight(x, z);
    const body = mesh(new THREE.CapsuleGeometry(0.52, 0.7, 6, 14), shirt, 0, 0.95, 0);
    body.castShadow = true; g.add(body);
    const head = ball(0.46, 0xffd9ae, 0, 2.0, 0); head.castShadow = true; g.add(head);
    for (const sx of [-1, 1]) g.add(ball(0.13, 0xffb3ba, sx * 0.3, 1.88, 0.36, 0.8)); // cheeks
    const hat = ball(0.5, 0xffe082, 0, 2.32, 0, 0.55); g.add(hat);
    const brim = torus(0.52, 0.1, 0xffe082, 0, 2.3, 0); brim.rotation.x = Math.PI / 2; g.add(brim);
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
    // Market stalls with curved scalloped canopies around the plaza.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const sx = x + Math.cos(a) * 9, sz = z + Math.sin(a) * 9;
      const stall = new THREE.Group();
      const counter = rbox(3.2, 1.1, 1.8, 0.3, 0xb98a5a, 0, 0.55, 0);
      counter.castShadow = true; stall.add(counter);
      const canopyGeo = new THREE.CylinderGeometry(2.1, 2.1, 3.9, 14, 1, true, 0, Math.PI);
      const canopy = new THREE.Mesh(canopyGeo,
        mat(COLORS.roof[i % COLORS.roof.length], { side: THREE.DoubleSide }));
      canopy.rotation.z = Math.PI / 2; canopy.rotation.y = Math.PI / 2;
      canopy.position.y = 2.45; canopy.scale.set(1, 1, 0.62); canopy.castShadow = true;
      stall.add(canopy);
      for (let scI = 0; scI < 4; scI++) // scalloped edge balls
        stall.add(ball(0.34, 0xffffff, -1.55 + scI * 1.03, 2.5, 1.28, 0.85));
      for (const px of [-1.6, 1.6]) {
        const pole = cyl(0.1, 0.1, 2.5, 0xa9744f, 10); pole.position.set(px, 1.25, 0.9); stall.add(pole);
      }
      for (let f = 0; f < 3; f++)
        stall.add(ball(0.38, [0xffb26b, 0xff8a80, 0xffe082][f % 3], -1.0 + f * 1.0, 1.4, 0));
      stall.position.set(sx, groundHeight(sx, sz), sz);
      stall.rotation.y = -a + Math.PI / 2;
      this.scene.add(stall);
      this.addCollider(sx, sz, 2.0);
    }
    // Plaza fountain with torus rim and droplet balls.
    const fy = groundHeight(x, z);
    const basin = cyl(3.3, 3.7, 0.9, 0xc9d6e2, 20); basin.position.set(x, fy + 0.45, z); this.scene.add(basin);
    const rim = torus(3.3, 0.28, 0xe4eef7, x, fy + 0.92, z); rim.rotation.x = Math.PI / 2; this.scene.add(rim);
    const water = cyl(3.0, 3.0, 0.22, 0x7fd4e8, 20); water.position.set(x, fy + 0.92, z); this.scene.add(water);
    const spire = mesh(new THREE.CapsuleGeometry(0.3, 1.7, 6, 12), 0xc9d6e2, x, fy + 1.9, z); this.scene.add(spire);
    this.scene.add(ball(0.5, 0x9fe3f5, x, fy + 3.25, z, 0.9));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.scene.add(ball(0.2, 0xcdf1ff, x + Math.cos(a) * 1.7, fy + 2.3 - Math.abs(Math.sin(a)) * 0.5, z + Math.sin(a) * 1.7));
    }
    this.addCollider(x, z, 4.0);
    this.npc(x + 4.5, z + 3, 0xffb26b, '!');
  }
  buildLighthouse() {
    const { x, z } = LANDMARKS.lighthouse;
    const y = groundHeight(x, z);
    const g = new THREE.Group();
    const base = cyl(3.3, 3.8, 1.1, 0xd8cfc8, 18); base.position.y = 0.55; g.add(base);
    for (let i = 0; i < 5; i++) {
      const seg = cyl(2.45 - i * 0.27, 2.72 - i * 0.27, 3.4, i % 2 ? 0xfff8ee : 0xff8a80, 18);
      seg.castShadow = true;
      seg.position.y = 1.7 + i * 3.4 + 0.6; g.add(seg);
      const ring = torus(2.6 - i * 0.27, 0.17, i % 2 ? 0xff8a80 : 0xfff8ee, 0, 3.3 + i * 3.4 + 0.6, 0);
      ring.rotation.x = Math.PI / 2; g.add(ring);
    }
    const gallery = torus(1.85, 0.24, 0x7a8699, 0, 18.35, 0); gallery.rotation.x = Math.PI / 2; g.add(gallery);
    const lamp = ball(1.45, 0xffe9a3, 0, 19.4, 0, 0.95);
    lamp.material = new THREE.MeshLambertMaterial({ color: 0xffe9a3, emissive: 0xcc9420 });
    g.add(lamp);
    const cap = ball(1.9, 0x5b6b82, 0, 20.6, 0, 0.62); g.add(cap);
    g.add(ball(0.34, 0xffd98a, 0, 21.85, 0));
    // Arched door + round windows up the tower.
    g.add(rbox(1.15, 2.0, 0.24, 0.3, 0xa9744f, 0, 1.55, 2.72));
    for (let i = 0; i < 3; i++) {
      const win = cyl(0.42, 0.42, 0.16, 0xcdf1ff, 18);
      win.rotation.x = Math.PI / 2;
      win.position.set(0, 6.4 + i * 4.6, 2.42 - i * 0.38); g.add(win);
      g.add(torus(0.42, 0.09, 0xffffff, 0, 6.4 + i * 4.6, 2.48 - i * 0.38));
    }
    const beamGeo = new THREE.ConeGeometry(4.5, 34, 24, 1, true);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
      color: 0xfff3a0, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false }));
    beam.rotation.z = Math.PI / 2 - 0.06; beam.position.set(17, 19.4, 0);
    const beamPivot = new THREE.Group(); beamPivot.add(beam); g.add(beamPivot);
    g.position.set(x, y, z);
    this.scene.add(g);
    this.animated.lighthouseBeam = beamPivot;
    this.addCollider(x, z, 3.4);
    this.house(x + 9, z + 7, -0.6, 0xff8a80, 0xfff8ee, 0.85);
    this.npc(x + 5, z - 3, 0xff8a80, '!');
  }
  buildWindmill() {
    const { x, z } = LANDMARKS.windmill;
    const y = groundHeight(x, z);
    const g = new THREE.Group();
    const tower = cyl(2.3, 3.5, 11, 0xfff8ee, 18); tower.castShadow = true;
    tower.position.y = 5.5; g.add(tower);
    const skirt = torus(3.45, 0.4, 0xf2d8b8, 0, 0.5, 0); skirt.rotation.x = Math.PI / 2; g.add(skirt);
    const cap = ball(3.0, 0xffb26b, 0, 11.5, 0, 0.72); cap.castShadow = true; g.add(cap);
    g.add(ball(0.4, 0xffffff, 0, 13.8, 0));
    g.add(rbox(1.15, 2.0, 0.24, 0.3, 0xa9744f, 0, 1.05, 3.28));
    for (const wy of [4.6, 7.6]) {
      const win = cyl(0.5, 0.5, 0.16, 0xcdf1ff, 18);
      win.rotation.x = Math.PI / 2; win.position.set(0, wy, 3.05 - (wy - 4.6) * 0.1); g.add(win);
      g.add(torus(0.5, 0.1, 0xffffff, 0, wy, 3.12 - (wy - 4.6) * 0.1));
    }
    // Rounded paddle blades with pastel tips.
    const blades = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const holder = new THREE.Group();
      holder.add(rbox(0.34, 6.6, 0.2, 0.15, 0xb98a5a, 0, 3.3, 0));
      holder.add(rbox(1.5, 4.6, 0.16, 0.6, 0xffffff, 0.85, 4.1, 0));
      holder.add(ball(0.42, COLORS.roof[i % COLORS.roof.length], 0.85, 6.35, 0, 0.85));
      holder.rotation.z = (i / 4) * Math.PI * 2 + 0.4;
      blades.add(holder);
    }
    blades.add(ball(0.72, 0xffb26b, 0, 0, 0.15, 0.9));
    blades.position.set(0, 10.4, 2.9);
    g.add(blades);
    g.position.set(x, y, z); g.rotation.y = 0.5;
    this.scene.add(g);
    this.animated.windmill = blades;
    this.addCollider(x, z, 3.8);
    // Wheat field: instanced soft golden capsules.
    const rand = seededRandom(21);
    const wheatGeo = new THREE.CapsuleGeometry(0.3, 0.9, 2, 6);
    const wheat = new THREE.InstancedMesh(wheatGeo, mat(0xf6d98a), 90);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 90; i++) {
      const wx = x - 13 + rand() * 24, wz = z + 9 + rand() * 13;
      m4.makeTranslation(wx, groundHeight(wx, wz) + 0.75, wz);
      wheat.setMatrixAt(i, m4);
    }
    this.scene.add(wheat);
    this.house(x - 11, z - 6, 0.9, 0xffe082, 0xfff8ee, 0.9);
    this.npc(x + 4, z + 4, 0xf6d98a, '!');
  }
  buildVolcano() {
    const { x, z } = LANDMARKS.volcano;
    const topY = groundHeight(x, z);
    const lava = ball(3.9, 0xff8a5c, x, topY - 0.9, z, 0.32);
    lava.material = new THREE.MeshLambertMaterial({ color: 0xff8a5c, emissive: 0xb23c10 });
    this.scene.add(lava);
    this.animated.lava = lava;
    const craterRim = torus(4.1, 0.75, 0xa08a96, x, topY - 0.35, z);
    craterRim.rotation.x = Math.PI / 2; craterRim.scale.set(1, 1, 0.55); this.scene.add(craterRim);
    // Lookout deck (rounded) + telescope on the south slope.
    const lx = x, lz = z + 24, ly = groundHeight(lx, lz);
    this.scene.add(rbox(7, 0.55, 7, 0.26, 0xb98a5a, lx, ly + 0.28, lz));
    for (const [px, pz] of [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]])
      this.scene.add(ball(0.34, 0xffd98a, lx + px, ly + 0.85, lz + pz));
    const scope = mesh(new THREE.CapsuleGeometry(0.34, 1.8, 6, 12), 0xffe082, lx + 1.6, ly + 1.7, lz);
    scope.rotation.x = -0.7; this.scene.add(scope);
    this.npc(lx - 2, lz + 1, 0xc39bd3, '!');
    LANDMARKS.volcano.dropX = lx; LANDMARKS.volcano.dropZ = lz;
    // Fluffy smoke puffs rising from the crater.
    const smoke = [];
    const smokeMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
    for (let i = 0; i < 14; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.7 + i * 0.22, 14, 10), smokeMat);
      puff.position.set(x, topY + 2 + i * 2.1, z);
      puff.scale.y = 0.78;
      this.scene.add(puff); smoke.push(puff);
    }
    this.animated.smoke = smoke;
    this.animated.volcanoTop = { x, z, y: topY };
  }
  buildDock() {
    const { x, z } = LANDMARKS.dock;
    for (let i = 0; i < 7; i++) {
      const px = x + i * 2.2, pz = z + i * 1.1;
      const plank = rbox(2.4, 0.38, 4.4, 0.18, 0xb98a5a, px, 0.78, pz);
      plank.rotation.y = -0.46; this.scene.add(plank);
      for (const s of [-1.8, 1.8]) {
        const post = cyl(0.2, 0.24, 1.9, 0xa9744f, 12);
        post.position.set(px + Math.sin(0.46) * s, 0.15, pz + Math.cos(0.46) * s);
        this.scene.add(post);
        this.scene.add(ball(0.3, 0xffd98a, px + Math.sin(0.46) * s, 1.18, pz + Math.cos(0.46) * s));
      }
    }
    // Life-ring buoy on a post at the dock head.
    const buoy = torus(0.75, 0.3, 0xff8a80, x + 1, 2.2, z - 2.6); this.scene.add(buoy);
    this.house(x - 8, z - 6, 2.4, 0x7fd4e8, 0xeef7ff, 0.85);
    this.npc(x - 3, z + 2, 0x5aa7d6, '!');
  }
  buildTurtleIsle() {
    const { x, z } = LANDMARKS.isle2;
    const spots = [[-9, -7], [9, -7], [-11, 5], [11, 5], [0, -13], [-5, 12], [6, 12]];
    spots.forEach(([dx, dz], i) => {
      this.house(x + dx, z + dz, Math.atan2(-dx, -dz),
        COLORS.roof[(i + 2) % COLORS.roof.length], COLORS.wall[i % COLORS.wall.length], 0.85);
    });
    // Giant turtle statue — domed shell with spots, head and flippers.
    const ty = groundHeight(x, z - 2);
    const shell = ball(4.6, 0x63d6ae, x, ty + 0.2, z - 2, 0.62);
    shell.castShadow = true; this.scene.add(shell);
    const belly = torus(4.3, 0.55, 0xf7e7bd, x, ty + 0.45, z - 2);
    belly.rotation.x = Math.PI / 2; belly.scale.set(1, 1, 0.5); this.scene.add(belly);
    const rand = seededRandom(31);
    for (let i = 0; i < 9; i++) {
      const a = rand() * Math.PI * 2, rr = 1.2 + rand() * 2.6;
      const spot = ball(0.55 + rand() * 0.5, 0x3fae87,
        x + Math.cos(a) * rr, ty + 0.2 + Math.sqrt(Math.max(0, 4.6 * 4.6 - rr * rr)) * 0.62, z - 2 + Math.sin(a) * rr, 0.4);
      this.scene.add(spot);
    }
    this.scene.add(ball(1.35, 0x8fe3b8, x, ty + 1.7, z + 3.6));
    for (const sx of [-1, 1]) {
      this.scene.add(ball(0.16, 0x3a3f4a, x + sx * 0.5, ty + 2.05, z + 4.75));
      this.scene.add(ball(0.28, 0xffb3ba, x + sx * 0.85, ty + 1.55, z + 4.55, 0.8));
      const flip = ball(1.5, 0x63d6ae, x + sx * 4.6, ty + 0.5, z + 1.4, 0.35);
      flip.scale.x = 1.5; flip.rotation.y = sx * 0.5; this.scene.add(flip);
    }
    this.addCollider(x, z - 2, 5.2);
    for (let i = 0; i < 6; i++)
      this.scene.add(rbox(4.2, 0.38, 2.4, 0.18, 0xb98a5a, x - 30 - i * 2.1, 0.78, z));
    this.npc(x + 4, z + 4, 0x63d6ae, '!');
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
      spots.push({ x, z, h, palm: h < 3.2 && rand() < 0.75, s: 0.6 + rand() * 0.55, rot: rand() * 6.28, lean: (rand() - 0.5) * 0.5 });
    }
    const palms = spots.filter(s => s.palm), trees = spots.filter(s => !s.palm);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
      v = new THREE.Vector3(), sc = new THREE.Vector3();
    const inst = (geo, color, count, cast = false) => {
      const m = new THREE.InstancedMesh(geo, mat(color), count);
      m.castShadow = cast; this.scene.add(m); return m;
    };
    const set = (meshI, i, x, y, z, rx, ry, rz, sx, sy, sz) => {
      e.set(rx, ry, rz); q.setFromEuler(e); v.set(x, y, z); sc.set(sx, sy, sz);
      m4.compose(v, q, sc); meshI.setMatrixAt(i, m4);
    };
    // Palms: three-segment curved trunks + drooping ellipsoid fronds + coconuts.
    const trunkSegs = inst(new THREE.CylinderGeometry(0.2, 0.34, 2.9, 8), COLORS.trunk, palms.length * 2, true);
    const fronds = inst(new THREE.SphereGeometry(1, 10, 7), 0x4fbf7f, palms.length * 5);
    const nuts = inst(new THREE.SphereGeometry(0.34, 7, 5), 0xa9744f, palms.length);
    palms.forEach((s, i) => {
      const dx = Math.sin(s.rot) * s.lean, dz = Math.cos(s.rot) * s.lean;
      let px = s.x, pz = s.z, py = s.h;
      for (let k = 0; k < 2; k++) {
        const tilt = s.lean * (0.35 + k * 0.65);
        set(trunkSegs, i * 2 + k, px + dx * k * 1.5, py + 1.45 * s.s, pz + dz * k * 1.5,
          Math.cos(s.rot) * tilt, 0, -Math.sin(s.rot) * tilt, s.s, s.s, s.s);
        py += 2.65 * s.s;
      }
      const tx = px + dx * 2.4, tz = pz + dz * 2.4, ty = s.h + 5.35 * s.s;
      for (let f = 0; f < 5; f++) {
        const a = (f / 5) * Math.PI * 2 + s.rot;
        set(fronds, i * 5 + f,
          tx + Math.cos(a) * 1.25 * s.s, ty - 0.18 * s.s, tz + Math.sin(a) * 1.25 * s.s,
          Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45,
          0.62 * s.s, 0.27 * s.s, 1.55 * s.s);
      }
      set(nuts, i, tx + 0.4 * s.s, ty - 0.55 * s.s, tz, 0, 0, 0, s.s, s.s, s.s);
    });
    // Round trees: trunk + three-ball canopy clusters in two pastel greens.
    const trunks = inst(new THREE.CylinderGeometry(0.3, 0.48, 2.6, 9), COLORS.trunk, trees.length, true);
    const canopyA = inst(new THREE.SphereGeometry(1.95, 10, 7), 0x63c98a, trees.length, true);
    const canopyB = inst(new THREE.SphereGeometry(1.45, 9, 6), 0x7fd69b, trees.length);
    trees.forEach((s, i) => {
      set(trunks, i, s.x, s.h + 1.3 * s.s, s.z, 0, s.rot, 0, s.s, s.s, s.s);
      set(canopyA, i, s.x, s.h + 4.1 * s.s, s.z, 0, s.rot, 0, s.s, s.s * 0.92, s.s);
      set(canopyB, i, s.x + Math.cos(s.rot) * 1.5 * s.s, s.h + 3.45 * s.s, s.z + Math.sin(s.rot) * 1.5 * s.s,
        0, s.rot, 0, s.s, s.s * 0.9, s.s);
    });
    // Smooth boulders (squashed spheres, never faceted rocks).
    const rocks = [];
    guard = 0;
    while (rocks.length < 90 && guard++ < 2000) {
      const x = (rand() - 0.5) * 230, z = (rand() - 0.5) * 180;
      const h = groundHeight(x, z);
      if (h < 0.3) continue;
      rocks.push({ x, z, h, s: 0.5 + rand() * 1.3, rot: rand() * 6.28, squash: 0.55 + rand() * 0.4 });
    }
    const boulders = inst(new THREE.SphereGeometry(1, 9, 7), 0xb4b0c2, rocks.length, true);
    rocks.forEach((r, i) =>
      set(boulders, i, r.x, r.h + 0.25 * r.s, r.z, 0, r.rot, 0, r.s * 1.25, r.s * r.squash, r.s));
    // Pastel flower dots sprinkled on the meadows.
    const flowers = [];
    guard = 0;
    while (flowers.length < 120 && guard++ < 3000) {
      const x = (rand() - 0.5) * 210, z = (rand() - 0.5) * 170;
      const h = groundHeight(x, z);
      if (h < 1.1 || h > 8) continue;
      flowers.push({ x, z, h, s: 0.16 + rand() * 0.14 });
    }
    const flowerMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5),
      new THREE.MeshLambertMaterial({ color: 0xffffff }), flowers.length);
    const palette = [0xff9ecb, 0xffffff, 0xffe082, 0xc39bd3, 0xff8a80].map(c => new THREE.Color(c));
    flowers.forEach((f, i) => {
      set(flowerMesh, i, f.x, f.h + 0.22, f.z, 0, 0, 0, f.s, f.s * 0.75, f.s);
      flowerMesh.setColorAt(i, palette[i % palette.length]);
    });
    this.scene.add(flowerMesh);
  }
  buildCoins() {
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
    // Donut coins: torus ring reads soft from every angle.
    this.coinMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.62, 0.3, 7, 12),
      new THREE.MeshLambertMaterial({ color: 0xffd98a, emissive: 0x8a6d00 }),
      COIN_COUNT);
    this.scene.add(this.coinMesh);
    this.refreshCoins(0);
  }
  refreshCoins(time) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
      v = new THREE.Vector3(), sc = new THREE.Vector3();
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
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff, transparent: true, opacity: 0.95, emissive: 0x555555 });
    for (let i = 0; i < 16; i++) {
      const cloud = new THREE.Group();
      const puffs = 5;
      for (let p = 0; p < puffs; p++) {
        const r = 2.2 + rand() * 2.6;
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 7), cloudMat);
        const t = puffs === 1 ? 0.5 : p / (puffs - 1);
        s.position.set((t - 0.5) * puffs * 2.5, Math.sin(t * Math.PI) * 1.5 + rand() * 0.8, (rand() - 0.5) * 3.4);
        s.scale.y = 0.62;
        cloud.add(s);
      }
      cloud.position.set(-140 + rand() * 380, 44 + rand() * 18, -110 + rand() * 220);
      this.scene.add(cloud);
      this.animated.clouds.push(cloud);
    }
  }
  buildBeam() {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.4, 60, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 30;
    const ring = torus(3.65, 0.42, 0xffd98a, 0, 0.3, 0);
    ring.rotation.x = Math.PI / 2;
    ring.material = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.9 });
    const star = textSprite('★', '#ffb26b'); star.position.y = 7; star.scale.set(3.4, 3.4, 1);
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
    a.foam?.forEach((f, i) => { f.material.opacity = (i % 2 ? 0.13 : 0.32) + Math.sin(time * 1.6 + i * 2) * 0.09; });
    a.clouds?.forEach((c, i) => { c.position.x += dt * (1.1 + (i % 4) * 0.35); if (c.position.x > 270) c.position.x = -160; });
    if (a.smoke && a.volcanoTop) {
      a.smoke.forEach((puff, i) => {
        const t = (time * 0.14 + i / a.smoke.length) % 1;
        puff.position.set(a.volcanoTop.x + t * 9, a.volcanoTop.y + 2 + t * 26, a.volcanoTop.z + t * 3);
        const s = 0.7 + t * 1.6; puff.scale.set(s, s * 0.78, s);
      });
    }
    a.npcs?.forEach((n, i) => { n.sign.position.y = 3.6 + Math.sin(time * 2.6 + i * 1.7) * 0.22; });
    if (a.beamStar) a.beamStar.position.y = 7 + Math.sin(time * 2.2) * 0.5;
    this.refreshCoins(time);
  }
}
