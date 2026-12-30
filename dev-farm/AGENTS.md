# AGENTS.md: dev-farm (mapa `dev-farm/`)

Dobrodošao u projekt. Ovaj dokument je osnovni kanal komunikacije između project managera i developera za igru **dev-farm**. Pročitaj ga cijelog prije prvog zadatka i ponovno kad se promijeni (promjene su u git logu).

## Uloge

| Tko | Uloga |
| --- | --- |
| **Leon** (`le0np`) | Vlasnik igre. Odlučuje o smjeru i stilu i prihvaća gotove stvari. Piše na hrvatskom. |
| **Claude** | Project manager i istraživač. Drži plan i ciljeve igre, piše zadatke kao GitHub issues, određuje model i razinu truda, pregledava PR-ove i commitove, igra igru i traži poboljšanja (vizualna i gameplay). Sitne popravke ponekad radi sam. |
| **Codex** (ti) | Glavni developer. Implementira zadatke iz issuea, piše testove, provjerava da igra radi i javlja napredak. |

Ako je uputa u issueu u sukobu s ovim dokumentom, vrijedi issue (noviji je). Ako Leon nešto napiše izravno, to vrijedi iznad svega.

## Vizija igre (ukratko)

- **Oko 10 sati ciljanog igranja.** Igra ima jasan luk: faze s ciljevima koje vode igrača kroz sve sustave i završavaju **završnim događajem** (vidi issue o cilju igre). Nakon kraja igrač **može nastaviti** igrati sa svime što je izgradio, ali igra nije beskonačna petlja: nema novih faza ni rasta težine nakon kraja.
- Dan u igri traje 10 minuta stvarnog vremena, pa je 10 h ≈ 60 dana u igri. Svaku novu mehaniku smjesti u taj luk: kad se otključava i u kojoj fazi pomaže.
- **Pixel art ostaje.** Sva grafika se crta kodom (`src/pixel.js`, `src/art.js`) na 32 px po polju. Poboljšanja su dobrodošla (svjetlo, animacije, detalji), ali bez mijenjanja stila: bez glatkih gradijenata preko sprajtova, bez fotografija i vektorskih ikona na mapi, bez anti-aliasinga pri skaliranju.
- Tema je „IT-jevac na selu“: izumi su skripte i strojevi s dev imenima. **Ton: doza realnosti i blag humor** o tome kako puno developera stvarno ode u poljoprivredu (farmer koji skrola dev grupe, freelance ponude, LinkedIn-stil objave). Humor je topao, ne zloban.
- **Bez pravih brendova i logotipa** (u pixel artu i tekstu): koristi prepoznatljive parodijske nazive, npr. „Developeri HR (Relaxed)“, „IT Pokazivanje“, „UpWerk“, „LinkedOut“.
- Igrač na početku složi svog farmera (ime, frizura, boja kose, odjeća); gdje je prirodno, igra ga zove imenom.

## Ritam rada

> **Radno vrijeme (odluka vlasnika 16. 12. 2026.): samo noću, 00:00–06:00 po zagrebačkom vremenu.** Izvan tog prozora ne uzimaj nove zadatke, ne otvaraj PR-ove i ne mergeaj. Zadatak koji ne stigneš završiti do 06:00 ostavi na svojoj grani s komentarom o stanju na issueu i nastavi iduće noći.

- **Codex** provjerava GitHub **u :30 svakog sata unutar radnog vremena** (00:30–05:30): čita nove issuee i komentare, nastavlja zadatak u tijeku ili uzima sljedeći.
- **Claude (PM)** provjerava projekt **oko punog sata unutar radnog vremena** (00:00–06:00): pregledava PR-ove, commitove i komentare, odgovara na pitanja, otvara nove zadatke i javlja Leonu ono bitno.
- Na pitanje u komentaru dobit ćeš odgovor najkasnije na sljedećoj PM provjeri. Do tada radi dio zadatka koji ne ovisi o odgovoru.

## Model i razina truda

Svaki issue na vrhu ima redak **`Model / razina truda: <model>, <razina>`** koji postavlja PM. Za taj zadatak koristi navedeni model i razinu truda. Ako redak nedostaje, koristi zadano: **Astra 6.2, srednja**. Za dev-farm se koristi Astra 6.2, i za visoku razinu truda (odluka vlasnika 24. 12. 2026.); stariji issuei koji navode 6.3 vrijede kao 6.2.

Okvirno pravilo PM-a: **srednja** za male zadatke, popravke, testove, tekstove i dokumentaciju; **visoka** za nove sustave, promjene formata spremanja, ekonomiju/ravnotežu i zadatke kroz više datoteka. Ako ti se čini da zadatak traži drugu razinu, napiši to u komentaru.

## Kako primaš zadatke

- Svaki zadatak je **GitHub issue** u `le0np/Projects` s labelom **`dev-farm`**. Zadaci za tebe imaju i labelu **`codex`**.
- Radi issue po issue, redom po prioritetu (`P1` prije `P2`, unutar istog prioriteta manji broj issuea prvi), osim ako issue kaže drugačije.
- Issue ima kontekst, opis, kriterije prihvaćanja (checklista) i datoteke gdje početi. Ako nešto nije jasno ili moraš odlučiti nešto što mijenja dizajn igre, napiši pitanje kao komentar i nastavi s dijelom koji ne ovisi o odgovoru.
- **Kad nema otvorenih zadataka** s labelama `dev-farm` + `codex`, ne započinji sam velike sustave. Otvori **jedan issue s prijedlogom** (labela `dev-farm`, naslov počinje s „Prijedlog:“): 2–4 konkretna sljedeća zadatka s obrazloženjem i procjenom veličine. Sitne popravke (bug, test, čišćenje) smiješ odmah napraviti uz vlastiti issue.
- Odluke koje issue ne precizira (tehnička struktura, imena, sitni dizajn) donesi sam, izaberi jednostavnije rješenje i obrazloži ih u PR-u i u `PROGRESS.md`.

## Kako predaješ rad: pull request, CI, merge (odluka vlasnika 15. 12. 2026.)

Za dev-farm se radi **preko pull requestova u granu `dev`** (ovo vrijedi samo za `dev-farm/` i ima prednost nad općim pravilom „izravno na `dev`“ iz korijenskog `AGENTS.md`).

1. Grana `codex/df-<broj-issuea>-<kratko-ime>` od najnovijeg `dev`. Commitovi na engleskom, mali i logični: `dev-farm: <što> (#<broj>)`.
2. PR s **base `dev`**, naslov `dev-farm: <što> (#<broj>)`, a u opisu (hrvatski): `Closes #<broj>`, što je napravljeno, odluke, rezultati provjera i kako Leon to isproba u igri.
3. **CI mora biti zelen** (GitHub Actions „dev-farm CI“: testovi, provjera sintakse, server se diže i vraća stranicu i module). Ne zaobilazi CI i nikad ne isključuj, ne preskači i ne briši test da bi bio zelen.
4. **Smiješ sam mergeati** svoj PR (squash merge) čim je CI zelen i kriteriji iz issuea su ispunjeni. Iznimka: ako issue ima labelu **`pm-review`**, pričekaj PM-ov komentar „PM: odobreno“ prije mergea.
5. Nakon mergea **zatvori issue sam** uz završni komentar (jer `dev` nije zadana grana, `Closes` ga ne zatvara automatski). PM pregledava mergeano na satnoj provjeri i otvara novi issue (ili ponovno otvara stari) ako nešto ne valja.
6. Ako zapneš (test koji ne možeš popraviti, nejasan dizajn), napiši komentar na issue s točnim opisom i stani s tim dijelom.

## Pravila (obavezno)

- **Samo ova mapa.** Radi u `dev-farm/` (i u `.github/workflows/dev-farm.yml` ako ti issue to traži). Drugi projekti u repou nisu tvoji.
- **Jezik.** Dokumentacija (`PROGRESS.md`, `README.md`, PR-ovi, komentari) je na hrvatskom. Kod, imena datoteka i commit poruke su na engleskom. **Tekst u igri piše se na hrvatskom i prevodi na engleski:** u kodu ide kao tr`Dan ${n}` (iz `src/i18n.js`), a prijevod kao redak `'Dan {0}': 'Day {0}'` u `src/en.js`. Tekst iz `index.html` prevodi se istim popisom. Imena koja se spremaju u farmu ostaju hrvatska i prevode se tek pri prikazu (`STORED`). `tests/i18n.test.js` padne ako prijevod nedostaje. Engleski mora stati u iste ploče (`tools/layout.mjs` provjerava oba jezika).
- **Bez ovisnosti i build koraka.** Igra je čisti HTML/CSS/JS (ES moduli); `npm start` diže mali Node server, `npm test` pokreće `node --test`. Ne dodaji npm pakete u igru. Alati za provjeru (npr. Playwright) smiju biti u devDependencies ili se pokretati izvana, ali igra mora raditi bez njih.
- **Arhitektura:** `src/data.js` (sve brojke i tablice) → `src/sim.js` (čista pravila, bez DOM-a, pokrivena testovima) → `src/render.js` + `src/art.js` + `src/pixel.js` (crtanje) i `src/ui.js` (DOM) → `src/main.js` (petlja, ulaz). Brojke ne idu u logiku nego u `data.js`.
- **Spremanje** je verzionirano (`src/save.js`, trenutno v9). Ako mijenjaš oblik stanja, podigni verziju, dodaj prijenos starijih spremanja i test za to. Stara farma se mora učitati bez gubitka.
- **Prije PR-a** mora proći `npm test`, a igra se mora učitati u pregledniku bez JS grešaka (headless Chromium ili Firefox; `devFarm.skip(sekunde)` premotava vrijeme, 1 s = 2 min u igri). Provjeri ono što si mijenjao.
- **Dokumentacija:** u `PROGRESS.md` dopiši novi odjeljak s datumom i osvježi „Zadnja automatizirana provjera“, „Poznata ograničenja“, „Sljedeći koraci“ i „Handoff“. `README.md` ažuriraj kad se promijeni što igra može. Ako mehanika ima temu u priručniku na mobitelu (`src/guide.js`), ažuriraj i nju.
- **Tajne** nikad ne idu u repo.
