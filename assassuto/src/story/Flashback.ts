import { combatConfig } from '../config/combat';
import { chapters, lessons, training as cfg, type Chapter, type Lesson } from '../config/story';
import type { SaveData } from '../save/SaveSchema';

export interface Observation {
  moved?: number;
  looked?: number;
  sprinted?: number;
  jumped?: boolean;
  hit?: 'light' | 'heavy' | 'miss';
  blocking?: boolean;
  sinceGuard?: number;
  dodged?: boolean;
  cast?: boolean;
  next?: boolean;
  cleared?: boolean;
}

/** Input here is evidence from the simulation, never a raw attack button. */
export class Flashback {
  private index = 0;
  private moved = 0;
  private looked = 0;
  private passedAt = Infinity;
  elapsed = 0;
  misses = 0;
  assisted = false;

  constructor(private tutorial: SaveData['tutorial'], readonly canSkip: boolean) {}

  get chapter(): Chapter { return chapters[this.index]; }
  get lesson(): Lesson | undefined { return lessons.find(l => l === this.chapter); }
  get passed() { return this.passedAt !== Infinity; }
  get done() { return this.tutorial.completed; }
  get sparring() { return this.chapter === 'block' || this.chapter === 'parry'; }
  get untilHit() { return cfg.swingPeriod - this.elapsed % cfg.swingPeriod; }
  get needsHelp() { return !this.passed && (this.elapsed >= cfg.hintAfter || this.misses >= 2); }

  skip(): boolean {
    if (!this.canSkip || this.done) return false;
    this.tutorial.completed = true;
    return true;
  }

  /** Returns true once at every checkpoint so the caller can persist the original world snapshot. */
  step(dt: number, o: Observation = {}): boolean {
    if (this.done) return false;
    const contact = this.untilHit <= dt;
    this.elapsed += dt;
    const lesson = this.lesson;
    if (lesson) {
      if (!this.passed) {
        const success = this.check(lesson, o, contact);
        this.assisted = !success && (this.misses >= cfg.misses || this.elapsed >= cfg.timeout);
        if (success || this.assisted) this.passedAt = this.elapsed;
      }
      if (!this.passed || (!o.next && (this.elapsed - this.passedAt < cfg.praise ||
        (!this.assisted && this.elapsed < cfg.practice)))) return false;
      this.tutorial.completedSteps.push(lesson);
    } else if (this.elapsed < cfg[this.chapter as Exclude<Chapter, Lesson>] && !(this.chapter === 'fight' && o.cleared)) return false;

    if (this.chapter === 'white') this.tutorial.completed = true;
    else this.index++;
    this.elapsed = this.moved = this.looked = this.misses = 0;
    this.assisted = false;
    this.passedAt = Infinity;
    return true;
  }

  private check(lesson: Lesson, o: Observation, contact: boolean): boolean {
    switch (lesson) {
      case 'move':
        this.moved += o.moved ?? 0;
        this.looked += o.looked ?? 0;
        return this.moved >= cfg.movement && this.looked >= cfg.look;
      case 'sprint':
        this.moved += o.sprinted ?? 0;
        return this.moved >= cfg.sprint;
      case 'jump': return !!o.jumped;
      case 'light': case 'heavy':
        if (o.hit && o.hit !== lesson) this.misses++;
        return o.hit === lesson;
      case 'block': case 'parry':
        if (!contact) return false;
        if (lesson === 'block' ? o.blocking : (o.sinceGuard ?? Infinity) <= combatConfig.block.parryWindow) return true;
        this.misses++;
        return false;
      case 'dodge': return !!o.dodged;
      case 'ability': return !!o.cast;
    }
  }
}
