// DOM HUD: quest card, coins/stars/timer, minimap with landmark glyphs,
// toasts, start screen and the finish celebration.
import { LANDMARKS, QUESTS, COIN_COUNT } from '../core/Constants.js';
import { state } from '../core/GameState.js';
import { bus, Events } from '../core/EventBus.js';

const $ = (id) => document.getElementById(id);
export class HUD {
  constructor(onStart, onRestart) {
    this.toastTimer = 0;
    $('start-btn').addEventListener('click', onStart);
    $('restart-btn').addEventListener('click', onRestart);
    bus.on(Events.TOAST, (msg) => this.toast(msg));
    bus.on(Events.GAME_DONE, () => this.showFinish());
    this.map = $('minimap').getContext('2d');
  }
  toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
  }
  showFinish() {
    $('finish-stats').innerHTML =
      `⭐ ${state.stars} / ${QUESTS.length * 3} stars &nbsp;·&nbsp; 🪙 ${state.coins} / ${COIN_COUNT} coins<br>` +
      `⏱ Total delivery time ${Math.floor(state.totalTime / 60)}:${String(Math.floor(state.totalTime % 60)).padStart(2, '0')}` +
      (state.golden ? '<br>👑 Golden Parcel unlocked — every coin found!' : '');
    $('finish').classList.add('show');
  }
  hideFinish() { $('finish').classList.remove('show'); }
  update(quests, modeLabel) {
    const q = quests.current();
    $('coins').textContent = `🪙 ${state.coins}/${COIN_COUNT}`;
    $('stars').textContent = `⭐ ${state.stars}`;
    $('timer').textContent = state.carrying ? `⏱ ${Math.floor(state.questTime)}s` : '⏱ —';
    $('mode').textContent = modeLabel;
    if (q && !state.finished) {
      $('quest-title').textContent = `📦 ${state.questIndex + 1}/${QUESTS.length} · ${q.title}`;
      $('quest-body').textContent = `${quests.targetLabel()} — ${Math.round(quests.distanceToTarget())}m`;
      $('quest-hint').textContent = state.carrying ? q.hint : 'Follow the golden beam and the ★ on your map.';
    } else if (state.finished) {
      $('quest-title').textContent = '🏆 All deliveries complete!';
      $('quest-body').textContent = 'Sunny Isles thanks you, courier.';
      $('quest-hint').textContent = '';
    }
    this.drawMinimap(quests);
  }
  drawMinimap(quests) {
    const g = this.map, S = 176;
    const toMap = (x, z) => [((x + 125) / 365) * S, ((z + 105) / 235) * S];
    g.clearRect(0, 0, S, S);
    g.fillStyle = '#1e9bb8'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#58b368';
    g.beginPath(); g.ellipse(...toMap(0, 0), (98 / 365) * S, (78 / 235) * S, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(...toMap(178, 66), (40 / 365) * S, (40 / 235) * S, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(...toMap(0, 0), (66 / 365) * S, (50 / 235) * S, 0, 0, 7); g.stroke();
    g.font = 'bold 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const p of Object.values(LANDMARKS)) {
      const [mx, my] = toMap(p.x, p.z);
      g.fillStyle = p.color; g.beginPath(); g.arc(mx, my, 7, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.fillText(p.glyph, mx, my + 0.5);
    }
    if (quests.target && !state.finished) {
      const [tx, ty] = toMap(quests.target.x, quests.target.z);
      g.fillStyle = '#ffd32a'; g.font = 'bold 16px system-ui';
      g.fillText('★', tx, ty - 9);
    }
    const [px, py] = toMap(state.player.x, state.player.z);
    g.save(); g.translate(px, py); g.rotate(Math.atan2(Math.sin(state.player.heading), -Math.cos(state.player.heading)) + Math.PI);
    g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -7); g.lineTo(4.5, 5); g.lineTo(-4.5, 5); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}
