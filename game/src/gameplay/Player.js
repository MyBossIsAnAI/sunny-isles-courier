// The little courier: capsule body, cap, backpack and the parcel in hand.
import * as THREE from 'three';
import { PLAYER, WORLD } from '../core/Constants.js';
import { state } from '../core/GameState.js';
import { groundHeight } from '../level/Terrain.js';

export class Player {
  constructor(scene) {
    const g = new THREE.Group();
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 0.75, 6, 12), mat(0x0984e3));
    body.position.y = 1.05; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), mat(0xffcf9e));
    head.position.y = 2.05; head.castShadow = true; g.add(head);
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.47, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xee5253));
    capTop.position.y = 2.14; g.add(capTop);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 14), mat(0xee5253));
    brim.position.set(0, 2.16, 0.42); brim.scale.z = 0.75; g.add(brim);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.42), mat(0xff9f43));
    pack.position.set(0, 1.25, -0.55); pack.castShadow = true; g.add(pack);
    this.legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.5, 4, 8), mat(0x2f3542));
    this.legR = this.legL.clone();
    this.legL.position.set(-0.26, 0.42, 0); this.legR.position.set(0.26, 0.42, 0);
    g.add(this.legL, this.legR);
    this.armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 8), mat(0x0984e3));
    this.armR = this.armL.clone();
    this.armL.position.set(-0.68, 1.25, 0); this.armR.position.set(0.68, 1.25, 0);
    g.add(this.armL, this.armR);
    this.parcel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.95), mat(0xd9a05b));
    this.parcel.position.set(0, 1.15, 0.78); this.parcel.castShadow = true;
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.2, 0.97), mat(0xfff3d6));
    this.parcel.add(tape);
    this.parcel.visible = false;
    g.add(this.parcel);
    this.group = g;
    this.walkPhase = 0;
    scene.add(g);
    this.sync(0);
  }
  setCarrying(on, golden = false) {
    this.parcel.visible = on;
    this.parcel.material.color.set(golden ? 0xffd32a : 0xd9a05b);
  }
  // moveX/moveZ are camera-relative; heading turns toward travel direction.
  update(dt, input, camYaw, colliders) {
    const p = state.player;
    const len = Math.hypot(input.moveX, input.moveZ);
    let moving = false;
    if (len > 0.01) {
      const speed = input.run ? PLAYER.run : PLAYER.walk;
      const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
      // Camera forward on the ground plane for yaw (0 = looking -z).
      const fx = -sin, fz = -cos, rx = cos, rz = -sin;
      const vx = (fx * input.moveZ + rx * input.moveX) / len;
      const vz = (fz * input.moveZ + rz * input.moveX) / len;
      const nx = p.x + vx * speed * dt, nz = p.z + vz * speed * dt;
      if (groundHeight(nx, nz) > -0.4) { p.x = nx; p.z = nz; } // no walking on water
      const target = Math.atan2(vx, vz);
      let diff = target - p.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.heading += diff * Math.min(1, dt * PLAYER.turnLerp);
      this.walkPhase += dt * (input.run ? 13 : 9.5);
      moving = true;
    }
    // Circle colliders push the courier out of buildings and landmarks.
    for (const c of colliders) {
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz), min = c.r + PLAYER.radius;
      if (d > 0.001 && d < min) { p.x = c.x + dx / d * min; p.z = c.z + dz / d * min; }
    }
    p.x = Math.min(WORLD.bounds.maxX, Math.max(WORLD.bounds.minX, p.x));
    p.z = Math.min(WORLD.bounds.maxZ, Math.max(WORLD.bounds.minZ, p.z));
    const ground = Math.max(groundHeight(p.x, p.z), 0.15);
    if (input.jump && p.grounded) { p.vy = PLAYER.jump; p.grounded = false; }
    if (!p.grounded) {
      p.vy -= PLAYER.gravity * dt;
      p.y += p.vy * dt;
      if (p.y <= ground) { p.y = ground; p.vy = 0; p.grounded = true; }
    } else p.y = ground;
    this.sync(moving ? 1 : 0);
    return moving;
  }
  sync(moving) {
    const p = state.player;
    this.group.position.set(p.x, p.y + (moving ? Math.abs(Math.sin(this.walkPhase)) * 0.09 : 0), p.z);
    this.group.rotation.y = p.heading;
    const swing = moving ? Math.sin(this.walkPhase) * 0.75 : 0;
    this.legL.rotation.x = swing; this.legR.rotation.x = -swing;
    this.armL.rotation.x = state.carrying ? -0.9 : -swing * 0.8;
    this.armR.rotation.x = state.carrying ? -0.9 : swing * 0.8;
    this.group.visible = state.mode === 'foot';
  }
}
