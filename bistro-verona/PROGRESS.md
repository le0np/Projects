# Napredak projekta Bistro Verona

Ovaj dokument bilježi završeni posao, provedene provjere, poznata ograničenja i sljedeće korake. Novi rad treba dodavati kronološki, bez brisanja važnih ranijih odluka.

## Trenutno stanje

Prva verzija radi lokalno: javna stranica (telefon, jelovnik, o nama, galerija, kontakt), online narudžba s košaricom, stranica statusa za gosta i kasa za osoblje sa zvučnim signalom, prihvaćanjem i ispisom. Čeka objavu na vlasnikovom VPS-u (AlmaLinux + Apache) i potvrdu nejasnih stavki jelovnika.

## Napravljeno 20. prosinca 2026.

### Dizajn i plan

- Razgovor s vlasnikom: telefon ostaje glavni način naručivanja, online narudžba je dodatak. Bez rezervacija stolova. Vlastiti sustav narudžbi na VPS-u (Node.js + SQLite iza Apachea). Narudžbe stižu na postojeće Windows računalo za kasu.
- Odgovori vlasnika: signal se ponavlja svakih 10-ak s, bez dodatnog upozorenja na mobitel. Cijene su sa starog profila, kune se pretvaraju u eure. Dostava je besplatna samo po Đakovu i radi od otvaranja. Dostavljač nema uređaj za kartice, pa je kod dostave plaćanje samo gotovinom. Fotografije sa starog profila smiju se koristiti.
- Dokumenti: [`docs/2026-12-20-design.md`](docs/2026-12-20-design.md) (dizajn) i [`docs/2026-12-20-plan.md`](docs/2026-12-20-plan.md) (plan izrade).

### Izrada

- Radno vrijeme po zagrebačkom vremenu, zadnja online narudžba 30 min prije zatvaranja.
- Jelovnik prepisan sa starog profila u `content/menu.json` (128 stavki, cijene u centima).
- SQLite baza, provjera narudžbe na serveru, statusi narudžbe s atomskim prijelazima (dvostruki klik ili dvije kase ne mogu prihvatiti istu narudžbu dvaput).
- Javni API. Online narudžbe se isključuju izvan radnog vremena, ručno ili kad kasa nije spojena dulje od 2 min. Ograničenje broja narudžbi po IP-u i skriveno polje protiv botova.
- Prijava za kasu (potpisani kolačić), API za kasu, live događaji (SSE) i ispis narudžbe.
- Javna stranica, košarica, narudžba, stranica statusa i privatnost. Fotografije smanjene za web, font na vlastitom serveru.
- Kasa: zvuk u petlji svakih 10 s, obavijesti sustava, ekran ostaje upaljen, live veza plus provjera svakih 10 s, prekidač za online narudžbe, upozorenje kad nema veze.
- Popravci tijekom izrade: kasa koja radi samo s provjerom svakih 10 s sada se računa kao spojena. Ograničenje po IP-u ne može se zaobići lažnim `X-Forwarded-For`, jer se vjeruje samo Apacheu na lokalnoj adresi. Server ne zapisuje pojedinačne zahtjeve u log.
- Datoteke za objavu: systemd servis, Apache konfiguracija, skripta za sigurnosnu kopiju.

## Zadnja automatizirana provjera

Provedeno 20. prosinca 2026.:

| Provjera | Rezultat |
| --- | --- |
| `npm test` | 40/40 prolazi |
| `npm run e2e` (Chromium) | prolazi: gost naruči → kasa s live vezom dobije narudžbu za ~10 ms, kasa s provjerom svakih 10 s za ~9 s → zvono svira → prihvati 30 min → zvono staje na obje kase → gost vidi „oko 30 min“ → „Na putu k vama“ → ručno isključivanje online narudžbi prikazuje gostu telefon |
| `npm start` + `curl` | `/`, `/kasa`, `/privatnost` vraćaju 200, `/api/status` vraća JSON |
| `npm run backup` | napravi kopiju baze |
| Slike ekrana 390×844 i 1280×800 | nema vodoravnog prelijevanja, jelovnik i košarica čitljivi |

## Poznata ograničenja

- Objava na AlmaLinux VPS još nije isprobana na pravom serveru (README ima korake).
- Karta (OpenStreetMap) se u radnom okruženju nije mogla učitati jer mreža ne pušta taj host. Gostima će se učitavati normalno.
- Na starom profilu nema fotografije pizze, pa naslovna slika prikazuje jela s roštilja.
- Nejasne cijene i veličine u jelovniku čekaju potvrdu vlasnika (popis je u README-u).
- Nakon svakog ponovnog otvaranja preglednika na kasi treba jednom kliknuti „Uključi zvuk“ (pravilo preglednika).
- Ograničenje broja narudžbi pamti se u memoriji i resetira kod ponovnog pokretanja servisa.

## Sljedeći koraci

1. Vlasnik potvrđuje nejasne stavke jelovnika (README, odjeljak „Jelovnik: što treba provjeriti“).
2. Odabrati i kupiti domenu, pa objaviti na VPS-u po README-u.
3. Isprobati kasu na pravom Windows računalu u bistrou (zvuk, obavijesti, ispis na pisač).
4. Po želji: fotografija pizze za naslovnicu.

## Handoff za novi chat

1. Kod je u `bistro-verona/` u repou `le0np/Projects`, grana `dev`. Prvo pročitaj `docs/2026-12-20-design.md` (što i zašto), zatim README.
2. `npm install`, `cp .env.example .env`, `npm start`. Testovi: `npm test` i `npm run e2e` (treba Playwright).
3. Cijene uvijek računa server iz `content/menu.json`. Vrijeme je uvijek Europe/Zagreb (`src/hours.js`). Statusi narudžbe mijenjaju se samo kroz `transition()` u `src/orders.js`. Telefon mora ostati glavni poziv na akciju.
