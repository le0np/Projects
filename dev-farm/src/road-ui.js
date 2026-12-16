import { DIFFICULTY, ROADMAP, FAIR, zl } from './data.js';
import { goodById, medalIndex, parseItem, roadmapValues } from './sim.js';

const dialog = () => document.getElementById('road-dialog');
const duration = seconds => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60,
  Math.floor(seconds) % 60].map(n => String(n).padStart(2, '0')).join(':');

export function renderRoad(s) {
  const root = document.getElementById('phone-road');
  const r = s.roadmap, v = roadmapValues(s);
  const sprint = ROADMAP[r.sprints.length];
  const lines = r.score === null ? [
    '<strong>Sajam za ' + (r.fairDay - s.day) + ' dana · dan ' + r.fairDay + '</strong>',
    '<h3>' + (sprint?.name ?? 'Spremno za sajam') + '</h3>',
    ...(sprint?.tasks ?? []).map(([key, title, goal = 1]) =>
      (r.tasks[key] ? '✓ ' : '□ ') + title + (!r.tasks[key] && goal > 1 ? ' · ' + Math.floor(v[key]) + '/' + goal : '')),
    '<h3>Sajamski sanduk</h3>',
    'Trajno izdvoji iz torbe po 1 kg triju različitih usjeva ★★★★★ te 3 kg meda ili 12 jaja.',
    'U sanduku · ' + (r.box.map(id => goodById[id].name).join(', ') || 'prazno'),
  ] : ['<h3>Release v1.0 ✔</h3>', FAIR.medals[medalIndex(r.score, s)] + ' · ' + r.score + '/100'];
  if (r.score === null) {
    const stock = new Map();
    for (const item of s.bag) {
      const p = parseItem(item?.id);
      if (!p?.crop || r.box.includes(p.crop)) continue;
      if (['egg', 'honey'].includes(p.crop) ? v.food : p.tier !== 5 || v.fruit >= FAIR.fruit) continue;
      stock.set(p.crop, (stock.get(p.crop) || 0) + item.n);
    }
    for (const [id, n] of stock) {
      const need = FAIR[id] ?? 1;
      lines.push('<button data-crop="' + id + '"' + (n < need ? ' disabled' : '') +
        '>Izdvoji · ' + goodById[id].name + ' × ' + need + '</button>');
    }
  }
  const html = lines.map(line => '<p>' + line + '</p>').join('');
  if (root.dataset.content !== html) {
    root.innerHTML = html;
    root.dataset.content = html;
  }
}

export function showLog(s) {
  const d = dialog(), r = s.roadmap;
  const rows = ROADMAP.map(({ name }, i) => {
    const end = r.sprints[i], start = r.sprints[i - 1]?.seconds ?? 0;
    return '<tr><td>' + name + '</td>' + (end ? '<td>' + end.day + '</td><td>' +
      duration(end.seconds) + '</td><td>' + duration(end.seconds - start) + '</td>' :
      '<td colspan="3">—</td>') + '</tr>';
  });
  d.innerHTML = '<h2>Playtest log · ' + duration(r.seconds) + '</h2><table><tr><th>Sprint</th><th>Dan</th>' +
    '<th>Ukupno</th><th>Trajanje</th></tr>' + rows.join('') +
    '</table><button>Kopiraj kao JSON</button><button>Zatvori</button>';
  const [copy, close] = d.querySelectorAll('button');
  copy.onclick = async () => {
    const json = JSON.stringify(r, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      copy.textContent = 'Kopirano';
    } catch {
      const area = document.createElement('textarea');
      area.value = json;
      d.append(area);
      area.select();
    }
  };
  close.onclick = () => d.close();
  d.showModal();
}

export function showFair(s, save) {
  const d = dialog(), r = s.roadmap;
  if (d.open && d.dataset.fair) return;
  if (d.open) d.close();
  d.dataset.fair = 'true';
  d.oncancel = e => e.preventDefault();
  const medal = medalIndex(r.score, s);
  const inventions = ['pump', 'drone', 'replant', 'ads'].filter(k => s.upgrades[k]).length +
    s.sprinklers.length + Object.values(s.online.channels).filter(Boolean).length;
  d.innerHTML = '<canvas width="144" height="40"></canvas><h2>Seoski sajam · dan ' + s.day +
    '</h2><p>Bravo! ' + FAIR.medals[medal] + ' · ' + DIFFICULTY[s.fairDifficulty ?? s.difficulty].label + ' · ' + r.score + '/100</p><p>Zarada ' +
    s.totalEarned / zl(1) + ' zl · Berba ' + r.kg + ' kg · Klasa ' + ('★'.repeat(r.best) || '—') +
    '</p><p>Izumi ' + inventions + ' · Igranje ' + duration(r.seconds) + '</p><button>Nastavi igrati</button>';
  d.querySelector('h2').prepend(s.farmer.name + ' · ');
  const c = d.querySelector('canvas').getContext('2d');
  function rect(color, ...args) { c.fillStyle = color; c.fillRect(...args); }
  rect('#9adbe5', 0, 0, 144, 40);
  rect('#809c50', 0, 30, 144, 10);
  for (const x of [8, 100]) {
    rect('#76442d', x, 14, 36, 21);
    rect('#412936', x + 3, 17, 30, 10);
    for (let i = 0; i < 10; i++) rect(i % 2 ? '#ffedb2' : '#cc4846', x - 2 + i * 4, 10, 4, 8);
    for (let i = 0; i < 7; i++) rect(i % 2 ? '#f59d43' : '#97bc38', x + 4 + i * 4, 24, 3, 3);
  }
  rect('#ae3844', 65, 3, 14, 14);
  rect(FAIR.colors[medal], 62, 14, 20, 14);
  rect(FAIR.colors[medal], 65, 11, 14, 20);
  rect('#fff9c8', 66, 15, 4, 3);
  d.querySelector('button').onclick = () => {
    r.pending = false;
    delete d.dataset.fair;
    d.oncancel = null;
    d.close();
    save();
  };
  d.showModal();
}
