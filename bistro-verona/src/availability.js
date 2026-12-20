import { orderingOpen } from './hours.js';

export const NO_KASA_GRACE_MS = 2 * 60 * 1000;

// Decides whether online orders are accepted right now.
export function createAvailability({ db, now }) {
  let clients = 0;
  let lastZeroAt = now().getTime(); // boot counts as "no till since now"

  return {
    kasaConnected() {
      clients += 1;
    },
    kasaDisconnected() {
      clients = Math.max(0, clients - 1);
      if (clients === 0) lastZeroAt = now().getTime();
    },
    // A till that polls the order list counts as present too.
    kasaSeen() {
      lastZeroAt = Math.max(lastZeroAt, now().getTime());
    },
    kasaClients: () => clients,
    manual: () => db.getSetting('manual', 'on') === 'on',
    state() {
      const t = now();
      const manual = this.manual();
      let reason = null;
      if (!orderingOpen(t)) reason = 'closed';
      else if (!manual) reason = 'paused';
      else if (clients === 0 && t.getTime() - lastZeroAt > NO_KASA_GRACE_MS) reason = 'no-kasa';
      return { accepting: reason === null, reason, manual };
    },
  };
}
