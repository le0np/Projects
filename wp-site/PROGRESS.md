# Napredak projekta WordPress stranica za trenera pasa

## Trenutno stanje

Prva verzija radi lokalno u Dockeru s oglednim podacima. Nije objavljena.

## Napravljeno 30. prosinca 2026.

### Prva verzija

- Vlasnik je tražio jednostavnu stranicu za upite i pozive, bez prethodnog dogovaranja dizajna.
- Tema `dog-trainer`, dodatak `dog-trainer-core`, lokalna instalacija i zipovi za hosting.
- Popis oglednih podataka na nadzornoj ploči; stranica je skrivena od tražilica do objave.

## Zadnja provjera

Provedeno 30. prosinca 2026.:

| Provjera | Rezultat |
| --- | --- |
| PHP sintaksa i WordPress debug log | bez grešaka |
| Upit: ispravan, neispravan, spam, neočekivan oblik | prolazi |
| Mail stiže u Mailpit, upit je u adminu | prolazi |
| Širine 320, 390, 768, 1024, 1440 | bez vodoravnog pomicanja i JS grešaka |
| axe na 390 i 1440 | bez primjedbi |
| Izmjena cijene u adminu vidi se na stranici | prolazi |
| Instalacija zipova na čistom WordPressu | prolazi |

## Poznata ograničenja

- Ime, telefon, mjesto, cijene i fotografije su ogledni.
- Slanje maila provjereno je samo lokalno.
- Fotografije šteneta i šetnje mijenjaju se samo u datotekama teme.
- Upiti se ne brišu automatski.

## Sljedeći koraci

1. Pravi podaci i fotografije trenera.
2. Hosting, domena i SMTP, zatim probni upit.

## Handoff za novi chat

1. Kod je u `wp-site/`, grana `dev`. Prvo pročitaj `README.md`.
2. Pokretanje: `./setup.sh`.
3. Podaci pripadaju dodatku, izgled temi. Ne izmišljati iskustva klijenata ni kvalifikacije trenera.
