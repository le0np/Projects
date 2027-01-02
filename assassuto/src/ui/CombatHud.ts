import * as THREE from 'three';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import { echoDefaults } from '../config/echo';
import type { Creature } from '../config/creatures';
import { progressionConfig } from '../config/progression';
import { xpProgress, type ProgressionState } from '../entities/Progression';
import { defaultBindings } from '../input/actions';
import { abilities } from '../config/abilities';
import { elementOrder, elements } from '../config/elements';
import { h, hex } from './dom';
import { imbueLabel, imbueNames } from '../combat/imbueEffects';
import { elementDodge, fusionName } from '../config/skills';

/**
 * Combat overlay: player health, enemy health bars (projected over heads), lock-on reticle,
 * finisher prompt, combo counter, floating damage numbers and the defeat screen.
 */
export class CombatHud {
  readonly root: HTMLElement;
  private mountAction = h('strong');
  private mount = h('div', { class: 'mount-status', attrs: { hidden: '' } },
    h('kbd', { text: defaultBindings.mount[0].replace(/^Key/, '') }), this.mountAction);
  private companionAction = h('strong');
  private companionLevel = h('span');
  private nextCompanion = h('small', {}, h('kbd', { text: defaultBindings.nextCompanion[0].replace(/^Key/, '') }), 'Next');
  private companion = h('div', { class: 'companion', attrs: { hidden: '' } },
    h('i', { class: 'fox-icon' }), h('kbd', { text: defaultBindings.companion[0].replace(/^Key/, '') }),
    this.companionAction, this.companionLevel, this.nextCompanion);
  private embrace = h('span', { class: 'echo-embrace' });
  private ward = h('span', { class: 'echo-ward' });
  private speaker = h('strong');
  private speech = h('span');
  private subtitle = h('div', { class: 'echo-line', attrs: { hidden: '', role: 'status' } }, this.speaker, this.speech);
  private lineTime = 0;
  private hpFill: HTMLElement;
  private hpText: HTMLElement;
  private nameEl: HTMLElement;
  private level = h('span', { class: 'xp-level' });
  private xpFill = h('i');
  private xpText = h('span', { class: 'xp-text' });
  private noticeTime = 0;
  private notice = h('div', { class: 'level-up', attrs: { role: 'status' } });
  private weaponEl: HTMLElement;
  private bars = new Map<string, { el: HTMLElement; fill: HTMLElement }>();
  private bossName = h('span', { class: 'boss-name' });
  private bossPhase = h('span', { class: 'boss-phase' });
  private bossHealth = h('span', { class: 'boss-health' });
  private bossFill = h('div', { class: 'boss-fill' });
  private bossBar = h('div', { class: 'boss-bar', attrs: { hidden: '' } },
    h('div', { class: 'boss-title' }, this.bossPhase, this.bossName, this.bossHealth),
    h('div', { class: 'boss-track' }, this.bossFill));
  private reticle: HTMLElement;
  private crosshair = h('div', { class: 'crosshair', attrs: { hidden: '' } });
  private prompt: HTMLElement;
  private combo: HTMLElement;
  private popups: { el: HTMLElement; pos: THREE.Vector3; t: number }[] = [];
  private defeat: HTMLElement;
  private v = new THREE.Vector3();
  private abilitySlots = new Map<string, { el: HTMLElement; cd: HTMLElement; time: HTMLElement }>();
  private abilityName: HTMLElement;
  private imbueEl: HTMLElement;
  private imbueText: HTMLElement;
  private imbueFill: HTMLElement;
  private dodgeEl: HTMLElement;
  private lastFail = 0;

  constructor(parent: HTMLElement) {
    this.hpFill = h('div', { class: 'hp-fill' });
    this.hpText = h('div', { class: 'hp-text' });
    this.nameEl = h('div', { class: 'hp-name' });
    this.weaponEl = h('div', { class: 'hp-weapon' });
    this.reticle = h('div', { class: 'reticle', attrs: { hidden: '' } });
    this.prompt = h('div', { class: 'prompt', attrs: { hidden: '' } }, h('kbd', { text: 'F' }), h('span', { text: 'Finisher' }));
    this.combo = h('div', { class: 'combo', attrs: { hidden: '' } });
    this.defeat = h('div', { class: 'defeat', attrs: { hidden: '' } }, h('div', { class: 'defeat-title', text: 'You have fallen' }), h('div', { class: 'defeat-sub', text: 'Returning to the shrine…' }));
    const slots = elementOrder.map((el) => {
      const cd = h('div', { class: 'ab-cd' });
      const time = h('div', { class: 'ab-time' });
      const slot = h('div', { class: 'ab-slot', attrs: { 'data-element': el, style: `--el:${hex(elements[el].color)};--glow:${hex(elements[el].glow)}` } }, abilityIcon(el), cd, time);
      this.abilitySlots.set(el, { el: slot, cd, time });
      return slot;
    });
    this.abilityName = h('div', { class: 'ab-name' });
    this.imbueText = h('span', { class: 'imbue-text' });
    this.imbueFill = h('div', { class: 'imbue-fill' });
    this.imbueEl = h('div', { class: 'imbue' }, h('kbd', { text: 'Z' }), this.imbueText, h('div', { class: 'imbue-bar' }, this.imbueFill));
    this.dodgeEl = h('span', { class: 'ab-dodge' });
    this.root = h(
      'div',
      { class: 'combat-hud' },
      h('div', { class: 'abilities' }, h('div', { class: 'ab-row' }, ...slots), this.abilityName, this.imbueEl, h('div', { class: 'ab-keys' }, h('kbd', { text: 'R' }), 'cast ', h('kbd', { text: 'V' }), 'switch ', this.dodgeEl)),
      h('div', { class: 'hp' },
        h('div', { class: 'hp-heading' }, this.nameEl, this.level,
          h('div', { class: 'xp-track' }, this.xpFill), this.xpText),
        h('div', { class: 'hp-bar' }, this.hpFill, this.hpText), this.weaponEl),
      this.notice,
      h('div', { class: 'echo-status' },
        h('div', { class: 'echo-rescue' }, h('i', { class: 'echo-star' }), "Guardian's Embrace ", this.embrace),
        h('div', { class: 'echo-guard' }, h('kbd', { text: defaultBindings.spiritWard[0].replace(/^Key/, '') }), 'Spirit Ward ', this.ward), this.companion, this.mount),
      this.subtitle,
      this.bossBar,
      this.reticle,
      this.crosshair,
      this.prompt,
      this.combo,
      this.defeat,
    );
    parent.append(this.root);
  }

  /** `name` of the mount M calls (null hides the hint). */
  setMount(name: string | null, riding: boolean, flying = false) {
    this.mount.hidden = !name && !riding;
    this.root.classList.toggle('riding', riding);
    const label = flying ? 'Land' : riding ? 'Dismount · Shift to gallop' : `Call ${name}`;
    if (this.mountAction.textContent !== label) this.mountAction.textContent = label;
  }

  setCompanion(site: Creature | undefined, following: boolean, count: number): void {
    this.companion.hidden = !site;
    if (!site) return;
    this.companion.dataset.species = site.species;
    this.companion.classList.toggle('following', following);
    this.companionAction.textContent = (following ? 'Dismiss ' : 'Call ') + site.name;
    this.companionLevel.textContent = 'Bonded';
    this.nextCompanion.hidden = count < 2;
  }

  setEchoHue(hue: number): void {
    this.root.style.setProperty('--echo', hex(hue));
  }

  silence(): void {
    this.lineTime = 0;
    this.subtitle.hidden = true;
  }

  say(speaker: string, text: string): void {
    this.speaker.textContent = speaker;
    this.speech.textContent = text;
    this.subtitle.hidden = false;
    this.lineTime = echoDefaults.lineDuration;
  }

  private updateEcho(dt: number, player: Player): void {
    const echo = player.echoProtection;
    const cooldown = (time: number) => {
      const seconds = Math.ceil(time);
      return seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Ready';
    };
    this.embrace.textContent = cooldown(echo.guardianEmbrace);
    this.embrace.classList.toggle('ready', !echo.guardianEmbrace);
    this.ward.textContent = echo.charges ? `${echo.charges}/${echoDefaults.wardHits} · ${Math.ceil(echo.wardRemaining)}s` : cooldown(echo.spiritWard);
    this.ward.classList.toggle('ready', !echo.spiritWard);
    this.ward.classList.toggle('active', echo.charges > 0);
    this.lineTime = Math.max(0, this.lineTime - dt);
    this.subtitle.hidden = !this.lineTime || !player.combatant.alive;
  }

  setDefeated(v: boolean): void {
    this.defeat.hidden = !v;
  }

  setProgress(p: ProgressionState): void {
    const next = progressionConfig.thresholds[p.level];
    this.level.textContent = `Lv ${p.level}`;
    this.xpFill.style.transform = `scaleX(${xpProgress(p)})`;
    this.xpText.textContent = next === undefined ? 'MAX' : `${p.xp} / ${next} XP`;
  }

  levelUp(level: number, points: number): void {
    this.notice.replaceChildren(h('strong', { text: `Level Up · ${level}` }),
      h('span', { text: `+${points} skill point${points === 1 ? '' : 's'} · Spend at a shrine` }));
    this.noticeTime = progressionConfig.levelFx.noticeSeconds;
    this.notice.classList.add('visible');
  }

  popup(at: THREE.Vector3, text: string, kind: 'damage' | 'crit' | 'player' | 'info'): void {
    const el = h('div', { class: `pop ${kind}`, text });
    this.root.append(el);
    this.popups.push({ el, pos: at.clone(), t: 0 });
  }

  private project(p: THREE.Vector3, camera: THREE.Camera, w: number, hgt: number): { x: number; y: number; on: boolean } {
    this.v.copy(p).project(camera);
    return { x: (this.v.x * 0.5 + 0.5) * w, y: (-this.v.y * 0.5 + 0.5) * hgt, on: this.v.z < 1 && Math.abs(this.v.x) < 1.2 && Math.abs(this.v.y) < 1.2 };
  }

  update(dt: number, now: number, camera: THREE.Camera, player: Player, playerName: string, enemies: Enemy[], lock: Enemy | null, finisherReady: boolean, combo: number): void {
    if (this.noticeTime > 0) {
      this.noticeTime -= dt;
      if (this.noticeTime <= 0) this.notice.classList.remove('visible');
    }
    const w = this.root.clientWidth || window.innerWidth;
    const hgt = this.root.clientHeight || window.innerHeight;
    const c = player.combatant;
    const ratio = c.health / c.opts.maxHealth;
    this.hpFill.style.transform = `scaleX(${ratio})`;
    this.hpFill.classList.toggle('low', ratio < 0.3);
    this.hpText.textContent = `${Math.ceil(c.health)} / ${c.opts.maxHealth}`;
    this.nameEl.textContent = playerName;
    this.weaponEl.textContent = player.mount.flying
      ? 'Skywing  ·  Space climb  ·  Ctrl dive  ·  Shift boost'
      : player.mount.riding
      ? 'Dunemane  ·  Ctrl Walk  ·  Space Jump'
      : `${player.weapon.name}  ·  1/2/3/4 weapon  ·  X sheathe${player.spearAway ? '  ·  Spear thrown: walk over it or press E' : player.weapon.id === 'spear' ? '  ·  G Throw' : player.weapon.id === 'bow' ? '  ·  Hold LMB Draw  ·  RMB Aim' : ''}`;
    this.updateAbilities(player);
    this.updateEcho(dt, player);

    const boss = enemies.find(e => e.def.boss && e.engaged && c.alive);
    this.bossBar.hidden = !boss;
    if (boss) {
      this.bossName.textContent = boss.def.name;
      this.bossPhase.textContent = boss.phaseTwo ? 'Phase II' : 'Phase I';
      this.bossHealth.textContent = `${Math.ceil(boss.combatant.health)} / ${boss.def.maxHealth}`;
      this.bossFill.style.transform = `scaleX(${boss.combatant.health / boss.def.maxHealth})`;
      this.bossBar.classList.toggle('enraged', boss.phaseTwo);
      this.bossBar.classList.toggle('vulnerable', boss.combatant.state === 'vulnerable');
    }
    const seen = new Set<string>();
    for (const e of enemies) {
      if (e.def.boss) continue;
      const show = e.alive && (e === lock || now - e.lastHurt < 5 || e.brain === 'attack' || e.brain === 'circle');
      if (!show) continue;
      const p = this.project(this.v.set(e.renderPosition.x, e.renderPosition.y + 2.35 * e.def.look.scale, e.renderPosition.z), camera, w, hgt);
      if (!p.on) continue;
      seen.add(e.id);
      let bar = this.bars.get(e.id);
      if (!bar) {
        const fill = h('div', { class: 'eb-fill' });
        const el = h('div', { class: 'enemy-bar' }, h('div', { class: 'eb-name', text: e.def.name }), h('div', { class: 'eb-track' }, fill));
        this.root.append(el);
        bar = { el, fill };
        this.bars.set(e.id, bar);
      }
      bar.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      bar.fill.style.transform = `scaleX(${e.combatant.health / e.def.maxHealth})`;
      bar.el.classList.toggle('vulnerable', e.combatant.state === 'vulnerable');
      bar.el.classList.toggle('locked', e === lock);
    }
    for (const [id, bar] of this.bars) if (!seen.has(id)) {
      bar.el.remove();
      this.bars.delete(id);
    }

    this.crosshair.hidden = !player.aiming || !!lock;
    this.crosshair.style.setProperty('--draw', String(player.bowDraw));
    this.crosshair.classList.toggle('full', player.bowDraw >= 1);
    this.reticle.hidden = true;
    if (lock) {
      const p = this.project(this.v.set(lock.renderPosition.x, lock.renderPosition.y + 1.2, lock.renderPosition.z), camera, w, hgt);
      this.reticle.hidden = !p.on;
      this.reticle.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
    }
    this.prompt.hidden = !finisherReady;
    this.combo.hidden = combo < 3;
    if (combo >= 3) this.combo.textContent = `${combo} HITS`;

    this.popups = this.popups.filter((pp) => {
      pp.t += dt;
      const p = this.project(this.v.copy(pp.pos).add(new THREE.Vector3(0, pp.t * 0.9, 0)), camera, w, hgt);
      pp.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
      pp.el.style.opacity = String(Math.max(0, 1 - Math.max(0, pp.t - 0.6) / 0.5));
      if (pp.t > 1.1 || !p.on) {
        pp.el.remove();
        return false;
      }
      return true;
    });
  }

  private updateAbilities(player: Player): void {
    const ab = player.abilities;
    for (const [el, slot] of this.abilitySlots) {
      const id = el as keyof typeof abilities;
      const unlocked = ab.unlocked.has(id);
      const cd = ab.cooldownOf(id);
      slot.el.classList.toggle('locked', !unlocked);
      slot.el.classList.toggle('selected', ab.selected === id);
      slot.el.classList.toggle('ready', unlocked && cd <= 0);
      slot.el.classList.toggle('active', (id === 'earth' && player.aegisT > 0) || player.cast?.def.element === id);
      slot.cd.style.setProperty('--cd', String(unlocked ? ab.cooldownRatio(id) : 0));
      slot.time.textContent = unlocked && cd > 0 ? String(Math.ceil(cd)) : '';
      slot.el.title = unlocked ? abilities[id].name : 'Attune at this element\'s shrine to unlock';
    }
    const sel = abilities[ab.selected];
    // Ability name with its skill level, and the weapon imbue (Z) state.
    this.abilityName.textContent = `${sel.name} · Lv ${ab.level(ab.selected)}`;
    // Weapon coat (Z): name and time left in the element's colours; hints a fusion when one is possible.
    const im = ab.imbue;
    const c1 = hex(elements[im?.element ?? ab.selected].glow);
    const c2 = hex(elements[im?.second ?? im?.element ?? ab.selected].glow);
    this.imbueEl.style.setProperty('--c1', c1);
    this.imbueEl.style.setProperty('--c2', c2);
    this.imbueEl.classList.toggle('on', !!im);
    this.imbueEl.classList.toggle('fused', !!im?.second);
    let text: string;
    if (im) text = `${imbueLabel(im)} ${Math.ceil(im.remaining)}s${ab.canFuse() ? ` · Z fuse ${fusionName(im.element, ab.selected) ?? ''}` : ''}`;
    else if (ab.imbueCooldown > 0) text = `${imbueNames[ab.selected]} in ${Math.ceil(ab.imbueCooldown)}s`;
    else text = imbueNames[ab.selected];
    this.imbueText.textContent = text;
    this.imbueFill.style.width = im ? `${Math.min(100, (im.remaining / im.duration) * 100)}%` : '0%';
    const dodge = ab.selected !== 'air' ? elementDodge[ab.selected] : null;
    const dcd = ab.dodgeCooldownOf(ab.selected);
    this.dodgeEl.replaceChildren(h('kbd', { text: 'C' }), dodge ? `${dodge.name}${dcd > 0 ? ` ${Math.ceil(dcd)}s` : ''}` : 'roll');
    const fail = player.castFailed;
    if (fail && fail.at !== this.lastFail) {
      this.lastFail = fail.at;
      const slot = this.abilitySlots.get(ab.selected)?.el;
      slot?.classList.remove('denied');
      void slot?.offsetWidth;
      slot?.classList.add('denied');
    }
  }

  clear(): void {
    this.noticeTime = 0;
    this.notice.classList.remove('visible');
    this.notice.replaceChildren();
    for (const b of this.bars.values()) b.el.remove();
    this.bars.clear();
    this.bossBar.hidden = true;
    this.silence();
    for (const p of this.popups) p.el.remove();
    this.popups = [];
    this.defeat.hidden = true;
  }
}


/** Inline SVG icons for the ability slots (constant markup, no user text). */
const abilityPaths: Record<string, string> = {
  fire: 'M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-9.5z',
  water: 'M12 2.5c3 4.5 6 8 6 11.5a6 6 0 0 1-12 0c0-3.5 3-7 6-11.5z',
  earth: 'M2 20l6-10 3.5 5 3-4.5L22 20z',
  air: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8',
};

function abilityIcon(el: string): HTMLElement {
  const wrap = h('div', { class: 'ab-icon' });
  const stroke = el === 'air';
  wrap.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${abilityPaths[el]}" fill="${stroke ? 'none' : 'currentColor'}" stroke="${stroke ? 'currentColor' : 'none'}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  return wrap;
}
