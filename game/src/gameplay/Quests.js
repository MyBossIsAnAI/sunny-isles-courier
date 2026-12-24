// Five deliveries that teach the island: feet, car, climb, boat, grand tour.
import { QUESTS, LANDMARKS } from '../core/Constants.js';
import { state } from '../core/GameState.js';
import { bus, Events } from '../core/EventBus.js';

export function landmarkPoint(key) {
  const p = LANDMARKS[key];
  if (key === 'volcano') return { x: p.dropX ?? p.x, z: (p.dropZ ?? p.z) };
  if (key === 'dock') return { x: p.x - 3, z: p.z + 2 };
  return { x: p.x + 4.5, z: p.z + 3 };
}
export class Quests {
  constructor(level, player) {
    this.level = level; this.player = player;
    this.target = null;
  }
  start(index = 0) {
    state.questIndex = index;
    state.carrying = false;
    state.questTime = 0;
    const q = QUESTS[index];
    this.target = landmarkPoint(q.from);
    this.level.setBeamTarget(this.target.x, this.target.z);
    this.player.setCarrying(false);
    bus.emit(Events.QUEST_START, { quest: q, index });
    bus.emit(Events.TOAST, `📦 ${q.title}: pick up ${q.parcel} at ${LANDMARKS[q.from].name}`);
  }
  current() { return QUESTS[state.questIndex]; }
  distanceToTarget() {
    if (!this.target) return 0;
    return Math.hypot(state.player.x - this.target.x, state.player.z - this.target.z);
  }
  targetLabel() {
    const q = this.current();
    if (!q) return '';
    return state.carrying
      ? `Deliver to ${LANDMARKS[q.to].name}`
      : `Pick up at ${LANDMARKS[q.from].name}`;
  }
  update(dt) {
    if (!state.started || state.finished || !this.target) return;
    state.questTime += dt; state.totalTime += dt;
    if (this.distanceToTarget() > 5.2) return;
    const q = this.current();
    if (!state.carrying) {
      state.carrying = true;
      state.questTime = 0;
      this.target = landmarkPoint(q.to);
      this.level.setBeamTarget(this.target.x, this.target.z);
      this.player.setCarrying(true, q.parcel.includes('Golden') || state.golden);
      bus.emit(Events.SOUND, 'pickup');
      bus.emit(Events.QUEST_PICKUP, { quest: q });
      bus.emit(Events.TOAST, `🎒 Got ${q.parcel}! ${q.hint}`);
    } else {
      const stars = state.questTime <= q.par ? 3 : state.questTime <= q.par * 1.7 ? 2 : 1;
      state.stars += stars;
      state.carrying = false;
      this.player.setCarrying(false);
      bus.emit(Events.SOUND, 'deliver');
      bus.emit(Events.QUEST_DONE, { quest: q, stars, time: state.questTime });
      if (state.questIndex + 1 >= QUESTS.length) {
        state.finished = true;
        this.level.hideBeam();
        bus.emit(Events.SOUND, 'fanfare');
        bus.emit(Events.GAME_DONE, { stars: state.stars, coins: state.coins, time: state.totalTime });
      } else {
        bus.emit(Events.TOAST, `⭐ Delivered in ${Math.round(state.questTime)}s — ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`);
        this.start(state.questIndex + 1);
      }
    }
  }
}
