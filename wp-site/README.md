# WordPress stranica za trenera pasa

Jednostavna stranica za lokalnog trenera pasa: usluge i cijene, poziv jednim dodirom i obrazac za upit. Trener sve sadržaje mijenja sam u WordPress adminu.

**Status:** 🚧 u izradi (radi lokalno s oglednim podacima, čeka prave podatke i hosting)

## Pokretanje

Treba samo Docker.

```bash
./setup.sh             # pokretanje i instalacija; smije se ponoviti
docker compose stop    # zaustavljanje
```

- Stranica: http://localhost:8090
- Admin: http://localhost:8090/wp-admin (`admin` / `lokalni-admin`, iz `.env`)
- Poslani mailovi (Mailpit): http://localhost:8091

## Što može

- Naslovnica: glavna poruka, česti problemi, usluge i cijene, tijek prvog treninga, o treneru, pitanja, kontakt.
- Klik na problem („Vuče na povodcu“) otvara upit s već odabranom temom.
- Upit se sprema u admin (**Upiti**) i šalje na e-mail. Ako mail ne prođe, upit ostaje spremljen i to piše u popisu.
- Na mobitelu je pri dnu traka „Nazovite / Pošaljite upit“.
- Iskustva klijenata pojave se tek kad se upiše prvo.

## Gdje se što mijenja

| Što | Gdje u adminu |
| --- | --- |
| Tekstovi, fotografije i redoslijed sekcija | Stranice › Školovanje pasa… (obični WordPress blokovi) |
| Telefon, e-mail, mjesto rada, radno vrijeme, česti problemi | Izgled › Prilagodi › Podaci o treneru |
| Boje, fontovi, zaglavlje i podnožje | Izgled › Prilagodi (Astrine postavke) |
| Izbornik | Izgled › Izbornici |
| Usluge i cijene | Usluge (tekst ide u „Izvadak“) |
| Iskustva klijenata | Iskustva klijenata (tekst ide u „Izvadak“) |
| Naziv stranice | Postavke › Općenito |

Na nadzornoj ploči je popis svih oglednih podataka koje treba zamijeniti.

Blokovi koje dodaje dodatak mogu se umetnuti na bilo koju stranicu: Gumb za poziv, Česti problemi, Usluge i cijene, Iskustva klijenata, Kontakt podaci i Obrazac za upit.

## Objava na hosting

1. `./pack.sh` napravi `dist/dog-trainer-core.zip` i `dist/dog-trainer.zip`.
2. U adminu na hostingu redom: instaliraj i uključi dodatak, instaliraj temu **Astra** (Izgled › Teme › Dodaj), pa instaliraj i uključi `dog-trainer.zip`. Sadržaj, izbornici i Astrine postavke nastaju sami.
3. Postavi SMTP dodatak i pošalji probni upit. Bez toga mailovi s hostinga često završe u neželjenoj pošti.
4. Zamijeni ogledne podatke, pregledaj tekst o privatnosti, pa u Postavke › Čitanje dopusti tražilicama pristup.

## Kako je napravljeno

- **Besplatna Astra i mala child tema:** poznata tema koju održava netko drugi, a trener sam mijenja izgled. Child tema jednom upiše početne postavke i poslije ih ne dira. Astra Pro nije potrebna.
- **Vlastiti dodatak za podatke i upite:** ostaje i ako se tema promijeni.
- **Naslovnica od običnih blokova.** Klase `dt-section`, `dt-on-dark` i slične daju razmake i boje sekcija; pri kopiranju sekcije ostaju same.
- **Obrazac bez noncea:** posjetitelji su anonimni, a uz cache bi istekli nonce gubio upite. Od spama štite skriveno polje i ograničenje od 10 upita na sat po adresi.
- **Fontovi Baloo 2 (naslovi) i Nunito (tekst), oba OFL,** su na samoj stranici. Ako se u Astri odabere drugi Googleov font, preglednik posjetitelja zvat će Google.
- **Fotografije** su zamjenske, s Wikimedia Commonsa (CC0 i CC BY-SA). Autori u podnožju nestaju sami kad se fotografija zamijeni.

## Struktura

```
.
├── compose.yaml               # WordPress, MariaDB, Mailpit
├── setup.sh / pack.sh         # lokalna instalacija / zipovi za hosting
├── docker/dev-mail.php        # samo lokalno: mail ide u Mailpit
├── theme/dog-trainer/         # child tema za Astru
└── plugin/dog-trainer-core/   # blokovi, podaci, usluge, upiti, početni sadržaj
```

## Moguća poboljšanja

- Raspored grupnih tečajeva s prijavama.
