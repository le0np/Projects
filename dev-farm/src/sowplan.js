// plan-sadnje.py on the laptop: draw which seed the drone sows on which plot (owner, 24. 12.).
import { tr } from './i18n.js';
import { CROPS } from './data.js';
import { isUnlocked, planFromField, planNeeds, planPlots, plotUnlocked, sowPlanOn } from './sim.js';
import { idx, FIELD_A, FIELD_B } from './world.js';
import { soil, wildPlot } from './art.js';
import { iconUrl, toCanvas } from './render.js';

// The plots inside a field's fence, row by row, as they lie on the map.
const plotsOf = (f) => Array.from({ length: (f.w - 2) * (f.h - 2) },
  (_, k) => idx(f.x + 1 + k % (f.w - 2), f.y + 1 + Math.floor(k / (f.w - 2))));
const fields = [[tr`Prvo polje`, plotsOf(FIELD_A)], [tr`Drugo polje`, plotsOf(FIELD_B)]];

export function createSowPlan({ cb, button, el, close }) {
  let brush = CROPS[0].id;
  let state, sig, root, ground;
  let drawing = false;
  let held = false; // a mouse button is down: a rebuild now would lose the click or the stroke

  const picture = (crop) => {
    const img = new Image();
    img.src = iconUrl(crop);
    img.alt = '';
    img.draggable = false;
    return img;
  };

  function paintPlot(node) {
    const crop = state.sowPlan.plots[node.dataset.plot] ?? '';
    if (node.dataset.crop === crop) return;
    node.dataset.crop = crop;
    node.replaceChildren(...(crop && crop !== 'none' ? [picture(crop)] : []));
  }

  function draw(e) {
    const node = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sowplan .plot');
    if (!node) return;
    planPlots(state, [Number(node.dataset.plot)], brush === 'same' ? null : brush);
    paintPlot(node);
  }
  function endDraw() {
    held = false;
    if (!drawing) return;
    drawing = false;
    cb.onPlanDrawn();
  }
  window.addEventListener('pointerup', endDraw);
  window.addEventListener('pointercancel', endDraw);

  function brushes(s) {
    const box = el('div', '');
    box.append(el('h3', '', tr`Što sadiš`));
    const crops = CROPS.filter((c) => isUnlocked(s, c.id) || s.seeds[c.id] > 0 || Object.values(s.sowPlan.plots).includes(c.id));
    const add = (id, sign, name, count) => {
      const b = el('button', 'brush');
      b.type = 'button';
      b.dataset.brush = id;
      b.setAttribute('aria-pressed', String(brush === id));
      b.append(sign, name);
      if (count !== undefined) {
        const n = el('b', count ? '' : 'low', String(count));
        n.title = tr`sjemena imaš`;
        b.append(n);
      }
      b.onclick = () => { brush = id; cb.onChange(); };
      box.append(b);
    };
    for (const c of crops) add(c.id, picture(c.id), c.name, s.seeds[c.id]);
    add('none', el('i', '', '✕'), tr`Ne sadi`);
    add('same', el('i', '', '↻'), tr`Isto kao prije`);
    return box;
  }

  function maps(s) {
    ground ??= [0, 1, 2].map((v) => [toCanvas(soil(false, v)), toCanvas(wildPlot(v))].map((c) => `url(${c.toDataURL()})`));
    const box = el('div', 'maps' + (sowPlanOn(s) ? '' : ' off'));
    for (const [name, plots] of fields) {
      const field = el('div', '');
      const map = el('div', 'map');
      for (const [k, i] of plots.entries()) {
        const open = plotUnlocked(s, i);
        const node = el('div', open ? 'plot' : 'plot wild');
        node.style.backgroundImage = ground[k % 3][open ? 0 : 1];
        if (open) {
          node.dataset.plot = i;
          paintPlot(node);
        }
        map.append(node);
      }
      map.onpointerdown = (e) => { if (e.button === 0) { drawing = true; draw(e); } };
      map.onpointermove = (e) => { if (drawing) draw(e); };
      field.append(el('h3', '', name), map);
      box.append(field);
    }
    box.append(el('p', '', tr`Odaberi sjeme pa povuci mišem preko parcela. Neoznačena parcela dobiva isto što je na njoj raslo.`));
    return box;
  }

  function summary(s) {
    const box = el('div', '');
    box.append(el('h3', '', tr`Sjeme za cijeli plan`));
    const needs = planNeeds(s);
    for (const c of CROPS) {
      const n = needs[c.id];
      if (!n) continue;
      const row = el('div', 'seed-row');
      const missing = n - s.seeds[c.id];
      row.append(picture(c.id), c.name, el('b', missing > 0 ? 'low' : 'enough', missing > 0 ? tr`fali ${missing}` : n + ' ✓'));
      box.append(row);
    }
    if (!Object.keys(needs).length) box.append(el('p', '', tr`Plan je prazan.`));
    box.append(el('p', '', tr`Dron sadi po planu nakon berbe i na prazne parcele.`),
      el('p', '', tr`Kad nema sjemena, parcela ostaje prazna, a dron javi što fali.`));
    return box;
  }

  function footer(s) {
    const on = sowPlanOn(s);
    const foot = el('footer', '');
    const toggle = el('button', 'switch');
    toggle.type = 'button';
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-checked', String(on));
    toggle.append(tr`Plan sadnje: ${on ? tr`uključen` : tr`isključen`}`, el('i', ''));
    toggle.onclick = cb.onToggleSowPlan;
    foot.append(
      button(tr`Očisti plan`, () => { s.sowPlan.plots = {}; cb.onPlanDrawn(); }),
      button(tr`Prepiši sadašnje polje`, () => { planFromField(s); cb.onPlanDrawn(); }),
      toggle,
    );
    return foot;
  }

  return {
    update(s, scene) {
      state = s;
      if (held && root?.isConnected) return;
      const key = JSON.stringify([brush, s.sowPlan, sowPlanOn(s), s.seeds, s.fieldOpen, s.upgrades.field2, s.totalEarned]);
      if (key === sig && root?.isConnected) return;
      sig = key;
      const top = root?.isConnected ? root.scrollTop : 0;
      root = el('section', 'farm-os sowplan');
      root.onpointerdown = () => { held = true; };
      const head = el('header', '', tr`FarmOS 0.6   /   plan-sadnje.py`);
      head.append(button('✕ Esc', close));
      root.append(head, brushes(s), maps(s), summary(s), footer(s));
      scene.replaceChildren(root);
      root.scrollTop = top;
    },
  };
}
