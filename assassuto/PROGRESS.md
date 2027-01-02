# Napredak projekta Project Fourfold

Ovaj dokument bilježi završeni posao, provedene provjere, poznata ograničenja i sljedeće korake. Novi rad treba dodavati kronološki, bez brisanja važnih ranijih odluka.

## Trenutno stanje

Kamp tijekom Sky Triala ostaje miran i pri niskom preletu (#169). Nakon posljednjeg prstena odleti do svetišta prije slijetanja za novi pokušaj. U slobodnom letu neprijatelji ne primjećuju jahača na visini od barem 6 m iznad njih.

Nakon promjene ponašanja neprijatelja (#168) nepomični strijelac s 35 m dobio je bez štete 26 od 200 borbi, prije 166. U pokretu je i dalje mogao pobijediti sve četiri vrste meta.

Sky Trial je provjeren i nakon neuspjeha i ponovnog prolaska (#167). Novi pokušaj počinje s 90 sekundi, a drugi uspjeh čuva bolje vrijeme i ne ponavlja nagradu.

Ako igrač proleti kroz sljedeći prsten s krive strane, prsten nakratko postane narančast i strelice kroz otvor pokažu ispravan smjer (#166).

U Sky Trialu zlatna strelica uz rub zaslona vodi do sljedećeg prstena kad se on nalazi izvan kadra (#165).

Igrač ima luk kao četvrto oružje (tipka 4), a premaz elementa radi i na strijelama (#164). Nakon prekida treba ponovno pritisnuti tipke za napinjanje i ciljanje. Provjera je obuhvatila sve četiri regije.

U Sky Trialu (#162) prvi prsten sada prihvaća izravan let od svetišta u Galecrestu sa svih mjesta na kojima se kušnja može pokrenuti.

Svaka klasa sada ima svoj vizualni znak za pasiv (#146). Efekt ovisi o klasi odabranoj pri izradi lika, čak i kad igrač na svetištu nauči drugi element.

Kamera pri kretanju i završnim udarcima sada provjerava čvrste prepreke u blizini lika (#145).

Lik napreduje kroz deset razina. Šake, mač i koplje zasebno dobivaju po tri stupnja vještine (#144). Razina i XP vide se uz zdravlje, a tipka H prikazuje napredak oružja.

U fazi 7 dodani su zvukovi borbe, kretanja, sposobnosti i izbornika te ambijent za svaku od četiri regije (#142). Zvuk kreće nakon prvog klika.

Nakon kreatora nova igra počinje igrivim sjećanjem na trening uz Echoa (#143). U fazi 6 dovršena su pravila povjerenja za Emberfoxa i spremanje napretka (#16). Nakon susreta u Emberreachu (#17) i stjecanja razine Bonded, tipka B poziva ili otpušta Emberfoxa u bilo kojoj regiji (#18). Svaka regija sada ima svoje stvorenje. N mijenja odabranog pratitelja (#140). Dunemane se otključava na svetištu i poziva tipkom M (#141).

Faze 1–5 od 8 su gotove, uz proširenje borbe (kombinacije, parry po tajmingu, bacanje koplja, mobilnost, element na oružju, razine vještina) i razradu elementalnih vještina (lebdenje, Gale Rush, elementalna izmicanja, zaleđivanje, eksplozije, kameni šiljci, koplje bumerang, spajanje elemenata). Igra ima glavni izbornik, kreator lika u 6 koraka s 3D previewom, intro cinematic, kretanje u četiri regije, verzionirano spremanje i borbu. Borba obuhvaća combo napade, izmicanje, blok i parry s counterom, lock-on, finisher, mač, koplje i borbu bez oružja. Faza 4 je dodala četiri elementalne sposobnosti, Archera i Brutea uz Raidere u kampu, shrineove (attune, odmor, putovanje među regijama) i 3 waystonea po regiji. Oba lika i Raider su Tripo modeli. U Emberreachu je prvi mini-boss Bandit Chief. On, Archer i Brute koriste Raiderov model. Greenhood Bandit sada ima Leonov model sa sedam Mixamo animacija. U fazi 5 Echo prati igrača, istražuje okolinu, reagira na događaje i štiti igrača sposobnostima Spirit Ward i Guardian’s Embrace. Ostalo je 275 Tripo kredita, a vlasnik ih zasad čuva. Jahanje je provjereno na oba modela lika.

## Napravljeno 20. studenoga 2026.

### Plan i odluke

- Vlasnik je poslao GDD (Project Fourfold v1.0). Dogovoreno je da igra ide u mapu `assassuto/` i da se vertical slice radi u 8 faza. Nakon faze 1 stajemo radi pregleda izgleda i osjećaja igre.
- **Modeli idu kroz Tripo, ne Quaternius** (odluka vlasnika). Asseti se generiraju preko Tripo API-ja s ključem u `.env`, a ručni rad u Tripo Studiju ostaje kao alternativa.
- Tripo API v3 je provjeren u službenoj dokumentaciji (developers.tripo3d.ai). Endpointi su po operaciji (`/generation/text-to-model`, `/animations/rig`, `/animations/retarget`, `/tasks/{id}`), URL-ovi rezultata brzo istječu, a retarget prima do 5 animacija po pozivu.
- Rig `v1.0-20240301` za biped likove: 90+ preset animacija naspram samo 11 kod `v3.0`. Combat animacije koje ni tamo ne postoje radit će se u kodu na istom kosturu.

### Faza 1: kostur igre i asset pipeline

- Vite + TypeScript (strict) + Three.js projekt s Vitestom i Playwrightom.
- Jezgra: petlja s fiksnim korakom od 60 Hz i interpolacijom prikaza, tipizirani EventBus, `Time` s timeScaleom.
- Ulaz preko akcija (rebind je samo promjena konfiguracije), pointer lock, edge-triggered pritisci koji se ne gube između koraka.
- `CharacterMotor`: ubrzanje i kočenje, gravitacija, skok s bufferom (0,15 s) i coyote time-om (0,12 s), cilindrični collideri sa slide-om, ograničenje strmine, granica svijeta.
- Četiri regije iz konfiguracije: heightfield (simplex fbm, grebeni, zaravan oko spawna, planinski obod), vertex-color teren, voda, instancirani propsi (hrast, bor, breza, stijena, bazaltni šiljak, kristal, stup, lebdeći otok), trava na vjetru, placeholder shrine sa svjetlećim kristalom elementa.
- Izgled: vlastito anime gradijent nebo s oblacima i IBL-om, toon materijali s rim svjetlom, low-contrast ramp za vegetaciju (bez crnih stražnjih strana), magla, bloom, sjene koje prate igrača.
- Kamera iza ramena: orbit mišem, zoom, kolizija s terenom, FOV boost pri sprintu.
- `PlaceholderHumanoid` (anime proporcije, šal i pojas u boji elementa, mač na leđima) s proceduralnim idle/hod/trk/sprint/skok/pad/doskok animacijama. `GltfCharacter` za Tripo modele (crossfade i usklađivanje brzine koraka).
- Tripo pipeline: `assets-src/manifest.json` (21 asset po fazama, zajednički stilski sufiks, negative prompt), `tools/tripo/client.ts`, `generate.ts` (dry-run s procjenom kredita, nastavak bez dvostrukog plaćanja, mapiranje clipova), `prompts.ts` (TRIPO-PROMPTS.md), `tools/assets/optimize.ts` (WebP teksture ≤1024, meshopt, runtime manifest).
- Naslovni ekran (privremen do faze 2) i HUD (stamina, banner regije, pomoć, debug, pauza).

### Prvi Tripo model (`player_feminine`)

- Vlasnik je uplatio 1000 API kredita. Stanje prije generiranja: 970 kredita (+30 zamrznutih od ranijeg zadatka), poslije: 790.
- Prema izvještajima zadataka: model 30, rig 25, retarget 5 animacija u jednom pozivu. Ukupan pad stanja je 180 kredita (uključujući ranije zamrznutih 30), što je više od procjene od ~105. Procjene u `--dry-run` zato treba shvatiti kao donju granicu.
- Rezultat: anime avanturistica u bijelom kaputu s kapuljačom, duga tamna kosa, 41 kost (Root, Hip, Pelvis, L_Thigh…). Clipovi su točno imenovani (`idle`, `walk`, `run`, `jump`, `fall`), pa mapiranje ide po imenu.
- Optimizacija: 9,9 MB → 0,66 MB model + 0,24 MB animacije.
- Ispravak: Tripo izvozi modele okrenute prema +X, a igra očekuje +Z. Zato je u manifestu dodan `defaults.yawOffset = -π/2` za sve Tripo modele.

### Faza 2: izbornik, kreator lika, Echo, save (20. studenoga 2026.)

- Vlasnik je odobrio fazu 2. Krediti se nisu trošili (790 ostaje), a pitanje o daljnjem generiranju je još otvoreno.
- **Save sustav** (`src/save/`): `SaveData` v1 sadrži sve iz GDD 14 (lik, Echo, tutorial, pozicija, progresija, oprema i oružja, stvorenja i bond, mount, cooldowni, otkrića, zastavice). Sekcije za kasnije faze već postoje pa se format samo nadograđuje. Uz to idu `sanitizeSave`, lanac migracija, `SaveBackend` (localStorage, memorija za testove), meta podaci (tutorial jednom završen) i postavke kao zaseban ključ. `resolveLoadPosition` vraća igrača na sigurnu poziciju.
- **Glavni izbornik** s potvrdom prije prepisivanja postojećeg savea, **Settings** (primjena odmah, kvaliteta bez reloada) i **Credits**.
- **Kreator lika** (`ui/CharacterCreator.ts`) sa 6 koraka i validacijom imena (slova, razmaci, apostrof, crtica, 2–18 znakova). Promjene se odmah vide u previewu: lik stoji na platou shrinea odabrane regije, a promjena elementa ili regije mijenja svijet iza njega.
- **Prilagodba Tripo lika** (`GltfCharacter.applyAppearance`): visina preko skaliranja modela, građa preko kostiju trupa i udova (animacije nemaju scale trake pa to ostaje sačuvano), boja kose shaderom s maskom iz skin weighta i plave boje teksela, te sijeda kosa iznad 45 godina. Toon materijal zamjenjuje metalni PBR. Teksture likova su 2k zbog bliskih kadrova (model 0,9 MB).
- **Echo** (`entities/EchoView.ts`): spirit materijal (fresnel, aditivno, bloom) i čestice. Oblici su čovjek (placeholder humanoid bez mača), vuk i ptica (proceduralni, `SpiritCreatures.ts`), a boja se bira. Replike za intro ovise o osobnosti (`config/echo.ts`).
- **Intro cinematic**: kamera od širokog kadra do igrača, Echo se materijalizira, titlovi s imenima i upisanim sjećanjem, letterbox. Preskače se.
- **Pauza** sa spremanjem, autosave svake minute te spremanje pri izlasku u izbornik i zatvaranju taba.
- Echo prati igrača bočno u odnosu na kameru (GDD 6.1: ne zaklanja pogled), uz teleport ako zaostane više od 15 m.
- Sitnice: manji kristal shrinea, muški placeholder s jaknom umjesto suknje, Esc radi i kad preglednik ne otpusti pointer lock.

### Faza 3: borba (20. studenoga 2026.)

**Tripo generiranje** (vlasnik je odobrio muški lik, Raidera i borbene animacije):
- `player_masculine`: model, rig i 5 animacija kretanja, 105 kredita. Izgleda odlično i stilski prati ženski lik.
- `enemy_raider`: model, rig i 10 animacija (idle, walk, run, slash, chop, hurt, hit_to_body_01, fall_down, dive, angry), 155 kredita. Proporcije su malo "chibi", ali je to prihvatljivo za neprijatelja.
- `player_feminine`: borbene animacije. **Greška u skripti**: fingerprint asseta uključivao je cijeli `defaults` iz manifesta, pa je ranije dodani `yawOffset` pokrenuo ponovno generiranje modela i riga. Potrošeno je 255 umjesto ~150 kredita, a ženski lik je sada **novi model** (kosa do ramena, sličan kaput, stilski bliži muškom liku). Prijenos animacija na stari kostur provjeren je i ne radi, jer Tripo retarget ovisi o kosturu (odstupanje do 30° ostaje i nakon korekcije rest poze). Zato je zadržan novi model sa svih 20 animacija. Stari model postoji u gitu (commit `6d4447f`).
- Popravak: fingerprint (`hashSpec` u `tools/tripo/manifest.ts`) sada uključuje samo polja koja mijenjaju generirani model. Kad se ona promijene, skripta asset preskoči i traži `--regenerate`. Dodan je regresijski test.
- Kredit: 790 → 275.

**Kod:**
- `config/combat.ts`: mač (10 napada: L1–L3, H1, HH, LH udarac nogom, LLH lansiranje, zračni napad, counter, finisher) i koplje (veći doseg, uži luk). Tu su i postavke izmicanja, bloka, parryja, staggera, finishera, lock-ona i pomoći pri ciljanju. `config/enemies.ts`: Raider i AI postavke.
- Čista logika borbe pokrivena testovima: `AttackRunner`, `InputBuffer`, `Combatant`, `resolveHit` i `AttackTokens`. Kuka `preventDeath` je pripremljena za Guardian's Embrace i ne okida na DoT.
- `Player` s borbom: buffer, chain, stamina po napadu, iskorak, okretanje prema meti, izmicanje s i-frameovima, blok (sporije kretanje, stamina ne regenerira), counter prozor nakon parryja, oružja 1 i 2.
- `Enemy` s AI-em: lutanje oko kampa, primjećivanje (animacija "angry"), prilaz, kruženje na udaljenosti uz traženje tokena, napad s bljeskom na oštrici prije udarca, reakcije (stagger, rušenje, ranjivost, smrt) i povratak kući uz liječenje.
- `CombatDirector`: kamp, lock-on, finisher (scripted pozicioniranje, slow-mo, bočna kamera), pogoci u oba smjera (parry, blok, guard break, izmicanje, pogodak, smrt), razdvajanje tijela i obnova kampa. Efekti su iskre, prstenovi, bljesak napada, prsten ranjivosti i ward štit.
- `CombatHud`: zdravlje igrača i oružje, trake neprijatelja nad glavama, lock reticle, oznaka finishera, brojač udaraca, brojevi štete i ekran poraza. Poraz vraća igrača na shrine i resetira kamp.
- Igra: hitstop i slow-mo preko `Time.timeScale` (kamera i UI ostaju glatki), Echo se skloni tijekom finishera, a oružje se sprema u save.
- Kamp Raidera u svakoj regiji: deterministički izbor ravnog mjesta 34–48 m od spawna, sa šatorima, sanducima i logorskom vatrom (svjetlo koje treperi).
- Mač u ruci Tripo lika: osi kosti šake izmjerene su u igri (+Z naprijed), a smjer oštrice potvrđen je brojčano.
- Prebojavanje kose generalizirano je na chroma key po modelu (`config/characters.ts`): ženski lik ima tamnoplavu kosu, a muški tamnosmeđu. Za oba je ključna boja izmjerena iz teksela vezanih uz kost glave.

### Oružje i borba bez oružja (20. studenoga 2026.)

- Vlasnik je primijetio da lik s mačem udara šakom (jab). Sada vrijedi pravilo: **s oružjem samo oružje**. Mač i koplje koriste isključivo Tripo zamahe (`slash`, `chop`) s različitim dijelovima clipa i tempom, a dotadašnji jab-ovi (`box_01`/`box_02`) i udarac nogom u combu mača zamijenjeni su zamasima. Test `weapon styles` to provjerava za svaki napad.
- Novi stil **Unarmed** (`fists` u `config/combat.ts`): tipka 3, a X sprema ili vadi zadnje oružje. Oružje se tada skida iz ruke. Napadi su direkt, kroše, udarac nogom, salto-udarac koji lansira, counter šakom i finisher saltom, uz kraći doseg, manju štetu i manji trošak stamine.
- Promjena oružja usred napada stavlja se u red i izvrši čim napad završi. Oružje se sprema u save (`equipment.weapon`).

### Faza 4: sposobnosti, Archer i Brute, otkrića (20. studenoga 2026.)

**Odluke:**
- Vlasnik: **krediti se čuvaju**, a sve se testira sa ženskim likom. Zato nema novih Tripo modela. Archer i Brute koriste Raiderov model s drugim proporcijama, bojom (tint materijala), širinom i proceduralnim oružjem. Shrine propsi i waystoneovi su proceduralni.
- GDD nije u repou, pa su detalji sposobnosti izvedeni iz opisa elemenata u kreatoru: vatra je eksplozivna, voda kontrolira, zemlja brani, zrak je pokretljivost. Sve brojke su u `config/abilities.ts`.
- Putovanje među regijama ide preko shrinea (Journey), jer bez njega ostali elementi ne bi bili dostupni. Igrač stiže na spawn ciljne regije. Spremaju se save, cooldowni i otkrića.

**Sposobnosti** (R baca, V mijenja, HUD dolje desno s cooldownom):
- Ember Burst (radijus 4,8 m, rušenje, gorenje 5 dps / 4 s), Tidal Surge (stožac 9 m, odbacivanje, usporenje 50 % / 5 s, prekida napade, ispire strijele), Stone Aegis (udarni val i 7 s oklopa: pola štete, bez staggera i rušenja), Gale Step (nalet 9 m s i-frameovima, reže i podiže, radi i u zraku).
- Affinity početnog elementa: ×1,2 šteta, ×0,8 cooldown. Cooldowni se spremaju kao `ability.<element>` u `SaveData.cooldowns`, a odabrani element u `equipment.ability`. Format je samo nadograđen, pa nije trebala migracija (sanitizer daje zadanu vrijednost).
- `Combatant` je dobio `damageTaken` i `armored`. `resolveHit` ih koristi, a DoT više nikad ne uzrokuje stagger.
- Efekti (`render/AbilityFx.ts`): vatrena kupola i plameni jezici, val, kameni krhotine oko igrača, tragovi naleta, crveni krug upozorenja i strijele.

**Neprijatelji:**
- `EnemyDef` ima `role`, `look`, `knockbackTaken` i `radius`, a napad `projectile`, `aoe` i `unblockable`.
- Archer: AI drži razmak, ima posebne tokene za strijelce (najviše jedan puca odjednom), kotrlja se unazad kad mu igrač priđe (cooldown 4 s) i puca s predviđanjem kretanja. Parry vraća strijelu (×2 šteta, oznaka "RETURNED").
- Brute: super armor, 20 % knockbacka, sweep i neblokirajući slam u području (crveni bljesak i krug na tlu).
- Soaked status usporava i kretanje i napade. Burning ispušta iskre.
- Kamp ima 4 mjesta: dva Raidera oko vatre, Archer na rubu prema spawnu i Brute uz vatru.

**Otkrića:**
- `config/discovery.ts` sadrži id-ove `shrine:<regija>` i `waystone:<regija>:<i>` te imena waystoneova po elementu.
- Shrine (E unutar 6,5 m) otvara `ShrinePanel` koji pauzira simulaciju i otpušta pointer lock. Attune bilježi otkriće, uči element (ako je nov odmah ga odabere) i pali svjetlosni stup. Rest liječi, puni sposobnosti i sprema. Journey nudi sve 4 regije.
- Waystoneovi: deterministički raspoređeni po sektorima, 26–66 m od spawna, dalje od kampa i shrinea, na suhom i ravnom terenu, s čistinom bez drveća. Pale se kad im igrač priđe (3,2 m), uz banner i liječenje.

**Ostalo:**
- e2e: `findChromium` sada pretražuje i `PLAYWRIGHT_BROWSERS_PATH` (u ovom okruženju je Chromium u `/opt/pw-browsers`).
- `tools/scratch/` (u `.gitignore`) služi za jednokratne skripte za screenshotove.

## Napravljeno 23. studenoga 2026.

### Proširenje borbe

**Zahtjev vlasnika:** 1 je uvijek borba bez oružja, 2 mač, 3 koplje. Bez oružja LMB daje direkte, krošee i aperkate, a RMB udarce nogama, složene u oko 5 kombinacija koje lik bira nasumično. Isto vrijedi za mač i koplje, a koplje se može baciti i podići. Blok i parry se razlikuju po tajmingu (Q tik prije udarca je parry s uzvratom, kao u Assassin's Creedu). Prva zračna vještina je mobilnost: dupli skok, visoki skok guranjem zraka i Gale Step pod istom vještinom. Elementi se mogu primijeniti na oružje, a svaka vještina ima 3–5 razina.

**Odluke:**
- Animacije: vlasnik je odabrao **kod i zrcaljenje, bez trošenja Tripo kredita** (ostaje 275). Tripo nema aperkat ni pravi roundhouse, a `slash` i `chop` su isti clip.
- `animation/clipTools.ts`: `mirrorClip` zrcali clip preko sagitalne ravnine u prostoru modela, s korekcijom rest poze (ne ovisi o osima kostiju L/R). Provjereno brojčano: zrcaljeni desni direkt prati lijevi unutar par centimetara. Pose overlay sloj rotira kosti u okviru lika (pitch, yaw, roll) s krivuljama bell, ramp i hold, a ključ `aim` okreće šaku tako da oružje gleda u zadanom smjeru (ubodi). Raspon clipa može ići unatrag (uzlazni rez).
- `config/moves.ts`: popis zrcaljenih clipova i overlaya (kroše, aperkat, koljeno, prednji udarac, roundhouse, široki zamah, udarac odozgo, okret, ubod, bacanje). `stance` je kopija idle clipa za udarce sastavljene samo od overlaya.
- Kombinacije su u `WeaponDef.combos` (5 po tipki po stilu). `AttackRunner` bira kombinaciju nasumično, nikad istu dvaput zaredom, a `resolve` ne mijenja stanje (isti pritisak daje isti rezultat dok ne krene). Zadnji udarac kombinacije ima ×1,3 štete, ×1,4 poisea i ×1,3 odbacivanja (`combatConfig.comboEnder`).
- Parry: `resolveHit` gleda samo vrijeme pritiska (prozor 0,2 s), ne i držanje. Promašeni pritisak zaključa parry na 0,5 s, a uspješan ga odmah otključa (više napadača zaredom). Nakon parryja `Player.autoCounter` sam pokreće counter prema napadaču. Counter ubija obične neprijatelje na 35 % zdravlja ili manje (Brute nije obuhvaćen).
- Bacanje koplja: `combat/ThrownSpear.ts` (čista logika, gravitacija, pogodak u kapsulu, zabijanje u tlo). Aim ide na lock-on, pa na najbližeg neprijatelja u stošcu od 25°, pa ravno. Koplje se vraća u ruku pri podizanju, porazu i promjeni regije.
- Vještine: `config/skills.ts` (5 razina po elementu, mobilnost po razinama, cijene, element na oružju). Zrak je vještina **Wind (mobility)**. `AbilityState` čuva razine, naboje Gale Stepa i imbue. Bodovi: 1 po 100 XP (`entities/Progression.ts`) i 1 za attune shrinea. Troše se u novom odjeljku Skills u shrine panelu.
- Save: `progression.skills` (razine 1–5) i `cooldowns.imbue`. Format je samo nadograđen, a stariji saveovi dobivaju razinu 1 (sanitizer).
- Nove tipke: G baca koplje, Z element na oružju. Pomoć u HUD-u je osvježena.

**Provjera izgleda:** skripta `tools/scratch/moves.mjs` (nije u gitu) renderira svaki udarac u tri trenutka. Pregledani su direkti, kroše, aperkat, koljeno, prednji udarac, roundhousei, okretni udarac, salto, svi udarci mačem i kopljem. Ubodi su prvo držali oružje uspravno, pa je dodan `aim` ključ. Udarac odozgo se previše savijao pa je ublažen.

### Razrada elementalnih vještina

**Zahtjev vlasnika:** dupli skok, Z i Gale Rush (R) nisu bili dobro animirani ni podešeni. Dupli skok ne smije ići u cooldown, a pojačanje oružja treba trajati duže i izgledati bolje. Vlasnik je odobrio cijeli prijedlog ("Sve je dobro. kreni na posao"): razrada po elementima, mobilnost po elementu, duže i ljepše pojačanje oružja, spajanje dvaju elemenata na razini 5 i nove animacije. Pravila: rad na `dev`, 0 Tripo kredita.

**Odluke:**
- **Zrak**:
  - Dupli i trostruki skok su besplatni (bez stamine i cooldowna) i pune se pri doskoku, a pri svakom lik napravi salto (overlay `airFlip`).
  - Lebdenje od razine 3: Space treba pritisnuti u zraku (držanje od prvog skoka se ne broji, da ne lebdi slučajno). Lebdi se 1,2 / 2 / 2,5 s po skoku, a brzina pada je 1,6 m/s.
  - S vjetrom je gravitacija ×0,88 (`CharacterMotor.gravityScale`).
  - Gale Step je preimenovan u **Gale Rush**: 2 naboja (3 na razini 5), poza iskoraka (`galeLunge`), trag vjetra, jače odbacivanje (5) i okretni udarac na kraju (`rushSpin`, AOE 2,8 m, 14 štete).
- **Element na oružju (Z)**:
  - Traje 20/23/26/28/30 s po razini. Cooldown od 10 s kreće tek kad element nestane, a Z dok element traje vraća razlog `active`.
  - Parry dodaje 4 s, a zadnji udarac kombinacije 3 s (jednom po zamahu). Ukupno vrijeme je ograničeno na 1,5× trajanja.
  - Gesta: ruka preko oštrice (overlay `imbueSweep`, 0,55 s), uz čestice koje putuju od drška do vrha. Za to vrijeme lik ne napada, a blok, izmicanje i parry gestu prekidaju.
  - Izgled je u `render/ImbueVisuals.ts`:
    - Oštrica svijetli u boji elementa (emissive materijala).
    - Oko oštrice je pulsirajući aditivni rukav, a u šaci bez oružja svjetleća kugla.
    - Trag zamaha je traka između drška i vrha. Bez elementa je slab i bijel.
    - Pri spoju se dvije boje izmjenjuju.
  - HUD ima zasebni red za element: naziv ili ime spoja, preostale sekunde i traku u boji elementa (gradijent za spoj). Pokazuje i ponudu spoja te koje izmicanje C trenutno radi.
  - Logika učinaka je u čistom modulu `combat/imbueEffects.ts` (`weaponHitMods`, `spearImbue`, `imbueLabel`). "Teški" su RMB napadi, zadnji udarci kombinacije, finisher i pogodak bačenim kopljem: oni pokreću potpis elementa.
- **Vatra**:
  - Teški udarac izazove eksploziju (2,8 m, 12 štete × snaga, pali), jednom po zamahu.
  - Pala koplja eksplodiraju na mjestu pada.
  - **Blast Hop** (C): eksplozija na mjestu i salto unatrag (`backHop`), 9 m/s unatrag i 7 m/s gore.
- **Voda/led**:
  - Svaki udarac dodaje hladnoću (`StatusEffects.addChill`, nestaje nakon 4 s bez udarca). Na 3 udarca neprijatelj se zaledi na 2,6 s: ne miče se, ne napada, animacija stoji, a oko njega je ledena ljuska.
  - Teški udarac zaleđenog ga razbije: ×2,5 štete, ×2 poisea, krhotine, natpis SHATTER.
  - **Ice Slide** (C): klizanje od oko 8 m, nedodirljiv cijelim putem, ledeni trag. Neprijatelje na putu sapliće, smoči i ohladi. Tijelo se pri klizanju spusti 0,42 m (`Player.render`), jer overlay kostiju ne može spustiti kukove.
- **Zemlja**:
  - Napadi su ×0,88 sporiji (`Player.attackSpeed`: runner i animacija), poise ×1,6, a teški i zadnji udarci ruše.
  - Bačeno koplje na mjestu pada podiže kamene šiljke (2,6 m, 18 štete, izbacuje u zrak).
  - **Rock Pillar** (C): kameni stup i udarni val (ruši) izbace lika 15 m/s uvis.
- **Spajanje na razini 5**: Z s drugim elementom dok element traje, ako je bilo koji od njih na razini 5. `Imbue.second` nosi drugi element, a `weaponHitMods` primjenjuje oba. Imena su u `imbueConfig.fusions`.
- **Elementalna izmicanja**: C s odabranom vatrom, vodom ili zemljom (vlastiti cooldown po elementu, skraćuje se razinom). Dok traje cooldown, C je obično kolutanje. Zrak zadržava kolutanje.
- **Koplje bumerang**: `ThrownSpear` ima stanje `returning`. Nakon pada ili pogotka čeka 0,75 s, pa leti natrag brzinom 26 m/s, pogađa sve na putu (60 % štete) i hvata se u ruku.
- Sve nove brojke su u `config/skills.ts` (`mobilityConfig`, `imbueConfig`, `elementDodge`, `galeRush`), a poze u `config/moves.ts`.

**Provjera izgleda:**
- `tools/scratch/poses.mjs` renderira nove poze: salto, salto unatrag, iskorak, okretni udarac, gestu, klizanje, stup i lebdenje.
- `tools/scratch/glow.mjs` prikazuje oružje s elementom usred zamaha (vatra, voda, zemlja + zrak, šake).
- `tools/scratch/elements.mjs` vrti igru i provjerava:
  - zaleđivanje nakon udaraca i razbijanje teškim udarcem
  - spajanje vatre i vode (Steam Blade na HUD-u)
  - sva tri izmicanja
  - Gale Rush
  - koplje s vjetrom koje se vraća u ruku

Sve je prošlo.

## Napravljeno 4. prosinca 2026.

### Gale Rush 10 s i pasivne vještine klase

**Zahtjev vlasnika:** Gale Rush (prva vještina zraka) treba cooldown od 10 s. Svaka klasa treba pasivnu vještinu. Za zrak je to dupli skok, jer zračni likovi trebaju biti razigrani: klasa mora biti zabavna za kretanje i navigaciju, a kasnije će moći i letjeti.

**Odluke:**
- **Gale Rush**: osnovni cooldown je 10 s (bio 5) i novo polje `fixedCooldown` znači da ga ne skraćuju ni affinity (×0,8) ni razina. Prije je klasa zraka na razini 1 imala 4 s. Naboji ostaju (2, na razini 5 tri): cooldown od 10 s kreće nakon zadnjeg naboja. Ostale sposobnosti (Ember Burst 9 s, Tidal Surge 8 s, Stone Aegis 16 s) nisu dirane.
- **Klasa = element odabran pri izradi lika** (`AbilityState.affinity`, getter `passive`). Pasiv je uvijek uključen. Elementi naučeni kasnije na shrineu daju vještine (R, Z, C), ali ne i pasiv.
- Pasivi su u `config/passives.ts` (`passives` za tekst, `passiveConfig` za brojke, `passiveDamage` i `passiveDefense` kao čiste funkcije):
  - **Windborn** (zrak): dupli skok od početka. Tablica `mobility` sada daje skokove samo od vještine (0 do razine 3, 1 od razine 4), a Windborn dodaje +1. Klasa zraka ima dupli skok od početka i trostruki od razine 4, a ostale klase koje nauče vjetar dobiju jedan skok u zraku na razini 4. Uz to klasa zraka ima lakši pad (gravitacija ×0,88, prije za sve s vjetrom), 1,8× jače upravljanje u zraku (`CharacterMotor.airControl`) i Gale Rush u zraku vraća jedan potrošeni skok, pa se skok, iskorak i skok mogu ulančati.
  - **Ember Heart** (vatra, agresija): ispod 40 % zdravlja udarci oružjem i šakama ×1,25 štete (`CombatDirector.playerHits`).
  - **Flow** (voda, fluidnost): stamina se puni ×1,4 brže (`Stamina.regenScale`), kolutanje i izmicanje troše 30 % manje stamine.
  - **Stoneskin** (zemlja, izdržljivost): primljena šteta ×0,85, odbacivanje ×0,6 (`CombatDirector.damagePlayer`). Množi se sa Stone Aegisom.
- Prikaz: kartice elemenata u kreatoru imaju red "Passive · ime" (`data-passive`), pomoć u HUD-u (H) ima red s pasivom klase, a shrine panel ga pokazuje iznad vještina. Tekst ispod kartica sada kaže da je element klasa.
- Let je ostavljen za kasnije (vlasnik: "kasnije"). Windborn je zamišljen kao temelj: lakši pad, upravljanje u zraku i ulančavanje skoka i iskoraka.

### Popravak: cooldown Gale Rusha nije se vidio

**Prijava vlasnika:** "cooldown se nije aplicirao na skil".

**Uzrok:** Gale Rush je imao 2 naboja (3 na razini 5). Cooldown je kretao tek nakon zadnjeg naboja, pa prvi R nije pokretao ništa i u HUD-u se nije pojavio broj.

**Odluka:** naboji su ukinuti (`dashCharges: 1` na svim razinama u `mobility`), pa svaki Gale Rush odmah pokreće 10 s. Mehanizam naboja ostaje u kodu i može se vratiti brojkom u tablici. Razina 5 umjesto trećeg naboja daje duži i jači iskorak (već postojeći množitelji razine za domet i štetu).

**Provjera u igri** (`tools/scratch/rush_cd.mjs`, lik zraka): prvi R pokrene cooldown 10 s, HUD odbrojava od 10, drugi R tijekom cooldowna ne radi ništa.

## Napravljeno 15. prosinca 2026.

### Nova podjela uloga: Codex razvija, Claude vodi projekt

- Vlasnik je odlučio: Claude je project manager, a Codex (spojen na GitHub) je glavni developer.
- `assassuto/AGENTS.md` sadrži uloge, pravila (grana `dev`, bez PR-ova, Tripo krediti samo uz odobrenje, animacije kodom), stil igre, plan po fazama i otvorena pitanja. U korijenu repoa je kratki `AGENTS.md` koji upućuje ovamo.
- Zadaci i prijave problema idu kao GitHub issues s labelama `assassuto` i `codex` (prioritet `P1` ili `P2`). Napredak se javlja commitom koji referencira issue i komentarom na issue.
- Vlasnik je poslao konceptne crteže za bandita (zeleni ogrtač s kapuljačom, crvena marama preko lica, sablja) i vođu bandita (brada, krzneni kaput, sjekira na leđima). Spremljeni su u `concept/`. Kako će se animirati još nije odlučeno.

### Stabilizacija testa zemljanog premaza (#10)

- Prvo pokretanje reproduciralo je pad (111/112). Test je uspoređivao različite početne zamahe mačem.
- Za svaku od pet lakih kombinacija test sada ograniči lokalnu kopiju mača na tu kombinaciju i mjeri isti zamah s premazom i bez njega. Traženo usporenje ostaje veće od 8 %. Zajednička konfiguracija i nasumičan izbor u igri ostaju nepromijenjeni.
- Nakon popravka svih 112 testova prošlo je pet puta zaredom, a u pregledniku svih 67 provjera.
- Na sporom softverskom iscrtavanju test kretanja izmjerio je 0,7 m, a test dvostrukog skoka mogao je početi prije završetka geste premaza. Playwright sada između pokušaja čeka i novi kadar, a prije skoka provjerava spremnost lika. Pragovi i broj pokušaja ostaju isti.
- Za ovo okruženje koristili smo Mesa EGL i zaseban Chromium profil s certifikatima okruženja za Google Fonts. SwiftShader ostaje zadani izbor.

### Greenhood Bandit (#11)

- Drugo mjesto u svakom kampu zauzima Bandit umjesto još jednog Raidera. Broj neprijatelja, položaji i ograničenje broja istodobnih napadača ostaju isti.
- Ima 72 HP, 34 poisea i dva povezana zamaha (`slash`, `chop`). Napadač zadržava mjesto u redu tijekom kombinacije. Svaki zamah ima svoj prozor za blok i parry. Prekid zaustavlja kombinaciju i vraća AI iz stanja napada.
- Nakon oporavka od običnog posrtanja na udaljenosti manjoj od 3,6 m izmiče unatrag. Izmicanje koristi Archerovu animaciju `dive`, ima cooldown 4,5 s i ne daje neranjivost. Parry i slom poisea ostavljaju vrijeme za protunapad i finisher.
- Koristi uži, zeleno obojeni Raiderov model i proceduralnu sablju s mesinganim štitnikom. U manifestu je pripremljen `enemy_bandit` s 10 animacija. Lokalni `--dry-run --only enemy_bandit` procjenjuje do 155 kredita. Ništa nije generirano ni naplaćeno.
- Za provjeru u igri uđi u kamp bilo koje regije. Prati dva bljeska i probaj blok ili parry (Q), a nakon sloma poisea finisher (F).
- Za #11 prošlo je 116/116 jediničnih testova i 70/70 provjera u pregledniku.

### Bandit Chief (#12)

- Veći logor zamjenjuje uobičajeni kamp u Emberreachu. Tamo nema vode koja bi presijecala borilište. Pet crvenih šatora okružuje vođu i tri Bandita. Ostale regije zadržavaju svoje kampove.
- Vođa ima 520 HP i 180 poisea. Široki zamah i crveno označeni udarac odozgo imaju privremeni super armor. Dvostruki napad može se prekinuti. Poise se može slomiti i tijekom teških udaraca.
- Ispod 50 % zdravlja novi zamasi su 25 % brži, a razmak između napada je 35 % kraći. Nakon oporavka ili kraja započetog napada vođa jednom doziva dva Bandita. Crveni bljesak i oznaka Phase II u donjoj traci prate prijelaz. Modeli pojačanja učitavaju se s regijom.
- Poraz vođe pamti se u memoriji tijekom putovanja, povratka iz izbornika i ponovnog pojavljivanja igrača nakon smrti. Nova igra ili ponovno učitavanje stranice briše taj podatak. Format spremanja ostaje isti.
- Za provjeru od početne točke Emberreacha pogledaj prema shrineu, zatim oko 30° ulijevo. Približi se šatorima, prati najave, pariraj običnim napadima (Q), izmakni se crvenom i koristi F kad se pojavi Finisher.
- U manifestu je pripremljen `enemy_bandit_leader`. Generiranje nije pokrenuto. [Snimka borbe](docs/bandit-chief.jpg)
- Provjere za #12 prošle su sa 123/123 jedinična testa i 81/81 provjerom u pregledniku.

### Zaštita igrača u fazi 5 (#13)

- Za Spirit Ward odabrana je slobodna tipka T uz tipku R. Štit traje 6 s ili dva izravna pogotka, a obnavlja se 25 s od aktivacije. Izmicanje i parry imaju prednost, zatim štit pa obični blok. Isti zamah troši samo jedno punjenje. Strijela se rasprši.
- Guardian’s Embrace preko `preventDeath` reagira na smrtonosni izravni pogodak. Igrač ostaje na 15 % zdravlja, dobiva 2 s neranjivosti i puni poise. Vrijeme se nakratko usporava, Echo se pojavi ispred igrača i odgurne neprijatelje unutar 5 m. Replika ovisi o osobnosti. Ponovno spašavanje moguće je nakon 600 s igre.
- `SaveData.cooldowns` već sadrži `guardianEmbrace` i `spiritWard`. Spremamo preostale sekunde bez promjene sheme. Privremena zaštita prestaje pri učitavanju, uključujući putovanje između regija. Efekti koriste boju iz kreatora. Nema novih modela ni trošenja kredita.
- [Spirit Ward](docs/spirit-ward.jpg) i [Guardian’s Embrace](docs/guardian-embrace.jpg) snimljeni su u Playwrightu.
- Provjere za #13 prošle su sa 132/132 jedinična testa i 88/88 provjera u pregledniku.

### Praćenje i replike Echoa u fazi 5 (#14, 15. prosinca 2026.)

- Echo ubrzava i koči pri promjeni smjera. Pri sprintu i Gale Rushu preuzima 94 % pomaka igrača kako bi zadržao korak. Za svaki pomak provjerava cijeli put do nove pozicije u `CollisionWorld`. Iznad 15 m zaostatka vraća se uz bljesak.
- U borbi bira sigurniju stranu iza igrača, a između kamere i igrača nestaje iz kadra. Izvan borbe nakratko istražuje obližnji shrine, waystone ili kristal. Guardian’s Embrace zadržava svoj poseban položaj ispred igrača.
- Svaka od četiri osobnosti ima po dvije replike za prvi ulazak u regiju, otkriće shrinea, paljenje waystonea, početak borbe, nizak HP, pobjedu nad vođom, mirovanje, Continue i spašavanje. Na 25 % zdravlja Echo upozorava jednom, a tek nakon oporavka na 40 % može opet upozoriti. Nakon 35 s mirovanja postoji 30 % šanse za citat sjećanja do 80 znakova da titl ostane čitljiv.
- U Settings → Echo dialogue su Frequent (6 s), Normal (16 s), Rare (45 s) i Off. Ista se replika ne ponavlja zaredom. Samo jedna poruka može čekati, najviše 8 s, da upozorenja ne stižu kad opasnost prođe. Replika spašavanja iz #13 javlja se odmah osim uz Off. Intro je zaseban.
- Prvi posjet regiji pamti se u `SaveData.flags`. Učestalost je u postavkama, a stare postavke koriste Normal. Format spremanja i modeli ostali su isti. Nisu potrošeni krediti.
- U Playwrightu je provjeren [ulazak u kamp](docs/echo-camp.jpg), a zasebno i da Off odmah skriva repliku te vrijedi nakon ponovnog učitavanja. Simulacija sprinta od početne točke preko shrinea i tri waystonea do povratka u svakoj regiji prošla je bez teleportiranja ili preklapanja s preprekama.
- Provjere za #14 prošle su sa 152/152 testa i 92/92 provjere u pregledniku.

### Greenhood Bandit s Leonovim modelom (#19, 15. prosinca 2026.)

- [Snimka iz igre](docs/greenhood-bandit.jpg) prikazuje kapuljaču, crvenu maramu, sablju i mali štit. Model je u prirodnim bojama, bez sužavanja ili zelenog preljeva. Visina u osnovnoj pozi iznosi 1,75 m kao kod Raidera. Model gleda prema +Z, pa je `yawOffset` 0. Materijal koristi toon sjenčanje i WebP teksturu.
- Izvorni FBX-ovi su ostali u `assets-src/source/enemy_bandit/`. Skripta za Blender 4.3 prenosi poze iz šest animacijskih datoteka na kostur iz `idle.fbx` uz korekciju različitih početnih položaja kostiju. `npm run assets:bandit` pa `npm run assets` stvara optimizirani GLB od oko 760 KiB. Polje `source` isključuje lokalni unos iz generiranja. Provjereno uz `--dry-run --only enemy_bandit`. Utrošeno je 0 kredita.
- Mirovanje koristi `idle`, lutanje `walk`, a prilaz `run`. U izvornom trčanju kukovi idu unatrag. Skripta okreće redoslijed koraka te uklanja vodoravni pomak iz hodanja, trčanja, koluta i zamaha. Iz duljine i trajanja koraka dobivene su referentne brzine 1,52 i 4,44 m/s. Pomak vodi `CharacterMotor`.
- Dva uzastopna dijela `slash` prate izvorne trenutke pogotka i drže sablju u desnoj ruci. Zrcaljenje bi zamijenilo ruke. Za izmicanje unatrag koristi se obrnuti dio `roll`, za reakcije `impact`, za smrt `death`, a za rušenje prvi dio pada. Pri uzbuni koristi se poza iz `idle` uz pomake nadlaktice i trupa.
- Three.js učitava `mixamorig:RightHand` kao `mixamorigRightHand`. U pozi mirovanja lokalna os −Z šake pokazuje naprijed i gore. Smjer tijekom oba pogotka dorađen je rotacijom šake i provjeren u igri. Lijeva ruka u animacijama drži nevidljivi štit pa je dobila mali proceduralni štit. On ne utječe na borbu. Raider, Archer, Brute i Bandit Chief zadržavaju `enemy_raider`. [Pojačanja u drugoj fazi borbe](docs/greenhood-reinforcements.jpg) koriste novi model.

### Provjere za #19

| Provjera | Rezultat |
| --- | --- |
| `npm install` | prolazi |
| `npm run assets:bandit` i `npm run assets` | 7 animacija u jednom GLB-u. Ponovljeni izvoz iz Blendera dao je isti SHA-256. |
| `npx tsc --noEmit` | bez grešaka |
| `npm test` | 155/155, uključujući provjeru modela, animacija i smjera sablje |
| `npm run build` | prolazi |
| `npm run e2e` | 98/98 uz `E2E_ANGLE=gl-egl` u Chromiumu, bez grešaka u konzoli |

### Faza 6, povjerenje i spremanje (#16, 15. prosinca 2026.)

- U `src/config/creatures.ts` su udaljenosti, bodovi i pragovi za Wary (0), Curious (10), Friendly (25) i Bonded (55). Prvi miran prilaz hodom do 6 m daje 10 bodova. Pružanje ruke mirnom Emberfoxu do 2,4 m daje 15 bodova jednom u 12 sekundi igre. Tako jedan prilaz i tri uspješne interakcije mogu otključati pratitelja.
- Borba u blizini sprečava napredak. Sprint, napad ili uporaba sposobnosti unutar 10 m prekidaju interakciju. Do razine Bonded gubi se 5 bodova samo jednom po preplašivanju. Treba proći 5 sekundi bez prijetnje prije novog pokušaja da trajanje sprinta i broj kadrova ne utječu na kaznu.
- Bonded je trajno otključavanje. `unlocked` dobiva zapis `companion`, a poziv ostaje zasebna odluka igrača u #18. Bodovi se zaustavljaju na 55.
- `SaveData.creatures` koristi ključ `emberfox:emberreach:clearing` kako pomak mjesta susreta ne bi izbrisao napredak. `flags.approached` pamti prvu nagradu. `SaveData.cooldowns` čuva oba preostala vremena. Format ostaje v1. Učitavanje starog spremanja bez podataka o stvorenjima ne stvara zapis niti mijenja ostali napredak.

### Provjere za #16

| Provjera | Rezultat |
| --- | --- |
| `npx tsc --noEmit` | bez grešaka |
| `npm test` | 167/167, uključujući 12 novih provjera povjerenja i spremanja |
| `npm run build` | prolazi |
| Ciljana provjera u Chromiumu (Playwright) | U pokrenutoj igri modul je simulirao prilaz i pružanje ruke. Nakon spremanja, povratka u izbornik, osvježavanja stranice i Continue ostali su 25 bodova, oznaka prilaza i 12 s čekanja. Ponovna interakcija nije dala bodove. Konzola bez grešaka. |

Puni `npm run e2e` nije ponavljan za #16 jer modul još nije povezan s igranjem. Posljednji puni rezultat je gore uz #19.

## Napravljeno 24. prosinca 2026.

### Prvi susret s Emberfoxom (#17)

- [Snimka susreta u igri](docs/emberfox.png). Čistina je 18 m desno i 4 m naprijed od početnog položaja u Emberreachu, gledano prema shrineu. Odabrana je zato što unutar 8 m nema zapreka i logor je dovoljno daleko. Test to provjerava na generiranom terenu.
- Postojeći proceduralni vuk dobio je manji, neproziran oblik s narančastim krznom, svijetlim prsima i sjajnim vrhovima ušiju i repa. Korak ovisi o prijeđenoj udaljenosti. Utrošeno je 0 Tripo kredita.
- Emberfox njuška i obilazi čistinu. Prilazi mirnom igraču do 2,25 m na Wary, 1,95 m na Curious, 1,6 m na Friendly i 1,35 m na Bonded. Pri opasnosti bježi i nakon 5 s mira kreće natrag. Provjeru puta dijeli s Echoom.
- Tipka E prvo služi za shrine, zatim za koplje, a onda za pružanje ruke. Uputa i radnja koriste isti odabir kako jedan pritisak ne bi pokrenuo dvije radnje. Waystone se i dalje aktivira samim prilaskom.
- Pri rastu povjerenja pojavljuju se iskre i naziv razine. Echo ima po dvije replike za susret i rast povjerenja za svaku osobnost. Ako još traje razmak od prethodne replike, obje čekaju dok je igrač u blizini. Učestalost i isključivanje govora vrijede i za ovaj susret.
- Spremanje v1 bilježi prvi susret u `flags.met`, a bodove i preostala vremena sprema kroz #16. Continue vraća Emberfoxa na čistinu.

### Provjere za #17

| Provjera | Rezultat |
| --- | --- |
| `npx tsc --noEmit` | bez grešaka |
| `npm test` | 177/177 u 17 datoteka. Novi testovi pokrivaju teren, kretanje, opasnosti, prioritet tipke E i redoslijed replika. |
| `npm run build` | prolazi |
| `npm run e2e` | 103/103 u Chromiumu uz `E2E_ANGLE=gl-egl E2E_QUALITY=low`, bez grešaka u konzoli. Hodanje je dalo 10 bodova, E ukupno 25, a nakon sprinta i Continue ostalo je 20. |

Prvi puni prolaz s visokim postavkama prekoračio je 90 s čekajući 6,2 s igre prije borbe u Thornwallu. Dodana je opcija za sporije softversko iscrtavanje u Playwrightu. Zadane postavke igre ostaju iste. Zasebna provjera Emberfoxa na visokoj kvaliteti prošla je svih pet koraka i provjeru konzole.

### Emberfox kao pratitelj (#18)

- [Snimka iz Thornwalla](docs/emberfox-companion.png) prikazuje Echoa, igrača i Emberfoxa nakon putovanja. Za poziv i otpuštanje odabrana je slobodna tipka B. Dostupna je nakon Bonded. Ikona lisice uz Echoove sposobnosti pokazuje razinu i sljedeću radnju.
- Odabir se odmah sprema u postojeće polje `SaveData.creatures[emberfoxId].companion`. Nije potrebna migracija formata v1. Pri putovanju i učitavanju pozvani Emberfox pojavljuje se uz igrača, a nakon otpuštanja vraća se na čistinu u Emberreachu. U svijetu je najviše jedan primjerak.
- Pratitelj bira prohodno tlo nasuprot Echou i drži se dalje od neprijatelja. Provjeru prolaza i kutove obilaska dijeli s Echoom. Ako zakloni kameru ili Echoa, privremeno se sakrije. Kad zaostane više od 11 m ili zapne, može se ponovno pojaviti na slobodnom mjestu uz igrača.
- Dodir neprijateljskog zamaha, udarca o tlo ili strijele izaziva kratak odskok. Emberfox nema zdravlje ni napade. Strijela nastavlja put kako prisutnost pratitelja ne bi mijenjala ishod borbe. Korišten je postojeći prikaz iz #17 bez trošenja kredita.

### Igrivi flashback (#143)

- [Trening](docs/flashback-training.jpg) počinje na zaravni početne regije pod toplim poslijepodnevnim svjetlom. U devet vježbi provjeravaju se stvarni pokreti, smjer i doseg oružja tijekom aktivnog zamaha, obrana na kontakt, izmicanje i ispaljena sposobnost odabrane klase. Vježba u pravilu traje 25 sekundi. Nakon uspjeha E skraćuje ponavljanje. Nakon četiri promašaja ili isteka vremena Echo pomaže i priča ide dalje.
- Nakon [potresa](docs/flashback-quake.jpg) slijedi borba protiv dvojice Greenhood Bandita. Echo prilazi i zadaje udarce. Igraču u ovoj borbi ostaje dovoljno zdravlja do završnog prizora. Treći vojnik zadaje [udarac koji Echo presretne](docs/flashback-embrace.jpg). Slijede [oproštaj](docs/flashback-farewell.jpg), prijelaz u bijelo i postojeći intro.
- Privremena imena King Veyr i Lumenite, replike i postavke nalaze se u `src/config/story.ts`. Echo koristi postojeće proceduralne oblike i pune materijale. Vojnici koriste Leonov model. Nisu potrošeni krediti.
- Nakon vježbe spremaju se završeni koraci preko postojećeg `tutorial` u formatu v1. XP, položaj, oružje i cooldowni treninga ne prenose se u sadašnjost. Esc pauzira. Nakon izlaska usred treninga Continue počinje u sadašnjosti, a opcija preskakanja ostaje zaključana sve do prvog završenog flashbacka u tom pregledniku.

### Stvorenja četiriju regija (#140)

- [Tidecrane](docs/tidecrane.jpg) u Glacemereu (19, −8) čeka da igrač stane i boji se trčanja unutar 12 m. [Mossback](docs/mossback.jpg) u Thornwallu (15, 10) tolerira sprint izvan 4 m. Ruka donosi 10 bodova svakih 15 sekundi. [Zephyrhare](docs/zephyrhare.jpg) u Galecrestu (0, 25) skakuće oko igrača i jednom nagrađuje skok unutar 6 m s 10 bodova. Nagrada je jednokratna da skakanje ne zamijeni upoznavanje. Svaka vrsta ima po jednu repliku za svaku od četiri Echoove osobnosti.
- Izgled prati upute iz manifesta. Sva tri prikaza su proceduralna, s animacijama koraka, glave i ušiju. Nisu generirani Tripo modeli niti su potrošeni krediti.
- Stanje v1 i postojeći ID Emberfoxa ostaju nepromijenjeni. Svako stvorenje ima vlastite bodove i vrijeme čekanja. Za odabir koristimo novu zastavicu `selected` u `CreatureBond.flags`, a za praćenje polje `companion`. B poziva ili otpušta. Slobodna tipka N mijenja odabir i odmah zamjenjuje aktivnog pratitelja. Lokalno stvorenje ostaje prisutno kad je pratitelj druge vrste.

### Dunemane, prvi jahaći vuk (#141)

- Nakon prvog prijateljstva na razini Bonded, bilo koje svetište nudi **Unlock mount · Dunemane**. To povezuje jahanje s povjerenjem i omogućuje isti put svim početnim klasama. Nema dodatne valute ni potrebe za novim zadatkom u svijetu. Odabir je neovisan o pratitelju.
- Slobodna tipka M služi za poziv i silazak. Poziv zahtijeva tlo, dovoljno mjesta i mir izvan borbe. Dunemane ubrzava, koči i skreće u luku. Kas dostiže 10 m/s, galop uz Shift 16 m/s. Ctrl usporava, a Space preskače niske zapreke. Traka tijekom jahanja pokazuje zasebnu izdržljivost. Kamera se povlači za 2,1 m i širi vidno polje za 7°.
- [Lik u sedlu](docs/dunemane.jpg) koristi pozu preko postojeće animacije mirovanja. Kukovi prate sedlo. [Drugi model lika](docs/dunemane-male.jpg) koristi istu pozu. Vuk ima proceduralnu grivu, sedlo, uzde i animirane noge. Nema novih troškova za Tripo ili Higgsfield.
- Pogodak ili pokušaj napada prekida jahanje. Echo i pratitelj prate galop, a waystone se aktivira u prolazu. Otvaranje svetišta automatski spušta igrača na tlo radi sigurnog putovanja. Iz istog razloga Continue uvijek kreće pješice. Spremanje v2 čuva `mount.selected` i `mount.riding`. Migracija iz v1 zadržava odabir i postavlja `riding` na false.

## Napravljeno 26. prosinca 2026.

### Zvuk igre i ambijent regija (#142)

- Jedan `AudioManager` sluša `EventBus`. Preglednik otvara Web Audio tek na prvi korisnikov klik. Ako Web Audio nije dostupan, igra ostaje upravljiva. Pauza utišava izlaz, a nastavak vraća trenutačne postavke.
- Klizači Master, SFX i Ambient počinju na 80 %, 85 % i 55 %. Niži ambijent ostavlja prostor za važne signale poput pariranja. Postojeća glasnoća ostaje u `masterVolume`. Dva nova polja dobivaju zadane vrijednosti kad ih nema u postavkama. Spremanje lika ostaje na v2.
- Zamah prati početak aktivnog dijela napada, a udarac stvarni kontakt. Blok i pariranje imaju različite efekte. Koraci ovise o udaljenosti na tlu i o regiji. Čuju se skok, doskok, izmicanje, četiri elementa, Spirit Ward, Guardian’s Embrace, klik i prelazak mišem preko kontrola.
- Pucketanje vatre, valovi, šuma i vjetar prelaze jedan u drugi tijekom 1,3 s. Sinteza u memoriji i ponovna uporaba kratkih zvukova i petlji od 12 s izbjegavaju dodatna preuzimanja. Ograničenje od 16 istodobnih efekata i razmak od 45 ms između ponavljanja istog efekta ublažavaju nagle skokove glasnoće u borbi. Potrošeno je 0 Tripo i 0 Higgsfield kredita.
- Chromium može zaustaviti promjenu glasnoće kad kanal nema aktivnih izvora. Zato se na tihom SFX kanalu odmah postavlja točna vrijednost, a kad zvuk svira, glasnoća se mijenja postupno.

### Razina lika i vještina oružja (#144)

- XP je jedini izvor razine. Stari kod već je povećavao polje `level` svakih 100 XP. Zato `sanitizeSave` pri učitavanju izračuna razinu iz ukupnog XP-a, bez naknadnog dodavanja ili oduzimanja bodova. Format ostaje v2. Stari brojači oružja ostaju, a oni koji nedostaju kreću od nule.
- Prvi prag ostaje 100 XP. Svaka iduća razina traži 30 XP više od prethodne kako bi prve pobjede brzo donijele nagradu. Deseta razina počinje na 1980 XP. Svaki prijelaz donosi bod vještine, +3 maksimalnog zdravlja i +2 maksimalne izdržljivosti. Igraču ostaje jednaka količina pretrpljene štete. Odmor, waystone i povratak nakon poraza koriste nove maksimume. Izdržljivost Dunemanea ostaje zasebna.
- Prvo paljenje waystonea donosi 20 XP, malo manje od pobjede nad Raiderom. Ranije su samo neprijatelji davali XP. Prvo povezivanje sa svetištem i dalje daje zaseban bod. Uz zdravlje se prikazuju razina, ukupni XP, prag i traka do sljedeće razine. Zlatni prsten, iskre i natpis **Level Up** označavaju prelazak.
- Nakon 6, 18 i 36 izravnih pogodaka napadi odgovarajućim oružjem troše 3 %, 6 % i 9 % manje izdržljivosti. Time su sačuvani ritam animacija i prozori pogodaka. Povratno koplje donosi pogodak koplju i dok su ruke prazne. Elementalna šteta i trening ne povećavaju brojače. Razine su u pomoći na H.
- U zasebnoj provjeri u Chromiumu pobjeda nad Bandit Chiefom donijela je 180 XP. Nakon Save & quit i Continue sačuvani su razina 2, bod vještine i tri pogotka mačem. Nisu potrošeni Tripo ni Higgsfield krediti.

### Pogled između stabala i stijena (#145)

- Kamera provjerava dužinu od trenutnog položaja lika u visini ramena do željenog položaja kamere. Time uzima u obzir pomak preko ramena, praćenje s odmakom i potres nakon udarca. Jedan lokalni upit u `CollisionGrid` daje cilindre debala, stijena i drugih čvrstih objekata. Za svaki se uspoređuju raspon visine i prolazak kroz tlocrt cilindra. I dalje se provjerava i visina tla.
- Približavanje počinje na rubu prepreke. Zaustavljanje prije dodira ima prednost pri naglom okretu. Povratak je postupan i čuva odabrani zoom. U vrlo uskom prostoru kamera dobiva visinu kako bi ostala barem 1,35 m od točke koju prati.
- U provjeri #144 jedan kadar završnog udarca na vođi bio je zaklonjen. Po dopuni PM-a provjera se primjenjuje i pri odabiru filmskog kadra. Pri rezu se provjeravaju teren, čvrste prepreke i ostali borci. Kad je zadani pogled zaklonjen, prednost dobiva slobodnija strana. Kadar ostaje na toj strani tijekom udarca kako se ne bi prebacivao dok se stražari kreću. Kad su obje strane skučene, kamera se podiže i drži najmanje 3,6 m od sredine dvoboja.
- Krošnje, grane i trava ostaju nepromijenjene. Stabla dijele materijale i prikazuju se skupno. Provjera postojećih čvrstih oblika izbjegava obradu pojedinačnih krošanja, a zadržava postojeći izgled i čistine od 8 m uz waystoneove. Nema troška za Tripo ili Higgsfield.
- U Thornwallu je na istom položaju lika [deblo zaklanjalo pogled](docs/forest-camera-before.jpg), a [nakon izmjene vidi se cijeli lik](docs/forest-camera-after.jpg). Za mjerenje FPS-a kamera je zatim okrenuta na slobodnu stranu radi identičnog kadra. U krugu od 22 m oko odabranog hrasta nalazi se 11 hrastova.
- U istom Chromiumu sa softverskim iscrtavanjem na niskoj kvaliteti izmjenjivale su se verzije s `b17f107` i #145. Po verziji je mjereno deset blokova po osam kadrova. Prosjek je bio 2,73 FPS prije i 2,67 nakon izmjene. Medijan po bloku bio je 2,73 i 2,81 FPS. Zbog oscilacija nema jasnog trenda. Medijan izdvojenog izračuna kamere u šest serija po 20 000 ažuriranja bio je 2,71 µs prije i 4,05 µs poslije. Fizička grafička kartica nije testirana.
- Prvi prolazak kroz igru zastao je na jahanju. U ponovljenom pokusu smjer prije polaska odstupao je za 1,408 radijana nakon izlaska iz svetišta. U pripremi testa sada se kamera poravnava nakon uzjahivanja. Galop do kamena, udaljenost, pratitelji i spremanje i dalje se provjeravaju uz stvarne unose.

### Vizualni efekti pasiva klase (#146)

- **Ember Heart** koristi isti prag kao bonus štete. Ispod 40 % zdravlja lik tinja, a iskre se pojavljuju uz tijelo i ruku. Aktivni premaz ima prednost pri odabiru boje oštrice ili šake, pa se i dalje vidi kojim elementom igrač napada.
- **Flow** ostavlja plavi trag pri kolutanju i elementarnom izmicanju. Koristi geometriju traga zamaha s prozirnošću po vrhu kako bi se plava vidjela i na snijegu. Trag blijedi kroz 0,3 s.
- **Stoneskin** pri izravnom pogotku koji nanese štetu na 0,3 s obavija igrača kamenom ljuskom. Izmicanje, blok, pariranje i udarci koje zaustavi Echo ne izazivaju bljesak.
- **Windborn** pri skoku iz zraka zamjenjuje obični krug [vrtlogom ispod nogu](docs/windborn.jpg) koji traje 0,46 s. Visoki skok s tla zadržava dosadašnji efekt.
- Ponovno se koriste postojeće čestice, aura i trag zamaha. Pravila borbe i zapis igre ostali su isti. Nisu potrošeni krediti za Tripo ili Higgsfield.

## Napravljeno 29. prosinca 2026.

Codex je zauzet drugim projektom, pa je po Leonovoj odluci Claude preuzeo zadatke faze 8.

### Produkcijski prolaz od nove igre do Continue (#149)

- Nova skripta `npm run e2e:prod` (`tools/e2e/prod.mjs`) gradi igru, poslužuje `dist/` preko `vite preview` i za svaku klasu na čistom profilu prolazi: glavni izbornik → kreator lika → cijeli flashback bez preskakanja → intro → prvo svetište (attune) → borba u kampu → spremanje → ponovno učitavanje stranice → Continue. Adresa nema razvojnih prečaca (`?play`, `?element`).
- Zadane klase su voda i vatra (`E2E_CLASSES=earth,air` za ostale). `E2E_SKIP_BUILD=1` koristi postojeći `dist/`.
- Dugi režirani dijelovi (flashback, odlazak do svetišta i kampa) ubrzani su kroz vlastitu petlju igre s fiksnim korakom, jer headless softverski WebGL radi na nekoliko FPS-a. Unosi u vježbama su stvarne tipke.
- Rezultat: 52/52 provjera za vodu i vatru, bez grešaka u konzoli, oko 5 min 40 s. Nalazi su u završnom komentaru na #149. Glavni nalaz je panel kontrola koji je stalno otvoren i zaklanja lijevu polovicu ekrana, a obrađuje se u #151.

### Stari saveovi u pregledniku (#150)

- Četiri zapisa iz ranijih verzija u `tests/fixtures/saves/`, generirana kodom tog commita (`SaveSchema`, `bond`, `companion`): prije stvorenja (v1, 8c4f5cc), s Bonded Emberfoxom kao pratiteljem (v1, 0ca03f8), s Dunemaneom i jahanjem u trenutku spremanja (v2, a7bb010) te 2400 XP prije sustava razina (v2, 27243fe).
- `tests/oldSaves.test.ts` provjerava migraciju i ponovno spremanje bez promjena. `npm run e2e:saves` (`tools/e2e/saves.mjs`) svaki zapis učitava u produkcijsku verziju: Continue, klasa, regija, XP, razina, bodovi, vještine, sposobnosti, otkrića, pratitelj i mount, zatim putovanje kroz svetište, spremanje, reload i Continue.
- Rezultat: 52/52 provjera, bez grešaka u konzoli i bez gubitka napretka. Igrač koji je spremio igru u sedlu nakon učitavanja stoji pokraj Dunemanea, kako je predviđeno. Stari zapis s 2400 XP dobiva razinu 10, ali ne i bodove za tih devet razina, jer pravilo iz #144 ne dodjeljuje bodove kad se razina ponovno izračuna iz XP-a. Odluka o tome čeka vlasnika.

### Čitljivost HUD-a i borbe (#151)

- `npm run e2e:hud` (`tools/e2e/hud.mjs`) snima HUD u produkcijskoj verziji na 1280 × 720 i 1920 × 1080, u sve četiri regije: istraživanje, borbu u kampu i telegraf napada.
- Popravljeno: panel kontrola se tijekom borbe (neprijatelj u borbi ili lock-on) sam skloni (`Hud.setHelpSuppressed`), a postavka igrača ostaje ista. Prije je na 1280 × 720 zaklanjao lijevu polovicu bojišta, brojeve štete i natpis za interakciju.
- Popravljeno: sitni tekst HUD-a (redak oružja, ime sposobnosti, Z/R/V savjeti, imena neprijatelja, brojevi štete, combo) ima tamni obrub i punu boju, pa se čita i na svijetlom Galecrestu i snijegu Glacemerea.
- Veći nalazi koji nisu popravljeni opisani su u završnom komentaru na #151.

### Sky Trial i Skywing (#154)

- **Odluka (Leon, 29. 12.):** Sky Trial je staza prstenova u Galecrestu, a prolaz otključava Skywinga. Kušnja se pokreće na svetištu Galecresta kad je Dunemane otključan.
- `world/SkyTrial.ts`: čista logika staze. Ima 10 prstenova na petlji oko svetišta (izmjenično širi i uži krug, visina 7–21 m iznad terena), redoslijed prolaska, prolaz kroz ravninu prstena unutar polumjera, vremenski limit od 90 s i događaje `ring`, `complete` i `timeout`. Brojke su u `skyTrialConfig` (`config/mounts.ts`).
- `entities/Mount.ts`: drugi mount `skywing`.
  - Let je zaseban od kopnenog motora. Brzina krstarenja je 15 m/s, a uz Shift 25 m/s, uz vlastitu izdržljivost (`mount.wings`). Space penje, a Ctrl spušta.
  - Pod je 1,2 m, a strop 40 m iznad terena. Granica svijeta vrijedi, zidova u zraku nema. Skretanje je ograničeno na 1,9 rad/s.
  - Nakon poziva Skywing sam uzleti na 4 m. M u zraku znači meko slijetanje, a pogodak ili napad bacaju igrača iz sedla.
- `entities/SkywingView.ts`: proceduralni grifon (orlova prsa, lavlje tijelo, krila u dva dijela) koji maše krilima prema brzini i penjanju i naginje se u zavojima. Ondje je i `SkyTrialView` sa svjetlećim prstenovima, od kojih sljedeći pulsira zlatno. Za Skywinga se ne troše Tripo krediti (`mount_skywing` u manifestu ostaje neizgeneriran).
- Kamera u letu je dalje (+4,2 m). HUD pokazuje „Land“ na M i kontrole leta. Panel kontrola se u letu sklanja kao i u borbi.
- Svetište nudi Sky Trial (zaključan bez Dunemanea, „Fly again“ s najboljim vremenom nakon prvog prolaza) i odabir mounta na M kad su oba otključana.
- **Save v3:** `mount.unlocked` i `mount.skyTrialBest`. Migracija v2 → v3 prenosi Dunemanea u `unlocked`. Zapisima od prije sustava razina (#144) jednokratno dodaje bodove za razine koje je njihov XP već dosegnuo (prijedlog iz #150). Ako je razina već bila spremljena, ništa se ne dodaje. Pozicija u zraku sprema se na tlo ispod igrača.
- Testovi: `tests/skywing.test.ts` (let, slijetanje, zabrane poziva, prolaz kroz prsten, staza, kraj kušnje). Prilagođeni su testovi migracija (`save`, `mount`, `bond`, `progression`, `oldSaves`). `npm run e2e` ima novi korak `checkSkyTrial` (`E2E_ONLY=sky npm run e2e` za brzu provjeru).

### HUD sitnice iz #151 (#155)

- Panel kontrola se sam sklopi nakon 30 s igranja u sesiji (`config/hud.ts`, `helpAutoHide`), a postavka `showControls` ostaje ista. Tipka H nakon toga vraća panel do kraja sesije, a ponovni H ga gasi kao i prije. U borbi i letu panel je i dalje sklonjen.
- Imena i trake protivnika rastu s visinom prozora (`clamp`), pa su na 1920 × 1080 oko 15 px.
- Natpis „BROKEN — press F“ diže se 1,1 m iznad broja štete (`hudConfig.brokenLabelLift`), pa se više ne preklapaju.
- Redak oružja je kraći („Wayfarer Blade · 1/2/3 weapon · X sheathe“) i stane u jedan redak. Puni opis tipki ostaje u panelu kontrola.
- e2e provjerava sklapanje nakon 30 s i povratak tipkom H. Snimka: `docs/hud-151/after-155.jpg`.

### Efekti spojeva elemenata (#156)

Claude je radio umjesto Codexa, po dogovoru dok Leon ne odabere sljedeći smjer.

- `config/skills.ts`: `FusionFx` i `fusionFx` za svih šest spojeva (boje, čestice: `spiral`, `rise`, `drip`, `orbit`, prasak: `column`, `cloud`, `splash`) te `fusionLook(a, b)`.
- `render/ImbueVisuals.ts`: `FusionMotes`, svjetski bazen čestica (najviše 90) koji se puni duž oštrice ili kruži oko igrača. Sjaj i trag oružja koriste boje spoja.
- `render/AbilityFx.ts`: `fusionImpact(at, fx)` crta lijevak s prstenovima, oblak ili prasak po tlu, uz prsten i komadiće.
- `combat/CombatDirector.ts`: teški udarac s pogotkom (heavy, ender, finisher) dok traje spoj pokreće prasak jednom po napadu (`fusedBy`).
- Testovi: `tests/fusionFx.test.ts` (svaki spoj ima izgled u oba redoslijeda, nema ga za jedan element, izgledi se razlikuju).
- Snimka svih šest: `docs/fusion-fx.jpg`.

Provjera 29. 12.: `npx tsc --noEmit` u redu, `npm test` 262/262, `npm run build` u redu, `npm run e2e` 175/175 bez grešaka u konzoli.

Ograničenja: prasak se crta i kad cilj nije na tlu, a čestice su jednostavni ikosaedri bez tekstura.

## Napravljeno 2. siječnja 2027.

### Prilaz prvom prstenu u Sky Trialu (#162)

- Prvi prsten bio je postavljen bočno prema svetištu. Let kroz sredinu iz smjera u kojem kamera gleda nakon polijetanja mogao se računati kao prolaz unatrag. Na osi svetišta prolaz se nije bilježio ni u jednom smjeru.
- Prvi prsten sada je okrenut 45° između smjera od svetišta i tangente staze. Ravnina je udaljena 9,90 m od središta svetišta, pa je cijelo područje polijetanja polumjera 6,5 m na ulaznoj strani. Zadržani su položaji svih prstenova, smjer ostalih devet, rok od 90 s i nagrada.
- Novi test prije popravka izmjerio je 0 m umjesto udaljenosti veće od 6,5 m. Provjerava i jednosmjerni prolaz s obje strane svetišta i iz sredine. Zasebna lokalna simulacija leta na visinskoj karti Galecresta prihvatila je svih 217 izravnih prilaza s različitih polazišta.
- U Playwrightu prvi prsten sada traži penjanje tipkom Space i let tipkom W u početnom smjeru kamere. Prijašnji test postavljao je igrača s obje strane prstena prema smjeru samog prstena i zato nije otkrio grešku. Za ostalih devet ostaje provjera redoslijeda istim postupkom.
- Chromium Headless Shell pri povratku iz svetišta zabilježio je pomak miša od −640 piksela po širini i −330 po visini. Poput provjere Dunemanea, test jednom poravnava kameru s jahačem nakon polijetanja. Položaj i smjer jahača ostaju isti. Za usporedbu se puni Chromium može odabrati s `E2E_CHANNEL=chromium`.

### Luk i elementalne strijele (#164)

Claude je napravio luk nakon Leonove upute da se rad nastavi. Od ovog zadatka Codex je opet glavni developer.

- `config/combat.ts`: `bow` (samo counter i finisher su napadi) i `bowConfig` sa svim brojkama. Parovi su [kratki pritisak, puni hitac].
- `combat/Bow.ts`, čista logika: `BowDraw` (napinjanje i otpuštanje), `bowShot`, `crosshairPoint` (što je pod nišanom), `assistTarget` (pomoć bez ciljanja) i `insideSolid`.
- `entities/Player.ts`: `stepBow`. Sve što lik radi osim hodanja i skoka spušta luk bez hica. Izdržljivost se troši pri hicu. `shotEvent` preuzima `CombatDirector.shootBow`, a pogotke `arrowHit`.
- `combat/Projectiles.ts`: probijanje (`pierce`), zabadanje (`stuck`) i prepreke. Stabla i stijene zaustavljaju samo igračeve strijele. Strijele Archera rade kao prije.
- `entities/Enemy.ts`: `provoke()`. **Promjena za sva oružja**: pogođeni neprijatelj i suborci do 12 m kreću u borbu i izvan dometa primjećivanja. Prije su mogli mirno stajati dok ih igrač gađa kopljem.
- Animacija bez novih clipova i kredita: `bowPose` u `config/moves.ts` ide preko hodanja i trčanja. `clipTools.ts` je dobio `point` (usmjeri kost) i `up` (zakreni oružje oko njegove osi). Luk drži desna ruka, jer je ondje utor za oružje.
- Luk je proceduralni model s tetivom koja se napinje (`poseBow`). Novi zvukovi su `bowDrawn` i `arrowShot`.
- U igrivom sjećanju (flashbacku) luk je isključen, jer trening uči borbu izbliza.
- **Popravak u treningu (stariji bug):** teški ubod mačem prošao je pokraj lutke, pa je vježba ponekad brojila promašaj. Lutke su sada mete za pomoć pri ciljanju (`FlashbackStage.dummies`).
- Testovi: `tests/bow.test.ts` i nova provjera `npm run e2e:bow`.

### Provjera luka i elementalnih strijela (#164)

- Kolutanje, blok, sposobnost, promjena oružja, pogodak (i bez posrtanja), smrt, jahanje, pauza i svetište prekidaju napinjanje. Držanje tipke kroz prekid više ne pokreće drugi hitac ni ponovno zumiranje. Pauza i svetište spuštaju luk prije zaustavljanja simulacije.
- U Chromiumu je svih 12 punih hitaca u postavljene nepomične mete pogodilo za 34 štete. U svakoj regiji isprobani su 2 i 33 m bez zaključavanja te 16 m sa zaključavanjem. Na 33 m meta je bila uzbrdo u [Emberreachu](docs/bow-emberreach.jpg) i Galecrestu, nizbrdo u Glacemereu i [Thornwallu](docs/bow-thornwall.jpg). Nišan počinje provjeru 25 cm ispred tetive kako ne bi preskočio blisku metu. Zaklon ima prednost kad isti korak strijele zahvati i tijelo i prepreku. Dodatno su provjereni sudari na deset stabala i deset stijena po regiji. Echo blijedi i na dijelu linije nišana ispred igrača.
- U simulaciji je prošlo 20 kombinacija (četiri elementa i šest spojeva, kratki i puni hitac). Zrak pogađa tri mete u nizu. Tri kratka vodena hica zaledila su Brutea, a puni je razbio led.
- Pogodak preko zajedničke obrade štete uzbunjuje i suborce do 12 m. Nakon udaljavanja obični neprijatelji vratili su se kući. Pogođeni vođa sada jednom poziva dva bandita ispod pola zdravlja i kad je strijelac izvan dometa opažanja. Ranije je na 75 m izostao cijeli poziv.
- Usporedba na ravnom, 60 koraka/s, razina 1, bez premaza, obrane i izmicanja. Sedam pokušaja s 12 m, s prilaskom i lakim kombinacijama mača ili punim hicima iz mjesta. Medijani pobjeda u sekundama (luk / mač) bili su Raider 3,35 / 3,05, Archer 2,27 / 3,00 i Brute 9,52 / 12,88. Protiv Brutea luk je dobio samo 4 od 7 borbi, ostali parovi 7 od 7. Šteta nije mijenjana.
- Muški model izvodi završni hitac. Kod proceduralnog lika ispravljeni su smjer strijele i zamjena završnog hica udarcem nogom. Test treninga provjerava svih pet lakih i pet teških početaka kombinacija mačem, uključujući ubod. Nisu potrošeni krediti.
- U testu luka nakon svetišta igrač se vraća na početni položaj da stup ne zakloni metu. U testu kampa čeka se kraj kombinacije, a F mora poraziti upravo ranjivog neprijatelja. Provjera trake iskustva čeka da se iscrta pomak jer CSS animacija traje 250 ms.

### Zlatna strelica za Sky Trial (#165, 2. siječnja 2027.)

- Nakon prolaska kroz prvi prsten treba skrenuti ulijevo za više od 90°. Strelica pokazuje stranu skretanja i kad je sljedeći prsten iza kamere. Funkcija `ringArrow` računa smjer prije perspektivnog dijeljenja, koje bi zamijenilo lijevo i desno iza kamere. Ako je središte točno iza kamere, oba su smjera jednako duga pa strelica pokazuje udesno.
- `SkyTrialView.guide` provjerava ulazi li prsten u kadar. Strelica se skriva i tijekom pauze, na otvorenom svetištu te kad kušnja završi. Prikaz je napravljen u CSS-u, bez novih modela i kredita.
- Snimke nakon prvog prstena na [1280 × 720](docs/sky-guide-1280.jpg) i [1920 × 1080](docs/sky-guide-1920.jpg) pokazuju da strelica ne prekriva zdravlje, vrijeme ni broj prstena. Test u Chromiumu provjerava i položaj na zaslonu, pauzu, nastavak, okret prema prstenu i kraj kušnje.

### Prolazak kroz prsten s krive strane (#166, 2. siječnja 2027.)

- `SkyTrial.step` šalje događaj `wrongWay` s indeksom sljedećeg prstena. Za prolazak unatrag koristi isti izračun presjeka kao za ispravan prolazak, sa zamijenjenim krajevima putanje. Let pokraj ruba ili kroz neki kasniji prsten ne aktivira oznaku. Redoslijed, radijus, rok i nagrade ostali su isti.
- `SkyTrialView` na 1,5 s promijeni boju prstena i pomiče osam zlatnih strelica u smjeru prolaska. Tamni obrub pomaže na svijetloj pozadini. Ispravan prolazak odmah uklanja oznaku. Pauza zaustavlja animaciju. Prikaz je izrađen u kodu bez novih modela i kredita.
- Testovi pokrivaju i zaustavljanje na ravnini prstena, istek vremena u istom koraku, smjer animacije i uklanjanje oznake. U Chromiumu je nakon obilaska i obrnutog prolaska [brojač ostao na drugom prstenu](docs/sky-wrong-way.jpg). Nakon ispravnog pokušaja kušnja je završena sa svih deset prstenova i uobičajenom nagradom.

### Neuspjeh i ponavljanje Sky Triala (#167, 2. siječnja 2027.)

- U Playwrightu se dva pokušaja prekidaju nakon prvog prstena. Za istek se sat kušnje pomakne na 0,05 s prije kraja, a za silazak se pritisne M. Oba puta igra sama vraća lika pješice do svetišta, uklanja stazu, strelicu i brojač te zadržava Dunemanea bez novog XP-a, rekorda ili otključavanja.
- Oba ponovna pokušaja pokreću se tipkom E na mjestu povratka. Provjera traži deset vidljivih prstenova, prvi aktivan prsten i punih 90 sekundi. Za prolazak kroz prsten test čeka da simulacija obradi položaje s obje strane. Brojač pomiče igra.
- Nakon prve pobjede svetište prikazuje rekord. U drugom prolasku sat kreće od prvog rezultata uvećanog za pet sekundi kako bi drugi rezultat sigurno bio sporiji. Nakon obje pobjede i ponovnog učitavanja zapisa ostaju točno jedno otključavanje Skywinga, ukupno 120 dodatnih XP-a i brže vrijeme.
- Prvi pokušaj ponavljanja zaustavila je postojeća zabrana polijetanja tijekom borbe. Prelet je uzbunio Raidera i Archera. Test prije drugog leta vraća kamp u mirno stanje kao i prije poziva Skywinga nakon učitavanja zapisa. Pravila igre i format spremanja nisu mijenjani.

### Odgovor na gađanje izdaleka (#168, 2. siječnja 2027.)

- Od 22 m pogođeni borci kreću u cik-cak čim se oporave od pogotka. Vođa povremeno skrene u stranu. Na putu zaobilaze debla i stijene, zatim nastavljaju prema igraču. Posljednjih 7,5 m trče ravno ako je put slobodan. Raider može od 6,6 m zadržati zalet kroz prvi zamah. Ostaju najava, prekid pogotkom, jedno mjesto za napadača i postojeća šteta.
- Archer može primijetiti nadolazeću strijelu na zadnjih 16 m putanje i krenuti prema strijelcu prije pogotka. Provjerava smjer, visinu i vrijeme leta jer mu jedan puni pogodak već slomi gard. Puca tek u svom dometu. Početna borba izbliza, šteta luka i otpornost svih meta ostaju iste.
- Udaljenost potjere određuje prvi udaljeni hitac. Granica od doma mete je udaljenost do igrača u tom trenutku uvećana za 10 m, najmanje 32 i najviše 96 m. Igrač koji izađe iz tog kruga prekida potjeru. Povratak i ponovno postavljanje kampa brišu proširenje.
- Usporedba s `b07c228` ponavlja uvjete iz #164 na ravnom, 60 koraka/s, razina 1, zrak, bez premaza, do 46 s po borbi. Naredba `npx tsx tools/bench/arrowPursuit.mjs 50` pokreće 50 pokušaja po paru s istim početnim brojevima na obje verzije. Mač prilazi i veže lake udarce. Luk puca punom snagom, s pomoći pri gađanju običnih meta do 35 m i praćenjem prsa nišanom na 55 i 75 m te protiv vođe s dva moguća pojačanja. Nakon prekida strijelac otpusti tipku i ponovno napne luk kad može. Time se izbjegava trajno držanje prekinutog hica u staroj simulaciji.

| Meta | 12 m, medijan pobjede u s, luk / mač, obje verzije | 35 m, bez štete prije → poslije | 55 m, bez štete | 75 m, bez štete | 35 m u pokretu, pobjede |
| --- | --- | --- | --- | --- | --- |
| Raider | 3,35 / 3,10 | 50 → 11 | 50 → 50 | 50 → 50 | 50 → 50 |
| Archer | 2,27 / 2,98 | 50 → 15 | 50 → 50 | 50 → 50 | 50 → 50 |
| Brute | 9,52 / 12,41 | 50 → 0 | 50 → 50 | 50 → 50 | 50 → 50 |
| Vođa | bez pobjede s oba oružja | 16 → 0 | 50 → 0 | 50 → 0 | 50 → 50 |

- Od 200 borbi iz mjesta na 35 m broj pobjeda bez štete pao je sa 166 na 26. U prosjeku je igrač nakon izmjene izgubio 10,9 zdravlja protiv Raidera, 8,4 protiv Archera, 41,5 protiv Brutea i 147,1 protiv vođe. Protiv vođe iz mjesta pobijedio je 23/50 na 35 m, 32/50 na 55 m i 42/50 na 75 m. U pokretu se igrač kreće bočno, na manje od 8 m uzmiče, a na manje od 4 m izmiče najavljenom napadu. Dobio je 200/200 borbi, od toga 142 bez štete.
- Testovi provjeravaju odabir ponašanja, nastavak prilaska nakon prepreke, rezervaciju napada, domet Archera i povratak kući. U Chromiumu pogođeni Raider na 30 m nakon posrtanja skreće u stranu i smanjuje udaljenost. Bez novih modela, kredita i promjena zapisa igre.

### Prelet kampa i povratak sa Sky Triala (#169, 2. siječnja 2027.)

- Neprijatelj koji miruje ili se vraća kući ne primjećuje igrača tijekom kušnje. U slobodnom letu granica je 6 m iznad pojedinog neprijatelja. To je iznad uobičajenog polijetanja na 4 m, a ispod visine središta završnog prstena u odnosu na obližnje stražare. Hodanje, skok i jahanje na Dunemaneu zadržavaju dosadašnje pravilo.
- Promjena vrijedi samo za uočavanje. Pogodak i dalje uzbunjuje neprijatelja, a visina leta ne prekida borbu niti mijenja povratak kući. Poziv mounta i početak kušnje ostaju zabranjeni u borbi.
- Uklonjena su oba ručna resetiranja kampa iz `checkSkyTrial`. Prvi prolaz bez resetiranja pokazao je zašto je mjesto slijetanja važno. Kad igrač prođe kroz zadnji prsten, kušnja završava iznad ruba kampa. Spuštanje na tom mjestu ulazi u domet protivnika i sprječava novi pokušaj. Test sada oba puta leti tipkom W do svetišta i slijeće tipkom M. Do ponavljanja dolazi bez premještanja lika nakon pobjede.
- Playwright provjerava miran kamp na 3 m u kušnji i 16 m u slobodnom letu, uzbunu na 3 m u slobodnom letu i odbijanje nove kušnje tijekom borbe. Šest novih jediničnih testova pokriva granicu visine na povišenom terenu, kraj kušnje, već izazvanog protivnika, povratak u kamp i poziv pojačanja. Staza, nagrade i format zapisa ostaju isti. Bez novih modela i kredita.

## Zadnja automatizirana provjera

2. siječnja 2027. (#169)

| Provjera | Rezultat |
| --- | --- |
| `npx tsc --noEmit` | bez grešaka |
| `npm test` | 312/312 u 31 datoteci |
| `npm run e2e:bow` | 22/22 pri provjeri #168, uključujući bočni prilaz Raidera |
| `npm run build` | prolazi |
| `E2E_CHANNEL=chromium E2E_ANGLE=gl-egl E2E_QUALITY=low npm run e2e` | 200/200 bez grešaka u konzoli |
| `E2E_ONLY=sky E2E_CHANNEL=chromium E2E_ANGLE=gl-egl E2E_QUALITY=low npm run e2e` | 34/34, uključujući prelete u kušnji i slobodnom letu te ponavljanje bez resetiranja kampa |

Prije izmjene staze ponovljena je provjera `E2E_ANGLE=gl-egl E2E_SKIP_BUILD=1 npm run e2e:saves` na svježem produkcijskom buildu s grane `dev` (52/52 na četiri stara zapisa). Uz luk (#164) ponovno su prošli cijeli `e2e` (175/175, prije spajanja s #162), `e2e:prod` (52/52) i `e2e:saves` (52/52). Nakon spajanja ponovljeni su `E2E_ONLY=sky` i `e2e:bow`. Posljednja provjera `e2e:hud` (24 snimke) bila je 29. prosinca 2026.

## Poznata ograničenja

- Nakon zadnjeg prstena odmah počinje slobodan let. Slijetanje ispod prstena može uzbuniti kamp. Za ponavljanje doleti do svetišta na visini ili se udalji dok već započeta potjera ne prestane.

- Oznaka pogrešnog prolaska nalazi se na samom prstenu. Kad igrač odleti dalje i prsten izađe iz kadra, do njega vodi strelica uz rub zaslona iz #165.

- Efekti spojeva (#156): prasak se crta na položaju neprijatelja i kad nije na tlu; čestice su jednostavni ikosaedri bez tekstura.

- Pri klizanju uvodni titl Echoa može nakratko prekriti trag pri nogama lika na 1280 × 720. Snimke pasiva pregledane su na niskoj kvaliteti bez blooma.
- U prvih 30 s igre panel kontrola na 1280 × 720 još prekriva lijevi kraj titla Echoa, a zatim se sam sklopi (#155).
- Strelica prati položaj prstena u odnosu na kadar. Ne provjerava zaklanja li ga teren. Procjena vidljivosti koristi kuglu oko prstena pa se pri pogledu sa strane strelica može sakriti malo prije nego što se vidi rub.
- Skywing nema sudara u zraku pa može proći kroz krošnje i stijene, a kamera se pri tome može naći u krošnji. Nema borbe iz zraka. Staza je ista petlja oko svetišta Galecresta. Lebdeći otoci nisu prava prepreka.

- Kamera koristi približne oblike prepreka. Rubovi krošnji i sitno raslinje mogu nakratko zakloniti dio kadra. Borac koji naknadno uđe u već odabrani kadar završnog udarca može proći ispred kamere.

- Proceduralni efekti i ambijent su mono, bez prostornog pozicioniranja i glazbe. Mjerenje signala u pregledniku ne provjerava subjektivni odnos glasnoća na zvučnicima i slušalicama.

- Dunemane je kopneni proceduralni model. Nema borbe iz sedla. Sudare rješava proširena kapsula, pa se njuška i rep mogu preklopiti s rubom prepreke. Sadašnje regije nemaju prohodne interijere. Blizina prepreka blokira poziv, a za buduće interijere predviđen je `CollisionWorld.indoorsAt`.

- Stvorenja imaju po jedno stalno stanište u svojoj regiji. Čaplja hoda uz obalu, nema leta ni plivanja. Modeli su proceduralni. Visoka trava mjestimično zaklanja manja stvorenja.

- Flashback je režirana scena na ograničenom prostoru. Izlazak izvan kruga od 10 m vraća igrača na vježbalište. Pukotina i tornjevi služe prikazu priče. Borba završava pobjedom nad dvojicom vojnika ili nakon 62 sekunde. Živi Echo koristi proceduralne animacije.

- Praćenje je lokalno. Na teškom terenu moguć je vidljiv pomak pri povratku do igrača. U ovoj fazi nema borbene uloge pratitelja. Putovanje među regijama i dalje ide preko shrinea. Waystone se pali prilaskom i obnavlja igrača.

- Echo lokalno obilazi zapreke koje imaju koliziju. U gustom sklopu stijena može zaostati dok ne nađe prolaz ili se vrati bljeskom. Razmak između replika i zadnja replika vrijede tijekom igranja i putovanja. Continue započinje nov razgovor.

- Greenhood Bandit je testni model. Plašt se pri dubljem pregibu može presijecati s nogama. Pri brzim promjenama smjera oslonac stopala može kratko kliznuti jer postoji samo hodanje prema naprijed.
- Vođa, Archer i Brute koriste Raiderov Tripo model i animacije. Vođa je viši i širi, s tamnijom odjećom i proceduralnom sjekirom. Vlastiti model s koncepta još nije izrađen. Napinjanje luka je početak `chop` clipa, pa ne izgleda kao pravo gađanje lukom. Luk je u desnoj ruci, a Archer nema tobolac.
- Muški lik ima samo animacije kretanja. U borbi i pri bacanju sposobnosti koristi proceduralne zamjene, pa izgleda slabije. Borbene animacije za njega koštaju ~150 kredita (krediti se čuvaju, testira se sa ženskim likom).
- Tripo animacije nisu rađene za mač (slash i chop su udarci bez oružja), pa zamasi nisu savršeno usklađeni s oštricom.
- Echo, oružje, shrine i waystoneovi su proceduralni (Tripo propsi iz manifesta nisu generirani).
- Regije nisu povezane u jedan svijet. Putuje se preko shrinea, uz učitavanje regije.
- Tripo nema preset animacije za avian rig, a quadruped ima samo `walk`. Animacije stvorenja i mountova bit će dijelom proceduralne.
- Svaki Tripo lik ima samo jednu frizuru. Dodatne frizure trebaju zasebne Tripo meshe kose (krediti).
- Headless Chromium sa softverskim GL-om vrti igru na nekoliko FPS-a, pa e2e koristi polling i traje nekoliko minuta. Na pravom GPU-u igra je glatka.
- Na razini 10 XP se i dalje bilježi. Traka je puna i daljnji XP ne dodjeljuje bodove. Novi lik zasad može dobiti devet bodova iz razina i četiri na svetištima, pa mora birati koje elemente želi razvijati.
- Nove kretnje su sastavljene od postojećih Tripo clipova (zrcaljenje, dijelovi, overlay kostiju), pa nisu glatke kao pravi mocap. Najslabiji su kroše (ruka ne ide u pravi luk) i udarci mačem, jer je osnovni `slash` nizak, dvoručni rez. Overlayi se lako mijenjaju u `config/moves.ts`.
- Muški lik nema borbene clipove, pa za njega kombinacije padaju na proceduralne zamjene.
- Bandit i vođa povezuju dva zamaha. Ostali neprijatelji biraju pojedinačne napade.
- Bacanje koplja nema posebnu animaciju bacanja (overlay na dijelu `slash` clipa).
- Luk: pri ciljanju u hodu unatrag ili bočno noge i dalje igraju hod prema naprijed. Na otvorenom s preciznim praćenjem prsa obične mete na 55 i 75 m i dalje padaju bez štete u svih 50 pokušaja po paru. Izmjena #168 pokriva prvenstveno 35 m i vođu. Zaobilaženje prepreka je lokalno i ne planira put kroz gustu skupinu stijena. Strijele se ne zabadaju u tijela.
- Nove poze (salto, iskorak, gesta, klizanje, stup, lebdenje) su overlayi na idle clipu, pa nemaju zamah pravog mocapa. Gesta preko oštrice je približna: lijeva ruka prelazi preko oštrice, ali je ne dodiruje točno.
- Ledena ljuska je jednostavan prozirni ikosaedar oko neprijatelja, a ne led koji prati oblik tijela.
- Spajanje elemenata zbraja učinke oba elementa. Spojevi nemaju posebne efekte (npr. Flame Vortex nema vlastiti vrtlog vatre), samo ime i izmjenu boja.
- Neprijatelji ne koriste elemente. Bandit se izmiče nakon oporavka od udarca, a Archer kad mu se igrač približi.



## Sljedeći koraci

PM je prihvatio #15 i otvorio #16–#18 za fazu 6. U prethodnom ručnom prolazu prema Leonovoj uputi obrađen je samo #19. PM je prihvatio #16, #19 i #17. PM je prihvatio i #18 i #143. PM je prihvatio #140, #141, #142 i #144. Implementirani su kamera (#145) i efekti pasiva (#146). Faza 8 (#149, #150, #151) je provjerena 29. prosinca. Sky Trial sa Skywingom napravljen je u #154, pa je faza 6 gotova. HUD sitnice su riješene u #155. Efekti spojeva elemenata napravljeni su u #156. Izravan ulaz u prvi prsten ispravljen je u #162. PM je prihvatio #162 i #163. PM je prihvatio provjeru luka (#164). PM je prihvatio strelicu prema prstenu (#165). PM je prihvatio oznaku smjera (#166). PM je prihvatio provjeru neuspjeha i ponavljanja kušnje (#167). PM je prihvatio odgovor na gađanje izdaleka (#168), uključujući preostalu prednost preciznog gađanja s 55 i 75 m. Nakon preleta iznad kampa u Sky Trialu (#169) slijede noge pri ciljanju lukom (#170) i prostorni zvuk (#171).

1. Vlasnik isproba Gale Rush s 10 s i pasive, posebno osjećaj klase zraka (dupli skok, upravljanje u zraku, ulančavanje skoka i Gale Rusha). Brojke su u `config/passives.ts`, a cooldown u `config/abilities.ts`. Ako vlasnik ipak želi 2 iskoraka zaredom, to je `dashCharges` u `config/skills.ts`. Ako i ostale prve vještine trebaju 10 s, to je jedna promjena po elementu (`cooldown` i `fixedCooldown`).
2. Let za klasu zraka (vlasnik: "kasnije"), nadogradnja Windborna.
3. Vlasnik isproba razradu vještina: osjećaj duplog skoka i lebdenja (`mobilityConfig`), Gale Rush, elementalna izmicanja (`elementDodge`), trajanje i izgled elementa na oružju (`imbueConfig`, `render/ImbueVisuals.ts`) te spajanje na razini 5. Za brzo isprobavanje razina: u konzoli `__fourfold.player.abilities.upgrade('fire', 99)` (ponoviti do razine 5).
4. Vlasnik pogleda efekte spojeva (#156) u igri; boje, gustoća čestica i veličina praska su u `fusionFx` u `config/skills.ts`.
5. Vlasnik isproba proširenje borbe: osjećaj kombinacija (brojke su u `config/combat.ts`, izgled u `config/moves.ts`), tajming parryja (`combatConfig.block.parryWindow`), bacanje koplja, dupli i visoki skok (`config/skills.ts`) i razine vještina na shrineu.
6. Ako neki udarac izgleda loše, prilagoditi overlay ili dodati Tripo clipove `box_03` i `front_kick_02` (oko 20–30 kredita, samo uz dogovor).
7. Vlasnik isproba luk (#164): brzinu napinjanja, štetu i osjećaj ciljanja. Brojke su u `bowConfig` u `config/combat.ts`, a kamera pri ciljanju u `cameraConfig.aim`.
8. Isprobati razmak između replika pri istraživanju, položaj Echoa u kampu i ravnotežu zaštite (T i automatsko spašavanje).
9. Vlasnik isproba Sky Trial (osjećaj leta, vremenski limit od 90 s, raspored prstenova). Brojke su u `config/mounts.ts` (`skywing`, `skyTrialConfig`).
10. U fazi 7 dovršeni su igrivi tutorial, osnovni zvuk, progresija, kamera i efekti pasivnih sposobnosti. Završna provjera faze 8 dovršena je 29. prosinca 2026.
11. Kad se krediti odobre: `enemy_archer` i `enemy_brute` (promijeniti `assetId`), Tripo propsi i borbene animacije za muški lik.

## Handoff za novi chat

1. Kod je u `assassuto/`, grana `dev`. Prvo pročitaj ovaj dokument, `README.md` i plan u GDD-u (vlasnik ga je poslao u chatu: "PROJECT FOURFOLD Game Design Document v1.0").
2. Pokretanje: `npm install && npm run dev`. Testovi: `npm test`, `npm run e2e` (screenshotovi u `tools/e2e/out/`), `npm run build`.
3. Tripo: prije svakog generiranja pokreni `--dry-run`, a stanje kredita provjeri prije i poslije (`--balance`). Nikad ne pokreći `--regenerate` bez dogovora s vlasnikom.
4. Faza 4: sposobnosti su u `config/abilities.ts` i `combat/Abilities.ts`, a efekte primjenjuje `CombatDirector.applyAbility`. Neprijatelji su u `config/enemies.ts` (`campRoster` određuje sastav kampa), a otkrića u `config/discovery.ts` i `Game.updateDiscovery`.
5. Proširenje borbe: kombinacije su u `WeaponDef.combos`, a nove kretnje u `config/moves.ts` (overlayi) i `animation/clipTools.ts` (zrcaljenje, overlay, `aim`). Vještine i razine su u `config/skills.ts` i `combat/Abilities.ts`, bacanje koplja u `combat/ThrownSpear.ts` i `CombatDirector.stepSpear`.
6. Elementalne vještine: brojke su u `config/skills.ts`. Učinke elementa na udarce računa `combat/imbueEffects.ts`, a primjenjuje ih `CombatDirector` (`playerHits`, `applyImbue`, `explode`, `stoneSpike`, `rushSpin`, `elementDodge`, `slideHits`). Izmicanja i lebdenje su u `Player` (`startElementDodge`, `stepGlide`), zaleđivanje u `Status.ts` i `Enemy.freeze`, a izgled oružja u `render/ImbueVisuals.ts`.
7. Važne granice: gameplay ne dira Three.js direktno, nego ide preko `CharacterView`, `CollisionWorld` i EventBusa. Sve brojke idu u `src/config/`. Tekst u igri je na engleskom. 3D modeli dolaze samo iz Tripa (bez Quaterniusa ili drugih paketa), preko `assets-src/manifest.json`. Tajne idu samo u `.env`.
8. Pasivi klase su u `config/passives.ts`. Klasa je `AbilityState.affinity` (getter `passive`). Windborn se primjenjuje u `AbilityState.mobility` i `Player` (`stepGlide`, `stepCast`), Ember Heart i Stoneskin u `CombatDirector` (`playerHits`, `damagePlayer`), Flow u `Stamina.regenScale` i cijeni kolutanja u `Player`.
9. Zadatke uzimaj prema `AGENTS.md` iz GitHub Issues s oznakama `assassuto` i `codex`. Za usporedbe trajanja zamaha vidi `tests/elements.test.ts` (#10).
10. Bandit (#11) koristi `followUp` u `config/enemies.ts` i `startSwing` u `entities/Enemy.ts`. Od #19 koristi `enemy_bandit` i vlastite reakcije. Testovi su u `tests/bandit.test.ts`, a snimka u `tools/e2e/out/21-bandit.png`.
11. Vođa (#12) koristi `banditLeader` i `chiefCamp` u `config/enemies.ts`. Za novi model nakon pripreme asseta promijeni samo `banditLeader.assetId` u `enemy_bandit_leader`. Faze vodi `Enemy`, pojačanja i stanje pobjede `CombatDirector`, a traku `CombatHud`. Testovi su u `tests/chief.test.ts` i `checkChief` u `tools/e2e/smoke.mjs`.
12. Zaštitu vodi `combat/EchoProtection.ts` na igraču, brojke i replike su u `config/echo.ts`. `CombatDirector.damagePlayer` povezuje štit i spašavanje s `resolveHit`, a `render/EchoShield.ts` crta efekte.
13. Za #14 pogledaj `entities/EchoFollow.ts` (kretanje), `entities/EchoDialogue.ts` (odabir replike i red događaja) i `config/echo.ts` (tekstovi i brojke). `Game.updateEcho` šalje `echoLine` preko EventBusa do `CombatHud.say`. Točke interesa puni `Region.sights`. Testovi su u `tests/echoFollow.test.ts`, `tests/echoDialogue.test.ts` i `tools/e2e/smoke.mjs`.
14. Za #19 su izvori u `assets-src/source/enemy_bandit/`, pretvorba u `tools/assets/bandit.py`, postavke kostura u `config/characters.ts` i testovi modela u `tests/banditAsset.test.ts`. Za novu verziju ponovi postupak iz README-a i provjeri duljinu koraka, smjer trčanja i položaj šaka. U Playwrightu zadnji dio `tools/e2e/smoke.mjs` provjerava model, oba zamaha, reakciju na pogodak, kolut i smrt.
15. Za #17 učitaj stanje funkcijom `loadBond` iz `src/creatures/bond.ts`. Proslijedi `stepBond` vrijeme igre i stanje okoline, a za uputu koristi `canOfferHand`. Postavi `offerHand` samo pri novom pritisku E nakon razrješenja prioriteta interakcija. Prije spremanja pozovi `saveBond`. Za #18 koristi `isBonded` pri odluci može li igrač pozvati pratitelja.
16. Za #17 pogledaj `src/creatures/encounter.ts` i `src/entities/EmberfoxView.ts`. `Game.stepFox` povezuje igrača, borbu, dijalog i efekte. `Game.captureSave` sprema odnos. Za #18 ponovno upotrijebi prikaz i `src/physics/path.ts` te izbjegni istodobno prikazivanje istog stvorenja kao pratitelja i na čistini. Playwright provjera je u `checkEmberfox`.
17. Za #18 vidi `src/creatures/companion.ts`, `companionConfig` u `src/config/creatures.ts` i `Game.placeFox`. Poziv prolazi kroz `Game.callFox`, a `Game.updateCompanion` koristi položaj Echoa nakon njegova pomaka. `CombatDirector` provjerava pogotke. Testovi su u `tests/companion.test.ts` i `checkCompanion` u `tools/e2e/smoke.mjs`. Tijekom uvoda poziv pratitelja je isključen.
18. Za #143 vidi `src/story/Flashback.ts` (redoslijed, uvjeti i pomoć), `Game.updateFlashback`, `FlashbackStage` i `FlashbackOverlay`. Samo nova igra s uvodom ulazi u sjećanje. Nakon završetka ponovno se učitava izvorni svijet. Playwright u `checkFlashback` ubrzava simulaciju između unosa bez mijenjanja redoslijeda priče, a `checkReplay` provjerava preskakanje.
19. Za #140 vidi `creatures` i `creatureId` u `src/config/creatures.ts`. `CreatureEncounter` i `loadBond` primaju podatke o staništu. U `Game` stari `placeFox` i `stepFox` sada su `placeCreatures` i `stepEncounter`. `wildView` i `companionView` odvojeni su kako bi gostujući pratitelj mogao biti uz lokalno stvorenje. Provjere su u `tests/creatures.test.ts` i `tools/e2e/smoke.mjs`.
20. Za #141 vidi `src/config/mounts.ts`, `src/entities/Mount.ts` i `MountView.ts`. Kad postoji pripremljen model u runtime manifestu, postavi `dunemane.assetId` na `mount_dunemane`. Do tada se koristi proceduralni prikaz. Poza je u `config/moves.ts`. `Player.receiveHit` obrađuje silazak prije odbačaja. U `tests/mount.test.ts` su uvjeti, kretanje, šteta i spremanje, a `checkMount` u `tools/e2e/smoke.mjs` koristi stvarne tipke i putovanje.
21. Za #142 vidi `src/config/audio.ts` (efekti, elementi, podloge, ambijenti), `src/audio/synthesis.ts` i `src/audio/AudioManager.ts`. Za snimku iz `public/audio/` zamijeni pojedini opis zvuka s `{ file: 'audio/primjer.ogg' }`. `tests/audio.test.ts` provjerava i predmemoriju dekodiranih snimki. U `tools/e2e/smoke.mjs` funkcija `checkAudioSettings` mjeri signal na izlazu Master preko `AnalyserNode`.
22. Za #144 pragovi i bonusi su u `src/config/progression.ts`. `entities/Progression.ts` računa razine i popust, `Game.awardXp` obrađuje nagrade, a `Player.applyLevel` postavlja maksimume. `CombatDirector` šalje `weaponHit` samo za uspješne izravne pogotke. `CombatHud.setProgress` prikazuje XP, a `Hud.setMastery` prikazuje vještine oružja. Za provjere vidi `tests/progression.test.ts` i `checkChief` u `tools/e2e/smoke.mjs`.
23. Za #145 vidi `src/physics/cameraCollision.ts` za presjek dužine i konačnog cilindra te upit u mrežu. Postavke su u `src/config/camera.ts`. `CameraRig.update` vodi orbitu, a `CameraRig.finisher` bira filmski kadar pri rezu. Provjere su u `tests/camera.test.ts` i `checkForestCamera` u `tools/e2e/smoke.mjs`.
24. Za #146 postavke efekata su u `passiveFx` u `src/config/passives.ts`. `CombatDirector.damagePlayer` pokreće Stoneskin, a `CombatDirector.render` povezuje ostale pasive s `AbilityFx` i `ImbueVisuals`. Prozirnost traga vode određuje `SwingTrail`.
25. Za #162 vidi `skyTrialCourse` u `src/world/SkyTrial.ts`, `tests/skywing.test.ts` i `checkSkyTrial` u `tools/e2e/smoke.mjs`. Pokreni `E2E_ONLY=sky npm run e2e` za izdvojenu provjeru leta. Kod promjene radijusa svetišta ili položaja starta provjeri da sva polazišta ostaju ispred prvog prstena.
26. Za #164 pogledaj `Player.lowerBow`, `BowDraw.cancel`, `EchoFollow.step`, `PlaceholderHumanoid.applyBow` i poziv pojačanja u `Enemy.step`. Regresije pokrivaju `tests/bow.test.ts`, `tests/chief.test.ts`, `tests/echoFollow.test.ts` i `npm run e2e:bow`. Za puni Chromium postavi `E2E_CHANNEL=chromium`.
27. Za #165 vidi `src/ui/ringArrow.ts`, `SkyTrialView.guide`, `Hud.setRingArrow` i `.ring-arrow` u `src/style.css`. Smjer je pokriven u `tests/ringArrow.test.ts`, a prikaz u `checkSkyTrial` u `tools/e2e/smoke.mjs`. Nakon promjene položaja traka zdravlja i vremena ponovno provjeri obje rezolucije.
28. Za #166 trajanje određuje `skyTrialConfig.wrongWaySeconds` u `src/config/mounts.ts`. Događaj `wrongWay` iz `SkyTrial.step` obrađuje `Game.stepSkyTrial`. Lokalna os +Z prstena u `SkyTrialView` pokazuje smjer u kojem prolazak vrijedi. Provjere su u `tests/skywing.test.ts` i `checkSkyTrial` u `tools/e2e/smoke.mjs`.
29. Za #167 pokreni `E2E_ONLY=sky npm run e2e`. U `checkSkyTrial` u `tools/e2e/smoke.mjs` funkcija `crossRing` vodi jahača kroz prsten, `retryAfter` provjerava povratak bez premještanja lika u testu, a `recordIntact` uspoređuje XP, otključavanje i rekord prije i nakon učitavanja.
30. Za #168 pogledaj `src/ai/ArrowPursuit.ts`, `Enemy.pursueArcher`, `CombatDirector.stepProjectiles` i `aiConfig.arrowPursuit` u `src/config/enemies.ts`. Pokreni `tests/arrowPursuit.test.ts` kroz Vitest, `npm run e2e:bow` i `npx tsx tools/bench/arrowPursuit.mjs 50`. Za usporedbu s ranijom verzijom kopiraj istu skriptu u njezin `tools/bench/`.
31. Za #169 vidi `aiConfig.flyoverHeight` u `src/config/enemies.ts`. `Game` šalje stanje kušnje u `CombatDirector.step`, a `Enemy.step` uspoređuje visinu jahača s visinom neprijatelja samo pri uočavanju. Pokreni `tests/flyover.test.ts` kroz Vitest i `E2E_ONLY=sky npm run e2e`. Funkcije `flyOverCamp` i `landByShrine` u `checkSkyTrial` provjeravaju oba načina leta i povratak do svetišta bez resetiranja neprijatelja.
