# Project Fourfold

Third-person fantasy akcijski RPG za desktop browser, smješten u svijet četiri elementa (vatra, voda, zemlja, zrak). Igrač stvara lika, bira element i Echo duha čuvara, pa kreće u avanturu u jednoj od četiri regije. Projekt se radi po GDD-u u fazama. Gotove su **faze 1–5 od 8** prvog igrivog vertical slicea.

**Faza 6 je gotova.** Svaka od četiri regije ima svoje stvorenje. Nakon stjecanja povjerenja tipkom **B** pozovi ili otpusti [pratitelja](docs/emberfox-companion.png), a tipkom **N** odaberi sljedećeg. Kad se sprijateljiš s prvim stvorenjem, na svetištu otključaj [Dunemanea](docs/dunemane.jpg) za jahanje, a zatim u Galecrestu u Sky Trialu osvoji letećeg [Skywinga](docs/skywing.jpg).

## Nova igra

Nakon kreatora slijedi [trening sa živim Echoom](docs/flashback-training.jpg) u početnoj regiji. Uobičajeni prolazak traje oko pet do osam minuta. Klikni u prizor za upravljanje kamerom. Hodaj tipkama WASD, trči uz Shift i skoči razmaknicom. Lijevi i desni klik ili J i K služe za lagani i teški udarac u drvenu metu. Drži Q za blok, a za parry ga pritisni kad se prsten skupi. Izmakni se tipkom C i iskušaj svoju sposobnost tipkom R. Nakon uspjeha možeš prijeći na iduću vježbu tipkom E. Nakon [potresa](docs/flashback-quake.jpg) brani se uz Echoa. Tab zaključava metu.

Esc otvara pauzu. **Continue** uvijek vodi u sadašnjost, čak i nakon izlaska usred treninga. Kad prvi put završiš cijelo sjećanje, sljedeća nova igra u istom pregledniku nudi **Skip flashback** (Enter). Razmaknica preskače zasebni uvodni prizor u sadašnjosti. Razvojni prečac `?play` ne otključava preskakanje.

## Pokretanje

```bash
cd assassuto
npm install
npm run dev          # igra na http://localhost:5173
```

Ostale naredbe:

```bash
npm test             # jedinični testovi (Vitest): fizika, save, Tripo, pipeline, borba, sposobnosti, strijele, AI, zvuk, progresija
npm run e2e          # Playwright: izbornik i zvuk → kreator → flashback → intro → igra → save/continue → borba → sposobnost, Archer, Brute → shrine, waystone, putovanje → sve 4 regije i stvorenja → Bandit → Emberfox → promjena pratitelja, putovanje, jahanje do waystonea i Continue, screenshotovi u tools/e2e/out/
E2E_ONLY=sky npm run e2e  # Sky Trial u Playwrightu, prelet kampa, istek vremena, silazak, ponavljanje, jednokratna nagrada i rekord nakon učitavanja
npm run e2e:prod     # produkcijska verzija (build + vite preview), bez razvojnih prečaca: kreator → cijeli flashback → intro → prvo svetište → borba u kampu → save → reload → Continue, za vodu i vatru; tablica trajanja i snimke u tools/e2e/out/prod/
npm run e2e:saves    # stari saveovi iz tests/fixtures/saves/ (v1 i v2) u produkcijskoj verziji: Continue, putovanje, save, reload
npm run e2e:bow      # luk u igri: napinjanje, ciljanje, pogodak u glavu, pogodak izdaleka, strijele s elementom i finisher, snimke u tools/e2e/out/bow/ (oko minute)
npx tsx tools/bench/arrowPursuit.mjs 50  # usporedba mača i luka na 12 m te luka na 35, 55 i 75 m, 50 pokušaja po paru
npm run e2e:hud      # snimke HUD-a za #151: 1280×720 i 1920×1080, sve četiri regije, istraživanje, borba i telegraf, u tools/e2e/out/hud/
npm run build        # provjera tipova + produkcijski build u dist/
```

Ako je SwiftShader na Linuxu prespor, uz podršku za Mesa EGL pokreni `E2E_ANGLE=gl-egl npm run e2e`. Za sporije računalo koristi `E2E_ANGLE=gl-egl E2E_QUALITY=low npm run e2e`. To uključuje nisku kvalitetu u igri, pola razlučivosti pri istoj veličini sučelja i dulje čekanje na kadrove. Sve provjere ostaju uključene. Ako Chromium Headless Shell zastaje pri povratku iz svetišta, dodaj `E2E_CHANNEL=chromium` za puni Chromium iz Playwrighta u headless načinu rada.

Za razvoj: `?play&element=fire|water|earth|air` preskače izbornik i kreira testnog lika (prepisuje save!), `&body=masculine` bira tijelo, `?quality=low` isključuje sjene i bloom.

### Tripo modeli (3D likovi i stvorenja)

3D modeli nastaju u [Tripu](https://www.tripo3d.ai/). Za Greenhood Bandita koristimo Leonov Tripo model s Mixamo kosturom i animacijama. Dok model ne postoji, igra koristi proceduralni zamjenski model.

```bash
cp .env.example .env                     # upiši TRIPO_API_KEY (https://developers.tripo3d.ai/en/keys)
npm run assets:generate -- --dry-run     # plan i procjena kredita, ništa se ne šalje
npm run assets:generate -- --only player_feminine --anims phase1   # jedan lik + 5 animacija (~105 kredita)
# promjena prompta NE pokreće ponovno generiranje bez --regenerate (zaštita kredita)
npm run assets                           # optimizira GLB-ove u public/assets/ i ažurira manifest za igru
```

Bez API ključa: `npm run assets:prompts` napravi `assets-src/TRIPO-PROMPTS.md` s gotovim promptovima za Tripo Studio. Izvezeni GLB spremi kao `assets-src/incoming/<id>/rigged.glb` (ili `base.glb`) i pokreni `npm run assets`.

### Greenhood Bandit iz lokalnih FBX datoteka

Za igranje je dovoljan gotov `public/assets/characters/enemy_bandit/model.glb`. Za ponovnu pretvorbu potrebni su Blender 4.3 (provjereno s 4.3.2, naredba `blender` na PATH-u) i instalirane npm ovisnosti. Izvori su u [assets-src/source/enemy_bandit](assets-src/source/enemy_bandit/README.md). Datoteka `idle.fbx` sadrži i model, teksturu i kostur. Ostalih šest mora imati ista imena kostiju.

```bash
npm run assets:bandit
npm run assets
```

Prva naredba lokalno spaja sedam animacija u `assets-src/incoming/enemy_bandit/rigged.glb`. Druga priprema optimizirani GLB s WebP teksturom i osvježava `manifest.runtime.json`. Polje `source` u `assets-src/manifest.json` isključuje taj unos iz generiranja u Tripu. Za ovaj postupak nisu potrebni API ključ ni krediti.

## Što može

- **Glavni izbornik**: New Game, Continue (prikazuje ime, element, regiju i vrijeme igranja), Settings, Credits. Iza izbornika polako kruži kamera nad regijom zadnjeg savea.
- **Kreator lika u 6 koraka** (GDD 12) s live 3D previewom na platou shrinea (povlačenjem se lik okreće):
  1. Izgled: tijelo, dob, visina, građa, frizura, boja kose. Na Tripo modelu visina i građa rade preko kostiju, a kosa se prebojava shaderom samo na kosi. Starijim likovima kosa posijedi.
  2. Ime, s provjerom i prijedlozima.
  3. Element.
  4. Echo upitnik: ime, odnos, osobnost, oblik duha (čovjek, vuk, ptica), boja, sjećanje ili lekcija, priroda veze. Echo se odmah pojavljuje u previewu.
  5. Početna regija: preporučena po elementu, ali se može promijeniti.
  6. Sažetak.
- **Intro cinematic** (~15 s, preskače se sa Space, Enter ili Esc): široki kadar regije, Echo se materijalizira uz igrača i izgovara replike ovisne o osobnosti, a na kraju se prikazuje sjećanje koje je igrač upisao.
- **Spremanje** (GDD 14): verzionirani JSON u localStorageu, autosave svake minute, ručno spremanje u pauzi, spremanje pri izlasku i zatvaranju taba. Continue vraća igrača na ispravnu poziciju (ako je pozicija nevaljana, na spawn). Postavke se spremaju zasebno.
- **Pauza** (Esc): Resume, Save game, Settings, Save & quit. **Postavke**: glasnoća igre, efekata i ambijenta, osjetljivost miša, invertiranje Y osi, kvaliteta grafike (mijenja se odmah), prikaz kontrola.
- **[Emberfox](docs/emberfox.png)** luta čistinom u Emberreachu. Na početnom položaju okreni se prema shrineu. Idi oko 18 m udesno i 4 m naprijed. Prepoznat ćeš ga po sjajnim ušima i repu.
  - Drži lijevi Ctrl i hodaj strelicama prema njemu pa stani. Kad se pojavi **Offer a hand**, pritisni **E**. Možeš spremiti mač tipkom X prije prilaska. Podizanje koplja ima prednost pred pružanjem ruke, a shrine pred oboje. Waystone se aktivira sam.
  - Prvi miran prilaz donosi 10 bodova, a pružanje ruke 15 svakih 12 sekundi igre. Iskre i natpis označavaju porast povjerenja od Wary preko Curious i Friendly do Bonded. Za Bonded su dovoljni jedan prilaz i tri uspješne interakcije.
  - Sprint, napad ili sposobnost u blizini preplaše Emberfoxa. Izgubit ćeš 5 bodova do razine Bonded. Daj mu barem 5 sekundi mira da se počne vraćati. Continue čuva bodove i preostalo čekanje.
- **[Tidecrane](docs/tidecrane.jpg)** živi u Glacemereu prema obali jezera. Od početnog položaja gledajući prema shrineu idi 19 m udesno i 18 m naprijed. Prije nego što joj se približiš na 12 m, prijeđi u hod (Ctrl). Čaplja prilazi tek kad staneš. Trčanje je plaši.
- **[Mossback](docs/mossback.jpg)** je u Thornwallu, 15 m desno od početnog položaja dok gledaš prema shrineu. Kornjača se plaši tek na 4 m. Prvi miran prilaz vrijedi 5 bodova i pružanje ruke 10 svakih 15 sekundi.
- **[Zephyrhare](docs/zephyrhare.jpg)** je u Galecrestu, 15 m iza početnog položaja dok gledaš prema shrineu. Zec skakuće oko tebe. Prvi skok razmaknicom unutar 6 m donosi dodatnih 10 bodova.
- **[Pratitelj](docs/emberfox-companion.png)** se otključava na 55 bodova povjerenja (Bonded). Echo komentira upoznavanje, a uz njegove sposobnosti vidiš ime odabranog stvorenja i sljedeću radnju.
  - Pritisni **B** za poziv ili otpuštanje. Kad otključaš barem dva pratitelja, **N** prelazi na sljedećeg. Ako te jedan već prati, drugi ga odmah zamijeni. Ako putuješ bez pratitelja, N mijenja samo odabir. Igra odmah sprema odabir.
  - Svako stvorenje može te pratiti u druge regije. Tamo se i dalje možeš sprijateljiti s lokalnim stvorenjem. Otpušteno stvorenje vraća se na svoje mjesto u matičnoj regiji.
  - Hoda po tlu s druge strane igrača od Echoa kad ima mjesta. Prati te do waystoneova i putuje s tobom preko shrinea. Ako odabereš Continue dok je pozvan, pojavit će se uz tebe.
  - U borbi se odmiče od neprijatelja. Pri pogotku odskoči pa se vrati. Ne napada, ne može poginuti i ne zaustavlja strijele.
- **[Dunemane](docs/dunemane.jpg)** se otključava kad barem jedno stvorenje dosegne **Bonded** (55 bodova povjerenja). Na bilo kojem svetištu pritisni **E** i odaberi **Unlock mount · Dunemane**. Otključavanje vrijedi u svim regijama i ne troši bodove vještina.
  - Pritisni **M** na otvorenom, na tlu i izvan borbe za poziv. Ponovno pritisni **M** za silazak. Uz tebe i dalje mogu putovati Echo i jedan pratitelj.
  - Usmjeravaj Dunemanea tipkama **WASD** u odnosu na kameru. Pripazi na zalet i luk skretanja. Kas je 10 m/s, galop uz **Shift** 16 m/s, a sprint pješice 8,5 m/s. Traka izdržljivosti tijekom jahanja pripada Dunemaneu. Za sporiji hod drži **Ctrl**, za skok preko niske prepreke pritisni **Space**.
  - Napad ili pogodak skidaju te iz sedla. Za udarac zatim ponovno pritisni tipku napada. Waystone se pali u prolazu, a pri otvaranju svetišta automatski silaziš. U drugoj regiji opet pritisni **M**.
  - Spremanje bilježi odabir i jesi li jahao. **Continue** počinje na tlu. Igra automatski nadograđuje starija spremanja (v1, v2) na v3.
- **[Skywing](docs/skywing.jpg)** (leteći grifon) se osvaja u **Sky Trialu**. Kad imaš Dunemanea, na svetištu u **Galecrestu** odaberi **Sky Trial · Earn Skywing**. Posuđeni Skywing te podigne u zrak, a ti proletiš kroz 10 prstenova oko svetišta u 90 sekundi. Sljedeći prsten je zlatan, a broj prstenova i preostalo vrijeme su gore u sredini. Kad sljedeći prsten izađe iz kadra, okreni kameru prema [zlatnoj strelici na rubu zaslona](docs/sky-guide-1280.jpg). Ako proletiš kroz prsten s krive strane, brojač ostaje isti. Okreni se i prati [zlatne strelice na narančastom prstenu](docs/sky-wrong-way.jpg) koje 1,5 sekundi pokazuju ispravan smjer. Za prvi prsten zadrži početni smjer, popni se tipkom Space do visine njegova središta pa poleti ravno tipkom W.
  - Prvi prolaz otključava Skywinga, daje 120 XP i postavlja ga na **M**. Pri ponavljanju se čuva bolje vrijeme, a XP dobivaš samo prvi put. Istek vremena ili silazak iz sedla vraćaju te na svetište. Novi pokušaj kreće od prvog prstena s punih 90 sekundi. Tijekom kušnje miran kamp ne primjećuje ni nizak prelet. Nakon zadnjeg prstena doleti do svetišta prije slijetanja ako želiš odmah ponoviti kušnju.
  - Kad imaš oba mounta, na svetištu biraš koji se poziva tipkom **M** (**Ride Skywing with M** / **Ride Dunemane with M**).
  - Let: **W** i miš za smjer (u odnosu na kameru), **Space** penjanje, **Ctrl** spuštanje, **Shift** potisak koji troši izdržljivost Skywinga. Leti se od 1,2 do 40 m iznad terena. **M** u zraku znači meko slijetanje, a pogodak te baca iz sedla. Skywing se ne može pozvati u borbi ni ispod zaklona. U slobodnom letu ostani barem 6 m iznad neprijatelja kako te ne bi primijetio. Niži prelet u dometu kampa može pokrenuti borbu. Penjanje ne prekida već započetu borbu.
- **Echo** lebdi sa strane, obilazi stabla i stijene te prati sprint i Gale Rush. Dok istražuješ, povremeno odluta do obližnjeg shrinea, waystonea ili kristala. U borbi se povlači iza igrača na sigurniju stranu. Ispod zdravlja vidi se kada su obje zaštite spremne.
  - **Settings → Echo dialogue** određuje najkraći razmak između replika. Frequent je 6 s, Normal 16 s (zadano), Rare 45 s, a Off gasi sve replike tijekom igranja. Odabir se pamti i nakon ponovnog pokretanja. Intro zadržava titlove.
  - Replike ovise o osobnosti. Echo komentira prvi susret sa svakom vrstom i rast povjerenja, prvi ulazak u regiju, otkriće shrinea ili waystonea, ulazak u borbu, nisko zdravlje, pobjedu nad vođom i povratak preko Continue. Nakon 35 s mirovanja izvan borbe ponekad citira kratko sjećanje iz kreatora. Replika pri spašavanju ima prednost dok su replike uključene.
  - **Spirit Ward (T)** okružuje igrača svjetlom u boji Echoa. Upija dva izravna pogotka ili traje šest sekundi. Strijela se pri dodiru rasprši. Izmicanje i uspješan parry čuvaju punjenja. Novi štit dostupan je 25 sekundi nakon aktivacije.
  - **Guardian's Embrace** automatski spašava igrača od smrtonosnog izravnog udarca ili strijele. Echo se pojavi ispred igrača, odbaci obližnje neprijatelje i izgovori repliku prema svojoj osobnosti. Igrač ostaje na 15 % zdravlja i dvije je sekunde neranjiv. Sljedeće spašavanje dostupno je nakon deset minuta igre.
  - Zaštite ne zaustavljaju štetu od okoliša ili postupnu štetu. Odbrojavanja se nastavljaju nakon spremanja i učitavanja. Privremeni štit ne prenosi se u drugu regiju.
- **Borba** (GDD 8):
  - **Četiri stila na tipkama 1, 2, 3 i 4**: 1 je uvijek borba bez oružja, 2 mač, 3 koplje, 4 luk. X sprema ili vadi zadnje oružje. Promjena oružja usred napada izvrši se čim napad završi.
  - **Nasumične kombinacije**: svaki stil osim luka ima 5 kombinacija na LMB (J) i 5 na RMB (K). Prvi pritisak bira kombinaciju nasumično (nikad istu dvaput zaredom), a svaki sljedeći pritisak u combo prozoru igra idući udarac. Pritisak druge tipke usred kombinacije nastavlja se u kombinaciju te tipke. Zadnji udarac kombinacije udara jače. Input buffer je 0,25 s, uz napad u zraku, iskorak u napad i pomoć pri ciljanju.
  - **Bez oružja** LMB su udarci rukama (direkt lijevom i desnom, kroše, aperkat), a RMB udarci nogama (prednji udarac, koljeno, roundhouse lijevom i desnom, okretni udarac, salto-udarac). Brže je i jeftinije, ali ima kraći doseg i manju štetu.
  - **S oružjem lik koristi samo oružje**, nikad šake ni noge. Mač: dijagonalni rezovi s obje strane, uzlazni rez, široki zamah, udarac odozgo, ubod, okret i lansiranje. Koplje: ubodi, brzi ubodi, široki zamasi, udarac odozgo, okret i dugi iskorak.
  - **Bacanje koplja (G)**: koplje leti prema meti (lock-on ili najbliži neprijatelj ispred), pogađa prvog na putu i zabija se u tlo. Dok je bačeno, lik se bori rukama. Podiže se prolaskom preko njega ili s E u blizini, i tada se vraća u ruku.
  - **Luk (4)** ([snimka](docs/bow.jpg)): **drži LMB** za napinjanje i pusti za hitac. Kratki pritisak je brza strijela (9 štete), a puni nategnuti luk pogađa s 34 štete. **Drži RMB** za ciljanje: kamera se približi, a nišan pokazuje koliko je tetiva napeta. Bez ciljanja strijela ide na lock-on metu ili na neprijatelja najbližeg smjeru pogleda. Pogodak u glavu nosi 50 % više štete. Strijela je neograničeno, a hitac troši 4–10 izdržljivosti. Strijele se zabadaju u tlo i stabla. Pogođeni neprijatelj i njegovi suborci u blizini kreću na igrača i kad su predaleko da ga primijete. Pri gađanju s 22 m ili više pogođeni borci prilaze cik-cak, Raider može zamahnuti iz trka, a vođa se povremeno izmakne. Archer može uočiti strijelu u letu, prići i uzvratiti. Bočno kretanje i izmicanje daju ti vremena za novi hitac.
  - Nakon prekida napinjanja otpusti tipke pa ponovno pritisni **RMB** za ciljanje i **LMB** za napinjanje. Prekid ne ispaljuje strijelu. Stabla i stijene zaustavljaju i strijele sa zrakom. Pogledaj ciljanje [uzbrdo u Emberreachu](docs/bow-emberreach.jpg) i [nizbrdo u Thornwallu](docs/bow-thornwall.jpg).
  - **Element na strijelama (Z)**: vatra pali i pri punom hicu eksplodira, voda usporava i trećim pogotkom zaleđuje, a puni hitac razbija led. Zemlja punim hicem ruši, a zrak probija još dva neprijatelja iza prvog. Spojevi na razini 5 rade kao i na ostalom oružju.
  - **Obrana**: izmicanje (C/Alt) s i-frameovima. **Držanje Q** je blok koji troši staminu i može se slomiti. **Pritisak Q tik prije udarca** (0,2 s) je parry, čak i kao kratki tap: udarac se odbija, vrijeme uspori, a lik **sam uzvrati** counter udarcem (u stilu Assassin's Creeda). Ranjene obične neprijatelje (35 % zdravlja ili manje) counter odmah ubija. Promašen pritisak zaključa parry na 0,5 s, pa lupanje po Q ne pomaže. Strijele se parryjem vraćaju strijelcu.
  - Nove kretnje nastaju bez novih Tripo animacija: postojeći clipovi se zrcale (desni direkt iz lijevog), režu na dijelove, puštaju unatrag (uzlazni rez) i dobivaju sloj rotacija kostiju (aperkat, kroše, koljeno, ubod), u `config/moves.ts`.
  - Neprijatelji imaju poise: kad se slomi, postaju ranjivi i dobiju zlatni prsten, a F pokreće finisher s kinematografskim kadrom.
  - Lock-on (Tab/srednji klik), hitstop, tresenje kamere, iskre u boji elementa, brojevi štete, brojač udaraca i ward štit pri bloku.
  - Igrač ima zdravlje. Nakon poraza vraća se na shrine, a kamp se resetira.
- **Elementalne sposobnosti** (GDD 7). R baca odabranu sposobnost, a V mijenja element. Početni element je otključan od početka i ima "affinity": 20 % više štete i 20 % kraći cooldown. Ostali se otključavaju na shrineu svoje regije.
  - **Ember Burst** (vatra): eksplozija oko igrača ruši neprijatelje i pali ih (šteta kroz vrijeme).
  - **Tidal Surge** (voda): val u stošcu ispred igrača odbacuje neprijatelje, prekida im napade, usporava ih na pola brzine i ispire strijele u letu.
  - **Stone Aegis** (zemlja): udarni val i kameni oklop na 7 s. Dok traje, igrač prima pola štete i ne može se zateturati ni srušiti.
  - **Wind** (zrak) je vještina mobilnosti:
    - **Skok u zraku** (Space u zraku) je besplatan: nema cooldown ni staminu i puni se pri doskoku. Lik pritom napravi salto. Klasa zraka ima dupli skok od početka (pasiv Windborn). Ostale klase koje nauče vjetar dobiju jedan skok u zraku tek na razini 4.
    - **Visoki skok** na jastuku zraka: drži Space na tlu, pa pusti.
    - **Lebdenje** (od razine 3): drži Space pritisnut u zraku dok padaš i vjetar te spušta polako.
    - **Gale Rush** (R): svaki iskorak odmah pokreće **cooldown od točno 10 s** (ne skraćuju ga ni affinity ni razina, a nema ni naboja). To je iskorak na vjetru kroz neprijatelje: nedodirljiv si, pogođene odbacuje u stranu i ostavlja trag vjetra, a završava okretnim udarcem oko lika. Radi i u skoku.
- **Pasivne vještine klase**: element odabran pri izradi lika je klasa i nosi pasiv koji je uvijek uključen (bez tipke i cooldowna). Elementi naučeni kasnije na shrineu ne daju pasiv. Pasiv piše na karticama elemenata u kreatoru, u pomoći (H) i na shrineu. Brojke su u `config/passives.ts`.
  - **Windborn** (zrak): dupli skok od početka (trostruki s Wind razinom 4), lakši pad (gravitacija ×0,88), 1,8× bolje upravljanje u zraku, a Gale Rush u zraku vraća potrošeni skok, pa se skok, iskorak i opet skok mogu ulančati. Pri dodatnom skoku ispod nogu se zavrti [vrtlog zraka](docs/windborn.jpg).
  - **Ember Heart** (vatra): ispod 40 % zdravlja udarci oružjem i šakama nanose 25 % više štete. Dok bonus traje, oko lika i oružja vide se žar i iskre. Aktivni premaz zadržava svoju boju.
  - **Flow** (voda): stamina se puni 40 % brže, a kolutanje i izmicanje troše 30 % manje stamine. Iza lika tada nakratko ostaje plavi trag.
  - **Stoneskin** (zemlja): 15 % manje primljene štete i 40 % manje odbacivanja. Pri izravnom pogotku oko lika nakratko bljesne kamena ljuska.
  - **Element na oružju (Z)**: ruka prijeđe preko oštrice i odabrani element obavije oružje (ili šake) na 20–30 s, ovisno o razini. Oštrica svijetli u boji elementa i ostavlja trag zamaha, a HUD pokazuje naziv i preostalo vrijeme. Perfect parry dodaje 4 s, a zadnji udarac kombinacije 3 s, najviše do 1,5× trajanja. Cooldown (10 s) kreće tek kad element nestane.
    - **Vatra**: udarci pale. Teški udarac, zadnji udarac kombinacije ili finisher izazovu malu eksploziju.
    - **Voda/led**: udarci usporavaju i slažu hladnoću. 3 udarca zalede neprijatelja (ne miče se ni ne napada 2,6 s), a teški udarac zaleđenog razbije za ×2,5 štete.
    - **Zemlja**: udarci su teži i ×0,88 sporiji, jače lome poise, a teški i zadnji udarci ruše. Bačeno koplje na mjestu pada podiže kamene šiljke.
    - **Zrak**: vrtlog oko oštrice daje veći doseg i jače odbacivanje, a bačeno koplje se vraća u ruku kao bumerang i reže sve na putu.
    - **Spajanje (razina 5)**: dok element traje, Z s drugim elementom ih spoji, ako je jedan od njih na razini 5. Oba djeluju istovremeno, a spoj ima ime: vatra i zrak Flame Vortex, vatra i voda Steam Blade, vatra i zemlja Magma Edge, voda i zrak Frost Gale, voda i zemlja Mire Blade, zemlja i zrak Sandstorm. Svaki spoj ima vlastiti izgled (#156): oružje dobiva boje spoja i čestice (vrtlog iskri, para, kapi magme, inje oko igrača, blato, pijesak), a teški udarac, ender ili finisher s pogotkom izbacuje prasak spoja (vrtlog za Flame Vortex, Frost Gale i Sandstorm, oblak pare za Steam Blade, prasak po tlu za Magma Edge i Mire Blade). Boje i oblici su u `fusionFx` u `config/skills.ts`, snimka je `docs/fusion-fx.jpg`. Odluka: sve je proceduralno u kodu, bez Tripo ili Higgsfield kredita.
  - **Elementalno izmicanje (C)**: s odabranom vatrom, vodom ili zemljom C umjesto kolutanja izvodi potez elementa, a dok mu traje cooldown, C je obično kolutanje. Zrak zadržava kolutanje jer ima Gale Rush.
    - **Blast Hop** (vatra): eksplozija na mjestu i salto unatrag.
    - **Ice Slide** (voda): nisko klizanje po ledenom tragu. Lik je nedodirljiv, a neprijatelje na putu sapliće, smoči i ohladi.
    - **Rock Pillar** (zemlja): kameni stup izbaci lika visoko u zrak, uz udarni val koji ruši.
  - **Razine vještina**: svaka elementalna vještina ima 5 razina koje jačaju sposobnost, izmicanje i element na oružju (šteta, doseg, cooldown, trajanje). Wind po razinama dodaje visoki skok, lebdenje, još jedan skok u zraku i duži, jači Gale Rush. Bodove dobivaš prelaskom na novu razinu lika i prvim povezivanjem sa svakim svetištem. Trošiš ih na svetištu (razina 2 košta 1 bod, 3 košta 2, 4 košta 3, 5 košta 4).
  - Cooldowni se prikazuju u HUD-u (dolje desno) i spremaju u save kao preostalo vrijeme igre.
- **Pet vrsta neprijatelja** (GDD 10)
  - **Dune Raider**: uravnotežen borac s mačem.
  - **[Greenhood Bandit](docs/greenhood-bandit.jpg)** nosi zelenu kapuljaču, crvenu maramu i zakrivljenu sablju. Mali štit u lijevoj ruci vizualni je dodatak i ne mijenja obranu. Bandit brzo povezuje dva zamaha. Svaki se može blokirati ili parirati. Nakon što ga udarac natjera da zatetura, izmiče unatrag ako si mu još blizu. Između izmicanja mora proći 4,5 s. Ima manje zdravlja i poisea od Raidera.
  - **Raider Archer**: drži 8–15 m razmaka i puca strijele najavljene bljeskom. Strijela se može blokirati ili izbjeći, a perfect parry je vraća strijelcu s dvostrukom štetom. Kad mu igrač priđe, otkotrlja se unazad. Lako se slomi.
  - **Ironhide Brute**: velik, spor, ima super armor (udarci ga ne prekidaju) i jedva se pomiče od udaraca. Udarac o tlo je **neblokirajući**: najavljuje ga crveni bljesak i crveni krug na tlu, pa ga treba izbjeći.
  - **Bandit Chief** je prvi mini-boss. Ima široki zamah, brzu kombinaciju i udarac odozgo najavljen crvenim bljeskom i krugom. Crveni napad izbjegni izmicanjem. Ostale možeš blokirati ili parirati tipkom Q. Teški napadi odolijevaju prekidu, ali poise se i dalje može slomiti. Kad se prikaže Finisher, pritisni F.
- **Logor vođe u Emberreach Canyonsu** prepoznaje se po pet crvenih šatora. Od početne pozicije gledaj prema shrineu i skreni oko 30° ulijevo. Logor je udaljen oko 39 m. Vođu prate tri Bandita. Ispod pola zdravlja jednom poziva još dvojicu i ubrzava napade. Traka na dnu ekrana prikazuje ime, fazu i zdravlje. Nakon pobjede logor ostaje prazan pri ponovnom dolasku sve do nove igre ili ponovnog učitavanja stranice.
- **Shrine** u svakoj regiji (E kad si blizu):
  - **Attune** bilježi otkriće i uči sposobnost elementa te regije. Nakon toga iz shrinea kreće svjetlosni stup vidljiv preko cijele regije.
  - **Rest** vraća zdravlje, staminu i sposobnosti te sprema igru.
  - **Journey** vodi u bilo koju od četiri regije. Igrač stiže na spawn kraj tamošnjeg shrinea.
- **Waystoneovi**: u svakoj regiji su 3 elementalna obilježja (Ember Brazier, Frost Lantern, Rune Monolith, Wind Chime), raštrkana 26–66 m od spawna. Kad im igrač priđe, upale se, jednom vrate zdravlje i sposobnosti, pokažu natpis i spreme se kao otkriće.
- **Raider kamp** u ostale tri regije: šatori, sanduci i logorska vatra, s Raiderom, Banditom, Archerom i Bruteom. AI ih vodi kroz stanja: lutanje, primjećivanje, prilaz, kruženje i napad. Odjednom napada najviše jedan borac izbliza i jedan strijelac. Napad najavljuju bljeskom na oštrici (znak za parry), reagiraju na stagger, rušenje i ranjivost, a vraćaju se kući ako igrač pobjegne. Kamp se obnavlja kad ga igrač napusti.
- Četiri regije sa svojim terenom, nebom, paletom, vegetacijom i atmosferom: **Emberreach Canyons** (vatra, jug), **Glacemere Shores** (voda, sjever), **Thornwall Highlands** (zemlja, zapad) i **Galecrest Heights** (zrak, istok). Svaka ima elementalni shrine kao orijentir.
- Kretanje u trećem licu: hodanje, trčanje, sprint sa staminom, skok s buffer-om i coyote time-om, kolizija s drvećem i kamenjem, ograničenje strmine.
- **Kamera iza ramena** prati miš, a kotačićem biraš udaljenost. Kad se između lika i kamere nađu deblo, stijena ili druga čvrsta prepreka, kamera se primiče i u uskom prostoru podiže iznad ramena. Kad se pogled oslobodi, postupno se vraća na odabranu udaljenost. Sprint širi vidno polje.
- Pri završnom udarcu kamera provjerava bočni kadar i po potrebi bira slobodniju stranu. Trava, grane i krošnje ostaju vidljive i ne pomiču kameru.
- Stilizirani izgled: toon sjenčanje s rim svjetlom, trava i krošnje na vjetru, anime nebo s oblacima, magla, bloom i meke sjene.
- Oba lika (ženski i muški) i Raider su Tripo modeli s rigom i animacijama. Ženski lik ima 20 animacija (kretanje i borba), muški 5 (samo kretanje), Raider 10.
- Tripo pipeline: manifest svih ~20 asseta, API skripta (model, rig, animacije), optimizacija GLB-ova i automatska zamjena placeholdera pravim modelom.
- HUD: razina, traka XP-a, zdravlje, stamina, naziv regije pri ulasku, kontrole (H), debug (F3), pauza (Esc).
- Tripo pipeline: manifest asseta, generiranje preko API-ja, optimizacija GLB-ova.

### Kamera u šumi

U Thornwallu stani nekoliko koraka od hrasta i zakreni kameru prema deblu. Na ovim je snimkama položaj igrača i smjer pogleda isti.

| Prije | Nakon prilagodbe kamere |
| --- | --- |
| ![Hrast zaklanja lika](docs/forest-camera-before.jpg) | ![Kamera se pomaknula između debla i lika](docs/forest-camera-after.jpg) |

## Napredovanje lika i oružja

Uz zdravlje vidiš razinu lika, ukupni XP i prag sljedeće razine. Traka prati napredak između dvaju pragova. Pobjede donose XP, a prvo paljenje svakog waystonea vrijedi 20 XP. Trenutno postoji deset razina.

| Razina | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ukupni XP | 0 | 100 | 230 | 390 | 580 | 800 | 1050 | 1330 | 1640 | 1980 |

Uz [**Level Up**](docs/level-up.jpg) dobivaš **1 bod vještine**, **3 zdravlja** i **2 izdržljivosti**. Maksimumi rastu za isti iznos. Primjerice, ako svladaš Bandit Chiefa s početnih 0 XP, njegovih 180 XP podiže te na drugu razinu, 163 zdravlja i 102 izdržljivosti. Tipkom **E** na svetištu otvori nadogradnje. Pri učitavanju starog lika razina se ponovno izračuna iz ukupnog XP-a. Već kupljene vještine i nepotrošeni bodovi ostaju.

Pritisni **H** za pregled vještine sa šakama, mačem, kopljem i lukom. Svako oružje napreduje zasebno. Nakon **6, 18 i 36** izravnih pogodaka napadi tim oružjem troše **3 %, 6 % i 9 %** manje izdržljivosti. Računaju se i završni udarci te pogoci bačenim kopljem. Trening u sjećanju, promašaji i dodatna šteta od elemenata ne povećavaju brojač.

## Kontrole

| Tipka | Radnja |
| --- | --- |
| W A S D | kretanje |
| miš / kotačić | kamera / zoom |
| Shift | sprint |
| Ctrl | hodanje |
| Space | skok, u zraku dupli skok (klasa zraka, ostali s Wind razinom 4), držati u zraku: lebdenje (Wind razina 3) |
| C ili Alt | izmicanje (s vatrom, vodom ili zemljom: elementalno izmicanje) |
| LMB / J | lagani napad (luk: drži za napinjanje, pusti za hitac) |
| RMB / K | teški napad (luk: ciljanje) |
| Q (držati) / L | blok, tik prije udarca parry |
| Tab ili srednji klik | lock-on |
| F | finisher (kad je neprijatelj "BROKEN") |
| 1 / 2 / 3 / 4 | bez oružja / mač / koplje / luk |
| X | spremi ili izvadi oružje |
| G | baci koplje |
| R | elementalna sposobnost (zrak: Gale Rush) |
| Z | element na oružju (drugi put, na razini 5: spajanje) |
| V | promjena elementa |
| T | Spirit Ward, Echoov štit |
| E | shrine (attune, odmor, putovanje), podizanje koplja ili pružanje ruke stvorenju |
| B | pozovi ili otpusti odabranog pratitelja (Bonded) |
| N | prijeđi na sljedećeg otključanog pratitelja |
| H, F3, Esc | pomoć, debug, pauza |

## Zvuk

Prvi klik u igri uključuje zvuk. Otvori **Settings** u glavnom izborniku i prijeđi mišem preko gumba **Done** kako bi čuo zvuk izbornika. **Master volume** (80 %) upravlja cijelom igrom, **SFX volume** (85 %) efektima, a **Ambient volume** (55 %) pozadinom. Postavke se odmah spremaju u pregledniku. Pauza utiša sve kanale, a **Resume** vraća odabrane glasnoće.

U Emberreachu pucketa vatra, u Glacemereu se čuju valovi, u Thornwallu šušti lišće, a u Galecrestu puše vjetar. Putuj sa svetišta tipkom **E** i poslušaj prijelaz između regija. Mijenja se i zvuk koraka. Isprobaj skok, izmicanje, zamah i pogodak, pa usporedi blok s metalnim zvukom pravodobnog pariranja. Svaki element ima poseban efekt za **R**. Čuju se i Spirit Ward (**T**) i Guardian’s Embrace.

Web Audio API sintetizira efekte i ambijent pri prvoj upotrebi. Za zamjenu pojedinog zvuka stavi datoteku u `public/audio/` i u `src/config/audio.ts` zamijeni njegov opis objektom `{ file: 'audio/primjer.ogg' }`. Veze s događajima u igri ostaju iste.

## Kako je napravljeno

- **TypeScript + Three.js + Vite**, prema GDD-u. Bez game enginea i bez fizičkog enginea. Kretanje je kinematička kapsula nad heightfieldom s cilindričnim colliderima, što je za ovu fazu jednostavnije i potpuno predvidljivo. Sučelje `CollisionWorld` dopušta da se kasnije ubaci Rapier.
- **Odvojeni slojevi** (GDD 17): `core/` (petlja s fiksnim korakom od 60 Hz, EventBus, Time s timeScaleom za kasniji slow-mo), `config/` (sve brojke za igrača, kameru, elemente i regije), `input/` (akcije umjesto tipki), `physics/`, `world/`, `render/`, `animation/`, `entities/`, `ui/` i `assets/`. Logika igrača ne zna kakav se model prikazuje.
- **Prikaz lika preko sučelja `CharacterView`**: `PlaceholderHumanoid` (proceduralni) ili `GltfCharacter` (Tripo GLB s AnimationMixerom). Igra sama bira GLB ako postoji u `public/assets/manifest.runtime.json`.
- **Tripo umjesto gotovih asset paketa**, na vlasnikov zahtjev. Koristi se Tripo REST API v3. Biped likovi se riggaju modelom `v1.0-20240301` jer on ima 90+ preset animacija (slash, chop, box, kick, cast_a_spell, hug, hit reakcije, dive…), dok noviji `v3.0` ima samo 11. To je ključno za combat i Guardian's Embrace u kasnijim fazama. Animacije su "in place" jer kretanje radi kod. Retarget prima najviše 5 animacija po pozivu, a skripta pamti napredak u `.tripo-state.json` da se ništa ne plati dvaput.
- **Save je nepovjerljiv ulaz**: `sanitizeSave` svako polje provjerava i ograničava, pa pokvaren ili ručno izmijenjen save nikad ne sruši igru. Migracije idu verziju po verziju (`save/SaveManager.ts`), a backend je sučelje (`SaveBackend`) kako bi se kasnije mogao dodati cloud. Cooldowni se spremaju kao preostalo vrijeme igre.
- **Kosa na Tripo modelu**: Tripo daje jedan mesh s jednom teksturom, a kosa dijeli tamnoplavu boju s čarapama i rukavicama. Zato prebojavanje traži oba uvjeta: težinu kostiju glave i trupa (preko vertex atributa iz skin weighta) i plavu boju teksela. Tako se noge, rukavice i čizme ne diraju. Postavke su u `config/characters.ts`.
- **Toon sjenčanje Tripo modela**: PBR materijal (metalness 1) zamijenjen je toon materijalom s istom teksturom i normal mapom, da lik vizualno pripada stiliziranom svijetu.
- **Borba je čista logika odvojena od prikaza**: `AttackRunner` (combo graf, hit prozori, cancel točke), `Combatant` (zdravlje, poise, stanja), `resolveHit` (i-frameovi, parry, blok, guard break, stagger, rušenje, ranjivost, smrt i kuka `preventDeath` za Guardian's Embrace) i `AttackTokens` (red napadača) pokriveni su testovima. Sve brojke su u `config/combat.ts` i `config/enemies.ts`. Animacije se vremenski skaliraju na trajanje iz konfiguracije, pa izgled ne mijenja balans.
- **Sposobnosti su podatak, a ne kod po elementu**: `config/abilities.ts` drži sve brojke, a `combat/Abilities.ts` (otključano, odabrano, cooldowni, affinity) i `combat/Status.ts` (gorenje i usporenje) čista su logika pokrivena testovima. Igrač samo javi da je sposobnost aktivirana (`abilityEvent`), a `CombatDirector` je primijeni na svijet. Tako gameplay i efekti ostaju odvojeni.
- **Strijele** (`combat/Projectiles.ts`) lete s gravitacijom i pod-koracima, pa brza strijela ne može proletjeti kroz tijelo. Pogađaju samo suprotnu stranu, a parry ih prebaci na stranu igrača.
- **Greenhood Bandit** ima vlastiti model i sedam Mixamo animacija. Dva dijela animacije `slash` prate postojeća dva zamaha. Bandit Chief, Archer, Brute i Raider zadržavaju raniji model i animacije.
- **Putovanje među regijama ide preko shrinea.** Svijet je zasad četiri zasebne regije, a ne jedna povezana mapa. Bez putovanja se ostali elementi ne bi mogli otkriti, a ovo je najjednostavnije rješenje koje to omogućuje.
- **Shrine propsi i waystoneovi su proceduralni** dok se ne generiraju Tripo propsi iz manifesta (`prop_shrine`, `prop_fire_brazier`…).
- **Mač u ruci**: na Tripo kosturu `R_Hand` ima +Y niz prste i +Z prema naprijed. Oštrica je zato zakrenuta na +Z (`gripPose` u `combat/WeaponModels.ts`), što je izmjereno u igri. Oružje je zasad proceduralno dok se ne generiraju Tripo `weapon_sword` i `weapon_spear`.
- **Teren, nebo, trava i drveće su proceduralni** (shaderi i instancing), a ne Tripo, jer to daje veće i lakše svjetove. Tripo služi za likove, stvorenja, oružje i ključne propse.
- Fontovi Cinzel i Nunito Sans dolaze s Google Fontsa. Bez mreže igra koristi sistemske fontove.

## Struktura

```
assassuto/
├── index.html
├── src/
│   ├── core/        Game (orkestracija), FixedLoop, EventBus, Time, math
│   ├── audio/       AudioManager, sinteza efekata i ambijenta
│   ├── config/      audio, progression, player, camera, elements, regions, creator, echo, characters, combat, enemies, abilities, discovery, creatures — sve podesive vrijednosti
│   ├── input/       InputManager, akcije i tipke
│   ├── physics/     cameraCollision, CharacterMotor (kapsula, skok, kolizije, strmina)
│   ├── world/       Heightfield, Region (teren, voda, propsi, trava, shrine, waystoneovi, kamp), CollisionGrid, noise
│   ├── render/      Renderer (post-processing), CameraRig (lock-on, shake), Atmosphere, SkyDome, ToonMaterials, SpiritMaterial, Fx, AbilityFx
│   ├── animation/   CharacterView, PlaceholderHumanoid, GltfCharacter, characterFactory, SpiritCreatures
│   ├── entities/    Player, Progression, Enemy (+ AI), Stamina, Appearance, EchoView, EchoFollow, EchoDialogue, EmberfoxView, CreatureView
│   ├── creatures/   bond (povjerenje i spremanje), encounter (susret), companion (poziv i praćenje)
│   ├── assets/      AssetRegistry, runtime manifest
│   ├── combat/      AttackRunner, Combatant, resolveHit, InputBuffer, CombatDirector, WeaponModels, Abilities, Status, Projectiles
│   ├── ai/          AttackTokens
│   ├── save/        SaveSchema (+ sanitizacija), SaveManager (migracije, backend), Settings, restore
│   └── ui/          MainMenu, CharacterCreator, IntroOverlay, SettingsPanel, CreditsPanel, Hud, CombatHud (+ traka sposobnosti), ShrinePanel
├── assets-src/
│   ├── manifest.json        svi Tripo asseti: promptovi, rig, animacije
│   └── TRIPO-PROMPTS.md     generirani promptovi za ručni rad u Tripo Studiju
├── public/assets/           optimizirani GLB-ovi + manifest.runtime.json (čita ga igra)
├── tools/
│   ├── tripo/       API klijent, generate, prompts, mapiranje clipova
│   ├── assets/      bandit.py (Blender), optimize (WebP do 2k za likove, meshopt)
│   └── e2e/         Playwright smoke test
└── tests/           Vitest testovi
```

## Moguća poboljšanja

U [planu faza 6–8](docs/PLAN.md) preostaju Sky Trial, dorade pasivnih sposobnosti te završne provjere.
