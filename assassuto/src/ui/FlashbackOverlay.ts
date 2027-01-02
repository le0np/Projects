import { combatConfig } from '../config/combat';
import { drills, greetings, lessons, story, storyText, training as cfg, voice } from '../config/story';
import type { SaveData } from '../save/SaveSchema';
import type { Flashback } from '../story/Flashback';
import { h } from './dom';
import './flashback.css';

export class FlashbackOverlay {
  readonly root = h('div', { class: 'memory' });
  private heading = h('div', { class: 'memory-title' });
  private prompt = h('div', { class: 'memory-prompt' });
  private cue = h('div', { class: 'memory-cue' });
  private speaker = h('div', { class: 'memory-speaker' });
  private line = h('div', { class: 'memory-line' });
  private flash = h('div', { class: 'memory-flash' });

  constructor(parent: HTMLElement, private save: SaveData, canSkip: boolean, skip: () => void) {
    this.root.append(h('div', { class: 'memory-task' }, this.heading, this.prompt, this.cue),
      h('div', { class: 'memory-caption' }, this.speaker, this.line), this.flash);
    const options = h('div', { class: 'memory-options' }, story.pause);
    if (canSkip) options.append(h('button', { class: 'memory-skip', text: story.skip, on: { click: skip } }));
    this.root.append(options);
    parent.append(this.root);
  }

  update(f: Flashback, health: number) {
    const { chapter, lesson, elapsed: t } = f;
    const { echo } = this.save;
    const v = voice[echo.personality];
    let title = story.title, line = '', prompt = '', cue = '', flash = 0, speaker = story.speaker;
    if (lesson) {
      const [instruction, tip, reply] = drills[lesson];
      title += '   /   ' + story.count.replace('{step}', String(lessons.indexOf(lesson) + 1)).replace('{total}', String(lessons.length));
      prompt = instruction;
      line = f.assisted ? story.help : f.passed ? (t < cfg.practice / 2 ? v.praise : reply)
        : f.needsHelp ? v.retry : tip;
      if (f.passed) cue = f.assisted ? story.assisted : story.success + '   ·   ' + story.next;
      else if (f.sparring && f.untilHit <= cfg.warning) cue = chapter === 'block' ? story.guard
        : f.untilHit <= combatConfig.block.parryWindow ? story.parry : story.incoming;
    } else if (chapter === 'arrival') line = t < cfg.arrival / 2 ? greetings[echo.relationship] : v.welcome;
    else if (chapter === 'quake') {
      title = story.quake;
      line = story.quakeLines[Math.floor(t / cfg.quake * story.quakeLines.length)];
    } else if (chapter === 'fight') {
      title = story.against;
      prompt = story.fight;
      cue = '♥   ' + Math.ceil(health);
      line = story.fightLines[Math.floor(t / cfg.fight * story.fightLines.length)];
    } else {
      title = story.embrace;
      if (chapter === 'embrace') {
        line = story.warning;
        flash = Math.max(0, 1 - Math.abs(t - cfg.impact) * (t < cfg.impact ? 8 : 2));
      } else if (chapter === 'farewell') {
        line = v.last;
        if (echo.memory.trim() && t >= cfg.farewell / 2) {
          speaker = story.remembered;
          line = story.memory;
        }
      } else flash = Math.min(1, t / (cfg.white * 0.85));
    }
    const set = (el: HTMLElement, text: string) => {
      const filled = storyText(text, this.save);
      if (el.textContent !== filled) el.textContent = filled;
    };
    set(this.heading, title);
    set(this.prompt, prompt);
    set(this.cue, cue);
    set(this.speaker, line ? speaker : '');
    set(this.line, line);
    this.flash.style.opacity = String(flash);
  }
}
