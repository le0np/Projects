import type { RingArrow } from './ringArrow';
import type { ElementId } from '../config/elements';
import { masteryRank } from '../entities/Progression';
import { progressionConfig } from '../config/progression';
import { weaponOrder } from '../config/combat';
import { defaultBindings } from '../input/actions';
import { passives } from '../config/passives';
/** In-game DOM overlay: stamina, region banner, controls help and debug readout. */
export class Hud {
  readonly root: HTMLElement;
  private staminaEl: HTMLElement;
  private staminaFill: HTMLElement;
  private bannerEl: HTMLElement;
  private helpEl: HTMLElement;
  private debugEl: HTMLElement;
  private pauseEl: HTMLElement;
  private guideEl = el('div', 'ring-arrow');
  private noticeEl: HTMLElement;
  private interactEl: HTMLElement;
  private bannerTimer = 0;
  private staminaVisible = 0;

  /** Shows the class passive under the controls. */
  setPassive(el: ElementId): void {
    const line = this.helpEl.querySelector<HTMLElement>('.help-passive');
    if (!line) return;
    const p = passives[el];
    line.hidden = false;
    line.innerHTML = `<b>Passive · ${p.name}</b> ${p.summary}`;
  }

  setMastery(hits: Record<string, number>): void {
    const ranks = weaponOrder.map(id => {
      const rank = masteryRank(hits[id] ?? 0);
      return `${id[0].toUpperCase() + id.slice(1)} Lv ${rank}`;
    });
    this.helpEl.querySelector('.help-mastery')!.textContent = ranks.join('  ·  ');
  }

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud');
    this.staminaEl = el('div', 'stamina');
    this.staminaFill = el('div', 'stamina-fill');
    this.staminaEl.append(this.staminaFill);
    this.bannerEl = el('div', 'region-banner');
    this.helpEl = el('div', 'help');
    this.helpEl.innerHTML = `
      <div class="help-title">Controls</div>
      <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</div>
      <div><kbd>Mouse</kbd> Camera &nbsp; <kbd>Wheel</kbd> Zoom</div>
      <div><kbd>Shift</kbd> Sprint &nbsp; <kbd>Ctrl</kbd> Walk</div>
      <div><kbd>Space</kbd> Jump (Windborn: again in the air; Wind Lv 3: hold to glide) &nbsp; <kbd>C</kbd>/<kbd>Alt</kbd> Dodge (element move)</div>
      <div><kbd>LMB</kbd> Punch / light &nbsp; <kbd>RMB</kbd> Kick / heavy</div>
      <div><kbd>Q</kbd> Hold to block, tap right before a hit to parry</div>
      <div><kbd>Tab</kbd> Lock on &nbsp; <kbd>F</kbd> Finisher</div>
      <div><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd> Unarmed / Sword / Spear / Bow &nbsp; <kbd>X</kbd> Sheathe &nbsp; <kbd>G</kbd> Throw spear</div>
      <div><b>Bow</b> &nbsp; Hold <kbd>LMB</kbd> to draw, release to shoot &nbsp; <kbd>RMB</kbd> Aim</div>
      <div><kbd>R</kbd> Elemental ability &nbsp; <kbd>Z</kbd> Imbue weapon (again at Lv 5: fuse) &nbsp; <kbd>V</kbd> Switch element</div>
      <div><kbd>E</kbd> Interact &nbsp; <kbd>${defaultBindings.companion[0].replace(/^Key/, '')}</kbd> Companion &nbsp; <kbd>${defaultBindings.nextCompanion[0].replace(/^Key/, '')}</kbd> Next companion &nbsp; <kbd>${defaultBindings.mount[0].replace(/^Key/, '')}</kbd> Mount &nbsp; <kbd>T</kbd> Spirit Ward</div>
      <div><kbd>H</kbd> Toggle help &nbsp; <kbd>F3</kbd> Debug</div>
      <div><kbd>Esc</kbd> Pause</div>
      <div class="help-mastery"></div>
      <div class="mastery-note">${progressionConfig.masteryHits.join(' / ')} hits · −${progressionConfig.discountPerRank * 100}% attack stamina per rank</div>
      <div class="help-passive" hidden></div>`;
    this.debugEl = el('div', 'debug');
    this.debugEl.hidden = true;
    this.pauseEl = el('div', 'pause');
    this.pauseEl.innerHTML = `<div class="pause-card"><div class="pause-title">Paused</div>
      <nav class="menu-list">
        <button class="menu-item" data-action="resume"><span>Resume</span></button>
        <button class="menu-item" data-action="save"><span>Save game</span></button>
        <button class="menu-item" data-action="settings"><span>Settings</span></button>
        <button class="menu-item" data-action="menu"><span>Save &amp; quit to main menu</span></button>
      </nav></div>`;
    this.pauseEl.hidden = true;
    this.noticeEl = el('div', 'notice');
    this.noticeEl.hidden = true;
    this.interactEl = el('div', 'interact');
    this.interactEl.hidden = true;
    this.guideEl.hidden = true;
    this.guideEl.setAttribute('aria-hidden', 'true');
    this.root.append(this.guideEl, this.interactEl, this.staminaEl, this.bannerEl, this.helpEl, this.debugEl, this.noticeEl, this.pauseEl);
    parent.append(this.root);
  }

  onPauseAction(handler: (action: 'resume' | 'save' | 'settings' | 'menu') => void): void {
    this.pauseEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (btn) handler(btn.dataset.action as 'resume' | 'save' | 'settings' | 'menu');
    });
  }

  setHelpVisible(v: boolean): void {
    this.helpEl.classList.toggle('hidden', !v);
  }

  /** Fades the controls card during combat without changing the player's setting. */
  setHelpSuppressed(v: boolean): void {
    this.helpEl.classList.toggle('suppressed', v);
  }

  showBanner(title: string, subtitle: string): void {
    this.bannerEl.innerHTML = `<div class="banner-sub">${subtitle}</div><div class="banner-title">${title}</div>`;
    this.bannerEl.classList.add('visible');
    this.bannerTimer = 4.5;
  }

  /** "E  Shrine of Fire" style prompt; null hides it. */
  setInteract(text: string | null): void {
    this.interactEl.hidden = !text;
    if (text && this.interactEl.dataset.text !== text) {
      this.interactEl.dataset.text = text;
      this.interactEl.replaceChildren(Object.assign(document.createElement('kbd'), { textContent: 'E' }), document.createTextNode(text));
    }
  }

  setRingArrow(arrow: RingArrow | null): void {
    if (!arrow) {
      if (!this.guideEl.hidden) this.guideEl.hidden = true;
      return;
    }
    this.guideEl.hidden = false;
    this.guideEl.style.transform = `translate(${arrow.x}px, ${arrow.y}px) translate(-50%, -50%) rotate(${arrow.angle}rad)`;
  }

  notice(text: string | null): void {
    this.noticeEl.hidden = !text;
    this.noticeEl.textContent = text ?? '';
  }

  toggleHelp(): void {
    this.helpEl.classList.toggle('hidden');
  }

  toggleDebug(): void {
    this.debugEl.hidden = !this.debugEl.hidden;
  }

  setPaused(p: boolean): void {
    this.pauseEl.hidden = !p;
  }

  update(dt: number, stamina: number, exhausted: boolean, debug: Record<string, string | number>): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerEl.classList.remove('visible');
    }
    this.staminaVisible = stamina < 0.999 ? 1 : Math.max(0, this.staminaVisible - dt * 1.5);
    this.staminaEl.style.opacity = String(this.staminaVisible);
    this.staminaFill.style.transform = `scaleX(${stamina})`;
    this.staminaEl.classList.toggle('exhausted', exhausted);
    if (!this.debugEl.hidden) {
      this.debugEl.textContent = Object.entries(debug)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
    }
  }

  dispose(): void {
    this.root.remove();
  }
}

function el(tag: string, cls: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  return e;
}
