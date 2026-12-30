import { tr } from './i18n.js';
import { DIFFICULTY, FARMER_NAMES, FARMER_OPTIONS, NAME_LIMIT } from './data.js';
import { farmerImage } from './render.js';

const labels = { beard: tr`Brada`, hair: tr`Frizura`, hairColor: tr`Boja kose`, outfit: tr`Odjeća`, hat: tr`Šešir` };
export const editing = () => document.getElementById('creator').open;

// A browser may force a close after a second Escape, bypassing cancel.
export function bindCreator(dialog, form, fresh, commit, cleanup) {
  let submitted = false;
  dialog.oncancel = event => { if (fresh) event.preventDefault(); };
  form.onsubmit = event => {
    event.preventDefault();
    if (submitted) return;
    submitted = true;
    if (dialog.open) dialog.close();
    commit();
  };
  function closed() {
    if (fresh && !submitted) {
      if (!form.checkValidity()) {
        dialog.showModal();
        form.reportValidity();
        return;
      }
      form.requestSubmit();
    }
    dialog.removeEventListener('close', closed);
    cleanup();
  }
  dialog.addEventListener('close', closed);
}

export function editFarmer(farmer, fresh, apply) {
  const get = id => document.getElementById(id);
  const dialog = get('creator');
  const draft = { body: farmer.body };
  const options = get('level-options');
  get('levels').hidden = !fresh;
  options.replaceChildren();
  function describe(level) {
    get('level-note').textContent = tr`${level.description} Početak · ${level.start} zl`;
  }
  for (const [id, level] of Object.entries(DIFFICULTY)) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'difficulty';
    radio.value = id;
    radio.checked = id === 'srednje';
    radio.onchange = () => describe(level);
    label.append(radio, level.label);
    options.append(label);
  }
  describe(DIFFICULTY.srednje);
  const input = get('farmer-name');
  input.value = farmer.name;
  input.maxLength = NAME_LIMIT;
  input.setCustomValidity('');
  let keepName = !fresh;
  input.oninput = () => {
    keepName = Boolean(input.value.trim());
    input.setCustomValidity(keepName ? '' : tr`Upiši ime.`);
  };
  get('creator-title').textContent = fresh ? tr`Novi farmer` : tr`Izgled farmera`;
  get('start-farm').textContent = fresh ? tr`Kreni na farmu` : tr`Spremi`;
  get('cancel-look').textContent = fresh ? tr`◀ Natrag` : tr`Odustani`;
  get('cancel-look').onclick = () => {
    if (fresh) location.assign(location.pathname);
    else dialog.close();
  };
  const choices = get('choices');
  choices.replaceChildren();
  const randomize = [];
  for (const [key, values] of Object.entries(FARMER_OPTIONS)) {
    const row = document.createElement('div');
    row.dataset.option = key;
    const value = document.createElement('output');
    function select(i) {
      const n = (i + values.length) % values.length;
      draft[key] = key === 'hat' ? Boolean(n) : n;
      value.textContent = values[n];
    }
    function arrow(step) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = step < 0 ? '◀' : '▶';
      button.setAttribute('aria-label', labels[key] + (step < 0 ? ' −' : ' +'));
      button.onclick = () => select(Number(draft[key]) + step);
      return button;
    }
    row.append(labels[key], arrow(-1), value, arrow(1));
    choices.append(row);
    select(Number(farmer[key]));
    randomize.push(() => select(Math.floor(Math.random() * values.length)));
  }
  const cards = [...get('body-options').querySelectorAll('button')];
  function selectBody(body) {
    draft.body = body;
    choices.querySelector('[data-option="beard"]').hidden = body !== 'm';
    for (const card of cards) card.setAttribute('aria-pressed', card.dataset.body === body);
  }
  for (const card of cards) card.onclick = () => selectBody(card.dataset.body);
  selectBody(farmer.body);
  get('shuffle').onclick = () => {
    selectBody(Math.random() < 0.5 ? 'm' : 'f');
    randomize.forEach(pick => pick());
    if (!keepName) {
      const names = FARMER_NAMES.filter(name => name !== input.value);
      input.value = names[Math.floor(Math.random() * names.length)];
      input.setCustomValidity('');
    }
  };
  let step = 0;
  function draw(canvas, body, frame, hair = draft.hair) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 24, 32);
    ctx.drawImage(farmerImage({ ...draft, body, hair }, 'down', frame), 0, 0);
  }
  function preview() {
    draw(dialog.querySelector('.portrait canvas'), draft.body, step++ % 4);
    for (const card of cards) {
      const body = card.dataset.body;
      draw(card.querySelector('canvas'), body, 0, body === 'm' ? 0 : 1);
    }
  }
  preview();
  const timer = setInterval(preview, 150);
  bindCreator(dialog, get('farmer-form'), fresh, () => {
    apply({ ...draft, beard: draft.body === 'm' ? draft.beard : 0, name: input.value.trim() }, options.querySelector(':checked').value);
  }, () => clearInterval(timer));
  dialog.showModal();
}
