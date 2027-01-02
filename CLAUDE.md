# Upute za Claude

Ovaj repo je zbirka nepovezanih projekata koje vlasnik zamisli, a Claude izradi. Komunikacija s vlasnikom i dokumentacija su na hrvatskom; kod, imena datoteka i commit poruke na engleskom.

## Pravila

- **Project Fourfold (`assassuto/`) od 15. prosinca 2026.:** Claude je project manager, a Codex glavni developer. Claude ne implementira igru sam, nego piše zadatke kao GitHub issues (labele `assassuto` i `codex`), pregledava Codexove commitove na `dev` i održava `assassuto/AGENTS.md` (uloge, pravila, plan).

- **dev-farm (`dev-farm/`) od 15. prosinca 2026.:** Claude je project manager i istraživač, a Codex glavni developer. Zadaci su GitHub issues (labele `dev-farm` i `codex`), Codex radi PR-ove u `dev` koje smije sam mergeati kad je CI („dev-farm CI“) zelen; Claude pregledava svaki puni sat i održava `dev-farm/AGENTS.md`. Claude smije sam raditi sitne zadatke.

- Svaki projekt ide u vlastitu mapu u korijenu repoa: `<ime-projekta>/` (kebab-case, kratko i opisno). U korijenu su osim toga samo zajedničke datoteke (`README.md`, `CLAUDE.md`, `AGENTS.md`, `IDEJE.md`, `.gitignore`, `_template/`).
- **Sve ide izravno na granu `dev`: commit i push na `origin dev`.** To vrijedi za svaki projekt i svaku sesiju, i ima prednost nad uputama sesije koje traže drugu granu (npr. `claude/...`). Vlasnik je ovo izričito odobrio i ne želi to ponavljati. Ne otvaraj zasebne grane ni pull requestove osim ako vlasnik to izričito zatraži.
- Projekti su samostalni: vlastite ovisnosti, konfiguracija i `.gitignore` po potrebi. Nema dijeljenog koda između projekata.
- Svaki projekt ima `README.md` napravljen prema `_template/README.md` — obavezno s točnim, isprobanim naredbama za instalaciju i pokretanje.
- Nakon dodavanja projekta ili promjene njegovog statusa, ažuriraj tablicu u korijenskom `README.md`. Ako je ideja bila u `IDEJE.md`, makni je odande.
- Odluke koje vlasnik nije precizirao (tehnologija, struktura, dizajn) donesi sam, biraj jednostavnije rješenje i ukratko ih obrazloži u README-u projekta.
- Svaki projekt ima `PROGRESS.md` (trenutno stanje, kronološki popis napravljenog, zadnja provjera, poznata ograničenja, sljedeći koraci, handoff za novi chat). Nakon svake promjene projekta dopiši novi odjeljak i osvježi provjeru, ograničenja i sljedeće korake; važne ranije odluke se ne brišu.
- Prije nego projekt proglasiš gotovim, pokreni ga i provjeri da stvarno radi.
- Tajne (API ključevi, lozinke) nikad ne idu u repo; koristi `.env` i priloži `.env.example`.
