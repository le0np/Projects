import { echoDefaults as cfg } from '../config/echo';
import type { Combatant } from './Combatant';

/** Only the cooldowns persist. Loading a save never grants fresh shield charges. */
export class EchoProtection {
  guardianEmbrace = 0;
  spiritWard = 0;
  wardRemaining = 0;
  charges = 0;
  embracing = 0;

  tick(dt: number): void {
    this.guardianEmbrace = Math.max(0, this.guardianEmbrace - dt);
    this.spiritWard = Math.max(0, this.spiritWard - dt);
    this.wardRemaining = Math.max(0, this.wardRemaining - dt);
    this.embracing = Math.max(0, this.embracing - dt);
    if (!this.wardRemaining) this.charges = 0;
  }

  castWard(): boolean {
    if (this.spiritWard > 0) return false;
    this.spiritWard = cfg.spiritWardCooldown;
    this.wardRemaining = cfg.wardDuration;
    this.charges = cfg.wardHits;
    return true;
  }

  absorbHit(): boolean {
    if (!this.charges) return false;
    if (--this.charges === 0) this.wardRemaining = 0;
    return true;
  }

  /** resolveHit invokes this hook only for a lethal direct hit. */
  preventDeath(target: Combatant): boolean {
    if (this.guardianEmbrace > 0 || !target.alive) return false;
    this.guardianEmbrace = cfg.guardianEmbraceCooldown;
    this.embracing = cfg.embraceInvulnerability;
    target.health = Math.max(1, Math.ceil(target.opts.maxHealth * cfg.embraceHealth));
    target.invulnerable = Math.max(target.invulnerable, this.embracing);
    target.setState('normal');
    target.poise = target.opts.maxPoise;
    return true;
  }

  clearEffects(): void {
    this.wardRemaining = this.charges = this.embracing = 0;
  }

  toSave() {
    return { guardianEmbrace: this.guardianEmbrace, spiritWard: this.spiritWard };
  }

  loadCooldowns(saved: Record<string, number>): void {
    this.clearEffects();
    this.guardianEmbrace = Math.min(cfg.guardianEmbraceCooldown, Math.max(0, saved.guardianEmbrace || 0));
    this.spiritWard = Math.min(cfg.spiritWardCooldown, Math.max(0, saved.spiritWard || 0));
  }
}
