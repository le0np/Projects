import { DIFFICULTY, FARMER_NAMES, FARMER_OPTIONS, NAME_LIMIT } from './data.js';
import { farmerImage } from './render.js';

const labels = { hair: 'Frizura', hairColor: 'Boja kose', outfit: 'Odjeća', hat: 'Šešir' };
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
  const draft = {};
  const options = get('level-options');
  get('levels').hidden = !fresh;
  options.replaceChildren();
  function describe(level) {
    get('level-note').textContent = level.description + ' Početak · ' + level.start + ' zl';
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
    input.setCustomValidity(keepName ? '' : 'Upiši ime.');
  };
  get('creator-title').textContent = fresh ? 'Novi farmer' : 'Izgled farmera';
  get('start-farm').textContent = fresh ? 'Kreni na farmu' : 'Spremi';
  get('cancel-look').hidden = fresh;
  get('cancel-look').onclick = () => dialog.close();
  const choices = get('choices');
  choices.replaceChildren();
  const randomize = [];
  for (const [key, values] of Object.entries(FARMER_OPTIONS)) {
    const row = document.createElement('div');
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
  get('shuffle').onclick = () => {
    randomize.forEach(pick => pick());
    if (!keepName) {
      const names = FARMER_NAMES.filter(name => name !== input.value);
      input.value = names[Math.floor(Math.random() * names.length)];
      input.setCustomValidity('');
    }
  };
  const ctx = dialog.querySelector('canvas').getContext('2d');
  let step = 0;
  function preview() {
    ctx.clearRect(0, 0, 96, 32);
    ['down', 'right', 'up', 'left'].forEach((dir, i) => {
      ctx.save();
      ctx.translate(24 * i, 0);
      if (dir === 'left') { ctx.translate(24, 0); ctx.scale(-1, 1); }
      ctx.drawImage(farmerImage(draft, dir, step % 4), 0, 0);
      ctx.restore();
    });
    step++;
  }
  preview();
  const timer = setInterval(preview, 150);
  bindCreator(dialog, get('farmer-form'), fresh, () => {
    apply({ ...draft, name: input.value.trim() }, options.querySelector(':checked').value);
  }, () => clearInterval(timer));
  dialog.showModal();
}
