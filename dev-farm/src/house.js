import { tr } from './i18n.js';
import { BUILDINGS, RENOVATIONS, COFFEE, MAX_ENERGY, GAME_MIN_PER_SEC, SLEEP_FROM, zl } from './data.js';
import { canSleep, coffeeEnergy, houseLevel, sowPlanOn } from './sim.js';
import { BED, houseRoom, roomPet, farmerLook, coffeeScene, COFFEE_SCENE } from './art.js';
import { toCanvas } from './render.js';
import { createSowPlan } from './sowplan.js';

const furniture = [
  ['bed',tr`Krevet`,BED.x-1,BED.y-1,BED.w+2,BED.h], ['laptop',tr`Laptop`,123,49,56,44],
  ['coffee',tr`Kava`,190,48,46,46], ['plan',tr`Plan obnove`,143,14,37,30],
];

function position(node,x,y,w,h) {
  Object.assign(node.style, { left:x/2.4+'%', top:y/1.36+'%', width:w/2.4+'%', height:h/1.36+'%' });
  return node;
}

export function createHouse({ui,cb,$,button,el,formatMoney,formatClock,laptop,needChips,openGuide}) {
  const home = $('home'), room = $('room'), scene = $('scene'), bag = $('home-bag');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let state, mode = '', timer, roomKey, sceneKey, lastLaptop, cups = 0, coffeeDay;
  const levels = RENOVATIONS.map(id => BUILDINGS[id]);
  const bagCard = $('bag-card');
  const sowplan = createSowPlan({cb,button,el,close:() => { show('laptop'); update(state); }});
  function back() {
    clearTimeout(timer);
    if (mode === 'sleep') ui.night = null;
    mode = '';
    home.dataset.mode = '';
    scene.hidden = true;
    for (const child of home.children) child.inert = false;
    scene.replaceChildren();
    sceneKey = null;
    update(state);
  }
  home.oncancel = e => {
    e.preventDefault();
    if (!bag.hidden) bag.hidden = true;
    else if (mode === 'sowplan') { show('laptop'); update(state); }
    else if (mode) back();
    else cb.onClosePanel();
  };
  $('home-close').onclick = cb.onClosePanel;
  $('home-toggle').onclick = () => { bag.hidden = !bag.hidden; };
  $('home-hide').onclick = () => { bag.hidden = true; };
  $('home-guide').onclick = () => { ui.panel = null; openGuide('renovation'); };
  scene.onclick = e => {
    if (!scene.contains(e.target)) return;
    if (e.target === scene || ['boot','coffee','sleep'].includes(mode)) back();
  };

  function show(name, ...nodes) {
    clearTimeout(timer);
    mode = home.dataset.mode = name;
    bag.hidden = true;
    scene.hidden = false;
    scene.replaceChildren(...nodes);
    sceneKey = null;
    for (const child of home.children) if (child !== scene) child.inert = true;
    scene.tabIndex = -1;
    scene.focus();
  }

  function choose(id) {
    const s = state;
    if (id === 'bed') {
      const box = el('section','home-paper');
      if (!canSleep(s)) {
        box.append(el('p','',tr`Još je dan. Farmer nije junior da spava u podne.`), button(tr`U redu`,back));
      } else {
        box.append(el('h2','',tr`Spavati do 06:00?`), el('p','',tr`Spavanjem završavaš dan i spremaš igru.`),
          button(tr`Da`,cb.onSleep), button(tr`Ne`,back));
      }
      show('bed',box);
    } else if (id === 'coffee') {
      const before = s.energy;
      cb.onCoffee();
      if (s.energy <= before) return;
      if (coffeeDay !== s.day) { coffeeDay = s.day; cups = 0; }
      const box = el('section','brew');
      const level = houseLevel(s), pour = document.createElement('canvas');
      pour.className = 'pour';
      pour.width = COFFEE_SCENE.w;
      pour.height = COFFEE_SCENE.h;
      const ctx = pour.getContext('2d');
      const paint = t => { const pix = coffeeScene(t,level); ctx.putImageData(new ImageData(pix.d,pix.w,pix.h),0,0); };
      const bar = el('progress','');
      bar.max = MAX_ENERGY;
      bar.value = before;
      box.append(pour,el('strong','', '+' + (s.energy-before) + ' ⚡'),bar);
      if (++cups % 5 === 0) box.append(el('p','',tr`Ruke ti se tresu kao na produkcijskom deployu petkom.`));
      show('coffee',box);
      const length = reduced.matches ? 0 : 2100, start = performance.now();
      paint(length ? 0 : 1);
      const frame = now => {
        if (mode !== 'coffee' || !pour.isConnected) return;
        const t = Math.min(1,(now - start) / length);
        paint(t);
        bar.value = t < 0.42 ? before : s.energy; // energy arrives with the first sip
        if (t < 1) requestAnimationFrame(frame);
      };
      if (length) requestAnimationFrame(frame);
      else bar.value = s.energy;
      timer = setTimeout(back,length ? length + 500 : 600);
    } else if (id === 'laptop') {
      const stale = s.day - (lastLaptop ?? 1) > 2 && s.day % 2 === 0;
      lastLaptop = s.day;
      show('boot',el('strong','boot',stale ? tr`Instaliram 47 ažuriranja…` : tr`FarmOS se pokreće…`));
      timer = setTimeout(() => { show('laptop'); update(s); },reduced.matches ? 80 : 500);
    } else {
      show('plan');
      update(s);
    }
  }

  function drawRoom(s, level, night, sleeping) {
    const canvas = toCanvas(houseRoom(level,night,s.weather === 'rain',sleeping ? farmerLook(s.farmer) : null));
    room.replaceChildren(canvas);
    const cards = $('furniture');
    cards.replaceChildren();
    const next = levels[level];
    $('home-level').textContent = (level ? levels[level-1].name + ' ✔ · ' : '') +
      (next ? tr`Sljedeće: ${next.name}` : tr`Obnova završena`);
    const canBrew = s.energy < MAX_ENERGY && s.money >= zl(COFFEE.price);
    const hints = [canSleep(s) ? tr`spavaj do 06:00` : tr`od ${formatClock(SLEEP_FROM)}`,tr(s.gigs.active?.title) ?? 'FarmOS',
      '+'+coffeeEnergy(s)+' ⚡',level+'/3'];
    furniture.forEach(([id,title,x,y,w,h],i) => {
      const disabled = id === 'coffee' && !canBrew;
      const hot = button('',() => choose(id),{cls:'room-hot',disabled});
      hot.setAttribute('aria-label',title);
      hot.append(el('span','',title));
      room.append(position(hot,x,y,w,h));
      const card = button(title,() => choose(id),{cls:'room-card',disabled});
      card.append(el('small','',hints[i]));
      cards.append(card);
    });
    cards.append(button(tr`Spavaj do 06:00 i spremi`,() => choose('bed'),{cls:'room-rest'}),
      button(tr`Skuhaj kavu · ${formatMoney(zl(COFFEE.price))} · +${coffeeEnergy(s)} ⚡`,
        () => choose('coffee'),{cls:'room-brew',disabled:!canBrew}));
    const pet = roomPet(s.pet?.kind,sleeping);
    if (pet) {
      const b = button('',cb.onPat,{cls:`room-pet ${s.pet.kind}`});
      b.setAttribute('aria-label',tr`Pomazi ${s.pet.name}`);
      b.append(toCanvas(pet.sprite),el('span','',s.pet.patted === s.day ? '♥' : s.pet.name));
      room.append(position(b,pet.x,pet.y,22,pet.height));
    }
  }

  function drawLaptop(s) {
    const g = s.gigs.active, busy = s.farmer.busy?.what === 'gig';
    const key = JSON.stringify([g?.id,busy,s.online.channels,s.online.orders,s.market.trips.farmer?.phase,s.energy,s.upgrades.replant,s.upgrades.sowplan,sowPlanOn(s)]);
    if (key !== sceneKey) {
      sceneKey = key;
      const os = el('section','farm-os');
      const header = el('header','',tr`FarmOS 0.6   /   dev@farma`);
      header.append(button('✕ Esc',back));
      const ticket = el('article','');
      ticket.append(el('strong','','posao.ticket'));
      if (g) {
        ticket.append(el('p','',tr(g.title)+' · '+formatMoney(g.pay)),el('progress',''));
        if (!busy) ticket.append(button(tr`Nastavi posao: ${tr(g.title)}`,cb.onGoWork));
        else ticket.append(el('span','',tr` U tijeku…`));
      } else ticket.append(el('p','',tr`Nema aktivnog posla. Novi poslovi čekaju na mobitelu.`));
      const pipeline = el('article','pipeline');
      pipeline.append(...laptop(s));
      os.append(header,ticket);
      if (s.upgrades.replant) {
        const plan = el('article','');
        plan.append(el('strong','','plan-sadnje.py'));
        if (s.upgrades.sowplan) plan.append(el('span','',tr`Plan sadnje je ${sowPlanOn(s) ? tr`uključen. ` : tr`isključen. `}`),
          button(tr`Otvori plan`,() => { show('sowplan'); update(state); }));
        else plan.append(el('span','',tr`Odredi što dron sadi na koju parcelu. Program izradi na radnom stolu.`));
        os.append(plan);
      }
      os.append(pipeline);
      scene.replaceChildren(os);
    }
    if (g) scene.querySelector('progress').value = 1 - g.left * GAME_MIN_PER_SEC / (60*g.hours);
  }

  function drawPlan(s, level) {
    const key = JSON.stringify([s.upgrades,s.bag,s.money,s.energy,s.farmer.busy?.what]);
    if (key === sceneKey) return;
    sceneKey = key;
    const paper = el('section','home-plan');
    paper.append(button('✕ Esc',back),el('h2','',tr`PLAN OBNOVE`));
    levels.forEach((step,i) => {
      const row = el('article','', (i+1)+'. '+step.name+' · '+(i<level ? tr`Gotovo ✔` : i>level ? tr`Kasnije` : tr`Sljedeće`));
      if (i === level) {
        row.append(...needChips(s,step,tr`Imaš / treba`,true));
        if (!s.upgrades[step.plan]) row.append(el('p','',tr`Skiciraj plan na radnom stolu.`));
        else {
          row.append(button(tr`Obnovi kuću`,cb.onRenovate,{disabled:Boolean(s.farmer.busy)}));
          if (step.tool && !s.upgrades[step.tool]) row.append(tr` Treba ti čekić.`);
          if (s.farmer.busy?.what === RENOVATIONS[i]) row.append(tr` Obnova u tijeku…`);
        }
      }
      paper.append(row);
    });
    scene.replaceChildren(paper);
  }

  function update(s) {
    state = s;
    if (ui.panel !== 'house' && !ui.night) {
      if (home.open) {
        clearTimeout(timer);
        $('panel').after(bagCard);
        home.close();
        for (const child of home.children) child.inert = false;
        mode = home.dataset.mode = '';
        scene.hidden = bag.hidden = true;
        roomKey = null;
      }
      return;
    }
    if (!home.open) {
      bag.append(bagCard);
      home.showModal();
    }
    const level = houseLevel(s), night = !!ui.night || s.clock >= 1200;
    const key = JSON.stringify([level,night,s.weather,s.pet,s.gigs.active?.title,
      s.energy >= MAX_ENERGY,s.money >= zl(COFFEE.price),!!ui.night,canSleep(s)]);
    if (roomKey !== key) {
      roomKey = key;
      drawRoom(s,level,night,!!ui.night);
    }
    if (ui.night && mode !== 'sleep') {
      const n = ui.night;
      const summary = el('section','dream');
      summary.append(el('h2','', tr`Dan ${s.day-1} → Dan ${s.day}`),
        el('strong','',n.saved ? tr`Spremljeno ✓` : tr`Spremanje nije uspjelo`),
        el('p','',tr`Sazrelo: ${n.ripened} · ${n.delivered ? tr`Stigla je dostava` : tr`Bez dostave`}`));
      show('sleep',summary);
      timer = setTimeout(back,reduced.matches ? 500 : 1900);
    } else if (mode === 'laptop') drawLaptop(s);
    else if (mode === 'sowplan') sowplan.update(s,scene);
    else if (mode === 'plan') drawPlan(s,level);
  }
  return {update};
}
