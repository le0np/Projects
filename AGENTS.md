# Upute za agente (Codex i ostali)

Ovaj repo je zbirka nepovezanih projekata vlasnika (Leon, GitHub `le0np`). Svaki projekt je u svojoj mapi u korijenu. Ako mapa projekta ima vlastiti `AGENTS.md`, on vrijedi za rad u toj mapi i ima prednost nad ovim dokumentom.

- **Igra dev-farm** (mapa `dev-farm/`): pročitaj [`dev-farm/AGENTS.md`](dev-farm/AGENTS.md). Ondje se radi preko PR-ova u `dev` uz zeleni CI, i Codex smije sam mergeati.
- **Igra Project Fourfold** (mapa `assassuto/`): pročitaj [`assassuto/AGENTS.md`](assassuto/AGENTS.md). Tamo su uloge, pravila, plan i način primanja zadataka.
- Opća pravila repoa su u [`CLAUDE.md`](CLAUDE.md) i vrijede za svakog agenta, ne samo za Claudea.

## Ukratko

- Sve ide izravno na granu **`dev`**: commit i push na `origin dev`. Ne otvaraj feature grane ni pull requestove osim ako vlasnik to izričito zatraži. Ako tvoje okruženje može predati rad samo kao pull request, base mora biti `dev`, a PR mora biti malen i odmah spreman za merge.
- Dokumentacija i komunikacija s vlasnikom su na hrvatskom. Kod, imena datoteka i commit poruke su na engleskom.
- Projekti su samostalni (vlastite ovisnosti), bez dijeljenog koda.
- Tajne (API ključevi) nikad ne idu u repo. Koristi `.env` i `.env.example`.
- Ne diraj projekte izvan zadatka koji radiš.
