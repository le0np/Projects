// The handbook on the phone: how things are made and how the farm works.
// Every number comes from data.js, so the handbook stays right when the balance changes.
// No DOM here: topics are plain data ({ id, icon, title, body }), the UI draws them.
// A body block is a paragraph (string) or one of the blocks made by the helpers below. Keep paragraphs
// to a sentence or two: numbers go into rows, things to do in order into steps.

import { tr, decimal } from './i18n.js';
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
  return g ? (s ? tr`${g} zl ${s} sr` : tr`${g} zl`) : tr`${s} sr`;
};
const pad = (min) => String(Math.floor(min / 60) % 24).padStart(2, '0');
const hour = (min) => tr`${pad(min)} h`;
const hours = (from, to) => tr`${pad(from)}–${pad(to)} h`; // "08–19 h"
const shop = (id) => SHOP_ITEMS.find((i) => i.id === id);
const recipe = (id) => RECIPES.find((r) => r.id === id);
const stars = (n) => '★'.repeat(n);
const secs = (n) => `${decimal(n)} s`; // 1.5 → "1,5 s"
const up = (line) => UPGRADES[line].values; // what an upgrade line gives, level by level
// whose card an upgrade line is on at the workbench
const OWNER = {
  bag: tr`Torba`,
  drone: 'harvest-drone', replant: 'replant.py', bigCan: tr`Velika kanta`, pump: tr`Navodnjavanje`, rod: tr`Pecaljka`, mulch: tr`Malč`,
  hive: tr`Košnica`, coldroom: tr`Hladnjača`, coop: tr`Kokošinjac`, well: tr`Bunar`, field: tr`Polje`, ads: tr`Reklame i plakati`,
};

// ---- block helpers
const h = (text) => ({ h: text }); // a small heading inside a topic
const list = (...items) => ({ list: items });
const steps = (...items) => ({ steps: items }); // numbered: what to do, in order
const rows = (...items) => ({ rows: items }); // [what, how much], one under another
const see = (...ids) => ({ see: ids }); // links to other topics

// The list on the first page of the handbook is split into these groups, in this order.
export const GUIDE_GROUPS = [
  { title: tr`Početak`, ids: ['first-day', 'keys', 'day', 'energy', 'roadmap'] },
  { title: tr`Polje`, ids: ['seeds', 'crops', 'quality', 'fieldwork', 'water', 'fertilizer', 'mulch', 'weather', 'irrigation', 'drone'] },
  { title: tr`Šuma i životinje`, ids: ['woods', 'fishing', 'coop', 'bees', 'pet', 'pests'] },
  { title: tr`Prodaja i posao`, ids: ['stand', 'requests', 'market', 'webshop', 'staff', 'gigs', 'buyback'] },
  { title: tr`Izrada i gradnja`, ids: ['workbench', 'recipes', 'upgrades', 'materials', 'well', 'renovation', 'decor'] },
  { title: tr`Torba i zalihe`, ids: ['storage', 'delivery', 'coldroom'] },
  { title: tr`Igra i postavke`, ids: ['pause', 'notify', 'story', 'saving', 'audio', 'difficulty', 'farmer', 'language'] },
];

export function guideTopics(s = { difficulty: 'srednje' }) {
  const level = DIFFICULTY[s.difficulty];
  const cost = value => zl(adjusted(s, 'cost', value));
  const wage = value => zl(adjusted(s, 'wage', value));
  const energy = value => adjusted(s, 'energy', value);
  const sale = (id, tier = 2) => zl(salePrice(id, tier, s) / 100); // what a customer at the stand pays
  const good = (id) => GOODS.find((g) => g.id === id);
  const plus = (...parts) => parts.filter(Boolean).join(' + ');
  const build = (b) => tr`${cost(b.price)}, ${b.wood ? tr`${b.wood} drva, ` : ''}${b.stone} kamena${b.nails ? tr`, ${b.nails} čavala` : ''} i ${energy(b.energy)} ⚡`;
  // one upgrade line: what each level gives and what it takes
  const line = (id) => rows(...up(id).slice(1).map((v, k) => {
    const st = UPGRADES[id].steps[k];
    return [UPGRADES[id].text(v, k + 2), plus(cost(st.price), matsText(st))];
  }));
  const upgrade = (id) => [h(UPGRADES[id].name), tr`Na početku: ${UPGRADES[id].text(up(id)[0], 1)}.`, line(id)];

  const topics = [
    { id: 'first-day', icon: '🌱', title: tr`Prvi dan`, body: [
      steps(
        tr`Uđi u kuću. U ladici je sjeme rotkvice.`,
        tr`Uzmi Sjeme (tipka 2) i klikni prazne parcele.`,
        tr`Uzmi Kantu (tipka 3) i zalij posađeno.`,
        tr`Pokupi grane i kamenje uz rub šume.`,
        tr`Pogledaj nacrte na radnom stolu.`,
        tr`Stavi djedovu mrkvu na štand.`,
        tr`Naruči sjeme na mobitelu (Dostava). Stiže ujutro.`,
        tr`Pričekaj prvog kupca.`,
        tr`Pogledaj Roadmap na mobitelu. Glavni cilj je Seoski sajam ${FAIR.day}. dana.`,
        tr`Idi spavati. Ujutro je rotkvica zrela.`,
      ),
      tr`Djed Stipe ide s tobom, a žuta strelica pokazuje kamo treba kliknuti. Gumb na njegovoj kartici sam šalje farmera na posao.`,
      tr`Prvi dan možeš leći čim je sve gotovo. Od drugog dana spava se od ${hour(SLEEP_FROM)}.`,
      tr`Preskoči šalje djeda kući. Tada prvi dan možeš leći čim je posađeno i zaliveno.`,
      see('seeds', 'water', 'stand'),
    ] },
    { id: 'keys', icon: '⌨️', title: tr`Tipke`, body: [
      h(tr`Hodanje`),
      rows([tr`Gore, lijevo, dolje, desno`, tr`W A S D ili strelice`]),
      tr`Možeš hodati i klikom na mapu. Posao na mjestu i dalje pokrećeš klikom, a hodanje tipkama prekida posao u tijeku.`,
      h(tr`Alati`),
      rows([tr`Ruke`, '1'], [tr`Sjeme`, '2'], [tr`Kanta`, '3'], [tr`Gnojivo`, '4'], [tr`Pecaljka`, '5'], [tr`Malč`, '6'], [tr`Sjekira, kramp i čekić`, '7']),
      h(tr`Cijelo polje odjednom`),
      rows([tr`Poberi sve`, 'B'], [tr`Posadi sve`, 'P'], [tr`Zalij sve`, 'Z'], [tr`Pognoji sve`, 'G']),
      h(tr`Ostalo`),
      rows([tr`Torba`, 'T'], [tr`Mobitel`, 'M'], [tr`Zvuk`, 'N'], [tr`Pauza`, tr`Razmak`], ['Zoom', tr`+ / − ili kotačić`], [tr`Prekini posao, zatvori`, 'Esc']),
      h(tr`Promjena tipki`),
      tr`Ovdje pišu zadane tipke. Mijenjaš ih u Postavke → Alatna traka i tipke: klikni tipku pa pritisni novu. Strelice ◀ ▶ pomiču alat na traci, a „Vrati zadano“ vraća sve.`,
    ] },
    { id: 'day', icon: '🌙', title: tr`Dan i noć`, body: [
      rows(
        [tr`Trajanje dana`, tr`10 minuta`],
        [tr`Dan počinje`, '06 h'],
        [tr`Štand radi`, hours(SHOP_OPEN, SHOP_CLOSE)],
        [tr`Spavanje`, tr`od ${hour(SLEEP_FROM)}, prvi dan i ranije`],
        [tr`Farmer zaspi sam`, '02 h'],
      ),
      tr`Spava se u kući. San završava dan, vraća svu energiju i sprema igru. Usjevi rastu ujutro, dok farmer spava.`,
      tr`Tko ostane budan do 02 h, zaspi na nogama i budi se s pola energije.`,
      tr`Dok je kartica preglednika skrivena, vrijeme stoji. To se može promijeniti u postavkama.`,
      see('energy', 'saving'),
    ] },
    { id: 'energy', icon: '⚡', title: tr`Energija`, body: [
      tr`Farmer ima najviše ${MAX_ENERGY} ⚡. Hodanje je besplatno.`,
      h(tr`Što je troši`),
      rows(
        [tr`Sadnja`, `${energy(ENERGY_COST.plant)} ⚡`],
        [tr`Zalijevanje`, `${energy(ENERGY_COST.water)} ⚡`],
        [tr`Gnojenje i malčiranje`, `${energy(ENERGY_COST.fertilize)} ⚡`],
        [tr`Berba i čišćenje`, `${energy(ENERGY_COST.harvest)} ⚡`],
        [tr`Skupljanje jaja`, `${energy(ENERGY_COST.harvest)} ⚡`],
        [tr`Med iz jedne košnice`, `${energy(ENERGY_COST.harvest)} ⚡`],
        [tr`Pecanje, na sat`, `${energy(FISHING.energyPerHour)} ⚡`],
        [tr`Jedno stablo`, `${energy(CHOP.energy)} ⚡`],
        [tr`Udarac u kamenolomu`, `${energy(QUARRY.energy)} ⚡`],
        [tr`Honorarac, na sat`, `${energy(GIG_ENERGY_PER_HOUR)} ⚡`],
      ),
      h(tr`Što je vraća`),
      rows(
        [tr`Spavanje`, tr`sve`],
        [tr`Kava u kući (${zl(COFFEE.price)})`, `+${COFFEE.energy} ⚡`],
        [tr`Svaka obnova kuće, po kavi`, tr`još +${COFFEE_BONUS} ⚡`],
        [tr`Jaje`, `+${EAT_ENERGY[2]} ⚡`],
        [tr`Hrana iz torbe, po kg`, tr`+${EAT_ENERGY[1]} do +${EAT_ENERGY[5]} ⚡`],
        [tr`Maženje ljubimca, jednom dnevno`, `+${PETS.pat} ⚡`],
      ),
      tr`Što je hrana bolje kvalitete, to vraća više.`,
    ] },
    { id: 'roadmap', icon: '🏅', title: tr`Roadmap i sajam`, body: [
      tr`Cilj igre je Seoski sajam ${FAIR.day}. dana. Do njega te vodi pet sprintova na mobitelu (Roadmap). Što napraviš ranije, vrijedi i kasnije.`,
      h(tr`Priprema za sajam`),
      list(
        tr`Ukupno zaradi ${FAIR.income} zl. Potrošeni novac se i dalje računa.`,
        tr`Na Roadmapu izdvoji po 1 kg ${FAIR.fruit} različita usjeva ★★★★★.`,
        tr`Izdvoji i ${FAIR.honey} kg meda ili ${FAIR.egg} jaja.`,
        tr`Uredi farmu: svaka obnova kuće, ukras i kućica za ljubimca nosi bod, najviše ${FAIR.appearance}.`,
      ),
      tr`Izdvojena roba uzima se iz torbe i ne vraća se.`,
      tr`Djed Stipe javi se 30, 14 i 3 dana prije sajma i kaže što još fali u sanduku.`,
      h(tr`Bodovi za medalju`),
      rows([tr`Zlato`, `${level.medals[0]}`], [tr`Srebro`, `${level.medals[1]}`], [tr`Bronca`, `${level.medals[2]}`]),
      tr`Roadmap prije sajma pokazuje procjenu za svih šest kategorija. Sprintovi se ne boduju.`,
      h(tr`Dan sajma`),
      tr`Ujutro ${FAIR.day}. dana ideš na sajam bez obzira na napredak. Nakon toga odaberi Nastavi igrati i farma ostaje tvoja. Medalja stoji na kući.`,
      h(tr`Savjeti`),
      tr`Ako tri dana ne završiš nijedan korak sprinta, stiže savjet, najviše jedan dnevno. Gumb na njemu vodi na pravo mjesto, a Kasnije ga skriva do sutra.`,
    ] },

    { id: 'seeds', icon: '🌱', title: tr`Sjeme`, body: [
      h(tr`Kako se sadi`),
      tr`Uzmi sjeme (tipka 2), odaberi vrstu i klikni praznu parcelu. Tipka P posadi sve slobodne parcele.`,
      h(tr`Odakle sjeme`),
      list(
        tr`Kuća: u ladici te čeka ${HOUSE_SEEDS.n} sjemenki rotkvice.`,
        tr`Imanje: klikni divlju biljku sa žutim cvatom. Neko jutro nikne nova.`,
        tr`Radni stol: 1 plod daje ${SEEDS_FROM_FRUIT[0]}–${SEEDS_FROM_FRUIT[1]} sjemenki.`,
        tr`Dostava: paket od ${SEED_PACK} sjemenki stiže sutra ujutro.`,
      ),
      tr`Skuplji usjevi pojave se u Dostavi kad ukupno dovoljno zaradiš.`,
      see('crops', 'delivery'),
    ] },
    { id: 'crops', icon: '🥕', title: tr`Usjevi i cijene`, body: [
      { table: {
        head: [tr`Usjev`, tr`Raste`, tr`Urod`, tr`Cijena/kg`],
        rows: CROPS.map((c) => [c.name, `${c.days} d`, `${c.yield} kg`, sale(c.id)]),
      } },
      tr`Cijena je za ★★ na štandu.`,
      h(tr`Rast`),
      list(
        tr`Usjevi rastu svako jutro. Zaliveni narastu cijeli dan, nezaliveni pola.`,
        tr`Zreo plod najbolji je isti dan. Čekanjem gubi zvjezdice.`,
        tr`${ROT_DAY}. jutro istrune. Klik očisti parcelu.`,
      ),
      h(tr`Sjeme u Dostavi`),
      tr`Cijena paketa od ${SEED_PACK} sjemenki i ukupna zarada koja ga otključava:`,
      { table: {
        head: [tr`Usjev`, tr`Paket`, tr`Od zarade`],
        rows: CROPS.map((c) => [c.name, zl(c.pack), c.unlock ? zl(c.unlock) : tr`odmah`]),
      } },
      h(tr`Staklenik`),
      tr`Natkrije sva polja i sve dozrijeva dan brže, osim rotkvice i mrkve. Radni stol → Polje: ${plus(cost(UPGRADES.greenhouse.steps[0].price), matsText(UPGRADES.greenhouse.steps[0]))}.`,
      see('quality', 'seeds'),
    ] },
    { id: 'quality', icon: '⭐', title: tr`Kvaliteta`, body: [
      tr`Zvjezdice se zbrajaju. Plod ima najmanje ★, a najviše ★★★★★.`,
      rows(
        [tr`Zaliven svaki dan`, '★★'],
        [tr`Nije zaliven svaki dan`, '★'],
        [tr`Gnojivo ★`, '+1★'],
        [tr`Gnojivo ★★`, '+2★'],
        [tr`Gnojivo ★★★`, '+3★'],
        [tr`Pčele u blizini`, '+1★'],
        [tr`Zreo čeka 1–2 dana`, '−1★'],
        [tr`Zreo čeka 3 dana`, '−2★'],
        [tr`Vrane ostale do 9 h`, '−1★'],
      ),
      tr`Kartica parcele pokazuje isti zbroj.`,
      h(tr`Kako do ★★★★★`),
      list(tr`voda svaki dan i gnojivo ★★★`, tr`voda svaki dan, gnojivo ★★ i pčele`),
      h(tr`Klase i cijena`),
      tr`Cijena u odnosu na ★★:`,
      rows(...[1, 2, 3, 4, 5].map((t) => [`${stars(t)} ${TIER_NAMES[t]}`, `${Math.round((TIER_PRICE[t] / TIER_PRICE[2]) * 100)} %`])),
      tr`Škart (★) kupci uzimaju samo kad nema boljeg. Od njega napravi gnojivo ili nahrani kokoši.`,
      see('fertilizer', 'water', 'bees'),
    ] },
    { id: 'fieldwork', icon: '🧑‍🌾', title: tr`Rad na polju`, body: [
      tr`Jedan klik je jedna parcela. Za više parcela odjednom postoje tri načina.`,
      h(tr`Povlačenje`),
      tr`Drži lijevu tipku miša i povuci preko polja. Parcele na kojima alat ima posla dobiju žuti okvir, a farmer ih obiđe redom. Dok radi, možeš povući još i nove dolaze na kraj.`,
      h(tr`Cijelo polje`),
      tr`Klikni ▾ uz alat ili pritisni tipku: B bere, P sadi, Z zalijeva, G gnoji. „Poberi sve“ usput očisti trule parcele i skupi med i jaja.`,
      h(tr`Serija`),
      tr`Farmer na svakoj parceli pobere plod, posadi istu vrstu i zalije. Povuci rukama uz pritisnut Shift ili klikni ▾ uz ruke → Serija.`,
      list(
        tr`Kad nema iste vrste, sadi onu iz vrećice.`,
        tr`Kad se kanta isprazni, sam ode po vodu.`,
        tr`Trule parcele očisti i posadi iznova.`,
      ),
      h(tr`Koliko posao traje`),
      rows(
        [tr`Sadnja i berba`, secs(WORK_SECONDS.plant)],
        [tr`Čišćenje trulog`, secs(WORK_SECONDS.clear)],
        [tr`Zalijevanje`, secs(WORK_SECONDS.water)],
        [tr`Gnojenje i malč`, secs(WORK_SECONDS.fertilize)],
        [tr`Punjenje kante`, secs(WORK_SECONDS.refill)],
      ),
      tr`Energija se troši kad je posao gotov. Klik negdje drugdje prekida ga bez troška.`,
      see('energy', 'drone'),
    ] },
    { id: 'water', icon: '💧', title: tr`Voda i zalijevanje`, body: [
      tr`Dovoljno je zaliti jednom dnevno. Zemlja presuši preko noći.`,
      steps(
        tr`Uzmi kantu (tipka 3).`,
        tr`Napuni je klikom na ribnjak, ili na bunar kad ga sazidaš.`,
        tr`Klikni biljku. Tipka Z zalije cijelo polje i farmer sam ide po vodu.`,
      ),
      h(tr`Koliko stane u kantu`),
      rows([tr`Obična kanta`, tr`${CAN_SIZE} parcela`], ...up('can').map((n, k) => [k ? tr`Velika kanta, razina ${k + 1}` : tr`Velika kanta`, tr`${n} parcela`])),
      see('well', 'irrigation', 'mulch'),
    ] },
    { id: 'fertilizer', icon: '🧪', title: tr`Gnojivo`, body: [
      tr`Jedna vreća ima ${FERT_DOSES} doza, za ${FERT_DOSES} parcela.`,
      h(tr`Kako se koristi`),
      tr`Uzmi gnojivo (tipka 4) i klikni biljku koja još raste. Tipka G pognoji cijelo polje.`,
      tr`Prvo se troši najbolje. Ako u izborniku sanduka odabereš jednu kvalitetu, troši se samo ona.`,
      h(tr`Koliko pomaže`),
      rows(...[1, 2, 3].map((t) => [tr`Gnojivo ${stars(t)}`, tr`+${STAR_FERT[t]}★ plodu`])),
      tr`Uz vodu svaki dan gnojivo ★★★ daje plod ★★★★★.`,
      h(tr`Kompost na radnom stolu`),
      tr`${COMPOST_KG} kg jedne vrste ploda daje 1 vreću. Bolji plod daje bolje gnojivo:`,
      rows([tr`Plod ★`, tr`gnojivo ★`], [tr`Plod ★★`, tr`gnojivo ★★`], [tr`Plod ★★★ i bolji`, tr`gnojivo ★★★`]),
      h(tr`Kupnja`),
      tr`Mobitel → Dostava: vreća ${stars(BOUGHT_FERT_TIER)} za ${zl(FERTILIZER_PRICE)}. Stiže sutra ujutro u škrinju, pa je prebaci u torbu.`,
      see('quality', 'irrigation'),
    ] },
    { id: 'mulch', icon: '🪵', title: tr`Malč`, body: [
      tr`Malč drži zemlju vlažnom ${MULCH_DAYS} dana, pa je dovoljno zaliti svaki drugi dan. Na parceli ostaje do berbe.`,
      h(tr`Kako se koristi`),
      tr`Kad ga imaš u torbi, pojavi se kao alat 6. Klikni posađenu parcelu, ili ▾ za cijelo polje. Jedna doza je jedna parcela.`,
      h(tr`Odakle`),
      rows(
        [tr`Radni stol, ${recipe('mulch').mats.wood} drva`, tr`${up('mulchMaker')[0]} doza`],
        [tr`Dostava, ${zl(shop('mulch').price)}`, tr`${shop('mulch').n} doza`],
      ),
      ...upgrade('mulchMaker'),
      ...upgrade('mulchDays'),
    ] },
    { id: 'weather', icon: '🌧️', title: tr`Vrijeme i kiša`, body: [
      list(
        tr`Kiša pada otprilike svaki ${Math.round(1 / RAIN_CHANCE)}. dan.`,
        tr`Zalije sve posađeno, i ono što posadiš tog dana.`,
        tr`Na štand tada dolazi manje kupaca, oko ${Math.round(RAIN_CUSTOMERS * 100)} % uobičajenog broja.`,
      ),
      tr`Prognoza za sutra stiže svako jutro na mobitel. Vidiš je i kad mišem prijeđeš preko sata.`,
    ] },
    { id: 'irrigation', icon: '🚿', title: tr`Navodnjavanje`, body: [
      tr`Prskalice same zalijevaju svako jutro u 6 h. Jedna zalije četiri parcele oko sebe, pa za cijelo polje treba 12.`,
      h(tr`Što trebaš`),
      rows(
        [tr`Bunar`, tr`sazidan`],
        [tr`Vodena pumpa, jedna`, zl(shop('pump').price)],
        [tr`Prskalica`, zl(shop('sprinkler').price)],
        [tr`Crijevo, ${HOSE_PER_SPRINKLER} m po prskalici`, zl(shop('hose').price)],
      ),
      tr`Dijelove naručuješ u Dostavi. Crijevo i prskalice ponekad nađeš i u šumi.`,
      h(tr`Postavljanje`),
      steps(
        tr`S pumpom u torbi klikni bunar i farmer je montira.`,
        tr`Klikni prskalicu u torbi pa „Postavi na križanje“.`,
        tr`Odaberi mjesto gdje se dodiruju četiri parcele.`,
      ),
      tr`Klik na postavljenu prskalicu vraća nju i crijevo u torbu.`,
      ...upgrade('pump'),
      ...upgrade('nozzles'),
      tr`Plod dobiva ★★ za vodu tek kad mlaznice vrijede 100 %. Do tada za ★★ zalijevaj kantom.`,
      h(tr`Gnojenje prskalicama`),
      tr`Na 4. razini mlaznica kraj pumpe stoji spremnik za ${TANK_SIZE} doza. Klikni pumpu i farmer u njega ulije gnojivo iz torbe. Prskalice svako jutro pognoje ono što raste.`,
      see('well', 'fertilizer'),
    ] },
    { id: 'drone', icon: '🛸', title: tr`Dron`, body: [
      tr`Dron (harvest-drone) bere zrele usjeve i nosi ih u škrinju. Izrađuje se na radnom stolu: ${plus(cost(recipe('drone').price), matsText(recipe('drone').mats))}.`,
      h(tr`Što bere`),
      tr`Bere plodove do razine svoje kamere, na početku do ${stars(up('droneTier')[0])}. Bolje ostavlja tebi. Ako ih ne obereš na vrijeme i kvaliteta im padne, pobere ih ipak.`,
      h(tr`Ponovna sadnja`),
      tr`Uz replant.py (${cost(recipe('replant').price)}) dron nakon berbe posadi isto sjeme, ako ga imaš.`,
      tr`Ne želiš to? Klikni drona dok stoji na krovu, ili isključi ponovnu sadnju na kartici replant.py. Dron i dalje bere, a parcela ostaje prazna.`,
      h(tr`Plan sadnje`),
      tr`Uz plan-sadnje.py (${cost(recipe('sowplan').price)}) sam određuješ što raste na kojoj parceli.`,
      steps(
        tr`Otvori laptop u kući.`,
        tr`Odaberi sjeme i povuci mišem preko parcela.`,
        tr`Uključi plan prekidačem.`,
      ),
      tr`Dron po planu sadi i prazne parcele. Kad nema sjemena, parcela ostaje prazna, a dron javi što fali.`,
      see('upgrades'),
    ] },

    { id: 'woods', icon: '🌲', title: tr`Šuma`, body: [
      tr`Uz rub šume svako jutro nikne nekoliko stvari. Klikni ih i farmer ih ubere (1 ⚡).`,
      rows(...FORAGE.map((f) => [f.name[0].toUpperCase() + f.name.slice(1),
        f.item === 'wood' ? tr`drva` : f.item === 'stone' ? tr`kamen` : f.loot ? tr`dijelovi za strojeve` : `${sale(f.id)}/kg`])),
      tr`U odbačenim dijelovima nađe se crijevo, prskalica, željezo ili plastika. Gljive i kupine možeš prodati ili pojesti.`,
      see('materials'),
    ] },
    { id: 'fishing', icon: '🎣', title: tr`Pecanje i pecaljka`, body: [
      tr`Pecaljku izradi na radnom stolu: ${plus(cost(recipe('rod').price), matsText(recipe('rod').mats))}.`,
      h(tr`Kako se peca`),
      tr`Uzmi pecaljku (tipka 5) i klikni ribnjak. Farmer sjedne i peca sam. Prestane kad ga pozoveš, kad se torba napuni ili u ${hour(FISHING.until)}.`,
      tr`Ulov je stvar sreće: od 0 do ${FISHING.daily.length - 1} riba na dan.`,
      h(tr`Ribe`),
      { table: {
        head: [tr`Riba`, tr`Težina ribe`, tr`Cijena/kg`],
        rows: FISH.map((f) => [good(f.id).name + (f.weight <= 1 ? tr` (rijetka)` : ''), `${f.kg[0]}–${f.kg[1]} kg`, sale(f.id)]),
      } },
      tr`Cijena je za ★★. Riba ima ★ do ★★★.`,
      ...upgrade('rodTier'),
      ...upgrade('rodBait'),
      ...upgrade('rodNet'),
    ] },
    { id: 'coop', icon: '🐔', title: tr`Kokoši i jaja`, body: [
      h(tr`Popravak kokošinjca`),
      steps(
        tr`Na radnom stolu skiciraj „Plan popravka kokošinjca“.`,
        tr`Klikni stari kokošinjac kod kuće. Popravak traži ${build(BUILDINGS.coop)}, i čekić.`,
        tr`U Dostavi naruči kokoši, ${zl(shop('hen').price)} svaka. Stižu ujutro ravno u kokošinjac.`,
      ),
      h(tr`Hranjenje`),
      tr`Otvori kokošinjac i klikni plod u torbi. 1 kg nahrani ${Math.round(1 / COOP.feedPerHen)} kokoši na dan. Daj im škart (★).`,
      h(tr`Jaja`),
      tr`Nahranjena kokoš svako jutro snese jaje. Skupi ih klikom na kokošinjac (${energy(ENERGY_COST.harvest)} ⚡). Jedno se prodaje za ${sale('egg')} ili vrati ${EAT_ENERGY[2]} ⚡.`,
      ...upgrade('coopHens'),
      ...upgrade('coopFeeder'),
      ...upgrade('incubator'),
      see('materials'),
    ] },
    { id: 'bees', icon: '🐝', title: tr`Pčele i med`, body: [
      steps(
        tr`Na radnom stolu izradi Košnicu: ${plus(cost(recipe('hive').price), matsText(recipe('hive').mats))}.`,
        tr`Klikni je u torbi, odaberi „Postavi na travu“ pa klikni travu.`,
        tr`U Dostavi naruči tegle, ${shop('jar').n} kom za ${zl(shop('jar').price)}.`,
        tr`S teglama u torbi klikni košnicu i farmer skupi med (${energy(ENERGY_COST.harvest)} ⚡).`,
      ),
      rows(
        [tr`Med`, tr`1 kg svaki ${HIVES.every}. dan`],
        [tr`Stane u košnicu`, `${HIVES.cap} kg`],
        [tr`Tegle`, tr`1 po kilogramu`],
        [tr`Cijena`, `${sale('honey')}/kg`],
        [tr`Najviše košnica`, `${HIVES.max}`],
      ),
      tr`Nadogradnje vrijede za sve košnice, i one već postavljene.`,
      ...upgrade('hiveCap'),
      ...upgrade('hiveRate'),
      ...upgrade('hivePollen'),
      see('quality'),
    ] },
    { id: 'pet', icon: '🐕', title: tr`Ljubimac`, body: [
      tr`Mobitel → Dostava → Životinje: udomi psa ili mačku za ${zl(PETS.adopt)}. Ondje mu mijenjaš i ime.`,
      rows([tr`Pas`, tr`tjera vrane`], [tr`Mačka`, tr`lovi miševe`]),
      tr`Klik na ljubimca je maženje. Jednom dnevno daje +${PETS.pat} ⚡.`,
      h(tr`Dresura psa`),
      tr`Klikni psa kad u torbi imaš jaje ili 1 kg bilo kojeg usjeva. To mu je poslastica, a uzima najslabiji plod. Vježba se jednom dnevno.`,
      rows(
        [tr`Nakon ${DOG.days} dana`, tr`do ${DOG.limits[0]} drva ili kamena`],
        [tr`Nakon ${DOG.days * 2} dana`, tr`do ${DOG.limits[1]}, ponekad gljiva`],
      ),
      tr`Pas ih donosi ujutro u škrinju. Ako u šumi nema ničega ili je škrinja puna, vrati se praznih šapa.`,
      see('pests'),
    ] },
    { id: 'pests', icon: '🐦', title: tr`Vrane i miševi`, body: [
      tr`Od ${PESTS.from}. dana ponekad dođu štetnici.`,
      h(tr`Vrane`),
      tr`Neka jutra u 6 h slete na ${PESTS.crows.plots[0]}–${PESTS.crows.plots[1]} biljke i kljucaju do 9 h. Biljka s koje ih ne otjeraš do 9 h gubi jednu zvjezdicu.`,
      list(
        tr`Priđi im na vrijeme i odletjet će bez štete.`,
        tr`Pas ih tjera.`,
        tr`Strašilo ih drži podalje do ${SCARECROW.reach} polja oko sebe. Dva, po jedno sa svake strane, čuvaju cijelo polje. Izradi ga na radnom stolu ili naruči u Dostavi.`,
      ),
      h(tr`Miševi`),
      tr`Neke noći u škrinji pojedu ${PESTS.mice.kg[0]}–${PESTS.mice.kg[1]} kg ploda. Mačka ih lovi.`,
      see('pet', 'decor'),
    ] },

    { id: 'stand', icon: '🏪', title: tr`Štand`, body: [
      steps(tr`Klikni štand uz cestu.`, tr`Klikni plod u torbi. Biraš po 1, po 5 ili sve.`, tr`Kupci dolaze sami i odmah plaćaju.`),
      rows(
        [tr`Mjesta`, `${STAND_SIZE}`],
        [tr`Radno vrijeme`, hours(SHOP_OPEN, SHOP_CLOSE)],
        [tr`Kupac uzme`, `${CUSTOMER_KG[0]}–${CUSTOMER_KG[1]} kg`],
        [tr`Jaja`, tr`dvostruko više komada`],
      ),
      h(tr`Što kupuju`),
      tr`Od usjeva uzmu najbolje što vide. Ribu, med, jaja, gljive i kupine biraju jednako rado.`,
      h(tr`Reklame`),
      tr`Izradi „${recipe('ads').name}“ na radnom stolu (${cost(recipe('ads').price)}). Plakat otključava i narudžbe kupaca.`,
      rows(...AD_NAMES.map((n, k) => [n[0].toUpperCase() + n.slice(1), tr`+${Math.round((up('ads')[k] - 1) * 100)} % kupaca`])),
      see('requests', 'market'),
    ] },
    { id: 'requests', icon: '📝', title: tr`Narudžbe kupaca`, body: [
      tr`Kupac ujutro nazove i naruči, npr. „${REQUESTS.kg[1]} kg mrkve ★★★ ili bolje do petka“. Za to trebaš Reklame i plakate s radnog stola.`,
      steps(tr`Otvori štand s robom u torbi.`, tr`Klikni „Predaj iz torbe“.`),
      list(
        tr`Plaćaju ${Math.round(REQUESTS.bonus * 100)} % više od cijene na štandu.`,
        tr`Bolja klasa od tražene plaća se po svojoj cijeni. Prvo ide najslabija dovoljno dobra.`,
        tr`Ako zakasniš, kupac odustane.`,
      ),
      h(tr`Koliko ih može biti otvoreno`),
      rows([tr`Plakat`, '1'], [tr`Letci`, '2'], [tr`Novine i dalje`, `${REQUESTS.max}`]),
      h(tr`Stočari`),
      tr`Traže pšenicu ili kukuruz čim ih imaš na farmi, i bez plakata. Primaju sve klase i plaćaju cijenu na štandu.`,
      tr`Predaješ iz torbe na štandu, a Kata iz škrinje.`,
      tr`Popis je na mobitelu (Narudžbe), zajedno s web narudžbama. Kartica Gotovo čuva današnje i jučerašnje.`,
      see('webshop', 'stand'),
    ] },
    { id: 'market', icon: '🧺', title: tr`Tržnica i kombi`, body: [
      tr`Na tržnici je puno više kupaca nego na štandu i plaćaju ${Math.round(MARKET.markup * 100)} % više. U grad se ide preko parkinga (plavi znak P uz cestu).`,
      rows(
        [tr`Klupa, jednom`, cost(MARKET.stall)],
        [tr`Radno vrijeme`, hours(MARKET.open, MARKET.close)],
        [tr`Put pješice`, `${MARKET.walk / 60} h`],
        [tr`Put kombijem`, `${MARKET.drive} min`],
        [tr`Kupac uzme`, `${MARKET.kg[0]}–${MARKET.kg[1]} kg`],
      ),
      h(tr`Sam, s torbom`),
      tr`Napuni torbu i na parkingu klikni „Idi na tržnicu s torbom“. Farmer se vraća kad sve proda ili kad se tržnica zatvori. Klik na 🧺 uz sat vraća ga ranije.`,
      h(tr`Kombi i Joža`),
      tr`Kombi stoji ${cost(MARKET.van)} i ima ${MARKET.vanSize} mjesta. Vozač ${MARKET.worker} svako jutro u 6 h odveze robu i vrati se s novcem.`,
      tr`Klik na plod u torbi utovari ga u parkirani kombi, a klik na teret vraća ga u torbu.`,
      tr`Na gumbu za kupnju piše koliki dnevni promet trebaš da se kombi isplati do sajma.`,
      h(tr`Ugled`),
      tr`Ugled ide od 0 do ${REPUTATION.max} i donosi do ${Math.round(REPUTATION.bonus * 100)} % više kupaca. Piše na parkingu, uz klupu.`,
      rows([tr`Prodaš ★★ ili bolje`, tr`raste`], [tr`Prodaš škart (★)`, tr`pada`], [tr`Dan bez tržnice`, tr`malo padne`]),
      see('staff', 'webshop'),
    ] },
    { id: 'webshop', icon: '🌐', title: tr`Web shop`, body: [
      tr`Kupci s interneta plaćaju ${Math.round(ONLINE.markup * 100)} % više od cijene na štandu.`,
      h(tr`Od narudžbe do novca`),
      steps(
        tr`Na laptopu u kući izradi web shop.`,
        tr`Narudžbe stižu ujutro. Vidiš ih na mobitelu (Narudžbe) i na parkingu.`,
        tr`Na parkingu otvori kutiju za pakete i uz plodove u torbi klikni „Spakiraj“ (${energy(ONLINE.packEnergy)} ⚡).`,
        tr`Klikni „Odnesi pakete na poštu“. Pošta radi do ${hour(ONLINE.postClose)}, a put traje ${MARKET.walk / 60} h.`,
        tr`Novac stiže kad predaš paket.`,
      ),
      tr`Pakete nosiš i kad ideš na tržnicu s torbom.`,
      h(tr`Rok`),
      tr`Paket moraš poslati za ${ONLINE.days[0]}–${ONLINE.days[1]} dana. Inače kupac odustane, a roba iz paketa vrati se u škrinju. Otvorenih narudžbi može biti ${ONLINE.max}.`,
      h(tr`Više narudžbi`),
      tr`Svaki kanal izrađuje farmer na laptopu. Web shop je prvi.`,
      { table: {
        head: [tr`Kanal`, tr`Rad`, tr`Energija`, tr`Šansa`],
        rows: ONLINE.channels.map((c) => [c.name, `${c.hours} h`, `${energy(c.hours * GIG_ENERGY_PER_HOUR)} ⚡`, `${Math.round(c.chance * 100)} %`]),
      } },
      tr`Šansa je za novu narudžbu svako jutro.`,
      see('staff', 'market'),
    ] },
    { id: 'staff', icon: '👥', title: tr`Joža i Kata`, body: [
      tr`Plaćaš ih samo na dane kad nešto naprave. Robu uzimaju iz škrinje, a robu za narudžbe ne diraju.`,
      h(tr`Joža, vozač`),
      tr`Zaposli ga na parkingu kad kupiš kombi. U 6 h utovari najbolju slobodnu robu, odnese pakete na poštu i ode na tržnicu.`,
      rows([tr`Dan na tržnici`, wage(MARKET.wage)], [tr`Paketi na poštu`, wage(MARKET.postWage)]),
      h(tr`Kata, pakiranje i štand`),
      tr`Zaposli je kod kutije za pakete. U 6 h spakira nove narudžbe, a tijekom dana nosi robu iz škrinje i puni štand čim se oslobodi mjesto. Narudžbe kupaca predaje prve.`,
      rows([tr`Pakiranje`, wage(ONLINE.packer.wage)], [tr`Punjenje štanda`, wage(ONLINE.packer.standWage)]),
      tr`Oboje dio mjesta čuvaju za ribu, med, jaja i šumske plodove.`,
      see('market', 'webshop', 'coldroom'),
    ] },
    { id: 'gigs', icon: '💼', title: tr`Honorarci`, body: [
      tr`Svako jutro na mobitel (UpWerk) stigne nekoliko ponuda. Prihvaćeni posao farmer radi kod kuće za laptopom, a novac stiže čim završi.`,
      rows(
        [tr`Trajanje`, `${Math.min(...GIGS.map((g) => g.hours))}–${Math.max(...GIGS.map((g) => g.hours))} h`],
        [tr`Energija na sat`, `${energy(GIG_ENERGY_PER_HOUR)} ⚡`],
        [tr`Najmanje`, zl(Math.min(...GIGS.map((g) => g.pay[0])))],
        [tr`Najviše`, zl(Math.max(...GIGS.map((g) => g.pay[1])))],
      ),
      tr`Ako ga pozoveš van, napredak ostaje. Posao nastavi iz kuće ili s mobitela.`,
      h(tr`Skrolanje`),
      tr`Kad se dosađuje, farmer skrola po mobitelu i na UpWerku može naći još jedan posao dnevno. Skrolanje se isključuje u postavkama.`,
      see('story'),
    ] },
    { id: 'buyback', icon: '♻️', title: tr`Otkup viška`, body: [
      tr`Mobitel → Dostava → Otkup. Za ono što ti ne treba dobiješ ${Math.round(BUYBACK * 100)} % nove cijene, odmah.`,
      list(tr`pumpa, crijevo i prskalice`, tr`gnojivo i malč`, tr`ukrasi`),
      tr`Prodaje se paket po paket, prvo iz škrinje pa iz torbe.`,
    ] },

    { id: 'workbench', icon: '🔧', title: tr`Radni stol`, body: [
      steps(
        tr`Klikni radni stol i odaberi ladicu, ili upiši ime nacrta.`,
        tr`Klikni pločicu. U detaljima vidiš što imaš, što treba i gdje to naći.`,
        tr`Kad imaš sve, izradi.`,
      ),
      h(tr`Oznake`),
      list(
        tr`Broj uz ladicu kaže koliko toga sada možeš napraviti.`,
        tr`ROADMAP označava ono što pomaže u ovom sprintu.`,
        tr`RAZ. 1/3 je razina nadogradnje. Nadogradnje su u istoj ladici kao i izum.`,
        tr`„Samo dostupno“ pokazuje što sada možeš napraviti.`,
      ),
      h(tr`Praćenje nacrta`),
      tr`Prati prikazuje jedan nacrt u torbi, s količinama koje se same osvježavaju. Prestaje kad ga izradiš ili klikneš Ukloni.`,
      h(tr`Uvijek možeš`),
      list(tr`izvaditi sjeme iz plodova`, tr`od ${COMPOST_KG} kg ploda napraviti vreću gnojiva`, tr`besplatno skicirati plan zgrade`),
      see('recipes', 'upgrades', 'materials'),
    ] },
    { id: 'recipes', icon: '📐', title: tr`Popis izuma`, body: [
      tr`Sve što se izrađuje na radnom stolu i što za to treba.`,
      ...RECIPES.flatMap((r) => {
        const b = Object.values(BUILDINGS).find((x) => x.plan === r.id);
        const price = b ? tr`Plan je besplatan. Gradnja: ${build(b)}.` : tr`Treba: ${plus(r.price && cost(r.price), matsText(r.mats)) || tr`ništa`}.`;
        return [h(r.name), r.desc, price];
      }),
    ] },
    { id: 'upgrades', icon: '⬆️', title: tr`Nadogradnje`, body: [
      tr`Kupuju se na radnom stolu, na kartici izuma, razinu po razinu. Materijal mora biti u torbi.`,
      ...Object.entries(UPGRADES).flatMap(([k, u]) => {
        const owner = OWNER[u.of] ?? u.of;
        return [h(owner === u.name ? u.name : `${owner} · ${u.name}`), line(k)];
      }),
    ] },
    { id: 'materials', icon: '🪓', title: tr`Alati i materijal`, body: [
      h(tr`Alati`),
      tr`Kupuju se jednom u Dostavi i stižu sutra ujutro.`,
      rows(...['axe', 'pickaxe', 'hammer'].map((id) => [shopItemById[id].name, zl(shopItemById[id].price)])),
      h(tr`Drva`),
      list(
        tr`Skupi grane uz rub šume.`,
        tr`Sjekirom klikni stablo: +${CHOP.wood} drva za ${energy(CHOP.energy)} ⚡. Farmer sam nastavlja na sljedeće stablo, a Esc ga prekida. Svako stablo daje drva jednom na dan.`,
      ),
      h(tr`Kamen`),
      list(
        tr`Skupi kamenje uz rub šume.`,
        tr`Krampom klikni stijenu u kamenolomu na jugu mape: ${QUARRY.stone} po udarcu za ${energy(QUARRY.energy)} ⚡, najviše ${QUARRY.daily} na dan.`,
      ),
      h(tr`Željezo i plastika`),
      tr`Trebaju za strojeve. Naruči ih ili ih nađi među odbačenim dijelovima u šumi.`,
      h(tr`Cijene u Dostavi`),
      rows(...['wood', 'stone', 'iron', 'plastic', 'nails', 'paint'].map((id) => [tr`${shopItemById[id].name}, ${shopItemById[id].n} kom`, zl(shopItemById[id].price)])),
      h(tr`Gradnja`),
      tr`Za bunar, kokošinjac i obnovu kuće trebaš čekić, a materijal mora biti u torbi.`,
      see('woods', 'delivery'),
    ] },
    { id: 'well', icon: '🪣', title: tr`Bunar`, body: [
      tr`Bunar je voda blizu polja. Treba i za navodnjavanje.`,
      steps(
        tr`Na radnom stolu skiciraj „Plan bunara“. Besplatan je.`,
        tr`Skupi što treba: ${build(BUILDINGS.well)}, i čekić.`,
        tr`Klikni gradilište kod kuće i farmer zida.`,
      ),
      tr`Plaćaš tek kad je gotovo. Ako farmer ode, zidanje stane.`,
      h(UPGRADES.tap.name),
      tr`Slavina na ogradi prvog polja, pa farmer ne hoda do bunara. Radni stol → Voda: ${plus(cost(UPGRADES.tap.steps[0].price), matsText(UPGRADES.tap.steps[0]))}.`,
      see('irrigation', 'materials'),
    ] },
    { id: 'renovation', icon: '🏡', title: tr`Kuća i obnova`, body: [
      h(tr`U sobi`),
      list(
        tr`Moka kuha kavu.`,
        tr`Krevet od ${hour(SLEEP_FROM)} nudi spavanje.`,
        tr`Laptop je za honorarce, web shop i plan sadnje.`,
        tr`Plavi plan na zidu otvara obnovu.`,
      ),
      tr`Klik ili Esc preskače prizor.`,
      h(tr`Obnova`),
      steps(
        tr`Na radnom stolu skiciraj sljedeću razinu.`,
        tr`S čekićem, kamenom i čavlima u torbi otvori kuću.`,
        tr`Odaberi Obnovi kuću. Plaćaš kad je gotovo.`,
      ),
      rows(...RENOVATIONS.map((id) => [BUILDINGS[id].name, cost(BUILDINGS[id].price)])),
      h(tr`Izgled kuće`),
      tr`Dostava → Uređenje nudi boje, cvijeće, vjetrokaz, kućice za ljubimce i natpis s imenom. Postavljaju se idućeg jutra i ostaju trajno.`,
    ] },
    { id: 'decor', icon: '🌼', title: tr`Uređenje farme`, body: [
      steps(
        tr`Naruči ukras: Dostava → Uređenje.`,
        tr`Ujutro ga prebaci iz škrinje u torbu.`,
        tr`Klikni ga, odaberi „Postavi na travu“ pa klikni travu. Esc za kraj.`,
      ),
      rows(...Object.values(DECOR).map((d) => [d.n > 1 ? tr`${d.name}, ${d.n} kom` : d.name, zl(d.price)])),
      tr`Ograda, klupa i strašilo zaprečuju prolaz, ali igra ne da da zatvoriš put. Lampion noću svijetli.`,
      tr`Za micanje odaberi Dostava → Uređenje → „Ukloni košnicu ili ukras“ pa klikni ukras. Vraća se u torbu.`,
    ] },

    { id: 'storage', icon: '🎒', title: tr`Torba i škrinja`, body: [
      rows(...up('backpack').map((n, k) => [k ? tr`Ruksak, razina ${k + 1}` : tr`Torba`, tr`${n} mjesta`]), [tr`Škrinja`, tr`${CHEST_SIZE} mjesta`]),
      tr`Ruksak se nadograđuje na radnom stolu (Kuća i zalihe).`,
      h(tr`Premještanje`),
      list(
        tr`Klikni predmet i biraj po 1, po 5 ili sve.`,
        tr`Ili ga povuci mišem na točno mjesto. Isti se predmeti spoje, a različiti zamijene mjesta.`,
      ),
      h(tr`Sortiraj`),
      tr`Gumb Sortiraj spoji iste predmete i složi ih po količini. Imaju ga torba, škrinja, štand i kombi.`,
      see('coldroom', 'delivery'),
    ] },
    { id: 'delivery', icon: '📦', title: tr`Dostava`, body: [
      tr`Mobitel → Dostava. Sve naručeno stiže sutra ujutro.`,
      rows([tr`Sjeme`, tr`u vrećicu`], [tr`Kokoši`, tr`u kokošinjac`], [tr`Ostalo`, tr`u škrinju`]),
      tr`Gumbi na vrhu filtriraju ponudu: sjeme, vrt, alati, materijal, voda, životinje, uređenje i otkup. Sve opet pokaže cijeli katalog.`,
      tr`Gumb + naruči još jedan paket. Gumb − ga otkaže i vrati novac, sve do jutra.`,
      tr`Traka ispod filtara pokazuje koliko stiže i koliko je plaćeno.`,
      see('buyback'),
    ] },
    { id: 'coldroom', icon: '❄️', title: tr`Hladnjača`, body: [
      tr`Plodovi u običnoj škrinji polako gube kvalitetu. Svako jutro svaka hrpa ima ${Math.round(adjusted(s, 'risk', CHEST_DECAY) * 100)} % šanse da padne za jednu klasu.`,
      tr`Hladnjača to zaustavlja. Radni stol: ${plus(cost(recipe('coldroom').price), matsText(recipe('coldroom').mats))}. Škrinja tada postane plava.`,
      ...upgrade('coldSize'),
    ] },

    { id: 'pause', icon: '⏸', title: tr`Pauza`, body: [
      tr`Klikni ⏸ uz sat ili pritisni razmaknicu. Isto nastavlja igru.`,
      tr`Dok sat stoji, možeš pregledavati torbu, mobitel i nacrte.`,
      tr`Glavni izbornik sprema farmu. Odaberi Nastavi za povratak. Nova igra zamjenjuje staru farmu, ali tek nakon potvrde.`,
      see('keys'),
    ] },
    { id: 'notify', icon: '🔔', title: tr`Obavijesti`, body: [
      h(tr`Na mobitelu`),
      tr`Stiže ono što traži tebe: prazan štand, puna škrinja, gladne kokoši, trule biljke, dron bez sjemena, prazan spremnik gnojiva, narudžbe i jutarnji izvještaj. Isto iskoči i u kutu mape.`,
      tr`Upozorenje koje se ponavlja stiže jednom na dan.`,
      h(tr`Na mapi`),
      tr`Sitnice pišu iznad mjesta na koje se odnose i nestanu za nekoliko sekundi, npr. iznad štanda tko je što kupio.`,
      h(tr`U pregledniku`),
      tr`U postavkama uključi „Obavijesti u browseru“. Javit će se kad igra nije u fokusu.`,
    ] },
    { id: 'story', icon: '💬', title: tr`Poruke i Marko`, body: [
      tr`Na mobitel (Poruke) stižu do dvije poruke dnevno, u 8 i 16 h. Stare možeš ponovno pročitati.`,
      h(tr`Markova ponuda`),
      tr`Nakon trećeg sprinta Marko nudi dvije smjene za laptopom. Drugu pokreni u Porukama od sljedećeg dana.`,
      rows(
        [tr`Jedna smjena`, `${STORY_JOB.hours} h`],
        [tr`Energija po smjeni`, `${energy(STORY_JOB.energy)} ⚡`],
        [tr`Isplata nakon druge`, zl(STORY_JOB.pay / 100)],
        [tr`Ako odbiješ`, `+${STORY_JOB.rest} ⚡`],
      ),
      tr`Prekinutu smjenu nastavi u UpWerku.`,
      tr`Nakon sajma ostani još nekoliko dana za epilog.`,
    ] },
    { id: 'saving', icon: '💾', title: tr`Spremanje i obračuni`, body: [
      h(tr`Spremanje`),
      tr`Igra se sprema sama: kad farmer ode spavati, svakih 30 sekundi i kad zatvoriš karticu.`,
      h(tr`Kopija farme`),
      rows(
        [tr`Preuzmi JSON`, tr`spremi u datoteku`],
        [tr`Uvezi JSON`, tr`učitaj iz datoteke`],
        [tr`Vrati farmu`, tr`poništi zadnji uvoz`],
      ),
      tr`Sve troje je u postavkama. Prije uvoza vidiš ime, dan i težinu.`,
      h(tr`Obračuni`),
      tr`Mobitel → Obračuni čuva zadnjih sedam dana. Klikni dan za prihode i potrošnju. Jutrošnje dnevnice i nagrade pripadaju novom danu.`,
    ] },
    { id: 'audio', icon: '🎵', title: tr`Zvuk i glazba`, body: [
      tr`Zvuk počinje nakon prvog klika. Tipka N ga uključuje i isključuje.`,
      tr`U postavkama odvojeno namjesti glazbu, efekte i ambijent. Za igru bez šuma vjetra isključi Animacije okoliša.`,
      tr`Kad je kartica preglednika skrivena, igra utihne.`,
    ] },
    { id: 'difficulty', icon: '🎚️', title: tr`Težina`, body: [
      tr`Sada igraš: ${level.label}. ${level.description}`,
      h(tr`Što težina mijenja`),
      list(tr`početni novac i prodajne cijene`, tr`cijene izuma i dnevnice`, tr`potrošnju energije`, tr`štetnike i kvarenje`, tr`bodove za medalju`),
      tr`Rast usjeva i dan sajma ostaju isti.`,
      tr`U postavkama možeš prijeći samo na lakše. Novac i osvojena medalja ostaju.`,
    ] },
    { id: 'farmer', icon: '👒', title: tr`Izgled farmera`, body: [
      tr`Prije prvog dana biraš ime (do 16 znakova), lik, frizuru, boju kose, odjeću i šešir. Nasumično predlaže izgled, a dok ne upišeš svoje i ime.`,
      tr`Kasnije otvori Postavke → Izgled farmera. Dok biraš, vrijeme na farmi stoji. Odustani ili Esc vraća prethodni izgled.`,
    ] },
    { id: 'language', icon: '💬', title: tr`Jezik`, body: [
      tr`Igra govori hrvatski i engleski. Prvi put odabere jezik prema pregledniku.`,
      tr`Mijenjaš ga na početnom izborniku ili u Postavke → Jezik. Farma se spremi, a stranica učita iznova.`,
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
