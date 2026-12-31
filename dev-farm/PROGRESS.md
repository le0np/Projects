# Napredak projekta dev-farm

Ovaj dokument bilježi završeni posao, provedene provjere, poznata ograničenja i sljedeće korake. Novi rad treba dodavati kronološki, bez brisanja važnih ranijih odluka.

## Trenutno stanje

Igra je igriva u browseru. Farmer se kreće po mapi 48×32 klikovima miša (brzinom kupaca) i radi sa šest alata (ruke, sjeme, kanta, gnojivo, pecaljka, malč); svaki radi biljku po biljku, povlačenjem miša preko polja ili, preko ▾, na cijelom polju, a ruke imaju i seriju berba → sadnja → zalijevanje. Svaki posao na parceli traje 1–2 s (traka napretka, farmer se sagne ili nagne kantu). Torba, škrinja, štand i kombi imaju gumb „Sortiraj“ (po količini), a predmeti se premještaju i povlačenjem mišem. Sadi, zalijeva, gnoji i bere, skuplja u šumi, peca, drži kokoši i pčele, a plodove prodaje na štandu uz cestu ili na tržnici u gradu (sam, ili kombijem i zaposlenikom). Usjevi rastu po danima (dan traje 10 minuta, rast svako jutro), uz kišu i prognozu. Kvaliteta ploda ima pet klasa (★ do ★★★★★) i ovisi o zalijevanju, gnojivu, berbi na vrijeme i oprašivanju. Novac su zlatnici i srebrenjaci s omjerima prema hrvatskim tržišnim cijenama. Na radnom stolu se izrađuju izumi i zgrade (bunar, kokošinjac, navodnjavanje, dron, replant.py, hladnjača, pecaljka, košnica, malč, Reklame i plakati, drugo polje), a gotovo sve ima nadogradnje (tablica `UPGRADES`; koraci 1 i 2 su gotovi). Polje počinje s 8 parcela, ostale se kupuju (×1,1). Drva se sijeku sjekirom, kamen se razbija čekićem u kamenolomu, čavli i boja se naručuju. Ugled na tržnici dovodi kupce, a pas i mačka tjeraju vrane i miševe. Kartice radnog stola imaju sličicu i oznake „imaš/treba“ za novac, materijal i snagu. Web shop s laptopa u kući donosi online narudžbe koje se pakiraju na parkiralištu (ručno ili ih ujutro iz škrinje spakira pakerica Kata) i nose na poštu: farmer pješice ili Joža kombijem prije tržnice (korak 3 je gotov osim drugog kombija). Redoslijed alata i sve tipke mogu se promijeniti u postavkama, gnojivo se može birati, a ljubimac dobiti ime. Mobitel služi za obavijesti, Dostavu (web shop s brojačem, otkup, uređenje, ljubimac), honorarce i priručnik, a farmer u oblačiću govori što radi i što ne može. Sva grafika je pixel art generiran u kodu.

## Napravljeno 12. studenog 2026.

### v1 – prva verzija (`873b2e9`)

- igra u čistom HTML/CSS/JS (ES moduli), bez ovisnosti i build koraka; `npm start` pokreće mali Node server, `npm test` testove
- polje 3×3 s klikom na parcelu (sadi, zalij, poberi), 5 usjeva, IT izumi (water.sh, harvest-drone, replant.py, compost-cache, git clone polje)
- pravila igre izdvojena u čisti modul `src/sim.js` (bez DOM-a) i pokrivena `node --test` testovima
- spremanje u `localStorage`, naslov taba pokazuje zrele usjeve

### v2 – svijet po kojem se hoda (`36006aa`)

- mapa 48×32 (`src/world.js`): kuća, škrinja, štand, bunar, ribnjak, radni stol, dva polja po 48 parcela
- farmer hoda na klik (traženje puta), kupci dolaze cestom do štanda i kupuju
- kvaliteta ★–★★★★ prema zalijevanju, gnojivu i pravodobnoj berbi; trulež prezrelih plodova
- energija, kava, jedenje plodova; dan i noć (10 min), spavanje sprema igru, nesvjestica u 02 h
- izumi strojeva najviše daju ★★★, zlatna kvaliteta samo iz farmerovih ruku

### v3 – detaljniji pixel art (`0e21f7b`)

- grafika na 32 px po polju, generirana piksel po piksel (`src/pixel.js`, `src/art.js`): sjenčanje, dithering, selektivni obrisi, noise teksture
- organske staze, ribnjak s obalom, trskom i lopočima; kuća od brvana s crijepom, dimnjakom i škurama
- dubinsko sortiranje (farmer može iza drveta), dim, svjetlucanje vode, noćna svjetla i krijesnice, glatka kamera

### v4 – sjeme, bunar, oblačić, mobitel, zoom (`88b1163`)

- sjeme se broji i nije besplatno: ladica u kući, nalazišta na imanju (i nova svako jutro), sjeme iz plodova (2–10), dostava preko mobitela
- kupci kupuju i ★ robu, ali samo kad nema bolje; cijena ovisi o kvaliteti
- bunara nema na početku, voda je iz ribnjaka; prskalice traže bunar
- oblačić iznad farmera za njegove misli, mobitel za obavijesti i dostavu
- zoom gumbima, kotačićem i tipkama

### v5 – skupni poslovi (`41291eb`, `b531d2f`)

- Posadi ▾ / Poberi ▾ / Zalij ▾ s izbornikom (sve ili jedna vrsta); farmer sam obilazi polje, zalijevanje samo ide po vodu kad se kanta isprazni
- bunar: na radnom stolu samo plan, farmer ga zida na gradilištu (plaća se po završetku, prekida se odlaskom)
- navodnjavanje s 10 razina (4 do 56 parcela po prskalici) i prikaz dosega
- kupovno gnojivo prebačeno na mobitel (dostava u škrinju)
- glatki zoom oko farmera

### Preslagivanje repoa (`845c09f`)

- grana `claude/funny-tesla-p4jeuy` spojena u `dev` i obrisana; projekti premješteni u korijen repoa (`dev-farm/`, `pixel-runner/`)

### v6 – rast kroz dane i realne cijene (`ed75e56`)

- usjevi rastu svako jutro (cijeli dan ako su zaliveni, pola ako nisu); zemlja presuši preko noći, prskalice zalijevaju u 06 h; dovoljno je zaliti jednom dnevno
- zreo plod čeka danima: najbolji isti dan, svaki dan gubi kvalitetu, istrune četvrto jutro
- spavanje tek od 18 h (inače bi se dani preskakali)
- cijene po kg prema hrvatskim tržnicama, urod u kilogramima, novi usjevi kupus, blitva i batat
- format spremanja v4 s prijenosom starijih farmi

### v7 – ispravci (`1d2c44d`, `489c60b`)

- izbornik skupnih poslova zatvara se nakon odabira (CSS `[hidden]` bio je nadjačan)
- novac u zlatnicima i srebrenjacima (1 zl = 100 sr) s pixel novčićima u HUD-u
- kanta vraćena kao alat za zalijevanje pojedinačnih biljaka (tipka 3), gnojivo na tipki 4

### Dokumentacija napretka (`ff5e1e6`)

- dodan ovaj `PROGRESS.md`, pravilo o njemu u korijenskom `CLAUDE.md` i predložak `_template/PROGRESS.md`

### v8 – kanta s izbornikom

- kanta je razdvojeni gumb: klik na kantu uzme je za pojedinačno zalijevanje, a ▾ uz nju otvara izbornik „sve posađeno“ ili jedna vrsta (tipka Z i dalje zalije sve)
- odvojeni gumb „Zalij ▾“ uklonjen iz alatne trake
- dok zalijevanje traje, kanta pokazuje napredak („zalijeva 2/5“), a ▾ postaje ■ za prekid

### v9 – sjeme s izbornikom

- sjeme je razdvojeni gumb kao i kanta: klik na sjeme uzme ga za sadnju biljku po biljku (vrsta se bira u vrećici ispod), a ▾ uz njega posadi sve sjeme ili samo jednu vrstu (tipka P i dalje sadi sve)
- odvojeni gumb „Posadi ▾“ uklonjen; ostao je samo „Poberi ▾“
- dok sadnja traje, sjeme pokazuje napredak („sadi 3/9“), a ▾ postaje ■ za prekid

### v10 – jednostavnija alatna traka, štand uz cestu

- svi alati su razdvojeni gumbi: Ruke ▾ (berba jedne / svih ili jedne vrste), Sjeme ▾, Kanta ▾, Gnojivo ▾ (gnoji koliko ima vreća); gumb „Poberi ▾“ uklonjen, tipke B, P, Z, G pokreću „sve“
- alatna traka sada su samo četiri alata i vrećica sa sjemenom
- prazni panel desno se skriva; pojavljuje se samo kad je otvorena zgrada
- kraći natpis štanda u HUD-u (🏪 otvoreno / 🏪 08–19 h)
- štand premješten uz cestu (kraj glavne staze), kupci dolaze ravno s ceste

### v11 – šuma, kokošinjac i honorarci (zanimacija dok usjevi rastu)

- šuma: uz rub šume niču gljive, kupine, grane (drva) i kamenje; 8 na početku (4 blizu kuće), 3–5 novih svako jutro, najviše 14; branje troši 1 energije
- novi materijali drva i kamenje; bunar sada traži 150 zl + 12 kamena + 6 drva
- prodaja i drugih stvari osim usjeva: gljive (6 zl/kg), kupine (5 zl/kg), jaja (40 sr/kom); iz njih nema sjemena
- stari kokošinjac kod kuće: popravak na radnom stolu (25 zl, 10 drva, 4 kamena), 3 kokoši (dokup do 9); svako jutro jaje po nahranjenoj kokoši (1 kg ploda), hranilica do 60 kg, jaja se skupljaju klikom; kokoši šeću i kljucaju oko kokošinjca
- honorarci na mobitelu (nova kartica „Poslovi“): 1–3 ponude svako jutro, rad u kući za laptopom (farmer se ne vidi, traka napretka nad vratima), plaća 4–28 zl, napredak ostaje ako se posao prekine
- nova grafika: oronuli i popravljeni kokošinjac, kokoši, nalazišta u šumi, ikone za drva, kamenje, jaja, gljive i kupine

### v12 – navodnjavanje iz dijelova, prskalice na križanjima

- navodnjavanje traži dijelove: vodena pumpa (montira se na bunar, kratki rad farmera), crijevo (10 m po prskalici) i prskalice; recept za prskalicu na radnom stolu uklonjen
- dijelovi se naručuju na mobitelu (Dostava → Navodnjavanje: pumpa 70 zl, crijevo 10 m 9 zl, prskalica 8 zl) ili nađu u šumi (novo nalazište „odbačeni dijelovi“)
- prskalica stoji na križanju četiri parcele i ne zauzima parcelu; doseg se računa od križanja, razine 1–10 zalijevaju 4, 12, 16, 24, 32, 44, 52, 60, 68, 80 parcela
- prskalice rade samo s pumpom; klik na prskalicu vraća nju i crijevo u torbu
- na radnom stolu popis dijelova s kvačicama (bunar, pumpa, crijevo, prskalice) i nadogradnje razina
- postavljanje: prozirna prskalica i doseg uz miš; pumpa nacrtana uz bunar
- format spremanja v5; starije farme s prskalicama dobiju pumpu, a prskalice prelaze na gornji lijevi kut svoje parcele

### v13 – građevine po istom pravilu, kokoši pojedinačno, postavke

- sve građevine idu istim putem kao bunar: plan na radnom stolu, gradnja na licu mjesta (`BUILDINGS` u `src/data.js`); kokošinjac je prvi prebačen, buduće građevine dodaju se samo zapisom
- popravljeni kokošinjac je prazan; kokoši se naručuju na mobitelu jedna po jedna (12 zl, najviše 9), stižu ujutro ravno u kokošinjac
- prebacivanje između torbe, škrinje, štanda i hranilice po 1, po 5 ili sve
- ⚙ postavke u gornjoj traci: „Vrijeme teče i kad igra nije na ekranu“ (zadano isključeno; uključeno nadoknađuje do 3 sata i javlja sažetak) i brisanje farme; donja traka uklonjena
- borovi imaju šiljaste vrhove svakog kata krošnje

### v14 – tržnica u gradu, kombi i zaposlenik (ideja vlasnika)

- uz cestu novo parkiralište s putokazom „GRAD“ (objekt „Put u grad“, `LOT` u `src/world.js`); odatle se sve vezano uz grad otvara u panelu
- klupa na tržnici se zakupi jednom (25 zl); farmer nosi robu iz torbe, ode cestom na sjever i nestane s mape (1 h puta), prodaje 07–13 h i vraća se; kupci na tržnici dolaze svakih 3–6 s i uzimaju 2–6 kg, cijene su iste kao na štandu
- dok je farmer u gradu ne može primati naredbe (klik na mapu javi to na mobitelu), torba je s njim, a kamera čeka na parkiralištu; oznaka u gornjoj traci pokazuje prodano, a klik na nju ga vraća ranije
- rabljeni kombi (800 zl) i zaposlenik Joža (30 zl dnevnice, samo na dane kad vozi): utovar iz torbe u kombi (12 mjesta), polazak svako jutro u 6 h ili „Pošalji sad“; neprodano ostaje u kombiju za sutra
- kombi nacrtan iz tri kuta (sa strane, straga, sprijeda): izlazi s parkirališta na cestu, odlazi na sjever desnom trakom i vraća se lijevom, pa se parkira unatrag
- prodaja izdvojena u `sellOne()` koju dijele štand i tržnica; putovanja u `s.market.trips` (`go` → `sell` → `back`), sve u `src/sim.js`
- format spremanja v6 (`market`, `cargo`), v4 i v5 farme se učitavaju s praznom tržnicom; putovanje u tijeku preživi ponovno učitavanje, a spavanje završi sva putovanja
- `devFarm.skip(sekunde)` u konzoli premota vrijeme s porukama (za provjere)
- 5 novih testova (zakup i put farmera, prekasno i raniji povratak, kombi sa zaposlenikom, slanje tijekom dana, spremanje i noć)

### v15 – torba i mobitel u igri, cijena gradnje, narudžbe u Dostavi (povratne informacije vlasnika)

- torba i mobitel više nisu desni stupac: ikone ispod zooma (tipke T i M) otvaraju ih kao ploče preko mape; panel zgrade također lebdi nad mapom, a torba se sama pokaže uz zgrade kojima treba (škrinja, štand, kokošinjac, radni stol, parkiralište); Esc zatvara sve
- mapa sada zauzima cijelu širinu (do 1700 px) i višu visinu (do 960 px): na 1400×1000 je 1368×830 umjesto otprilike 1000×680
- dok je mobitel zatvoren, nove poruke kratko iskaču u donjem lijevom kutu mape, a ikona mobitela ima značku s brojem nepročitanih; nova farma počinje s otvorenim mobitelom (uvod se ne gubi u iskačućim porukama); farmerov oblačić je iznad ploča
- nova pixel ikona torbe (kožna torba)
- **greška: nakon skice bunara nije pisalo koliko gradnja košta**, a pokušaj gradnje javljao je samo „Nemam dovoljno novca“. Sada: poruka gradnje kaže cijenu i sve što fali („Fali mi još 120 zl, 6 drva, 12 kamena“), nakon skiciranja farmer kaže cijenu i stiže obavijest, a radni stol ima karticu „plan je gotov“ s kvačicama za novac, drva, kamen i snagu; opis gradilišta navodi i materijale
- **Dostava:** popis „Stiže sutra ujutro“ na vrhu kartice, oznaka „naručeno N“ uz artikle, otkazivanje narudžbe do jutra (paket po paket, puni povrat, `cancelOrder()`); pumpa se ne može naručiti ako je već naručena, u torbi ili škrinji, ili montirana (`pumpStatus()`)
- **greška u spremanju:** pri učitavanju su se zadržavale samo narudžbe sjemena i gnojiva, a naručene pumpe, crijevo, prskalice i kokoši bi nestale (plaćene). Sada se čuvaju sve narudžbe iz kataloga
- 2 nova testa (dostava i otkazivanje, poruka gradnje)

### v16 – kraći rast: jeftino brzo, skupo sporije (povratna informacija vlasnika)

- čekanje od 3 dana na prvu berbu bilo je predugo; trajanje rasta sada prati vrijednost jedne parcele (urod × cijena): rotkvica i mrkva 1 dan, krumpir i kupus 2, blitva i rajčica 3, batat i bundeva 4 (prije 3–7)
- rotkvica posađena danas zrela je sutra ujutro, pa se od drugog dana svaki dan ima što prodati; bez zalijevanja i dalje raste upola sporije
- zarada po danu ostaje slična među usjevima (otprilike 2,5–4 zl po parceli dnevno za ★★), skuplji usjevi nisu nagrađeni samo time što su skupi
- spremljene farme ne trebaju prijenos: napredak se čuva kao udio, pa već posađeni usjevi samo ranije sazriju
- testovi više nemaju upisane dane rasta nego ih čitaju iz `CROPS`; novi test provjerava da skuplji usjev nikad ne raste kraće od jeftinijeg

### v17 – priručnik na mobitelu (ideja vlasnika)

- nova kartica mobitela „📖 Priručnik“: 17 tema (gnojivo, sjeme, usjevi, kvaliteta, voda, bunar, navodnjavanje, šuma, kokošinjac, energija, štand, tržnica, honorarci, radni stol, torba i dostava, dan i noć, tipke) kao popis koji se otvara klikom
- tražilica na vrhu: sve riječi, bez obzira na velika slova i č/ć/š/ž/đ; teme s riječju u naslovu idu prve i prva se sama otvori („gnojivo“ → Gnojivo); dok se tipka, prečaci igre (T, M…) ne reagiraju
- tekst je u novom modulu `src/guide.js` bez DOM-a; sve cijene, materijali, dani rasta, razine navodnjavanja i ostale brojke čitaju se iz `src/data.js`, pa priručnik prati promjene ravnoteže
- putokazi do priručnika: rečenica u uvodu nove farme, gumb „📖 Kako se što radi“ na radnom stolu (otvori temu izuma), a farmer bez gnojiva kaže kako se ono dobiva i gdje piše
- novi `tests/guide.test.js` (3 testa): teme bez „undefined/NaN“, gnojivo s pravom cijenom kao prvi rezultat, svi izumi, usjevi i troškovi gradnje su u priručniku

### v18 – pecanje, jestiva jaja (ideja vlasnika)

- nova pecaljka na radnom stolu (2 drva + 4 zl, `once: 'rod'`) postaje peti alat (tipka 5), skriven dok se ne izradi
- pecanje: s pecaljkom klik na ribnjak baci udicu (3 ⚡), za 3–8 s riba zagrize (plovak potone, „!“ iznad farmera, oblačić „Grize! Klikni!“); klik na mapu ili razmak povlači: unutar 0,45 s ★★★, unutar 0,9 s ★★, do 1,5 s ★; prerano uplaši ribu, prekasno pobjegne
- tri ribe kao nova roba (`GOODS` + `FISH` u `src/data.js`): šaran, linjak, rijetka štuka; prodaju se na štandu i tržnici, imaju kvalitetu i mogu se pojesti
- ribnjak ima 5 riba na dan (`s.pond.fish`, sprema se, puni se ujutro), da pecanje bude razonoda uz farmu, a ne zamjena za nju (otprilike 40 zl na dan)
- crtanje: štap, najlon s progibom i plovak koji se ljulja, krugovi na vodi; plovak i farmer okrenuti su prema sredini ribnjaka (`POND_CENTER`)
- jaja se mogu pojesti (+10 ⚡), gumb „Pojedi“ više nije skriven za jaja
- priručnik: nova tema „Pecanje i pecaljka“, jaja u temama energije i kokošinjca, tipke 1–5 i razmak
- 3 nova testa (pecanje u pravi čas, prerano/prekasno/izlovljeno/nova riba ujutro/spremanje pecaljke, jedenje jaja)

### v19 – novčići umjesto „zl“/„sr“, 5 dizajna novčića (povratna informacija vlasnika)

- u svim tekstovima igre cijene se pokazuju s pixel novčićima umjesto oznaka „zl“ i „sr“ („3 zl 50 sr“ → 3 + zlatnik, 50 + srebrenjak): `coinify()` u `src/ui.js` pretvara gotov DOM (paneli, mobitel, priručnik, gumbi, oblačić, obavijesti, iskačuće poruke, gornja traka, opis pod mapom); skočni opisi (title) ostaju tekst
- „+novac“ iznad štanda crta se s malim novčićima (`coinMini` 9×9)
- stari novčići bili su ružni (dithering na 16 px); novi se crtaju piksel po piksel iz širina redova (čisti krugovi, bez ditheringa), s udubljenim licem i ispupčenim znakom
- 5 skica (`COIN_STYLES` u `src/art.js`), zlato i srebro razlikuju se i oblikom: 1 Monogram (Z / S), 2 Klas (klas pšenice / grančica), 3 Nagnuti (3/4 pogled s nazubljenim bridom, zlatni s iskrom), 4 Hrpica (tri zlatna / dva srebrna), 5 Sunce i mjesec (nazubljeni rub)
- ⚙ Postavke → „Izgled novčića“: klik odmah promijeni sve novčiće u igri (`setCoinStyle`, `resetCoinArt`), izbor se pamti u postavkama; zadano je 1 (Monogram), dok vlasnik ne odabere
- srebro malo tamnije da se znak na licu bolje vidi; kartice radnog stola lome dugačke naslove u novi red

### v20 – odabran novčić „Sunce i mjesec“

- vlasnik je od 5 skica odabrao „Sunce i mjesec“: zlatnik sa suncem, srebrenjak s mjesecom, nazubljeni rub
- ostale četiri skice i izbornik „Izgled novčića“ u postavkama uklonjeni (`coin(kind)` u `src/art.js` crta samo odabrani dizajn); stara postavka `coinStyle` u spremljenim postavkama se zanemaruje

### v21 – cijene sjemena, idle pecanje, manje hrane za kokoši (povratne informacije vlasnika)

- **sjeme:** paket je ponegdje bio skuplji od 1 kg ploda (mrkva 1,50 zl naspram 0,90 zl/kg, krumpir, kupus, bundeva, batat 4 zl naspram 3,30 zl/kg). Novo pravilo: paket uvijek jeftiniji od 1 kg ploda (★★), sjemenka najviše desetina vrijednosti parcele. Paketi: rotkvica 1,50, mrkva 0,60, krumpir 0,70, kupus 0,80, blitva 1,80, rajčica 2,00, batat 2,40, bundeva 1,00 zl
- izjednačena zarada po parceli i danu: krumpir 6 kg (prije 5), blitva 3 kg (prije 2); sad svi usjevi daju otprilike 2,9–3,9 zl po parceli dnevno
- Dostava: sjeme u dva reda (naziv, „plod X/kg · N kg po parceli“), gumb s cijenom paketa, naslov „Sjeme (paket od 5 sjemenki)“
- **pecanje je potpuno idle** (umjesto klikanja na ugriz): s pecaljkom klik na ribnjak i farmer peca sam do 22 h ili dok ga ne pozoveš; 1 ⚡ na sat; ribnjak svako jutro dobije „sreću“ za taj dan (0–5 riba, težine `FISHING.daily`), ugriz svakih 40 min do 3 h igre dok ima sreće, nasumična vrsta, težina i kvaliteta (★–★★★); pecanje se sprema i nastavlja nakon ponovnog učitavanja; koliko je riba u ribnjaku se ne pokazuje, samo „ulov danas“
- **kokoši:** kokoš pojede 200 g na dan umjesto 1 kg (1 kg ploda nahrani 5 kokoši), hranilica 20 kg umjesto 60; hrana se vodi u kg na 100 g točno
- testovi: novi test pravila za cijene sjemena i zaradu po danu; testovi pecanja prepisani (cijeli dan sam, dani bez ribe i sretni dani, prekid, umor, puna torba, nastavak nakon učitavanja); test kokošinjca po 200 g

### v22 – kartice mobitela uvijek stanu (povratna informacija vlasnika)

- greška: s više od 9 nepročitanih obavijesti značka je raširila karticu „Obavijesti“ i izgurala „Priručnik“ izvan mobitela (kartice su imale širinu „koliko treba“)
- sada su četiri kartice uvijek jednako široke i stanu u mobitel; dugi natpis se skrati s „…“ (puni naziv je u opisu kartice)
- značke (obavijesti, novi poslovi) lebde u gornjem desnom kutu kartice i ne mijenjaju joj širinu; više od 99 piše „99+“ (i na ikoni mobitela)
- kartica Priručnik bez ikone 📖 da ostane mjesta

### v23 – gnojivo s kvalitetom i dozama, pet klasa ploda (povratna informacija vlasnika)

- **pet klasa ploda** umjesto četiri, farmerskim izrazima (tržne klase): ★ škart, ★★ II. klasa, ★★★ I. klasa, ★★★★ ekstra, ★★★★★ za sajam; cijene ★ 50 %, ★★ 100 %, ★★★ 130 %, ★★★★ 160 %, ★★★★★ 200 %; ★★★★★ ima ljubičaste zvjezdice
- **vreća gnojiva = 10 doza** (10 parcela); gnojivo se u torbi broji u dozama, a alat gnojiva pokazuje najbolju kvalitetu i broj doza
- **gnojivo ima kvalitetu ★–★★★** (`fertilizer:1..3`): kompost na radnom stolu od 5 kg jedne vrste ploda iz torbe (gumb „Kompost ★★“ uz svaki plod, uz „Sjeme“) daje vreću iste kvalitete kao plod, najviše ★★★; kupovno gnojivo (6 zl) je ★★; stari recept „2 kg loših plodova → 1 gnojivo“ uklonjen
- bonus kvalitete po gnojivu (`FERT_BONUS`): ★ +8, ★★ +14, ★★★ +22; pragovi klasa (`TIER_AT`) 40 / 65 / 85 / 98, pa ★★★★★ daje samo ★★★ gnojivo uz zalijevanje svaki dan i berbu isti dan; dron i dalje najviše ★★★
- parcela pamti kvalitetu gnojiva (`p.fert` 0–3); prvo se troši najbolje gnojivo iz torbe
- stare farme: gnojivo bez kvalitete postaje ★★ (isti broj doza), pognojene parcele ★★
- priručnik: nove teme o gnojivu i kvaliteti (klase, kako do ★★★★★), tekstovi „škart“ umjesto „loši plodovi“
- testovi: klase i gnojivo (★ i ★★ → ekstra, ★★★ → za sajam, dan kasnije ili dan bez vode → ekstra), kompost (5 kg, kvaliteta, najviše ★★★, jaja ne), dostava 10 doza ★★, gnojenje troši doze

### v24 – kiša, malč, obavijesti, otkup, hladnjača, narudžbe kupaca, pčele, uređenje, ljubimac

- radni stol: opis „Sjeme i kompost iz plodova“ sad je u tri retka (sjeme, kompost, pravilo za ★★★★★)
- **kiša** (`RAIN_CHANCE` 22 %): kišni dan ujutro zalije sve posađeno i sve što se posadi tog dana (vrijedi kao ručno zalijevanje), manje kupaca (60 %); prognoza za sutra (`s.tomorrow`) na mobitelu i uz sat; kiša se crta kao kosi mlazovi i hladniji ton; uz sat je i dan u tjednu
- **malč**: parcela pamti `mulch` i `wetLeft`; zalivena malčirana zemlja ostaje vlažna 2 dana; malč s radnog stola (2 drva → 10 doza) ili iz Dostave (3 zl); novi alat 6 s ▾ „malčiraj sve“; iverje se crta na parceli
- **obavijesti u browseru** (⚙ postavke, traži dopuštenje): kad igra nije u fokusu — sazrelo, štand prazan (novi događaj `standempty`), kombi se vratio, nova narudžba
- **otkup** (Dostava → Otkup): dijelovi, gnojivo, malč i ukrasi za 50 % nove cijene, paket po paket, prvo iz škrinje (`sellBack`, `buybackList`)
- **hladnjača**: bez nje svaka hrpa ploda u škrinji svako jutro ima 40 % šanse pasti za klasu; recept „Hladnjača“ (150 zl, 8 kamena) to zaustavlja, škrinja postaje ledeno plava
- **narudžbe kupaca** (`s.requests`): do 3 odjednom, 50 % šanse za novu svako jutro; „8 kg mrkve ★★★ ili bolje do petka“; predaju se na štandu iz torbe (prvo najslabija dovoljno dobra klasa), plaća +50 %; propuštene nestanu s porukom; popis i na mobitelu (Poslovi); nazivi usjeva dobili genitiv (`gen`)
- **pčele**: košnica s radnog stola (10 zl, 6 drva), postavlja se na travu (najviše 5), svaki drugi dan 1 kg meda (do 6 kg), klik skuplja; med (10 zl/kg) se prodaje ili jede; pčele zuje oko košnice
- **uređenje farme**: kamena staza, ograda (spaja se sa susjednim), cvjetna gredica, klupa, vrtni patuljak, lampion (noću svijetli) u Dostavi; postavljanje odmah na klik s prozirnim pregledom (zeleno/crveno), više komada zaredom; uklanjanje gumbom „Ukloni košnicu ili ukras“
- traženje puta sad zna za postavljene stvari (`walkFn`): košnice, ograde i klupe zaprečuju prolaz, a postavljanje koje bi zatvorilo put do kuće, svih zgrada, parcela, ceste ili izlaza u grad se odbija (`farmStaysOpen`)
- **ljubimac**: pas Šarko ili mačka Maca (5 zl, Dostava → Ljubimac); prati farmera korak iza, sjedne kad stane, čeka kod vrata kad je farmer u kući ili gradu; klik je maženje (+5 ⚡ jednom na dan)
- priručnik: 9 novih tema (vrijeme, malč, narudžbe, hladnjača, otkup, pčele, uređenje, ljubimac, obavijesti)
- testovi: 8 novih (kiša i prognoza, malč, škrinja i hladnjača, narudžbe, otkup, pčele i ukrasi, zatvaranje puta, ljubimac)

## Napravljeno 13. studenog 2026.

### v25 – Dostava kao web shop

Vlasnik je javio: kod naručivanja sjemena popis u Dostavi „skoči“ pa ga svaki put treba ponovno spuštati; na mobitelu želi brojač „− broj +“ kao u web shopovima, sitnije cijene i bez zelenog okvira oko cijene.

- **uzrok skakanja**: položaj klizača se čuvao, ali na vrh Dostave se kod svake nove narudžbe dodavao (i rastao) okvir „📦 Stiže sutra ujutro“ s redom po narudžbi, pa je sav katalog ispod odlazio prema dolje
- okvir s popisom narudžbi i oznaka „naručeno N“ su maknuti; umjesto njih na vrhu je **traka košarice** fiksne visine u jednom retku („📦 Sutra stiže 3 stavke · 2 zl“ ili „📦 Košarica je prazna“), pa se popis pri naručivanju ne pomiče ni za piksel (provjereno mjerenjem položaja reda prije i poslije klika)
- svaki artikl (vrt, navodnjavanje, kokoš, sjeme, ukrasi) ima **cijenu kao običan tekst** (11 px, manji novčići, bez gumba) i **brojač − broj +**; broj su paketi koji stižu sutra, + naruči još jedan (`orderSeeds`/`orderItem`), − otkaže jedan uz puni povrat (`cancelOrder`); tooltip na + kaže koliko novca fali ili zašto je zaključan (pumpa, kokošinjac)
- pravila u `sim.js` nisu mijenjana; priručnik (tema Dostava) i README opisuju novi brojač
- udomljavanje ljubimca i Otkup i dalje imaju gumbe s cijenom (to nije naručivanje u košaricu)

### v26 – sporiji hod, brži kombi

Vlasnik: farmer bi mogao hodati malo sporije, a Joža bi kombijem trebao stići u grad brže nego farmer pješice.

- `WALK_SPEED` 5 → 4 polja u sekundi (ljubimac i dalje stigne farmera, kupci hodaju 3)
- `MARKET.travel` (60 min za oboje) zamijenjen s `MARKET.walk` (60 min, farmer pješice) i `MARKET.drive` (20 min, kombi); `tripMinutes(who)` u `sim.js` bira trajanje za odlazak, povratak, rani povratak i provjeru „prekasno“, pa kombi može krenuti do 12:40, a farmer do 12:00
- animacija kombija i učitavanje spremanja koriste nova trajanja; tekstovi na parkiralištu, u gornjoj traci („Kombi se vraća oko 13:20“) i u priručniku pokazuju oba trajanja
- novi test: kombi i farmer krenu zajedno, kombi stiže prvi; pješice je prekasno kad kombi još može

### v27 – nadogradnje izuma, korak 1: automatizacija

Vlasnik je tražio da svaki izum s radnog stola ima nadogradnje, a dron da bere od ★★ do ★★★★★. Dogovoren je plan u tri koraka: (1) automatizacija, (2) ostali izumi, (3) online prodaja i dostava. Ovo je korak 1.

- **zajednički sustav nadogradnji**: tablica `UPGRADES` u `data.js` (linija → `of` izum, `values` po razinama, `steps` s cijenom, drvom i kamenom, `text`), razine u `s.levels`; `upgrade(s, line)`, `upgradeProblem`, `nextStep`, `levelValue` u `sim.js`. Izrađeni izum ostaje na radnom stolu kao kartica „✔ ime“ s linijama nadogradnji (mjerač, „Sad: …“, „Razina N: …“, gumb s cijenom)
- **dron**: kupnja 600 → 300 zl. Kamera ★★/★★★/★★★★/★★★★★ (bere samo plodove do te kvalitete; bolje ostavlja i ujutro javi „ostavio N parcela“; kad im kvaliteta čekanjem padne na njegovu razinu, pobere ih ipak). Motori 6/9/12 polja/s uz predah 3/2/1 s. Košara 1/3/6 parcela: dron sad stvarno nosi urod (`drone.load`) i leti do krova kad je pun ili nema više posla, pa istovari u škrinju; dok nosi, ispod njega visi sanduk
- **replant.py**: v1 posadi, v2 i zalije, v3 i pognoji najboljim gnojivom iz škrinje
- **velika kanta**: 30 → 50 → 80 zalijevanja
- **navodnjavanje iznova**: prskalica uvijek zalije 4 parcele oko križanja. Nadogradnje: **Pumpa** 6/12/24 prskalice (višak stoji blijed, postavljanje preko kapaciteta javlja „pumpa pogoni najviše…“) i **Mlaznice** 50 %/80 %/100 % ručnog zalijevanja, 4. razina fertigacija: spremnik kod pumpe (60 doza) puni se gumbom „Ulij gnojivo iz torbe“, a prskalice svako jutro pognoje nepognojeno, prvo najboljim
- **greška**: kartica nadogradnje prskalica nikad se nije prikazivala (bila je vezana uz recept „Prskalica“ koji je nestao kad su prskalice prešle u Dostavu); sad je kartica „Navodnjavanje“ na radnom stolu čim je bunar sazidan
- **greška**: popisi na pločama (radni stol, Dostava) skakali su na vrh kad bi se ploča iscrtala iznova, npr. kad se pri naručivanju promijeni novac. To je vjerojatno bio pravi uzrok vlasnikova prigovora „radni stol se resetira kad naručujem sjeme“. `renderIfChanged` sad pamti i vraća položaj svih pomičnih popisa
- **spremanje v7**: `levels`, `tank`, `drone.load`. Prijenos iz v6: dron dobiva kameru ★★★ (kao prije), mlaznice 80 % (stara voda je vrijedila 75 %; uz staru razinu navodnjavanja 5+ dobiva 100 %), pumpa dovoljno jaka za već postavljene prskalice
- priručnik: nova tema „Nadogradnje izuma“, prepravljene teme Navodnjavanje, Voda, Kvaliteta i Radni stol
- testovi: 4 nova (pumpa i mlaznice, fertigacija, dron s kamerom, košarom i motorima, replant v1–v3, kanta) i prijenos v6 spremanja; stari test 10 razina dosega maknut
- usput: pri izradi se jedna skripta greškom ispraznila `src/sim.js`; vraćen je iz gita i ponovno su primijenjene promjene iz v26 i v27 (testovi to potvrđuju)

Dogovoreno za sljedeće korake (vlasnik je odobrio sve):
- **korak 2**: pecaljka (štap: više ★★★, mamac: kraće čekanje, mreža: do 7 riba dnevno), malč (drobilica 20 doza, kora 3 dana), košnica (veća 10 kg, med svaki dan, oprašivanje susjednih parcela) + **tegle za med** (narudžba u Dostavi, 1 tegla po kg; bez tegli med ostaje u košnici; cijena meda malo viša), hladnjača (36 i 48 mjesta), kokošinjac (15 kokoši, hranilica 60 kg, inkubator), bunar (slavina uz polje), polje (staklenik: dan brže), **„Reklame i plakati“** umjesto SEO ploče: 5 razina po +10 % kupaca na štandu (plakat, letci, novine, radio, jumbo plakat); postojeća SEO ploča → razina 5
- **korak 3**: online prodaja na laptopu u kući (webshop, Google Business, SEO, društvene mreže; farmer ih radi sam kao honorarce, troše vrijeme i energiju); online narudžbe ujutro, plaćaju oko +30 %; paketi idu u kutiju za dostavu; Joža vozi pakete poslijepodne nakon tržnice uz dodatnu dnevnicu, kasnije drugi kombi s drugim vozačem samo za dostavu, i **zaposlenik za pakiranje paketa** kad Joži bude previše posla

### v28 – željezo i plastika za strojeve

Vlasnik: umjesto kamena za prskalice, dron i slične elemente koristiti metal, željezo ili plastiku.

- novi materijali **željezo** i **plastika** (`MATERIALS` u `data.js`, uz drva i kamen); `hasMats`, `useMats` i novi `matsText` u `sim.js` rade s bilo kojim materijalom, pa se novi dodaje samo u tablicu
- izvori: Dostava → „Materijal za strojeve“ (5 kom željeza 8 zl, 5 kom plastike 6 zl; stižu u škrinju, otkup za pola cijene) i odbačeni dijelovi u šumi (sad češći; osim crijeva i prskalice daju 1–3 željeza ili plastike)
- kamen ostaje samo za gradnju (bunar, kokošinjac); strojevi sad traže: dron 3 željeza + 3 plastike, kamera drona 3/6/10 plastike, motori 3/6 željeza, kanta 2/4 željeza, pumpa 4/8 željeza, mlaznice 2/4/8 plastike, hladnjača 6 željeza + 4 plastike (umjesto 8 kamena); košara drona i dalje drvo
- pixel art ikone: tri željezne šipke, hrpa plastičnih ploča (plava, bijela, zelena)
- poruke i priručnik govore odakle se željezo i plastika nabavljaju
- test: narudžba, dostava, otkup i tekst materijala; postojeći testovi strojeva sad dodaju željezo i plastiku

### v29 – nadogradnje izuma, korak 2: ostali izumi

Vlasnik je rekao „nastavi“, pa je napravljen dogovoreni korak 2 iz v27. Sve nove linije su retci u `UPGRADES` (`data.js`); radni stol ih sam crta.

- **čije su nadogradnje**: `of` sad može biti i zgrada (`well`, `coop`), `field` (uvijek tu) ili recept koji se radi više puta (`mulch`, `hive`; nadograđuje se i prije prve izrade). `owns()` u `sim.js` je jedno mjesto za tu provjeru. Radni stol ima nove kartice „✔ Bunar“, „✔ Kokošinjac“ i „Polje“, a malč i košnica imaju linije ispod svog recepta
- **pecaljka**: Štap 30/50/70 % ulova ★★★ (ostatak ★ i ★★ kao prije, 2 : 5), Mamac riba grize ×0,7 i ×0,5 brže, Mreža za ribu do 7 riba na dan (dnevna sreća 0–5 se razvuče na 0–7, pa loš dan ostaje loš)
- **malč**: Drobilica (2 drva → 20 doza; recept ima `nLine`), Kora (vlažno 3 dana). Parcela pamti koliko dana drži njen malč (`p.mulch` je broj), pa nadogradnja ne mijenja već malčirane parcele
- **košnica**: Nastavak 10 kg, Matica med svaki dan, Roj: pčele oprašuju parcele do 5 polja od košnice (+4 boda kvalitete, `p.pollen`); savršena parcela s ★★ gnojivom tako stiže do 98 = ★★★★★. **Tegle za med** u Dostavi (10 kom 3 zl): med se skuplja samo u tegle iz torbe, tegla po kilogramu, bez tegli ostaje u košnici. Med poskupio 10 → 12 zl/kg
- **hladnjača**: Police 24 → 36 → 48 mjesta (škrinja se produži odmah)
- **kokošinjac**: Prostor 9 → 12 → 15 kokoši, Hranilica 20 → 40 → 60 kg, Inkubator: jaje iz kokošinjca grije se 3 jutra i izleže se kokoš, samo dok ima mjesta (računajući i naručene kokoši)
- **bunar**: Slavina uz polje na južnoj ogradi prvog polja (`TAP` u `world.js`, pločica ograde, pa ne zaprečuje ništa); kanta se puni s staze ili iz polja, a skupno zalijevanje ide po vodu na najbliži izvor, sad i na slavinu. Crtež: cijev s crvenim kolom na ogradi
- **polje**: Staklenik (350 zl, 10 drva, 12 plastike): sve dozrijeva dan brže, najmanje 1 dan (`cropDays`); na mapi stakleni okvir nad poljima
- **Reklame i plakati** umjesto SEO ploče: plakat 20 zl (+10 %), pa letci, oglas u novinama, reklama na radiju i jumbo plakat (svaka +10 %, ukupno +50 %). Stara SEO ploča (+60 %) postaje 5. razina
- **spremanje v8**: nove razine u `levels`, `coop.hatch`, `p.pollen`, `p.mulch` kao broj dana. Prijenos iz v7: `mulch: true` → 2 dana, `seo` → Reklame 5. razina, škrinja dobiva mjesta prema policama
- poruke: „nemam tegle“, izlegla se kokoš, kokošinjac pun (s brojem iz nadogradnje); kokošinjac pokazuje jaje u inkubatoru, škrinja broj mjesta hladnjače, opis košnice koliko je meda i ima li tegli
- priručnik: nove rečenice u temama Usjevi (staklenik), Malč, Bunar, Pecanje, Kokošinjac, Štand (reklame), Hladnjača i Pčele; popis nadogradnji sad piše čija je koja linija („Pecaljka · Štap: …“)
- usput: tekst košare drona „6 parcele“ → „6 parcela“
- testovi: 9 novih (vlasnik svake linije, pecaljka, malč, košnica i oprašivanje, police, kokošinjac i inkubator, slavina i skupno zalijevanje, staklenik, reklame i prijenos SEO ploče); test crteža pokriva slavinu i ikonu tegle

### v30 – na mobitel samo bitne obavijesti, sitnice na mapi

Vlasnik: na mobitelu je previše obavijesti. Ondje trebaju samo bitne (npr. dronu je nestalo gnojiva), a tko je što kupio na štandu i koliko je dron ubrao neka se piše iznad štanda, drona i drugih odgovarajućih objekata.

- **oznake na mapi**: `renderer.note(mjesto, tekst, ton)` u `render.js`. Kratka oznaka se pojavi iznad mjesta (štand, dron, kokošinjac, škrinja, parkiralište, bunar, kuća), najviše 3 po mjestu (novija dolje, starije gore), i nestane za 5 s. Crta se zadnja, u pikselima ekrana: ista veličina na svakom zoomu, čitljiva i noću, ne izlazi preko ruba mape; oznaka drona putuje s dronom
- **preseljeno na mapu**: kupnja na štandu („🛒 3 kg mrkva ★★★ · +3 zl 51 sr“), kupac bez robe, otvaranje i zatvaranje štanda; dron („🚁 1 parcela · 4 kg u škrinju“ pri istovaru, „ostavio N parcela“ ujutro); jaja, dostavljene i izlegle kokoši; dostava u škrinju; kombi (polazak s dnevnicom, prazan kombi, povratak s prodanim kg i novcem, zaposlen/otpušten); fertigacija; kiša; plaćen honorarac
- **maknuto s mobitela** (oblačić, traka ili sam mobitel to već pokazuju): prognoza, ulov i kraj pecanja, polazak i dolazak na tržnicu, narudžba i otkazivanje u Dostavi, otkup, predana narudžba kupca, udomljen ljubimac, nove ponude poslova (značka na kartici Poslovi), niknulo u šumi i samoniklo sjeme, broj zalivenih parcela u jutarnjem izvještaju, zbirna poruka „Dron je ubrao N“ svakih 10 s
- **ostaje na mobitelu** (i iskače u kutu mape): problemi i ono što traži igrača: škrinja puna za dron, štand prazan, gladne kokoši, trulež, plodovi u škrinji gube kvalitetu, nova i propala narudžba kupca, Joža bez dnevnice, novo u katalogu, sazidan bunar ili kokošinjac i montirana pumpa, jutarnji izvještaj, uvodni savjeti
- **nova upozorenja** (`sim.js`): `droneshort` kad replant.py nema sjemena ili (v3) gnojiva u škrinji, `tankempty` kad je spremnik fertigacije prazan, a prskalice dosežu nepognojene parcele. Na mobitel stižu jednom na dan po vrsti (`warnOnce` u `main.js`), da se ne ponavljaju svaki let drona. `unloaded` (koliko je dron istovario) hrani oznaku iznad drona
- priručnik: nova tema „Obavijesti: mobitel i mapa“; README i uvodni savjet opisuju podjelu
- test: upozorenja drona (sjeme, gnojivo, ništa kad svega ima), istovar s brojem parcela i kg, prazan spremnik fertigacije

### v31 – korak 3, prvi dio: web shop i online narudžbe

v25–v30 su prvo commitani (`8ace00f`). Vlasnik je pitao što je s web shopom i odobrio da se krene; korak 3 je podijeljen na tri dijela (1. laptop i web shop, 2. Joža vozi pakete, 3. drugi kombi i pakirer). Ovo je prvi dio.

- **laptop u kući** (panel kuće): četiri kanala iz `ONLINE.channels` u `data.js`: Web shop (4 h), Google Business profil (1 h), SEO za web shop (3 h), Društvene mreže (2 h); ostali traže web shop. Rade se kao honorarac bez plaće (`buildOnline` stavi posao u `s.gigs.active` s poljem `online`; `finishGig` tada uključi kanal umjesto isplate). Troše 6 ⚡ po satu
- **online narudžbe** (`onlineOrders` u jutru): svaki gotov kanal ima svoju šansu za novu narudžbu (0,6 / 0,4 / 0,5 / 0,5), najviše 5 otvorenih. Narudžba traži plod iz kataloga u klasi ★★–★★★★ (jaja i med u ★★, ako ima kokoši ili košnica), rok 2–4 dana, plaća 30 % više od štanda (`orderPay`)
- **kutija za pakete** na parkiralištu (panel „Put u grad“): popis narudžbi, „Spakiraj iz torbe“ (1 ⚡, najslabija dovoljno dobra klasa, kao narudžbe na štandu) i „Odnesi N paketa na poštu“. Spakirani paketi se vide kao kartonske kutije kraj putokaza
- **pošta u gradu**: novi put `goToPost` koristi postojeći put farmera u grad (`trips.farmer` s `post: true`): pješice 1 h, predaja, odmah natrag; pošta radi do 17 h. Kad farmer ide na tržnicu, pakete preda pri dolasku. Plaća se na pošti (`postParcels`)
- **rok**: ujutro nakon roka narudžba propada; spakirani paket se vrati u škrinju (`items` pamti što je u njemu)
- poruke: nova online narudžba i propala narudžba idu na mobitel (traže igrača); poslani paketi kao oznaka iznad parkirališta i oblačić; gornja traka „📮 Farmer nosi pakete na poštu“; mobitel → Poslovi ima popis online narudžbi
- **spremanje v9**: `online` (kanali, narudžbe sa spakiranim sadržajem); posao na kanalu se nastavlja nakon ponovnog učitavanja
- priručnik: nova tema „Web shop i online narudžbe“; jaja i med dobili su genitiv („6 kom jaja“, „2 kg meda“)
- testovi: 4 nova (izrada kanala bez plaće, narudžbe po kanalima i cijena, pakiranje, pošta, rok i povrat u škrinju, paketi na putu na tržnicu i nastavak nakon učitavanja)

### v32 – narudžbe plaćaju klasu koju predaš (povratna informacija vlasnika)

Vlasnik: narudžbe na štandu i online ne skaliraju. Kupac traži npr. ★★ ili bolje za 10 zl; ako dobije ★★★★★, treba platiti vrijednost robe ★★★★★ plus dodatak (online +30 %).

- `goodsPay(crop, items, extra)` u `sim.js`: svaka predana jedinica po cijeni na štandu za svoju klasu, zbroj puta (1 + dodatak)
- **štand**: `fulfillRequest` plaća predanu robu + `REQUESTS.bonus` (50 %, nepromijenjeno); `requestPay(r)` bez robe je najmanja cijena (sve u traženoj klasi)
- **online**: `packOrder` upisuje u `o.pay` vrijednost paketa + `ONLINE.markup` (30 %); pošta isplaćuje taj iznos. `orderPay(o)` računa iz `o.items` kad je paket spakiran, pa učitavanje spremljene igre zadrži višu cijenu
- `orderPick(s, r)`: što bi se uzelo iz torbe (najslabija dovoljno dobra klasa prva), bez uzimanja; koriste ga predaja, pakiranje i prikaz
- kartice narudžbi (štand, kutija za pakete): „Plaća vrijednost robe +50 %/+30 %, najmanje X. U torbi: N kg → Y“, gdje je Y iznos za ono što bi se sad predalo; spakirani paket pokazuje svoj stvarni iznos
- priručnik: teme „Narudžbe kupaca“ i „Web shop i online narudžbe“ opisuju novo plaćanje
- testovi: bolja klasa na štandu plaća svoju cijenu + 50 %, mješavina ★★ i ★★★★★, paket ★★★ + ★★★★, paket ★★★★★ zadrži višu cijenu nakon učitavanja

### v33 – ljestvica cijena: štand najjeftiniji (pravilo vlasnika)

Vlasnik je pitao zašto online plaća +30 %, a narudžba na štandu +50 %. Te dvije brojke su bile odvojene odluke (štand v24 moja procjena, online iz plana za korak 3) i nisu bile usklađene. Pravilo vlasnika: štand je najjeftiniji jer nema dodatnih troškova; online, tržnica i dostava su skuplji zbog troškova tih usluga.

- ljestvica: štand cijena klase → narudžba na štandu **+10 %** (`REQUESTS.bonus`, bilo 50 %) → tržnica **+20 %** (novo `MARKET.markup`; dosad iste cijene kao štand) → online **+30 %** (`ONLINE.markup`, nepromijenjeno)
- `sellOne` dobio parametar dodatka; tržnica (farmer i kombi) prodaje s `MARKET.markup`, štand bez dodatka
- priručnik (Tržnica) i README (tržnica, narudžbe, web shop, odjeljak „Ljestvica cijena“) usklađeni
- test: svaka prodaja na tržnici plaća cijenu štanda +20 %; ljestvica narudžba < tržnica < online

### v34 – tržnica +10 %, dostava bez poštarine (odluka vlasnika)

Vlasnik je pitao je li +20 % za tržnicu previše. Puni tržni dan proda oko 160 kg (oko 40 kupaca po 2–6 kg), 320–400 zl prometa: +20 % donosi 65–80 zl više od štanda, više nego dvostruko više od Jožine dnevnice (30 zl), a +10 % otprilike koliko iznosi dnevnica. Prednost tržnice je količina, a ne cijena.

- tržnica **+10 %** (`MARKET.markup`), narudžba na štandu **+5 %** (`REQUESTS.bonus`), da ostane jeftinija od tržnice; online ostaje +30 %
- **odluka vlasnika za korak 3, drugi dio**: dostava paketa košta samo Jožinu dnevnicu; kupac plaća samo online cijenu, bez poštarine. Ne komplicirati

## Napravljeno 16. studenog 2026.

### Vraćanje v25–v34 u `dev`

Rad od v25 do v34 (commit `223ac71` i lokalni backup `d764ab8` od 14. 11.) ostao je samo na lokalnoj grani `backup-lokalno`: kad je `dev` usklađen s GitHubom, dev-farm na `dev` vratio se na v24. Vlasnik je to primijetio jer dron nije brao ★★★★★, a prskalice nisu gnojile. Mapa `dev-farm/` vraćena je iz `backup-lokalno` (samo ona, ostali projekti s te grane nisu dirani); na `dev` nije bilo dev-farm promjena kojih nema na backupu, pa nije bilo sukoba.

### v35 – rad na polju: sporiji farmer, radnje koje traju, povlačenje mišem, serija (ideja vlasnika)

Točka 1 vlasnikove nove liste (16. 11.). Dizajn: `docs/specs/2026-11-16-field-work-design.md`, plan: `docs/plans/2026-11-16-field-work.md`. Točke 2 (kupovanje parcela) i 6 (reputacija na tržnici) vlasnik je stavio na pauzu; točka 3 (sučelje) je sljedeća, a kod točke 4 (materijali) treba stati i dogovoriti se s vlasnikom.

- **hod**: `WALK_SPEED = NPC_SPEED` (3 polja/s, prije 4) – vlasnik: farmer hoda kao svi ostali na mapi
- **radnje traju** (`WORK_SECONDS` u `data.js`): sadnja, berba i čišćenje trule parcele 1,5 s, zalijevanje, gnojenje i malčiranje 1 s, punjenje kante 2 s. `arrive()` za posao na parceli postavlja `farmer.busy = { what: 'work', act, left, total, task }`, a kad istekne, `doTask()` izvrši isti kod kao prije. `workAct(s, task)` kaže koja bi se radnja izvršila; kad nema posla ili energije, zadatak se izvrši odmah (pa poruka stiže bez čekanja). Energija se troši na kraju; novi klik, Esc, spavanje, nesvjestica i odlazak u grad prekidaju radnju bez troška; ako je dron u međuvremenu pobrao parcelu, farmer je preskoči
- **poza**: `person({ pose: 'bend' | 'pour' })` u `art.js` (čučanj s rukama u zemlji koje se miču, ili ispružena ruka); uz `pour` se crta nagnuta kanta, a kod zalijevanja iz nje kaplje. Traka napretka za posao na parceli je ispod farmerovih nogu, jer bi je oblačić iznad glave prekrio
- **povlačenje mišem**: lijeva tipka preko polja s alatom; `tilesBetween` popuni pločice koje brzi miš preskoči, `dragTargets` ostavi samo otključane parcele s poslom (žuti okvir), `startJobOn` na otpuštanje pokrene posao; isti alat dok farmer radi dodaje na kraj reda, drugi alat zamijeni posao. Kratki klik radi kao prije. `jobTargets` i povlačenje dijele iste uvjete (`jobFits`, `jobCap`)
- **serija**: nova vrsta posla `series` (Ruke ▾ → „Serija: poberi, posadi, zalij“, sve ili jedna vrsta, ili Shift + povlačenje rukama). Po parceli: berba → sadnja iste vrste (bez nje vrsta iz vrećice, bez ikakvog sjemena parcela ostaje prazna i serija ide dalje) → zalijevanje (prazna kanta: farmer ode po vodu; kišni dan: nema zalijevanja). Brojač ide po parcelama („serija 2/6“), ■ prekida
- tekstovi oblačića za malčiranje i seriju (prije su falili za malč)
- priručnik: nova tema „Rad na polju: povlačenje i serija“ (trajanja iz `WORK_SECONDS`), tipke spominju povlačenje i Shift; README opisuje rad na polju i zašto je ručni rad namjerno spor
- popravci nakon završnog pregleda: (1) kad radnja istekne, izvrši se samo ako je na parceli još isti posao – pojedinačni klik više ne posadi umjesto berbe koju je dron preuzeo niti se žali „već zaliveno“ nakon kiše; (2) svaki zadatak sadnje pamti svoje sjeme, pa promjena sjemena u vrećici usred povlačenja posadi nove parcele novim sjemenom (posao staje tek kad nijedan zadatak nema sjemena); (3) Esc ili izlazak miša s mape usred povlačenja ne okida klik na pločici gdje se pusti tipka; (4) Esc prekida i pojedinačnu radnju, ne samo skupni posao
- testovi: 16 novih (brzina, promijenjena parcela kod pojedinačnog klika, promjena sjemena usred povlačenja, radnja traje i troši na kraju, prekid klikom, preskakanje promijenjene parcele, nesvjestica usred radnje, poze u crtežu, `tilesBetween`, `dragTargets`, povlačenje i dodavanje, zamjena posla i grad, serija, serija bez sjemena, kiša i umor, Shift-povlačenje) i tema priručnika; pomoćnik `walkTo` u testovima čeka i da radnja završi

### v36 – trule parcele u skupnim poslovima (povratna informacija vlasnika)

Vlasnik je pustio usjeve da istrunu i mogao ih je čistiti samo jednu po jednu – propust. Dodatak dizajnu je u `docs/specs/2026-11-16-field-work-design.md`, plan u Tasku 6 plana.

- „Poberi sve“ (▾ uz ruke, tipka B, i izbor jedne vrste) obiđe zrele i trule parcele: zrele bere, trule čisti (`WORK_SECONDS.clear` 1,5 s, 1 ⚡). Isto povlačenje rukama
- serija na truloj parceli: očisti → posadi istu vrstu → zalij
- čišćenje izdvojeno u `clearPlot()` (koriste ga klik, berba i serija); `jobFits` za berbu i seriju uključuje trule parcele; novi `rottenCount(s)`
- alat ruku pokazuje „zrelih: N · trulih: M“, izbornik berbe broji „parcela“; oblačić na kraju: „Gotovo! Ubrano 2, očišćeno trulih 3 (★★★ 2 kg).“
- dron i replant.py i dalje ne diraju trulež (moguća nadogradnja kasnije)
- priručnik (Rad na polju) i README to opisuju; testovi: 4 nova (berba čisti trulo, samo jedna vrsta, povlačenje, serija na truloj parceli) i provjera priručnika

### v37 – torba i škrinja: „Sortiraj“ i premještanje mišem (točka 3, prvi dio; odluka vlasnika)

Dizajn: `docs/specs/2026-11-16-bag-sort-drag-design.md`, plan: `docs/plans/2026-11-16-bag-sort-drag.md`. Vlasnik: gumb za sortiranje (ne automatsko), prema zadanom po količini od najviše prema najmanje, bez praznih mjesta; igrač može mišem premjestiti kamo hoće.

- `sortSlots(s, which, nameOf)` u `sim.js`: zbroji količine po predmetu, spoji nepune hrpe (po `STACK_MAX`), poreda po ukupnoj količini silazno pa po imenu (`localeCompare('hr')`, imena daje `itemName` iz `ui.js`), prazna mjesta na kraj
- `dropItem(s, from, slot, to, target)`: ista mreža – premjesti na prazno, spoji s istim predmetom (višak ostaje), zamijeni s drugim; druga mreža – ista pravila kao `moveItem` (izdvojena u `moveProblem`), pa prazno mjesto ili isti predmet uzme hrpu točno tamo, a drugi predmet šalje je na prvo slobodno mjesto
- sučelje: gumb „Sortiraj“ u zaglavlju torbe i iznad škrinje, štanda i kombija; mjesta su `draggable` (HTML5 drag & drop), prazna mjesta primaju spuštanje; povučeni predmet poluproziran, ciljno mjesto žuto
- popravci nakon završnog pregleda: spuštanje na punu hrpu istog predmeta (99) ide na prvo slobodno mjesto umjesto lažnog „škrinja/torba puna“ (koji je u škrinji javljao i poruku drona); plodovi koji u škrinji bez hladnjače izgube klasu ostaju na svom mjestu (prije su se premještali, pa bi ručni raspored nestao preko noći)
- priručnik (Torba, škrinja i dostava) i README; testovi: 6 novih (puna hrpa, kvarenje na mjestu, sortiranje i spajanje hrpa, abecedno kod jednake količine, povlačenje unutar mreže, između mreža s pravilima i zastarjelim izvorom) i provjera priručnika

## Napravljeno 19. studenog 2026.

Vlasnik: „Napravi sve što možeš bez mene, a ono što od mene očekuje odobrenje ili odgovore ostavi za kraj.“ Odluke koje su pale na mene zapisane su u README-u („Odluke od 19. 11.“), a pitanja su u „Sljedeći koraci“ pod točkom 0.

### v38 – radni stol: sličice i oznake za ono što fali (točka 3 vlasnikove liste, drugi dio)

- `costNeeds(s, cost)` u `sim.js`: za cijenu (zl, drva, kamen, željezo, plastika, energija) vrati svaku stavku s `need`, `have`, `ok` i `where`; `MATERIAL_SOURCE` u `data.js` kaže gdje se materijal nalazi
- svaka kartica radnog stola (izumi, planovi zgrada, kartice zgrada i polja, navodnjavanje, nadogradnje) ima red oznaka: zeleno „✔ 2 drva“, crveno „4/6 drva“ i „150 zl · fali 130 zl“, ispod „Gdje naći: …“ za materijale koji fale. Gumbi su kraći („Izradi“, „Nadogradi“, „fali materijala“, „nedovoljno novca“), jer oznake kažu ostalo. Plan zgrade pokazuje što će trebati gradnja („plan je besplatan“)
- „skice“: sličica 32 px u naslovu svake kartice; nove ikone u `art.js`: bunar, kokošinjac, hladnjača, dron, skripta (replant.py), plakat, polje
- priručnik (Radni stol) i test za `costNeeds`

### v39 – vlastiti raspored alatne trake i tipki (točka 3, treći dio)

- novi modul `src/keys.js` (čista logika, `tests/keys.test.js`): popis akcija s tipkama (6 alata, 4 skupna posla, torba, mobitel, zoom), `keymap` (provjera spremljenog: nepoznato van, rezervirane tipke Esc/Tab/Enter i dvostruke tipke na zadano), `bindKey` (zauzeta tipka: dvije akcije se zamijene), `actionFor` („=“ i dalje približava), `toolOrder`, `moveTool`
- postavke ⚙ → „Alatna traka i tipke“: ◀ ▶ uz svaki alat, gumb s tipkom (klik → „pritisni tipku…“, Esc odustaje), „Vrati zadano“. Traka, oznake na alatima i naslovi gumba (Torba (T)…) prate promjene; sprema se u postavke browsera (`settings.keys`, `settings.toolOrder`)
- popravak usput: klik na gumb koji se iscrta iznova zatvarao je postavke (provjera sad ide preko `composedPath`)

### v40 – Joža vozi pakete na poštu prije tržnice (korak 3, drugi dio; odluka vlasnika 16. 11.)

- `vanPlan(s)`: tržnica (ima robe, klupe i vremena) i/ili pošta (spakirani paketi, stiže prije 17 h) i plaća: dnevnica 30 zl za tržnicu + `MARKET.postWage` 10 zl za poštu. Bez robe vozi samo pakete za 10 zl. Ujutro u 6 h vozi i kad ima samo pakete
- paketi u kombiju imaju `carried: 'van'` (farmer ih ne može odnijeti dvaput); na dolasku u grad Joža ih preda prije prve prodaje; ako stigne nakon zatvaranja pošte, paketi se vrate u kutiju
- sučelje: „Pošalji sad (samo pošta) · 10 zl“ / „(pošta i tržnica)“, „🚐 Joža ga vozi na poštu“ na paketu, oznake na parkiralištu, poruka kad je predao pakete
- **stara greška**: farmerov put samo na poštu nakon ponovnog učitavanja nestao je ako klupa na tržnici nije bila zakupljena, a sa zakupljenom klupom postao bi put na tržnicu (polje `post` se nije spremalo). Sad se sprema `post` i `parcels`
- testovi: 3 nova (pošta prije tržnice i plaća, samo pošta i jutarnja vožnja, paketi i put nakon učitavanja, zakašnjeli paketi natrag u kutiju)

### v41 – sitnice s popisa ograničenja i ideja

- **biranje gnojiva** (ideja 6): `s.fertTier` (0 = najbolje prvo, 1–3 samo to), `usableFert`, `setFertTier`; dok je gnojivo u ruci, vrećica ispod alata nudi „Najbolje prvo“ i gnojiva koja imaš. Kad odabranog nestane, posao stane s porukom (ne troši se drugo). Sprema se
- **jaja na tržnici** broje se u komadima (`trip.pcs`), odvojeno od kg: „prodano 12 kg i 10 jaja“
- **odabrani predmet u torbi** prati predmet kad ga „Sortiraj“ ili povlačenje premjesti
- **dvije poruke odjednom**: druga čeka dok se prva ne pročita (prva ostaje barem 1,5 s); čekaju najviše dvije, ista se ne ponavlja
- **ime ljubimca** (ideja 7, prvi dio): Dostava → Ljubimac → „Promijeni ime“ (`renamePet`, najviše 16 slova)

### v42 – pakerica Kata (korak 3, treći dio, prvi dio; vlasnik je odobrio „zaposlenika za pakiranje“ uz v27)

- zapošljava se kod kutije za pakete (treba web shop); svako jutro, nakon novih narudžbi a prije Jožinog polaska, spakira iz **škrinje** sve narudžbe za koje ima robe (najslabija dovoljno dobra klasa, kao pri ručnom pakiranju). `ONLINE.packer` = Kata, 6 zl, plaća se samo na dan kad spakira barem jedan paket; bez novca taj dan ne pakira (poruka)
- `requestHave` i `orderPick` primaju mrežu (torba ili škrinja); spremanje `online.packer`
- test: pakiranje iz škrinje, Joža isti dan vozi, dan bez posla ne košta, bez novca ne pakira, spremanje

Spremanje ostaje v9: nova polja (`fertTier`, `online.packer`, `carried`, `trip.pcs`, `trip.post`, `trip.parcels`) su neobavezna i imaju zadane vrijednosti, pa stare farme rade bez prijenosa.

### Odgovori vlasnika (19. 11., poslije podne)

„Katina dnevnica je mala. 2 OK. 3 Ne treba drugi kombi ako Joža stigne sve. 4 Prvo polje u početku igre treba imati samo možda 4 ili 8 parcela, a nakon toga se kupuje po cijeni ×1,1. 5 Reputacija na tržnici donosi više kupaca. 6 Da. 7 Nebitno trenutno, ali ostavi za kasnije.“ (2 = moj prijedlog materijala, 6 = korisna navika ljubimca, 7 = ime aplikacije i lov.)

### v43 – Kata 15 zl, polje parcelu po parcelu

- Katina dnevnica 6 → 15 zl (pola Jožine)
- **polje**: `FIELD_PLOTS` = 8 otvorenih na početku, prva kupljena 10 zl, svaka sljedeća ×1,1 (`plotPrice`, `buyPlot`, `nextPlot`). Parcele se otvaraju redom od ulaza u polje (`PLOT_ORDER` u `world.js`, po udaljenosti od vrata u ogradi), pa je početnih 8 blok 4×2 uz ulaz. `s.fieldOpen = { a, b }`; `plotUnlocked` gleda redni broj parcele. „git clone polje“ otvori 8 parcela drugog polja, a ostale se kupuju po istoj krivulji (brojač po polju). Stare farme (bez `fieldOpen`) zadrže sva polja otvorena
- radni stol → kartica Polje: „Prvo polje 8/48“ s mjeračem, „Kupi parcelu“ i oznaka cijene; zarasle parcele na mapi (nova sličica `wildPlot`), inspektor kaže koja je sljedeća i koliko košta, klik na zaraslu parcelu objasni gdje se kupuje; oznaka „🌱 +1 parcela“ iznad kupljene
- testovi su dobili omotač `createState` s cijelim prvim poljem (kao prije), a nova farma je `newFarm()`; 2 nova testa (kupnja i cijene, spremanje i stare farme)

### v44 – ugled na tržnici

- `REPUTATION`: 0–100, svaki kupac na tržnici pomakne ugled po klasi (★ −1,5, ★★ 0, ★★★ +0,2, ★★★★ +0,35, ★★★★★ +0,5), jutro nakon dana bez prodaje −2; `marketBoost` = 1 + 0,5 × ugled/100 skraćuje razmak između kupaca (na 100: +50 % kupaca). Vrijedi za farmera i za Jožu
- ploča parkirališta: „⭐ Ugled 8/100“ s mjeračem i „+4 % kupaca“; usput ispravljen stari tekst „Cijene su iste“ (tržnica plaća 10 % više)

### v45 – vrane i miševi: pas i mačka korisni

- `PESTS`: od 4. dana, 30 % jutara vrane kljucaju 1–3 biljke koje rastu (`p.pecked` = −10 bodova kvalitete, nova sadnja kreće čisto); 25 % noći miševi u škrinji pojedu 1–2 kg ploda. Pas otjera vrane („🐕 Šarko je otjerao vrane s polja“), mačka ulovi miša. Bez ljubimca poruka na mobitelu predloži psa ili mačku
- vrane se vide na kljucanim parcelama do 9 h (nova sličica `crow`); inspektor piše „vrane kljucale (−10)“

### v46 – materijali (prijedlog odobren 19. 11.)

- alati u Dostavi (Alati): **sjekira** 12 zl i **čekić** 8 zl, kupuju se jednom (`s.upgrades.axe/hammer`, `havetool`), stižu ujutro
- sjekira je alat 7 (traka i tipke): klik na stablo → farmer stane uz njega, 3 s, 4 ⚡, +2 drva; svako stablo jednom na dan (`s.chopped`)
- **kamenolom** na jugu mape (`R`, `QUARRY_AREA` 20–23 × 28–29, nova sličica `quarry`): s čekićem 3 s, 5 ⚡, +2 kamena, najviše 12 na dan (`s.quarry`)
- novi materijali `nails` (Čavli, 20 kom 3 zl) i `paint` (Boja, 6 zl), i kamen u Dostavi (10 kom 6 zl); `MATERIAL_SOURCE` kaže gdje se što nalazi
- gradnja treba čekić (`BUILDINGS.*.tool`), kokošinjac i 10 čavala; oznake na radnom stolu pokazuju „✔ čekić / treba čekić“; farmerova poruka o gradnji sad nabraja sve što fali iz `costNeeds`
- radni stol: Ograda (4 kom: 2 drva, 4 čavla) i Klupa (4 drva, 6 čavala, 1 boja)
- priručnik: nova tema „Alati i građevinski materijal“; testovi: 4 nova (alati, sjekira, kamenolom, čekić i ukrasi)

## Napravljeno 15. prosinca 2026.

v47 (#20) dodaje pet sprintova, trajni sanduk na mobitelu, automatski odlazak u grad na sajam, završnu statistiku, medalju i Playtest log. Prva nagrada od 21 zl uključuje cijenu gnojiva da puna torba ne smeta. Cilj od 3000 zl znači prosječno 50 zl dnevno. Bodovi za izloške nose 60 %, a ugled i zarada po 20 %.

## Simulacija ekonomije 15. prosinca 2026.

Za #21 dodan je alat bez ovisnosti. U [šest pokusa](docs/balance/2026-12-15.md) MVP završava 5. dana. Strategija tržnice završava Betu 12.–13. dana i doseže 3000 zl 36. dana, ali šalje samo 4–9 paketa do sajma. Specijalizacija za mrkvu ograničava izbor narudžbi. Cijene i uvjeti igre ostali su isti.

## Izgled farmera 15. prosinca 2026.

v48 (#24) donosi ime, pet frizura, šest boja, četiri odjevne kombinacije i opcionalnu slamnjaču. Pregled i mapa dijele predmemoriju sprajtova prema izgledu, smjeru, koraku i pozi. Dok je uređivač otvoren, vrijeme stoji. Stare farme preskaču odabir i dobivaju ime Dev i izvorni izgled.

## Skrolanje 16. prosinca 2026.

v49 (#25) dodaje 30 objava, pozu s mobitelom i povremeni honorarac. Farmer se nakon šest sekundi mirovanja okrene prema kameri. Objave se biraju svakih 8–12 sekundi iz dostupnih nepročitanih objava. Poruke igre imaju prednost. UpWerk nudi 3 zl za sat rada uz uobičajenu potrošnju energije. Odvojeni generator slučajnih brojeva čuva slijed događaja na farmi.

## Balans Srednjeg 16. prosinca 2026.

v50 (#29) dodaje strategiju roadmap i [izvještaj za devet farmi](docs/balance/2026-12-16.md). Usporedba sa starim cijenama koristi istog bota i seedove. Prikazani su dani završetka pet sprintova i saldo nakon ulaganja.

| Seed | Dani prije | Dani poslije | Saldo prije (zl) | Saldo poslije (zl) |
| --- | --- | --- | ---: | ---: |
| 7 | 5, 13, 28, 32, 60 | 5, 14, 31, 47, 60 | 1793,32 | 875,12 |
| 42 | 5, 12, 26, 31, 60 | 5, 13, 27, 46, 60 | 2415,15 | 848,30 |
| 101 | 5, 12, 41, 44, 60 | 5, 13, 27, 46, 60 | 1566,51 | 129,51 |

Pokus s dronom za 400 zl i šest paketa omogućio je završetak trećeg sprinta već 19. dana. Odabrano je osam paketa, 17 parcela za Betu i dron za 1300 zl kao glavno ulaganje trećeg sprinta. Hladnjača (350 zl), drugo polje (800 zl) i kombi (1100 zl) raspoređuju ulaganja do 46.–47. dana. Cilj zarade od 6000 zl dolazi 52.–53. dana. Trajanje dana i rast ostaju isti. Dnevnik računa i automatske jutarnje vožnje kombija.

## Razine težine 16. prosinca 2026.

v51 (#26) uvodi izbor pri izradi farmera, trajno spuštanje težine i prikaz razine uz medalju. DIFFICULTY u data.js određuje ekonomiju, energiju, rizike i medalje. Na početnim postavkama Teškog bot nije stigao do kombija pa smo ublažili cijene i utrošak energije. Bot sad gradi bunar dok još ima energije.

## Življa mapa 16. prosinca 2026.

v52 (#22) donosi četiri varijante trave, blaže rubove staza i ograda, izraženije sjene, jutarnju maglicu, zlatni sat i sumrak. Teren se crta jednom pri izradi i proširenju farme. Za vjetar se ponovno koriste dvije nagnute slike po vrsti spritea. Korijen ostaje na mjestu. Postavka animacija okoliša odnosi se i na lastavice i krijesnice. Spremanje farme ostaje v13.

## Zlatni sat 16. prosinca 2026.

v53 (#37) od 17 do 19 h koristi narančasti sloj s načinom miješanja overlay radi kontrasta trave i krovova. Sjene su duže, a ribnjak dobiva zlatne odsjaje koji miruju kad su animacije okoliša isključene. Od 19 h opet vrijedi prethodna rasvjeta.

## Blaži zlatni sat 16. prosinca 2026.

v54 (ponovno otvoren #37) ublažava obojenje nakon PM pregleda. Od 17 h intenzitet je 16 %, od 17.30 do 18.30 iznosi 28 % umjesto prethodnih 59 %, a zatim se vraća na 16 %. Na vodi je šest kratkih odsjaja umjesto 36 pruga. Zatamnjenje postupnije vodi prema postojećem sumraku.

## Seoski sajam 16. prosinca 2026.

v55 (#27) prikazuje putovanje cestom, farmera s odabranim izgledom, štand s izlošcima, žiri, konfete i poruku prema ishodu. Odličje se prikazuje i na kući i u Roadmapu. Kartice mobitela imaju ikone i pune opise. Prvo jaje prihvaća svih pet klasa. Povrati smanjuju evidentiranu potrošnju. Za vrijeme puta animira se kopija farmera kako spremanje ne bi ostavilo igrača na cesti.

## Pregled farmera 16. prosinca 2026.

v56 (#31) prikazuje sva četiri smjera hoda istodobno na jednom platnu. Kratka kosa straga bez šešira ima sjenčane pramenove i sužava se iznad vrata. Mobitel prikazuje naziv i ime farmera. Nasumični odabir predlaže ime dok igrač ne upiše svoje. Pri naknadnom uređivanju čuva spremljeno ime.

## Obnova kuće 16. prosinca 2026.

v57 (#34) dodaje [tri razine obnove](docs/house/) i šest trajnih dodataka iz Dostave. Planovi, čekić, materijal i plaćanje po završetku koriste postojeća pravila gradnje. Kava daje još 2 ⚡ po razini. Tri boda prenesena su sa zarade na izgled. Svaka razina ili postavljeni ukras donosi po jedan. Tri dijela staze dovoljna su i za savršen rezultat bez skupe obnove. Dodaci iz Dostave ne nose bodove.

## Zvuk 16. prosinca 2026.

v58 (#40) generira zvuk kroz jedan AudioContext nakon prve interakcije. Glazba za dan, večer i sajam ima nasumične stanke. Efekti prate događaje i sučelje. Kiša zamjenjuje vjetar, a ptice i cvrčci imaju nasumične razmake. Glasnoće i isključivanje zvuka spremaju se u postavke preglednika. Tipka N može se promijeniti.

## Natpis i kiša 16. prosinca 2026.

v59 (#44) stavlja natpis ispod ruba trijema. Slova 5 × 7 s dva dodatna reda za naglaske crtaju se izravno u piksele. Putokazi već imaju pikselna slova. Privremene obavijesti, iznosi i oznake iznad štanda i drona ostaju dio sučelja. Ako kiša nije zalila nijednu parcelu, poruka glasi „Pada kiša.“

## Poruke s farme 16. prosinca 2026.

v60 (#46) dodaje karticu Poruke s pet kontakata i 37 poruka, uključujući različite odgovore na Markovu ponudu. Red poruka ne koristi slučajne brojeve simulacije. U 8 i 16 h stiže najviše po jedna poruka. Ponuda ostaje dostupna na vrhu razgovora. Dvije smjene koriste postojeći sustav honoraraca, a isplata slijedi tek nakon druge. [Snimke](docs/story/) prikazuju uvod i ponudu na probnoj farmi s ubrzanim sprintovima.

## Prvi dan 16. prosinca 2026.

v61 (#50) zamjenjuje početne obavijesti sklopivom karticom. Gumb šalje farmera običnom naredbom pa vrijede ista pravila kretanja i potrošnje kao za klik na mapi. Kuću i sadnju pratimo postojećim brojačima, a izvor prvog zalijevanja pamtimo i kad se zemlja osuši. Završena kartica nestaje nakon spavanja.

## Kopija farme 16. prosinca 2026.

v62 (#51) koristi isti JSON kao lokalno spremanje. Prije uvoza provjeravamo strukturu datoteke jer redovno učitavanje pri pogrešci pokreće novu farmu. Igrač potvrđuje ime, dan i težinu. Prethodnu farmu spremamo prije zamjene, a ponovnim učitavanjem čistimo otvorene panele i privremene radnje.

## Radni stol 17. prosinca 2026.

v63 (#55) uvodi [Stol za crtanje](docs/workbench/) prema skici B. Planovi zgrada vode do gradilišta ili kuće. Odvojena ladica za sve nadogradnje pokazuje i buduće razine prije kupnje osnovnog izuma. Na uskom ekranu detalj je ispod pločica. Cijena plana prikazuje trošak gradnje, a dostupnost govori možeš li sada skicirati ili graditi. Pamte se samo ladica i poredak kako prazna pretraga ne bi zbunila igrača nakon učitavanja.

## Glazba, lastavice i skrolanje 17. prosinca 2026.

v64 (#56) spaja melodije završnim notama. Predah od 1,6 s dodaje se samo kad se promijeni melodija. Noćni ritam ostaje sporiji. Za suhih dana od 7 do 19 h svaki ciklus može proći bez ptica ili s do pet lastavica. Smjer i visina zajednički su jatu, brzina i zaokret pojedinačni. Odvojeni izvor slučajnosti ne utječe na farmu. Prvi oblačić dolazi 10 s nakon početka skrolanja, zatim svakih 25–40 s. UpWerk i dalje broji vrijeme od početka skrolanja.

## Jutarnji obračun 17. prosinca 2026.

v65 (#52) prati pet izvora prihoda, povrate, nagrade i potrošnju u srebrenjacima. Dan zaključujemo prije jutarnjeg pakiranja i polaska kombija. Zato se dnevnice i nagrade novog jutra prikazuju zasebno i ulaze tek u sljedeći obračun. Povrat ne povećava zaradu za otključavanje usjeva.

## Materijali na nacrtu 17. prosinca 2026.

v66 (#58) razdvaja cijenu gradnje od zaglavlja količina. Nazivi dolaze iz tablica materijala i alata. Stavke s istim izvorom dijele jedan redak pod „Gdje naći“. Na uskom ekranu mreža ima obrub i pomiče se po redovima. [Snimke](docs/workbench/#detalji-nakon-dorade-58).

## Praćenje nacrta 17. prosinca 2026.

v67 (#63) dodaje Prati u detalj nacrta. Torba iznova računa potrebe iz istih podataka kao radni stol. Spremamo samo oznaku odabranog nacrta. Skiciranje plana zadržava praćenje do završetka gradnje. Kod ponovljivih radnji praćenje završava nakon prvog uspjeha, a kod navodnjavanja nakon postavljanja prskalice.

## Povijest obračuna 17. prosinca 2026.

v68 (#64) dodaje karticu 📊 Obračuni. Najnoviji dan je otvoren, ostale igrač može proširiti za usporedbu. Spremamo iznose po izvorima, a zbrojeve računamo kao za jutarnju obavijest. Povijest nastaje prije jutarnjih dnevnica pa se svaka dnevnica uračuna samo u dan isplate.

## Drveni okvir AD1 18. prosinca 2026.

v69 (#69) prenosi podatke s gornje trake na papiriće, postavke uz desni rub, a alate u sanduke. Izbor sjemena i gnojiva otvara se klikom na sanduk, skupni posao strelicom. Zadnje dvije poruke ostaju na papiru, a pogreške se i dalje prikazuju preko mape. [Snimke prije i poslije](docs/frame/). Lokalni Pixelify Sans ima priloženu licencu OFL.

## Kukuruz i pšenica 18. prosinca 2026.

v70 (#71) dodaje dvije žitarice bez prerade. [Snimke faza rasta](docs/grain/). S većim katalogom bot je jednom slao osmi paket tek 37. dana. Online kupci sada daju dvostruku težinu usjevima na polju. Ostala roba ostaje u ponudi.

## Kuća kao soba 18. prosinca 2026.

v71 (#72) zamjenjuje bočnu karticu dijalogom preko karte. Predmeti i kartice pozivaju iste radnje. FarmOS prati postojeći posao. Noćni sažetak prikazuje rezultat stvarnog spremanja. Soba, vrijeme, faze obnove i ljubimci crtaju se lokalno. [Snimke](docs/house-room/).

## Ručna pauza 18. prosinca 2026.

v72 (#73) uvodi gumb uz sat i promjenjivu tipku Pause. [Pauza na 1400 × 860](docs/pause/pause.png) i [1024 × 700](docs/pause/compact.png). Farmer zadržava red poslova. Sat i mjerenje igranja stoje. Zvuk je privremeno utišan. Poseban gumb za pregled nacrta otvara radni stol bez hodanja i izrade.

## Pokretanje farme nakon dvostrukog Esc 18. prosinca 2026.

v73 (#81) pri prisilnom zatvaranju kreatora nove farme jednom predaje obrazac. Neispravno ime ponovno otvara dijalog. Pri kasnijem uređivanju Esc i Odustani odbacuju izmjene. Zadana pauza je razmaknica. Tipka Pause služi kao dodatni prečac ako već nije dodijeljena drugoj radnji.

## Dresura psa 18. prosinca 2026.

v74 (#74) dodaje dvije razine po tri dana. Jedna dnevna vježba spaja maženje i prvu prikladnu poslasticu u torbi bez dvostrukog bonusa energije. Pas uzima jednu stvarnu hrpu, najprije jutrošnju, a ako je rub šume već pun može uzeti raniji nalaz. Na drugoj razini svakog sedmog dana traži gljivu. Puna škrinja ostavlja nalaz na karti. Dnevni obračun prenosi predmet prije spremanja, a animacija prikazuje put do nalaza i škrinje. Obnova šumskih nalaza nakon dresure koristi kopiju stanja generatora kako broj novih mjesta ne bi mijenjao ostale slučajne događaje. [Snimke](docs/dog/).

## Narudžbe nakon plakata 19. prosinca 2026.

v75 (#75) Plakat otključava jednu narudžbu, letci dvije, novine i više razine tri. Stare obveze ostaju do roka. Veći kapacitet već povećava mogućnost zarade pa su šansa i količina ostale iste. Roadmap nakon prve prskalice izrađuje plakat. Na teškoj težini preskače letke i koristi honorarne poslove za cilj zarade.

## Okvir AD1 19. prosinca 2026.

v76 (#77) Kalendar odbrojava dane do sajma. Ruke imaju zelenu značku samo kad ima zrelih parcela. Razmak iznad sanduka je 20 px da ostane mjesta za okvir odabira i sjenu. Svaka poruka zauzima najviše dva retka kako bi karta ostala vidljiva. Prelazak mišem otkriva cijeli tekst. Kratke obavijesti koriste isti papir kao kalendar. Govor lika, jutarnji sažetak i Stipine poruke više ne pretpostavljaju rod igrača.

## Oznake na karti 19. prosinca 2026.

#86 Pri promjeni veličine prozora mjerimo lijevi rub stupca gumba. Sve kratke oznake na karti koriste papir AD1 i završavaju najmanje 10 px prije gumba kako bi ostalo mjesta za sjenu. Zajednička granica čuva poravnanje tijekom animacije bez mjerenja DOM-a u svakom kadru.

## Profili igrača 19. prosinca 2026.

#70 [Četrdeset igara do sajma](docs/playtests/2026-12-17.md) uspoređuje deset načina igre na seedovima 7 i 206, sa psom i bez njega. Odabran je 206 zbog ranije varijacije iz #74. Bot mjeri napredak samo u aktivnom sprintu da zarada izvan cilja ne prikrije zastoj. Treći sprint varira do 15 dana. I dron i otprema paketa mogu biti posljednji uvjet. Promjene su ograničene na alate, test i dokumentaciju.

## Sljedeći korak 19. prosinca 2026.

v77 (#90) Nakon tri dana od početka sprinta ili njegova posljednjeg završenog koraka mobitel nudi prvi nedovršen zadatak po redu. Raniji uspjesi za kasnije sprintove ne poništavaju zastoj. Savjet prikazuje iznos koji nedostaje ili potvrđuje dostatan saldo. Gumb vodi do stvarnog mjesta i odabire nacrt bez besplatne gradnje. Za postupke bez kupnje vodi do uputa ili odgovarajuće kartice. Dan prikaza spremamo radi dnevnog ograničenja i nakon ponovnog učitavanja. Nema promjena cijena ni zamjenskih ciljeva.

## Procjena povrata 20. prosinca 2026.

v78 (#91) Kombi i nacrti od 800 zl osnovne cijene prikazuju koliko prometa dnevno treba do sajma. Cilj zaokružujemo prema gore na srebrenjak. Uzimamo samo pune dane iz zadnjih sedam obračuna, bez nagrada i povrata. Na Teškom upozorenje ostavlja kupnju dostupnom. Za aktivni cilj drona računamo razliku nakon kupnje kombija.

## Planiranje web narudžbi 20. prosinca 2026.

v79 (#92) Količine iz škrinje i s polja dijele se bez dvostrukog brojanja po roku pa traženoj klasi. Oznaka paketa prati sjeme i zalihe. Otkup već isključuje urod, a štand prodaje samo vlastite zalihe. Ručno premještanje ostaje moguće. Generator bira otključane kulture i redovito daje rok dovoljan za uzgoj, pa je ostao nepromijenjen.

## Bodovi sajma 20. prosinca 2026.

v80 (#93) Roadmap i sajam koriste isti izračun. Svaka kategorija ima kratku uputu, osvojene bodove i maksimum. Plodovi i popunjenost sanduka zasebno se boduju. Zbroj koristi punu preciznost. Formula, težine i pragovi medalja ostaju isti.

## Bočni paneli i sajam 20. prosinca 2026.

v81 (#96) Panel zgrade i torba imaju odvojeno pomicanje i stalno vidljive naslove. Otvaranje druge zgrade vraća sadržaj na početak. Dijele papir, drvene rubove, gumbe i žute obavijesti s prozorima sajma, dnevnika, postavki i kreatora. Mobitel zadržava tamni ekran, kuća svoj drveni interijer i radni stol plave nacrte.

## Provjera rasporeda 20. prosinca 2026.

v82 (#101) Bilješke se prelamaju i ostaju najviše tri, uz uklanjanje najstarije kad nema visine. Cijeli tekst ostaje na mobitelu. Otvoreni dijalog skriva oblačić i bilješke kako prozor ne bi prekrio samo dio teksta. Oblačić zadržava širinu pri kretanju, a položaj i rep ograničeni su rubovima karte.

## Terminalski font 21. prosinca 2026.

v83 Pixelify Sans zamijenjen je fontom DejaVu Sans Mono (zadani font Linux terminala) jer je dvojka izgledala kao obrnuto S. Font je lokalni woff2 podskup (latinica, hrvatski znakovi, strelice, okviri), ima licencu u `fonts/DejaVu-LICENSE.txt` i `size-adjust: 90%` kako bi stao u postojeće papiriće. Isti font koriste HUD, paneli, kuća i natpisi na karti. [Usporedba](docs/font/usporedba.png).

## Točenje kave 21. prosinca 2026.

(#106) Stara CSS animacija kave (nagnuti sivi pravokutnik, mlaz pokraj šalice, šalica se ne puni) zamijenjena je pixel art krupnim planom `coffeeScene(t, level)` u `src/art.js`: moka grgolji na plamenu, nagne se iznad šalice, šalica se puni i dobije pjenu, moka se vrati, iz šalice se diže para (~2,1 s, klik preskače, uz smanjeno kretanje odmah puna šalica). Šalica prati razinu obnove (okrhnuta, srce, plave pruge). Energija u traci raste kad kava počne teći. [Animacija](docs/kava/tocenje-kave.gif).

## Offline OPG · 22. prosinca 2026. (#109)

[Let i izbornik](docs/intro/) koriste zasebno platno i demo stanje, bez simulacije i automatskog spremanja prave farme. S1 terminali zamjenjuju ikone M3. Povratak iz pauze ponovno učitava spremljenu igru kako bi se očistili otvoreni paneli. Ključevi su isti.

## Kreator lika · 22. prosinca 2026. (#110)

Papirnati kreator nudi dvije kartice lika i povećani pregled. Oba lika dijele odjeću i frizure. Brada se pamti samo za muški lik. Tijelo i brada dio su ključa predmemorije sprajtova. Spremanje v24 starijim farmama dodaje muški lik bez brade. Povratak iz nove igre otvara izbornik bez spremanja nacrta. Sanduci bez spremanja centrirani su kao skupina.


## Kraći i bliži let drona · 23. prosinca 2026.

Leon: uvod je predug, a kamera pokazuje skoro cijelu farmu odjednom; užad table nije bila zakačena za dron. Let sada traje oko 12,5 s umjesto 20 s: 1 s crno, zatim od štanda preko jezera, polja B i A, bunara i kokoši do kuće, sa zoomom 2,4–3,2 (prije 1–3). Sva kasnija vremena (mahanje, gašenje REC-a, izbornik) računaju se iz zadnje točke rute (`TIMES` u `src/intro.js`). Užad je SVG unutar okvira iznad table: kreće s dvije kvačice na rubovima table i završava pod trbuhom drona. Test `opening is short and stays close to the farm` čuva trajanje i najmanji zoom. Snimke su u `docs/intro/` (let-*.jpg).
## Kartice i Put u grad · 22. prosinca 2026. (#111)

Umjesto fiksnog papirića, uz objekt se prikazuju stanje, radnja i razlog kad radnja nije dostupna. Upute za alat i postavljanje su iznad trake. Stajalište je dva polja zapadnije, s parkirnim mjestom na starom položaju. Divlji krumpir pomaknut je na (38, 16). Pri učitavanju se predmeti sa zauzete trave sele na slobodnu travu, a farmer s mjesta nadstrešnice na prilaz.

Put u grad koristi isti panel i postojeće akcije. Stupci Tržnica, Paketi i Kombi iznad torbe dopuštaju utovar bez prekrivanja. Rok i zalihe prikazuju se na zadržavanje miša nad narudžbom. Pravila su u Priručniku.

## Privatni parking umjesto stajališta · 23. prosinca 2026.

Leon ne želi autobusno stajalište jer izgleda kao da će autobus nekad doći, a nikad ne dolazi. Nadstrešnicu je zamijenio privatni parking farme: plavi znak P s pločicom OPG, bez ičega drugog (Leon je tražio da ostane samo tabla). Kartica pod mišem sada glasi „Parking · put u grad”, a u tekstovima, Priručniku i README-u „stajalište” je postalo „parking”. Mjesto i akcije su isti. U stupcu Kombi vrijednost (npr. teret) više se ne lijepi uz naziv retka (`gap` u `.town-line`).

## 23. prosinca 2026. · Kartica bez okvira

Po Leonovoj želji uklonjen je žuti okvir objekta pod mišem. Kartica i pokazivač ostaju. Provjera rasporeda koristi koordinate mape.

## 23. 12. 2026. · #116 · Ruksak

Radni stol → Nadogradnje → Ruksak proširuje torbu s 8 na 12 pa 16 mjesta bez premještanja sadržaja.

## 23. 12. 2026. · #118 · Joža i Kata

Nakon pakiranja Joža u 6 h utovari najbolju slobodnu robu iz škrinje. U Paketi uključi „Kata puni štand” za dopunu nakon kombija i u podne. Dodatnu dnevnicu plaćaš samo jednom na dan kad prenese robu. Rezervacije ostaju u škrinji.

## 23. 12. 2026. · #117 · Pseća kućica

U Dostavi pod Kuća kupi kućicu za 220 zl. Ujutro se pojavi lijevo, s imenom udomljenog psa. Od 19 h pas ondje spava. Obje kućice ulaze u postojeći limit od tri boda.

## 23. 12. 2026. · #119 · Mobitel

Tipka M otvara Danas i osam aplikacija. Narudžbe spajaju štand i web po roku i klasi. Gotovo čuva današnje i jučerašnje ishode. Honorarci su u UpWerku. Strelica, Esc ili Backspace vraćaju na početni ekran.

## Kata: prvo narudžbe kupaca · 23. prosinca 2026.

Leon: kad Kata puni štand, prvo trebaju doći narudžbe kupaca. Kata sada pri punjenju štanda (6 i 12 h) prvo iz škrinje preda narudžbe kupaca koje može ispuniti (plaćanje kao kad ih farmer preda), a za neispunjene ostavlja robu u škrinji. Ni Joža ni štand tu robu ne diraju (`staffRequests`, `requestReserve`). Kata se može zaposliti i bez web shopa (samo za štand), a pri zapošljavanju je punjenje štanda odmah uključeno i štand se odmah napuni (`setAutoStand`). Sljedeći korak (#126): Kata kao lik koji stoji kod štanda i puni ga čim se isprazni jedno mjesto.

## Plaće Kate i Jože · 23. prosinca 2026.

Leon je tražio balans plaća. Bot (6 seedova, profili automatizator i web) pokazuje da Joža na tržnici donese oko 100 zl po vožnji, a stara dnevnica od 30 zl i 10 zl za poštu bila je oko 40 % toga. Kata je za pakiranje dobivala 15 zl, a web narudžba vrijedi 8–9 zl uz dodatak od samo +30 % (oko 2 zl), pa se pakiranje gotovo nikad nije isplatilo. Nove plaće: Joža **25 zl** i **5 zl** za poštu, Kata **8 zl** za pakiranje (iznad 6 zl, koje je vlasnik ranije ocijenio premalim) i **5 zl** za štand. S novim plaćama troškovi radnika u botu padaju s ~1000 na ~650 zl do sajma. Bot i dalje sve radi sam i bez umora, pa mu radnici donose manje nego igraču koji igra pasivno.

## Kata uvijek puni štand · 23. prosinca 2026.

Leon: prekidač „Kata puni štand” se miče. Zaposlena Kata uvijek puni štand, a pri učitavanju je to uključeno za svaku zaposlenu Katu.

## Joža se vidi dok puni kombi · 23. prosinca 2026.

Leon: Joža se mora vidjeti dok puni kombi. U 6 h se sada pojavi na parkingu, odšeta do škrinje, utovari slobodnu robu i nosi sanduk natrag. Tek tada kombi krene, oko 6:20–6:40 umjesto u 6:00, a njegova dnevnica se plaća kad krene (zato više nije u jutarnjem izvještaju). Kad se mišem prijeđe preko njega, kartica pokazuje što radi. Ako ga se otpusti ili se kombi pošalje ručno, njegova šetnja prestaje.

## Staklenik: mjerenje i jasniji prikaz · 23. prosinca 2026.

Leon je pitao radi li staklenik. Radi: svakom usjevu skraćuje rast za 1 dan, ali najmanje do 1 dana, pa rotkvica i mrkva ne dobivaju ništa. Mjerenje botom (6 seedova, besplatni staklenik od zadanog dana do 60.): roadmap +1313 zl ako ga ima od 20. dana, +524 zl od 35. dana; automatizator +2005 zl od 20. dana, +1003 zl od 35. dana. Za cijenu od 350 zl + materijal se višestruko isplati, pa se jačati ne treba. Ubrzanje u postotku od 33 % bi uz rast jednom dnevno dalo iste ili duže rokove (npr. 3 d / 1,33 → i dalje 3 jutra). Balans ostaje isti. Učinak se sada vidi: kartica parcele piše „staklenik −1 d”, odabir sjemena „raste 2 d (staklenik, inače 3 d)”, a opis nadogradnje navodi primjer i iznimke.

## Paketi idu s onim tko ih nosi · 23. prosinca 2026.

Leon: paketi ne smiju ostati kod parkinga. Kad farmer krene u grad (na tržnicu ili samo na poštu), spakirane pakete nosi sa sobom (`carried: 'farmer'`), pa nestanu s hrpe kod parkinga. Isto vrijedi za Jožu: kad dođe do kombija, utovari ih (`carried: 'van'`). Ako stignu nakon zatvaranja pošte, vraćaju se na hrpu. Hrpa kod parkinga prikazuje samo pakete koje nitko ne nosi. U mobitelu stoji „Nosiš na poštu” ili „U kombiju”.

## Do 10 košnica · 23. prosinca 2026.

Leon: limit od 5 košnica je premalen, neka bude 10, ali med ne smije postati prelak izvor novca. Sada se može postaviti do 10 košnica, ali iznad 5 pčele dijele livadu: svaka košnica daje sqrt(5/n) meda (`hiveShare`, med se skuplja u `h.acc`). Mjereno u 30 dana s maticom: 5 košnica 150 kg (~1800 zl), 8 košnica 184 kg, 10 košnica 210 kg (~2520 zl, dakle +40 % meda za dvostruko više košnica i 30 drva više). Kartica košnice pokazuje postotak kad pčele dijele livadu.

Limit od 10 vrijedi za sve košnice zajedno: postavljene, one u torbi i one u škrinji (`hivesOwned`). Kad ih ima 10, radni stol ne radi novu (`hivemax`). Stari save s viškom ništa ne gubi, a višak se može prodati u Otkupu (Dostava) za pola cijene, 5 zl po košnici.

## Košnice natrag na 5, „Poberi sve” skuplja i med i jaja · 23. prosinca 2026.

Leon je vidio da tri dobro postavljene košnice dosežu sve parcele (skica `screens/obavijesti/pcele-domet.png` u project files), pa limit ostaje **5 košnica ukupno**, zajedno s onima u torbi i škrinji (`HIVES.max`). Stari save zadržava do 10 već postavljenih (`HIVES.keep`), a iznad 5 one dijele livadu (sqrt(5/n) meda). Višak iz torbe i škrinje se prodaje u Otkupu za 5 zl.

„Poberi sve” (▾ uz ruke, opcija „Sve zrelo + med i jaja”) nakon parcela obiđe i košnice s medom (ako u torbi ima tegli) i kokošinjac s jajima (`pickupTasks`, `jobhoney`, `jobeggs`). Pun ruksak prekida posao. Serija i berba jedne vrste ostaju samo za parcele.

## Pčele: +8 bodova kvalitete i prikaz · 23. prosinca 2026.

Leon: zalivena parcela uz košnicu (s Rojem) imala je 3★, a s gnojivom 4★. Oprašivanje je davalo +4 boda: voda je 80 bodova, s pčelama 84, a 4★ počinju na 85. `POLLEN_BONUS` je sada 8, pa voda i pčele daju 88 (4★), kao voda i ★ gnojivo. 5★ i dalje traži ★★ gnojivo i pčele. Kartica parcele pokazuje „🐝 oprašeno”, a kartica košnice „oprašuje do 5 polja” ili „bez Roja ne oprašuje”.

Oprašivanje vrijedi odmah (`pollinateNow`): pri učitavanju igre, kad se postavi košnica i kad se kupi Roj, sve posađene i zrele parcele u dometu odmah dobiju bonus, ne tek sljedećeg jutra.

## Kvaliteta kao zbroj zvjezdica · 23. prosinca 2026.

Leonu bodovi i pragovi nisu bili razumljivi (pčele +8 bodova nisu uvijek dizale ★). Sada se zvjezdice zbrajaju (`qualityParts`, `plotStars`, `STAR_FERT`, `STAR_LATE`): zaliveno svaki dan 2★ (inače 1★, Leon: „zaliven usjev = 2”), gnojivo ★/★★/★★★ +1/+2/+3★, pčele +1★, zrelo čeka 1–2 dana −1★, 3 dana −2★, vrane −1★, uvijek 1–5★. `qualityScore` vraća prag klase, za stare pozivatelje. Kartica parcele pokazuje zbroj jedno ispod drugog, s ukupnim rezultatom ispod crte (Leon: „voda 2★ / gnojivo 2★ / ---- / ukupno = 4★”).

Balans, jer je zaliven plod sada ★★ umjesto ★★★: `TIER_PRICE` je [0, 0.5, 1.3, 1.5, 1.7, 1.9] (zaliven ★★ plaća se kao prije ★★★), a traženi ★ u narudžbama s plakata i weba te ugled po klasi spušteni su za jednu ★. Bot (6 seedova, do 60. dana), staro → novo, zarađeno: roadmap 7441 → 7336 zl, automatizator 6181 → 6047, web 6885 → 6635, početnik 1998 → 1725 (početnik gubi jer djelomično zalijevanje sada daje škart). Balansni test koristi seed 13 umjesto 42: na seedu 42 web narudžbe padnu na pšenicu i kukuruz koje bot ne sadi, pa faza 3 kasni 5 dana.

## Alat na mjestu 7 prati radnju · 24. prosinca 2026.

Leon: na mjestu 7 uvijek je stajala sjekira, i dok farmer kopa kamen. Slot 7 je sada slot za alat (Leon): pokazuje alat koji se upravo koristi (sjekira dok siječe, kramp dok kopa kamen, čekić dok gradi), a kad se ne koristi nijedan, zadnji korišteni (`s.lastTool`, ide i u save). Vidljiv je čim igrač ima bilo koji od tri alata. Na trakama napretka na karticama piše „rast N %” (parcele) ili „napredak N %”.

## Med i jaja troše energiju · 24. prosinca 2026.

Leon: skupljanje meda nije trošilo energiju. Sada je to posao kao berba: 1 ⚡ (`ENERGY_COST.harvest`, uz težinu) za svaku košnicu s koje se skupi med i 1 ⚡ za jaja iz kokošinjca, i ručno i kroz „Sve zrelo + med i jaja”. Bez energije se ništa ne skupi (poruka „tired”), a skupni posao tada stane.

## 23. 12. 2026. · #133 · Stočna hrana

Stočari traže pšenicu ili kukuruz čim ih imaš na farmi. Plakat nije potreban. Primaju sve klase po cijeni na štandu. Kata predaje iz škrinje, a ti iz torbe.

## Zadnja automatizirana provjera

Djed i sajam · 293 testa, `tools/layout.mjs` i pregled u Chromiumu na hrvatskom i engleskom.

30. 12. 2026. (engleski jezik): `npm test` 290 od 290, `tools/layout.mjs` prolazi u oba jezika.

Prvi dan s djedom · 279 testova, cijeli prvi dan odigran u Chromiumu na 1400 i 1024 px bez JS grešaka (oko 2 minute do drugog dana).

#133 · 270 testova, standardni balance prije i poslije identičan. Devet usporedbi u PR-u.

Dnevni obračun u stupcu · 262 testa, obračun na mobitelu i jutarnja poruka provjereni u Chromiumu.

plan-sadnje.py i prekidač za ponovnu sadnju · 259 testova, oba Chromium rasporeda, crtanje plana mišem i prekidač na 1400 i 1024 px bez JS grešaka.

Kata i narudžbe · 244 testa, `npm run balance` prolazi.

#119 · 240 testova, snimke docs/phone i oba Chromium rasporeda.

#117 · 237 testova i snimka docs/kennel/evening.png.

#116 · 236 testova, balance i oba rasporeda prošli.

#118 · 237 testova, balance i oba rasporeda prošli.

Parking · 235 testova, Chromium raspored na 1024 × 768 i 1400 × 860 prošao (kartica „Parking” na četiri razine zumiranja).

#111 · 234 testa. Chromium na 1024 × 768 i 1400 × 860 provjerava karticu stajališta na četiri razine zumiranja, pet narudžbi, punu torbu i tri stupca bez skrolanja. Ručno kroz Playwright provjereni su zakup, kupnja, utovar, zapošljavanje i otpuštanje, pakiranje te slanje kombija. [Snimke](docs/hover-town/). Nakon PM pregleda oblačić farmera skriva se dok je otvoren Put u grad. Provjera rasporeda sada pokriva i taj slučaj.

#110 · 230 testova. [Kreator i oba lika u četiri smjera i pet poza](docs/farmer-body/). Chromium provjerava povratak, uređivanje u postavkama i odabir brade. Nakon PM pregleda pojačane su razlike silueta i lica, kartice koriste zadane frizure, a Chromium na 1024 px potvrđuje da odbrojavanje do sajma stane u jedan red.

#109 · 227 testova, Chromium 1024 × 768 i 1400 × 860, let, postavke, nova igra, pauza i kopija. Nakon PM pregleda dodan je okvir AD1 samo u izborniku i zaseban komentar s imenom i danom na sanduku Nastavi.

#106 · 221 test prošao, dev-farm CI zelen. Chromium na 1400 × 860: kuća → Skuhaj kavu bez JS grešaka.


v82 · 218 testova prošlo. Playwright u tools/layout.mjs provjerava 1024 × 768 i 1400 × 860, punu torbu, pet narudžbi, naslove i gumbe, rubove oblačića, razmak bilješki te kalendar i sajam 60. dana. Obje veličine prošle su lokalno u Chromiumu bez JS grešaka. Istu provjeru poziva dev-farm CI.

v81 · 218 testova prošlo. [Usporedbe i kontrast](docs/panels/) za pet panela na 1400 i 1024 px danju i noću. Chromium bez JS grešaka. Pri prijelazu kroz noć prirodnim tijekom i premotavanjem kalendar i sajam pokazuju 60. dan. Stara snimka iz #93 izravno je mijenjala dan bez osvježavanja kalendara.

v80 · 218 testova prošlo, uključujući granicu za zlato na Teškom. [Snimke](docs/fair-score/) iz Chromiuma bez JS grešaka. Procjena i rezultat za isto probno stanje iznose 49/100. Na 1024 i 1400 px svih šest kategorija i gumb za nastavak stanu u prozor sajma.

v79 · 216 testova prošlo. [Chromium](docs/orders/) bez JS grešaka na 1400 i 1024 px. [Četiri igre web profila](docs/playtests/2026-12-17.md) bilježe 156/323 istekle narudžbe prema 164/322 prije.

v78 · 213 testova prošlo. Chromium bez JS grešaka. [Snimke](docs/payback/) za dron i kombi na 1400 i 1024 px. Na Teškom uz 1.600 zl prije kupnje kombija ostaje 335 zl i nedostaje 1.160 zl za dron.

v77 · 211 testova prošlo. Chromium bez JS grešaka na [1400](docs/hints/1400.png) i [1024 px](docs/hints/1024.png), provjerena pauza i otvaranje plana bunara. [Početnik](docs/playtests/2026-12-17.md) završava drugi sprint od 25. do 27. dana u četiri igre sa savjetima.

#70 · 207 testova prošlo, uključujući deset dana svakog profila. Chromium bez JS grešaka do jutra drugog dana. Svih 40 simulacija evidentiralo je po jedan sajam 60. dana i usklađene dnevne salde.

#86 · 206 testova prošlo. Chromium bez JS grešaka. [Snimke prije i poslije](docs/frame86/) na 1400 × 860 i 1024 × 768 nakon premotavanja do jutra. Na užem prikazu kamera je pomaknuta prema štandu.

v76 · 206 testova prošlo. Chromium bez JS grešaka na [1024](docs/frame77/1024.png) i [1400 px](docs/frame77/1400.png). Provjereni prvi dan i sajam, nula i jedna zrela parcela, [jutarnji sažetak](docs/frame77/morning.png) s imenom Tea te [puna poruka](docs/frame77/hover.png).

v75 (#75) · 206 testova prošlo. Chromium bez JS grešaka, izrada plakata, mobitel i prijenos v21 s jednokratnom porukom. [Simulacija svih težina](docs/balance/2026-12-19-obnova-tezine.md).

Prošla su 203 testa, uključujući uvoz v20, nastavak v21, dnevni limit i odlazak na tržnicu. Chromium bez JS grešaka provjerio je udomljavanje, tri dana dresure i povratak s granom. [45 simulacija](docs/dog/balance.md) za 15 početnih vrijednosti daje iste dane prvih dvaju sprintova sa psom prije i poslije dresure. U usporedbi s osnovnom igrom na standardnim vrijednostima 7, 42 i 101 svi su sprintovi unutar jednog dana.

Prošlo je 198 testova. U svježem Chromiumu prije popravka drugi Esc ostavljao je zadano ime i težinu bez spremanja. Nakon popravka odabrani ime, frizura i težina preživjeli su ponovno učitavanje. Provjereni su i prazno ime, normalno pokretanje, odustajanje u postavkama i pauza gumbom i objema tipkama bez JS grešaka.

Prošla su 194 testa. Chromium bez JS grešaka provjerio je tipku Pause, promjenu prečaca, gumbe, torbu, mobitel, priručnik, stol, Esc, promjenu veličine prozora, preskakanje vremena i ponovno učitavanje. Simuliran je gubitak i povratak vidljivosti kartice uz uključen rad u pozadini.

Prošao je 191 test. Chromium na 1024 × 700, 1400 × 860 i 1920 × 1080 provjerava torbu, prerano spavanje, obnovu, kavu, nastavak posla i tri inačice noćnog sažetka. Uz smanjene animacije provjerena su četiri kanala i priručnik. Provjereni su i peta kava te neuspješno spremanje.

Prošlo je 188 testova. Chromium je prikazao oba usjeva na dva zuma i oba sjemena bez JS grešaka. [Simulacije](docs/balance/2026-12-18-obnova-srednje.md) završavaju treći sprint 31., 28. i 27. dana.


Prošlo je 186 testova. Chromium bez JS grešaka provjerio je prvi dan, položaj farmera na rubovima, svih sedam sanduka, izbor sjemena, skupni izbornik, prečac, zum, postavke, torbu, mobitel i poruke. Snimljeni su dan i noć na 1400 × 860, dan na 1024 × 700 i zlatni sat na 1920 × 1080.

Prošlo je 186 testova uključujući v18, v19, JSON kopiju i dnevnice. Chromium je nakon devet dana i ponovnog učitavanja prikazao dane 9 do 3 bez JS grešaka i bez vodoravnog rezanja na 1400, 900 i 640 px.

Prošla su 184 testa. Chromium bez JS grešaka provjerio je skiciranje bunara, zamjenu nacrta pecaljkom, učitavanje, osvježenje nakon dodavanja drva i automatski prestanak praćenja nakon izrade na 640 px.

Prošla su 182 testa. Chromium bez JS grešaka provjerio je nazive i izvore na 1400 × 900, 640 × 900 i 640 × 760, uključujući vidljivost oznake ZAKLJUČANO nakon pomicanja.

Prošla su 182 testa. Chromium je bez JS grešaka nakon učitavanja i prisilnog sna prikazao +16 zl (17,50 zl sa štanda, 3 zl potrošnje i 1,50 zl povrata). Testovi simulacije pokrivaju svih pet izvora, dnevnice, nagrade, prijenos v17 i novi dan.

Prošlo je 180 testova. U Chromiumu bez JS grešaka zabilježeno je 68 početaka nota kroz dan i večer, s najvećim razmakom od 1,88 s. Prvi oblačić bio je vidljiv nakon približno 18 s od učitavanja stranice. Test simulacije potvrđuje 6 s mirovanja i 10 s skrolanja te ponovljiv raspored uz isti seed.

Prošlo je 177 testova. Chromium je na 1400, 900 i 640 px provjerio svih sedam ladica, a na probnoj farmi i otvaranje klikom na stol, Esc, torbu, pamćenje postavki, priručnik i izradu plana.

Prošla su 174 testa, uključujući v15, poruke i nedovršenu smjenu iz v16 te odbijen zapis. Chromium je bez JS grešaka provjerio preuzimanje, neispravnu datoteku, odustajanje, uvoz i povratak na prethodnu farmu.

Prošlo je 170 testova uključujući kišu, ručno zalijevanje, preskakanje i prijenos v16. U Chromiumu na novoj farmi bez priručnika i ubrzanja prošlo je 10 s od početka vodiča do zalivene rotkvice, bez JS grešaka.

Prošlo je 167 testova. Provjera #46 pokriva redoslijed, ograničenje isporuke, spremanje i obje odluke. Chromium bez JS grešaka provjerio je šest kartica na 1400, 900 i 640 px, učitavanje između smjena i nakon isplate. [Devet simulacija na Srednjem](docs/story/balance.md) pokazalo je da prihvaćanje ubrzava četvrti sprint za dva dana. Ostali rokovi se ne mijenjaju.

Prošla su 164 testa, uključujući prikaz 16 znakova i hrvatskih slova. Chromium bez JS grešaka prikazao je [natpis i kišu prije i poslije](docs/sign/) na praznoj farmi s trijemom.

#40 je prošao 162 testa. Chromium bez JS grešaka provjerio je početak nakon interakcije, jedan kontekst, tri klizača, ponovno učitavanje, tipku N i gumb. Analizator je zabilježio signal na kiši i sajmu te tišinu nakon isključivanja i simuliranog skrivanja kartice.

Prošlo je 158 testova. Chromium bez JS grešaka na probnoj farmi s unaprijed dodijeljenim materijalima i novcem. Provjereni su planovi, gradnja na kući i jutarnja dostava. [45 simulacija](docs/balance/2026-12-16-obnova-tezine.md) pokriva tri težine i tri seeda, uključujući kontrolne igre. Na Srednjem oprezni završava s 405–423 zl umjesto 2734–2752, a tržnica s 869–875 umjesto 3206–3211. Roadmap osvaja tri zlata unutar ciljanih rokova na Srednjem.

#31 je prošao 154 testa. Chromium bez JS grešaka provjerio je širine 1400, 640, 360 i 320 px, nasumični odabir, ponovno učitavanje, naslov mobitela i naknadno uređivanje. [Snimke](docs/farmer/) prikazuju pet frizura u šest boja bez šešira i sva četiri smjera.

#27 pokriva 153 testa, uključujući klase jaja, povrate i prijenos spremanja. Chromium je provjerio kartice na 1400, 900 i 640 px. [Četiri ishoda](docs/fair/) uključuju sudjelovanje bez berbe i tri medalje sa zadanim probnim rezultatima.

Prošao je 151 test. Chromium je bez JS grešaka prikazao cijelu farmu u 16, 17, 18 i 19 h. Snimke su u docs/golden-hour/soft-out-*.png.

#37 je prošao 150 testova, uključujući granice zlatnog sata. Chromium bez JS grešaka pri [usporedbi prije i poslije](docs/golden-hour/) u 9, 17, 18 i 19 h.

#22 je prošao 149 testova. Chromium 1400 × 860 bez JS grešaka, provjereno pamćenje prekidača i [16 snimki](docs/landscape/) s različitim fazama rasta i vlagom. U 180 okvira pri 9 h udaljeni prikaz prije i poslije daje 60,1 i 59,9 FPS, bliži 60,1 i 60,2 FPS.

Prošlo je 148 testova. Chromium je bez JS grešaka provjerio odabir, ponovno učitavanje, spuštanje težine i sajam. [27 simulacija](docs/balance/2026-12-16-tezine.md) pokazuje da roadmap osvaja tri zlata na Laganom i tri na Srednjem, a na Teškom zlato i dva srebra. Rezultati Srednjeg ostali su isti.

Za #25 prošla su 142 testa. Chromium bez JS grešaka prikazuje skrolanje danju i noću, prioritet poruka te pamti isključenu postavku nakon ponovnog učitavanja.

#24 · 138/138 testova, uključujući prijenos v10 → v11 i 2160 kombinacija izgleda, smjera i poze. Chromium bez JS grešaka pri izradi, izmjeni, ponovnom učitavanju, prijenosu stare farme i prikazu imena na sajmu.

Za #21 prošlo je 135/135 testova. Dvije strategije po tri seeda, 60 dana u manje od minute. Bot svaki dan uspoređuje saldo i ukupnu zaradu sa stavkama prihoda i troškova.

15. prosinca 2026. prošla su 133 testa. Chromium je bez JS grešaka otvorio Roadmap, izdvojio mrkvu, kopirao JSON i premotao do sajma. Nakon ponovnog učitavanja i nastavka stigao je 61. dan.

Provedeno 19. studenog 2026. nakon v46: `npm test` 129/129 (+ `keys.test.js`). Headless Chromium bez JS grešaka: nova farma ima 8 parcela uz ulaz, ostale zarasle; tri „Kupi parcelu“ otvore 9., 10. i 11. parcelu za 10, 11 i 12,10 zl (novac 50 → 16,90 zl); ugled nakon jednog Jožinog dana s ★★★★ mrkvom „⭐ Ugled 8/100 · +4 % kupaca“; vrane vidljive na dvije kljucane parcele u 6 h; Dostava → Alati (Sjekira, Čekić) i Građevinski materijal (Čavli, Boja, Kamen), druga sjekira „već naručen“; ujutro stignu alati, tipka 7 uzme sjekiru, stablo daje 2 drva, kamenolom 2 kamena („Danas još 10.“); kartica kokošinjca na radnom stolu „0/10 čavala“ i „✔ čekić“. Ranije, nakon v42: `npm test` 121/121. Headless Chromium bez JS grešaka (scenariji u scratchpadu sesije, CDP): radni stol s 20 zl, 4 drva i 3 željeza pokazuje „150 zl · fali 130 zl“, „4/6 drva“, „0/12 kamena“, „✔ 30 ⚡“ i „Gdje naći: grane uz rub šume; kamenje uz rub šume.“, sličice bunara, drona i ostalih na karticama; postavke → Alatna traka i tipke: Kanta dvaput ◀ (traka „3 Kanta, 1 Ruke, 2 Sjeme, 4 Gnojivo“, postavke ostaju otvorene), Torba → B (Poberi sve dobije T), B zatim otvara torbu, raspored ostaje nakon ponovnog učitavanja; „Pošalji sad (samo pošta) · 10 zl“ → „🚐 Joža ga vozi na poštu“, sat kasnije paket plaćen (−10 zl +3 zl) i Joža doma; Kata zaposlena, ujutro „packerdone:1“ i Joža odmah vozi paket; gnojivo u ruci → vrećica „Najbolje prvo × 14 | Gnojivo ★★★ × 10 | Gnojivo ★★ × 4“, odabir ★★★ mijenja alat na „★★★ · 10 doza“; drva odabrana na 6. mjestu torbe nakon „Sortiraj“ ostaju odabrana na 1. mjestu; preimenovanje mačke u „Mrvica“ i oblačić „Mrvica! Zamijauče.“; tri dana zaredom s Katom, Jožom, kombijem s jajima i ★-gnojivom, pa ponovno učitavanje (fertTier i Kata ostaju). Ranije, 16. studenog 2026. nakon v37 i popravaka iz pregleda: `npm test` 109/109; pravo povlačenje mišem u Chromiumu (CDP `Input.setInterceptDrags` + `dispatchDragEvent`) prebacilo je drva iz torbe na 4. mjesto škrinje; u Firefoxu 160 (WebDriver BiDi) pravi miš pokreće povlačenje s gumba mjesta i `dragenter`/`dragover` stižu do mjesta, ali headless Firefox ne isporuči završni `drop` iz WebDriver radnji, pa je spuštanje u Firefoxu provjereno sintetskim `DragEvent` (radi); headless Chromium bez JS grešaka: škrinja s 3 × 40 kg rotkvica, kamenjem i drvima → „Sortiraj“ → 99 + 21 kg rotkvica, 7 kamenja, 3 drva, ostalo prazno; mrkva povučena unutar torbe na prazno mjesto; drva povučena iz torbe na 8. mjesto škrinje; „Sortiraj“ u torbi složi bez praznina. Nakon v36: `npm test` 102/102; headless Chromium bez JS grešaka: polje s 2 zrele rotkvice i 3 trule mrkve, alat ruku „zrelih: 2 · trulih: 3“, tipka B → „Idem u berbu: 5 parcela (trule čistim).“ → „Gotovo! Ubrano 2, očišćeno trulih 3 (★★★ 2 kg).“, sve parcele prazne. Nakon v35 i popravaka iz pregleda: `npm test` 98/98; Esc usred povlačenja ne radi ništa, a sljedeći klik radi normalno; Esc usred sadnje je prekine bez troška sjemena; headless Chromium bez JS grešaka: sadnja klikom (farmer čučne, traka ispod nogu, posađeno nakon 1,5 s), zalijevanje (nagnuta kanta s kapima, energija 100 → 97), povlačenje preko 5 parcela s preskokom miša (svih 5 u žutom okviru, „sadi 0/5“, 4/5 posađeno nakon 9 s), kratki klik i dalje šalje farmera na jednu parcelu, klik na travu usred sadnje prekida posao bez troška („Dobro, prekidam sadnju.“), Ruke ▾ → Serija → Sve zrelo („serija 0/6“, ■; parcele pobrane, posađene i zalivene), povlačenje rukama = berba, uz Shift = serija. Nakon vraćanja v25–v34 u `dev`: `npm test` 82/82, igra se učitava u headless Chromiumu bez JS grešaka (spremanje v9, sve linije nadogradnji u stanju). Provedeno 13. studenog 2026. nakon v34: `npm test` 82/82 i učitavanje igre u headless Chromiumu bez JS grešaka. Nakon v33 isto. Nakon v32 (`npm test` i učitavanje igre u headless Chromiumu bez JS grešaka; kartice narudžbi nisu klikane u pregledniku, logika je pokrivena testovima). Ranije, nakon v31:

| Provjera | Rezultat |
| --- | --- |
| `npm test` u `dev-farm/` | 82/82 testova prolazi |
| Headless Chromium (v31) | bez JS grešaka; kuća pokazuje „💻 Laptop“ s četiri kanala (ostali „prvo web shop“); „Napravi · 4 h · 24 ⚡“ → farmer kodira, web shop online (energija 76) i poruka na mobitelu; nakon dva jutra dvije narudžbe („vrtić Sunce: 5 kg rajčice ★★★ ili bolje, poslati do subote“, 25 zl 35 sr); kutija za pakete na parkiralištu, „Spakiraj iz torbe“ → „✔ Spakirano, čeka poštu“, gumb „Odnesi 1 paket na poštu“, gornja traka „📮 Farmer nosi pakete na poštu“, novac +25 zl 35 sr i farmer se vraća; mobitel → Poslovi prikazuje preostalu online narudžbu |
| Headless Chromium (v30) | bez JS grešaka; nova farma, štand s mrkvom i rotkvicom, dron s replant.py v3 bez sjemena i gnojiva, 3 sata igre: na mobitel su stigle samo 2 poruke („Dron nema sjemena (rotkvica)…“, „Dron nema gnojiva…“), iznad štanda tri oznake kupnji („🛒 3 kg mrkva ★★★ · +3 zl 51 sr“), iznad drona „🚁 1 parcela · 4 kg u škrinju“; oznake su iste veličine na svakom zoomu i ne izlaze preko ruba mape |
| Headless Chromium (v29) | bez JS grešaka; radni stol pokazuje kartice „✔ Bunar“, „✔ Kokošinjac“, „Polje“, „✔ Pecaljka“, „✔ Hladnjača“, „✔ Reklame i plakati“ i linije pod Malčem i Košnicom (22 linije); klikovi na „Nadogradi“ dovedu svih 13 novih linija do najviše razine (škrinja 48 mjesta, oblačić „Reklame, razina 5: jumbo plakat: +50 % kupaca na štandu.“); klik na slavinu na ogradi: farmer stane ispod nje i napuni kantu (12/12); staklenik se vidi nad poljem; Dostava ima „Tegle za med · 10 kom · 3“ s ikonom tegle; kokošinjac „Kokoši: 10/15“ i „U inkubatoru se grije jaje: kokoš se izleže za 2 dana“; hladnjača s 36 mjesta |
| Headless Chromium (v28) | bez JS grešaka; radni stol: „Hladnjača 150 · 6 željeza, 4 plastike“, „harvest-drone 300 · 3 željeza, 3 plastike“, gumbi „Nadogradi · 120 · 4 željeza“ (pumpa) i „Nadogradi · 80 · 2 plastike“ (mlaznice); Dostava ima grupu „Materijal za strojeve“ s ikonama šipki i ploča, Otkup nudi višak željeza i plastike |
| Headless Chromium (v27) | bez JS grešaka; radni stol s karticama „✔ Velika kanta“, „✔ harvest-drone“, „✔ replant.py“ i „Navodnjavanje · water.sh“; klik na „Nadogradi“ (pumpa → 12 prskalica, oblačić „Pumpa, razina 2: pogoni 12 prskalica.“) uz popis spušten na 500 px ostaje na 500 px; mlaznice do fertigacije, kamera do ★★★★★, motori i košara; „Ulij gnojivo iz torbe“ puni spremnik (10 × ★★★); dron nosi urod sa sandukom ispod sebe; v6 spremanje (dron, navodnjavanje v7, 9 prskalica) učitano s kamerom ★★★, mlaznicama 100 % i pumpom za 12 |
| Headless Chromium (v26) | bez JS grešaka; farmer u 1 s prijeđe 4 polja; farmer i kombi poslani zajedno u 6:05: kombi na tržnici u 6:25, farmer u 7:05; parkiralište piše „pješice 1 h, kombijem 20 min“ |
| Headless Chromium (v25) | bez JS grešaka; na 1400 i 640 px: + na krumpiru dvaput (brojač 2, traka „2 stavke“), + na mrkvi, − na krumpiru (brojač 1, novac vraćen), + na crijevu i pumpi (+ pumpe zatim zaključan „već naručena“); red na kojem se klika ostaje na istom položaju na ekranu |
| Headless Chromium (v24) | bez JS grešaka; kišni dan (🌧️ uz sat, prognoza u opisu sata, kiša na mapi), alat malča „7 doza“ i iverje na parcelama, Dostava u grupama s Uređenjem, Ljubimcem i Otkupom (prodana pumpa +35), 11 ukrasa i košnica postavljeni klikovima kroz torbu (staza, ograda, gredica, klupa, patuljak, lampion), lampion noću svijetli, pas prati farmera i maženje daje +5 ⚡, narudžba na štandu predana uz bonus, napomena o kvarenju u škrinji; stari scenariji (tržnica, cijeli dan) bez regresija |
| Headless Chromium (v23) | bez JS grešaka; kompost od 5 kg rajčica ★★★ daje vreću ★★★ (10 doza), alat gnojiva „★★★ · 10 doza“, rotkvica s ★★★ gnojivom, zalivena i ubrana na vrijeme je ★★★★★ „za sajam“ (ljubičaste zvjezdice u torbi), gnojivo u Dostavi „★★ (vreća) · 10 doza“ |
| Headless Chromium (v22) | bez JS grešaka; sa 150 nepročitanih obavijesti sve četiri kartice mobitela unutar mobitela na 1400, 900 i 640 px, značka „99+“ |
| Headless Chromium (v21) | bez JS grešaka; farmer peca sam od 6 do 22 h (3 ribe na sretan dan, −16 ⚡), nastavlja pecati nakon ponovnog učitavanja, sam spremi pecaljku u mraku s porukom o ulovu; Dostava pokazuje sjeme u dva reda; kokošinjac „2,4 kg · dosta za 3 dana“ uz 4 kokoši |
| Headless Chromium (v20) | bez JS grešaka; novčići sa suncem i mjesecom u gornjoj traci i Dostavi (18), izbornika u postavkama više nema |
| Headless Chromium (v19) | bez JS grešaka; 18 novčića u Dostavi i nijedan zaostali „zl/sr“, novčići na radnom stolu i u oblačiću, izbornik 5 dizajna u postavkama, odabir mijenja gornju traku i tekst odmah i ostaje nakon ponovnog učitavanja |
| Headless Chromium (v18) | bez JS grešaka; alat pecaljke skriven do izrade, izrada na radnom stolu, jedenje jajeta (+10 ⚡), bacanje udice, ugriz, povlačenje razmakom i ulov (štuka/linjak ★★★), plovak u vodi prema sredini ribnjaka |
| Headless Chromium (v17) | bez JS grešaka; kartica Priručnik sa 17 tema, tražilica „gnojivo“ otvara temu Gnojivo, tipke M i T u tražilici se upisuju (ne zatvaraju mobitel), gumb s radnog stola otvara temu izuma |
| Headless Chromium (v16) | bez JS grešaka; zalivene rotkvice i mrkve zrele su jutro nakon sadnje (naslov taba „🌾 12 za berbu“), krumpir na pola |
| Headless Chromium (v15) | bez JS grešaka; mapa preko cijele širine, mobitel otvoren na novoj farmi, tipke T/M, narudžba pumpe i zaključan gumb za drugu, popis „Stiže sutra“ i otkazivanje s povratom novca, radni stol s planom bunara i torbom uz njega, poruka o bunaru s onim što fali, uski prozor (900 px), ponovljeni scenariji tržnice i cijelog dana |
| `npm start` + dohvat stranice i modula | server vraća 200 za `index.html` i `src/*.js` |
| Headless Chromium preko DevTools protokola (v14) | bez JS grešaka; provjereni panel „Put u grad“, zakup klupe, farmer odlazi cestom i nestaje, prodaja na tržnici i oznaka u gornjoj traci, raniji povratak, kupnja kombija, zapošljavanje, utovar iz torbe, „Pošalji sad“, animacija kombija (izlazak, odlazak, povratak, parkiranje), nastavak putovanja nakon ponovnog učitavanja stranice, cijeli dan do nesvjestice i sljedeće jutro |
| Headless Firefox (do v13, scenariji u scratchpadu) | iscrtavanje bez JS grešaka; provjereni hodanje, škrinja, skupna sadnja, zalijevanje s odlaskom po vodu, zidanje bunara, doseg prskalice, izbornik koji se zatvara, novčići u HUD-u, izbornici sva četiri alata, prekid skupnih poslova, štand uz cestu, šuma, kokošinjac s kokošima, honorarac u kući, prskalice na križanjima s pumpom i pregledom dosega, noć |

## Poznata ograničenja

- 30. 12.: promjena jezika ponovno učitava stranicu; engleski prijevod nije pregledao izvorni govornik.

Prvi dan s djedom · Djed ne izbjegava farmera (mogu stajati na istom polju). Trajanje je mjereno gumbima na kartici; igrač koji čita i klika sam treba više.

#133 · Količine i šanse potvrđene na tri seeda.

#119 · Gotovo prati događaje tek od ove verzije.

#117 · Dostava psa ima prednost pred odmorom.

#116 · Bot drugu kupnju planira od 25. dana.

#118 · Standardni bot ne uključuje Katinu dopunu, pokriva je test podneva.

#111 · Duga imena naručitelja i sadržaj narudžbe mogu se skratiti u retku. Cijeli tekst dostupan je prelaskom miša.

#110 · Izbornik prije učitavanja prikazuje demo lik. Odabrani izgled vidi se na vlastitoj farmi.

#109 · Preglednik može blokirati zvuk uvoda do prve interakcije.

#101 Automatska provjera mjeri položaj elemenata u Chromiumu na dvije veličine prozora. Ne uspoređuje boje ni izgled piksela.

Na niskim prozorima sadržaj tržnice i torbe može zahtijevati zasebno pomicanje.

Prikaz pojedinačnih bodova koristi najviše dvije decimale. Puni broj bodova prikazuje se tek kad je dosegnuta granica.

#92 Procjena pretpostavlja svakodnevno zalijevanje i sadašnje gnojivo. Štetnici, oprašivanje i promjene kvalitete mogu promijeniti rezultat.

#91 Prosjek cijele farme služi za usporedbu. Ne predviđa dodatnu zaradu pojedinog stroja niti odbija troškove.

Savjet za zaradu bira dostupnu opciju prema zalihama i poslovima. Vrijeme prodaje na štandu ovisi o dolasku kupaca. Bot slijedi upute sustavno.

#70 Dva seeda otkrivaju odstupanja, ali ne daju pouzdanu učestalost. Odbijeni pokušaji bota nisu broj poruka koje igrač vidi.

Kod brzog premotavanja mogu se istodobno vidjeti obavijesti o otvaranju i zatvaranju štanda. #86 mijenja samo prikaz.

Na dodirnom zaslonu dulje poruke mogu se pročitati na mobitelu u igri.

U #75 medijan pomaka po sprintu ostaje unutar dana. Treći sprint na srednjoj za seed 101 ide 27 → 29, na laganoj za 7 ide 30 → 27. Na teškoj za 42 četvrti ide 58 → 56, peti sada završava 60. dana.

Treći sprint u proširenoj provjeri odstupa više od dana u nekim igrama. U usporedbi s nedresiranim psom medijan apsolutne razlike je dan, prosjek 2,13 dana. Za 206 osmi paket i treći sprint padaju na dan 38 bez dresure i 28 s dresurom. Za 202 sprint traje šest dana dulje s dresurom. Pravila online trgovine ostala su ista.

Preglednik odlučuje hoće li drugi Esc zatvoriti dijalog. Ako ostane otvoren, odaberi Kreni na farmu.

Pauzu pokrećeš na karti. Ako je otvoren modalni dijalog, prvo ga zatvori. Nakon učitavanja igra nastavlja teći.

Brojač šaljivih opisa svake pete kave i posljednji posjet laptopu vrijede unutar otvorene igre. Ponovno učitavanje ih briše. Ne utječu na energiju, naplatu ni napredak.

- Okvir je namijenjen računalu od 1024 × 700. Duge poruke skraćene su na papiriću. Cijeli tekst dostupan je u mobitelu.

- Tekući dan ulazi u povijest nakon spavanja. Za ranije verzije nema podataka o zaključenim danima.

- Prati se jedan nacrt. Materijali u škrinji ne broje se dok ih ne prebaciš u torbu.

- Pri širini od 640 px vidi se jedan red nacrta odjednom. Za dulje popise koristi ladice i tražilicu.

- Za v17 i starije prvi obračun počinje pri učitavanju jer prethodna spremanja ne razlikuju dnevne od ukupnih iznosa.

- Provjera glazbe mjeri raspored Web Audio nota. Glasnoću i dojam prijelaza još treba procijeniti slušanjem.

- Na 640 px mreža i detalji imaju zasebno okomito pomicanje. Stvarnu gradnju i obnovu pokrećeš na mapi ili u kući.

- Uvoz datoteke podržava spremanja od v15. Preglednik čuva jednu prethodnu farmu. Postavke i privremene radnje poput hodanja ne prenose se.

- Vrijeme prvog zalijevanja mjeri automatizirani prolaz, bez vremena koje bi novi igrač potrošio na čitanje.

- Stare farme ne dobivaju poruke završenih sprintova unatrag. Za epilog treba nastaviti igrati poslije sajma. Ravnoteža izbora izmjerena je na tri seeda na Srednjem.

- Natpis koristi latinicu s hrvatskim slovima, znamenke i osnovnu interpunkciju. Za nepodržane znakove prikazuje upitnik. Izvorno ime ostaje spremljeno.

- Provjera audio signala ne obuhvaća slušnu procjenu glasnoće i pucketanja na zvučnicima i slušalicama.

- Kozmetički dodaci nakon dostave ostaju na kući. Bot procjenjuje trošak pomoću kontrolne igre i u završnoj fazi koristi trošak te iste faze.

- Do širine 370 px pregled koristi dvostruko povećanje umjesto trostrukog kako bi sva četiri smjera stala u isti red.

- Spremanja prije v14 nemaju potpune podatke o kupnjama. Omjer i potrošnja na njima obuhvaćaju samo razdoblje od nadogradnje. Ponovno učitavanje usred puta ponavlja odlazak.

- Prijelazi između tonova u 17.30 i 18.30 namjerno su diskretni radi pixel arta.

- Duljina sjene tijekom zlatnog sata je fiksna.

- FPS je izmjeren u headless Chromiumu. Brzina na fizičkom laptopu ostaje neprovjerena.

- Tri seeda po strategiji i težini daju početnu procjenu. Još treba ljudski playtest.

Skrolanje radi dok je kartica vidljiva. Premotavanje i vrijeme u pozadini ne donose ponude.

Slamnjača prekriva vrh frizure. Za pregled cijele frizure može se skinuti.

Bot uspoređuje ista razdoblja čak i kad sprint kasni. Oprezni i tržnica namjerno prestaju ulagati u dio sustava.

Spremanja prije v10 nemaju povijest prihoda samo sa štanda, poslanih paketa, ubranih kilograma ni vremena. Ti se brojači vode od prijenosa. Raniji ciljevi zaključuju se iz sačuvanog stanja.

- Simulacija #29 pokriva tri seeda po strategiji. Najviši omjer salda i troška iduće faze za roadmap je 0,43. Oprezni i tržnica još gomilaju novac i imaju ravan kasni prihod. Za ocjenu težine treba i ljudski Playtest log.
- Cijene nadogradnji (v27, v29) su procjene. Staklenik, Roj i Inkubator mogu znatno ubrzati zaradu; nije isprobano igranjem koliko.
- Ravnoteža web shopa (šanse po kanalu, +30 %, rok, trajanje izrade) nije isprobana igranjem.
- Postoci ljestvice cijena (+5 / +10 / +30 %) su procjene i nisu isprobani igranjem. Kanali se rade samo jednom i nemaju nadogradnje.
- Online narudžbe ne traže ribu, gljive ni kupine, samo plodove iz kataloga, jaja i med.
- Slavina je samo na prvom polju; drugo polje se zalijeva s nje ili s bunara.
- Nadogradnje košnice i malča mogu se kupiti i prije prve košnice ili vreće malča.
- Cijene nadogradnji (v27) su procjene. Nova farma sad počinje sa slabijom vodom iz prskalica (50 % umjesto 75 %) i dronom koji bere samo ★★, pa rana automatizacija vrijedi manje nego prije v27.
- Prva berba stiže drugo jutro (rotkvica, mrkva); prvi dan igru nose šuma, kokošinjac i honorarci. Novi tempo rasta nije isproban igranjem.
- Jožin dodatak za poštu (10 zl) i Katina dnevnica (15 zl) nisu isprobani igranjem.
- Početak igre je sad tješnji (8 parcela, čekić i čavli za kokošinjac); cijene parcela, ugleda, vrana i miševa nisu isprobane igranjem.
- Sječa i kamenolom rade jedan potez po kliku (nema skupnog posla); farmer se pri sječi ne okrene prema stablu.
- Posječeno stablo izgleda isto kao prije.
- Kata pakira samo iz škrinje i samo ujutro; narudžba koja stigne a za nju u škrinji nema robe čeka ručno pakiranje ili sljedeće jutro.
- Ime ljubimca se upisuje u prozorčić browsera (`prompt`), ne u polje unutar igre.
- Tipke u priručniku i README-u su zadane; kad igrač promijeni tipke, tekstovi ih ne prate (gumbi i naslovi na traci prate).
- Tempo ručnog rada (v35) nije isproban igranjem: serija na 48 parcela traje oko 7 sati u igri. Radnja u tijeku i red poslova ne spremaju se; nakon ponovnog učitavanja farmer stoji.
- Berba s punom torbom javi „torba puna“ tek nakon 1,5 s rada; brojač kod dodavanja sadnje povlačenjem može pokazati više parcela nego što ima sjemena (posao stane kad sjeme nestane).
- Povlačenje radi samo mišem; na dodirnom ekranu nije rađeno (ni povlačenje po polju ni premještanje predmeta).
- Premještanje predmeta mišem u Firefoxu nije isprobano do kraja ručno (automatski: povlačenje kreće i prelazi preko mjesta, spuštanje radi sintetski); vrijedi jednom probati rukom.
- Oznake na mapi vide se samo kad je to mjesto u kadru; što se dogodi izvan kadra (npr. kupnja dok je farmer na polju) nigdje ne ostaje zapisano. Upozorenja koja stižu jednom na dan pamte se samo do ponovnog učitavanja stranice.
- Glatkoća zooma nije provjerena automatski, samo da konačni prikaz radi.
- Dijelovi pločica ribnjaka uz uglove izgledaju kao trava, ali farmer na njih ne može.
- Ime aplikacije na mobitelu još nije odabrano (zasad „📱 Mobitel“).
- Grad se ne vidi: farmer i kombi samo odu s mape, a prodaja na tržnici se simulira. Tržnicu i dnevnice mjeri #29, a ručna provjera ostaje otvorena.
- Na uskim ekranima (ispod oko 700 px) ploče nad mapom prekrivaju velik dio mape; mobilni raspored nije posebno rađen.
- Pumpa koja je već dostavljena dvaput (prije v15) ostaje u škrinji; višak se zasad ne može prodati.
- `pixel-runner` nije pokretan na ovom računalu (nema Pygame).

## Sljedeći koraci

- 30. 12.: završni ZIP i snimke za itch.io s engleskom verzijom.

Prvi dan s djedom · Leon isproba novu farmu i javi je li tempo dobar.

#133 · Čeka PM pregled ekonomije.

#119 · PM pregled aplikacija i narudžbi.

#117 · Provjeriti čitljivost dugih imena na maloj pločici.

#116 · Provjeriti dojam cijene u prvom sprintu.

#118 · PM pregled redoslijeda i dnevnica.

PM pregled #111.

Prema PM komentaru na #100 pričekati Leonovo igranje prije daljnjih prijedloga.


Provjeriti dojam zvuka tijekom dulje igre. Pričekati PM odabir sljedećeg zadatka.

Provjeriti prikaz na slabijem laptopu i nastaviti po prioritetu otvorenih zadataka.

Provjeriti doživljaj težina u igri i usporediti s rezultatima bota.


Ideje koje su predložene, a još nisu napravljene:

0. **Čeka vlasnika:**
   - **5. staja i životinje**: sljedeće na listi (materijali su gotovi). Prije izrade dogovoriti prijedlog (vidi poruku od 19. 11.: koze, ovce, krave, što daju, čime se hrane)
   - za kasnije (vlasnik: „nebitno trenutno“): ime aplikacije na mobitelu; lov
   - ~~materijali~~ (v46), ~~polje parcelu po parcelu~~ (v43), ~~ugled na tržnici~~ (v44), ~~korisna navika ljubimca~~ (v45); drugi kombi ne treba (vlasnik)
1. **Vlasnikova lista od 16. 11.** (redom): ~~1. rad na polju~~ (v35, v36); ~~**3. sučelje**: sortiranje i premještanje u torbi i škrinji (v37), jasnije oznake na radnom stolu za ono što fali, sa skicama (v38), vlastiti raspored alatne trake i tipki (v39)~~; ~~4. materijali~~ (v46); **5. staja i životinje** (koze, krave, ovce); ~~2. polje parcelu po parcelu~~ (v43) i ~~6. reputacija na tržnici~~ (v44).
2. ~~**Korak 3, drugi dio**: Joža vozi pakete na poštu prije tržnice~~ (v40). **Treći dio**: ~~zaposlenik koji pakira pakete~~ (v42, Kata); drugi kombi ne treba dok Joža stiže sve (vlasnik, 19. 11.).
3. Isprobati igranjem novu ravnotežu (nadogradnje iz koraka 1 i 2, tržnica, kiša, malč, med i tegle, narudžbe, hladnjača) i po potrebi prilagoditi brojke u `src/data.js`.
4. Grad kao vlastita scena po kojoj farmer hoda (tržnica s drugim prodavačima, trgovina); tržnica bi mogla imati dnevnu potražnju po vrsti ploda.
5. **Lov (ideja vlasnika):** u šumi divljač (zec, fazan, divlja svinja); treba nešto napraviti ili kupiti (npr. luk i strijele ili lovačka dozvola), idle kao pecanje, meso za prodaju ili jelo, ograničen broj po danu.
6. Odabrati ime aplikacije na mobitelu.
7. ~~Biranje gnojiva pri gnojenju~~ (v41). ~~Ime ljubimca po izboru~~ (v41); ~~ljubimac s korisnom navikom~~ (v45).

## Handoff za novi chat

30. 12.: novi tekst u igri piši kao tr`…` i dodaj engleski u `src/en.js`; `tests/i18n.test.js` javlja što nedostaje.

#133 · Čeka PM pregled ekonomije.

#119 · PM pregled aplikacija i narudžbi.

#117 · Provjeriti čitljivost dugih imena na maloj pločici.

#116 · Provjeriti dojam cijene u prvom sprintu.

#118 · PM pregled redoslijeda i dnevnica.

#101 checkLayout prima otvoreni preglednik i URL servera iz postojećeg Playwright testa. PM je odgodio daljnju analizu isteka web narudžbi.

#96 Zajednički stilovi u panels.css učitavaju se nakon house.css. Oznake rezerviranih zaliha ostaju u škrinji.

#93 fairBreakdown u sim.js računa bodove za scoreCard u road-ui.js. Nema promjene spremanja.

#92 onlinePlan računa rezervacije iz trenutačnog stanja bez promjene spremanja. Pri doradi panela #96 sačuvaj oznake u škrinji.

#91 purchaseOutlook je u src/sim.js, a purchaseNote u src/ui.js. Bez promjene cijena ili spremanja.

#90 Spremanje v23 dodaje roadmap.hintDay, a v22 i starija kreću s nulom. Pravila su u src/sprint-hint.js. Profil savjet reagira na isti okidač tijekom drugog sprinta.

#70 Pokreni node tools/playtests.js za tablice i usporedi ih s izvještajem. Ne ponavljaj prijedlog dok PM ne odabere zadatke.

#86 u render.js koristi noteRight za sve lokacije. Za ponavljanje provjere pokreni devFarm.skip(601) na novoj farmi s vidljivim štandom.

#77 mijenja prikaz i tekstove. Spremanje ostaje v22. Za #70 usporedi profile bez psa i sa psom.

v22 sprema posterNotice za jednokratnu obavijest starim farmama bez plakata. requestLimit ograničava nove pozive.

#74 podiže spremanje na v21. Razina se izvodi iz lessons. trainedDay i fetchedDay sprečavaju ponavljanje. Za usporedbu pokreni node tools/dog-balance.js.

#81 koristi bindCreator u src/creator.js. Zadržati redovitu predaju obrasca zbog validacije i pokretanja putem devFarm.skip. Spremanje ostaje v20.

#73 čuva pauzu izvan spremljenih podataka u WeakSetu. liveFrame broji sekunde igranja. Pri dodavanju novih radnji u prozore za pregled provjeri pauseActions u main.js.

#72 dodaje src/house.js i house.css. Rad na laptopu mora nastaviti teći dok je dijalog otvoren. Spremanje ostaje v20.

#71 koristi postojeći katalog i spremanje v20. Cijene su procjene za igru.


Za #69 stilovi okvira su u frame.css. Kamera koristi veličinu roditelja platna i čuva ručno odabrani zum nakon promjene veličine prozora. Spremanje ostaje v20.

Spremanje v20 uvodi ledgers. Zadržava se LEDGER_DAYS dana. V18 i v19 prenose obračun u tijeku bez dodavanja prošlih dana.

Spremanje v19 dodaje trackedPlan. Starije farme počinju bez odabira. Za nove vrste nacrta poveži uspješnu radnju s finishPlan u src/sim.js.

Za #58 vidi sourceHints u src/ui.js i pravila za #desk-grid u style.css. Spremanje ostaje v18.

Spremanje v18 čuva daily. Za nove prihode navedi izvor u addMoney i dopuni closeLedger te dailyReport. Uvoz v15–17 ostaje podržan.

Za #56 vidi SOUND, SWALLOWS i IDLE u src/data.js. Putanje provjerava tests/swallows.test.js. Format spremanja ostaje v17.

Za #55 vidi src/blueprints.js i drawDesk u src/ui.js. Novi recept uvrsti u odgovarajuću ladicu i provjeri tests/blueprints.test.js. Format farme ostaje v17.

Spremanje v17 dodaje tutorial. Vrijednost null označava staru farmu ili zatvoreni vodič. Pri promjeni formata dopuni readBackup u src/save.js i testove za starije kopije.

Spremanje v16 bilježi red poruka, pročitane poruke, odluku i smjene. Ne mijenjaj postojeće ID-jeve u STORY. Za provjeru ponude pokreni `node tools/story-balance.js`.

Za #44 vidi pixelName u src/pixel.js i housePlaque u src/art.js. Spremanje ostaje v15.

Za #40 vidi src/audio.js i SOUND u data.js. Zvuk se ažurira u petlji igre. Node može uvesti modul bez preglednika. Spremanje farme ostaje v15.

Spremanje v15 čuva planove, obnovu i dodatke u upgrades. Stare farme počinju bez njih. Za #34 vidi RENOVATIONS i HOUSE_EXTRAS u data.js.

Za #31 vidi src/creator.js i src/art.js. Imena su u FARMER_NAMES.

Za najnovije snimke #37 koristi prefiks soft-out. Starije snimke odnose se na #38.

Spremanje v14 dodaje totalSpent i earningsBaseline. Za #27 vidi fairFrame u main.js i fairScene u road-ui.js.

Za #22 usporedi snimke prije i poslije u docs/landscape pri 9, 18, 20 i 23 h. Prekidač je u postavkama preglednika unutar igre.

Za ponavljanje #26 koristi `npm run balance`. PM odlučuje o promjenama u data.js.

Prvo pročitaj dev-farm/AGENTS.md. Radi preko PR-a u dev uz zeleni CI i traženi PM pregled. Migracija verzija prije v13 starim farmama dodjeljuje Srednje i čuva težinu osvojene medalje. I dalje čuva pregledane objave, djelomičnu minutu i dan posljednje ponude. Na novoj farmi izričiti poziv devFarm.skip potvrđuje prikazani izbor prije premotavanja. Za pregled sprintova koristi devFarm.state.roadmap.

1. Repo je `/home/leon/Desktop/Work-Stuff/Projects` (GitHub `le0np/Projects`), radi se na grani `dev`. Projekt je u `dev-farm/`.
2. Prvo pročitati korijenski `CLAUDE.md`, `dev-farm/README.md` i ovaj dokument.
3. Pokretanje: `cd dev-farm && npm start` (http://localhost:8080). Testovi: `npm test`.
4. Arhitektura: `src/data.js` (brojke) → `src/sim.js` (čista pravila, testirana; `src/keys.js` za tipke i raspored alata) → `src/render.js` + `src/art.js` (crtanje) i `src/ui.js` (DOM) → `src/main.js` (petlja, ulaz, poruke). Pravila ne smiju ovisiti o DOM-u.
5. Novac se u stanju čuva u srebrenjacima (cijeli brojevi), cijene se u `data.js` pišu u zlatnicima (`zl()`).
6. Format spremanja je v9 (`src/save.js`); kod promjene stanja dodati prijenos starijih spremanja. Nadogradnje izuma su u `UPGRADES` (`data.js`), razine u `s.levels`; nova linija se dodaje samo u tablicu, radni stol je sam crta. `of` kaže čija je linija (`owns()` u `sim.js`): izum s `once`, `well`, `coop`, `field` ili recept koji se radi više puta (`mulch`, `hive`). Testovi: `createState` u `tests/sim.test.js` je omotač s cijelim prvim poljem i čekićem (kao prije 19. 11.); `newFarm()` je prava nova farma.
7. Provjera u browseru: `devFarm.skip(sekunde)` premota vrijeme; headless Chromium je u `~/.cache/ms-playwright/chromium-1208/` i može se voziti preko DevTools protokola (Node 24 ima ugrađen `WebSocket`).
8. Nakon svake promjene ažurirati ovaj dokument (novi odjeljak, zadnja provjera, ograničenja, sljedeći koraci).
9. Veće promjene imaju dizajn u `docs/specs/` i plan izvedbe u `docs/plans/`.
10. 14. 11. je rad v25–v34 bio ostao samo na lokalnoj grani `backup-lokalno`; vraćen je 16. 11. Prije usklađivanja grana s GitHubom provjeriti da `dev` ima sve lokalne commitove.

## Kata za pultom (#126)

Zaposlena Kata vidi se za pultom od 8 do 19 h, s punđom i pregačom. Ovo pokriva prikaz prodavačice. Put do škrinje i punjenje nakon prodaje ostaju u #126.

## 24. 12. 2026. · Oznaka MAKS. na radnom stolu

Navodnjavanje s pumpom i mlaznicama na najvišoj razini ima oznaku MAKS. umjesto FALI. Isto vrijedi za najveći broj košnica, a puna torba ima svoju oznaku.

## 24. 12. 2026. · Markova smjena traje 8 h

Smjena u „Vikend s Markom“ traje 8 h i troši 48 ⚡ (prije 2 h i 12 ⚡), po istoj cijeni od 6 ⚡ na sat kao ostali poslovi. Plaća ostaje 200 zl. Odrađena prva smjena iz starog spremanja se priznaje. `tools/story-balance.js`: sprintovi se pomiču najviše 2 dana.

## 24. 12. 2026. · Ladice radnog stola i spremnik kod pumpe

Ladice idu po dijelovima farme: Polje, Voda, Kokoši i pčele, Ribolov, Dron i skripte, Prodaja, Kuća i zalihe, Uređenje. Izum i njegove nadogradnje su u istoj ladici, a nadogradnja ima oznaku razine. Broj kaže koliko toga se sada može izraditi. Za novi recept ili zgradu dopuni `DRAWER` u `src/blueprints.js`.

Kartica Navodnjavanje (water.sh) ima korake „Kako se koristi pumpa“. Gnojivo se u spremnik ulijeva klikom na pumpu (`PUMP` u `src/world.js`), a gumb na radnom stolu je uklonjen. Farmer ulije kvalitetu odabranu uz alat Gnojivo ili sve redom. Spremnik se crta kraj pumpe od 4. razine mlaznica i pokazuje popunjenost u četvrtinama. Spremanje se ne mijenja.

## 23. 12. 2026. · Katina smjena (#126)

Kad se mjesto oslobodi, Kata prolazi stazama do škrinje, prvo predaje narudžbe kupaca i preostalu slobodnu robu nosi na štand. Zaliha koju nosi sprema se s igrom. Dnevnica se naplaćuje pri prvoj dopuni. Dok je na putu, kupci kupuju preostalu robu. Klik na Katu otvara štand. [Snimke na farmi](docs/staff/).

Usporedba prihoda do sajma za istog automatizatora koji zapošljava Katu i ostavlja robu u škrinji, u zl prije i nakon promjene: seed 7 5277,38 → 5359,99, seed 42 5417,37 → 5724,42, seed 101 5491,93 → 5794,39. Slijedi PM pregled.

## 24. 12. 2026. · Prekidač za ponovnu sadnju dronom

Leon nije mogao spriječiti drona da ponovno posadi obrano. Klik na drona dok stoji na krovu, ili gumb na kartici replant.py na radnom stolu, isključuje i uključuje ponovnu sadnju (`s.drone.replant`). Isključen dron i dalje bere, a parcela ostaje prazna. U letu dron ne hvata klikove, da ne smeta poslu na polju. Spremanje v25: starije farme ostaju na uključenoj sadnji.

## 24. 12. 2026. · plan-sadnje.py

Leon želi sam odrediti što dron sadi na koju parcelu, s prekidačem za plan. `plan-sadnje.py` (300 zl, nakon replant.py) izrađuje se na radnom stolu, a plan se crta na laptopu (`src/sowplan.js`). Pravila su u `sim.js`: `s.sowPlan = { on, plots }`, gdje parcela ima usjev ili `none`; parcela bez zapisa dobiva isto što je na njoj raslo. Dron po planu sadi nakon berbe i na prazne parcele, a sjeme koje fali javlja jednom na dan po vrsti. Prekidač na krovu („samo bere“) ima prednost pred planom, a paljenje plana vraća sadnju. Dio je spremanja v25. Cijena nije provjerena botom za ravnotežu, jer botovi ne kupuju plan.

## 24. 12. 2026. · Dron puni košaru u jednom letu

Leon: s košarom od 3 parcele dron je izgledao kao da skuplja jednu po letu. Dok je odmarao nakon svake parcele (`DRONE_COOLDOWN`), vraćao se na krov pa opet na polje. Istovar je i dalje čekao punu košaru. Sada između parcela lebdi na mjestu, a kući ide kad je košara puna ili nema više posla. Odmor od 3/2/1 s ostaje, ali berba je brža jer nema praznih letova.

## 24. 12. 2026. · Dnevni obračun u stupcu

Leon: brojevi u dnevnom obračunu bili su nabacani u rečenicu. Obračun na mobitelu i jutarnja poruka sada imaju iznose jedan ispod drugog, zlatnike i srebrenjake svaki u svom stupcu, potrošnju s minusom i „ukupno” ispod crte (isti stil kao zbroj zvjezdica na kartici parcele). Izvori bez prihoda se ne ispisuju. Jutrošnje dnevnice i nagrade stoje odvojeno ispod, pod „Jutros”, jer pripadaju novom danu. Retke slaže `dailyRows` u `src/ui.js`.

## 24. 12. 2026. · Vrane odnose ★ samo ako ostanu

Otkad je kvaliteta zbroj zvjezdica, prvi kljuc u 6 h odmah je odnosio 1★, pa tjeranje vrana nije ništa spašavalo. Sada parcela gubi 1★ tek ako vrane ostanu do 9 h. Kad farmer dođe na dva polja od njih ranije, odlete i zvjezdice ostaju. Obavijest to i piše. Vrane, pas i strašilo inače rade isto, a spremanje se ne mijenja.

## 24. 12. 2026. · Kupci kupuju i ribu, med i jaja

Leon: nitko na pijaci ne kupuje ribu, med ni jaja. Kupac je birao najvišu klasu na cijelom štandu, a med i jaja su uvijek ★★, pa su čekali dok se ne proda sav bolji usjev. Ista je greška bila na tržnici, a Kata i Joža su takvu robu utovarali zadnju. Sada zvjezdice uspoređuju samo usjeve; ribu, med, jaja, gljive i kupine kupac bira jednako rado, od svake vrste najbolju klasu (`sellOne`). ★ i dalje ide samo kad nema boljeg. Kata i Joža mjesta dijele između usjeva i te robe (`collectFree`). Jaja se kupuju dvostruko više komada (`EGGS_PER_KG`), kao i u web narudžbama.

Mjereno botom: strategija roadmap kroz 40 sjemena 7324 → 7307 zl do sajma, a uvjete ravnoteže prolazi 38 od 40 farmi prije i poslije. Farma koja uz usjeve dnevno iznese 5 kg meda, 12 jaja i 4 kg šarana: štand 161 → 176 zl/dan, tržnica 749 → 808 zl/dan. Test ravnoteže traži ispunjenu narudžbu na štandu ukupno u tri farme, jer je njihov raspored slučajan. Spremanje se ne mijenja.

## 24. 12. 2026. · #131 · Provjere plana i zajedničke berbe

Chromium otvara plan na laptopu, označi mrkvu, ponovno učita farmu i provjeri prikaz prije nego dron pobere rotkvicu i na isto mjesto posadi mrkvu. U drugoj provjeri farmer s dvije energije ubere plod i pokupi tri meda. Jaja ostaju u kokošinjcu, a farmer kaže da su dovršena dva od tri mjesta. Početna poruka za mješovitu berbu ubrajala je košnicu i kokošinjac u parcele. Sada govori o mjestima za obilazak.

## 24. 12. 2026. · Čitljiviji priručnik

Leon: priručnik treba biti čitljiviji. Popis tema je bio bez reda, a tekst sitan i u dugim odlomcima. Teme su sada u sedam skupina i svaka se otvara na svojoj stranici, s većim slovima (14 px) i višim ekranom mobitela. Tekst je skraćen: upute su numerirani koraci, a brojke su u recima i tablicama. Strelica, Esc i Backspace s teme vraćaju na popis, na isto mjesto. Tražilica daje popis tema s retkom u kojem je riječ. Na dnu teme su poveznice na srodne.

Usput ispravljeno: cijene usjeva i robe za ★★ (priručnik je pokazivao osnovicu, a kupac plaća 1,3 puta više), štetnici i pčele u zvjezdicama umjesto u bodovima, jedna ⚡ za jaja i med, alat 7, i mlaznice ispod 100 % koje daju samo ★. Blokove teksta (`h`, `list`, `steps`, `rows`, `table`, `see`) opisuje `src/guide.js`, a test čuva da odlomci ostanu kraći od 240 znakova. `tools/layout.mjs` otvara svaku temu na obje širine. Spremanje se ne mijenja.

## 26. 12. 2026. · #138 · Žito dostupno za predaju

Mobitel i štand prikazuju ukupnu količinu traženog žita u torbi i količinu slobodnu nakon rezervacija. Ispod količine je manja siva oznaka „bilo koja klasa”. Chromium provjera s naručenih 150 kg i 10 kg rezerviranih za drugog kupca očekuje 140 kg slobodnog žita u oba prikaza. Snimke su u docs/orders/.

## 29. 12. 2026. · Prvi dan s Djedom Stipom

Leon: prvi dan je dosadan jer nakon sadnje nema posla, pa neka bude tutorial u kojem djed pokaže farmu, a onda se ide spavati. Kartica s tri koraka zamijenjena je s devet koraka (`TUTORIAL` u `src/data.js`): kuća, sadnja, zalijevanje, šuma, radni stol, štand, dostava, prvi kupac, krevet. Djed Stipe (isti lik kao u porukama) hoda po farmi ispred igrača, a žuta strelica stoji nad onim što treba kliknuti. Za štand donosi 3 kg mrkve ★★, da prva zarada stigne već prvi dan.

Na zadnjem koraku krevet radi u bilo koje doba (`canSleep`). Tko preskoči djeda, prvi dan može leći čim je sve posađeno i zaliveno. Od drugog dana opet vrijedi 18 h. Korak koji se više ne može odraditi (pojedena mrkva, zatvoren štand) preskače se sam. Ako igrač zaspi usred tutoriala, djed nastavlja sutradan.

Spremanje v27: `tutorial` je `{ step, picked, desk, x, y }` ili null. Farma iz starije verzije koja je još na prvom danu s otvorenom karticom kreće s djedom od početka, a koraci koji su već odrađeni odmah se preskoče. Usput ispravljeno: spremanje v25 nije bilo na popisu verzija koje se učitavaju, pa bi se takva farma otvorila kao nova. [Snimke](docs/first-day/).

## 29. 12. 2026. · Manji krevet u kući

Leon: kad lik ide spavati, krevet mu je prevelik. Krevet je bio dug 60 px, a spavač stisnut na 26 px. Sada je krevet dug 44 px (`BED` u `src/art.js`), a farmer je u pravoj veličini sa svojom frizurom, glavom na jastuku, zatvorenih očiju i pokriven dekom. Spavača crta `houseRoom`, pa je na istoj mreži piksela kao soba. Mačka i dalje skoči na noge kreveta, a pas legne pokraj njega. Spremanje se ne mijenja.

## 30. 12. 2026. · Filtri u Dostavi

Leon: na mobitelu u Dostavi želi filtrirati po stvarima za vrt, alatima, sjemenu itd. Na vrhu kataloga je devet gumba: Sve, Sjeme, Vrt, Alati, Materijal, Voda, Životinje, Uređenje i Otkup. Ostaju vidljivi pri skrolanju i rade i dok je igra pauzirana. Popis je u `SHOP_FILTERS` i `SHOP_GROUPS` (`src/data.js`), a test pazi da svaki artikl iz `SHOP_ITEMS` bude u točno jednoj skupini. Dostava se uvijek otvara na „Sve“, samo korak s Djedom Stipom otvara „Sjeme“. Uputa o dostavi piše samo pod „Sve“, da uz filter ostane više mjesta za robu. Spremanje se ne mijenja. [Snimka](docs/delivery-filters/filtri.png).

## 30. 12. 2026. · Engleski jezik

Leon: za itch.io treba verzija na engleskom. Igra sada ima oba jezika u istim datotekama. Prvi put odabere jezik prema pregledniku (hr, bs, sr → hrvatski, svi ostali → engleski), a kasnije vrijedi izbor igrača (`dev-farm/lang` u localStorage). Jezik se mijenja gumbom gore lijevo na početnom izborniku ili u postavkama; farma se spremi i stranica učita iznova.

Hrvatski tekst u kodu je ujedno ključ: tr`Dan ${n}` traži `'Dan {0}'` u `src/en.js` (oko 2000 tekstova). Bez prijevoda ostaje hrvatski. Množinu rješava `noun()`, a decimalni zarez `decimal()`. Kupci, honorarci i nalazi ostaju u spremljenoj farmi na hrvatskom i prevode se pri prikazu (`STORED`), pa ista farma radi u oba jezika. Valuta je na engleskom gp i sp. Tipke su iste. Ime Offline OPG ostaje, a Zasluge na engleskom objašnjavaju što je OPG. Spremanje se ne mijenja.

Provjere: `npm test` 290 od 290; `tools/layout.mjs` na 1024×768, 1280×720 i 1400×860 u oba jezika; oko 20 dana ubrzane igre na engleskom uz traženje zaostalog hrvatskog teksta. Prijevod nije čitao izvorni govornik engleskog.

## 30. 12. 2026. · Paket za itch.io

Leon: pripremiti verziju za itch.io. `npm run itch` (`tools/itch.mjs`) slaže ZIP bez vanjskih paketa. Na itch.io igra radi u okviru na tuđoj domeni, pa je tako i provjerena: uvod, kreator, spremanje, povratak u izbornik i nastavak nakon osvježavanja. Ako preglednik u takvom okviru ne dopušta spremanje, igra to odmah javi i uputi na Preuzmi JSON. Prije se farma od deset sati mogla izgubiti bez riječi.

Okvir je 1280 × 720. U toj visini prozor puta u grad i puna torba uz škrinju nisu stali bez skrolanja, pa su niski prozori (do 760 px) dobili zbijeniji raspored u `panels.css`. `tools/layout.mjs` sada provjerava i 1280 × 720. Spremanje se ne mijenja.

## 30. 12. 2026. · Djed objašnjava sajam

Leon: djed treba upozoriti na sajam i objasniti da je to glavni cilj igre. Prvi dan ima novi korak `fair` prije spavanja: djed kaže da je Seoski sajam 60. dana glavni cilj i što žiri ocjenjuje, a gumb otvara Roadmap. Tko djeda preskoči, istu poruku dobije kao obavijest.

Dosad je na datum podsjećao samo kalendar, a mama se javila tek dan prije. Sada djed piše 30, 14 i 3 dana prije sajma (`FAIR.reminders`). Poruka preskače red, stiže i kao obavijest na karti i kaže što još fali u sajamskom sanduku (`crateGap`). Dani se računaju od `fairDay`, pa vrijede i na starim farmama s kasnijim sajmom. Verzija spremanja ostaje 27: farma spremljena na koraku za spavanje najprije vidi korak o sajmu.

## 31. 12. 2026. · Hodanje tipkama WASD

Leon: dodati WASD kretanje. Farmer hoda dok držiš W A S D ili strelice, ukoso s dvije tipke, a uz prepreku klizi. Ostaje na mreži polja kao i kod klika: kratak pritisak je jedno polje, a skreće i staje na cijelom polju, pa posao, spremanje i put klikom rade isto kao prije. Hodanje tipkama prekida posao u tijeku i zatvara prozor zgrade. Udarac u prepreku ne prekida ništa. Posao se i dalje pokreće klikom.

Pravilo je `walk` u `src/sim.js`, a tipke su u `src/keys.js` i mijenjaju se u postavkama. Tko je ranije na W, A, S ili D stavio nešto svoje, zadržava to, a strelice i dalje hodaju. Spremanje se ne mijenja.
