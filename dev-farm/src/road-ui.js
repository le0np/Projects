import { drawAward, farmerImage, toCanvas } from './render.js';
import { person, VILLAGERS, icon } from './art.js';
import { DIFFICULTY, ROADMAP, FAIR, zl } from './data.js';
import { fairBreakdown, goodById, medalIndex, parseItem, roadmapValues } from './sim.js';

const dialog = () => document.getElementById('road-dialog');
const duration = seconds => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60,
  Math.floor(seconds) % 60].map(n => String(n).padStart(2, '0')).join(':');

const criteria = [
  ['Plodovi', 'Izdvoji po 1 kg triju usjeva ★★★★★.'],
  ['Popunjenost sanduka', 'Svako popunjeno mjesto donosi 5 bodova.'],
  ['Jaja ili med', `Izdvoji ${FAIR.egg} jaja ili ${FAIR.honey} kg meda u sanduk.`],
  ['Ugled', 'Na tržnici prodaj robu s barem 3 zvjezdice.'],
  ['Zarada', `Zaradi ukupno ${FAIR.income} zl, bez odbijanja troškova.`],
  ['Izgled farme', 'Svaka obnova kuće i svaki postavljeni ukras donose po bod.'],
];

function scoreCard(s, preview = false) {
  const { score, categories } = fairBreakdown(s);
  const rows = categories.map(({ points, max },i) => {
    const [name,tip] = criteria[i];
    const value = points === max ? max : Math.min(max - 0.01, Math.round(points * 100) / 100);
    return `<div class="fair-row"><b>${name}</b><strong>${String(value).replace('.', ',')}/${max}</strong>
      <small>${tip}</small></div>`;
  });
  return `<section class="fair-card"><h3>${preview ? 'Procjena za sajam · ' + score + '/100' : 'Bodovi po kategorijama'}</h3>
    ${rows.join('')}<small>Bodovi se zbrajaju prije zaokruživanja. Sprintovi se ne boduju.</small></section>`;
}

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
  ] : ['<h3>Release v1.0 ✔ · ' + award(medalIndex(r.score, s)) + '</h3>', 'Bodovi · ' + r.score + '/100'];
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
  const html = lines.map(line => '<p>' + line + '</p>').join('') + (r.score === null ? scoreCard(s,true) : '');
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

const award = m => FAIR.medals[m] + (m < 3 ? ' medalja' : '');

function fairScene(canvas, s, medal) {
  const c = canvas.getContext('2d');
  const rect = (color, ...args) => { c.fillStyle = color; c.fillRect(...args); };
  rect('#92d8eb', 0, 0, 224, 96);
  for (let x = 0; x < 224; x += 32) {
    rect('#fff6d8', x, 10 + x % 7, 23, 3);
    rect('#fff6d8', x + 5, 7 + x % 7, 12, 4);
    rect('#50916a', x, 38 + x % 11, 32, 24);
    rect('#67aa68', x + 3, 34 + x % 11, 24, 10);
  }
  rect('#91bd5c', 0, 58, 224, 38);
  rect('#d7a45b', 0, 79, 224, 17);
  for (let x = 2; x < 224; x += 8) {
    const y = Math.round(4 + 5 * Math.abs(Math.sin(x / 35)));
    rect('#664133', x, y, 8, 1);
    for (let j = 0; j < 3; j++) rect(x % 16 === 2 ? '#e85443' : '#ffda62', x + j, y + 1 + j * 2, 6 - 2 * j, 2);
  }
  for (const x of [7, 145]) {
    rect('#573343', x, 34, 72, 43);
    rect('#af5839', x + 2, 61, 68, 14);
    for (let i = 0; i < 9; i++) {
      rect(i % 2 ? '#fff1ba' : x === 7 ? '#cf4040' : '#217a83', x + i * 8, 23, 8, 13);
      rect('#ffdb91', x + i * 8 + 1, 36, 6, 2);
      rect('#884832', x + i * 8, 63, 1, 12);
    }
  }
  VILLAGERS.slice(0, 3).forEach((look, i) => c.drawImage(toCanvas(person(look)), 145 + i * 24, 31));
  for (const x of [5, 143]) rect('#ffd185', x, 60, 76, 4);
  s.roadmap.box.forEach((id, i) => c.drawImage(toCanvas(icon(id)), 11 + i * 16, 44));
  rect('#683b32', 89, 78, 46, 9);
  rect('#ffd87e', 87, 76, 50, 4);
  c.drawImage(farmerImage(s.farmer, 'down', 0), 100, 44);
  drawAward(c, medal, 112, 26);
  const still = c.getImageData(0, 0, 224, 96);
  const start = performance.now();
  function confetti(now) {
    if (!canvas.isConnected) return;
    c.putImageData(still, 0, 0);
    const t = (now - start) / FAIR.confettiMs;
    if (t >= 1) return;
    for (let i = 0; i < 66; i++) {
      rect(['#fff299', '#ff6262', '#49cabb'][i % 3],
        Math.round(i * 73 % 224 + 5 * Math.sin(i + t * 10)), Math.floor(t * 140 - i % 42), 2, 3);
    }
    requestAnimationFrame(confetti);
  }
  requestAnimationFrame(confetti);
}

export function showFair(s, onReturn) {
  const d = dialog(), r = s.roadmap;
  const medal = medalIndex(r.score, s);
  const lines = FAIR.messages[medal];
  const inventions = ['pump', 'drone', 'replant', 'ads'].filter(k => s.upgrades[k]).length +
    s.sprinklers.length + Object.values(s.online.channels).filter(Boolean).length;
  const ratio = s.totalSpent ? ((s.totalEarned - (s.earningsBaseline ?? 0)) / s.totalSpent).toFixed(2).replace('.', ',') : null;
  const harvest = r.kg ? 'Berba ' + r.kg + ' kg · Klasa ' + '★'.repeat(r.best) : 'još nema berbe';
  d.classList.remove('travelling');
  d.innerHTML = `<canvas width="224" height="96"></canvas><h2>Seoski sajam · dan ${s.day}</h2>
    <strong>${award(medal)} · ${DIFFICULTY[s.fairDifficulty ?? s.difficulty].label} · ${r.score}/100</strong>
    <p>${lines[(r.score + s.farmer.name.length) % lines.length]}</p>
    ${scoreCard(s)}
    <p>Zarada ${s.totalEarned / zl(1)} zl · ${harvest}</p>
    <p>Potrošeno ${s.totalSpent / zl(1)} zl${ratio ? ' · Zarada / potrošnja ' + ratio : ''}
    ${s.earningsBaseline === null ? '' : '<br>(potrošnja i omjer od nadogradnje)'}</p>
    <p>Izumi ${inventions} · Igranje ${duration(r.seconds)}</p><button>Nastavi igrati</button>`;
  d.querySelector('h2').prepend(s.farmer.name + ' · ');
  fairScene(d.querySelector('canvas'), s, medal);
  d.querySelector('button').onclick = onReturn;
  d.querySelector('button').focus({ preventScroll:true });
  d.scrollTop = 0;
}
