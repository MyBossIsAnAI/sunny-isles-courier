// Orchestrator: renderer, sun/day cycle, camera, and the main loop wiring
// input -> player/vehicles -> quests -> HUD. Screenshot hooks live on
// window.__si so playtests can stage the four submission shots.
import * as THREE from 'three';
import { WORLD, CAMERA, COIN_COUNT } from './Constants.js';
import { state } from './GameState.js';
import { bus, Events } from './EventBus.js';
import { InputSystem } from '../systems/InputSystem.js';
import { AudioSystem } from '../systems/AudioSystem.js';
import { LevelBuilder } from '../level/LevelBuilder.js';
import { groundHeight } from '../level/Terrain.js';
import { Player } from '../gameplay/Player.js';
import { Vehicles } from '../gameplay/Vehicles.js';
import { Quests } from '../gameplay/Quests.js';
import { HUD } from '../ui/HUD.js';

export class Game {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.basePixelRatio = Math.min(devicePixelRatio, 2);
    this.qualityScale = 1;
    this.renderer.setPixelRatio(this.basePixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Shadow map refreshes ~1x/sec instead of every frame: the sun moves
    // slowly and most casters are static, so this is invisible in play but
    // halves the draw cost on weak GPUs / software rendering.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.shadowTimer = 0;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xa8e0f5);
    this.scene.fog = new THREE.Fog(0xcdeef7, 190, 480);
    // Gradient sky dome: soft blue up top melting into warm cream horizon.
    this.skyUniforms = {
      top: { value: new THREE.Color(0x7ecdf0) },
      horizon: { value: new THREE.Color(0xfff1d6) },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(820, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: this.skyUniforms,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vP;' +
          'void main(){ float t = smoothstep(-0.06, 0.5, normalize(vP).y);' +
          ' gl_FragColor = vec4(mix(horizon, top, t), 1.0); }',
      }));
    this.scene.add(skyDome);
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 900);
    this.sun = new THREE.DirectionalLight(0xffe3b3, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.radius = 1; // soft edges (larger values tank fill rate)
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.mapSize.set(512, 512);
    this.sun.shadow.camera.left = -70; this.sun.shadow.camera.right = 70;
    this.sun.shadow.camera.top = 70; this.sun.shadow.camera.bottom = -70;
    this.sun.shadow.camera.far = 320;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(new THREE.HemisphereLight(0xd8f2ff, 0x9ed69a, 1.25));

    this.level = new LevelBuilder(this.scene);
    this.player = new Player(this.scene);
    this.vehicles = new Vehicles(this.scene);
    this.quests = new Quests(this.level, this.player);
    this.audio = new AudioSystem();
    this.input = new InputSystem(canvas);
    this.hud = new HUD(() => this.start(), () => this.restart());
    this.clock = new THREE.Clock();
    this.time = 0;
    this.camDist = CAMERA.dist;
    this.camPos = new THREE.Vector3(0, 26, 92);
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') { state.muted = !state.muted; bus.emit(Events.TOAST, state.muted ? '🔇 Sound off' : '🔊 Sound on'); }
      if (e.code === 'KeyH' && state.mode === 'car') bus.emit(Events.SOUND, 'horn');
    });
    this.quests.start(0);
    this.renderer.compile(this.scene, this.camera); // warm shaders before play
    this.exposeHooks();
    this.renderer.setAnimationLoop(() => this.frame());
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  start() {
    document.getElementById('start').classList.add('hidden');
    state.started = true;
    this.audio.ensure();
    bus.emit(Events.TOAST, '☀️ Welcome to Sunny Isles! Your first parcel waits at the market.');
  }
  restart() {
    state.reset();
    for (const c of this.level.coinPositions) c.taken = false;
    this.vehicles.carPos = { x: 7, z: 40, heading: -0.5, speed: 0 };
    this.vehicles.boatPos = { x: 76, z: 66, heading: 1.2, speed: 0 };
    this.hud.hideFinish();
    state.started = true;
    this.quests.start(0);
  }
  frame() {
    const rawDt = this.clock.getDelta();
    this.shadowTimer += rawDt;
    if (this.shadowTimer > 1.0) {
      this.shadowTimer = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }
    // Adaptive resolution: if frames run long (weak GPU / software
    // rendering), render smaller and upscale; recover when headroom returns.
    if (rawDt > 0.09 && this.qualityScale > 0.5) {
      this.qualityScale = Math.max(0.5, this.qualityScale - 0.25);
      this.renderer.setPixelRatio(this.basePixelRatio * this.qualityScale);
      this.resize();
    } else if (rawDt < 0.02 && this.qualityScale < 1) {
      this.qualityScale = Math.min(1, this.qualityScale + 0.25);
      this.renderer.setPixelRatio(this.basePixelRatio * this.qualityScale);
      this.resize();
    }
    // Fixed-substep simulation: each step caps dt (no death spiral), but a
    // slow frame still advances the world in real time instead of slow
    // motion — important on weak GPUs / software rendering.
    let remaining = Math.min(rawDt, 0.5);
    if (remaining <= 0) remaining = 0.016;
    while (remaining > 0) {
      const dt = Math.min(remaining, 1 / 30);
      this.time += dt;
      this.step(dt);
      remaining -= dt;
    }
    this.renderer.render(this.scene, this.camera);
  }
  step(dt) {
    const input = this.input.poll();
    state.camYaw += input.yawDelta;
    state.camPitch = Math.min(1.25, Math.max(0.08, state.camPitch + input.pitchDelta));
    this.camDist = Math.min(34, Math.max(8, this.camDist + input.zoomDelta * 2.5));
    if (state.started && !state.finished) {
      if (input.interact) this.toggleVehicle();
      if (state.mode === 'foot') {
        const wasGrounded = state.player.grounded;
        this.player.update(dt, input, state.camYaw, this.level.colliders);
        if (input.jump && wasGrounded) bus.emit(Events.SOUND, 'jump');
      } else {
        this.vehicles.drive(dt, input, state.camYaw, this.time);
        this.player.sync(0);
      }
      this.quests.update(dt);
      this.collectCoins();
    }
    this.level.update(this.time, dt);
    this.vehicles.sync(this.time);
    this.updateSun();
    this.updateCamera(dt);
    const near = state.mode === 'foot' ? this.vehicles.nearest(state.player.x, state.player.z) : null;
    const label = state.mode === 'car' ? '🚗 Driving — E to get out · H horn'
      : state.mode === 'boat' ? '⛵ Sailing — E to step ashore'
      : near === 'car' ? '🚗 Press E to drive'
      : near === 'boat' ? '⛵ Press E to sail'
      : '🚶 On foot';
    this.hud.update(this.quests, label);
  }
  toggleVehicle() {
    if (state.mode !== 'foot') {
      this.vehicles.exit();
      state.mode = 'foot';
      this.player.sync(0);
      bus.emit(Events.SOUND, 'enter');
      return;
    }
    const near = this.vehicles.nearest(state.player.x, state.player.z);
    if (near) {
      state.mode = near;
      bus.emit(Events.SOUND, 'enter');
      bus.emit(Events.TOAST, near === 'car' ? '🚗 W/S drive, A/D steer. Mind the palms!' : '⛵ W/S sail, A/D steer. Turtle Isle is east!');
    }
  }
  collectCoins() {
    for (const c of this.level.coinPositions) {
      if (c.taken) continue;
      if (Math.hypot(state.player.x - c.x, state.player.z - c.z) < 2.4) {
        c.taken = true;
        state.coins++;
        bus.emit(Events.SOUND, 'coin');
        bus.emit(Events.COIN, { coins: state.coins });
        if (state.coins >= COIN_COUNT && !state.golden) {
          state.golden = true;
          bus.emit(Events.TOAST, '👑 All 50 coins! The Golden Parcel is yours.');
        } else if (state.coins % 10 === 0) {
          bus.emit(Events.TOAST, `🪙 ${state.coins} coins collected!`);
        }
      }
    }
  }
  updateSun() {
    // Slow day cycle that stays mostly golden-hour friendly for screenshots.
    const t = (this.time % WORLD.dayLengthSec) / WORLD.dayLengthSec;
    const ang = t * Math.PI * 2 + 0.9;
    const elev = Math.sin(ang);
    const px = state.player.x, pz = state.player.z;
    this.sun.position.set(px + Math.cos(ang) * 160, Math.max(28, elev * 170), pz + 70);
    this.sun.target.position.set(px, 0, pz);
    const day = Math.min(1, Math.max(0.25, elev + 0.45));
    this.sun.intensity = 1.1 + day * 1.7;
    const dusk = Math.max(0, 0.55 - elev) * 0.9;
    const skyTop = new THREE.Color(0x7ecdf0).lerp(new THREE.Color(0x8a7ec9), dusk);
    const skyHorizon = new THREE.Color(0xfff1d6).lerp(new THREE.Color(0xffc4a3), dusk);
    this.skyUniforms.top.value.copy(skyTop);
    this.skyUniforms.horizon.value.copy(skyHorizon);
    this.scene.background.copy(skyTop);
    this.scene.fog.color.copy(skyHorizon).lerp(new THREE.Color(0xffffff), 0.3);
    this.sun.color.set(0xffe3b3).lerp(new THREE.Color(0xffb37a), dusk);
  }
  updateCamera(dt) {
    const p = state.player;
    const dist = state.mode === 'foot' ? this.camDist : this.camDist * 1.35;
    const cx = p.x + Math.sin(state.camYaw) * Math.cos(state.camPitch) * dist;
    const cz = p.z + Math.cos(state.camYaw) * Math.cos(state.camPitch) * dist;
    const cy = Math.max(p.y + Math.sin(state.camPitch) * dist + 2.2, groundHeight(cx, cz) + 2.4);
    const k = 1 - Math.exp(-dt * CAMERA.lerp);
    this.camPos.lerp(new THREE.Vector3(cx, cy, cz), k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(p.x, p.y + 2.6, p.z);
  }
  exposeHooks() {
    // Playtest/screenshot staging: teleport, pose the camera, force a render.
    window.__si = {
      game: this, state,
      start: () => this.start(),
      setTarget: (x, z) => { this.quests.target = { x, z }; this.level.setBeamTarget(x, z); },
      render: () => { this.qualityScale = 1;
        this.renderer.setPixelRatio(this.basePixelRatio); this.resize();
        this.step(0.016); this.renderer.shadowMap.needsUpdate = true;
        this.renderer.render(this.scene, this.camera); },
      pose: ({ x, z, heading = 0, yaw = 0, pitch = 0.42, dist = 16, mode = 'foot', carrying = null, quest = null }) => {
        if (quest !== null) { state.started = true; this.quests.start(quest); }
        state.mode = mode;
        state.player.x = x; state.player.z = z; state.player.heading = heading;
        state.player.y = Math.max(groundHeight(x, z), 0.15);
        if (mode === 'car') Object.assign(this.vehicles.carPos, { x, z, heading, speed: 0 });
        if (mode === 'boat') Object.assign(this.vehicles.boatPos, { x, z, heading, speed: 0 });
        if (carrying !== null) { state.carrying = carrying; this.player.setCarrying(carrying, state.golden); }
        state.camYaw = yaw; state.camPitch = pitch; this.camDist = dist;
        // Snap the camera instead of lerping, for deterministic shots.
        const p = state.player;
        this.camPos.set(
          p.x + Math.sin(yaw) * Math.cos(pitch) * dist,
          Math.max(p.y + Math.sin(pitch) * dist + 2.2, groundHeight(p.x, p.z) + 3),
          p.z + Math.cos(yaw) * Math.cos(pitch) * dist);
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(p.x, p.y + 2.6, p.z);
        this.level.update(this.time, 0.016);
        this.vehicles.sync(this.time);
        this.player.sync(1);
        document.getElementById('toast').classList.remove('show');
        this.hud.update(this.quests, '');
        this.qualityScale = 1;
        this.renderer.setPixelRatio(this.basePixelRatio); this.resize();
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.render(this.scene, this.camera);
      },
    };
  }
}
