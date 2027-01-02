# Projects

Radionica za projekte: ja zamislim ideju, Claude je napravi. Svaki projekt živi u svojoj mapi u korijenu repoa i potpuno je samostalan — ima vlastiti README, ovisnosti i upute za pokretanje.

## Projekti

| Projekt | Opis | Tehnologije | Status |
| ------- | ---- | ----------- | ------ |
| [assassuto](assassuto) | Project Fourfold: third-person fantasy akcijski RPG u browseru, četiri elementalne regije, Echo duh čuvar, likovi iz Tripa | TypeScript, Three.js, Vite, Tripo API | 🚧 u izradi (faza 4/8 + proširenje borbe) |
| [bistro-verona](bistro-verona) | Web stranica Bistro Verona (Đakovo): telefon na prvom mjestu, jelovnik, online narudžbe koje stižu na kasu uz zvučni signal | Node.js, Fastify, SQLite, HTML/CSS/JS | 🚧 u izradi (radi lokalno, čeka objavu na VPS) |
| [bjj-fighter](bjj-fighter) | No-gi BJJ karijera u browseru: potezi se uče na timer, borbe protiv AI-a s usporenim kritičnim trenucima i 5 opcija | HTML, CSS, JavaScript (Canvas 2D) | 🚧 u izradi (testna verzija) |
| [dev-farm](dev-farm) | 2D farma za browser: farmer, kvaliteta uroda, štand, tržnica u gradu, izumi i navodnjavanje | HTML, CSS, JavaScript | 🚧 u izradi |
| [life-simulation](life-simulation) | Kratka igra života u browseru: jedan život u 6 poglavlja (san, mana, posao, stalni likovi, tajne); stari multiplayer grad u stvarnom vremenu je skriven | TypeScript, React, Fastify, Socket.IO, PostgreSQL | 🚧 u izradi (Sprint 5a: nova jezgra, čeka test) |
| [pixel-runner](pixel-runner) | Endless runner: skači preko puževa i muha | Python, Pygame | ✅ gotovo |
| [wp-site](wp-site) | WordPress stranica za lokalnog trenera pasa: usluge, cijene, poziv i upit | WordPress, Astra, PHP, Docker | 🚧 u izradi (radi lokalno, čeka prave podatke) |

Statusi: 💡 ideja · 🚧 u izradi · ✅ gotovo · 🧊 pauzirano

## Struktura

```
.
├── README.md            # ovaj pregled i popis projekata
├── CLAUDE.md            # pravila kojih se Claude drži u ovom repou
├── IDEJE.md             # ideje koje čekaju na red
├── _template/           # predlošci README.md i PROGRESS.md za novi projekt
├── assassuto/           # Project Fourfold
├── bistro-verona/       # web stranica i online narudžbe za Bistro Verona
├── bjj-fighter/
├── dev-farm/            # jedan projekt = jedna mapa
├── life-simulation/
├── pixel-runner/
└── wp-site/             # WordPress stranica za trenera pasa
```

## Kako nastaje novi projekt

1. Opišem ideju Claudeu (ili je prvo zapišem u [`IDEJE.md`](IDEJE.md)).
2. Claude napravi mapu `<ime-projekta>/` u korijenu repoa, s kodom i README-om prema [predlošku](_template/README.md).
3. Claude doda projekt u tablicu iznad i makne ga iz `IDEJE.md` ako je tamo bio.

Što ideja treba sadržavati da bi rezultat bio dobar: što projekt radi, za koga je, i eventualne želje oko tehnologije ili izgleda. Sve ostalo Claude odlučuje sam i zapisuje u README projekta.
