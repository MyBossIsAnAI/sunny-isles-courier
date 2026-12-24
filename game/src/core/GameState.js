// Central state singleton. reset() restores a clean slate for restarts.
export const state = {
  started: false, finished: false, muted: false,
  questIndex: 0, carrying: false, questTime: 0, totalTime: 0,
  coins: 0, stars: 0, golden: false,
  mode: 'foot', // foot | car | boat
  player: { x: 0, y: 0, z: 52, heading: Math.PI, vy: 0, grounded: true },
  camYaw: 0, camPitch: 0.42,
  reset() {
    this.started = false; this.finished = false;
    this.questIndex = 0; this.carrying = false;
    this.questTime = 0; this.totalTime = 0;
    this.coins = 0; this.stars = 0; this.golden = false;
    this.mode = 'foot';
    this.player = { x: 0, y: 0, z: 52, heading: Math.PI, vy: 0, grounded: true };
    this.camYaw = 0; this.camPitch = 0.42;
  },
};
