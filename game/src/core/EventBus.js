// Tiny pub/sub: modules talk through events, never by importing each other.
const handlers = new Map();
export const bus = {
  on(event, fn) {
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event).add(fn);
    return () => handlers.get(event)?.delete(fn);
  },
  emit(event, payload) {
    for (const fn of handlers.get(event) ?? []) fn(payload);
  },
  clear() { handlers.clear(); },
};
export const Events = {
  QUEST_START: 'quest:start', QUEST_PICKUP: 'quest:pickup', QUEST_DONE: 'quest:done',
  GAME_DONE: 'game:done', COIN: 'coin:collected', TOAST: 'ui:toast', SOUND: 'audio:play',
};
