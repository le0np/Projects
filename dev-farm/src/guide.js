// The handbook on the phone: how things are made and how the farm works.
// Every number comes from data.js, so the handbook stays right when the balance changes.
// No DOM here: topics are plain data ({ id, icon, title, body }), the UI draws them.
// A body block is a paragraph (string) or one of the blocks made by the helpers below. Keep paragraphs
// to a sentence or two: numbers go into rows, things to do in order into steps.

import { adjusted, matsText, salePrice, shopItemById } from './sim.js';
import {
  COFFEE_BONUS, RENOVATIONS, STORY_JOB, DIFFICULTY, FAIR, CROPS, RECIPES, BUILDINGS, SHOP_ITEMS, GOODS, FORAGE, COOP, MARKET, GIGS, CAN_SIZE, UPGRADES, TANK_SIZE, COFFEE, EAT_ENERGY,
  ENERGY_COST, TIER_PRICE, SEEDS_FROM_FRUIT, SEED_PACK, HOUSE_SEEDS, FERTILIZER_PRICE,
  TIER_NAMES, STAR_FERT, FERT_DOSES, COMPOST_KG, BOUGHT_FERT_TIER,
  RAIN_CHANCE, RAIN_CUSTOMERS, MULCH_DAYS, CHEST_DECAY, REQUESTS, HIVES, DECOR, SCARECROW, PETS, DOG, BUYBACK, REPUTATION, PESTS, CHOP, QUARRY,
  HOSE_PER_SPRINKLER, ROT_DAY, SHOP_OPEN, SHOP_CLOSE, SLEEP_FROM, CHEST_SIZE,
  STAND_SIZE, CUSTOMER_KG, AD_NAMES, ONLINE, GIG_ENERGY_PER_HOUR, MAX_ENERGY, FISH, FISHING, WORK_SECONDS,
} from './data.js';

// zlatnici (as written in data.js) → "3 zl 50 sr"
const zl = (z) => {
  const sr = Math.round(z * 100);
  const g = Math.floor(sr / 100);
  const s = sr % 100;
  return g ? (s ? `${g} zl ${s} sr` : `${g} zl`) : `${s} sr`;
};
const hour = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')} h`;
const hours = (from, to) => `${hour(from).slice(0, -2)}–${hour(to)}`; // "08–19 h"
const shop = (id) => SHOP_ITEMS.find((i) => i.id === id);
const recipe = (id) => RECIPES.find((r) => r.id === id);
const stars = (n) => '★'.repeat(n);
const secs = (n) => `${String(n).replace('.', ',')} s`; // 1.5 → "1,5 s"
const up = (line) => UPGRADES[line].values; // what an upgrade line gives, level by level
// whose card an upgrade line is on at the workbench
const OWNER = {
  bag: 'Torba',
  drone: 'harvest-drone', replant: 'replant.py', bigCan: 'Velika kanta', pump: 'Navodnjavanje', rod: 'Pecaljka', mulch: 'Malč',
  hive: 'Košnica', coldroom: 'Hladnjača', coop: 'Kokošinjac', well: 'Bunar', field: 'Polje', ads: 'Reklame i plakati',
};

// ---- block helpers
const h = (text) => ({ h: text }); // a small heading inside a topic
const list = (...items) => ({ list: items });
const steps = (...items) => ({ steps: items }); // numbered: what to do, in order
const rows = (...items) => ({ rows: items }); // [what, how much], one under another
const see = (...ids) => ({ see: ids }); // links to other topics

// The list on the first page of the handbook is split into these groups, in this order.
export const GUIDE_GROUPS = [
  { title: 'Početak', ids: ['first-day', 'keys', 'day', 'energy', 'roadmap'] },
  { title: 'Polje', ids: ['seeds', 'crops', 'quality', 'fieldwork', 'water', 'fertilizer', 'mulch', 'weather', 'irrigation', 'drone'] },
  { title: 'Šuma i životinje', ids: ['woods', 'fishing', 'coop', 'bees', 'pet', 'pests'] },
  { title: 'Prodaja i posao', ids: ['stand', 'requests', 'market', 'webshop', 'staff', 'gigs', 'buyback'] },
  { title: 'Izrada i gradnja', ids: ['workbench', 'recipes', 'upgrades', 'materials', 'well', 'renovation', 'decor'] },
  { title: 'Torba i zalihe', ids: ['storage', 'delivery', 'coldroom'] },
  { title: 'Igra i postavke', ids: ['pause', 'notify', 'story', 'saving', 'audio', 'difficulty', 'farmer'] },
];

export function guideTopics(s = { difficulty: 'srednje' }) {
  const level = DIFFICULTY[s.difficulty];
  const cost = value => zl(adjusted(s, 'cost', value));
  const wage = value => zl(adjusted(s, 'wage', value));
  const energy = value => adjusted(s, 'energy', value);
  const sale = (id, tier = 2) => zl(salePrice(id, tier, s) / 100); // what a customer at the stand pays
  const good = (id) => GOODS.find((g) => g.id === id);
  const plus = (...parts) => parts.filter(Boolean).join(' + ');
  const build = (b) => `${cost(b.price)}, ${b.wood ? b.wood + ' drva, ' : ''}${b.stone} kamena${b.nails ? ', ' + b.nails + ' čavala' : ''} i ${energy(b.energy)} ⚡`;
  // one upgrade line: what each level gives and what it takes
  const line = (id) => rows(...up(id).slice(1).map((v, k) => {
    const st = UPGRADES[id].steps[k];
    return [UPGRADES[id].text(v, k + 2), plus(cost(st.price), matsText(st))];
  }));
  const upgrade = (id) => [h(UPGRADES[id].name), `Na početku: ${UPGRADES[id].text(up(id)[0], 1)}.`, line(id)];

  const topics = [
    { id: 'first-day', icon: '🌱', title: 'Prvi dan', body: [
      steps(
        'Uđi u kuću. U ladici je sjeme rotkvice.',
        'Uzmi Sjeme (tipka 2) i klikni prazne parcele.',
        'Uzmi Kantu (tipka 3) i zalij posađeno.',
        'Pokupi grane i kamenje uz rub šume.',
        'Pogledaj nacrte na radnom stolu.',
        'Stavi djedovu mrkvu na štand.',
        'Naruči sjeme na mobitelu (Dostava). Stiže ujutro.',
        'Pričekaj prvog kupca.',
        'Idi spavati. Ujutro je rotkvica zrela.',
      ),
      'Djed Stipe ide s tobom, a žuta strelica pokazuje kamo treba kliknuti. Gumb na njegovoj kartici sam šalje farmera na posao.',
      `Prvi dan možeš leći čim je sve gotovo. Od drugog dana spava se od ${hour(SLEEP_FROM)}.`,
      'Preskoči šalje djeda kući. Tada prvi dan možeš leći čim je posađeno i zaliveno.',
      see('seeds', 'water', 'stand'),
    ] },
    { id: 'keys', icon: '⌨️', title: 'Tipke', body: [
      h('Alati'),
      rows(['Ruke', '1'], ['Sjeme', '2'], ['Kanta', '3'], ['Gnojivo', '4'], ['Pecaljka', '5'], ['Malč', '6'], ['Sjekira, kramp i čekić', '7']),
      h('Cijelo polje odjednom'),
      rows(['Poberi sve', 'B'], ['Posadi sve', 'P'], ['Zalij sve', 'Z'], ['Pognoji sve', 'G']),
      h('Ostalo'),
      rows(['Torba', 'T'], ['Mobitel', 'M'], ['Zvuk', 'N'], ['Pauza', 'Razmak'], ['Zoom', '+ / − ili kotačić'], ['Prekini posao, zatvori', 'Esc']),
      h('Promjena tipki'),
      'Ovdje pišu zadane tipke. Mijenjaš ih u Postavke → Alatna traka i tipke: klikni tipku pa pritisni novu. Strelice ◀ ▶ pomiču alat na traci, a „Vrati zadano“ vraća sve.',
    ] },
    { id: 'day', icon: '🌙', title: 'Dan i noć', body: [
      rows(
        ['Trajanje dana', '10 minuta'],
        ['Dan počinje', '06 h'],
        ['Štand radi', hours(SHOP_OPEN, SHOP_CLOSE)],
        ['Spavanje', `od ${hour(SLEEP_FROM)}, prvi dan i ranije`],
        ['Farmer zaspi sam', '02 h'],
      ),
      'Spava se u kući. San završava dan, vraća svu energiju i sprema igru. Usjevi rastu ujutro, dok farmer spava.',
      'Tko ostane budan do 02 h, zaspi na nogama i budi se s pola energije.',
      'Dok je kartica preglednika skrivena, vrijeme stoji. To se može promijeniti u postavkama.',
      see('energy', 'saving'),
    ] },
    { id: 'energy', icon: '⚡', title: 'Energija', body: [
      `Farmer ima najviše ${MAX_ENERGY} ⚡. Hodanje je besplatno.`,
      h('Što je troši'),
      rows(
        ['Sadnja', `${energy(ENERGY_COST.plant)} ⚡`],
        ['Zalijevanje', `${energy(ENERGY_COST.water)} ⚡`],
        ['Gnojenje i malčiranje', `${energy(ENERGY_COST.fertilize)} ⚡`],
        ['Berba i čišćenje', `${energy(ENERGY_COST.harvest)} ⚡`],
        ['Skupljanje jaja', `${energy(ENERGY_COST.harvest)} ⚡`],
        ['Med iz jedne košnice', `${energy(ENERGY_COST.harvest)} ⚡`],
        ['Pecanje, na sat', `${energy(FISHING.energyPerHour)} ⚡`],
        ['Jedno stablo', `${energy(CHOP.energy)} ⚡`],
        ['Udarac u kamenolomu', `${energy(QUARRY.energy)} ⚡`],
        ['Honorarac, na sat', `${energy(GIG_ENERGY_PER_HOUR)} ⚡`],
      ),
      h('Što je vraća'),
      rows(
        ['Spavanje', 'sve'],
        [`Kava u kući (${zl(COFFEE.price)})`, `+${COFFEE.energy} ⚡`],
        ['Svaka obnova kuće, po kavi', `još +${COFFEE_BONUS} ⚡`],
        ['Jaje', `+${EAT_ENERGY[2]} ⚡`],
        ['Hrana iz torbe, po kg', `+${EAT_ENERGY[1]} do +${EAT_ENERGY[5]} ⚡`],
        ['Maženje ljubimca, jednom dnevno', `+${PETS.pat} ⚡`],
      ),
      'Što je hrana bolje kvalitete, to vraća više.',
    ] },
    { id: 'roadmap', icon: '🏅', title: 'Roadmap i sajam', body: [
      `Cilj igre je Seoski sajam ${FAIR.day}. dana. Do njega te vodi pet sprintova na mobitelu (Roadmap). Što napraviš ranije, vrijedi i kasnije.`,
      h('Priprema za sajam'),
      list(
        `Ukupno zaradi ${FAIR.income} zl. Potrošeni novac se i dalje računa.`,
        `Na Roadmapu izdvoji po 1 kg ${FAIR.fruit} različita usjeva ★★★★★.`,
        `Izdvoji i ${FAIR.honey} kg meda ili ${FAIR.egg} jaja.`,
        `Uredi farmu: svaka obnova kuće, ukras i kućica za ljubimca nosi bod, najviše ${FAIR.appearance}.`,
      ),
      'Izdvojena roba uzima se iz torbe i ne vraća se.',
      h('Bodovi za medalju'),
      rows(['Zlato', `${level.medals[0]}`], ['Srebro', `${level.medals[1]}`], ['Bronca', `${level.medals[2]}`]),
      'Roadmap prije sajma pokazuje procjenu za svih šest kategorija. Sprintovi se ne boduju.',
      h('Dan sajma'),
      `Ujutro ${FAIR.day}. dana ideš na sajam bez obzira na napredak. Nakon toga odaberi Nastavi igrati i farma ostaje tvoja. Medalja stoji na kući.`,
      h('Savjeti'),
      'Ako tri dana ne završiš nijedan korak sprinta, stiže savjet, najviše jedan dnevno. Gumb na njemu vodi na pravo mjesto, a Kasnije ga skriva do sutra.',
    ] },

    { id: 'seeds', icon: '🌱', title: 'Sjeme', body: [
      h('Kako se sadi'),
      `Uzmi sjeme (tipka 2), odaberi vrstu i klikni praznu parcelu. Tipka P posadi sve slobodne parcele.`,
      h('Odakle sjeme'),
      list(
        `Kuća: u ladici te čeka ${HOUSE_SEEDS.n} sjemenki rotkvice.`,
        'Imanje: klikni divlju biljku sa žutim cvatom. Neko jutro nikne nova.',
        `Radni stol: 1 plod daje ${SEEDS_FROM_FRUIT[0]}–${SEEDS_FROM_FRUIT[1]} sjemenki.`,
        `Dostava: paket od ${SEED_PACK} sjemenki stiže sutra ujutro.`,
      ),
      'Skuplji usjevi pojave se u Dostavi kad ukupno dovoljno zaradiš.',
      see('crops', 'delivery'),
    ] },
    { id: 'crops', icon: '🥕', title: 'Usjevi i cijene', body: [
      { table: {
        head: ['Usjev', 'Raste', 'Urod', 'Cijena/kg'],
        rows: CROPS.map((c) => [c.name, `${c.days} d`, `${c.yield} kg`, sale(c.id)]),
      } },
      'Cijena je za ★★ na štandu.',
      h('Rast'),
      list(
        'Usjevi rastu svako jutro. Zaliveni narastu cijeli dan, nezaliveni pola.',
        'Zreo plod najbolji je isti dan. Čekanjem gubi zvjezdice.',
        `${ROT_DAY}. jutro istrune. Klik očisti parcelu.`,
      ),
      h('Sjeme u Dostavi'),
      `Cijena paketa od ${SEED_PACK} sjemenki i ukupna zarada koja ga otključava:`,
      { table: {
        head: ['Usjev', 'Paket', 'Od zarade'],
        rows: CROPS.map((c) => [c.name, zl(c.pack), c.unlock ? zl(c.unlock) : 'odmah']),
      } },
      h('Staklenik'),
      `Natkrije sva polja i sve dozrijeva dan brže, osim rotkvice i mrkve. Radni stol → Polje: ${plus(cost(UPGRADES.greenhouse.steps[0].price), matsText(UPGRADES.greenhouse.steps[0]))}.`,
      see('quality', 'seeds'),
    ] },
    { id: 'quality', icon: '⭐', title: 'Kvaliteta', body: [
      'Zvjezdice se zbrajaju. Plod ima najmanje ★, a najviše ★★★★★.',
      rows(
        ['Zaliven svaki dan', '★★'],
        ['Nije zaliven svaki dan', '★'],
        ['Gnojivo ★', '+1★'],
        ['Gnojivo ★★', '+2★'],
        ['Gnojivo ★★★', '+3★'],
        ['Pčele u blizini', '+1★'],
        ['Zreo čeka 1–2 dana', '−1★'],
        ['Zreo čeka 3 dana', '−2★'],
        ['Vrane ostale do 9 h', '−1★'],
      ),
      'Kartica parcele pokazuje isti zbroj.',
      h('Kako do ★★★★★'),
      list('voda svaki dan i gnojivo ★★★', 'voda svaki dan, gnojivo ★★ i pčele'),
      h('Klase i cijena'),
      'Cijena u odnosu na ★★:',
      rows(...[1, 2, 3, 4, 5].map((t) => [`${stars(t)} ${TIER_NAMES[t]}`, `${Math.round((TIER_PRICE[t] / TIER_PRICE[2]) * 100)} %`])),
      'Škart (★) kupci uzimaju samo kad nema boljeg. Od njega napravi gnojivo ili nahrani kokoši.',
      see('fertilizer', 'water', 'bees'),
    ] },
    { id: 'fieldwork', icon: '🧑‍🌾', title: 'Rad na polju', body: [
      'Jedan klik je jedna parcela. Za više parcela odjednom postoje tri načina.',
      h('Povlačenje'),
      'Drži lijevu tipku miša i povuci preko polja. Parcele na kojima alat ima posla dobiju žuti okvir, a farmer ih obiđe redom. Dok radi, možeš povući još i nove dolaze na kraj.',
      h('Cijelo polje'),
      'Klikni ▾ uz alat ili pritisni tipku: B bere, P sadi, Z zalijeva, G gnoji. „Poberi sve“ usput očisti trule parcele i skupi med i jaja.',
      h('Serija'),
      'Farmer na svakoj parceli pobere plod, posadi istu vrstu i zalije. Povuci rukama uz pritisnut Shift ili klikni ▾ uz ruke → Serija.',
      list(
        'Kad nema iste vrste, sadi onu iz vrećice.',
        'Kad se kanta isprazni, sam ode po vodu.',
        'Trule parcele očisti i posadi iznova.',
      ),
      h('Koliko posao traje'),
      rows(
        ['Sadnja i berba', secs(WORK_SECONDS.plant)],
        ['Čišćenje trulog', secs(WORK_SECONDS.clear)],
        ['Zalijevanje', secs(WORK_SECONDS.water)],
        ['Gnojenje i malč', secs(WORK_SECONDS.fertilize)],
        ['Punjenje kante', secs(WORK_SECONDS.refill)],
      ),
      'Energija se troši kad je posao gotov. Klik negdje drugdje prekida ga bez troška.',
      see('energy', 'drone'),
    ] },
    { id: 'water', icon: '💧', title: 'Voda i zalijevanje', body: [
      'Dovoljno je zaliti jednom dnevno. Zemlja presuši preko noći.',
      steps(
        'Uzmi kantu (tipka 3).',
        'Napuni je klikom na ribnjak, ili na bunar kad ga sazidaš.',
        'Klikni biljku. Tipka Z zalije cijelo polje i farmer sam ide po vodu.',
      ),
      h('Koliko stane u kantu'),
      rows(['Obična kanta', `${CAN_SIZE} parcela`], ...up('can').map((n, k) => [k ? `Velika kanta, razina ${k + 1}` : 'Velika kanta', `${n} parcela`])),
      see('well', 'irrigation', 'mulch'),
    ] },
    { id: 'fertilizer', icon: '🧪', title: 'Gnojivo', body: [
      `Jedna vreća ima ${FERT_DOSES} doza, za ${FERT_DOSES} parcela.`,
      h('Kako se koristi'),
      'Uzmi gnojivo (tipka 4) i klikni biljku koja još raste. Tipka G pognoji cijelo polje.',
      'Prvo se troši najbolje. Ako u izborniku sanduka odabereš jednu kvalitetu, troši se samo ona.',
      h('Koliko pomaže'),
      rows(...[1, 2, 3].map((t) => [`Gnojivo ${stars(t)}`, `+${STAR_FERT[t]}★ plodu`])),
      'Uz vodu svaki dan gnojivo ★★★ daje plod ★★★★★.',
      h('Kompost na radnom stolu'),
      `${COMPOST_KG} kg jedne vrste ploda daje 1 vreću. Bolji plod daje bolje gnojivo:`,
      rows(['Plod ★', 'gnojivo ★'], ['Plod ★★', 'gnojivo ★★'], ['Plod ★★★ i bolji', 'gnojivo ★★★']),
      h('Kupnja'),
      `Mobitel → Dostava: vreća ${stars(BOUGHT_FERT_TIER)} za ${zl(FERTILIZER_PRICE)}. Stiže sutra ujutro u škrinju, pa je prebaci u torbu.`,
      see('quality', 'irrigation'),
    ] },
    { id: 'mulch', icon: '🪵', title: 'Malč', body: [
      `Malč drži zemlju vlažnom ${MULCH_DAYS} dana, pa je dovoljno zaliti svaki drugi dan. Na parceli ostaje do berbe.`,
      h('Kako se koristi'),
      'Kad ga imaš u torbi, pojavi se kao alat 6. Klikni posađenu parcelu, ili ▾ za cijelo polje. Jedna doza je jedna parcela.',
      h('Odakle'),
      rows(
        [`Radni stol, ${recipe('mulch').mats.wood} drva`, `${up('mulchMaker')[0]} doza`],
        [`Dostava, ${zl(shop('mulch').price)}`, `${shop('mulch').n} doza`],
      ),
      ...upgrade('mulchMaker'),
      ...upgrade('mulchDays'),
    ] },
    { id: 'weather', icon: '🌧️', title: 'Vrijeme i kiša', body: [
      list(
        `Kiša pada otprilike svaki ${Math.round(1 / RAIN_CHANCE)}. dan.`,
        'Zalije sve posađeno, i ono što posadiš tog dana.',
        `Na štand tada dolazi manje kupaca, oko ${Math.round(RAIN_CUSTOMERS * 100)} % uobičajenog broja.`,
      ),
      'Prognoza za sutra stiže svako jutro na mobitel. Vidiš je i kad mišem prijeđeš preko sata.',
    ] },
    { id: 'irrigation', icon: '🚿', title: 'Navodnjavanje', body: [
      'Prskalice same zalijevaju svako jutro u 6 h. Jedna zalije četiri parcele oko sebe, pa za cijelo polje treba 12.',
      h('Što trebaš'),
      rows(
        ['Bunar', 'sazidan'],
        ['Vodena pumpa, jedna', zl(shop('pump').price)],
        ['Prskalica', zl(shop('sprinkler').price)],
        [`Crijevo, ${HOSE_PER_SPRINKLER} m po prskalici`, zl(shop('hose').price)],
      ),
      'Dijelove naručuješ u Dostavi. Crijevo i prskalice ponekad nađeš i u šumi.',
      h('Postavljanje'),
      steps(
        'S pumpom u torbi klikni bunar i farmer je montira.',
        'Klikni prskalicu u torbi pa „Postavi na križanje“.',
        'Odaberi mjesto gdje se dodiruju četiri parcele.',
      ),
      'Klik na postavljenu prskalicu vraća nju i crijevo u torbu.',
      ...upgrade('pump'),
      ...upgrade('nozzles'),
      'Plod dobiva ★★ za vodu tek kad mlaznice vrijede 100 %. Do tada za ★★ zalijevaj kantom.',
      h('Gnojenje prskalicama'),
      `Na 4. razini mlaznica kraj pumpe stoji spremnik za ${TANK_SIZE} doza. Klikni pumpu i farmer u njega ulije gnojivo iz torbe. Prskalice svako jutro pognoje ono što raste.`,
      see('well', 'fertilizer'),
    ] },
    { id: 'drone', icon: '🛸', title: 'Dron', body: [
      `Dron (harvest-drone) bere zrele usjeve i nosi ih u škrinju. Izrađuje se na radnom stolu: ${plus(cost(recipe('drone').price), matsText(recipe('drone').mats))}.`,
      h('Što bere'),
      `Bere plodove do razine svoje kamere, na početku do ${stars(up('droneTier')[0])}. Bolje ostavlja tebi. Ako ih ne obereš na vrijeme i kvaliteta im padne, pobere ih ipak.`,
      h('Ponovna sadnja'),
      `Uz replant.py (${cost(recipe('replant').price)}) dron nakon berbe posadi isto sjeme, ako ga imaš.`,
      'Ne želiš to? Klikni drona dok stoji na krovu, ili isključi ponovnu sadnju na kartici replant.py. Dron i dalje bere, a parcela ostaje prazna.',
      h('Plan sadnje'),
      `Uz plan-sadnje.py (${cost(recipe('sowplan').price)}) sam određuješ što raste na kojoj parceli.`,
      steps(
        'Otvori laptop u kući.',
        'Odaberi sjeme i povuci mišem preko parcela.',
        'Uključi plan prekidačem.',
      ),
      'Dron po planu sadi i prazne parcele. Kad nema sjemena, parcela ostaje prazna, a dron javi što fali.',
      see('upgrades'),
    ] },

    { id: 'woods', icon: '🌲', title: 'Šuma', body: [
      'Uz rub šume svako jutro nikne nekoliko stvari. Klikni ih i farmer ih ubere (1 ⚡).',
      rows(...FORAGE.map((f) => [f.name[0].toUpperCase() + f.name.slice(1),
        f.item === 'wood' ? 'drva' : f.item === 'stone' ? 'kamen' : f.loot ? 'dijelovi za strojeve' : `${sale(f.id)}/kg`])),
      'U odbačenim dijelovima nađe se crijevo, prskalica, željezo ili plastika. Gljive i kupine možeš prodati ili pojesti.',
      see('materials'),
    ] },
    { id: 'fishing', icon: '🎣', title: 'Pecanje i pecaljka', body: [
      `Pecaljku izradi na radnom stolu: ${plus(cost(recipe('rod').price), matsText(recipe('rod').mats))}.`,
      h('Kako se peca'),
      'Uzmi pecaljku (tipka 5) i klikni ribnjak. Farmer sjedne i peca sam. Prestane kad ga pozoveš, kad se torba napuni ili u ' + hour(FISHING.until) + '.',
      `Ulov je stvar sreće: od 0 do ${FISHING.daily.length - 1} riba na dan.`,
      h('Ribe'),
      { table: {
        head: ['Riba', 'Težina', 'Cijena/kg'],
        rows: FISH.map((f) => [good(f.id).name + (f.weight <= 1 ? ' (rijetka)' : ''), `${f.kg[0]}–${f.kg[1]} kg`, sale(f.id)]),
      } },
      'Cijena je za ★★. Riba ima ★ do ★★★.',
      ...upgrade('rodTier'),
      ...upgrade('rodBait'),
      ...upgrade('rodNet'),
    ] },
    { id: 'coop', icon: '🐔', title: 'Kokoši i jaja', body: [
      h('Popravak kokošinjca'),
      steps(
        'Na radnom stolu skiciraj „Plan popravka kokošinjca“.',
        `Klikni stari kokošinjac kod kuće. Popravak traži ${build(BUILDINGS.coop)}, i čekić.`,
        `U Dostavi naruči kokoši, ${zl(shop('hen').price)} svaka. Stižu ujutro ravno u kokošinjac.`,
      ),
      h('Hranjenje'),
      `Otvori kokošinjac i klikni plod u torbi. 1 kg nahrani ${Math.round(1 / COOP.feedPerHen)} kokoši na dan. Daj im škart (★).`,
      h('Jaja'),
      `Nahranjena kokoš svako jutro snese jaje. Skupi ih klikom na kokošinjac (${energy(ENERGY_COST.harvest)} ⚡). Jedno se prodaje za ${sale('egg')} ili vrati ${EAT_ENERGY[2]} ⚡.`,
      ...upgrade('coopHens'),
      ...upgrade('coopFeeder'),
      ...upgrade('incubator'),
      see('materials'),
    ] },
    { id: 'bees', icon: '🐝', title: 'Pčele i med', body: [
      steps(
        `Na radnom stolu izradi Košnicu: ${plus(cost(recipe('hive').price), matsText(recipe('hive').mats))}.`,
        'Klikni je u torbi, odaberi „Postavi na travu“ pa klikni travu.',
        `U Dostavi naruči tegle, ${shop('jar').n} kom za ${zl(shop('jar').price)}.`,
        `S teglama u torbi klikni košnicu i farmer skupi med (${energy(ENERGY_COST.harvest)} ⚡).`,
      ),
      rows(
        ['Med', `1 kg svaki ${HIVES.every}. dan`],
        ['Stane u košnicu', `${HIVES.cap} kg`],
        ['Tegle', '1 po kilogramu'],
        ['Cijena', `${sale('honey')}/kg`],
        ['Najviše košnica', `${HIVES.max}`],
      ),
      'Nadogradnje vrijede za sve košnice, i one već postavljene.',
      ...upgrade('hiveCap'),
      ...upgrade('hiveRate'),
      ...upgrade('hivePollen'),
      see('quality'),
    ] },
    { id: 'pet', icon: '🐕', title: 'Ljubimac', body: [
      `Mobitel → Dostava → Životinje: udomi psa ili mačku za ${zl(PETS.adopt)}. Ondje mu mijenjaš i ime.`,
      rows(['Pas', 'tjera vrane'], ['Mačka', 'lovi miševe']),
      `Klik na ljubimca je maženje. Jednom dnevno daje +${PETS.pat} ⚡.`,
      h('Dresura psa'),
      'Klikni psa kad u torbi imaš jaje ili 1 kg bilo kojeg usjeva. To mu je poslastica, a uzima najslabiji plod. Vježba se jednom dnevno.',
      rows(
        [`Nakon ${DOG.days} dana`, `do ${DOG.limits[0]} drva ili kamena`],
        [`Nakon ${DOG.days * 2} dana`, `do ${DOG.limits[1]}, ponekad gljiva`],
      ),
      'Pas ih donosi ujutro u škrinju. Ako u šumi nema ničega ili je škrinja puna, vrati se praznih šapa.',
      see('pests'),
    ] },
    { id: 'pests', icon: '🐦', title: 'Vrane i miševi', body: [
      `Od ${PESTS.from}. dana ponekad dođu štetnici.`,
      h('Vrane'),
      `Neka jutra u 6 h slete na ${PESTS.crows.plots[0]}–${PESTS.crows.plots[1]} biljke i kljucaju do 9 h. Biljka s koje ih ne otjeraš do 9 h gubi jednu zvjezdicu.`,
      list(
        'Priđi im na vrijeme i odletjet će bez štete.',
        'Pas ih tjera.',
        `Strašilo ih drži podalje do ${SCARECROW.reach} polja oko sebe. Dva, po jedno sa svake strane, čuvaju cijelo polje. Izradi ga na radnom stolu ili naruči u Dostavi.`,
      ),
      h('Miševi'),
      `Neke noći u škrinji pojedu ${PESTS.mice.kg[0]}–${PESTS.mice.kg[1]} kg ploda. Mačka ih lovi.`,
      see('pet', 'decor'),
    ] },

    { id: 'stand', icon: '🏪', title: 'Štand', body: [
      steps('Klikni štand uz cestu.', 'Klikni plod u torbi. Biraš po 1, po 5 ili sve.', 'Kupci dolaze sami i odmah plaćaju.'),
      rows(
        ['Mjesta', `${STAND_SIZE}`],
        ['Radno vrijeme', hours(SHOP_OPEN, SHOP_CLOSE)],
        ['Kupac uzme', `${CUSTOMER_KG[0]}–${CUSTOMER_KG[1]} kg`],
        ['Jaja', 'dvostruko više komada'],
      ),
      h('Što kupuju'),
      'Od usjeva uzmu najbolje što vide. Ribu, med, jaja, gljive i kupine biraju jednako rado.',
      h('Reklame'),
      `Izradi „${recipe('ads').name}“ na radnom stolu (${cost(recipe('ads').price)}). Plakat otključava i narudžbe kupaca.`,
      rows(...AD_NAMES.map((n, k) => [n[0].toUpperCase() + n.slice(1), `+${Math.round((up('ads')[k] - 1) * 100)} % kupaca`])),
      see('requests', 'market'),
    ] },
    { id: 'requests', icon: '📝', title: 'Narudžbe kupaca', body: [
      `Kupac ujutro nazove i naruči, npr. „${REQUESTS.kg[1]} kg mrkve ★★★ ili bolje do petka“. Za to trebaš Reklame i plakate s radnog stola.`,
      steps('Otvori štand s robom u torbi.', 'Klikni „Predaj iz torbe“.'),
      list(
        `Plaćaju ${Math.round(REQUESTS.bonus * 100)} % više od cijene na štandu.`,
        'Bolja klasa od tražene plaća se po svojoj cijeni. Prvo ide najslabija dovoljno dobra.',
        'Ako zakasniš, kupac odustane.',
      ),
      h('Koliko ih može biti otvoreno'),
      rows(['Plakat', '1'], ['Letci', '2'], ['Novine i dalje', `${REQUESTS.max}`]),
      h('Stočari'),
      'Traže pšenicu ili kukuruz čim ih imaš na farmi, i bez plakata. Primaju sve klase i plaćaju cijenu na štandu.',
      'Predaješ iz torbe na štandu, a Kata iz škrinje.',
      'Popis je na mobitelu (Narudžbe), zajedno s web narudžbama. Kartica Gotovo čuva današnje i jučerašnje.',
      see('webshop', 'stand'),
    ] },
    { id: 'market', icon: '🧺', title: 'Tržnica i kombi', body: [
      `Na tržnici je puno više kupaca nego na štandu i plaćaju ${Math.round(MARKET.markup * 100)} % više. U grad se ide preko parkinga (plavi znak P uz cestu).`,
      rows(
        ['Klupa, jednom', cost(MARKET.stall)],
        ['Radno vrijeme', hours(MARKET.open, MARKET.close)],
        ['Put pješice', `${MARKET.walk / 60} h`],
        ['Put kombijem', `${MARKET.drive} min`],
        ['Kupac uzme', `${MARKET.kg[0]}–${MARKET.kg[1]} kg`],
      ),
      h('Sam, s torbom'),
      'Napuni torbu i na parkingu klikni „Idi na tržnicu s torbom“. Farmer se vraća kad sve proda ili kad se tržnica zatvori. Klik na 🧺 uz sat vraća ga ranije.',
      h('Kombi i Joža'),
      `Kombi stoji ${cost(MARKET.van)} i ima ${MARKET.vanSize} mjesta. Vozač ${MARKET.worker} svako jutro u 6 h odveze robu i vrati se s novcem.`,
      'Klik na plod u torbi utovari ga u parkirani kombi, a klik na teret vraća ga u torbu.',
      'Na gumbu za kupnju piše koliki dnevni promet trebaš da se kombi isplati do sajma.',
      h('Ugled'),
      `Ugled ide od 0 do ${REPUTATION.max} i donosi do ${Math.round(REPUTATION.bonus * 100)} % više kupaca. Piše na parkingu, uz klupu.`,
      rows(['Prodaš ★★ ili bolje', 'raste'], ['Prodaš škart (★)', 'pada'], ['Dan bez tržnice', 'malo padne']),
      see('staff', 'webshop'),
    ] },
    { id: 'webshop', icon: '🌐', title: 'Web shop', body: [
      `Kupci s interneta plaćaju ${Math.round(ONLINE.markup * 100)} % više od cijene na štandu.`,
      h('Od narudžbe do novca'),
      steps(
        'Na laptopu u kući izradi web shop.',
        'Narudžbe stižu ujutro. Vidiš ih na mobitelu (Narudžbe) i na parkingu.',
        `Na parkingu otvori kutiju za pakete i uz plodove u torbi klikni „Spakiraj“ (${energy(ONLINE.packEnergy)} ⚡).`,
        `Klikni „Odnesi pakete na poštu“. Pošta radi do ${hour(ONLINE.postClose)}, a put traje ${MARKET.walk / 60} h.`,
        'Novac stiže kad predaš paket.',
      ),
      'Pakete nosiš i kad ideš na tržnicu s torbom.',
      h('Rok'),
      `Paket moraš poslati za ${ONLINE.days[0]}–${ONLINE.days[1]} dana. Inače kupac odustane, a roba iz paketa vrati se u škrinju. Otvorenih narudžbi može biti ${ONLINE.max}.`,
      h('Više narudžbi'),
      'Svaki kanal izrađuje farmer na laptopu. Web shop je prvi.',
      { table: {
        head: ['Kanal', 'Rad', 'Energija', 'Šansa'],
        rows: ONLINE.channels.map((c) => [c.name, `${c.hours} h`, `${energy(c.hours * GIG_ENERGY_PER_HOUR)} ⚡`, `${Math.round(c.chance * 100)} %`]),
      } },
      'Šansa je za novu narudžbu svako jutro.',
      see('staff', 'market'),
    ] },
    { id: 'staff', icon: '👥', title: 'Joža i Kata', body: [
      'Plaćaš ih samo na dane kad nešto naprave. Robu uzimaju iz škrinje, a robu za narudžbe ne diraju.',
      h('Joža, vozač'),
      'Zaposli ga na parkingu kad kupiš kombi. U 6 h utovari najbolju slobodnu robu, odnese pakete na poštu i ode na tržnicu.',
      rows(['Dan na tržnici', wage(MARKET.wage)], ['Paketi na poštu', wage(MARKET.postWage)]),
      h('Kata, pakiranje i štand'),
      'Zaposli je kod kutije za pakete. U 6 h spakira nove narudžbe, a tijekom dana nosi robu iz škrinje i puni štand čim se oslobodi mjesto. Narudžbe kupaca predaje prve.',
      rows(['Pakiranje', wage(ONLINE.packer.wage)], ['Punjenje štanda', wage(ONLINE.packer.standWage)]),
      'Oboje dio mjesta čuvaju za ribu, med, jaja i šumske plodove.',
      see('market', 'webshop', 'coldroom'),
    ] },
    { id: 'gigs', icon: '💼', title: 'Honorarci', body: [
      'Svako jutro na mobitel (UpWerk) stigne nekoliko ponuda. Prihvaćeni posao farmer radi kod kuće za laptopom, a novac stiže čim završi.',
      rows(
        ['Trajanje', `${Math.min(...GIGS.map((g) => g.hours))}–${Math.max(...GIGS.map((g) => g.hours))} h`],
        ['Energija na sat', `${energy(GIG_ENERGY_PER_HOUR)} ⚡`],
        ['Najmanje', zl(Math.min(...GIGS.map((g) => g.pay[0])))],
        ['Najviše', zl(Math.max(...GIGS.map((g) => g.pay[1])))],
      ),
      'Ako ga pozoveš van, napredak ostaje. Posao nastavi iz kuće ili s mobitela.',
      h('Skrolanje'),
      'Kad se dosađuje, farmer skrola po mobitelu i na UpWerku može naći još jedan posao dnevno. Skrolanje se isključuje u postavkama.',
      see('story'),
    ] },
    { id: 'buyback', icon: '♻️', title: 'Otkup viška', body: [
      `Mobitel → Dostava → Otkup. Za ono što ti ne treba dobiješ ${Math.round(BUYBACK * 100)} % nove cijene, odmah.`,
      list('pumpa, crijevo i prskalice', 'gnojivo i malč', 'ukrasi'),
      'Prodaje se paket po paket, prvo iz škrinje pa iz torbe.',
    ] },

    { id: 'workbench', icon: '🔧', title: 'Radni stol', body: [
      steps(
        'Klikni radni stol i odaberi ladicu, ili upiši ime nacrta.',
        'Klikni pločicu. U detaljima vidiš što imaš, što treba i gdje to naći.',
        'Kad imaš sve, izradi.',
      ),
      h('Oznake'),
      list(
        'Broj uz ladicu kaže koliko toga sada možeš napraviti.',
        'ROADMAP označava ono što pomaže u ovom sprintu.',
        'RAZ. 1/3 je razina nadogradnje. Nadogradnje su u istoj ladici kao i izum.',
        '„Samo dostupno“ pokazuje što sada možeš napraviti.',
      ),
      h('Praćenje nacrta'),
      'Prati prikazuje jedan nacrt u torbi, s količinama koje se same osvježavaju. Prestaje kad ga izradiš ili klikneš Ukloni.',
      h('Uvijek možeš'),
      list('izvaditi sjeme iz plodova', `od ${COMPOST_KG} kg ploda napraviti vreću gnojiva`, 'besplatno skicirati plan zgrade'),
      see('recipes', 'upgrades', 'materials'),
    ] },
    { id: 'recipes', icon: '📐', title: 'Popis izuma', body: [
      'Sve što se izrađuje na radnom stolu i što za to treba.',
      ...RECIPES.flatMap((r) => {
        const b = Object.values(BUILDINGS).find((x) => x.plan === r.id);
        const price = b ? `Plan je besplatan. Gradnja: ${build(b)}.` : `Treba: ${plus(r.price && cost(r.price), matsText(r.mats)) || 'ništa'}.`;
        return [h(r.name), r.desc, price];
      }),
    ] },
    { id: 'upgrades', icon: '⬆️', title: 'Nadogradnje', body: [
      'Kupuju se na radnom stolu, na kartici izuma, razinu po razinu. Materijal mora biti u torbi.',
      ...Object.entries(UPGRADES).flatMap(([k, u]) => {
        const owner = OWNER[u.of] ?? u.of;
        return [h(owner === u.name ? u.name : `${owner} · ${u.name}`), line(k)];
      }),
    ] },
    { id: 'materials', icon: '🪓', title: 'Alati i materijal', body: [
      h('Alati'),
      'Kupuju se jednom u Dostavi i stižu sutra ujutro.',
      rows(...['axe', 'pickaxe', 'hammer'].map((id) => [shopItemById[id].name, zl(shopItemById[id].price)])),
      h('Drva'),
      list(
        'Skupi grane uz rub šume.',
        `Sjekirom klikni stablo: +${CHOP.wood} drva za ${energy(CHOP.energy)} ⚡. Farmer sam nastavlja na sljedeće stablo, a Esc ga prekida. Svako stablo daje drva jednom na dan.`,
      ),
      h('Kamen'),
      list(
        'Skupi kamenje uz rub šume.',
        `Krampom klikni stijenu u kamenolomu na jugu mape: ${QUARRY.stone} po udarcu za ${energy(QUARRY.energy)} ⚡, najviše ${QUARRY.daily} na dan.`,
      ),
      h('Željezo i plastika'),
      'Trebaju za strojeve. Naruči ih ili ih nađi među odbačenim dijelovima u šumi.',
      h('Cijene u Dostavi'),
      rows(...['wood', 'stone', 'iron', 'plastic', 'nails', 'paint'].map((id) => [`${shopItemById[id].name}, ${shopItemById[id].n} kom`, zl(shopItemById[id].price)])),
      h('Gradnja'),
      'Za bunar, kokošinjac i obnovu kuće trebaš čekić, a materijal mora biti u torbi.',
      see('woods', 'delivery'),
    ] },
    { id: 'well', icon: '🪣', title: 'Bunar', body: [
      'Bunar je voda blizu polja. Treba i za navodnjavanje.',
      steps(
        'Na radnom stolu skiciraj „Plan bunara“. Besplatan je.',
        `Skupi što treba: ${build(BUILDINGS.well)}, i čekić.`,
        'Klikni gradilište kod kuće i farmer zida.',
      ),
      'Plaćaš tek kad je gotovo. Ako farmer ode, zidanje stane.',
      h(UPGRADES.tap.name),
      `Slavina na ogradi prvog polja, pa farmer ne hoda do bunara. Radni stol → Voda: ${plus(cost(UPGRADES.tap.steps[0].price), matsText(UPGRADES.tap.steps[0]))}.`,
      see('irrigation', 'materials'),
    ] },
    { id: 'renovation', icon: '🏡', title: 'Kuća i obnova', body: [
      h('U sobi'),
      list(
        'Moka kuha kavu.',
        `Krevet od ${hour(SLEEP_FROM)} nudi spavanje.`,
        'Laptop je za honorarce, web shop i plan sadnje.',
        'Plavi plan na zidu otvara obnovu.',
      ),
      'Klik ili Esc preskače prizor.',
      h('Obnova'),
      steps(
        'Na radnom stolu skiciraj sljedeću razinu.',
        'S čekićem, kamenom i čavlima u torbi otvori kuću.',
        'Odaberi Obnovi kuću. Plaćaš kad je gotovo.',
      ),
      rows(...RENOVATIONS.map((id) => [BUILDINGS[id].name, cost(BUILDINGS[id].price)])),
      h('Izgled kuće'),
      'Dostava → Uređenje nudi boje, cvijeće, vjetrokaz, kućice za ljubimce i natpis s imenom. Postavljaju se idućeg jutra i ostaju trajno.',
    ] },
    { id: 'decor', icon: '🌼', title: 'Uređenje farme', body: [
      steps(
        'Naruči ukras: Dostava → Uređenje.',
        'Ujutro ga prebaci iz škrinje u torbu.',
        'Klikni ga, odaberi „Postavi na travu“ pa klikni travu. Esc za kraj.',
      ),
      rows(...Object.values(DECOR).map((d) => [d.n > 1 ? `${d.name}, ${d.n} kom` : d.name, zl(d.price)])),
      'Ograda, klupa i strašilo zaprečuju prolaz, ali igra ne da da zatvoriš put. Lampion noću svijetli.',
      'Za micanje odaberi Dostava → Uređenje → „Ukloni košnicu ili ukras“ pa klikni ukras. Vraća se u torbu.',
    ] },

    { id: 'storage', icon: '🎒', title: 'Torba i škrinja', body: [
      rows(...up('backpack').map((n, k) => [k ? `Ruksak, razina ${k + 1}` : 'Torba', `${n} mjesta`]), ['Škrinja', `${CHEST_SIZE} mjesta`]),
      'Ruksak se nadograđuje na radnom stolu (Kuća i zalihe).',
      h('Premještanje'),
      list(
        'Klikni predmet i biraj po 1, po 5 ili sve.',
        'Ili ga povuci mišem na točno mjesto. Isti se predmeti spoje, a različiti zamijene mjesta.',
      ),
      h('Sortiraj'),
      'Gumb Sortiraj spoji iste predmete i složi ih po količini. Imaju ga torba, škrinja, štand i kombi.',
      see('coldroom', 'delivery'),
    ] },
    { id: 'delivery', icon: '📦', title: 'Dostava', body: [
      'Mobitel → Dostava. Sve naručeno stiže sutra ujutro.',
      rows(['Sjeme', 'u vrećicu'], ['Kokoši', 'u kokošinjac'], ['Ostalo', 'u škrinju']),
      'Gumbi na vrhu filtriraju ponudu: sjeme, vrt, alati, materijal, voda, životinje, uređenje i otkup. Sve opet pokaže cijeli katalog.',
      'Gumb + naruči još jedan paket. Gumb − ga otkaže i vrati novac, sve do jutra.',
      'Traka ispod filtara pokazuje koliko stiže i koliko je plaćeno.',
      see('buyback'),
    ] },
    { id: 'coldroom', icon: '❄️', title: 'Hladnjača', body: [
      `Plodovi u običnoj škrinji polako gube kvalitetu. Svako jutro svaka hrpa ima ${Math.round(adjusted(s, 'risk', CHEST_DECAY) * 100)} % šanse da padne za jednu klasu.`,
      `Hladnjača to zaustavlja. Radni stol: ${plus(cost(recipe('coldroom').price), matsText(recipe('coldroom').mats))}. Škrinja tada postane plava.`,
      ...upgrade('coldSize'),
    ] },

    { id: 'pause', icon: '⏸', title: 'Pauza', body: [
      'Klikni ⏸ uz sat ili pritisni razmaknicu. Isto nastavlja igru.',
      'Dok sat stoji, možeš pregledavati torbu, mobitel i nacrte.',
      'Glavni izbornik sprema farmu. Odaberi Nastavi za povratak. Nova igra zamjenjuje staru farmu, ali tek nakon potvrde.',
      see('keys'),
    ] },
    { id: 'notify', icon: '🔔', title: 'Obavijesti', body: [
      h('Na mobitelu'),
      'Stiže ono što traži tebe: prazan štand, puna škrinja, gladne kokoši, trule biljke, dron bez sjemena, prazan spremnik gnojiva, narudžbe i jutarnji izvještaj. Isto iskoči i u kutu mape.',
      'Upozorenje koje se ponavlja stiže jednom na dan.',
      h('Na mapi'),
      'Sitnice pišu iznad mjesta na koje se odnose i nestanu za nekoliko sekundi, npr. iznad štanda tko je što kupio.',
      h('U pregledniku'),
      'U postavkama uključi „Obavijesti u browseru“. Javit će se kad igra nije u fokusu.',
    ] },
    { id: 'story', icon: '💬', title: 'Poruke i Marko', body: [
      'Na mobitel (Poruke) stižu do dvije poruke dnevno, u 8 i 16 h. Stare možeš ponovno pročitati.',
      h('Markova ponuda'),
      'Nakon trećeg sprinta Marko nudi dvije smjene za laptopom. Drugu pokreni u Porukama od sljedećeg dana.',
      rows(
        ['Jedna smjena', `${STORY_JOB.hours} h`],
        ['Energija po smjeni', `${energy(STORY_JOB.energy)} ⚡`],
        ['Isplata nakon druge', zl(STORY_JOB.pay / 100)],
        ['Ako odbiješ', `+${STORY_JOB.rest} ⚡`],
      ),
      'Prekinutu smjenu nastavi u UpWerku.',
      'Nakon sajma ostani još nekoliko dana za epilog.',
    ] },
    { id: 'saving', icon: '💾', title: 'Spremanje i obračuni', body: [
      h('Spremanje'),
      'Igra se sprema sama: kad farmer ode spavati, svakih 30 sekundi i kad zatvoriš karticu.',
      h('Kopija farme'),
      rows(
        ['Preuzmi JSON', 'spremi u datoteku'],
        ['Uvezi JSON', 'učitaj iz datoteke'],
        ['Vrati farmu', 'poništi zadnji uvoz'],
      ),
      'Sve troje je u postavkama. Prije uvoza vidiš ime, dan i težinu.',
      h('Obračuni'),
      'Mobitel → Obračuni čuva zadnjih sedam dana. Klikni dan za prihode i potrošnju. Jutrošnje dnevnice i nagrade pripadaju novom danu.',
    ] },
    { id: 'audio', icon: '🎵', title: 'Zvuk i glazba', body: [
      'Zvuk počinje nakon prvog klika. Tipka N ga uključuje i isključuje.',
      'U postavkama odvojeno namjesti glazbu, efekte i ambijent. Za igru bez šuma vjetra isključi Animacije okoliša.',
      'Kad je kartica preglednika skrivena, igra utihne.',
    ] },
    { id: 'difficulty', icon: '🎚️', title: 'Težina', body: [
      `Sada igraš: ${level.label}. ${level.description}`,
      h('Što težina mijenja'),
      list('početni novac i prodajne cijene', 'cijene izuma i dnevnice', 'potrošnju energije', 'štetnike i kvarenje', 'bodove za medalju'),
      'Rast usjeva i dan sajma ostaju isti.',
      'U postavkama možeš prijeći samo na lakše. Novac i osvojena medalja ostaju.',
    ] },
    { id: 'farmer', icon: '👒', title: 'Izgled farmera', body: [
      'Prije prvog dana biraš ime (do 16 znakova), lik, frizuru, boju kose, odjeću i šešir. Nasumično predlaže izgled, a dok ne upišeš svoje i ime.',
      'Kasnije otvori Postavke → Izgled farmera. Dok biraš, vrijeme na farmi stoji. Odustani ili Esc vraća prethodni izgled.',
    ] },
  ];
  const byId = new Map(topics.map((t) => [t.id, t]));
  return GUIDE_GROUPS.flatMap((g) => g.ids.map((id) => byId.get(id)));
}

// The text of one body block, line by line.
const blockLines = (b) => {
  if (typeof b === 'string') return [b];
  if (b.h) return [b.h];
  if (b.list || b.steps) return b.list ?? b.steps;
  if (b.rows) return b.rows.map((r) => r.join(': '));
  if (b.table) return [b.table.head.join(' '), ...b.table.rows.map((r) => r.join(' · '))];
  return []; // links to other topics
};

// Plain text of a topic, for searching.
export const topicText = (t) => [t.title, ...t.body.flatMap(blockLines)].join(' ');

const fold = (x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const wordsOf = (query) => fold(query).split(/\s+/).filter(Boolean);

// Topics that match the search words (all words, any order, ignoring case and č/ć/š/ž/đ).
export function searchGuide(query, topics = guideTopics()) {
  const words = wordsOf(query);
  if (!words.length) return topics;
  const has = (text) => words.some((w) => fold(text).includes(w));
  // the title counts most ("gnojivo" → the Gnojivo topic), then a heading inside the topic
  const rank = (t) => (has(t.title) ? 0 : t.body.some((b) => b.h && has(b.h)) ? 1 : 2);
  return topics
    .filter((t) => { const text = fold(topicText(t)); return words.every((w) => text.includes(w)); })
    .sort((a, b) => rank(a) - rank(b));
}

// The line of a topic that a search found, shown under its title in the results.
export function foundLine(t, query) {
  const words = wordsOf(query);
  const lines = t.body.filter((b) => !b.h).flatMap(blockLines);
  const hits = (line) => words.filter((w) => fold(line).includes(w)).length;
  return lines.reduce((best, line) => (hits(line) > hits(best) ? line : best), lines[0]);
}
