import { tr, noun, lang, LANGUAGES, LANG_KEY, translatePage } from './i18n.js';
import { FEED_ORDERS, TUTORIAL, STORY } from './data.js';
import { launch } from './intro.js';
import { answerStory, storyShift } from './sim.js';
import { createAudio, soundFor, volume } from './audio.js';
import { adjusted, lowerDifficulty, idleSession, scrollPhone } from './sim.js';
import { renovate } from './sim.js';
import { FAIR, DIFFICULTY, IDLE } from './data.js';
import { editing, editFarmer } from "./creator.js";
import { showFair, showLog } from "./road-ui.js";
import { exhibit, checkRoadmap } from "./sim.js";
// Wires simulation, rendering, UI, input and saving together.
// Messages go two ways: what the farmer thinks or can't do appears in a speech bubble,
// everything else (customers, drone, deliveries, the stand) arrives on the phone.

import {
  createState, liveFrame, isPaused, setPaused, advance, command, walk, sleep, coffee, eat, moveItem, craft, cropById, recipeById,
  toggleReplant, toggleSowPlan, countWhere, extractSeeds, makeCompost, orderSeeds, startJob, upgrade, orderItem, feedHens, acceptGig, sprinklerAt,
  goWork, goodById, forageById, shopItemById, matCount, matsText, cancelOrder, stopFishing, fishById,
  placeItem, removeItem, fulfillRequest, sellBack, adoptPet, trainDog, patPet, clickPet, parseItem, dayNameGen, rentStall, buyVan, hireWorker, goToMarket, sendVan, comeBack,
  buildOnline, packOrder, goToPost, channelById, TOOL_JOB, tilesBetween, dragTargets, startJobOn, sortSlots, dropItem, setFertTier, renamePet, hirePacker, buyPlot, costNeeds,
} from './sim.js';
import { ONLINE } from './data.js';
import { TIER_NAMES, HOSE_PER_SPRINKLER, MARKET, BUILDINGS, zl, HIVES, UPGRADES, TANK_SIZE, PESTS, MATERIALS, QUARRY } from './data.js';
import { SAVE_KEY, OLDER_KEYS, PREVIOUS_KEY, readBackup, replaceFarm, serialize, deserialize } from './save.js';
import { tutorialStep, tutorialTarget, crateGap } from './sim.js';
import { HOUSE_SEEDS, DOG } from './data.js';
import { takeHint, nextHintKey, hintStep, hintMessage } from './sprint-hint.js';
import { HOUSE_DOOR, isPlotTile, COOP_AREA, STAND, LOT } from './world.js';
import { createRenderer } from './render.js';
import { keymap, actionFor, keyLabel, toolOrder } from './keys.js';
import { kataAt, droneAt, createUI, itemName, stars, formatMoney, plots, soldText } from './ui.js';

const ZOOM_KEY = 'dev-farm/zoom';
const SETTINGS_KEY = 'dev-farm/settings';
const storage = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  remove(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

translatePage(); // before anything reads or fills in index.html
const loaded = deserialize([SAVE_KEY, ...OLDER_KEYS].map((k) => storage.get(k)).find((v) => v) ?? null);
let state = loaded.state;
let hoverPoint = null;
let hoverTile = null;
let hoverCorner = null;

const canvas = document.getElementById('world');
const renderer = createRenderer(canvas);
const savedZoom = Number(storage.get(ZOOM_KEY));
if (savedZoom > 0) renderer.setZoom(savedZoom);

const settings = (() => { try { return { bgTime: false, ...JSON.parse(storage.get(SETTINGS_KEY) ?? '{}') }; } catch { return { bgTime: false }; } })();
const sound = createAudio(settings);
sound.hide(document.hidden);
for (const event of ['pointerdown', 'keydown', 'click']) {
  window.addEventListener(event, e => { if (e.isTrusted) sound.unlock(); }, true);
}
document.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (button && !['mute-audio', 'phone-btn'].includes(button.id)) sound.play('click');
}, true);

const ui = createUI({
  project: (x,y) => renderer.worldToCanvas(x,y),
  onStory(action) {
    act(events => action === 'work' ? storyShift(state, events) : answerStory(state, action === 'accept', events));
    save();
  },
  onNotice: () => sound.play('notice'),
  onPat: () => act(ev => patPet(state, ev)), onTool, onSeed, onMove, onSort, onDrop, onEat, onPlace, onRenovate: () => act(ev => renovate(state, ev)), onSleep, onCoffee, onCraft, onReset, onExtract, onOrder, onZoom, onJob,
  onUpgrade, onToggleReplant, onToggleSowPlan: () => { act((ev) => toggleSowPlan(state, ev)); save(); }, onPlanDrawn: () => { save(); refresh(); }, onOrderItem, onAcceptGig, onGoWork, onSetting, onLayout, onFertTier, onRenamePet, onHirePacker, onBuyPlot,
  onRentStall, onBuyVan, onHire, onGoMarket, onSendVan, onComeBack, onCancelOrder, onCompost,
  onDeliver(id) {
    ui.closeAll();
    act(ev => command(state, STAND.x, STAND.y, 'deliver', ev, id));
  },
  onPlaceItem, onRemoveMode, onFulfill, onSellBack, onAdopt, onNotifySetting, onBuildOnline, onPack, onGoPost,
  onClosePanel: closePanel,
  onChange: refresh,
  onTrack(id) { state.trackedPlan = id; save(); refresh(); },
});

let opening = !new URLSearchParams(location.search).has('nointro');
let creating = false;
const save = () => !opening && !creating && storage.set(SAVE_KEY, serialize(state));

// ------------------------------------------------------------------ what the farmer says

const name = (crop) => cropById[crop].name.toLowerCase();

// What a building needs, next to what the farmer has: "Za bunar trebam 150 zl, … Imam 30 zl, …"
function buildingNeeds(id) {
  const b = BUILDINGS[id];
  const what = { well: tr`bunar`, coop: tr`popravak kokošinjca` }[id] ?? b.name.toLowerCase();
  const missing = costNeeds(state, b).filter((n) => !n.ok).map((n) => (n.what === 'money' ? tr`još ${formatMoney(n.need - n.have)}`
    : n.what === 'energy' ? tr`snage (${adjusted(state, 'energy', b.energy)} ⚡)` : n.what === 'tool' ? tr`čekić` : `${n.need - n.have} ${MATERIALS[n.what].gen}`));
  const where = [...new Set(costNeeds(state, b).filter((n) => !n.ok && n.where).map((n) => n.where))];
  return tr`Za ${what} trebam ${formatMoney(zl(adjusted(state, 'cost', b.price)))}, ${matsText(b)} i ${adjusted(state, 'energy', b.energy)} ⚡. Fali mi ${missing.join(', ')}.${where.length ? ` (${where.join('; ')})` : ''}`;
}

function farmerSays(e) {
  switch (e.reason) {
    case 'tired': return e.what && BUILDINGS[e.what] ? buildingNeeds(e.what) : tr`Nemam više snage… Kava, nešto za pojesti ili krevet.`;
    case 'coins':
      if (e.what && BUILDINGS[e.what]) return buildingNeeds(e.what);
      return e.need ? tr`Nemam dovoljno novca: treba ${formatMoney(e.need)}, a imam ${formatMoney(state.money)}.` : tr`Nemam dovoljno novca za to.`;
    case 'canempty': return state.upgrades.well ? tr`Kanta je prazna. Idem po vodu na bunar ili ribnjak.` : tr`Kanta je prazna. Moram po vodu na ribnjak.`;
    case 'wet': return tr`Ova je još dobro zalivena.`;
    case 'bagfull': return tr`Torba je puna. Nešto moram odložiti u škrinju ili na štand.`;
    case 'nofert': return e.tier ? tr`Nemam više gnojiva ${stars(e.tier)} u torbi. Ispod alata mogu odabrati drugo ili „Najbolje prvo“.` : tr`Nemam gnojiva u torbi. Kompost se radi na radnom stolu od 5 kg ploda, a može se i naručiti (📖 Priručnik → Gnojivo).`;
    case 'compostkg': return tr`Za kompost trebam 5 kg iste vrste ploda u torbi, a imam ${e.have} kg.`;
    case 'notcompost': return tr`Od toga nema komposta. Treba plod s polja.`;
    case 'fertilized': return tr`Ova je već pognojena.`;
    case 'needseed': return tr`Za sadnju moram uzeti sjeme u ruku (2).`;
    case 'noseeds':
      if (!state.found.house) return tr`Nemam sjemena… Možda u kući nešto ima?`;
      return e.crop ? tr`Nemam više sjemena za ${name(e.crop)}. Izvadit ću ga iz ploda ili naručiti.` : tr`Nemam sjemena.`;
    case 'locked': return e.field === 'a' || (e.field === 'b' && state.upgrades.field2)
      ? tr`Ova parcela je zarasla. Parcele se kupuju na radnom stolu (Polje)${e.price ? tr`, sljedeća košta ${formatMoney(e.price)}` : ''}.`
      : tr`Sve je zaraslo. Za ovo treba plan: git clone polje.`;
    case 'fieldfull': return tr`Sve parcele na ovom polju su već kupljene.`;
    case 'nopath': return tr`Ne mogu doći do tamo.`;
    case 'placeplot': return tr`Prskalica ide na križanje gdje se dodiruju parcele.`;
    case 'nowell': return state.upgrades.wellPlan ? tr`Prvo treba sazidati bunar.` : tr`Za navodnjavanje trebam bunar. Plan ću skicirati na radnom stolu.`;
    case 'nopump': return tr`Treba mi vodena pumpa na bunaru. Naručit ću je na mobitelu (Dostava).`;
    case 'nohose': return tr`Treba mi ${HOSE_PER_SPRINKLER} m crijeva po prskalici, a imam ${e.hose ?? 0} m.`;
    case 'nosprinkler': return tr`Nemam prskalicu u torbi.`;
    case 'full': return tr`Energija mi je puna.`;
    case 'nowell': return tr`Ovdje bi bio dobar bunar. Mogu ga sazidati na radnom stolu.`;
    case 'notfruit': return tr`Iz toga nema sjemena.`;
    case 'standfull': return tr`Štand je pun.`;
    case 'needtool': return tr`Raste. Mogu je zaliti kantom (3) ili pognojiti (4).`;
    case 'nofreeplots': return tr`Nema slobodnih parcela.`;
    case 'nothingthere': return tr`Na tim parcelama nemam što raditi s ovim alatom.`;
    case 'tooearly': return tr`Još je rano za spavanje. Ima posla do večeri.`;
    case 'nothingdry': return tr`Sve je već zaliveno.`;
    case 'coopbroken': return tr`Kokoši mogu doći tek kad popravim kokošinjac.`;
    case 'nomats': {
      if (e.what && BUILDINGS[e.what]) return buildingNeeds(e.what);
      const need = matsText(e.mats);
      if (!need) return tr`Nemam dovoljno materijala.`;
      const machine = e.mats.iron || e.mats.plastic;
      return tr`Za ovo trebam ${need} u torbi. ${machine ? tr`Željezo i plastika se naručuju na mobitelu (Dostava), a ponekad se nađu među odbačenim dijelovima u šumi.` : tr`Drva i kamenja ima uz rub šume.`}`;
    }
    case 'pumpfull': return tr`Pumpa pogoni najviše ${UPGRADES.pump.values[state.levels.pump - 1]} prskalica. Jaču pumpu nadograđujem na radnom stolu (Voda).`;
    case 'notank': return tr`Pumpa radi. Da prskalice i gnoje, trebaju mlaznice razine 4 (radni stol → Voda).`;
    case 'tankfull': return tr`Spremnik gnojiva je pun (${TANK_SIZE} doza).`;
    case 'max': return tr`To je već najbolje što može biti.`;
    case 'notfood': return tr`To kokoši ne jedu.`;
    case 'feederfull': return tr`Hranilica je puna.`;
    case 'nothingtofert': return tr`Nema ništa za pognojiti.`;
    case 'noplan': return e.what === 'coop' ? tr`Stari kokošinjac. Za popravak trebam plan: skicirat ću ga na radnom stolu.` : tr`Ovdje bi bio dobar bunar, ali treba mi plan. Skicirat ću ga na radnom stolu.`;
    case 'coopfull': return tr`U kokošinjcu ima mjesta za najviše ${e.max} kokoši. Proširuje se na radnom stolu (Kokošinjac).`;
    case 'nothingripe': return tr`Još ništa nije zrelo.`;
    case 'nomulch': return tr`Nemam malča u torbi. Radim ga na radnom stolu od 2 drva ili ga naručim.`;
    case 'mulched': return tr`Ova je već malčirana.`;
    case 'noname': return tr`Ime ne može biti prazno.`;
    case 'nothingtomulch': return tr`Nema parcela bez malča.`;
    case 'placegrass': return tr`To ide samo na travu.`;
    case 'placetaken': return tr`Tu je već nešto.`;
    case 'placeblocks': return tr`Tu ne može: zatvorilo bi put do farme.`;
    case 'hivemax': return tr`Nema više cvijeća za još jednu košnicu: najviše ${HIVES.max}, zajedno s onima u torbi i škrinji. Višak se može prodati u Otkupu.`;
    case 'noremove': return null;
    case 'nohoney': return tr`Pčele još rade. Med će biti za dan-dva.`;
    case 'nojars': return tr`Med je spreman (${e.honey} kg), ali nemam tegle u torbi. Naručit ću ih na mobitelu (Dostava → Tegle za med).`;
    case 'requestshort': return tr`Za narudžbu mi fali još ${e.request.kg} kg dovoljno dobrog ploda u torbi.`;
    case 'fishdark': return tr`Prekasno je za pecanje, već je mrak. Sutra ujutro.`;
    case 'noaxe': return tr`Nemam sjekiru. Naručit ću je na mobitelu (Dostava → Alati).`;
    case 'notree': return tr`Tu nema stabla.`;
    case 'chopped': return tr`Za danas je dosta sječe ovog stabla. Sutra opet, ili drugo stablo.`;
    case 'nohammer': return tr`Za gradnju mi treba čekić (Dostava → Alati).`;
    case 'nopickaxe': return tr`Za kamen mi treba kramp (Dostava → Alati).`;
    case 'quarrydone': return tr`Za danas je dosta kamena (${e.daily ?? QUARRY.daily}). Sutra opet.`;
    case 'havetool': return tr`Taj alat već imam (ili je naručen).`;
    case 'norod': return tr`Nemam pecaljku. Napravit ću je na radnom stolu od 2 drva (📖 Priručnik → Pecanje).`;
    case 'nostall': return tr`Prvo moram zakupiti klupu na tržnici.`;
    case 'nothingtosell': return tr`Nemam ništa za prodaju u torbi.`;
    case 'toolate': return tr`Prekasno je za tržnicu, dok stignem bit će zatvorena.`;
    case 'noparcels': return tr`Nemam spakiranih paketa. Pakiraju se kod kutije na parkingu.`;
    case 'posttoolate': return tr`Prekasno je za poštu, dok stignem bit će zatvorena. Sutra ujutro.`;
    case 'nowebshop': return tr`Prvo trebam napraviti web shop.`;
    case 'packed': return tr`To je već spakirano.`;
    case 'chestfull': return null; // the drone's problem: goes to the phone
    default: return null;
  }
}

// ------------------------------------------------------------------ browser notifications

// Only when the game is not what you are looking at, and only if allowed in the settings.
function browserNote(title, body) {
  if (!settings.notify || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  if (!document.hidden && document.hasFocus()) return;
  try {
    new Notification(title, { body, tag: title, icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🌱</text></svg>' });
  } catch { /* some browsers only allow notifications from a service worker */ }
}

async function onNotifySetting(on) {
  if (on && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
    const answer = await Notification.requestPermission().catch(() => 'denied');
    if (answer !== 'granted') {
      ui.notify(tr`🔔 Browser nije dopustio obavijesti. Dopuštenje se mijenja u postavkama stranice (ikona lokota uz adresu).`, 'err');
      on = false;
    }
  }
  onSetting('notify', on);
  ui.setSettings(settings);
  if (on) ui.notify(tr`🔔 Obavijesti u browseru su uključene. Stižu kad igra nije u fokusu.`, 'ok');
}

// ------------------------------------------------------------------ routing events

let lastAwayNote = -1e9;
// The empty-stand warning leaves the pinned note as soon as anything is back on the stand.
let standEmptyNote = false;
function clearSolvedNotes() {
  if (standEmptyNote && state.stand.some(Boolean)) {
    ui.retract('standempty');
    standEmptyNote = false;
  }
}
// Routine news goes on the map, above the place it is about (the stand, the drone, the coop…);
// the phone only gets what needs the player: a problem, a missed order, something to refill.
const mapNote = (at, text, tone = 'info') => renderer.note(at, text, tone);
// warnings that could repeat all day (the drone out of seeds…) go to the phone once a day
const warned = new Set();
function warnOnce(key, text) {
  const k = `${state.day}:${key}`;
  if (warned.has(k)) return;
  warned.add(k);
  ui.notify(text, 'err');
}
let jobTally = null; // quality counts while "harvest all" runs
let gathered = 0; // wood or stone brought in while a chop or quarry series runs
const trees = (n) => noun(n, 'stablo', 'stabla', 'stabala');

const tallyText = (t) => [5, 4, 3, 2, 1].filter((k) => t[k]).map((k) => `${stars(k)} ${t[k]} kg`).join(', ');

function report(events) {
  // The fair fanfare follows the walk into town, including on restored games.
  for (const id of new Set(events.map(soundFor))) if (id && id !== 'fair') sound.play(id);
  for (const e of events) {
    switch (e.type) {
      case 'fail': {
        if (state.farmer.job || events.some((x) => x.type === 'jobend')) break; // the job summary says it
        if (['pumpinstalled', 'pumpordered', 'pumphave'].includes(e.reason)) {
          ui.notify({ pumpinstalled: tr`📦 Pumpa je već na bunaru, druga ne treba.`, pumpordered: tr`📦 Pumpa je već naručena i stiže sutra.`, pumphave: tr`📦 Pumpu već imaš (torba ili škrinja).` }[e.reason], 'err');
          break;
        }
        if (e.reason === 'intown') {
          // the farmer is away: say it on the phone, not too often
          if (performance.now() - lastAwayNote > 6000) ui.notify(tr`🧺 ${state.farmer.name} je u gradu na tržnici. Klik na 🧺 u gornjoj traci omogućuje raniji povratak.`, 'info');
          lastAwayNote = performance.now();
          break;
        }
        if (e.who === 'packer') {
          ui.notify(tr`📦 ${ONLINE.packer.name} danas ne pakira: nema novca za dnevnicu (${formatMoney(e.need)}).`, 'err');
          break;
        }
        if (e.who === 'van') {
          ui.notify(tr`🚐 ${MARKET.worker} danas ne vozi: ${e.reason === 'coins' ? tr`nema novca za dnevnicu (${formatMoney(e.need)})` : tr`nešto nije u redu`}.`, 'err');
          break;
        }
        const text = farmerSays(e);
        if (text) ui.say(text, ['needseed', 'needtool', 'wet', 'nowell', 'fertilized', 'full'].includes(e.reason) ? '' : 'sad');
        else if (e.reason === 'chestfull') ui.notify(tr`🚁 Dron: škrinja je puna, stao sam s berbom.`, 'err');
        else if (e.reason === 'notincatalog') ui.notify(tr`📦 Toga još nema u katalogu.`, 'err');
        else if (e.reason === 'gigbusy') ui.notify(tr`💼 Već radiš jedan posao.`, 'err');
        break;
      }
      case 'rain':
        mapNote('house', e.n === 0 ? tr`🌧️ Pada kiša.` : tr`🌧️ Kiša je zalila sve posađeno (${e.n})`);
        break;
      case 'chestdecay':
        ui.notify(tr`📦 Plodovi u škrinji gube kvalitetu (${e.n} ${noun(e.n, 'hrpa', 'hrpe', 'hrpa')} pale za klasu). Hladnjača s radnog stola ih čuva.`, 'err');
        break;
      case 'request':
        if (e.feed) {
          const note=tr`${tr(e.who)} traži ${e.kg} kg ${cropById[e.crop].gen} za stočnu hranu. ${FEED_ORDERS.notes[e.who]}`;
          ui.notify(note,'info');
          browserNote(tr`🌾 Stočna hrana`,note);
          break;
        }
        ui.notify(tr`📝 Narudžba: ${e.who} želi ${e.kg} kg ${cropById[e.crop].gen} ${stars(e.tier)} ili bolje do ${dayNameGen(e.due)}. Predaje se na štandu.`, 'info');
        browserNote(tr`📝 Nova narudžba`, `${tr(e.who)}: ${e.kg} kg ${cropById[e.crop].gen} ${stars(e.tier)}`);
        break;
      case 'requestmissed':
        ui.notify(tr`📝 Narudžba je propala: ${e.who} nije dobio ${e.kg} kg ${cropById[e.crop].gen}.`, 'err');
        break;
      case 'requestdone':
        if (e.by === 'packer') ui.notify(tr`🧺 ${ONLINE.packer.name} je predala narudžbu: ${e.who} plaća +${formatMoney(e.pay)}.`, 'ok');
        else ui.say(tr`Narudžba predana! ${e.who} plaća +${formatMoney(e.pay)}.`, 'happy');
        break;
      case 'placeditem':
        break;
      case 'removeditem':
        ui.say(tr`${itemName(e.id)} je natrag u torbi.`);
        break;
      case 'honey':
        ui.say(tr`Med! +${e.n} kg u teglama.${e.left ? tr` U košnici je ostalo još ${e.left} kg: fale tegle.` : ''}`, 'happy');
        break;
      case 'hatched':
        mapNote('coop', tr`🐣 Izlegla se kokoš (sad ${e.hens})`, 'ok');
        break;
      case 'adopted':
        ui.say(tr`Dobrodošao${e.kind === 'cat' ? 'la' : ''}, ${e.name}!`, 'happy');
        break;
      case 'petnamed':
        ui.say(`${e.name}! ${e.kind === 'dog' ? tr`Mahne repom.` : tr`Zamijauče.`}`, 'happy');
        break;
      case 'patted':
        ui.say((e.gain ? `${e.kind === 'dog' ? tr`Dobar pas` : tr`Dobra maca`}, ${e.name}! +${e.gain} ⚡` : `${e.kind === 'dog' ? tr`Vau!` : tr`Mjau.`} 💛`)
          + (e.notreat ? tr` Za dresuru mi treba poslastica u torbi: jaje ili 1 kg bilo kojeg usjeva.` : ''), 'happy');
        break;
      case 'trained': {
        const t = parseItem(e.treat);
        const snack = t.crop === 'egg' ? tr`jaje` : `1 kg ${cropById[t.crop].gen} ${stars(t.tier)}`;
        const left = DOG.days - (e.lessons % DOG.days);
        const next = e.level >= DOG.limits.length && e.lessons % DOG.days === 0 ? tr`Dresura je završena!`
          : e.lessons % DOG.days === 0 ? tr`Nova razina ${e.level}: ujutro donosi do ${DOG.limits[e.level - 1]} komada u škrinju.`
            : tr`Dresura: još ${left} ${noun(left, 'dan', 'dana', 'dana')} do sljedeće razine.`;
        ui.say(tr`Dobar pas, ${e.name}! Pojeo je ${snack}.${e.gain ? ` +${e.gain} ⚡.` : ''} ${next}`, 'happy');
        break;
      }
      case 'standempty':
        ui.notify(tr`🏪 Štand je prazan. Kupci nemaju što kupiti.`, 'err', 'standempty');
        standEmptyNote = true;
        browserNote(tr`🏪 Štand je prazan`, tr`Kupci nemaju što kupiti.`);
        break;
      case 'cast':
        ui.say(tr`Pecam. Ovo može potrajati… 🎣 Pozovi me kad me trebaš.`);
        break;
      case 'caught':
        ui.say(tr`Na udici! ${goodById[e.fish].name} ${stars(e.tier)}, ${e.kg} kg.`, 'happy');
        break;
      case 'fishstop': {
        const catchText = e.caught ? tr`Ulov danas: ${e.caught} ${e.caught === 1 ? 'riba' : e.caught < 5 ? 'ribe' : 'riba'}.` : tr`Danas ništa nije zagrizlo.`;
        if (e.reason === 'dark') {
          ui.say(tr`Pao je mrak, spremam pecaljku. ${catchText}`);
        } else if (e.reason === 'tired') ui.say(tr`Nemam više snage za pecanje. ${catchText}`, 'sad');
        else if (e.reason !== 'bagfull') ui.say(tr`Spremam pecaljku. ${catchText}`);
        break;
      }
      case 'stallrented':
        ui.say(tr`Klupa na tržnici je moja! Sad samo napuniti torbu.`, 'happy');
        break;
      case 'vanbought':
        ui.say(tr`Kombi! Malo je star, ali vozi. Sad još vozač i roba u kombiju.`, 'happy');
        break;
      case 'hired':
        mapNote('lot', tr`🚐 ${MARKET.worker} je zaposlen: vozi u 6 h`, 'ok');
        break;
      case 'fired':
        mapNote('lot', tr`🚐 ${MARKET.worker} više ne vozi`);
        break;
      case 'tripstart':
        if (e.who === 'farmer') {
          closePanel();
        } else {
          const where = e.market && e.parcels ? tr`na poštu (${e.parcels} ${noun(e.parcels, 'paket', 'paketa', 'paketa')}) i na tržnicu` : e.parcels ? tr`pakete na poštu (${e.parcels})` : tr`na tržnicu`;
          mapNote('lot', tr`🚐 ${MARKET.worker} vozi ${where} · −${formatMoney(e.wage)}`);
        }
        break;
      case 'tripdone':
        if (e.who === 'farmer') {
          ui.say(e.kg || e.pcs ? tr`Doma sam! Na tržnici prodano ${soldText(e.kg, e.pcs)}, +${formatMoney(e.money)}.` : tr`Doma sam.`, e.kg || e.pcs ? 'happy' : '');
        } else {
          if (!e.kg && !e.pcs && !e.left) mapNote('lot', tr`🚐 ${MARKET.worker} se vratio`, 'ok');
          else {
            mapNote('lot', tr`🚐 Prodano ${soldText(e.kg, e.pcs)} · +${formatMoney(e.money)}${e.left ? tr` · ostalo ${e.left}` : ''}`, 'ok');
            browserNote(tr`🚐 Kombi se vratio`, tr`Prodano ${soldText(e.kg, e.pcs)} · +${formatMoney(e.money)}`);
          }
        }
        break;
      case 'vanidle':
        mapNote('lot', tr`🚐 Kombi je prazan, danas ne vozi`);
        break;
      case 'open':
        ui.state.panel = e.panel;
        ui.state.selected = -1;
        ui.state.extracted = null; // a fresh bench shows no old seed result
        break;
      case 'found':
        ui.say(e.what === 'ladica u kući'
          ? tr`U ladici je vrećica sjemena: ${e.n}× ${name(e.crop)}!`
          : tr`${tr(e.what)[0].toUpperCase()}${tr(e.what).slice(1)}! ${e.n}× sjeme (${name(e.crop)}).`, 'happy');
        break;
      case 'foraged': {
        const f = forageById[e.what];
        const what = { wood: tr`${e.n} drva`, stone: tr`${e.n} kamena`, iron: tr`${e.n} željeza`, plastic: tr`${e.n} plastike`, hose: tr`${e.n} m crijeva`, sprinkler: tr`cijela prskalica` }[e.item] ?? `${e.n} kg`;
        ui.say(`${f.name[0].toUpperCase()}${f.name.slice(1)}! +${what}.`, 'happy');
        break;
      }
      case 'laid':
        if (e.n) mapNote('coop', `🥚 +${e.n} ${noun(e.n, 'jaje', 'jaja', 'jaja')}`, 'ok');
        if (e.hungry) ui.notify(tr`🐔 Gladnih kokoši: ${e.hungry}. Stavi plodove u hranilicu.`, 'err');
        break;
      case 'eggs':
        ui.say(tr`Jaja! +${e.n}`, 'happy');
        break;
      case 'fed':
        ui.say(tr`Hranilica: +${e.n} kg.`);
        break;
      case 'gigaccepted':
        ui.say(e.online ? tr`Idem doma raditi: ${e.title}.` : tr`Prihvaćeno. Idem doma za laptop.`);
        break;
      case 'onlinebuilt': {
        const c = channelById[e.channel];
        ui.say(tr`${c.name} je gotov! 🌐`, 'happy');
        ui.notify(e.channel === 'webshop'
          ? tr`🌐 Web shop farme je online. Narudžbe stižu ujutro i plaćaju ${Math.round(ONLINE.markup * 100)} % više; pakiraju se u kutiju na parkingu i nose na poštu u grad.`
          : tr`🌐 ${c.name} je gotov: online narudžbi će biti više.`, 'ok');
        break;
      }
      case 'onlineorder':
        ui.notify(tr`🌐 Online narudžba: ${e.who} želi ${e.kg} ${tr(goodById[e.crop].unit)} ${goodById[e.crop].gen}${cropById[e.crop] ? tr` ${stars(e.tier)} ili bolje` : ''}, poslati do ${dayNameGen(e.due)} · ${formatMoney(e.pay)}. Pakira se kod kutije na parkingu.`, 'info');
        browserNote(tr`🌐 Online narudžba`, `${tr(e.who)}: ${e.kg} ${tr(goodById[e.crop].unit)} ${goodById[e.crop].gen}`);
        break;
      case 'onlinemissed':
        ui.notify(tr`🌐 Online narudžba je propala: ${e.who} nije dobio ${e.kg} ${tr(goodById[e.crop].unit)} ${goodById[e.crop].gen}.${e.packed ? tr` Paket se vratio u škrinju.` : ''}`, 'err');
        break;
      case 'crows':
        if (e.chased) mapNote([23, 9], tr`🐕 ${e.name} je otjerao vrane s polja`, 'ok');
        else if (e.scarecrow) mapNote([23, 9], tr`🐦‍⬛ Vrane kruže, ali strašilo ih plaši`, 'ok');
        else {
          const tips = [state.decor.some((d) => d.kind === 'scarecrow') ? '' : tr` Strašilo ih drži podalje (Dostava → Uređenje ili radni stol).`, state.pet ? '' : tr` Pas bi ih tjerao (Dostava → Životinje).`].join('');
          ui.notify(tr`🐦‍⬛ Vrane su sletjele na ${e.n} ${plots(e.n)} i kljucaju! Otjeraj ih prije 9 h (samo im priđi), inače svaka ta biljka gubi 1★.${tips}`, 'err');
          mapNote(e.at[0], tr`🐦‍⬛ Vrane kljucaju!`, 'err');
        }
        break;
      case 'crowsfled':
        ui.say(e.left ? tr`Šu! Šu! Ima ih još ${e.left}.` : tr`Šu! Šu! Marš s moje kode... ovaj, zemlje.`, 'happy');
        mapNote(e.at, tr`🐦‍⬛ Odletjele!`, 'ok');
        break;
      case 'mice':
        if (e.caught) mapNote('chest', tr`🐈 ${e.name} je ulovila miša`, 'ok');
        else ui.notify(tr`🐭 Miševi su noćas u škrinji pojeli ${e.n} ${tr(goodById[e.crop].unit)} ${goodById[e.crop].gen ?? goodById[e.crop].name.toLowerCase()}.${state.pet ? '' : tr` Mačka bi ih ulovila (Dostava → Životinje).`}`, 'err');
        break;
      case 'plotbought':
        ui.say(tr`Nova parcela! Raščišćena za ${formatMoney(e.price)}.`, 'happy');
        renderer.note([e.x, e.y], tr`🌱 +1 parcela · −${formatMoney(e.price)}`, 'ok');
        break;
      case 'packerhired':
        mapNote('lot', tr`📦 ${ONLINE.packer.name} pakira u 6 h i puni štand kad se oslobodi mjesto`, 'ok');
        break;
      case 'packerfired':
        mapNote('lot', tr`📦 ${ONLINE.packer.name} više ne pakira`);
        break;
      case 'kataempty': mapNote('stand',tr`Škrinja je prazna ili je roba rezervirana.`); break;
      case 'staffload':
        if (e.kg || e.pcs) ui.notify((e.target === 'cargo' ? tr`Joža je utovario ` : tr`Kata je stavila na štand `) + soldText(e.kg, e.pcs), 'ok');
        break;
      case 'packerdone':
        mapNote('lot', tr`📦 ${ONLINE.packer.name} je spakirala ${e.n} ${noun(e.n, 'paket', 'paketa', 'paketa')} · −${formatMoney(e.wage)}`, 'ok');
        break;
      case 'packed':
        ui.say(tr`Spakirano za ${e.who}. 📦`, 'happy');
        break;
      case 'posted':
        mapNote('lot', tr`📮 Pošta: ${e.n} ${noun(e.n, 'paket', 'paketa', 'paketa')} · +${formatMoney(e.money)}`, 'ok');
        if (e.who === 'van') ui.notify(tr`📮 ${MARKET.worker} je predao ${e.n} ${noun(e.n, 'paket', 'paketa', 'paketa')} na pošti · +${formatMoney(e.money)}`, 'ok');
        else ui.say(tr`Paketi su poslani! +${formatMoney(e.money)}`, 'happy');
        break;
      case 'storyBreak':
        ui.say(tr`Prva smjena gotova. Drugu sutra pokrećeš u Porukama.`);
        save();
        break;
      case 'story':
        sound.play('notice');
        if (/^fair\d/.test(e.id)) {
          // too important to wait in the inbox: also on the map, with what the crate still needs
          const [fruit, food] = crateGap(state);
          const need = [fruit && tr`različitih plodova ★★★★★: ${fruit}`, food && tr`${FAIR.egg} jaja ili ${FAIR.honey} kg meda`].filter(Boolean).join(', ');
          const text = STORY.find((m) => m.id === e.id).text;
          ui.notify(tr`🏅 Djed Stipe: ${text}` + ' ' + (need ? tr`U sanduku još fali: ${need}.` : tr`Sanduk je pun, svaka čast!`), 'fair');
        }
        break;
      case 'gigstart':
        ui.say(tr`Kodiram… 💻`);
        break;
      case 'gigpause':
        ui.say(tr`Posao čeka, nastavit ću poslije.`);
        break;
      case 'gigdone':
        if (e.story) save();
        ui.say(tr`Gotovo! +${formatMoney(e.pay)}`, 'happy');
        mapNote('house', tr`💼 Plaćeno: +${formatMoney(e.pay)}`, 'ok');
        break;
      case 'composted':
        ui.say(tr`Kompost je gotov: vreća gnojiva ${stars(e.tier)}, ${e.doses} doza.${e.tier === 3 ? tr` S ovim plod može biti za sajam!` : ''}`, 'happy');
        break;
      case 'extracted':
        ui.say(`${e.n} ${noun(e.n, 'sjemenka', 'sjemenke', 'sjemenki')} (${name(e.crop)}).`, e.n >= 7 ? 'happy' : '');
        mapNote('farmer', tr`🌱 +${e.n} sjemena · ${name(e.crop)}`, 'ok');
        ui.state.extracted = { crop: e.crop, n: e.n, total: e.total, t: performance.now() };
        break;
      case 'jobstart':
        jobTally = e.kind === 'harvest' || e.kind === 'series' ? {} : null;
        gathered = 0;
        ui.say({
          chop: tr`Idem sjeći drva: ${e.total} ${trees(e.total)}, dok ima snage i mjesta u torbi.`,
          quarry: tr`Idem razbijati kamen, do ${e.total * QUARRY.stone} komada.`,
          harvest: e.pickups ? tr`Krećem u zajedničku berbu. Broj mjesta za obilazak: ${e.total}.` : undefined,
          plant: tr`Idem sijati: ${e.total} ${plots(e.total)}.`,
          water: tr`Idem zalijevati: ${e.total} ${plots(e.total)}.`,
          fertilize: tr`Idem gnojiti: ${e.total} ${plots(e.total)}.`,
          mulch: tr`Idem malčirati: ${e.total} ${plots(e.total)}.`,
          series: tr`Idem: berba, sadnja i zalijevanje, ${e.total} ${plots(e.total)}.`,
        }[e.kind] ?? tr`Idem u berbu: ${e.total} ${plots(e.total)} (trule čistim).`);
        break;
      case 'jobcancel':
        jobTally = null;
        ui.say(tr`Dobro, prekidam ${{ chop: tr`sječu`, quarry: tr`kamenolom`, plant: tr`sadnju`, harvest: tr`berbu`, water: tr`zalijevanje`, fertilize: tr`gnojenje`, mulch: tr`malčiranje`, series: tr`seriju` }[e.kind]}.`);
        break;
      case 'jobend': {
        const cleared = jobTally?.cleared ?? 0;
        const picked = e.done - cleared;
        const what = e.kind === 'chop' ? tr`Sječa: ${e.done} ${trees(e.done)} (+${gathered} drva)`
          : e.kind === 'quarry' ? tr`Kamenolom: +${gathered} kamena`
          : e.kind === 'series' ? tr`Serija na ${e.done} ${plots(e.done)}`
          : e.kind === 'harvest' && cleared ? tr`Ubrano ${picked}, očišćeno trulih ${cleared}`
            : `${{ plant: tr`Posađeno`, harvest: tr`Ubrano`, water: tr`Zaliveno`, fertilize: tr`Pognojeno`, mulch: tr`Malčirano` }[e.kind]} ${e.done}`;
        const tally = jobTally ? tallyText(jobTally) : '';
        const detail = tally ? ` (${tally})` : '';
        jobTally = null;
        if (e.reason && (e.kind === 'chop' || e.kind === 'quarry')) ui.say(`${farmerSays(e)} ${what}.`, e.reason === 'quarrydone' ? 'happy' : 'sad');
        else if (e.reason) ui.say(tr`${farmerSays(e)} ${what} od ${e.total}${detail}.`, 'sad');
        else ui.say(tr`Gotovo! ${what}${detail}.`, 'happy');
        break;
      }
      case 'clear':
        if (jobTally) jobTally.cleared = (jobTally.cleared ?? 0) + 1;
        break;
      case 'harvest':
        if (e.by === 'drone') break;
        if (jobTally) jobTally[e.tier] = (jobTally[e.tier] ?? 0) + e.kg;
        else ui.say(`${cropById[e.crop].name} ${stars(e.tier)}, ${TIER_NAMES[e.tier]}! ${e.kg} kg.`, e.tier >= 3 ? 'happy' : e.tier === 1 ? 'sad' : '');
        break;
      case 'sale':
        mapNote('stand', `🛒 ${e.qty} ${tr(goodById[e.crop].unit)} ${goodById[e.crop].name.toLowerCase()}${cropById[e.crop] || fishById[e.crop] ? ` ${stars(e.tier)}` : ''} · +${formatMoney(e.money)}`, 'ok');
        break;
      case 'nosale':
        mapNote('stand', tr`🛒 Kupac nije našao ništa`);
        break;
      case 'refill':
        ui.say(tr`Kanta je puna (${e.water}).`);
        break;
      case 'rot':
        ui.notify(tr`⚠️ ${cropById[e.crop].name} je istrunula na polju.`, 'err');
        break;
      case 'unlock':
        ui.notify(tr`📦 Novo u katalogu dostave: ${cropById[e.crop].name}.`, 'ok');
        break;
      case 'chopped':
        gathered += e.n;
        ui.say(tr`+${e.n} drva.`, 'happy');
        break;
      case 'quarried':
        gathered += e.n;
        ui.say(tr`+${e.n} kamena. Danas još ${e.left}.`, 'happy');
        break;
      case 'delivered':
        if (shopItemById[e.item]?.cosmetic) ui.notify(tr`🏡 Stiglo na kuću · ${shopItemById[e.item].name}`, "ok");
        else if (e.tool) ui.notify(tr`📦 Stigao je alat: ${shopItemById[e.item].name}.${e.item === 'axe' ? tr` Sjekira je alat 7: klik na stablo u šumi i farmer siječe drva dok ima snage.` : e.item === 'pickaxe' ? tr` Krampom se razbija kamen u kamenolomu na jugu.` : tr` Čekićem se grade bunar, kokošinjac i obnova kuće.`}`, 'ok');
        else if (e.item === 'hen') mapNote('coop', tr`🐔 Stiglo kokoši: ${e.n}`, 'ok');
        else mapNote('chest', e.item ? `📦 ${shopItemById[e.item].name} · ${e.n} ${tr(shopItemById[e.item].unit)}` : tr`📦 Sjeme: ${name(e.crop)} × ${e.n}`, 'ok');
        break;
      case 'buildstart':
        if (BUILDINGS[e.what]?.renovation) { ui.say(tr`Obnavljam kuću…`); break; }
        ui.say({ pump: tr`Montiram pumpu na bunar…`, coop: tr`Popravljam kokošinjac…` }[e.what] ?? tr`Plan je tu. Zidam bunar…`);
        break;
      case 'buildcancel':
        ui.say(tr`Gradnju ću dovršiti drugi put.`);
        break;
      case "sprint":
        ui.notify(tr`${e.name} dovršen!${e.reward ? tr` +${e.reward} zl` : ""}`, "ok");
        break;
      case 'built':
        if (BUILDINGS[e.what]?.renovation) { ui.notify(tr`🏡 Obnova gotova · ${BUILDINGS[e.what].name}`, 'ok'); break; }
        if (e.what === 'coop') {
          ui.say(tr`Kokošinjac je popravljen! Sad još trebaju kokoši.`, 'happy');
          ui.notify(tr`🐔 Kokošinjac je popravljen. Kokoši naruči na mobitelu (Dostava), jednu po jednu.`, 'ok');
        } else if (e.what === 'pump') {
          ui.say(tr`Pumpa je na bunaru! Sad trebam crijevo i prskalice.`, 'happy');
          ui.notify(tr`💧 Pumpa je montirana. Prskalice stavi na križanja parcela (10 m crijeva po prskalici).`, 'ok');
        } else {
          ui.say(tr`Bunar je sazidan! Voda je sad blizu.`, 'happy');
          ui.notify(tr`🪣 Bunar je sazidan. Za navodnjavanje trebaju pumpa, crijevo i prskalice (Dostava na mobitelu).`, 'ok');
        }
        break;
      case 'upgraded': {
        const u = UPGRADES[e.line];
        ui.say(tr`${u.name}, razina ${e.level}: ${u.text(e.value, e.level)}.`, 'happy');
        break;
      }
      case 'tankfilled':
        ui.say(tr`+${e.n} doza gnojiva u spremnik, sad ih je ${e.total}. Prskalice ga svako jutro razvode.`, 'happy');
        break;
      case 'fertigated':
        mapNote('pump', tr`🧪 Pognojeno ${e.n} ${plots(e.n)} · u spremniku ${e.left}`);
        break;
      case 'tankempty':
        warnOnce('tank', tr`🧪 Spremnik gnojiva kod pumpe je prazan, a ima nepognojenih parcela. Uzmi gnojivo u torbu i klikni pumpu kraj bunara.`);
        break;
      case 'droneshort':
        if (e.what === 'fert') warnOnce('dronefert', tr`🚁 Dron nema gnojiva: replant.py gnoji iz škrinje, a ondje ga više nema. Stavi gnojivo u škrinju.`);
        else warnOnce(`droneseeds:${e.crop}`, tr`🚁 Dron nema sjemena (${name(e.crop)}): parcela ostaje prazna. Naruči ga ili izvadi iz plodova.`);
        break;
      case 'replantswitch':
        mapNote('drone', e.on ? tr`🚁 Sadnja uključena` : tr`🚁 Sadnja isključena, samo berem`, 'ok');
        break;
      case 'sowplanswitch':
        mapNote('drone', e.on ? tr`🚁 Plan sadnje uključen` : tr`🚁 Plan sadnje isključen`, 'ok');
        break;
      case 'unloaded':
        mapNote('drone', tr`🚁 ${e.plots} ${plots(e.plots)} · ${e.kg} kg u škrinju`, 'ok');
        break;
      case 'droneleft':
        mapNote('drone', tr`🚁 Ostavio ${e.n} ${plots(e.n)} (bolje od ${stars(e.tier)})`);
        break;
      case 'craft': {
        const r = recipeById[e.recipe];
        const bld = Object.entries(BUILDINGS).find(([, b]) => b.plan === e.recipe);
        if (bld) {
          const [id, b] = bld;
          if (b.renovation) { ui.say(tr`Plan je spreman. Otvori kuću pa odaberi obnovu.`); break; }
          const cost = tr`${formatMoney(zl(adjusted(state, 'cost', b.price)))}, ${b.wood} drva, ${b.stone} kamena i ${adjusted(state, 'energy', b.energy)} ⚡`;
          ui.say(id === 'well' ? tr`Plan bunara je gotov! Za zidanje trebam ${cost}. Zida se na gradilištu kod kuće.`
            : tr`Plan je gotov! Za popravak kokošinjca trebam ${cost}.`, 'happy');
          ui.notify(tr`📐 ${r.name}: gradnja košta ${cost}. Klikni gradilište kad sve imaš (popis je i na radnom stolu).`, 'info');
        } else if (e.recipe === 'ads') {
          ui.notify(tr`📞 Na plakatu je tvoj broj. Uskoro očekuj prve narudžbe na štandu.`, 'ok');
        } else if (e.recipe === 'rod') {
          ui.say(tr`Pecaljka je gotova! Uzmi je (tipka 5) i klikni ribnjak.`, 'happy');
        } else if (e.recipe === 'sowplan') {
          ui.say(tr`plan-sadnje.py je spreman! Plan crtam na laptopu u kući.`, 'happy');
        } else ui.say(tr`Gotovo: ${r.name}!`, 'happy');
        break;
      }
      case 'placed':
        ui.say(tr`Prskalica postavljena. water.sh zalijeva svako jutro u 6 h.`, 'happy');
        break;
      case 'pickup':
        ui.say(tr`Prskalica i ${HOSE_PER_SPRINKLER} m crijeva su u torbi.`);
        break;
      case 'coffee':
        ui.say(tr`Ahh, kava. +${e.gain} ⚡`, 'happy');
        break;
      case 'eat':
        ui.say(tr`Njam. +${e.gain} ⚡`);
        break;
      case 'shop':
        mapNote('stand', e.open ? tr`🏪 Otvoreno` : tr`🏪 Zatvoreno za danas`);
        break;
      case 'tutorial':
        sound.play('notice');
        break;
      case 'tutorialdone':
        ui.notify(tr`🌱 Djed Stipe: ${TUTORIAL.morning}`, 'info');
        ui.say(tr`Rotkvice su zrele! Uzimam Ruke (1), pa s njima na štand.`, 'happy');
        break;
      case 'slept':
      case 'passout':
        nightReport(e, events.some(item => item.type === 'delivered'));
        break;
      default:
    }
  }
}

function nightReport(e, delivered) {
  const saved = save();
  if (ui.state.panel === 'house' && e.type === 'slept') {
    ui.state.night = { saved, delivered, ripened: e.summary.ripened };
  }
  closePanel();
  if (e.type === 'passout') ui.say(tr`Zzz… Ovo je bio predug dan.`, 'sad');
  else ui.say(tr`Dobro jutro! Novi dan na farmi.`, 'happy');
  const parts = [tr`🌙 Dan ${e.day}.`, saved ? tr`Igra je spremljena.` : tr`Spremanje nije uspjelo (browser ne dopušta).`];
  if (e.type === 'passout') parts.push(tr`San na nogama! Danas imaš pola energije.`);
  if (e.summary.ripened) {
    parts.push(tr`Preko noći sazrelo: ${e.summary.ripened}.`);
    browserNote(tr`🌾 Sazrelo je`, tr`Za berbu: ${e.summary.ripened}. Dan ${e.day}.`);
  }
  if (e.summary.rotted) parts.push(tr`Istrunulo: ${e.summary.rotted}.`);
  ui.notify(parts.join(' '), e.type === 'passout' ? 'err' : 'ok', '', e.summary);
}


function phoneTitle() {
  document.querySelector('.phone-title').textContent = tr`📱 Mobitel · ${state.farmer.name}`;
}

const levelSelect = document.getElementById('set-level');
function displayLevel() {
  const levels = Object.keys(DIFFICULTY);
  levelSelect.replaceChildren(...levels.map((id, i) => {
    const option = new Option(DIFFICULTY[id].label, id);
    option.disabled = i > levels.indexOf(state.difficulty);
    return option;
  }));
  levelSelect.value = state.difficulty;
  levelSelect.disabled = state.difficulty === levels[0];
}
levelSelect.onchange = () => {
  const id = levelSelect.value;
  if (window.confirm(tr`Prijeći na ${DIFFICULTY[id].label}? Povratak na težu razinu nije moguć. Novac na računu ostaje isti.`) &&
      lowerDifficulty(state, id)) {
    save();
    ui.notify(tr`Nova težina · ${DIFFICULTY[id].label}`, 'ok');
    refresh();
  }
  displayLevel();
};

function customize(fresh) {
  creating = fresh;
  document.getElementById('settings').hidden = true;
  editFarmer(state.farmer, fresh, (look, level) => {
    if (fresh) {
      state.difficulty = level;
      state.money = zl(DIFFICULTY[level].start);
      displayLevel();
    }
    Object.assign(state.farmer, look);
    creating = false;
    phoneTitle();
    if (fresh) intro();
    save();
    refresh();
  });
}

document.getElementById('edit-farmer').onclick = () => customize(false);

function intro() {
  ui.toggle('phone', false);
}

document.querySelector('#first-dismiss').onclick = () => {
  const told = state.tutorial?.fair;
  state.tutorial = null;
  if (!told) ui.notify(tr`🌱 Djed Stipe: ${TUTORIAL.goal}`, 'fair');
  save();
  refresh();
};

document.querySelector('#first-action').onclick = () => {
  const step = tutorialStep(state);
  if (!step || isPaused(state)) return;
  if (step.id === 'plant') {
    state.seed = HOUSE_SEEDS.crop;
    onTool('seed');
    return onJob('plant', state.seeds[state.seed] ? state.seed : null);
  }
  if (step.id === 'water') {
    onTool('can');
    return onJob('water');
  }
  if (step.id === 'order' || step.id === 'fair') {
    ui.state.panel = null;
    ui.toggle('phone', true);
    ui.state.phoneTab = step.id === 'fair' ? 'road' : 'shop';
    if (step.id === 'order') ui.state.shopFilter = 'seeds';
    refresh();
    return;
  }
  const target = tutorialTarget(state);
  if (!target) return;
  ui.state.panel = null;
  act((ev) => command(state, ...target, 'auto', ev));
};

// ------------------------------------------------------------------ actions

function act(fn) {
  const events = [];
  fn(events);
  checkRoadmap(state, events);
  report(events);
  renderer.notify(events, state, performance.now());
  refresh();
}

function closePanel() {
  ui.state.panel = null;
  refresh();
}

function onTool(tool) {
  if (tool === 'rod' && !state.upgrades.rod) {
    report([{ type: 'fail', reason: 'norod' }]);
    return;
  }
  if (tool === 'axe' && !state.upgrades.axe) {
    report([{ type: 'fail', reason: 'noaxe' }]);
    return;
  }
  if (tool === 'mulch' && !countWhere(state.bag, (id) => id === 'mulch')) {
    report([{ type: 'fail', reason: 'nomulch' }]);
    return;
  }
  ui.state.placing = false;
  state.tool = tool;
  refresh();
}

function onFertTier(tier) {
  act((ev) => setFertTier(state, tier, ev));
  state.tool = 'fert';
  refresh();
}

function onSeed(id) {
  state.seed = id;
  state.tool = 'seed';
  ui.state.placing = false;
  refresh();
}

// "Sortiraj": the thing there is most of first, by its name when amounts are equal
function onSort(which) {
  keepSelection(() => act((ev) => sortSlots(state, which, itemName, ev)));
}

// an item dragged with the mouse onto another slot
function onDrop(from, slot, to, target) {
  if (isPaused(state)) return;
  keepSelection(() => act((ev) => dropItem(state, from, slot, to, target, ev)));
}

// the item picked in the bag stays picked when sorting or dragging moves it to another slot
function keepSelection(fn) {
  const sel = ui.state.selected;
  const id = state.bag[sel]?.id;
  fn();
  if (sel >= 0 && state.bag[sel]?.id !== id) ui.state.selected = id ? state.bag.findIndex((it) => it?.id === id) : -1;
  refresh();
}

function onMove(from, slot, to) {
  const n = ui.state.moveN;
  if (to === 'coop') act((ev) => feedHens(state, slot, ev, n));
  else act((ev) => moveItem(state, from, slot, to === 'market' ? 'cargo' : to, ev, n));
}

// ---- the town market
function onRentStall() { act((ev) => rentStall(state, ev)); }
function onBuyVan() { act((ev) => buyVan(state, ev)); }
function onHire(hire) { act((ev) => hireWorker(state, hire, ev)); }
function onSendVan() { act((ev) => sendVan(state, ev)); }
function onComeBack() { act((ev) => comeBack(state, 'farmer', ev)); }
function onGoMarket() {
  act((ev) => goToMarket(state, ev));
  if (state.farmer.task?.type === 'town') ui.say(tr`Idem u grad na tržnicu!`);
}

// ---- selling online
function onBuildOnline(id) {
  if (ui.state.panel !== 'house') ui.state.panel = null;
  act((ev) => buildOnline(state, id, ev));
}
function onPack(id) { act((ev) => packOrder(state, id, ev)); }
function onGoPost() {
  act((ev) => goToPost(state, ev));
  if (state.farmer.task?.type === 'town') ui.say(tr`Nosim pakete na poštu!`);
}

// ---- settings, and time passing while the game is not on screen
// The texts are translated as the page loads, so a new language means a new page (pagehide saves the farm).
function switchLanguage(id) {
  if (id !== lang && storage.set(LANG_KEY, id)) window.location.reload();
}
const langSelect = document.getElementById('set-lang');
langSelect.append(...Object.entries(LANGUAGES).map(([id, name]) => new Option(name, id, id === lang, id === lang)));
langSelect.onchange = () => switchLanguage(langSelect.value);
// the toolbar order and keys are settings too
let keys = keymap(settings.keys);
const mute = document.getElementById('mute-audio');
function muteLabel() {
  mute.textContent = (settings.muted ? tr`Uključi zvuk` : tr`Isključi zvuk`) +
    (keys.mute ? ' (' + keys.mute.toUpperCase() + ')' : '');
  mute.setAttribute('aria-pressed', String(Boolean(settings.muted)));
}
function toggleMute() {
  onSetting('muted', !settings.muted);
  sound.mix();
  muteLabel();
}
mute.onclick = toggleMute;
muteLabel();
for (const channel of ['music', 'effects', 'ambient']) {
  const slider = document.getElementById('audio-' + channel);
  slider.value = Math.round(volume(settings, channel) * 100);
  slider.oninput = () => {
    onSetting(channel, Number(slider.value));
    sound.mix();
  };
}
function onLayout(layout) {
  keys = layout.keys;
  pauseLabel();
  muteLabel();
  onSetting('keys', layout.keys);
  onSetting('toolOrder', layout.order);
}
function onSetting(key, value) {
  settings[key] = value;
  storage.set(SETTINGS_KEY, JSON.stringify(settings));
  lastReal = Date.now();
}

let lastReal = Date.now();
function catchUp() {
  if (opening) return;
  if (isPaused(state) || editing()) { lastReal = Date.now(); return; }
  const now = Date.now();
  const gap = (now - lastReal) / 1000;
  lastReal = now;
  if (!settings.bgTime || gap < 0.5) return;
  const events = advance(state, Math.min(gap, 3 * 3600), []);
  const sales = events.filter((e) => e.type === 'sale');
  const quiet = new Set(['sale', 'harvest', 'sprinkle', 'water', 'refill', 'shop', 'plant', 'marketsale']);
  report(events.filter((e) => !quiet.has(e.type)));
  if (gap >= 60) {
    const earned = sales.reduce((a, e) => a + e.money, 0);
    ui.notify(tr`⏱ Dok igra nije bila na ekranu (${Math.round(gap / 60)} min): kupaca ${sales.length}, zarada ${formatMoney(earned)}.`, 'info');
  }
  refresh();
}

function onAcceptGig(id) {
  ui.state.panel = null;
  act((ev) => acceptGig(state, id, ev));
}

function onGoWork() {
  if (ui.state.panel !== 'house') ui.state.panel = null;
  act((ev) => goWork(state, ev));
}

function onEat(slot) {
  act((ev) => eat(state, slot, ev));
  if (!state.bag[slot]) ui.state.selected = -1;
}

function onCompost(slot) {
  act((ev) => makeCompost(state, slot, ev));
  if (!state.bag[slot]) ui.state.selected = -1;
}

function onExtract(slot) {
  act((ev) => extractSeeds(state, slot, ev));
  if (!state.bag[slot]) ui.state.selected = -1;
}

function onOrder(crop) {
  act((ev) => orderSeeds(state, crop, ev));
}

function onPlaceItem(id) {
  if (!countWhere(state.bag, (k) => k === id)) return;
  ui.state.placing = id;
  ui.state.panel = null;
  ui.state.bagOpen = false;
  ui.say(tr`Gdje da to stavim? Klikni travu. Esc kad završim.`);
  refresh();
}

function onRemoveMode() {
  ui.state.placing = ui.state.placing === 'remove' ? false : 'remove';
  ui.state.phoneOpen = false;
  if (ui.state.placing) ui.say(tr`Što da maknem? Klikni košnicu ili ukras. Esc kad završim.`);
  refresh();
}

function onFulfill(id) { act((ev) => fulfillRequest(state, id, ev)); }
function onSellBack(id) { act((ev) => sellBack(state, id, ev)); }
function onAdopt(kind) { act((ev) => adoptPet(state, kind, ev)); }
function onBuyPlot(field) { act((ev) => buyPlot(state, field, ev)); }
function onHirePacker(hire) { act((ev) => hirePacker(state, hire, ev)); }
function onRenamePet(name) { act((ev) => renamePet(state, name, ev)); }

function onPlace() {
  if (!countWhere(state.bag, (id) => id === 'sprinkler')) return;
  ui.state.placing = true;
  ui.state.panel = null;
  ui.say(tr`Gdje da je stavim? Klikni križanje parcela.`);
  refresh();
}

function onSleep() {
  act((ev) => sleep(state, ev));
}

function onCoffee() {
  act((ev) => coffee(state, ev));
}

function onCraft(id) {
  act((ev) => craft(state, id, ev));
}

function onJob(kind, crop = null) {
  if (state.farmer.job) {
    cancelJob();
    return;
  }
  ui.state.panel = null;
  ui.state.placing = false;
  act((ev) => startJob(state, kind, crop, ev));
}

function onToggleReplant() {
  act((ev) => toggleReplant(state, ev));
}

function onUpgrade(line) {
  act((ev) => upgrade(state, line, ev));
}

function onCancelOrder(k) {
  act((ev) => cancelOrder(state, k, ev));
}

function onOrderItem(id) {
  act((ev) => orderItem(state, id, ev));
}

function cancelJob() {
  const f = state.farmer;
  if (!f.job) {
    // Esc also stops a single piece of plot work; nothing is spent
    if (f.busy?.what === 'work') {
      f.busy = null;
      refresh();
    }
    return;
  }
  report([{ type: 'jobcancel', kind: f.job.kind, done: f.job.done }]);
  f.job = null;
  f.queue = [];
  f.path = f.path.slice(0, 1); // finish the step in progress
  f.task = null;
  if (f.busy?.what === 'work') f.busy = null; // drop the plot work in progress, nothing is spent
  refresh();
}

function onZoom(dir) {
  const z = dir > 0 ? renderer.zoomIn() : renderer.zoomOut();
  storage.set(ZOOM_KEY, String(z));
  refresh();
}

document.querySelector('#export-farm').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([serialize(state)], { type: 'application/json' }));
  link.download = tr`offline-opg-dan-${state.day}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

function importFarm(raw) {
  const next = readBackup(raw);
  if (!next) return window.alert(tr`Neispravna ili nepodržana kopija farme. Odaberi JSON iz igre Offline OPG od verzije spremanja 15.`);
  const preview = [next.farmer.name, tr`Dan ${next.day}`, DIFFICULTY[next.difficulty].label].join(' · ');
  if (!window.confirm(tr`${preview}\nZamijeniti trenutnu farmu? Sačuvat će se samo posljednja farma prije uvoza.`)) return;
  if (!replaceFarm(storage, state, next)) return window.alert(tr`Spremanje nije uspjelo. Trenutna farma ostaje aktivna.`);
  state = next; // pagehide saves again during reload
  window.location.reload();
}

const farmFile = document.querySelector('#farm-file');
document.querySelector('#import-farm').onclick = () => farmFile.click();
farmFile.onchange = async () => {
  const file = farmFile.files[0];
  farmFile.value = '';
  if (!file) return;
  let raw;
  try { raw = await file.text(); }
  catch { return window.alert(tr`Datoteka se ne može pročitati.`); }
  importFarm(raw);
};
const restoreFarm = document.querySelector('#restore-farm');
restoreFarm.hidden = !storage.get(PREVIOUS_KEY);
restoreFarm.onclick = () => importFarm(storage.get(PREVIOUS_KEY));

function onReset() {
  if (!window.confirm(tr`Obrisati farmu i krenuti ispočetka?`)) return;
  storage.remove(SAVE_KEY);
  OLDER_KEYS.forEach((k) => storage.remove(k));
  state = createState(Date.now() % 2147483646 + 1);
  Object.assign(ui.state, { panel: null, selected: -1, placing: false });
  ui.clear();
  customize(true);
  refresh();
}

// ------------------------------------------------------------------ input

const fishing = () => state.farmer.busy?.what === 'fish';

// Dragging over the field with a tool marks plots; on release the farmer works them in order.
let drag = null; // { kind, last: [x, y], tiles, moved }
let swallowClick = false; // the click that ends a drag is not a click on a plot
let dragCancelled = false; // Esc or leaving the map dropped a drag: its release is not a click either
// Shift while dragging with the hands: the whole series instead of just the harvest
const dragJob = (d, e) => (d.kind === 'harvest' && e.shiftKey ? 'series' : d.kind);
function endDrag(cancel = false) {
  if (cancel && drag?.moved) dragCancelled = true;
  drag = null;
  renderer.setDragTiles(null);
}
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || ui.state.placing || state.market.trips.farmer) return;
  const kind = TOOL_JOB[state.tool];
  const t = renderer.tileFromClient(e.clientX, e.clientY);
  if (!kind || !t || !isPlotTile(t[0], t[1])) return;
  drag = { kind, last: t, tiles: [t], moved: false };
});
window.addEventListener('mouseup', (e) => {
  if (dragCancelled) {
    dragCancelled = false;
    swallowClick = e.target === canvas;
    return;
  }
  if (!drag) return;
  const d = drag;
  endDrag();
  if (!d.moved) return; // a plain click: the click handler does it
  swallowClick = e.target === canvas;
  ui.state.panel = null;
  act((ev) => startJobOn(state, dragJob(d, e), d.tiles, ev));
});

canvas.addEventListener('click', (e) => {
  if (isPaused(state)) return;
  if (swallowClick) {
    swallowClick = false;
    return;
  }
  const c = renderer.cornerFromClient(e.clientX, e.clientY);
  const placing = ui.state.placing;
  if (placing && placing !== true) {
    // hives and decorations go down right where you click; you can keep placing
    const t = renderer.tileFromClient(e.clientX, e.clientY);
    if (!t) return;
    if (placing === 'remove') act((ev) => removeItem(state, t[0], t[1], ev));
    else {
      act((ev) => placeItem(state, t[0], t[1], placing, ev));
      if (!countWhere(state.bag, (id) => id === placing)) ui.state.placing = false;
    }
    refresh();
    return;
  }
  if (!placing && kataAt(state,renderer.tileFromClient(e.clientX,e.clientY))) {
    ui.state.panel='stand'; refresh(); return;
  }
  if (state.pet && renderer.petHit(e.clientX, e.clientY)) {
    act((ev) => clickPet(state, ev));
    return;
  }
  if (!placing && droneAt(state, renderer.tileFromClient(e.clientX, e.clientY))) {
    act((ev) => toggleReplant(state, ev));
    return;
  }
  if (ui.state.placing) {
    // sprinklers go on the crossing of four plots
    ui.state.placing = false;
    ui.state.panel = null;
    act((ev) => command(state, c.x, c.y, 'place', ev));
    return;
  }
  if (c.near && sprinklerAt(state, c.x, c.y) >= 0) {
    ui.state.panel = null;
    act((ev) => command(state, c.x, c.y, 'pickup', ev));
    return;
  }
  const t = renderer.tileFromClient(e.clientX, e.clientY);
  if (!t) return;
  ui.state.panel = null;
  act((ev) => command(state, t[0], t[1], 'auto', ev));
});

canvas.addEventListener('mousemove', (e) => {
  hoverPoint = [e.clientX,e.clientY];
  hoverTile = renderer.tileFromClient(...hoverPoint);
  if (drag && hoverTile && (hoverTile[0] !== drag.last[0] || hoverTile[1] !== drag.last[1])) {
    drag.tiles.push(...tilesBetween(drag.last, hoverTile).slice(1));
    drag.last = hoverTile;
    drag.moved = true;
  }
  if (drag?.moved) renderer.setDragTiles(dragTargets(state, dragJob(drag, e), drag.tiles));
  hoverCorner = renderer.cornerFromClient(e.clientX, e.clientY);
  renderer.setHover(hoverTile);
  renderer.setCorner(hoverCorner);
});
canvas.addEventListener('mouseleave', () => {
  endDrag(true);
  hoverPoint = null;
  hoverTile = null;
  hoverCorner = null;
  renderer.setHover(null);
  renderer.setCorner(null);
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  onZoom(e.deltaY < 0 ? 1 : -1);
}, { passive: false });

const pauseButton = document.getElementById('pause-btn');
const pauseScreen = document.getElementById('pause-screen');
const resume = document.getElementById('resume');
function pauseLabel() {
  const paused = isPaused(state);
  const label = paused ? tr`Nastavi` : tr`Pauza`;
  pauseButton.textContent = paused ? '▶' : '⏸';
  const shortcuts = keys.pause ? [keyLabel(keys.pause)] : [];
  if (keys.pause !== 'Pause' && actionFor(keys, 'Pause') === 'pause') shortcuts.push('Pause');
  pauseButton.title = label + (shortcuts.length ? ' (' + shortcuts.join(' / ') + ')' : '');
  pauseButton.setAttribute('aria-label', label);
  pauseButton.setAttribute('aria-pressed', String(paused));
}
function togglePause() {
  held.clear();
  if (opening || editing() || creating || state.roadmap.pending) return;
  const paused = !isPaused(state);
  setPaused(state, paused);
  lastReal = Date.now();
  lastFrame = performance.now();
  sound.hide(document.hidden || paused);
  endDrag(true);
  ui.closeAll();
  document.getElementById('settings').hidden = true;
  document.body.classList.toggle('paused', paused);
  pauseScreen.hidden = !paused;
  for (const node of document.querySelectorAll('#world,.toolbar,#first-day,#hud-trip,#zoom-in,#zoom-out,.job-menu'))
    node.inert = paused;
  pauseLabel();
  refresh();
  (paused ? resume : pauseButton).focus();
}
pauseLabel();
pauseButton.onclick = resume.onclick = togglePause;
document.getElementById('pause-settings').onclick = e => {
  e.stopPropagation();
  document.getElementById('settings-btn').click();
};
document.getElementById('pause-guide').onclick = () => ui.openGuide('pause');
document.getElementById('pause-desk').onclick = () => {
  ui.state.panel = 'workbench';
  refresh();
};

// The remote bench and the inventory are for inspection only. Keep tabs,
// filters and item selection usable without issuing commands to the farmer.
const pauseActions = '#desk-detail button,#bag-sort,#bag-info button,#phone-shop :is(.catalog-row,.row) button,#phone-shop > button,#phone-story button,#phone-road button,#phone-gigs button,#phone-orders button,#tracked-plan button';
document.addEventListener('click', e => {
  if (isPaused(state) && e.target.closest(pauseActions)) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}, true);

// Walking with the keys: the held keys, by their place on the keyboard so Shift or Caps Lock cannot leave one stuck.
const held = new Map(); // e.code → [dx, dy]
const WALK = { 'walk:up': [0, -1], 'walk:left': [-1, 0], 'walk:down': [0, 1], 'walk:right': [1, 0] };
let walking = false; // the keys lead the farmer
let stopping = false; // let go: he is finishing his step
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => held.clear());
function steer(events) {
  if (held.size && (ui.state.night || document.querySelector('dialog[open]'))) held.clear();
  if (!held.size) {
    stopping = walking || (stopping && state.farmer.path.length === 1 && !state.farmer.task);
    if (walking) walk(state, 0, 0, events);
    walking = false;
    return;
  }
  const sum = (i) => Math.sign([...held.values()].reduce((n, v) => n + v[i], 0));
  const moved = walk(state, sum(0), sum(1), events).ok;
  walking = true;
  if (moved) ui.state.panel = null; // he walks away from the building
}

window.addEventListener('keydown', (e) => {
  if (opening) return;
  if (actionFor(keys, e.key) === 'mute' && !e.ctrlKey && !e.metaKey && !e.altKey &&
      (!e.target.matches?.('input:not([type=range]):not([type=checkbox]),textarea,[contenteditable]'))) {
    if (!e.repeat) toggleMute();
    e.preventDefault();
    return;
  }
  if (ui.state.phoneOpen && ui.state.phoneTab !== 'home' && !document.querySelector('dialog[open]') &&
      (e.key === 'Escape' || (e.key === 'Backspace' && !e.target.matches?.('input,textarea')))) {
    e.preventDefault();
    ui.phoneBack();
    return;
  }
  if (isPaused(state) && e.key === 'Escape' && !document.querySelector('dialog[open]')) {
    document.getElementById('settings').hidden = true;
    ui.closeAll();
    refresh();
    return;
  }
  if (document.querySelector("dialog[open]")) return;
  if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
  // the player's own keys (settings → Alatna traka i tipke)
  const action = actionFor(keys, e.key);
  if (action === 'pause') {
    e.preventDefault();
    if (!e.repeat) togglePause();
    return;
  }
  if (isPaused(state)) {
    if (action === 'bag') ui.toggle('bag');
    else if (action === 'phone') ui.toggle('phone');
    return;
  }
  if (Object.hasOwn(WALK, action ?? '')) {
    if (e.target.matches?.('select,textarea')) return;
    e.preventDefault(); // the arrows would scroll the page around the game
    held.set(e.code, WALK[action]);
  } else if (action?.startsWith('tool:')) onTool(action.slice(5));
  else if (action?.startsWith('job:')) onJob(action.slice(4));
  else if (action === 'bag') ui.toggle('bag');
  else if (action === 'phone') ui.toggle('phone');
  else if (action === 'zoomIn') onZoom(1);
  else if (action === 'zoomOut') onZoom(-1);
  else if (e.key === 'Escape') {
    endDrag(true);
    if (fishing()) act((ev) => stopFishing(state, ev));
    cancelJob();
    ui.state.placing = false;
    ui.closeAll();
    refresh();
  }
});

window.addEventListener('resize', () => {
  renderer.resize();
  // Resizing clears the canvas. A paused game has no drawing loop to refill it.
  if (isPaused(state)) renderer.draw(state, lastFrame, { environment: settings.environment });
});

// ------------------------------------------------------------------ loop

let lastFrame = performance.now();
let lastUi = 0;

let phoneWasOpen = false;
const hintCard = document.getElementById('sprint-hint');
const hintGo = document.getElementById('hint-go');
let shownHint;
function dismissHint() {
  shownHint = null;
  hintCard.hidden = true;
}
document.getElementById('hint-close').onclick = dismissHint;
hintGo.onclick = () => {
  if (!shownHint || isPaused(state) || nextHintKey(state) !== shownHint.key) return;
  const step = hintStep(state,shownHint.key);
  dismissHint();
  if (step.topic) return ui.openGuide(step.topic);
  if (step.tab) {
    ui.state.phoneOpen = true;
    ui.state.phoneTab = step.tab;
    ui.state.shopFilter = 'all';
    return refresh();
  }
  if (step.plan) ui.selectPlan(step.plan);
  const target = step.plan ? {x:3,y:8} : {
    market:LOT, stand:STAND, coop:COOP_AREA, house:{x:HOUSE_DOOR[0],y:HOUSE_DOOR[1]-1}
  }[step.target];
  act(ev => command(state,target.x,target.y,'auto',ev));
};

function updateHint() {
  if (shownHint && (shownHint.farm !== state || shownHint.day !== state.day || state.roadmap.tasks[shownHint.key])) dismissHint();
  if (state.tutorial || creating || editing() || isPaused(state) || document.hidden || state.roadmap.pending ||
      ui.state.night || ui.state.panel || ui.state.phoneOpen || ui.state.bagOpen || document.querySelector('dialog[open]')) {
    hintCard.hidden = true;
    return;
  }
  if (!shownHint) {
    const f = state.farmer;
    if (f.busy || f.task || f.job || f.path.length || state.market.trips.farmer) return;
    const key = takeHint(state);
    if (!key) return;
    shownHint = {farm:state,day:state.day,key};
    ui.notify('💡 ' + hintMessage(state,hintStep(state,key),formatMoney), 'info');
    save();
  }
  const step = hintStep(state,shownHint.key);
  const text = hintMessage(state,step,formatMoney);
  const body = hintCard.querySelector('p');
  if (body.textContent !== text) body.textContent = text;
  if (hintGo.textContent !== step.button) hintGo.textContent = step.button;
  hintCard.hidden = false;
}

function refresh() {
  if (ui.state.phoneOpen && !phoneWasOpen) sound.play('phone');
  phoneWasOpen = ui.state.phoneOpen;
  if (state.tutorial && ui.state.phoneOpen && ui.state.phoneTab === 'road') state.tutorial.fair = true;
  updateHint();
  // The camera can move underneath a stationary pointer.
  if (hoverPoint) {
    hoverTile = renderer.tileFromClient(...hoverPoint);
    hoverCorner = renderer.cornerFromClient(...hoverPoint);
    renderer.setHover(hoverTile);
    renderer.setCorner(hoverCorner);
  }
  ui.update(state, hoverTile, { canIn: renderer.canZoom(1), canOut: renderer.canZoom(-1) }, hoverCorner);
}

let idle = idleSession();
let scrolling = false;
let pocketUntil = 0;
function interruptScroll() {
  if (scrolling) pocketUntil = performance.now() + IDLE.pocketMs;
  scrolling = false;
  idle = idleSession();
  ui.dismissPost();
}
for (const event of ['pointerdown', 'keydown', 'click']) window.addEventListener(event, interruptScroll, true);
document.addEventListener('visibilitychange', interruptScroll);

function phonePose(now, elapsed) {
  if (document.hidden || settings.scroll === false || document.querySelector('dialog[open]') || elapsed > 1.5) {
    interruptScroll();
    return;
  }
  const result = scrollPhone(state, idle, elapsed, ui.canPost());
  if (scrolling && !result.scrolling) ui.dismissPost();
  scrolling = Boolean(result.scrolling);
  if (result.post) ui.say(result.post, 'idle-post');
  if (result.offer) ui.notify(tr`📱 Na UpWerku · ${tr(result.offer.title).split(" · ").at(-1)} · Mobitel → UpWerk`, "ok");
  if (scrolling) return 'scroll';
  const f = state.farmer;
  if (now < pocketUntil && !f.busy && !f.path.length && !f.job && !f.task) return 'pocket';
}

// The fair is a cutscene. Saves always keep the farmer safely at the house.
let journey;
function fairFrame(now, dt) {
  const dialog = document.getElementById('road-dialog');
  if (!journey) {
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
    dialog.classList.add('travelling');
    dialog.dataset.fair = 'true';
    dialog.oncancel = e => e.preventDefault();
    dialog.showModal();
    journey = { elapsed: 0, returning: false };
    save();
  }
  if (journey.scene) return;
  journey.elapsed += dt * 1000;
  const progress = Math.min(1, journey.elapsed / FAIR.travelMs);
  // From the front door down to the path, east to the road and south to town.
  const distance = (journey.returning ? 1 - progress : progress) * 58;
  const x = 8 + Math.min(35, Math.max(0, distance - 3));
  const y = 9 + Math.min(3, distance) + Math.max(0, distance - 38);
  const horizontal = distance > 3 && distance < 38;
  const dir = journey.returning ? (horizontal ? 'left' : 'up') : (horizontal ? 'right' : 'down');
  const farmer = { ...state.farmer, x, y, dir, path: [[x, y]] };
  renderer.draw({ ...state, farmer }, now, { environment: settings.environment });
  if (progress < 1) return;
  if (!journey.returning) {
    journey.scene = true;
    sound.play('fair');
    showFair(state, () => {
      dialog.replaceChildren();
      dialog.classList.add('travelling');
      journey = { elapsed: 0, returning: true };
    });
  } else {
    journey = null;
    state.roadmap.pending = false;
    delete dialog.dataset.fair;
    dialog.classList.remove('travelling');
    dialog.oncancel = null;
    dialog.close();
    save();
    refresh();
  }
}

function frame(now) {
  if (opening) return;
  // time only runs while the tab is visible; long gaps (sleeping laptop) are capped
  const elapsed = Math.max(0, (now - lastFrame) / 1000);
  const dt = Math.min(0.1, elapsed);
  lastFrame = now;
  if (!document.hidden && Date.now() - lastReal > 1500) catchUp();
  lastReal = Date.now();
  if (isPaused(state) || editing()) { requestAnimationFrame(frame); return; }
  sound.update(state, Boolean(journey?.scene));
  if (state.roadmap.pending) {
    if (!document.hidden) fairFrame(now, dt);
    requestAnimationFrame(frame);
    return;
  }
  if (!document.hidden && dt > 0) {
    const events = [];
    steer(events);
    events.push(...liveFrame(state, dt, elapsed));
    if (events.length) {
      report(events);
      renderer.notify(events, state, now);
    }
  }
  renderer.draw(state, now, { environment: settings.environment, placing: ui.state.placing, steering: walking || stopping, sleeping: Boolean(ui.state.night), idlePose: phonePose(now, elapsed) });
  const head = renderer.worldToCanvas(state.farmer.x * 32 + 16, state.farmer.y * 32 - 4);
  ui.placeBubble(head.x, head.y, now);
  if (now - lastUi > 120) {
    lastUi = now;
    clearSolvedNotes();
    refresh();
  }
  requestAnimationFrame(frame);
}

// quiet autosave so closing the tab never loses much; sleeping is the "real" save
setInterval(save, 30_000);
document.addEventListener('visibilitychange', () => {
  sound.hide(document.hidden || isPaused(state));
  if (document.hidden) save();
  else catchUp();
  lastFrame = performance.now();
});
setInterval(() => { if (document.hidden) catchUp(); }, 5000);
window.addEventListener('pagehide', save);

let closeOpening;
function enterFarm(fresh) {
  if (fresh && loaded.restored) {
    if (!confirm(tr`Pokrenuti novu igru? Stara farma ostat će kao prethodna kopija.`)) return;
    if (!storage.set(PREVIOUS_KEY,serialize(state))) return alert(tr`Kopija nije spremljena.`);
    restoreFarm.hidden = false;
    state = createState(Date.now() % 2147483646 + 1);
  }
  closeOpening?.();
  opening = false;
  lastReal = Date.now();
  lastFrame = performance.now();
  if (fresh) customize(true);
  else resumeFarm();
  // embedded pages (itch.io) may not store anything when the browser blocks third-party data
  if (!storage.set(SETTINGS_KEY, JSON.stringify(settings))) {
    ui.notify(tr`💾 Preglednik ovdje ne dopušta spremanje. Dopusti kolačiće za ovu stranicu ili prije izlaska preuzmi farmu: Postavke → Preuzmi JSON.`, 'err');
  }
  phoneTitle();
  displayLevel();
  refresh();
  renderer.draw(state, performance.now(), { environment: settings.environment });
  requestAnimationFrame(frame);
}

function resumeFarm() {
  if (loaded.migrated) ui.notify(tr`Roadmap je preuzeo poznate ciljeve bez retroaktivnih nagrada. Sajam je na dan ${state.roadmap.fairDay}.`, "info");
  if (loaded.restored) ui.notify(tr`👋 Dan ${state.day}: farma je tu gdje je i bila.`, 'info');

  if (state.posterNotice) {
    ui.notify(tr`📞 Za nove narudžbe na štandu izradi Reklame i plakate na radnom stolu. Postojeće narudžbe vrijede do roka.`, 'info');
    state.posterNotice = false;
    save();
  }
}
ui.setSettings(settings);
ui.setLayout({ order: toolOrder(settings.toolOrder), keys });
displayLevel();
document.getElementById('main-menu').onclick = () => {
  togglePause();
  if (save()) location.assign(location.pathname);
  else { togglePause(); alert(tr`Spremanje nije uspjelo.`); }
};
if (opening) {
  closeOpening = launch(loaded.restored ? state : null, settings.introSeen, sound,
    () => onSetting('introSeen', true), enterFarm, switchLanguage);
} else enterFarm(!loaded.restored);

// for poking around in the browser console: devFarm.state, devFarm.redraw(), devFarm.skip(30)
window.devFarm = {
  get state() { return state; },
  ui: ui.state,
  renderer,
  itemName,
  say: (t) => ui.say(t),
  // fast-forward the game by `seconds` of real time (1 s = 2 game minutes), with messages
  skip(seconds) {
    if (opening) enterFarm(!loaded.restored);
    interruptScroll();
    // Explicit console fast-forward also starts a fresh farm using the displayed choices.
    if (creating) document.getElementById('farmer-form').requestSubmit();
    if (!editing() && !isPaused(state)) act((ev) => advance(state, seconds, ev));
  },
  redraw() { refresh(); renderer.draw(state, performance.now(), { environment: settings.environment }); },
};

document.getElementById('playlog').onclick = () => showLog(state);
document.getElementById('phone-road').onclick = e => {
  const crop = e.target.dataset.crop;
  if (crop) act(events => exhibit(state, crop, events));
};
