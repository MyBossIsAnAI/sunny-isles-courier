// The little courier: capsule body, cap, backpack and the parcel in hand.
import * as THREE from 'three';
import { PLAYER, WORLD } from '../core/Constants.js';
import { state } from '../core/GameState.js';
import { groundHeight } from '../level/Terrain.js';

export class Player {
  constructor(scene) {
    // Chibi courier: big round head, cheeks, scarf torus, rounded pack.
    const g = new THREE.Group();
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
    const ball = (r, c, x, y, z, sy = 1) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat(c));
      m.position.set(x, y, z); m.scale.y = sy; m.castShadow = true; g.add(m); return m;
    };
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.62, 6, 16), mat(0x5aa7d6));
    body.position.y = 1.02; body.castShadow = true; g.add(body);
    ball(0.34, 0xffffff, 0, 0.92, 0.42, 1.15);                 // belly patch
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.17, 12, 24), mat(0xff8a80));
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.62; scarf.castShadow = true; g.add(scarf);
    ball(0.52, 0xffd9ae, 0, 2.12, 0);                          // head
    for (const sx of [-1, 1]) {
      ball(0.07, 0x3a3f4a, sx * 0.19, 2.18, 0.47);             // eyes
      ball(0.14, 0xffb3ba, sx * 0.34, 1.98, 0.4, 0.8);        // cheeks
    }
    const capTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xff8a80));
    capTop.position.y = 2.22; capTop.castShadow = true; g.add(capTop);
    ball(0.16, 0xffffff, 0, 2.82, 0);                          // cap pompom
    const brim = ball(0.42, 0xff8a80, 0, 2.26, 0.5, 0.28); brim.scale.z = 0.85;
    // Rounded backpack: capsule squashed + flap ball + pocket.
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.55, 6, 16), mat(0xffb26b));
    pack.position.set(0, 1.22, -0.58); pack.scale.z = 0.62; pack.castShadow = true; g.add(pack);
    ball(0.3, 0xffcf99, 0, 1.52, -0.82, 0.7);
    ball(0.2, 0xffffff, 0, 1.02, -0.88, 0.85);
    this.legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 12), mat(0x5b6b82));
    this.legR = this.legL.clone();
    this.legL.position.set(-0.27, 0.42, 0); this.legR.position.set(0.27, 0.42, 0);
    g.add(this.legL, this.legR);
    for (const sx of [-1, 1]) ball(0.24, 0xff8a80, sx * 0.27, 0.16, 0.1, 0.62); // shoes
    this.armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 12), mat(0x5aa7d6));
    this.armR = this.armL.clone();
    this.armL.position.set(-0.7, 1.22, 0); this.armR.position.set(0.7, 1.22, 0);
    g.add(this.armL, this.armR);
    ball(0.18, 0xffd9ae, -0.72, 0.82, 0); ball(0.18, 0xffd9ae, 0.72, 0.82, 0); // hands
    // Parcel: squashed capsule bundle with a ribbon torus — no sharp box.
    this.parcel = new THREE.Group();
    const bundle = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.42, 6, 16), mat(0xe0aa6e));
    bundle.scale.set(1, 0.92, 0.92); bundle.castShadow = true; this.parcel.add(bundle);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.09, 10, 24), mat(0xfff3d6));
    ribbon.rotation.y = Math.PI / 2; this.parcel.add(ribbon);
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mat(0xff8a80));
    bow.position.y = 0.55; this.parcel.add(bow);
    this.parcel.position.set(0, 1.12, 0.82);
    this.parcel.visible = false;
    this.parcelBundle = bundle;
    g.add(this.parcel);
    this.group = g;
    this.walkPhase = 0;
    scene.add(g);
    this.sync(0);
  }
  setCarrying(on, golden = false) {
    this.parcel.visible = on;
    this.parcelBundle.material.color.set(golden ? 0xffd98a : 0xe0aa6e);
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
