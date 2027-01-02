import { abilities } from '../config/abilities';
import { elements, type ElementId } from '../config/elements';
import { regions } from '../config/regions';
import { passives } from '../config/passives';
import { MAX_SKILL_LEVEL, skills } from '../config/skills';
import { h } from './dom';

export interface ShrineView {
  regionId: string;
  hasMount: boolean;
  /** Unlocked mounts; the selected one answers M. */
  mounts: { id: 'dunemane' | 'skywing'; name: string; selected: boolean }[];
  /** Only at the Galecrest shrine: open once Dunemane is unlocked. */
  skyTrial: { open: boolean; done: boolean; best: number | null } | null;
  bonded: boolean;
  attuned: boolean;
  /** Elements whose ability the player already has. */
  unlocked: ElementId[];
  /** Ids of discovered shrines, by region. */
  attunedRegions: string[];
  waystones: { name: string; lit: boolean }[];
  skillPoints: number;
  /** Class passive (element chosen at character creation). */
  passive: ElementId;
  skills: { element: ElementId; unlocked: boolean; level: number; cost: number | null }[];
}

export interface ShrineHandlers {
  upgrade(el: ElementId): void;
  mount(): void;
  selectMount(id: 'dunemane' | 'skywing'): void;
  skyTrial(): void;
  attune(): void;
  rest(): void;
  travel(regionId: string): void;
  close(): void;
}

/** Shrine menu (E at a shrine): attune to unlock the element, rest to recover, travel between regions. */
export class ShrinePanel {
  readonly root: HTMLElement;
  private card: HTMLElement;

  constructor(parent: HTMLElement, private readonly handlers: ShrineHandlers) {
    this.card = h('div', { class: 'modal-card shrine-card' });
    this.root = h('div', { class: 'modal shrine', attrs: { hidden: '' } }, this.card);
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.handlers.close();
    });
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(v: ShrineView): void {
    this.render(v);
    this.root.hidden = false;
  }

  close(): void {
    this.root.hidden = true;
  }

  render(v: ShrineView): void {
    const region = regions[v.regionId];
    const el = elements[region.element];
    const ability = abilities[region.element];
    const knows = v.unlocked.includes(region.element);
    const status = v.attuned
      ? h('p', { class: 'shrine-status' }, 'You are attuned to this shrine. ', h('strong', { text: ability.name }), knows ? ' is yours.' : '')
      : h(
          'p',
          { class: 'shrine-status' },
          `The ${el.name.toLowerCase()} crystal hums, waiting. Attune to `,
          knows ? 'mark it as a place of rest.' : h('strong', { text: `learn ${ability.name}` }),
          knows ? '' : ` — ${ability.description}`,
        );
    const actions = h('div', { class: 'shrine-actions' });
    if (!v.attuned) actions.append(h('button', { class: 'btn primary', text: `Attune to ${el.name}`, attrs: { 'data-shrine': 'attune' }, on: { click: () => this.handlers.attune() } }));
    actions.append(h('button', { class: 'btn ghost', text: 'Rest — restore health and abilities', attrs: { 'data-shrine': 'rest' }, on: { click: () => this.handlers.rest() } }));

    const mount = h('button', {
      class: 'btn ghost', attrs: { 'data-shrine': 'mount' },
      text: v.hasMount ? 'Dunemane · Unlocked' : v.bonded ? 'Unlock mount · Dunemane' : 'Dunemane · Reach Bonded with a creature',
      on: { click: () => this.handlers.mount() },
    });
    mount.disabled = v.hasMount || !v.bonded;
    actions.append(mount);

    if (v.mounts.length > 1) {
      for (const m of v.mounts) {
        actions.append(h('button', {
          class: 'btn ghost', attrs: { 'data-select-mount': m.id },
          text: m.selected ? `${m.name} · answers M` : `Ride ${m.name} with M`,
          on: { click: () => this.handlers.selectMount(m.id) },
        }));
        (actions.lastElementChild as HTMLButtonElement).disabled = m.selected;
      }
    }
    if (v.skyTrial) {
      const t = v.skyTrial;
      const best = t.best === null ? '' : `  ·  best ${t.best.toFixed(1)} s`;
      const trial = h('button', {
        class: t.open && !t.done ? 'btn primary' : 'btn ghost', attrs: { 'data-shrine': 'skytrial' },
        text: !t.open ? 'Sky Trial · Unlock Dunemane first' : t.done ? `Sky Trial · Fly again${best}` : 'Sky Trial · Earn Skywing',
        on: { click: () => this.handlers.skyTrial() },
      });
      trial.disabled = !t.open;
      actions.append(trial);
    }

    const travel = h('div', { class: 'shrine-travel' });
    for (const r of Object.values(regions)) {
      const here = r.id === v.regionId;
      const known = v.attunedRegions.includes(r.id);
      const btn = h(
        'button',
        { class: 'btn ghost', attrs: { 'data-travel': r.id }, on: { click: () => this.handlers.travel(r.id) } },
        r.name,
        h('small', { text: here ? 'You are here' : known ? `${elements[r.element].name} · attuned` : `${elements[r.element].name} · ${r.direction}, unexplored` }),
      );
      btn.disabled = here;
      travel.append(btn);
    }

    const lit = v.waystones.filter((w) => w.lit).length;
    const disc = h(
      'div',
      { class: 'shrine-discoveries' },
      ...v.waystones.map((w) => h('div', { text: `${w.lit ? '◆' : '◇'} ${w.lit ? w.name : 'Unlit waystone'}` })),
    );

    // Skills: each element has 5 levels, bought with skill points from experience and discoveries.
    const skillList = h('div', { class: 'shrine-skills' });
    for (const sk of v.skills) {
      const def = skills[sk.element];
      const pips = '●'.repeat(sk.level) + '○'.repeat(MAX_SKILL_LEVEL - sk.level);
      const next = sk.level < MAX_SKILL_LEVEL ? def.levels[sk.level].note : 'Mastered';
      const btn = h('button', {
        class: 'btn ghost',
        attrs: { 'data-skill': sk.element },
        text: !sk.unlocked ? 'Locked' : sk.cost === null ? 'Max' : `Level up · ${sk.cost} pt`,
        on: { click: () => this.handlers.upgrade(sk.element) },
      });
      btn.disabled = !sk.unlocked || sk.cost === null || sk.cost > v.skillPoints;
      skillList.append(
        h(
          'div',
          { class: `shrine-skill${sk.unlocked ? '' : ' locked'}` },
          h('div', { class: 'skill-head' }, h('strong', { text: def.name }), h('span', { class: 'skill-pips', text: ` ${pips}` })),
          h('small', { text: sk.unlocked ? `Next: ${next}` : `Attune at the ${elements[sk.element].name.toLowerCase()} shrine to unlock` }),
          btn,
        ),
      );
    }

    this.card.replaceChildren(
      h('div', { class: 'shrine-sub', text: `Shrine of ${el.name}` }),
      h('h2', { text: region.name }),
      status,
      actions,
      h('div', { class: 'shrine-h', text: `Skills · ${v.skillPoints} point${v.skillPoints === 1 ? '' : 's'}` }),
      h('div', { class: 'shrine-passive' }, h('strong', { text: `Passive · ${passives[v.passive].name}` }), h('small', { text: ` ${passives[v.passive].summary}` })),
      skillList,
      h('div', { class: 'shrine-h', text: 'Journey' }),
      travel,
      h('div', { class: 'shrine-h', text: `Waystones ${lit} / ${v.waystones.length}` }),
      disc,
      h('div', { class: 'row end' }, h('button', { class: 'btn ghost', text: 'Leave', attrs: { 'data-shrine': 'close' }, on: { click: () => this.handlers.close() } })),
    );
  }
}
