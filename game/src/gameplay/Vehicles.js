// The red island car and the little sailboat. E enters/exits; driving is
// camera-relative arcade steering, boats float and bob on the sea.
import * as THREE from 'three';
import { VEHICLE, WORLD } from '../core/Constants.js';
import { state } from '../core/GameState.js';
import { groundHeight } from '../level/Terrain.js';

const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
function box(w, h, d, c, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
  m.position.set(x, y, z); m.castShadow = true;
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
    const g = new THREE.Group();
    g.add(box(2.1, 0.75, 4.1, 0xee5253, 0, 0.75, 0));
    g.add(box(1.9, 0.8, 2.0, 0xff6b6b, 0, 1.45, -0.25));
    g.add(box(1.94, 0.55, 1.7, 0xbfefff, 0, 1.5, -0.25));
    g.add(box(2.16, 0.3, 0.5, 0x2f3542, 0, 0.45, 2.05));
    g.add(box(0.5, 0.34, 0.16, 0xffe27a, -0.68, 0.85, 2.06));
    g.add(box(0.5, 0.34, 0.16, 0xffe27a, 0.68, 0.85, 2.06));
    this.wheels = [];
    for (const [x, z] of [[-1.02, 1.35], [1.02, 1.35], [-1.02, -1.35], [1.02, -1.35]]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 14), mat(0x22242a));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.46, z); wheel.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.38, 10), mat(0xf1f2f6));
      hub.rotation.z = Math.PI / 2; wheel.add(hub);
      g.add(wheel); this.wheels.push(wheel);
    }
    // Courier sign on the roof so the car reads as "yours" from afar.
    g.add(box(1.5, 0.55, 0.9, 0xffd32a, 0, 2.15, -0.25));
    return g;
  }
  buildBoat() {
    const g = new THREE.Group();
    const hull = box(2.6, 1.1, 5.6, 0x0984e3, 0, 0.55, 0); g.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.32, 2.2, 4), mat(0x0984e3));
    bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.55, 3.7); bow.scale.y = 1; bow.castShadow = true; g.add(bow);
    g.add(box(2.3, 0.28, 5.2, 0xd9a05b, 0, 1.18, 0));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5.6, 8), mat(0x7a4a21));
    mast.position.set(0, 3.9, 0.4); mast.castShadow = true; g.add(mast);
    const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 4.6), new THREE.Vector2(2.9, 0.5)]);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape),
      new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    sail.position.set(0.14, 1.6, 0.4); sail.rotation.y = Math.PI / 2; g.add(sail);
    const stripe = box(0.06, 0.7, 2.2, 0xee5253, 0.2, 2.6, -0.7); g.add(stripe);
    g.add(box(1.1, 0.9, 1.1, 0xd9a05b, 0, 1.75, -1.9)); // cargo crate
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
