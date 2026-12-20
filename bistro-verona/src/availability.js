import { orderingOpen } from './hours.js';

export const NO_KASA_GRACE_MS = 2 * 60 * 1000;

// Decides whether online orders are accepted right now.
// The till counts as present only while it keeps polling with its sound on:
// an open SSE socket alone can belong to a frozen tab or a dead Wi-Fi link.
export function createAvailability({ db, now }) {
  let lastSeen = now().getTime(); // short grace after a restart

  return {
    kasaSeen({ sound }) {
      if (sound) lastSeen = Math.max(lastSeen, now().getTime());
    },
    manual: () => db.getSetting('manual', 'on') === 'on',
    state() {
      const t = now();
      const manual = this.manual();
      let reason = null;
      if (!orderingOpen(t)) reason = 'closed';
      else if (!manual) reason = 'paused';
      else if (t.getTime() - lastSeen > NO_KASA_GRACE_MS) reason = 'no-kasa';
      return { accepting: reason === null, reason, manual };
    },
  };
}
