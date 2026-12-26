import { echoDialogue as cfg, echoIntervals, echoLines, firstMeeting, type EchoCue, type EchoFrequency } from '../config/echo';
import type { EchoConfig } from '../save/SaveSchema';

import type { Species } from '../config/creatures';

interface Context {
  species?: Species;
  player: string;
  echo: EchoConfig;
  place: string;
  frequency: EchoFrequency;
}

/** The caller supplies the roll so the same inputs always produce the same subtitle. */
export function chooseEchoLine(cue: EchoCue, ctx: Context, previous: string, elapsed: number, roll: number): string | null {
  if (ctx.frequency === 'off') return null;
  // A rescue is immediate combat feedback, even when a travel remark just played.
  if (cue !== 'rescue' && elapsed < echoIntervals[ctx.frequency]) return null;
  const { echo, player, place } = ctx;
  const memory = echo.memory.trim();
  const quote = `“${memory}”`;
  if (cue === 'idle' && memory && memory.length <= cfg.memoryLimit && roll < cfg.memoryChance && quote !== previous) return quote;
  const values: Record<string, string> = { player, echo: echo.name, place };
  if (cue === 'creature' && ctx.species && ctx.species !== 'emberfox') {
    return firstMeeting[ctx.species][echo.personality].replace('{player}', () => player);
  }
  const lines = echoLines[echo.personality][cue].map(line =>
    line.replace(/\{(player|echo|place)\}/g, (_, key: string) => values[key]));
  const first = cue === 'rescue' ? 0 : Math.floor(roll * lines.length);
  return lines[first] === previous ? lines[1 - first] : lines[first];
}

/** Keep one urgent cue alongside nearby encounter dialogue. Never replay old warnings after a fight or a heal. */
export class EchoDialogue {
  // Keep the introduction ahead of the first level-up if a region greeting is still cooling down.
  private encounter = new Set<'creature' | 'trust'>();
  private previous = '';
  private elapsed = Infinity;
  private pending: EchoCue | null = null;
  private age = 0;
  private idle = 0;
  private engaged = false;
  private hurt = false;

  resetScene(): void {
    this.encounter.clear();
    this.pending = null;
    this.idle = 0;
    this.engaged = this.hurt = false;
  }

  cue(event: EchoCue): void {
    if (event === 'creature' || event === 'trust') {
      this.encounter.add(event);
      return;
    }
    if (this.pending === 'rescue' || (this.pending === 'victory' && event !== 'rescue')) return;
    this.pending = event;
    this.age = 0;
  }

  step(dt: number, ctx: Context, combat: boolean, health: number, speed: number, roll: number, nearby = false): string | null {
    this.elapsed += dt;
    if (health <= 0 || ctx.frequency === 'off') {
      this.resetScene();
      this.engaged = combat;
      this.hurt = health <= cfg.lowHealth;
      return null;
    }
    if (combat && !this.engaged) this.cue('combat');
    this.engaged = combat;
    if (health <= cfg.lowHealth && !this.hurt) {
      this.hurt = true;
      this.cue('low');
    }
    if (health >= cfg.recoveredHealth) this.hurt = false;
    this.idle = combat || speed > cfg.stillSpeed ? 0 : this.idle + dt;
    if (this.idle >= cfg.idleSeconds) {
      if (!this.pending) this.cue('idle');
      this.idle = 0;
    }
    if (!nearby || combat) this.encounter.clear();
    const cue = this.encounter.values().next().value;
    if (cue && (!this.pending || this.pending === 'idle')) {
      this.pending = null;
      const line = chooseEchoLine(cue, ctx, this.previous, this.elapsed, roll);
      if (line) {
        this.encounter.delete(cue);
        this.previous = line;
        this.elapsed = 0;
      }
      return line;
    }
    const event = this.pending;
    if (!event) return null;
    if ((event === 'combat' && !combat) || (event === 'low' && !this.hurt) ||
        (event === 'idle' && speed > cfg.stillSpeed) || this.age > cfg.pendingSeconds) {
      this.pending = null;
      return null;
    }
    this.age += dt;
    const text = chooseEchoLine(event, ctx, this.previous, this.elapsed, roll);
    if (text) {
      this.previous = text;
      this.elapsed = 0;
      this.pending = null;
    }
    return text;
  }
}
