# Plan igre (rekonstrukcija PM-a, 24. prosinca 2026.)

Leonov originalni GDD ("Project Fourfold Game Design Document v1.0") poslan je u chatu 20. studenoga 2026. i **nije u repou**. Ovaj plan je složen iz onoga što repo bilježi: poglavlja GDD-a koja kod i dokumentacija citiraju, `assets-src/manifest.json` (asseti po fazama), `PROGRESS.md` i Leonove poruke. Nove odluke dopisuju se ovdje.

## Poglavlja GDD-a koja kod citira

| GDD | Tema | Stanje |
| --- | --- | --- |
| 3, 4, 13 | Svijet: četiri regije po elementu, shrine i tri waystonea po regiji | ✅ (regije još nisu spojene u jedan svijet) |
| 6.1 | Echo prati igrača i ne zaklanja pogled | ✅ (#14) |
| 7 | Elementalne sposobnosti, jedna po elementu | ✅ |
| 8, 8.2 | Borba: i-frameovi, parry, blok, guard break, kombinacije | ✅ |
| 10 | Neprijatelji i AI (primjećivanje, kruženje, tokeni napada, kampovi) | ✅ |
| 12 | Kreator lika | ✅ |
| 13 | Intro, preskočiv | ✅ (intro postoji; trening i priča su otvoreni, vidi niže) |
| 14 | Spremanje (lik, Echo, tutorial, pozicija, progresija, oprema, stvorenja, mount, cooldowni) | ✅ format; dijelovi se pune po fazama |
| 17 | Tehnička arhitektura (fiksni korak 60 Hz, EventBus) | ✅ |

## Što još nije napravljeno

### Faza 6: stvorenja i mountovi (manifest već ima assete)
- Emberfox (vatra): susret (#17) i pratitelj (#18).
- **Ostala tri stvorenja**, po jedno po regiji: Tidecrane (voda, plaha čaplja), Mossback (zemlja, mirna kornjača s mahovinom), Zephyrhare (zrak, razigrani zec s vrpcama).
- **Ground mount Dunemane**: veliki vuku sličan jahaći zvijer s pješčanom grivom.
- **Flying mount Skywing** (grifon) i **Sky Trial**. **Odluka (Leon, 29. 12.):** Sky Trial je staza prstenova između lebdećih otoka Galecresta s vremenskim limitom, pokreće se na svetištu Galecresta, a prolaz otključava Skywinga kao mount (#154, gotovo 29. 12.).

### Faza 7: tutorial, progresija, zvuk, polish
- **Trening na početku i priča** (Leon, 4. 12.): nakon kreacije lika prvih nekoliko minuta je trening, imerzivniji nego sada, s pozadinom lika. Echo je mrtav i zato se lik bori protiv bandita. Njihov vođa je sadašnji vladar zemlje, koji iz zemlje vadi izmišljene minerale da osnaži sebe i vojsku. To truje zemlju, utječe na ekonomiju i geografiju (ponekad lomi tektonske ploče). Imena su još privremena. **Odluka (Leon, 24. 12.): igrivi flashback** u kojem igrač trenira uz živog Echoa, a flashback završava Echovom smrću (#143, gotovo 24. 12.: devet vježbi, potres s Lumenite pukotinom, borba s vojnicima, Echova žrtva). Privremena imena u `src/config/story.ts`: vladar **King Veyr**, mineral **Lumenite**.
- Ostatak progresije (XP se skuplja, bodovi vještina postoje).
- **Zvuk** (postavka glasnoće postoji, zvuka nema).
- Polish i poznata ograničenja iz `PROGRESS.md`.

### Faza 8: završna provjera vertical slicea

### Teme koje čekaju Leonovu odluku
- Let za klasu zraka.
- ~~Luk za igrača i element na strijelama.~~ ✅ #164 (2. 1. 2027.).
- ~~Posebni efekti spojeva elemenata.~~ ✅ #156 (proceduralno, bez kredita).
- Pravi modeli za ostale neprijatelje (Leon šalje Mixamo modele).
- Povezivanje regija u jedan svijet.
