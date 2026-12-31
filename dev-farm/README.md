# Offline OPG

U kreatoru odaberi Muško ili Žensko. Frizura, boja kose, odjeća i šešir dostupni su za oba lika. Muški lik može imati brkove ili bradu. Izgled se kasnije mijenja u Postavke → Izgled farmera. Spremanja prije v24 zadržavaju napredak i počinju s muškim likom bez brade. [Kreator i prikaz poza](docs/farmer-body/)

**Od laptopa do motike.** Prvi let drona prikazuje zasebnu farmu 59. dana. Klik ili tipka preskače let. Odaberi sanduk mišem, strelicama i Enterom ili brojem od 1 do 5. Nastavi se prikazuje samo uz spremljenu farmu. Nova igra čuva prethodnu farmu u istom mjestu za kopiju koje koristi uvoz. Esc → Glavni izbornik sprema igru i vraća izbornik. Za izravno pokretanje bez uvoda dodaj `?nointro` adresi igre. [Snimke](docs/intro/)

2D farma za browser za ITjevce koji sanjaju o selu. Vodiš farmera po imanju klikovima miša: sadiš, zalijevaš, gnojiš i bereš, a kvalitetnu robu prodaješ na štandu uz cestu i na tržnici u gradu. Navečer ideš spavati, čime se igra sprema. Kako farma raste, developer u tebi gradi izume koji preuzimaju dio posla: prskalice, dron, skripte.

**Status:** 🚧 u izradi (v82 igriva)

**[Pauza](docs/pause/pause.png).** Na karti klikni ⏸ uz sat ili pritisni razmaknicu. Radi i `Pause` ako ta tipka nema drugu dodjelu. Tipku možeš promijeniti u Postavke → Alatna traka i tipke. Za vrijeme pauze pregledaj torbu, mobitel i nacrte na radnom stolu. Esc zatvara prozor, a Nastavi ili ista tipka vraća te u igru. Sat i brojač vremena igranja stoje čak i uz uključen rad u pozadini. Nakon učitavanja igra teče.

[Drveni okvir AD1](docs/frame/) ostavlja mapu preko cijelog prozora. Kalendar i sat su gore lijevo, novac i energija gore desno. Postavke otvori zupčanikom ispod mobitela. Klikni sanduk sa sjemenom ili gnojivom za izbor vrste, a strelicu ▾ za skupni posao. Papirić desno prikazuje zadnje dvije poruke. Cijeli tekst je u obavijestima na mobitelu.

**Mobitel → 📊 Obračuni** čuva posljednjih sedam zaključenih dana. Klikni dan za pregled prihoda i troškova. Povijest ostaje i u JSON kopiji.

**Jutarnji obračun** u obavijestima na mobitelu prikazuje jučerašnju zaradu po izvorima, potrošnju, povrate, nagrade i promjenu salda. Jutrošnje dnevnice i nagrade prikazane su zasebno i ulaze u novi dan. Na staroj farmi prvi obračun pokriva samo vrijeme od učitavanja.

**Prijenos farme** — U Postavkama odaberi **Preuzmi JSON**. Za nastavak u drugom pregledniku pokreni farmu, odaberi **Uvezi JSON** pa provjeri ime, dan i težinu prije potvrde. **Vrati farmu prije uvoza** vraća posljednju zamijenjenu farmu iz tog preglednika. Za dugotrajnu kopiju sačuvaj datoteku.

Na novoj farmi **Djed Stipe** prvi dan ide s tobom i pokaže svaki posao jednom: sjeme u kući, sadnju, zalijevanje, šumu, radni stol, štand, dostavu i prvog kupca, a na kraju objasni da je glavni cilj Seoski sajam 60. dana. Na sajam opet upozori 30, 14 i 3 dana prije. Žuta strelica pokazuje kamo kliknuti. Kad je sve gotovo, možeš odmah na spavanje i počinje drugi dan. **Preskoči** šalje djeda kući.

Za suha dana povremeno preleti do pet lastavica. Jata mijenjaju smjer, visinu i brzinu, a poneka ptica zakruži. Na mapi se u 6 h pojavljuje jutarnja izmaglica, od 17 h blago zlatno svjetlo koje oko 18 h postaje izraženije, uz duže sjene i nekoliko odsjaja na ribnjaku, a od 19 do 21 h plavi sumrak. U postavkama isključi **Animacije okoliša** za mirne krošnje i zrele usjeve te prikaz bez lastavica i krijesnica. Postavka se pamti u pregledniku.

## Pokretanje

Treba samo [Node.js](https://nodejs.org) 20 ili noviji, bez instalacije paketa.

```bash
cd dev-farm
npm start          # server na http://localhost:8080
npm test           # testovi pravila igre
```

Otvori `http://localhost:8080`. Drugi port: `PORT=3000 npm start`. Dvoklik na `index.html` ne radi jer browseri ne učitavaju JavaScript module s `file://`. Radi i bilo koji statički server, npr. `python3 -m http.server 8080` u ovoj mapi.

## Paket za itch.io

`npm run itch` slaže `dist/offline-opg-itch.zip` samo s datotekama koje preglednik učitava (Node 20+, bez paketa). Na itch.io odaberi HTML, označi ZIP s „This file will be played in the browser“, okvir 1280 × 720 i uključi gumb za cijeli zaslon. Test pazi da u paketu bude svaka datoteka na koju se igra poziva i da su sve putanje relativne.

## Kako se igra

**Poruke 💬.** U 8 i 16 h na mobitel može stići po jedna poruka. Marko, Iva, mama, djed Stipe i Borna komentiraju napredak. Nakon trećeg sprinta Marko nudi 200 zl za dvije smjene po 8 sati različitih dana (48 ⚡ po smjeni). Prihvaćanjem krećeš prema laptopu ako si slobodan. Drugu smjenu pokreni iz Poruka idući dan ili kasnije. Prekinutu smjenu nastavi u UpWerku. Odbijanje vraća do 5 energije. Odgovor je dobrovoljan. Nakon povratka sa sajma nastavi igrati za završne poruke.

**Pauza za mobitel.** Nakon šest sekundi mirovanja farmer čita objave. Prvi oblačić stiže nakon deset sekundi skrolanja, a sljedeći svakih 25–40 sekundi. Klikom prekidaš skrolanje. Svaka minuta skrolanja daje 15 % šanse za dodatnu ponudu na UpWerku, najviše jednu dnevno. Prihvati je pod Mobitel → UpWerk i odradi sat vremena za 3 zl. Skrolanje možeš isključiti u postavkama.

**Zvuk.** Nakon prvog klika ili pritiska tipke Web Audio stvara glazbu, efekte i ambijent bez dodatnih datoteka. U ⚙ → Zvuk promijeni glasnoće ili isključi sve tipkom N. Prečac je promjenjiv u rasporedu tipki. Odabir se pamti u pregledniku. Skrivena kartica je tiha. Isključivanje animacija okoliša utišava vjetar. Glazba se ponavlja bez stanke. Kratki predah čuje se pri promjeni melodije navečer i na sajmu. Noćni tempo je sporiji.

**Novi farmer.** Upiši ime od 1 do 16 znakova i strelicama odaberi frizuru, boju kose, odjeću i šešir. Pregled prikazuje hod iz četiri smjera. „Nasumično“ mijenja izgled i predlaže ime dok ne upišeš svoje. Spremljeno ime ostaje isto. Za novi prijedlog izbriši ime pa odaberi „Nasumično“. „Kreni na farmu“ pokreće prvi dan. Ako preglednik zatvori prozor nakon dvostrukog Esc, igra prihvaća prikazane izbore. Prazno ime moraš dopuniti. Stare farme zadržavaju izvorni izgled i dobivaju ime Dev. Promjene su dostupne u ⚙ → Izgled farmera.

**Kuća.** Klikni krevet, moku na štednjaku, laptop ili plan na zidu. Donje kartice otvaraju iste prizore. Na laptopu nastavljaš honorarac i gradiš četiri kanala online prodaje. Klik izvan laptopa ili Esc vraća te u sobu. Pomazi udomljenog ljubimca za malo energije jednom dnevno. Klik ili Esc preskače kavu i noćni sažetak. [Snimke sobe](docs/house-room/).

**Obnova kuće.** Na radnom stolu skiciraj plan. Nabavi čekić i u torbu stavi kamen i čavle pa na zidnom planu odaberi „Obnovi kuću“. Fasada i kapci, trijem s lampionima i zimski vrt na Srednjem koštaju redom 350, 750 i 1450 zl. Plaćaš po završetku radova. Svaka razina daje još 2 ⚡ uz kavu. Možeš graditi i nakon sajma.

Svaka razina ili postavljeni ukras vrijedi bod na sajmu, ukupno do 3 od 100. Dovoljna su i tri dijela staze. U Dostavi pod „Kuća“ možeš naručiti plavi krov, zelenu fasadu, sanduke za cvijeće, vjetrokaz, mačju i pseću kućicu i natpis s imenom. Natpis koristi pikselna slova i podržava hrvatske dijakritičke znakove. Ti su dodaci trajni, stižu ujutro i samo kućice donose bodove za izgled.

**Veće kupnje.** Za kombi i nacrte od 800 zl osnovne cijene prikazujemo dnevni promet potreban za povrat do sajma. Usporedba koristi pune obračune iz zadnjih sedam dana. Promet cijele farme ne jamči dobit od kupnje. Na Teškom se pojavljuje upozorenje ako je prosjek prenizak.

**Sljedeći korak.** Nakon tri dana bez završenog koraka aktivnog sprinta mobitel daje jedan savjet na dan. Gumb vodi do nacrta, lokacije ili odgovarajuće kartice. Odaberi **Kasnije** za skrivanje do sutra.

**Roadmap i sajam.** Na mobitelu prati pet sprintova. Roadmap prikazuje procjenu bodova po kategorijama, a sajam konačan rezultat. Plodovi donose do 30 bodova, popunjenost sanduka 20, jaja ili med 10, ugled 20, zarada 17 i izgled farme 3. Broj završenih sprintova ne ulazi u zbroj. Od prvog dana možeš u Sajamski sanduk trajno izdvojiti po 1 kg triju različitih usjeva ★★★★★ te 3 kg meda ili 12 jaja. Ujutro 60. dana automatski ideš na Seoski sajam. Na starijim farmama do sajma ostaje barem 20 dana. Na sajmu tvoj farmer izlaže sadržaj sanduka pred žirijem. Nakon dodjele medalje ili vrpce odaberi „Nastavi igrati“ za povratak kući. Odličje ostaje na kući i u Roadmapu (🗺️). Potrošnja uključuje kupnje i dnevnice umanjene za povrate. Na starim farmama potrošnja i omjer zarade i potrošnje prate se od nadogradnje na v55. U Postavkama otvori Playtest log za izvoz vremena i ciljeva u JSON.


- **Kretanje tipkama:** W A S D ili strelice, i ukoso s dvije tipke. Farmer staje i skreće na cijelim poljima. Tipke se mijenjaju u postavkama, a posao se i dalje pokreće klikom.
- **Kretanje:** klikni bilo gdje na mapi i farmer ode tamo najkraćim putem. Klik na zgradu ili parcelu znači „idi tamo i napravi nešto“.
- **Rad na polju traje:** farmer hoda 3 polja u sekundi (kao kupci), a svaki posao na parceli traje: sadnja, berba i čišćenje trule parcele 1,5 s, zalijevanje, gnojenje i malčiranje 1 s, punjenje kante 2 s. Za to vrijeme se sagne ili nagne kantu, a ispod njega ide traka napretka. Energija se troši kad je posao gotov; klik negdje drugdje ga prekida bez troška.
- **Povlačenje mišem:** drži lijevu tipku i povuci preko polja. Parcele na kojima odabrani alat ima posla dobiju žuti okvir, a kad pustiš tipku, farmer ih obiđe redom. Povlačenje istim alatom dok farmer radi dodaje parcele na kraj popisa.
- **Trule parcele:** „Poberi sve“ (▾ uz ruke ili tipka B) i povlačenje rukama beru zrele i usput čiste trule parcele (1,5 s i 1 ⚡ po parceli); serija trulu parcelu očisti, posadi istom vrstom i zalije. Na alatu ruku piše „zrelih: N · trulih: M“. Dron i replant.py trulež ne diraju.
- **Serija (berba → sadnja → zalijevanje):** ▾ uz ruke → „Serija: poberi, posadi, zalij“ (sve ili jedna vrsta), ili povlačenje rukama uz Shift. Farmer pobere, posadi istu vrstu (ako nje nema, onu iz vrećice; ako nema ni nje, parcela ostaje prazna) i zalije.
- **Zoom:** gumbi + / − u kutu mape, kotačić miša ili tipke + i −. Zoom je gladak i uvijek oko farmera. Odabrani zoom se pamti.
- **Sortiranje i premještanje mišem:** gumb „Sortiraj“ iznad torbe, škrinje, štanda i kombija spoji hrpe iste stvari i složi ih po količini (najviše prvo, pa abecedno), bez praznih mjesta između. Predmet se može povući mišem: na prazno mjesto, na isti predmet (spoje se, višak ostaje) ili na drugi (zamijene mjesta); povučen u drugu mrežu (npr. iz torbe u škrinju) ide točno na mjesto gdje ga pustiš, uz ista pravila kao klik (na štand i u kombi samo roba za prodaju). Ručni raspored ostaje dok opet ne sortiraš.
- **Torba i mobitel su dio igre:** ikone ispod zooma (ili tipke **T** i **M**) otvaraju ih preko mape, desno. Kad je otvorena zgrada kojoj treba torba (škrinja, štand, kokošinjac, radni stol, parkiralište), torba se sama pokaže uz nju. Esc zatvara sve. Dok je mobitel zatvoren, nove poruke nakratko iskoče u donjem lijevom kutu mape, a na ikoni mobitela piše koliko ih nisi pročitao. Nova farma počinje s otvorenim mobitelom i uputama.
- **Skupni poslovi (▾ uz alat, ili tipke B, P, Z, G):** farmer sam obiđe polje, red po red. Sadnja troši sjeme, berba na kraju kaže koliko je čega po kvaliteti, zalijevanje kad se kanta isprazni samo ode po vodu (bunar ili ribnjak) i nastavi, a gnojenje pognoji onoliko biljaka koliko ima vreća gnojiva. Posao staje kad ponestane sjemena, gnojiva, energije ili mjesta u torbi. Klik na mapu ili Esc ga prekida.
- **Alati (tipke 1–6): ✋ ruke, 🌱 sjeme, 🪣 kanta, 🧪 gnojivo, 🎣 pecaljka, 🪵 malč.** Svaki alat ima dva dijela. Klik na sam alat radi jednu po jednu biljku: ruke beru, sjeme sadi (vrsta se bira u vrećici uz alate), kanta zalijeva (piše koliko je vode u njoj), gnojivo gnoji. ▾ uz alat radi isto na svim parcelama ili samo za jednu vrstu, a dok posao traje ▾ postaje ■ za prekid. Zrelu biljku ruke beru, a i bilo koji alat je bere klikom. Pecaljka (tipka 5) se pojavi kad je izradiš, a malč (tipka 6) kad ga imaš u torbi.
- **Polje raste parcelu po parcelu (vlasnik, 19. 11.):** nova farma ima 8 otvorenih parcela uz ulaz u prvo polje, ostale su zarasle. Kupuju se na radnom stolu (kartica Polje → „Kupi parcelu“), redom od ulaza prema van: prva 10 zl, svaka sljedeća 10 % skuplja (zadnja oko 410 zl). Drugo polje se raščisti s „git clone polje“ (800 zl) i otvori isto 8 parcela, a ostale se kupuju po istoj krivulji. Farme iz ranijih verzija zadrže sve parcele.
- **Alati i materijali:** sjekira (12 zl) i čekić (8 zl) kupuju se jednom (Dostava → Alati). Sjekira je alat 7: klik na stablo u šumi daje 2 drva (jednom na dan po stablu). Kamenolom na jugu mape s čekićem daje 2 kamena po kliku, najviše 12 na dan; kamen se može i naručiti. Čavli i boja stižu samo Dostavom. Svaka gradnja treba čekić, kokošinjac i 10 čavala, a na radnom stolu se od drva, čavala i boje rade ograda i klupa.
- **Vrane i miševi:** od 4. dana neka jutra vrane kljucaju 1–3 biljke koje rastu (−1★ ako ih ne otjeraš prije 9 h), a neke noći miševi u škrinji pojedu 1–2 kg ploda. Pas tjera vrane, mačka lovi miševe.
- **Vlastiti raspored alata i tipki** (⚙ postavke → Alatna traka i tipke): ◀ ▶ pomiču alat na traci, klik na tipku pa nova tipka je promijeni (ako je zauzeta, dvije akcije se zamijene), „Vrati zadano“ vraća sve. Mijenjaju se tipke alata, skupnih poslova (P, B, Z, G), torbe, mobitela i zooma; Esc uvijek prekida i zatvara. Raspored se pamti u browseru, kao i ostale postavke. Tipke spomenute u ovom README-u i priručniku su zadane.
- **Sjeme se broji i nije besplatno.** Na početku ga nema. Izbornik sanduka za sjeme pokazuje koliko kojeg imaš. Sjeme se dobiva na tri načina:
  - **Otkrivanjem:** u ladici u kući, a na imanju rastu stara rotkvica, divlja mrkva i divlji krumpir. Svako jutro nešto novo može niknuti samo od sebe.
  - **Iz plodova** na radnom stolu: neprodani plod daje 2–10 sjemenki, nasumično. Tako jedan usjev donosi puno novih.
  - **Dostavom:** naručiš na mobitelu („Dostava“), paket od 5 sjemenki stiže sutra ujutro. Katalog se širi kako zarađuješ. Ondje se naručuje i gnojivo ★★ (6 zl za vreću od 10 doza), koje stiže u škrinju.
- **Šuma:** uz rub šume svako jutro nikne nekoliko stvari: gljive i kupine (prodaju se na štandu ili jedu), grane (drva), kamenje i ponekad odbačeni dijelovi (komad crijeva ili prskalica). Drva i kamenje su materijal za gradnju (bunar, kokošinjac, košnica). **Željezo i plastika** su materijal za strojeve (dron, pumpa, mlaznice, kanta, hladnjača): naručuju se na mobitelu (Dostava → Materijal za strojeve: 5 kom željeza 8 zl, 5 kom plastike 6 zl) ili se nađu među odbačenim dijelovima u šumi.
- **Navodnjavanje se slaže iz dijelova:** vodena pumpa (montira se na bunar klikom na bunar), crijevo (10 m po prskalici) i prskalice. Dijelovi se naručuju na mobitelu (pumpa 70 zl, crijevo 10 m 9 zl, prskalica 8 zl) ili nađu u šumi. Prskalica se postavlja na **križanje četiri parcele**, pa ne zauzima nijednu, i svako jutro u 6 h zalije četiri parcele oko tog križanja (cijelo polje = 12 prskalica). Klik na postavljenu prskalicu vraća nju i crijevo u torbu. Pumpa pogoni ograničen broj prskalica (6, nadogradnjom 12 i 24); one koje ne pogoni stoje blijede.
- **Kokošinjac:** gradi se kao bunar: na radnom stolu se skicira plan popravka, a farmer ga popravlja na licu mjesta (25 zl, 10 drva, 4 kamena). Popravljen je prazan: kokoši se naručuju na mobitelu jedna po jedna (12 zl, najviše 9). Kokoši šeću oko njega i svako jutro snesu jaje ako je u hranilici bilo hrane: kokoš pojede oko 200 g na dan, pa 1 kg ploda nahrani 5 kokoši (hranilica drži 20 kg), idealno loši (★) plodovi. Hrani se klikom na plod u torbi dok je kokošinjac otvoren, a jaja se skupe klikom na kokošinjac i prodaju na štandu (40 sr po komadu) ili pojedu (+10 ⚡ po jajetu).
- **Pecanje (idle):** pecaljka se izradi na radnom stolu (2 drva i 4 zl za najlon i udicu). Uzmi je (tipka 5) i klikni ribnjak: farmer sjedne uz vodu i peca sam cijeli dan, dok ga ne pozoveš (klik drugdje ili Esc) ili dok ne padne mrak u 22 h. Pecanje nije naporno: troši samo 1 ⚡ na sat. Ulov je nasumičan: svako jutro ribnjak ima svoju sreću za taj dan (0–5 riba), pa farmer nekad upeca nekoliko riba, a nekad nijednu. Ribe su šaran (1–3 kg, 4 zl 50 sr/kg), linjak (1–2 kg, 7 zl/kg) i rijetka štuka (2–4 kg, 9 zl/kg), nasumične kvalitete ★ do ★★★. Ulov ide u torbu i prodaje se na štandu i tržnici ili pojede. Pecanje se nastavlja i nakon ponovnog učitavanja stranice.
- **Honorarci (mobitel → UpWerk):** svako jutro stigne 1–3 ponude poput „Susjedi Mari ne radi WiFi“ ili „Web stranica za OPG Horvat“. Prihvaćeni posao farmer radi kod kuće za laptopom (1–4 sata u igri, troši energiju) i odmah je plaćen (4–28 zl). Ako ga pozoveš van, napredak ostaje.
- **Usjevi rastu po danima, ne po sekundama.** Svako jutro biljka naraste jedan dan ako je dan prije bila zalivena, a pola dana ako nije. Zemlja ostaje vlažna cijeli dan i presuši preko noći, pa je **dovoljno zaliti jednom dnevno**. Ostatak dana tab može mirno stajati sa strane. Rast se vidi ujutro.
- **Kvaliteta ploda ima pet klasa, kao na tržnici: ★ škart, ★★ II. klasa, ★★★ I. klasa, ★★★★ ekstra, ★★★★★ za sajam** (plod koji osvaja nagrade na seoskom sajmu). **Zvjezdice se zbrajaju** (Leon, 23. 12.), najmanje ★, najviše ★★★★★:
  - zaliveno svaki dan rasta: ★★ (inače ★)
  - gnojivo: ★ +1★, ★★ +2★, ★★★ +3★
  - pčele (košnica s Rojem do 5 polja): +1★
  - zrelo čeka dan ili dva: −1★, tri dana −2★, četvrto jutro istrune; vrane koje ne otjeraš do 9 h −1★
  - kartica parcele pokazuje zbroj, npr. „voda 2★ + pčele 1★ = 3★”
- **Gnojivo:** jedna vreća ima 10 doza, dosta za 10 parcela, a u torbi se broji u dozama. Gnojivo ima kvalitetu ★ do ★★★: kompost na radnom stolu pravi se od 5 kg jedne vrste ploda i iste je kvalitete kao plod (škart daje ★, II. klasa ★★, I. klasa i bolje ★★★), a kupovno gnojivo je ★★. Gnoji se tipkom 4 ili ▾ uz gnojivo (G). Prvo se troši najbolje gnojivo iz torbe, osim ako dok je gnojivo u ruci u izborniku sanduka odabereš jedno (★, ★★ ili ★★★): tada se troši samo ono, a ostalo se čuva.

- **Novac: zlatnici (zl) i srebrenjaci (sr), 1 zl = 100 sr.** U igri se umjesto „zl“ i „sr“ uz cijene crtaju pixel novčići: u panelima, na mobitelu, u priručniku, oblačiću i iznad štanda kad kupac plati. Zlatnik nosi sunce, a srebrenjak mjesec, oba s nazubljenim rubom (odabrano između 5 skica). Cijene prate stvarne tržišne cijene u Hrvatskoj: 1 zlatnik vrijedi otprilike koliko 1 € na tržnici.
- **Usjevi i cijene** (po kilogramu, za ★★):

  | Usjev | Raste | Urod po parceli | Cijena/kg | Paket sjemena (5 kom) |
  | --- | --- | --- | --- | --- |
  | Rotkvica | 1 dan | 1 kg | 3 zl 50 sr | 1 zl 50 sr |
  | Mrkva | 1 dan | 4 kg | 90 sr | 60 sr |
  | Krumpir | 2 dana | 6 kg | 1 zl | 70 sr |
  | Kupus | 2 dana | 5 kg | 1 zl 25 sr | 80 sr |
  | Blitva | 3 dana | 3 kg | 3 zl 90 sr | 1 zl 80 sr |
  | Pšenica | 3 dana | 50 kg | 20 sr | 15 sr |
  | Rajčica | 3 dana | 4 kg | 3 zl | 2 zl |
  | Kukuruz | 4 dana | 72 kg | 18 sr | 15 sr |
  | Batat | 4 dana | 4 kg | 3 zl 30 sr | 2 zl 40 sr |
  | Bundeva | 4 dana | 9 kg | 1 zl 60 sr | 1 zl |

  Pšenica se otključava na 70 zl ukupne zarade, kukuruz na 120 zl. Prodaju se izravno bez prerade. Cijene su procjene za igru. Online kupci dvostruko češće biraju pojedini usjev koji raste na farmi nego onaj koji je samo otključan.

  **Sjeme nikad nije skuplje od ploda:** paket od 5 sjemenki uvijek košta manje od 1 kg tog ploda, a jedna sjemenka najviše desetinu onoga što njezina parcela donese. Zato svaka parcela zaradi otprilike 3–4 zl na dan (★★, sjeme plaćeno), bez obzira na usjev. U Dostavi uz svako sjeme piše po čemu se plod prodaje i koliko kg daje parcela. Što parcela više vrijedi, to dulje raste. Rotkvica i mrkva posađene danas zrele su sutra ujutro, pa se od drugog dana svaki dan ima što prodati, a skuplji usjevi traže više strpljenja. Bez zalijevanja sve raste upola sporije (i rotkvici tada trebaju dva dana).

  Skuplji usjevi pojavljuju se u katalogu dostave kako ukupno zarađuješ. Igra počinje s 30 zlatnika.
- **Štand uz cestu:** stavi plodove na štand. Kupci dolaze cestom od 08 do 19 h i od usjeva uvijek uzmu najbolje što vide. Riba, med, jaja, gljive i kupine ne natječu se s usjevima po zvjezdicama, nego ih kupci biraju jednako rado (od svake vrste najbolju klasu). Kupuju 1–4 kg odjednom, a jaja dvostruko više komada. **Cijena ovisi o kvaliteti** (u odnosu na tržišnu): ★ 50 %, ★★ 130 %, ★★★ 150 %, ★★★★ 170 %, ★★★★★ 190 %. Škart kupuju samo kad na štandu nema boljeg. Plodovi se mogu i pojesti za energiju, pretvoriti u kompost ili u sjeme.
- **Tržnica u gradu:** uz cestu je privatni parking farme (plavi znak P), ujedno i put u grad. Ondje se jednom zakupi klupa na tržnici (25 zl za cijelu sezonu). Grad je cestom na sjever: farmer pješice treba 1 h, a kombi 20 min; a tržnica radi 07–13 h: kupaca je puno više nego na štandu, uzimaju po 2–6 kg i plaćaju 10 % više nego na štandu. Farmer nosi robu iz **torbe**: sa „Idi na tržnicu s torbom“ ode cestom i nestane s mape, prodaje dok ne proda sve ili dok se tržnica ne zatvori, pa se vrati (najkasnije oko 14 h). Za to vrijeme farma radi bez njega, a na papiriću sa satom piše koliko je prodao. Klik na tu oznaku (🧺 … ↩) ga vraća ranije. **Ugled na tržnici** (0–100, piše uz klupu) raste svaki put kad kupac dobije robu ★★★ ili bolju, pada od škarta (★) i svako jutro nakon dana bez prodaje na tržnici; na 100 dolazi 50 % više kupaca.
- **Planiranje web narudžbi.** Mobitel → Narudžbe i kutija na parkingu prikazuju rok u danima, rezerviranu količinu u škrinji i procijenjenu berbu uz svakodnevno zalijevanje. 📦 označava traženo sjeme i zalihe za narudžbu. Robu možeš ručno premjestiti.
- **Web shop (prodaja preko interneta):** na laptopu u kući (klik na kuću) farmer sam napravi web shop (4 h), a zatim Google Business profil (1 h), SEO (3 h) i društvene mreže (2 h). To je rad kao honorarac, ali bez plaće: troši vrijeme i energiju, a svaki kanal donosi više online narudžbi (web shop sam otprilike 3 narudžbe u 5 dana, sva četiri oko dvije na dan, najviše 5 otvorenih). Narudžba traži plod iz kataloga (ili jaja i med, kad ih imaš) u nekoj klasi, ima rok od 2–4 dana i plaća vrijednost robe u paketu po cijeni na štandu plus 30 % (bolja klasa od tražene po svojoj cijeni). Pakira se iz torbe u **kutiju za pakete** na parkingu (1 ⚡), a farmer pakete nosi na **poštu u grad** (pješice 1 h, pošta radi do 17 h) ili ih ponese kad ide na tržnicu. Plaća se na pošti. Što se ne pošalje na vrijeme propadne, a spakirani paket se vrati u škrinju. Kod kutije za pakete može se zaposliti **pakerica Kata**: svako jutro u 6 h spakira nove narudžbe iz škrinje (najslabiju dovoljno dobru robu) za 8 zl, samo na dane kad nešto spakira, a za punjenje štanda dobiva još 5 zl na dan kad nešto donese.
- **Kombi i zaposlenik:** na parkingu se kupi rabljeni kombi (1100 zl) i zaposli vozač Joža. Robu utovariš u kombi (klik na plod u torbi dok je parkiralište otvoreno, 12 mjesta). Joža svako jutro u 6 h sam odveze sve što je u kombiju na tržnicu (vožnja traje 20 min, triput brže nego pješice) i vrati se oko 13:20 s novcem. Dnevnica je 25 zl i plaća se samo na dane kad vozi: prazan kombi ostaje doma i ništa ne košta. Kombi se može poslati i tijekom dana („Pošalji sad“), ako stigne prije zatvaranja; zbog kraće vožnje može krenuti i do 12:40, kad je pješice već prekasno. Neprodano ostaje u kombiju i ide opet sutra. **Joža vozi i pakete:** kad krene, uzme sve spakirane pakete iz kutije i prvo ih preda na pošti (tržnica se ionako otvara tek u 7 h), za 5 zl povrh dnevnice. Ako u kombiju nema robe, vozi samo pakete na poštu, za tih 5 zl. Na tržnici se jaja broje u komadima, odvojeno od kilograma („prodano 12 kg i 10 jaja“).
- **Kuća:** spavanje (od 18 h) završava dan, vraća svu energiju i **sprema igru**. Ranije se ne može, inače bi se spavanjem preskakali dani rasta. Kava (1 zl 50 sr) daje 35 energije i još 2 po razini obnove. Tko ostane budan do 02 h, zaspi na nogama i budi se s pola energije.
- **Energija:** svaki posao troši energiju (sadnja 2, zalijevanje, gnojenje i berba po 1). Hodanje je besplatno.
- **Voda:** na početku samo **ribnjak** puni kantu (12 zalijevanja; velika kanta 30, nadogradnjama 50 i 80). **Bunara nema:** kod kuće je gradilište. Na radnom stolu se skicira plan, a onda farmer ode na gradilište i zida (nekoliko sekundi, 150 zl, 12 kamena, 6 drva i 30 energije; plaća se tek kad je gotovo, a ako farmer ode, zidanje stane). Kad je sazidan, voda je blizu polja i postaje izvor za **navodnjavanje** (vidi gore). Nadogradnja bunara **Slavina uz polje** (60 zl, 3 željeza, 2 plastike) stavi slavinu na južnu ogradu prvog polja: kanta se puni ondje, i kod skupnog zalijevanja.
- **Bilješke na karti** prikazuju do tri najnovije obavijesti. Dok je otvoren prozor sajma, bilješke i oblačić su skriveni. Nakon povratka pročitaj obavijesti na mobitelu.
- **Paneli zgrada i torba** pomiču se zasebno. Naslov i gumb za zatvaranje ostaju pri vrhu. [Primjeri prikaza](docs/panels/).
- **Škrinja** (24 mjesta) za višak. Torba ima samo 8 mjesta. Plodovi u škrinji polako gube kvalitetu (svako jutro 40 % šanse da hrpa padne za klasu); **hladnjača** s radnog stola (350 zl, 6 željeza, 4 plastike) to zaustavlja i škrinja postane plava. Police u hladnjači (nadogradnja) daju 36 pa 48 mjesta.
- **Kiša i prognoza:** otprilike svaki peti dan pada kiša i ujutro zalije sve posađeno (i ono što se posadi tog dana), kao ručno zalijevanje. Po kiši dolazi manje kupaca. Prognoza za sutra stiže svako jutro na mobitel i piše na papiriću sa satom (☀️/🌧️). Uz sat je i dan u tjednu.
- **Malč:** malčirana zemlja ostaje vlažna dva dana, pa je dovoljno zalijevati svaki drugi dan. Radi se na radnom stolu (2 drva → 10 doza) ili naručuje (3 zl za 10 doza); stavlja se alatom 6 ili ▾ na sve parcele i ostaje do berbe. Nadogradnje: **Drobilica** (2 drva → 20 doza) i **Kora** (zemlja vlažna 3 dana; vrijedi za parcele malčirane nakon nadogradnje).
- **Narudžbe kupaca:** tek nakon izrade plakata kupac se može javiti ujutro („8 kg mrkve ★★ ili bolje do petka“), odjednom jedna uz plakat, dvije uz letke i tri od oglasa u novinama nadalje. Na starim farmama otvorene narudžbe ostaju do roka. Predaju se na štandu iz torbe; kupac plaća predanu robu po cijeni na štandu plus 5 % (bolja klasa od tražene po svojoj cijeni); ako se ne predaju do roka, propadnu. Popis je i na mobitelu (Narudžbe).
- **Filtri u Dostavi:** gumbi na vrhu kataloga pokažu samo sjeme, vrt, alate, materijal, vodu, životinje, uređenje ili otkup.
- **Otkup:** na mobitelu (Dostava → Otkup) se višak dijelova, gnojiva, malča i ukrasa prodaje za pola cijene, prvo iz škrinje pa iz torbe.
- **Pčele i med:** košnica s radnog stola (10 zl, 6 drva) postavi se na travu (najviše 5, zajedno s onima u torbi i škrinji; višak se u Otkupu prodaje za 5 zl, a tri dobro postavljene košnice dosežu sve parcele). Svaki drugi dan napuni 1 kg meda (najviše 6 kg), koji se klikom skupi **u tegle** (Dostava → Tegle za med, 10 kom za 3 zl; jedna tegla po kilogramu, bez tegli med ostaje u košnici) i prodaje po 12 zl/kg ili pojede. Nadogradnje (vrijede za sve košnice): **Nastavak** (10 kg), **Matica** (med svaki dan) i **Roj** (pčele oprašuju parcele do 5 polja od košnice: +1★).
- **Uređenje farme:** na mobitelu (Dostava → Uređenje) se naručuju kamena staza, ograda, cvjetna gredica, klupa, vrtni patuljak i lampion (noću svijetli). Iz torbe se postave na travu („Postavi na travu“, pa klik, više komada zaredom), a uklanjaju se gumbom „Ukloni košnicu ili ukras“. Ograda, klupa i košnica zaprečuju prolaz, ali igra ne dopušta da zatvore put do kuće, polja, zgrada ili ceste.
- **Ljubimac:** pas Šarko ili mačka Maca iz skloništa (5 zl, Dostava → Životinje) prati farmera i sjedne kad stane; klik na ljubimca je maženje, a jednom na dan daje +5 ⚡. Ime mu biraš sam (Dostava → Životinje → „Promijeni ime“).
- **[Dresura psa](docs/dog/)** je u Dostavi pod Ljubimac. Jednom na dan pomazi psa i daj mu jaje ili 1 kg usjeva ★ jednim klikom. Nakon tri vježbe ujutro donosi do dva komada drva ili kamena u škrinju. Nakon šest vježbi može donijeti do tri komada ili povremeno gljivu. Uzima jedan stvarni nalaz s ruba šume ako ima mjesta u škrinji. Ime i napredak ostaju spremljeni.
- **Obavijesti:** na mobitel (i u kut mape) stiže samo ono što traži igrača: dronu fali sjeme ili gnojivo, škrinja je puna, štand je prazan, gladne kokoši, trulež, prazan spremnik gnojiva, narudžbe kupaca i jutarnji izvještaj. Ponavljajuća upozorenja stižu jednom na dan. Sitnice (kupac na štandu, berba drona, jaja, dostava, kombi) pišu se kratko na mapi, iznad štanda, drona, kokošinjca, škrinje ili parkinga, i nestanu za 5 s.
- **Obavijesti u browseru** (⚙ postavke): kad igra nije u fokusu, browser javi da je nešto sazrelo, da je štand prazan, da se kombi vratio ili da je stigla narudžba kupca.
- **[Radni stol](docs/workbench/)** otvara nacrte preko mape. Ladice idu po dijelovima farme (polje, voda, životinje…) i drže izum zajedno s nadogradnjama. Broj kaže koliko toga sada možeš izraditi. Odaberi ladicu, potraži nacrt po imenu ili uključi „Samo dostupno“. Poredaj nacrte po napretku, cijeni ili mogućnosti izrade. Odaberi pločicu za troškove i gumb za izradu. Klikni **Prati** za prikaz potrebnih količina u torbi. Drugi nacrt zamjenjuje prvi, a nakon izrade ili gradnje praćenje prestaje. Pod „Gdje naći“ vidiš kako nabaviti materijale i alate koji ti nedostaju. Skica zgrade je besplatna, a prikazana cijena vrijedi za gradnju. Torbu otvori na vrhu, a Esc zatvara stol. Preglednik pamti ladicu i sortiranje.

  | Izum | Što radi |
  | --- | --- |
  | Sjeme iz plodova | 1 plod → 2–10 sjemenki |
  | Kompost | 5 kg ploda → vreća gnojiva (10 doza) iste kvalitete, najviše ★★★ |
  | Plan popravka kokošinjca | skica; kokošinjac popravlja farmer na licu mjesta |
  | Plan bunara | skica; bunar zida farmer na gradilištu |
  | Navodnjavanje (kad je bunar sazidan) | nadogradnje **Pumpa** (6 → 12 → 24 prskalice; 120 zl + 4 željeza, 300 zl + 8 željeza) i **Mlaznice** (voda vrijedi 50 % → 80 % → 100 % ručnog zalijevanja → fertigacija; 80 zl + 2 plastike, 200 + 4, 400 + 8). Fertigacija: klikom na pumpu farmer ulije gnojivo iz torbe u spremnik kraj nje (60 doza), a prskalice svako jutro pognoje sve što raste i nije pognojeno, prvo najboljim |
  | Bunar (kad je sazidan) | nadogradnja **Slavina uz polje** (60 zl + 3 željeza, 2 plastike): kanta se puni na ogradi polja |
  | Kokošinjac (kad je popravljen) | **Prostor** 9 → 12 → 15 kokoši (40 zl + 6 drva, 2 kamena; 80 zl + 10 drva, 4 kamena), **Hranilica** 20 → 40 → 60 kg (30 zl + 4 drva; 60 zl + 3 željeza), **Inkubator** (90 zl + 2 željeza, 3 plastike): jaje iz kokošinjca grije se 3 jutra i izleže se nova kokoš, dok ima mjesta |
  | Polje | **Staklenik** (350 zl + 10 drva, 12 plastike): sve na poljima dozrijeva dan brže, najmanje 1 dan |
  | Pecaljka (2 drva, 4 zl) | peti alat: pecanje na ribnjaku. **Štap** 30 → 50 → 70 % ulova ★★★ (40 zl + 3 drva; 120 zl + 2 željeza, 2 plastike), **Mamac** riba grize 30 % pa 50 % brže (25 zl, 70 zl), **Mreža za ribu** do 7 riba na dan umjesto 5 (100 zl + 4 plastike) |
  | Malč (2 drva) | vreća malča, 10 doza; **Drobilica** 20 doza (60 zl + 3 željeza), **Kora** 3 dana vlage (50 zl + 4 drva) |
  | Košnica (10 zl, 6 drva) | med svaki drugi dan; **Nastavak** 10 kg (30 zl + 4 drva), **Matica** med svaki dan (60 zl), **Roj** oprašivanje (80 zl) |
  | Hladnjača (350 zl, 6 željeza, 4 plastike) | plodovi u škrinji ne gube kvalitetu; **Police** 36 → 48 mjesta (120 zl + 4 željeza, 2 plastike; 250 zl + 6 željeza, 4 plastike) |
  | Velika kanta (15 zl) | 30 zalijevanja umjesto 12; nadogradnje 50 (40 zl + 2 željeza) i 80 (90 zl + 4 željeza) |
  | `harvest-drone` (1300 zl, 3 željeza, 3 plastike) | sam bere zrele usjeve, nosi ih u košari i istovari u škrinju. **Kamera** određuje do koje kvalitete bere: ★★ → ★★★ → ★★★★ → ★★★★★ (250 zl + 3 plastike, 500 + 6, 900 + 10); bolje plodove ostavlja farmeru i ujutro javi koliko ih je ostavio. **Motori**: 6 → 9 → 12 polja/s i kraći predah (150 zl + 3 željeza, 350 + 6). **Košara**: 1 → 3 → 6 parcela po letu prije povratka do škrinje (200 zl + 4 drva, 400 + 8) |
  | `replant.py` (150 zl) | dron nakon berbe ponovno posadi isto, ako ima sjemena; v2 (120 zl) i zalije, v3 (250 zl) i pognoji gnojivom iz škrinje. Ponovna sadnja se isključuje klikom na drona dok stoji na krovu ili na kartici replant.py; dron tada samo bere |
  | `plan-sadnje.py` (300 zl, treba `replant.py`) | na laptopu u kući crtaš koje sjeme dron sadi na koju parcelu, ili „Ne sadi“; dron sadi i prazne parcele iz plana. Prekidač pali i gasi plan |
  | Reklame i plakati (20 zl) | plakat uz cestu omogućuje telefonske narudžbe i donosi +10 % kupaca na štandu; nadogradnje letci, oglas u novinama, reklama na radiju i jumbo plakat, svaka još +10 % (40, 80, 150, 250 zl), ukupno +50 %. Stara SEO ploča (+60 %) postala je jumbo plakat |
  | `git clone polje` (800 zl) | otključava drugo, zaraslo polje (još 48 parcela) |

  Izrađeni izum ostaje na radnom stolu kao kartica s nadogradnjama (bunar, kokošinjac i polje imaju svoje kartice, a malč i košnica nadogradnje na kartici recepta): razina, što donosi sljedeća i gumb „Nadogradi“ s cijenom i materijalom. Na početku strojevi zaostaju za rukama (prskalica 50 % ručnog zalijevanja, dron do ★★), a nadogradnjama se penju do ★★★★★. Tako je potpuno automatska farma cilj za kasnu igru, a ne poklon na početku.
- **Farmer govori u oblačiću:** kad nešto ne može (nema sjemena, kanta je prazna, nema snage) ili pronađe i ubere nešto, to kaže iznad glave.
- **Mobitel** ima Obavijesti, Poruke, Dostavu, Roadmap, Poslove i Priručnik.
- **📖 Priručnik (mobitel → Priručnik):** kako se što radi i pravi. Teme su složene u skupine (Početak, Polje, Šuma i životinje, Prodaja i posao, Izrada i gradnja, Torba i zalihe, Igra i postavke), a svaka se otvara na svojoj stranici s kratkim tekstom, koracima i tablicama. Strelica ili Esc vraća na popis. Tražilica nalazi temu po bilo kojoj riječi, bez obzira na č/ć/š/ž, i pokazuje redak u kojem je riječ. Brojke se čitaju iz `data.js`.
- **Dostava:** radi kao web shop: svaki artikl ima cijenu (sitno, samo zlatnici i srebrenjaci) i brojač „− broj +“. Broj je koliko paketa stiže sutra; + naruči još jedan, − ga otkaže uz povrat novca u cijelosti. Traka na vrhu („📦 Sutra stiže 3 stavke · …“) je uvijek jedan red, pa se popis pri naručivanju ne pomiče i red koji gledaš ostaje na mjestu. Vodena pumpa se ne može naručiti dvaput: bunar treba samo jednu, pa je + zaključan kad je pumpa naručena, u torbi ili škrinji, ili već na bunaru.
- **Gradnja (bunar, kokošinjac):** cijena piše na kartici plana, a nakon skiciranja radni stol pokazuje popis s kvačicama (novac, drva, kamen, snaga): što imaš, a što još fali. Ako farmer pokuša graditi bez svega, kaže točno što mu fali.
- **Prebacivanje:** kad je otvorena škrinja, štand, kokošinjac ili kombi na parkingu, uz torbu biraš koliko jedan klik prebacuje: po 1, po 5 ili sve.
- **Hrvatski i engleski:** igra prvi put odabere jezik prema pregledniku (hr, bs, sr → hrvatski, ostali → engleski). Mijenja se gumbom gore lijevo na početnom izborniku ili u ⚙ postavkama. Farma ostaje ista.
- **⚙ Postavke:** „Vrijeme teče i kad igra nije na ekranu“ (zadano isključeno) i brisanje farme.
- **Uz posao:** naslov taba pokazuje koliko je usjeva zrelo (`🌾 3 za berbu`). Dok je tab skriven, vrijeme stoji, pa ništa ne istrune dok si na sastanku. Igra se tiho sprema i kad zatvoriš tab, pa ne gubiš napredak ni bez spavanja.

## Kako je napravljeno

- **Čisti HTML, CSS i JavaScript (ES moduli)**, bez frameworka, build koraka i ovisnosti.
- **Sva pravila su u `src/sim.js`** kao čiste funkcije nad jednim objektom stanja, bez DOM-a: kretanje, rast, kvaliteta, kupci, dron, spavanje. Zato se testiraju izravno iz Nodea (`node --test`), a browser samo crta i prosljeđuje klikove.
- **Mapa (48×32 polja) se gradi u kodu** (`src/world.js`) od pravokutnika i deterministički raspoređenog drveća. Svaki put ista, a lako se mijenja.
- **Traženje puta:** Dijkstra po mreži. Farmer ide najkraćim putem, a kupci preferiraju cestu i stazu i ne gaze po poljima.
- **Pixel art se generira u kodu, piksel po piksel** (`src/pixel.js` + `src/art.js`), bez ijedne slike. Polje je 32×32 piksela, likovi 24×32, kuća 208×192. Za izgled se brinu:
  - sjenčanje kao da svjetlo pada odozgo lijevo, pa svaki oblik ima volumen
  - ditherani prijelazi između tonova
  - obrisi u tamnijoj nijansi susjedne boje umjesto crne linije
  - noise za travu, zemlju, koru i crijep

  Teren (organski rubovi staza, obala ribnjaka, trska, cvijeće) iscrta se jednom u veliki pozadinski canvas. Drveće, zgrade, ograde i likovi crtaju se po dubini, pa farmer može stati iza drveta.
- **Atmosfera:** dim iz dimnjaka, svjetlucanje vode, prskanje prskalice, a noću zaseban sloj svjetla: prozori i lampioni bacaju toplu svjetlost, uz krijesnice.
- Grafika se skalira samo cijelim brojevima piksela (ovisno o ekranu), pa pikseli ostaju oštri.
- **Ljestvica cijena (pravilo vlasnika):** štand je najjeftiniji jer nema dodatnih troškova; svaki kanal s troškom plaća više: narudžba na štandu +5 %, tržnica +10 % (na punom tržnom danu otprilike Jožina dnevnica), online +30 % (pakiranje, pošta). Dostava paketa košta samo Jožinu dnevnicu; kupac plaća samo online cijenu, poštarina se ne računa. Narudžbe plaćaju predanu robu, svaku klasu po njezinoj cijeni. Postoci su u `src/data.js` (`REQUESTS.bonus`, `MARKET.markup`, `ONLINE.markup`).
- **Grad je izvan mape:** farmer i kombi odlaze cestom na sjever i nestaju s ruba mape, a prodaja na tržnici se simulira u `src/sim.js` (isti kupci kao na štandu, samo češće i veće količine). Tako nije trebalo graditi drugu scenu, a putovanje se ipak vidi: farmer hoda cestom, kombi izlazi s parkinga, vozi se i vraća (pixel art iz tri kuta: sa strane, straga i sprijeda).
- **Ručni rad je namjerno spor (odluka vlasnika):** radnje traju kao u igrama tog žanra, a farmer hoda brzinom kupaca. Serija na polju od 48 parcela traje oko 7 sati u igri, pa se rastom farme isplate dron, replant.py i prskalice; ručni rad ostaje put do najbolje kvalitete. Tehnički, dolazak na parcelu ne izvršava posao odmah nego postavlja `farmer.busy = { what: 'work' }`, a kad istekne, izvrši se isti kod kao prije; povlačenje i serija samo pune postojeći red skupnih poslova.
- **Vrijeme:** 1 sekunda = 2 minute u igri, pa dan od 06 do 02 h traje 10 minuta. Usjevi rastu jednom dnevno, u jutarnjem koraku simulacije (`newDay` u `src/sim.js`). Noć je tamni sloj preko mape, a prozori kuće svijetle.
- **Novac** se u stanju igre čuva u srebrenjacima (cijeli brojevi), da nema grešaka zaokruživanja. Cijene se u `src/data.js` pišu u zlatnicima.
- **Spremanje:** `localStorage`. Farme iz starijih verzija prenose se automatski: stare kovanice se pretvaraju u nove (1 stara kovanica = 40 sr), a v2 farme zadrže bunar i dobiju 10 sjemenki rotkvice. Spavanje sprema „službeno“, uz to se tiho sprema svakih 30 s i pri zatvaranju taba. Ako je farmer ili kombi u gradu kad se tab zatvori, putovanje se nastavlja nakon učitavanja. Učitani podaci se provjeravaju polje po polje, a pokvaren ili stari zapis znači novu farmu umjesto rušenja.
- **Nadogradnje izuma** su jedna tablica `UPGRADES` u `src/data.js` (polje `of` kaže čija je linija: izum, zgrada `well`/`coop`, `field` ili recept koji se radi više puta, `mulch`/`hive`): svaka linija (kamera drona, pumpa, mlaznice…) ima vrijednosti po razinama i cijenu svakog koraka, a radni stol iz nje sam crta kartice. Novi izum s nadogradnjama dobiva ih dodavanjem retka, bez novog koda u sučelju. Doseg prskalice više se ne nadograđuje (12 prskalica pokrije polje već na prvoj razini, pa razine nisu imale smisla); umjesto toga pumpa ograničava broj prskalica, a mlaznice kvalitetu vode.
- **Odluke od 19. 11. (vlasnik je rekao da odlučim sam, a pitanja ostavim za kraj):** Jožin dodatak za poštu je 10 zl (trećina dnevnice, jer je pošta usput i traje kraće od tržnice), a ako nema robe za tržnicu, vozi samo pakete za tih 10 zl; pakerica Kata dobiva 15 zl na dan kad pakira (vlasnik: 6 zl je bilo premalo; 23. 12. smanjeno na 8 zl), pakira samo iz škrinje (ne iz torbe, koju farmer nosi sa sobom) i radi ujutro prije Jožinog polaska. Vlastite tipke i raspored alata su postavka browsera (kao „vrijeme teče i kad igra nije na ekranu“), ne dio spremljene farme. Ime ljubimca se mijenja kroz prozorčić browsera (`prompt`), jer bi polje za upis na mobitelu gubilo upisano svaki put kad se mobitel iscrta iznova. „Skice“ na radnom stolu su sličice 16×16 piksela u stilu ostale grafike. Kasnije istog dana (vlasnik je odgovorio na pitanja): parcele se otvaraju od ulaza u polje jer tamo farmer ulazi, a kupuju se na radnom stolu (ne klikom na mapi) da se novac ne potroši slučajnim klikom; prva kupljena parcela je 10 zl. Ugled raste po kupcu, ne po danu, pa ga više prodane dobre robe brže diže. Vrane i miševi počinju 4. dana da ne smetaju na početku; vrane samo smanje kvalitetu, ne uniše biljku. Sječa i kamenolom su radnje kao rad na polju (traka napretka, energija na kraju); stablo ne nestaje s mape nego daje drva jednom na dan.
- Kad se ploča ili popis iscrta iznova (npr. jer se promijenio novac), popisi koji se pomiču zadrže položaj, pa radni stol i Dostava ne skaču na vrh.
- Žanr je inspiriran igrama poput Graveyard Keepera (farmer, poslovi, kuća, prodaja), ali grafika, likovi i svijet su originalni.
- U konzoli browsera `devFarm.state` pokazuje cijelo stanje igre, a `devFarm.skip(30)` premota 30 sekundi (1 sat u igri) s porukama, za debugiranje.

## Struktura

```
.
├── index.html        # stranica: HUD, mapa s gumbima i pločama (zgrada, torba, mobitel), alati
├── style.css         # tamna "IDE" tema
├── server.js         # mali statički server za npm start
├── package.json
├── src/
│   ├── data.js       # brojke: usjevi, cijene, vremena, recepti
│   ├── world.js      # mapa, zgrade, gdje se stoji da se nešto koristi
│   ├── path.js       # traženje puta (Dijkstra)
│   ├── sim.js        # pravila igre (čista logika)
│   ├── save.js       # spremanje i provjera učitanog
│   ├── pixel.js      # alat za pixel art: oblici, svjetlo, dithering, obrisi
│   ├── art.js        # sva grafika: teren, zgrade, likovi, usjevi, ikone
│   ├── render.js     # kamera, svijet, likovi, noć, efekti
│   ├── ui.js         # HUD, alati, torba, paneli, mobitel
│   ├── guide.js      # priručnik na mobitelu (teme s brojkama iz data.js, tražilica)
│   ├── i18n.js       # jezik igre: tr`…`, množina, izbor jezika
│   ├── en.js         # engleski tekstovi
│   ├── keys.js       # vlastiti raspored alata i tipki (čista logika)
│   └── main.js       # petlja, klikovi, tipke, poruke
└── tests/
    ├── sim.test.js
    ├── keys.test.js
    ├── guide.test.js
    └── i18n.test.js
```

## Moguća poboljšanja

- Ravnoteža brojki nakon pravog igranja: cijene, trajanje dana i potrošnja energije su procjene.
- Unutrašnjost kuće kao zasebna scena (kuhinja, krevet, nadogradnje kuće).
- Grad kao vlastita scena po kojoj se hoda (tržnica, trgovina, drugi prodavači).
- Godišnja doba (kiša i prognoza već postoje).
- Reputacija štanda (narudžbe kupaca već postoje).
- Upravljanje tipkovnicom (WASD) uz klikove.

## Simulacija ekonomije

Za [deset profila do sajma](docs/playtests/2026-12-17.md) pokreni `node tools/playtests.js`. Ispisuje tablice za 40 igara s dva početna stanja, sa psom i bez njega.

Za [usporedbu odluka o Markovoj ponudi](docs/story/balance.md) pokreni `node tools/story-balance.js`. Izvještaj se ispisuje u terminalu. Provjerava se pomak svih pet sprintova u odnosu na igru bez odgovora.

Pri izradi farmera odaberi Lagano (50 zl), Srednje (30 zl) ili Teško (20 zl). Stare farme i cijene u ovom vodiču odgovaraju razini Srednje. U postavkama možeš trajno prijeći na lakšu razinu bez promjene salda. Cijene, utrošak energije, štetočine, kvarenje i pragovi medalja ovise o razini. Dan i rast usjeva traju jednako, a sajam je uvijek 60. dana.

Bot uspoređuje saldo istog seeda sa i bez dodatne potrošnje. Za iduću fazu čuva 1,5 puta njezin trošak iz kontrolne simulacije. Pokreni `npm run balance` za [sve tri težine](docs/balance/2026-12-16-obnova-tezine.md) ili `npm run balance -- --difficulty teško` za jednu (lagano, srednje, teško). Node pokreće tri strategije za seedove 7, 42 i 101 te zapisuje izvještaj s datumom i oznakom težine u `docs/balance/`.

[Usporedba triju strategija](docs/balance/2026-12-16.md) prati saldo, udio neiskorištenog novca i prosječan dnevni prihod po fazi. Strategija `roadmap` ulaže u svih pet sprintova. Za Betu otvori 17 parcela, za Scale pošalji 8 paketa, a za zadnji sprint zaradi ukupno 6000 zl. Sajam se održava neovisno o ispunjenju tih ciljeva.

[Prvi izvještaj](docs/balance/2026-12-15.md) sadrži dane dovršetka ciljeva, dnevna stanja i prihode i rashode po ciljanim fazama. Bot slijedi pravila igre za kretanje i rad, a odluke u izbornicima donosi odmah. Simulacija ne mjeri stvarno vrijeme razmišljanja igrača.

**Joža i Kata.** Nakon pakiranja Joža u 6 h utovari najbolju slobodnu robu iz škrinje. Zaposlena Kata sama puni štand čim se oslobodi mjesto (bez prekidača). Oboje mjesta dijele između usjeva i ostale robe (riba, med, jaja, šumski plodovi). Kata ide do škrinje i nosi robu natrag do pulta. Dodatnu dnevnicu plaćaš samo jednom na dan kad prenese robu. Rezervacije ostaju u škrinji.

**Ruksak.** Radni stol → Kuća i zalihe → Ruksak proširuje torbu s 8 na 12 pa 16 mjesta bez premještanja sadržaja.

**Pseća kućica.** U Dostavi pod Kuća kupi kućicu za 220 zl. Ujutro se pojavi lijevo, s imenom udomljenog psa. Od 19 h pas ondje spava. Obje kućice ulaze u postojeći limit od tri boda.

**Mobitel.** Tipka M otvara Danas i osam aplikacija. Narudžbe spajaju štand i web po roku i klasi. Gotovo čuva današnje i jučerašnje ishode. Honorarci su u UpWerku. Strelica, Esc ili Backspace vraćaju na početni ekran.

**Stočna hrana.** Stočari traže pšenicu ili kukuruz čim ih imaš na farmi. Plakat nije potreban. Primaju sve klase po cijeni na štandu. Kata predaje iz škrinje, a ti iz torbe.
