# Napredak projekta WordPress stranica za trenera pasa

## Trenutno stanje

Stranica radi lokalno u Dockeru na besplatnoj temi Astra, s oglednim podacima. Nije objavljena.

## Napravljeno 30. prosinca 2026.

### Prva verzija

- Vlasnik je tražio jednostavnu stranicu za upite i pozive, bez prethodnog dogovaranja dizajna.
- Tema `dog-trainer`, dodatak `dog-trainer-core`, lokalna instalacija i zipovi za hosting.
- Popis oglednih podataka na nadzornoj ploči; stranica je skrivena od tražilica do objave.

### Prelazak na Astru

- Vlasnik je odabrao gotovu temu Astra (besplatnu) umjesto vlastite teme.
- `theme/dog-trainer` je sada child tema; naslovnica je od blokova, a podatke daju blokovi iz dodatka.
- Tekstovi i fotografije naslovnice preselili su iz Prilagodnika u uređivač stranice.

### Nove boje

- Vlasnik je odbio zeleno-žutu paletu. Nova: tamnosmeđa, koža povodca, pijesak i bijela, prema opremi i fotografijama.
- Boje su u Astrinoj globalnoj paleti, pa se mijenjaju u Prilagodniku na jednom mjestu.

### Detalji

- Šav na gumbima, povodac s kopčom uz korake, cijene kao pločice s ogrlice, plus/minus na pitanjima.
- Znak uz naziv i ikona kartice (`assets/mark.svg`) vrijede dok se ne postavi pravi logo i ikona stranice.

### Tipografija

- Vlasnik je tražio slova koja pristaju uz pse: Baloo 2 za naslove i gumbe, Nunito za tekst. Fredoka je otpala jer nema č.

### Prijelazi između sekcija

- Vlasniku su ravni rubovi bili monotoni. Redom: trava, labav povodac, fotografija preko ruba, tragovi šapa, šav, border collie iznad kontakta.
- Prijelaz pripada donjoj sekciji (klase `dt-*-section`), pa ostaje ispravan i kad se sekcije premjeste.

## Zadnja provjera

Provedeno 30. prosinca 2026., WordPress 7.2 i Astra 4.14.6:

| Provjera | Rezultat |
| --- | --- |
| Upit: ispravan, neispravan, spam, neočekivan oblik | prolazi |
| Mail stiže u Mailpit, upit je u adminu | prolazi |
| Širine 320, 390, 768, 1024, 1440 | bez vodoravnog pomicanja i JS grešaka |
| axe na 390 i 1440 | bez primjedbi |
| Vanjski zahtjevi (Google Fonts i sl.) | nema ih |
| Svi blokovi naslovnice valjani u editoru | prolazi |
| Izmjena cijene i telefona u adminu vidi se na stranici | prolazi |
| Instalacija zipova i Astre na čistom WordPressu | prolazi |

## Poznata ograničenja

- Ime, telefon, mjesto, cijene i fotografije su ogledni.
- Slanje maila provjereno je samo lokalno.
- Upiti se ne brišu automatski.
- Veće ažuriranje Astre može promijeniti razmake; nakon njega treba pregledati naslovnicu.

## Sljedeći koraci

1. Pravi podaci i fotografije trenera.
2. Hosting, domena i SMTP, zatim probni upit.

## Handoff za novi chat

1. Kod je u `wp-site/`, grana `dev`. Prvo pročitaj `README.md`.
2. Pokretanje: `./setup.sh`.
3. Podaci pripadaju dodatku, izgled Astri i child temi. `content/front-page.html` slagati u editoru, ne ručno, da blokovi ostanu valjani. Ne izmišljati iskustva klijenata ni kvalifikacije trenera.
