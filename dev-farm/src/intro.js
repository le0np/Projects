import { tr, lang, LANGUAGES } from './i18n.js';
import { createState } from './sim.js';
import { CROPS } from './data.js';
import { PLOTS_A, PLOTS_B } from './world.js';
import { createRenderer, toCanvas } from './render.js';
import { drone } from './art.js';

export function demoFarm() {
  const s = createState();
  s.day = 59;
  s.clock = 18 * 60 + 30;
  for (const key of Object.keys(s.upgrades)) s.upgrades[key] = true;
  s.upgrades.drone = false; // the camera is the drone
  Object.assign(s.market, { van:true, stall:true });
  Object.assign(s.coop, { built:true, hens:6, feed:12 });
  s.pet = { kind:'dog', name:'Roki' };
  s.hives = [{ x:15, y:8, honey:2 }];
  s.fieldOpen = { a:PLOTS_A.length, b:PLOTS_B.length };
  for (const [i,p] of Object.entries(s.plots))
    Object.assign(p, { crop:CROPS[Math.floor(i / 96) % CROPS.length].id, progress:1 });
  s.sprinklers = [8,19].flatMap(y => [21,25].map(x => ({x,y})));
  return s;
}

export const choices = saved => saved ? [1,2,3,4,5] : [2,3,4,5];

// Seconds, map coordinates in tiles, magnification. Owner (23. 12.): shorter, and close
// enough that the whole farm is never in view at once.
export const route = [[1,41,12,2.4],[2.8,35,19,2.6],[4.6,24,19,2.6],[6.4,24,9,2.6],
  [8,15,6,2.8],[9.4,9.5,8,3],[10.5,8.5,9.5,3.2]];
// The rest of the opening follows the last waypoint: wave, cut to the still camera, menu.
export const TIMES = { black:1, arrive:route.at(-1)[0] };
TIMES.wave = [TIMES.arrive, TIMES.arrive + 1.5];
TIMES.cut = TIMES.arrive + 1;
TIMES.done = TIMES.arrive + 2;

function camera(t, canvas) {
  const i = Math.max(1,route.findLastIndex(p => p[0] <= t) + 1);
  const a = route[i-1], b = route[i] ?? a;
  const u = b === a ? 1 : Math.max(0,(t-a[0])/(b[0]-a[0]));
  const mix = k => a[k] + (b[k]-a[k])*u*u*(3-2*u);
  const zoom = mix(3);
  const w = canvas.clientWidth/zoom, h = canvas.clientHeight/zoom;
  const clamp = (x,max) => max < 0 ? max/2 : Math.min(max,Math.max(0,x));
  return { zoom, x:clamp(mix(1)*32-w/2,48*32-w),
    y:clamp(mix(2)*32-h*(.5+.15*Math.min(1,Math.max(0,t-TIMES.arrive+1))),32*32-h) };
}

export function launch(saved, seen, sound, remember, enter, switchLanguage) {
  const root = document.createElement('section');
  root.id = 'opening';
  root.innerHTML = tr`<canvas></canvas><aside><b>● REC　 ALT 30 m</b><span>BAT ▮▮▯▯ 12 %</span></aside>
    <div class="black"><span class="paper">Za 60 dana tvoja farma izgleda ovako…</span></div>
    <header><div></div>OFFLINE OPG<small>od laptopa do motike</small></header>
    <nav></nav><button class="paper credits" hidden>Offline OPG<br>Leon · Claude · Codex<br>DejaVu Sans Mono · licenca DejaVu<br><br>Zatvori</button>`;
  const other = Object.keys(LANGUAGES).find(id => id !== lang);
  const flag = document.createElement('button');
  flag.className = 'paper lang';
  flag.lang = other;
  flag.textContent = LANGUAGES[other];
  flag.onclick = () => switchLanguage(other);
  root.append(flag);
  document.body.append(root);
  const get = selector => root.querySelector(selector);
  const canvas = get('canvas'), renderer = createRenderer(canvas), demo = demoFarm();
  const frames = [0,1].map(i => toCanvas(drone(i)));
  const rig = get('header div');
  rig.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M4 100 L46 52 M96 100 L54 52"/></svg><i></i><i></i>';
  rig.append(...frames);
  const wrap = document.querySelector('.settings-wrap'), marker = document.createComment('settings');
  wrap.before(marker);
  root.append(wrap);
  const game = document.querySelector("main");
  game.inert = true;
  const settings = get('#settings'), credits = get('.credits');
  credits.onclick = () => credits.hidden = true;
  const ids = choices(saved);
  let selected = 0, ready = false, stopped = false;
  const names = ['', tr`Nastavi`,tr`Nova igra`,tr`Učitaj`,tr`Postavke`,tr`Zasluge`];
  const cmds = ['', tr`./nastavi --dan ${saved?.day}`,tr`git init farma`,tr`cat farma.json`,tr`vim postavke`,tr`man zasluge`];
  function select(i) {
    selected = (i+ids.length)%ids.length;
    buttons.forEach((el,j) => el.classList.toggle('chosen',j===selected));
  }
  function choose(id) {
    if (!ids.includes(id)) return;
    if (id===3) return get('#farm-file').click();
    if (id===4) { settings.hidden = !settings.hidden; return; }
    if (id===5) { credits.hidden = false; return; }
    enter(id===2);
  }
  const buttons = ids.map((id,i) => {
    const btn = document.createElement('button');
    btn.innerHTML = `<code>farmer@opg:~$<br><em>${cmds[id]}</em></code>${id} ${names[id]}`;
    if (id===1) {
      const comment = document.createElement('span');
      comment.textContent = tr`# ${saved.farmer.name} · dan ${saved.day}`;
      comment.title = comment.textContent;
      btn.querySelector('code').append(comment);
    }
    btn.onpointerenter = btn.onfocus = () => select(i);
    btn.onclick = e => {
      if (id===4) e.stopPropagation(); // outside clicks dismiss settings
      choose(id);
    };
    get('nav').append(btn);
    return btn;
  });
  select(0);
  const start = performance.now();
  function finish() {
    if (!ready) remember();
    ready = true;
    root.className = 'ready';
  }
  function key(e) {
    if (!settings.hidden && e.key !== 'Escape') return;
    e.stopImmediatePropagation();
    if (e.key==='Tab' && ready) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!ready) return finish();
    if (!credits.hidden || e.key==='Escape') { settings.hidden = credits.hidden = true; return; }
    if (e.key==='Enter' || e.key===' ') choose(ids[selected]);
    else if (e.key.startsWith('Arrow')) select(selected+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1));
    else choose(Number(e.key));
  }
  window.addEventListener('keydown',key,true);
  root.addEventListener('click',e => {
    if (!ready) { e.stopPropagation(); finish(); }
  },true);
  const resize = () => renderer.resize();
  window.addEventListener('resize',resize);
  sound.unlock();
  function draw(now) {
    if (stopped) return;
    const t = ready ? TIMES.done+1 : (now-start)/1000+(seen?TIMES.arrive-1:0);
    if (!ready && t>=TIMES.done) finish();
    get('.black').hidden = t>=TIMES.black;
    get('aside').hidden = t<TIMES.black || t>=TIMES.cut;
    canvas.style.opacity = t>=TIMES.cut && t<TIMES.cut+.15 ? '.25':'1';
    if (!ready && t>=TIMES.cut) root.className = 'landing';
    frames[0].hidden = !(frames[1].hidden = Math.floor(now/80)%2===0);
    sound.update(demo,false,true);
    renderer.draw(demo,now,{ flight:camera(t,canvas), idlePose:t>=TIMES.wave[0] && t<TIMES.wave[1]?'wave':null });
    if (t<TIMES.cut) {
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.resetTransform();
      ctx.globalAlpha = .36;
      ctx.filter = `brightness(0)`;
      ctx.drawImage(frames[0],canvas.width*.47,canvas.height*.68,84,44);
      ctx.restore();
    }
    requestAnimationFrame(draw);
  }
  draw(start);
  return () => {
    stopped = true;
    window.removeEventListener('resize',resize);
    window.removeEventListener('keydown',key,true);
    settings.hidden = true;
    game.inert = false;
    marker.replaceWith(wrap);
    root.remove();
  };
}
