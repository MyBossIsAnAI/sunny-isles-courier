// The red island car and the little sailboat. E enters/exits; driving is
// camera-relative arcade steering, boats float and bob on the sea.
import * as THREE from 'three';
import { VEHICLE, WORLD } from '../core/Constants.js';
import { state } from '../core/GameState.js';
import { groundHeight } from '../level/Terrain.js';


const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
function mesh(geo, c, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(c));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
// Rounded box via extruded rounded rectangle with bevel (soft corners).
function rbox(w, h, d, r, c, x = 0, y = 0, z = 0) {
  r = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  const s = new THREE.Shape(), hw = w / 2 - r, hh = h / 2 - r;
  s.moveTo(-hw - r, -hh);
  s.absarc(-hw, -hh, r, Math.PI, Math.PI * 1.5, false);
  s.absarc(hw, -hh, r, Math.PI * 1.5, Math.PI * 2, false);
  s.absarc(hw, hh, r, 0, Math.PI * 0.5, false);
  s.absarc(-hw, hh, r, Math.PI * 0.5, Math.PI, false);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.01, d - 2 * r), bevelEnabled: true,
    bevelThickness: r, bevelSize: r * 0.92, bevelSegments: 2, curveSegments: 6,
  });
  geo.center();
  return mesh(geo, c, x, y, z);
}
function ball(r, c, x = 0, y = 0, z = 0, sy = 1) {
  const m = mesh(new THREE.SphereGeometry(r, 14, 10), c, x, y, z);
  m.scale.y = sy;
  return m;
}
export class Vehicles {
  constructor(scene) {
    this.car = this.buildCar();
    this.carPos = { x: 7, z: 40, heading: -0.5, speed: 0 };
    this.boat = this.buildBoat();
    this.boatPos = { x: 76, z: 66, heading: 1.2, speed: 0 };
    scene.add(this.car, this.boat);
    this.sync(0);
  }
  buildCar() {
    // Bubble car: rounded body, domed glass cabin, torus wheels.
    const g = new THREE.Group();
    g.add(rbox(2.15, 0.95, 4.15, 0.42, 0xff3b30, 0, 0.82, 0));
    g.add(ball(1.02, 0xff6b35, 0, 0.95, 1.85, 0.72));            // rounded nose
    const cabin = ball(1.12, 0xcdf1ff, 0, 1.52, -0.3, 0.78);    // glass dome
    cabin.scale.z = 1.35; g.add(cabin);
    const roofBand = mesh(new THREE.TorusGeometry(1.08, 0.14, 10, 28), 0xff3b30, 0, 1.42, -0.3);
    roofBand.rotation.x = Math.PI / 2; roofBand.scale.set(1, 1.35, 1); g.add(roofBand);
    for (const sx of [-1, 1]) {
      g.add(ball(0.24, 0xffe9a3, sx * 0.68, 0.92, 2.28, 0.9));  // headlights
      g.add(ball(0.17, 0xffd21f, sx * 0.72, 0.92, -2.12, 0.9)); // tail lights
      const mirror = ball(0.2, 0xffd21f, sx * 1.18, 1.55, 0.55, 0.8); g.add(mirror);
    }
    const smile = mesh(new THREE.TorusGeometry(0.42, 0.09, 10, 24, Math.PI), 0xffffff, 0, 0.72, 2.42);
    smile.rotation.z = Math.PI; g.add(smile);                    // grille smile
    this.wheels = [];
    for (const [x, z] of [[-1.02, 1.35], [1.02, 1.35], [-1.02, -1.35], [1.02, -1.35]]) {
      const wheel = new THREE.Group();
      const tyre = mesh(new THREE.TorusGeometry(0.36, 0.2, 12, 24), 0x4a4f5e);
      tyre.rotation.y = Math.PI / 2; wheel.add(tyre);
      wheel.add(ball(0.24, 0xffffff, 0, 0, 0, 1));
      wheel.position.set(x, 0.52, z);
      const fender = ball(0.62, 0xff8c1a, x * 0.96, 0.78, z, 0.62); g.add(fender);
      g.add(wheel); this.wheels.push(wheel);
    }
    // Courier parcel sign on the roof so the car reads as "yours".
    g.add(rbox(1.35, 0.62, 0.95, 0.26, 0xffd21f, 0, 2.42, -0.3));
    g.add(ball(0.18, 0xff4fa3, 0, 2.82, -0.3));
    return g;
  }
  buildBoat() {
    // Round-hulled sailboat: squashed capsule hull, curved sail, flag ball.
    const g = new THREE.Group();
    const hull = mesh(new THREE.CapsuleGeometry(1.35, 3.4, 8, 20), 0x00a8cc, 0, 0.62, 0);
    hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.72); g.add(hull);
    const rim = mesh(new THREE.TorusGeometry(1.28, 0.2, 12, 32), 0xffffff, 0, 1.22, 0);
    rim.rotation.x = Math.PI / 2; rim.scale.set(1, 2.15, 0.6); g.add(rim);
    const deck = ball(1.15, 0xe8c493, 0, 1.12, 0, 0.32); deck.scale.z = 2.3; g.add(deck);
    g.add(ball(0.34, 0xff3b30, 0, 1.05, 3.05, 0.9));             // bow ball
    const mast = mesh(new THREE.CylinderGeometry(0.11, 0.17, 5.6, 14), 0xa9744f, 0, 3.9, 0.4);
    g.add(mast);
    g.add(ball(0.24, 0xffd98a, 0, 6.85, 0.4));
    // Billowing sail: quadratic curves instead of a straight triangle.
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.quadraticCurveTo(0.55, 2.3, 0, 4.6);
    sailShape.quadraticCurveTo(1.9, 2.6, 3.0, 0.5);
    sailShape.quadraticCurveTo(1.5, 0.05, 0, 0);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape, 16),
      new THREE.MeshLambertMaterial({ color: 0xfff8ee, side: THREE.DoubleSide }));
    sail.position.set(0.14, 1.6, 0.4); sail.rotation.y = Math.PI / 2; sail.castShadow = true;
    g.add(sail);
    // Rainbow sail stripes: four curved bands up the sail.
    const stripeColors = [0xff3b30, 0xff9500, 0xffd21f, 0x00b8d4];
    stripeColors.forEach((c, i) => {
      const y0 = 0.55 + i * 0.92, w = 2.55 - i * 0.42;
      const shape = new THREE.Shape();
      shape.moveTo(0.08, y0);
      shape.quadraticCurveTo(w * 0.55, y0 + 0.42, w, y0 + 0.18);
      shape.quadraticCurveTo(w * 0.55, y0 + 0.95, 0.14, y0 + 0.82);
      shape.quadraticCurveTo(0.05, y0 + 0.4, 0.08, y0);
      const band = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12),
        new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
      band.position.set(0.2, 1.6, 0.4); band.rotation.y = Math.PI / 2; g.add(band);
    });
    // Pennant flag at the masthead.
    const flagShape = new THREE.Shape();
    flagShape.moveTo(0, 0); flagShape.lineTo(1.15, -0.28); flagShape.lineTo(0, -0.56);
    flagShape.lineTo(0, 0);
    const pennant = new THREE.Mesh(new THREE.ShapeGeometry(flagShape),
      new THREE.MeshLambertMaterial({ color: 0xff4fa3, side: THREE.DoubleSide }));
    pennant.position.set(0.12, 7.05, 0.4); pennant.rotation.y = Math.PI / 2; g.add(pennant);
    const crate = mesh(new THREE.CapsuleGeometry(0.55, 0.4, 6, 16), 0xe0aa6e, 0, 1.72, -1.9);
    crate.scale.set(1, 0.92, 0.92); g.add(crate);
    const buoy = mesh(new THREE.TorusGeometry(0.42, 0.17, 10, 24), 0xffffff, 1.05, 1.5, -0.6);
    buoy.rotation.y = 0.5; g.add(buoy);
    return g;
  }
  nearest(x, z) {
    const dc = Math.hypot(x - this.carPos.x, z - this.carPos.z);
    const db = Math.hypot(x - this.boatPos.x, z - this.boatPos.z);
    if (dc < VEHICLE.enterRadius && dc <= db) return 'car';
    if (db < VEHICLE.enterRadius + 1.5) return 'boat';
    return null;
  }
  drive(dt, input, camYaw, time) {
    const kind = state.mode;
    const pos = kind === 'car' ? this.carPos : this.boatPos;
    const cfg = VEHICLE[kind];
    const throttle = input.moveZ;
    pos.speed += throttle * cfg.accel * dt;
    pos.speed -= pos.speed * Math.min(1, dt * (throttle === 0 ? 1.6 : 0.25));
    pos.speed = Math.max(-cfg.speed * 0.4, Math.min(cfg.speed, pos.speed));
    if (Math.abs(pos.speed) > 0.4) {
      pos.heading -= input.moveX * cfg.turn * dt * Math.sign(pos.speed) * Math.min(1, Math.abs(pos.speed) / 8);
    }
    const nx = pos.x + Math.sin(pos.heading) * pos.speed * dt;
    const nz = pos.z + Math.cos(pos.heading) * pos.speed * dt;
    const h = groundHeight(nx, nz);
    const ok = kind === 'car' ? h > -0.5 : h < 0.9;
    if (ok) { pos.x = nx; pos.z = nz; } else pos.speed *= 0.4;
    pos.x = Math.min(WORLD.bounds.maxX, Math.max(WORLD.bounds.minX, pos.x));
    pos.z = Math.min(WORLD.bounds.maxZ, Math.max(WORLD.bounds.minZ, pos.z));
    // The courier rides along.
    state.player.x = pos.x; state.player.z = pos.z;
    state.player.heading = pos.heading;
    state.player.y = kind === 'car' ? Math.max(groundHeight(pos.x, pos.z), 0.15) : 0.35;
    this.sync(time);
    return Math.abs(pos.speed);
  }
  exit() {
    const pos = state.mode === 'car' ? this.carPos : this.boatPos;
    state.player.x = pos.x + Math.cos(pos.heading) * 3.2;
    state.player.z = pos.z - Math.sin(pos.heading) * 3.2;
    if (state.mode === 'boat' && groundHeight(state.player.x, state.player.z) < -0.4) {
      // Step toward the nearest shore side instead of into deep water.
      state.player.x = pos.x - Math.cos(pos.heading) * 3.2;
      state.player.z = pos.z + Math.sin(pos.heading) * 3.2;
    }
    state.player.y = Math.max(groundHeight(state.player.x, state.player.z), 0.15);
    pos.speed = 0;
  }
  sync(time) {
    this.car.position.set(this.carPos.x, Math.max(groundHeight(this.carPos.x, this.carPos.z), 0.1), this.carPos.z);
    this.car.rotation.y = this.carPos.heading;
    for (const w of this.wheels) w.rotation.x += this.carPos.speed * 0.02;
    this.boat.position.set(this.boatPos.x, 0.12 + Math.sin(time * 1.4) * 0.14, this.boatPos.z);
    this.boat.rotation.y = this.boatPos.heading;
    this.boat.rotation.z = Math.sin(time * 1.1) * 0.035;
    this.boat.rotation.x = Math.cos(time * 0.9) * 0.025;
  }
}
