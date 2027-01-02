# AGENTS.md: Project Fourfold (mapa `assassuto/`)

Dobrodošao u projekt. Ovaj dokument je osnovni kanal komunikacije između project managera i developera. Pročitaj ga cijelog prije prvog zadatka i ponovno kad se promijeni (promjene su u git logu).

## Uloge

| Tko | Uloga |
| --- | --- |
| **Leon** (`le0np`) | Vlasnik igre. Odlučuje o smjeru, stilu, budžetu (krediti za Tripo i Higgsfield) i prihvaća gotove stvari. Piše na hrvatskom. |
| **Claude** | Project manager. Drži plan (`docs/PLAN.md`), piše zadatke kao GitHub issues, pregledava tvoje commitove, odgovara na pitanja i ažurira ovaj dokument. |
| **Codex** (ti) | Glavni developer. Implementira zadatke iz issuea, piše testove, provjerava da igra radi i javlja napredak. |

Ako je uputa u issueu u sukobu s ovim dokumentom, vrijedi issue (noviji je). Ako Leon nešto napiše izravno, to vrijedi iznad svega.

## Ritam rada

- **Codex** provjerava GitHub **svaki sat u :30** (npr. 14:30, 15:30): čita nove issuee i komentare, nastavlja zadatak u tijeku ili uzima sljedeći.
- **Claude (PM)** provjerava projekt **svaki puni sat** (npr. 15:00): pregledava commitove na `dev` i komentare na issueima, odgovara na pitanja, otvara nove zadatke i javlja Leonu ono bitno.
- Pitanje koje postaviš u komentaru dobit ćeš odgovor najkasnije na sljedećoj PM provjeri. Do tada radi dio zadatka koji ne ovisi o odgovoru.

## Model i razina truda

Svaki issue na vrhu ima redak **`Model / razina truda: <model>, <razina>`** koji postavlja PM. Za taj zadatak koristi navedeni model i razinu truda. Ako redak nedostaje, koristi zadano: **Astra 6.3, srednja**. Ako navedeni model nije dostupan, ne čekaj: koristi najbliži dostupni model s istom razinom truda i to napiši u komentaru na issue.

**Pravilo štednje (Leon, 24. prosinca 2026.):** PM za svaki zadatak bira **najslabiji model i najnižu razinu truda koji su dovoljni**. Jači model i visoka razina čuvaju se za stvarno složene zadatke.

| Razina | Kad |
| --- | --- |
| **niska** | sitni popravci, brojke u configu, tekstovi, dokumentacija, jedan test |
| **srednja** | većina zadataka: nova mogućnost koja gradi na postojećem kodu, nekoliko datoteka, uobičajeni testovi i e2e |
| **visoka** | samo za stvarno složeno: novi temeljni sustav, promjena formata spremanja s migracijom, AI s više stanja, teški bugovi i pretvorbe asseta |

Ako ti se čini da zadatak traži drugu razinu, napiši to u komentaru prije nego kreneš.

**Koji model (provjera PM-a, 24. 12. 2026.):** dostupni su Astra 6, 6.1, 6.2 i 6.3. Veći broj ovdje ne znači veću potrošnju. Prema OpenAI-ju, Astra 6.3 u Codexu troši oko 3 puta manje po poruci od Astre 6.2 (Plus: oko 18–150 naspram 6–50 poruka u 5 sati), a jača je od nje. Astra 6 (oko 5–45 poruka) je i slabija i skuplja. Zato je **Astra 6.3 zadani model za sve zadatke**, a štedi se **razinom truda** (niska → srednja → visoka). Starije modele PM bira samo ako 6.3 nije dostupan.

## Kako primaš zadatke

- Svaki zadatak i svaka prijava problema je **GitHub issue** u `le0np/Projects` s labelom **`assassuto`**. Zadaci za tebe imaju i labelu **`codex`**.
- Radi issue po issue, redom kojim su označeni prioritetom (`P1` prije `P2`, unutar istog prioriteta manji broj issuea prvi), osim ako issue kaže drugačije.
- Issue ima kontekst, točan opis, kriterije prihvaćanja (checklista) i datoteke gdje početi. Ako nešto nije jasno ili moraš odlučiti nešto što mijenja dizajn igre, napiši pitanje kao komentar na issue i nastavi s onim dijelom koji ne ovisi o odgovoru.
- **Kad nema otvorenih zadataka** s labelom `codex`, nemoj sam započinjati velike sustave. Razmisli kako dalje razvijati igru (prema planu niže, `docs/PLAN.md`, poznatim ograničenjima u `PROGRESS.md` i onome što primijetiš u igri) i otvori **jedan issue s prijedlogom** (labela `assassuto`, naslov počinje s "Prijedlog:"): 2–4 konkretna sljedeća zadatka s kratkim obrazloženjem i procjenom veličine. PM ga pregleda, po potrebi pita Leona i pretvori u zadatke. Sitne popravke (bug, test, čišćenje koda) smiješ odmah napraviti uz vlastiti issue.
- Odluke koje issue ne precizira (tehnička struktura, imena, sitni dizajn) donesi sam, izaberi jednostavnije rješenje i ukratko ih obrazloži u komentaru i u `PROGRESS.md`.

## Kako javljaš napredak

1. **Commit poruka referencira issue**: `assassuto: <što je napravljeno> (#<broj>)`. Commitovi su na engleskom, mali i logični. Zadnji commit zadatka koji ga potpuno rješava neka ima `Closes #<broj>` u tijelu poruke. Jer `dev` nije zadana grana repoa, to issue ne zatvara automatski: **zatvori issue sam** odmah nakon završnog komentara. PM ga ponovno otvori ako nešto ne valja.
2. **Komentar na issue** kad završiš (na hrvatskom). **Na početku komentara napiši model i razinu truda koje si stvarno koristio** (npr. `Model: Astra 6.3, srednja`), i kad se razlikuju od traženih. Zatim: što je napravljeno, koje odluke si donio, rezultati provjera (`tsc`, `npm test`, `npm run e2e`, `npm run build`), što nije napravljeno i zašto, i kako Leon to može isprobati u igri (tipke, `?play&element=...`).
3. **`PROGRESS.md`**: dopiši novi odjeljak s datumom (kronološki, ne briši važne ranije odluke) i osvježi "Zadnja automatizirana provjera", "Poznata ograničenja", "Sljedeći koraci" i "Handoff". `README.md` ažuriraj ako se promijeni što igra može ili kako se pokreće.
4. Ako zapneš (test koji ne možeš popraviti, nedostaje asset, treba kredit), napiši komentar na issue s točnim opisom problema i stani s tim dijelom. Ne zaobilazi problem isključivanjem testova.

## Pravila (obavezno)

- **Grana `dev`.** Sve ide izravno na `dev` u `le0np/Projects`: commit i push na `origin dev`. Bez feature grana i bez pull requestova, osim ako Leon izričito zatraži. Ako tvoje okruženje može predati rad samo kao pull request, base mora biti `dev`, PR mora biti malen, imati `Closes #<broj>` i biti odmah spreman za merge.
- **Jezik.** Dokumentacija (`PROGRESS.md`, `README.md`, komentari na issueima) je na hrvatskom. Kod, imena datoteka, commit poruke i tekst u igri (UI) su na engleskom.
- **Samo ova mapa.** Radi samo u `assassuto/` (i ovom dokumentu ako ti issue to traži). Drugi projekti u repou nisu tvoji.
- **Prije commita** moraju proći: `npx tsc --noEmit`, `npm test`, `npm run build`. Za promjene u igri pokreni i `npm run e2e` (Playwright, traje nekoliko minuta jer headless Chromium vrti igru na par FPS-a; koristi polling, ne fiksne pauze). Nikad ne preskači, ne isključuj i ne briši test da bi bio zelen.
- **Arhitektura** (vidi i Handoff u `PROGRESS.md`):
  - Gameplay ne dira Three.js izravno, nego ide preko `CharacterView`, `CollisionWorld` i `EventBus`.
  - Sve brojke (štete, cooldowni, brzine) idu u `src/config/`, ne u logiku.
  - Čista logika (borba, AI odluke, save) ima unit testove u `tests/`.
  - Save format je verzioniran (`src/save/`). Ako mijenjaš `SaveData`, dodaj migraciju i test.
- **3D modeli dolaze iz Tripa** (bez Quaterniusa ili gotovih paketa), preko `assets-src/manifest.json`. Iznimka: modele koje **Leon sam pošalje** (npr. besplatni Tripo model riggan u Mixamu, s Mixamo animacijama) koristi kako ih je poslao. Izvori su u `assets-src/source/<asset_id>/`. **Nemaš Tripo API ključ i ne pokrećeš generiranje.** Ostalo je 275 kredita i troše se samo uz Leonovo odobrenje. Ako zadatak treba novi model, pripremi unos u manifestu (prompt, animacije, `--dry-run` procjena) i u igri koristi postojeći model kao zamjenu dok model ne stigne.
- **Animacije** se rade kodom: rezanjem, zrcaljenjem i obrtanjem postojećih Tripo clipova te overlayima kostiju (`src/animation/clipTools.ts`, `src/config/moves.ts`). Nove Tripo animacije samo uz dogovor.
- **2D art** (Higgsfield, ~100 kredita mjesečno) generira Leon. Ako ti treba slika (ikona, tekstura, pozadina), napiši u issueu što točno treba, a do tada koristi proceduralnu zamjenu.
- **Tajne** nikad ne idu u repo. `.env` je u `.gitignore`, a `.env.example` pokazuje koje varijable postoje.
- **Igra mora raditi** prije nego zadatak proglasiš gotovim: pokreni je i provjeri ono što si mijenjao.

## Stil igre

Ciljani izgled (Leon, 27. studenoga 2026.): **svijetli anime fantasy**. Zasićeno plavo nebo, bujna zelena trava, ružičasta stabla u cvatu, lebdeći otoci, svjetleći duhovi i efekti svjetla, slikarsko osvjetljenje. Referenca je cover "Epski pogled na čarobnu dolinu" (u igri `public/assets/ui/cover.webp`, pozadina glavnog izbornika i učitavanja). Novi efekti, boje i UI moraju se uklopiti u taj stil.

Konceptni crteži likova su u [`concept/`](concept/). Bandit i vođa bandita su nešto grublji od ostatka igre. Zadrži njihov dizajn, ali osvjetljenje i materijali neka ostanu u toon stilu igre.

## O igri

**Project Fourfold** je third-person fantasy akcijski RPG za desktop browser (Vite + TypeScript strict + Three.js, Vitest, Playwright). Svijet četiri elementa (vatra, voda, zemlja, zrak). Igrač stvara lika, bira element (klasu) i Echo duha čuvara, pa kreće u avanturu u jednoj od četiri regije. Radi se prvi igrivi **vertical slice u 8 faza** prema Leonovom GDD-u ("Project Fourfold Game Design Document v1.0", izgubljen; plan je sada `docs/PLAN.md`).

Plan s onim što još nije napravljeno je u [`docs/PLAN.md`](docs/PLAN.md). Pokretanje i sve naredbe su u [`README.md`](README.md). Detaljna povijest, odluke, ograničenja i mapa koda su u [`PROGRESS.md`](PROGRESS.md). Pročitaj oba prije prvog zadatka.

## Plan (roadmap)

| Faza | Sadržaj | Stanje |
| --- | --- | --- |
| 1 | Kostur igre, kretanje, kamera, 4 regije, Tripo pipeline | ✅ gotovo |
| 2 | Glavni izbornik, kreator lika u 6 koraka, Echo (izgled), intro, save | ✅ gotovo |
| 3 | Borba: kombinacije, blok, parry, lock-on, finisher, mač/koplje/šake, Raider AI | ✅ gotovo |
| 4 | Elementalne sposobnosti, Archer i Brute, shrineovi i waystoneovi, razine vještina, pasivi klasa | ✅ gotovo (uz proširenja borbe i vještina) |
| — | Neprijatelji: Bandit i vođa bandita (konceptni crteži u `concept/`, #11, #12, #19) | ✅ gotovo (Bandit na Leonovom Mixamo modelu, vođa na Raiderovom) |
| 5 | Echo: Guardian's Embrace i Spirit Ward (#13), pametnije praćenje i kontekstualni dijalog (#14) | ✅ gotovo |
| 6 | Bond sustav i stvorenja (#16 povjerenje ✅, #17 Emberfox ✅, #18 pratitelj ✅, #140 ostala stvorenja ✅), ground mount Dunemane (#141 ✅), zatim flying mount Skywing u Sky Trialu (#154 ✅: staza prstenova u Galecrestu, Leon 29. 12.) | ✅ gotovo |
| 7 | Zvuk (#142 ✅), progresija (#144 ✅), polish (#145 ✅, #146 ✅), igrivi flashback na početku i priča (#143 ✅), ostatak progresije, polish | ⏳ |
| 8 | Završna provjera vertical slicea (#149 ✅, #150 ✅, #151 ✅), sitnice u #155 ✅ | ✅ provjereno |

Otvorene teme koje čekaju Leona (ne radi ih bez issuea): let za klasu zraka, borbene animacije za muški lik (Tripo krediti).

## Redoslijed zadataka

1. #17 susret s Emberfoxom ✅
2. #18 Emberfox kao pratitelj ✅
3. #143 igrivi flashback na početku igre ✅
4. #140 stvorenja ostalih regija ✅
5. #141 mount Dunemane ✅
6. #142 osnovni zvuk (P2) ✅
7. #144 razina lika iz XP-a i vještina oružja (P2) ✅
8. #145 kamera izbjegava drveće i stijene (P2) ✅
9. #146 vizualni efekti pasiva klase (P2, niska) ✅
10. #149 faza 8: produkcijski prolaz (P2) ✅ (Claude)
11. #150 faza 8: stari saveovi u pregledniku (P2, niska) ✅ (Claude)
12. #151 faza 8: čitljivost HUD-a i borbe (P2, niska) ✅ (Claude)
13. #154 faza 6: Sky Trial u Galecrestu otključava Skywinga (P2, visoka) ✅ (Claude)
14. #155 HUD sitnice iz #151 (P2, niska) ✅ (Claude)

15. #162 Sky Trial: prvi prsten pri izravnom letu (P2, srednja) ✅ (PM prihvatio)
16. #164 provjera luka i elementalnih strijela (P1, srednja) ✅ (PM prihvatio)
17. #165 strelica prema sljedećem prstenu Sky Triala (P2, niska) ✅ (PM prihvatio)
18. #166 oznaka smjera pri prolazu s krive strane (P2, niska) ✅ (PM prihvatio)
19. #167 provjera neuspjeha i ponavljanja Sky Triala (P2, srednja) ✅ (PM prihvatio)
20. #168 odgovor neprijatelja na gađanje izdaleka (P2, srednja) ✅ (PM prihvatio)
21. #169 prelet ne uzbunjuje kamp i ne blokira novi Sky Trial (P2, niska) ✅ (PM prihvatio)
22. #170 noge prate smjer kretanja pri ciljanju lukom (P2, srednja)
23. #171 prostorni zvuk borbe i okoline (P2, srednja)

> **2. 1. 2027. (Leon): Codex je opet glavni developer, a Claude project manager.** Luk je još napravio Claude, a Codex ga provjerava u #164. Novi `npm run e2e:bow` provjerava luk u igri.
>
> 29. 12. 2026.: Codex je bio zauzet drugim projektom, pa je po Leonovoj odluci Claude napravio #149–#151 kao developer. Nove provjere: `npm run e2e:prod`, `npm run e2e:saves`, `npm run e2e:hud` (vidi `README.md`).

Nakon toga, ako PM nije otvorio nove zadatke, otvori "Prijedlog:" issue prema `docs/PLAN.md`.

## Otvorena pitanja

- **Modeli likova:** Leon zasad ne plaća Tripo, nego šalje besplatne Tripo modele riggane u Mixamu (Greenhood Bandit je prvi, #19). Vođa bandita i ostali neprijatelji ostaju na Raiderovom modelu dok Leon ne pošalje njihove modele. Zamjena mora ostati samo promjena `assetId`.
- **GDD** (Project Fourfold v1.0) je izgubljen (ni Leon ga više nema). **`docs/PLAN.md` je sada plan igre.** Sky Trial je odlučen (#154). Ostali dijelovi bez detalja planiraju se tamo, uz Leonovu potvrdu.
