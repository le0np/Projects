// tiny pixel sprite -> inline svg. rows: strings, pal: char->color, '.' transparent
function px(rows, pal, s = 4) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  let r = '';
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (pal[c]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[c]}"/>`; }));
  return `<svg width="${w * s}" height="${h * s}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${r}</svg>`;
}
const P = { k: '#2a1a12', w: '#f6efe0', b: '#6b3e1e', B: '#3d2414', r: '#c0463a', R: '#8f2e27', y: '#ffd45a', g: '#5d9e40', G: '#3c6e2a', s: '#9aa3ad', S: '#5c6670', l: '#8fd3ff', L: '#3b7fbf', o: '#e08a3c', t: '#c99460', T: '#8a5a34', c: '#e9dcc0', d: '#1e2228', p: '#e7a6b8' };
const SPR = {
  bed: ['................', '.TT..........TT.', '.TtT........TtT.', '.TtTwwwrRrRrTtT.', '.TtTwwwRrRrRTtT.', '.TtTrRrRrRrRTtT.', '.TtTRrRrRrRrTtT.', '.TTTTTTTTTTTTTT.', '.TtttttttttttT..', '.TT..........TT.'],
  laptop: ['................', '..dddddddddddd..', '..dLLLLLLLLLLd..', '..dLlLLgLLLLLd..', '..dLLLLggLLLLd..', '..dLlllLLLLLLd..', '..dLLLLLLLLLLd..', '..dddddddddddd..', '.ssssssssssssss.', 'SSSSSSSSSSSSSSSS'],
  mug: ['...........', '..w..w.....', '...w..w....', '.kkkkkkk...', '.kwwwwwkkk.', '.kbbbbbk.k.', '.kbbbbbk.k.', '.kbbbbbkkk.', '.kbbbbbk...', '..kkkkk....'],
  moka: ['....kk....', '...kssk...', '..kssssk..', '...kssk.kk', '..kssssskk', '.kssssssk.', '.kSSSSSSk.', '..kkkkkk..'],
  clock: ['..k....k..', '.kkkkkkkk.', 'kryyyyyyrk', 'kywwwwwwyk', 'kywwkwwwyk', 'kywwkkkwyk', 'kywwwwwwyk', 'kryyyyyyrk', '.kkkkkkkk.', '.k......k.'],
  plan: ['kkkkkkkkkkkk', 'kLLLLLLLLLLk', 'kLLLwLLLLLLk', 'kLLwLwLLLLLk', 'kLwLLLwLLLLk', 'kLwLLLwLLLLk', 'kLwwwwwLLLLk', 'kLLLLLLLLLLk', 'kkkkkkkkkkkk'],
  h1: ['......rr......', '....rrRRrr....', '..rrRRRRRRrr..', 'rrRRRRRRRRRRrr', '.TtTtTtTtTtTt.', '.TgTyyTTyyTgT.', '.TgTyyTTyyTgT.', '.TtTtTbbTtTtT.', '.TtTtTbbTtTtT.', 'SSSSSSSSSSSSSS'],
  h2: ['......rr........', '....rrRRrr......', '..rrRRRRRRrr....', 'rrRRRRRRRRRRrr..', '.TtTtTtTtTtTt...', '.TgTyyTTyyTgTkk.', '.TgTyyTTyyTgTyk.', '.TtTtTbbTtTtTkk.', 'tttttttttttttttt', 'SSSSSSSSSSSSSSSS'],
  h3: ['......rr..........', '....rrRRrr........', '..rrRRRRRRrr..llll', 'rrRRRRRRRRRRrrlgll', '.TtTtTtTtTtTt.lgGl', '.TgTyyTTyyTgT.lggl', '.TgTyyTTyyTgT.lgGl', '.TtTtTbbTtTtT.llll', 'tttttttttttttttttt', 'SSSSSSSSSSSSSSSSSS'],
  stone: ['..kkkk..', '.kssssk.', 'kssSsssk', 'ksSSssSk', '.kkkkkk.'],
  nail: ['kkkkk', '.ksk.', '.ksk.', '.ksk.', '..k..'],
  coin: ['.kkkk.', 'kyyyyk', 'kyokyk', 'kyokyk', 'kyyyyk', '.kkkk.'],
  zzz: ['kkkk', '..k.', '.k..', 'kkkk'],
};
function spr(name, s) { return px(SPR[name], P, s); }
document.querySelectorAll('[data-spr]').forEach(e => e.innerHTML = spr(e.dataset.spr, +e.dataset.s || 4));
