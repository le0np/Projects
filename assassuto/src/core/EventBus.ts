import type { ElementId } from '../config/elements';
import type { Settings } from '../save/Settings';

/** Typed publish/subscribe bus. Gameplay systems talk through events instead of direct references. */
export type Handler<T> = (payload: T) => void;

export class EventBus<Events extends Record<string, unknown>> {
  private handlers = new Map<keyof Events, Set<Handler<never>>>();

  on<K extends keyof Events>(type: K, handler: Handler<Events[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(handler as Handler<never>);
    return () => set!.delete(handler as Handler<never>);
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    const set = this.handlers.get(type);
    if (!set) return;
    for (const h of [...set]) (h as Handler<Events[K]>)(payload);
  }

  clear(): void {
    this.handlers.clear();
  }
}

/** Events used by the game. Extend as systems are added. */
export type GameEvents = {
  userActivated: Record<string, never>;
  settingsChanged: Settings;
  pauseChanged: { paused: boolean };
  environmentChanged: { element: ElementId };
  uiClick: Record<string, never>;
  uiHover: Record<string, never>;
  weaponHit: { weapon: string };
  weaponSwing: Record<string, never>;
  bowDrawn: Record<string, never>;
  arrowShot: Record<string, never>;
  blocked: Record<string, never>;
  dodged: Record<string, never>;
  footstep: Record<string, never>;
  spiritWard: Record<string, never>;
  regionEntered: { regionId: string };
  playerLanded: { fallSpeed: number };
  playerJumped: Record<string, never>;
  assetFallback: { assetId: string; reason: string };
  hit: { attacker: string; target: string; damage: number };
  parry: { enemy: string };
  enemyKilled: { id: string; xp: number; boss: boolean };
  guardianEmbrace: Record<string, never>;
  echoLine: { speaker: string; text: string };
  playerDied: Record<string, never>;
  abilityCast: { element: ElementId };
  spearPickedUp: Record<string, never>;
  weaponImbued: { element: string };
  discovered: { id: string; name: string };
  elementUnlocked: { element: string };
};
