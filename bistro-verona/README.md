# Bistro Verona

Web stranica za Bistro Verona u Đakovu: telefon na prvom mjestu, cijeli jelovnik s cijenama i online narudžbe. Narudžbe stižu na računalo za kasu uz zvučni signal, a osoblje ih prihvaća jednim klikom i procjenom vremena.

**Status:** 🚧 u izradi (prva verzija radi lokalno, čeka objavu na VPS-u)

## Pokretanje

Treba Node.js 22.9 ili noviji.

```bash
cd bistro-verona
npm install
cp .env.example .env      # pa u .env upiši ADMIN_PASSWORD i SESSION_SECRET
npm start                 # http://127.0.0.1:3000  (kasa: http://127.0.0.1:3000/kasa)
```

Testovi:

```bash
npm test                  # testovi bez preglednika (radno vrijeme, cijene, narudžbe, API, kasa)
npm run e2e               # cijeli tijek u pregledniku: gost naruči → kasa zvoni → prihvati → gost vidi procjenu
npm run screens -- <mapa> # slike stranice za mobitel i računalo
```

`npm run e2e` i `npm run screens` trebaju Playwright s Chromiumom. Na novom računalu ih instaliraj s `npm i -D playwright && npx playwright install chromium`.

## Što može

**Za goste (`/`):**
- Velik gumb „Nazovi i naruči“ (031 812 313) na vrhu. Na mobitelu je traka s gumbom „Nazovi“ stalno pri dnu ekrana.
- Oznaka otvoreno/zatvoreno za danas, prema radnom vremenu (pon 15–23, uto–sub 8–23, ned 12–23).
- Cijeli jelovnik po kategorijama, s brzim skokom na kategoriju. Pizze imaju četiri veličine (mala, normalna, jumbo, giga).
- Košarica i narudžba: dostava (besplatna, samo Đakovo, plaćanje gotovinom) ili osobno preuzimanje (gotovina ili kartica).
- Stranica statusa narudžbe koja se sama osvježava: poslano → prihvaćeno („oko 30 min“) → na putu ili spremno → završeno. Ako narudžba 10 minuta nije prihvaćena, gostu predlaže da nazove.
- O nama, galerija, karta, kontakt i obavijest o privatnosti (`/privatnost`).

**Za osoblje (`/kasa`, zaporka iz `.env`):**
- Nova narudžba se pojavi sama, a **zvučni signal ponavlja se svakih 10 s** dok netko ne klikne na narudžbu ili je ne prihvati. Uz to stiže i obavijest sustava (Windows) te broj novih narudžbi u naslovu kartice.
- Prihvaćanje s procjenom 15/30/45/60/90 min, odbijanje s razlogom, „Krenulo na dostavu“ ili „Spremno za preuzimanje“, „Završeno“ i ispis narudžbe.
- Prekidač „Primamo online narudžbe“. Uz njega se online narudžbe isključuju i same: izvan radnog vremena, 30 min prije zatvaranja i kad nijedna kasa **s uključenim zvukom** nije javila dulje od 2 minute (računalo ugašeno, preglednik zatvoren, nema interneta ili je zvuk isključen). Gost tada vidi telefon.
- Upozorenje preko cijelog ekrana ako se izgubi veza sa serverom.

## Prvo pokretanje kase u bistrou

1. Na računalu za kasu otvori `https://<domena>/kasa` u Chromeu ili Edgeu i prijavi se.
2. Klikni **„Uključi zvuk i obavijesti“** i dopusti obavijesti kad preglednik pita. Preglednik ne smije pustiti zvuk prije prvog klika, pa se ovaj korak ponavlja nakon svakog ponovnog otvaranja preglednika. **Dok zvuk nije uključen, gosti ne mogu naručiti online**, pa narudžba ne može stići na kasu koja ne zvoni.
3. Provjeri da su zvučnici uključeni. Karticu kase ne zatvaraj, može biti u pozadini iza programa za kasu.
4. Za probu napravi jednu narudžbu s mobitela i odbij je s razlogom „Proba“.

## Objava na VPS-u (AlmaLinux + Apache)

Naredbe su za AlmaLinux 9 kao root. **Ovaj dio još nije isproban na pravom serveru** (u radnom okruženju nema AlmaLinuxa). Lokalno su isprobani `npm start`, `npm test`, `npm run e2e` i `npm run backup`. Zamijeni `bistroverona.hr` pravom domenom. Datoteke za server su u mapi `deploy/`.

```bash
# 1. Node.js 22 i alati za build better-sqlite3 (ako nema gotovog binarija)
dnf module enable -y nodejs:22 && dnf install -y nodejs git gcc-c++ make python3

# 2. Korisnik i kod
useradd --system --home /opt/bistro-verona --shell /sbin/nologin verona
git clone --depth 1 -b dev https://github.com/le0np/Projects.git /tmp/projects
cp -r /tmp/projects/bistro-verona /opt/bistro-verona && rm -rf /tmp/projects
cd /opt/bistro-verona && npm ci --omit=dev
cp .env.example .env && chmod 600 .env
#    u .env postavi: ADMIN_PASSWORD, SESSION_SECRET (openssl rand -hex 32), NODE_ENV=production
mkdir -p data && chown -R verona:verona /opt/bistro-verona

# 3. Servis
cp deploy/bistro-verona.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now bistro-verona
curl -s http://127.0.0.1:3000/api/status     # mora vratiti JSON

# 4. Apache kao reverse proxy + HTTPS
setsebool -P httpd_can_network_connect 1      # SELinux: Apache smije na lokalni port
cp deploy/apache-bistro-verona.conf /etc/httpd/conf.d/bistro-verona.conf   # uredi ServerName
apachectl configtest && systemctl reload httpd
dnf install -y mod_ssl certbot python3-certbot-apache && systemctl restart httpd
certbot --apache -d bistroverona.hr -d www.bistroverona.hr

# 5. Dnevna sigurnosna kopija baze (čuva 30 dana)
echo '15 4 * * * verona cd /opt/bistro-verona && /usr/bin/node --env-file=.env scripts/backup.js /opt/bistro-verona/data/backups 30' > /etc/cron.d/bistro-verona-backup
```

Moduli `mod_proxy` i `mod_proxy_http` na AlmaLinuxu su uključeni po zadanom (`httpd -M | grep proxy`).

**Ažuriranje** (npr. nove cijene u `content/menu.json`): kopiraj nove datoteke u `/opt/bistro-verona`, pokreni `npm ci --omit=dev` ako su se promijenile ovisnosti, pa `systemctl restart bistro-verona`.

## Kako je napravljeno

- **Node.js + Fastify + SQLite (better-sqlite3)**, bez build koraka, običan JavaScript. Jedan proces i jedna datoteka baze, pa je lako za održavanje i sigurnosnu kopiju. Vlasnik je izabrao ovaj pristup umjesto PHP-a i WordPressa (vidi [dizajn](docs/2026-12-20-design.md)).
- **Stranica se slaže na serveru** iz `templates/` i `content/menu.json`, pa jelovnik vide i tražilice i gosti bez JavaScripta. JavaScript na stranici je samo za košaricu i status.
- **Cijene uvijek računa server** iz `content/menu.json`. Cijene koje šalje preglednik se ne koriste.
- **Je li kasa „tu“** server zna po tome što kasa svakih 10 s javlja da je otvorena i da joj je zvuk uključen. Sama otvorena live veza se ne računa, jer može ostati visjeti nakon pada interneta ili kad preglednik uspava karticu.
- **JS, CSS i stranice** preglednik uvijek provjeri kod servera (ETag), pa nova verzija odmah stiže i na kasu. Slike i font čuvaju se tjedan dana.
- **Narudžbe na kasu stižu dvama putovima istovremeno:** live vezom (Server-Sent Events, odmah) i provjerom svakih 10 s. Druga provjera je za slučaj da Apache ili mreža zadrže live vezu.
- **Zvuk** je datoteka `public/sounds/alert.wav`: zvono pa tišina, ukupno 10 s, pušta se u petlji. Tako se ponavlja svakih 10 s i kad je kartica u pozadini (preglednici usporavaju tajmere u pozadini). Ponovno se generira s `node scripts/make-alert-sound.js`.
- **Privatnost:** ime, mobitel, adresa i napomena brišu se automatski 90 dana nakon narudžbe. Aplikacija ne zapisuje pojedinačne zahtjeve u log, a priložena Apache konfiguracija bilježi pristup bez IP adresa.
- **Zaštita:** najviše 5 narudžbi u 10 min s iste adrese, skriveno polje protiv botova, najviše 10 pokušaja prijave u 15 min, kolačić sesije HttpOnly/Secure/SameSite.
- **Fotografije** su sa starog profila na djakovoinfo.com (vlasnik je odobrio), smanjene za web. U podnožju stoji „Fotografije: djakovoinfo.com“.
- **Font** Playfair Display (OFL) poslužuje sam server, bez Google Fonts poziva.

## Jelovnik: što treba provjeriti s vlasnikom

Jelovnik je prepisan sa starog profila. Ovo su mjesta gdje je stari profil bio nejasan i gdje sam stavio najrazumnije tumačenje:

- **Pizze s tri cijene** (Grill pizza 7/8/13 €) uzimaju se kao mala/normalna/jumbo, bez gige.
- **Slatka bomba** (7/8,50 €) uzima se kao mala/normalna.
- **Calzone** ima jednu cijenu, 7 €.
- **Vesuvio** je imao ostatak cijene u kunama, pa su ostavljene cijene u eurima: 5 / 6,50 / 10,50 / 20 €.
- **Ćevapi u lepinji** (5,50/7 €) i **Ćevapi s pommesom** (6,20/7,50 €) su „manja/veća porcija“. Možda je to 5 ili 10 komada?
- **Plate po narudžbi** s više cijena označene su kao manja/srednja/veća/najveća. Vjerojatno ovise o broju osoba. Online se ne mogu naručiti, samo telefonom, kao i torta od ćevapa.
- **Žakova pizza** spominje se u opisu, ali je nema na jelovniku.

Cijene i nazivi mijenjaju se u `content/menu.json`, a zatim se servis ponovno pokrene.

## Struktura

```
bistro-verona/
├── content/menu.json        # jelovnik: kategorije, stavke, veličine, cijene (u centima)
├── src/
│   ├── server.js            # ulaz: konfiguracija, baza, brisanje starih podataka, pokretanje
│   ├── app.js               # Fastify: javne stranice i javni API
│   ├── kasa.js              # prijava, API za kasu, live događaji, ispis
│   ├── orders.js            # provjera narudžbe, cijene, statusi
│   ├── db.js                # SQLite tablice i upiti
│   ├── hours.js             # radno vrijeme (Europe/Zagreb)
│   ├── availability.js      # primamo li sada online narudžbe
│   ├── menu.js, render.js, site.js, html.js, auth.js, events.js, ratelimit.js, config.js
├── templates/               # HTML javnih stranica
├── public/                  # CSS, JS, slike, font, zvuk, stranica kase (public/kasa)
├── scripts/                 # sigurnosna kopija, generiranje zvuka
├── deploy/                  # systemd servis i Apache konfiguracija
├── test/                    # node:test testovi
├── e2e/                     # Playwright: tijek narudžbe i slike ekrana
└── docs/                    # dizajn i plan izrade
```

## Moguća poboljšanja

- Fotografija pizze za naslovnu sliku. Na starom profilu nema nijedne.
- Dostava izvan Đakova (s cijenom po mjestu), ako vlasnik odluči.
- Online plaćanje karticom, kad bistro otvori račun kod procesora plaćanja.
- Dodatno upozorenje na mobitel (npr. Telegram) ako narudžbu nitko ne prihvati.
- Uređivanje jelovnika kroz sučelje kase umjesto ručnog mijenjanja datoteke.
