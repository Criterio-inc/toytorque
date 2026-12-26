# CLAUDE.md: ToyTorque

Arbetsregler för Claude Code i det här repot. Läs hela filen innan du ändrar något.

## Vad det här är

ToyTorque är ett racingspel med radiostyrda leksaksbilar. Det körs i webbläsaren och som Mac-app via Tauri, och är byggt med Vite, three.js och Rapier (`@dimforge/rapier3d-compat`). Repot är publikt under MIT-licensen. Ägare är Pär Levander (Critero Consulting). Han är inte utvecklare, så förklara val och resultat på enkel svenska.

Spelet hade ett arbetsnamn fram till 2026-10-25. Den äldre historiken finns i ett privat arkivrepo (remote `arkiv`) och ska aldrig pushas hit.

## Inspiration, inte lån

Detta är den viktigaste regeln i repot. Spelet får ta intryck av andra spel men får aldrig innehålla deras namn, banor, karaktärer, citat, logotyper eller varumärken. Det gäller kod, kommentarer, skyltar i banorna, bil- och förarnamn, dokumentation och commit-meddelanden.

- Skriv aldrig namnet på förebildsspelet. I kommentarer skriver du vad koden gör, inte vilket spel den härmar.
- Nya namn på bilar, förare, banor och leksaksmärken ska vara egna. Kolla att de inte ligger nära ett känt varumärke. Det gäller även namn som bara liknar ett känt varumärke, till exempel en seriefigur eller en tidning.
- Bygg inte en bana efter skärmdumpar från ett annat spel. Teman som kök, museum eller trädgård är fria, men dragningen ska vara egen.
- Inga filer (modeller, texturer, ljud, typsnitt) från andra får läggas in utan en licens som tillåter det. Ny tredjepartskod läggs till i `THIRD_PARTY_LICENSES.txt` och `public/licenser.txt`, och nämns i menyns "Om spelet".

## Kommandon

```bash
npm run dev     # Vite, http://localhost:5173 (launch.json-namn "toytorque", port 5190)
npm test        # scripts/sim-test.mjs: körtester utan grafik i Node, cirka 550 st (alla bilar på alla 13 banor, några minuter på en ledig dator)
npm test rasket # bara tester för en bil eller bana
npm run build   # dist/ med base './' (fungerar i undermapp och i Tauri)
npm run app     # Tauri-bygge, universal Mac-app
./scripts/release.sh  # signerad och notariserad DMG på Skrivbordet
```

Kör `npm test` och `npm run build` innan du säger att något är klart. Ändringar som syns i spelet ska också provköras i webbläsaren. `?level=<id>&car=<id>&ai=0..7&diff=easy|normal|hard` startar ett lopp direkt utan meny, och `window.DBG` finns i dev-läge för felsökning.

## Arkitektur

- `src/main.js` laddar Rapier, skapar `Game`, menyn och ljudet. Listan `LEVELS` styr banvalet; banor i `RESTING` (`race/progress.js`, tom just nu) vilar och syns bara i dev-läge.
- `src/core/`: `game.js` äger renderare, fysikvärld, nivå, bilar, lopp, kamera och HUD. `physics.js` har fast steg på 120 Hz och kollisionsgrupper. `events.js` är händelsekanalen (`game.events`). `lens.js` är kameralinsen (skärpedjup och rörelseoskärpa), på som standard och styrd per bana med `look.lens`; `markCar` håller bilarna utanför rörelseoskärpan.
- `src/vehicle/`: `vehicle.js` är ett raycast-fordon med däckmodell, `carDefs.js` innehåller alla 21 bilar i fem klasser, och `carModel.js`, `carShell.js` och `carParts.js` ritar karosserna i kod.
- `src/level/`: varje bana är data (`<bana>.js`: rutt, höjder, hopp, genvägar) plus en art-fil (`<tema>Art.js`) som bygger miljön. `levelBuilder.js` bygger fysiken utan scen, så att testerna kan köra banorna i Node. Gemensamma ritverktyg (texturer, lådor, brus, cache) ligger i `artKit.js`; lägg nya hjälpare där, inte i en art-fil. Växter (vind, bilar som böjer undan strån, ritning i rutor med avståndsgräns) ligger i `plants.js`: samla banans växtlistor och sätt `scene.userData.tick = plantTick(listor)`. Utomhusytor: `gardenGround.js` (gräsmatta, grus, tegelkant), `gardenGrowth.js` (rabatter, gräs, häckskott), `gardenStone.js` (murverk), `gardenPark.js` (träd och åsar runt om), `gardenVeg.js` (grönsaker), `hoodGround.js` (asfalt), `hoodGrowth.js` (lövträd) och `hoodHouse.js` (panel). Alla 13 banor är rumsbanor och består av minst tre filer var: `<bana>.js` (rutt och `ROOMS`, rummens mått, ytor och ljus), `<bana>Items.js` (sakerna längs vägen) och `<bana>Art.js` (väggar, golv och byggnad). Större byggen (broar, valv, fordon) ligger i `<bana>Show.js`. De delar `roomKit.js` (lådor, batchar, färdiga markskuggor med `contact` och `fade`), `roomPlan.js` (väggar mellan rummen med öppningar där vägen och genvägarna går igenom), `roadside.js` (ställer saker på rad längs båda vägkanterna, och `framed` som mäter hur stor del av kanten som har något fast intill), `propKit.js`, `surfaceKit.js` och `siteSurface.js` (material), `channel.js` (Ormens välvda ränna), `houseFront.js` (fasader), `garageKit.js`, `harbourKit.js` och `yardKit.js` (häckar, klätterväxter och hål i staket för utomhusrum; ett rum med `out: true` och `ceil: null` får inga väggar av sig självt). Möblerna i `kitchenFurniture.js` med sina material (`kitchenSurface.js`, `kitchenParts.js`, `kitchenRoom.js`, `kitchenAtlas.js`) används av Våningen. Inomhusbanor sätter `indoor` till rummets mått (startsvepet stannar i rummet, bilarna får en mjuk skugga ur `vehicle/carShade.js`) och `lighting.shadow.at` till rummets mitt, annars lyser solen genom taket. Där används `contact` i stället för hörnskuggning per bildruta (`look.ao: 0`). En bana som lägger en egen gång över hela vägen sätter `trackTheme.covered`, annars sticker vägytan upp i doserade kurvor. `trackTheme.ownEdges` betyder att banan också ritar sidor, vallar och pelare själv.
- `src/track/track.js`: `buildTrackData` är ren data med `nearest`, `poseAt` och ideallinje. Vägen är en trimesh-collider.
- `src/race/`: lopp, placering, mästerskap, framsteg, spökbil och repris.
- `src/ai/pathFollower.js`: datorförarna.
- `src/weapons/`: vapen, sannolikheter per placering och effekter.
- `src/audio/`: all musik och alla ljud syntetiseras med Web Audio. Det finns inga ljudfiler.
- `src/editor/`: banbyggaren. `src/stunt/`: stuntarenan.
- `src/ui/`: meny, HUD och starteffekter. Menyn är delad: `menu.js` (navigering och start), `menuPick.js` (bil- och banval), `menuRows.js` (rader och musklick: raderna uppdateras på plats, byt aldrig ut dem), `menuSoon.js` (fördröjd förhandsvisning), `menuResults.js`, `menuOptions.js` och `menuParts.js` (texter, kort, sparade inställningar). Utseendet är tryckt kartong: brun wellpapp med färgade etiketter. All CSS för HUD och meny ligger i `index.html` och räknar i enheten `--u`, som krymps i delad skärm. Typsnitten Lilita One och Fredoka (SIL OFL) ligger i `public/fonts/`. Ikonerna är egna SVG-former i `icons.js`; använd inte emoji. Tider skrivs med `formatTime` (0:21,43) och tickande klockor med `formatClock` (0:21,4) ur `hud.js`.

Enheterna är SI och skalan är riktig RC-skala: bilen är ungefär 0,5 m lång och gravitationen är 11 m/s². Omgivningen ska ha verkliga mått: ängsgräs är 40 till 90 cm, en björk 16 till 24 m och grus under 2 cm. Krympta träd och grova stenar får bilen att se ut som en riktig bil i ett dockskåp.

## Lägga till en bana

0. En bana är en rad rum eller gränder, aldrig ett öppet golv. Vägen är 3 till 4 m bred med något fast nära på båda sidor hela varvet, varje rum har egen färg och eget ljus, och öppningen till nästa rum syns alltid. Sätt `framed: 0.9` i nivådatan så att testet kontrollerar kanterna. Vilka saker som hamnar var beror på `seed` i `fillEdges`: prova flera och ta den som ramar in bäst. `guardEdges(C, track, { close: 1 })` sätter ett osynligt stopp i springor där en bil kan kila fast sig.
1. Skapa `src/level/<id>.js` med nivådata och vid behov en art-fil.
2. Lägg till den i `LEVELS` i `src/main.js` och i banlistorna i `scripts/sim-test.mjs`.
3. Ge den en beskrivning i `ui/menuParts.js` (BLURB), musik i `audio/music.js` och en tidsutmaning i `race/progress.js`.
4. Kör `npm test`. Alla bilar ska klara tre varv utan att välta eller fastna.

Lärdomar om banor: ett hopp ska ligga på en rak med fartsträcka och vara linjärt brant ända ut i kanten. Starten ska ligga mitt på en raksträcka. Kurvradier måste vara större än vägbredden, annars korsar kantvallarna banan. Lämna minst sex meter rak väg efter ett hopp, annars flyger de snabbaste bilarna in i nästa kurva; räcker inte platsen, sänk farten före hoppet med `aiLimit`. En genväg ska vara snabbare än vägen: kör `npm test genvag <bana>` varje gång en genväg eller en kurva ändras.

## Saker som inte får ändras

- Nycklarna i localStorage heter `revolt.*` (`revolt.settings`, `revolt.progress`, `revolt.ghost.<bana>.<bil>` med flera) av historiska skäl. Byter du namn på dem försvinner spelarnas sparade framsteg.
- `base: './'` i `vite.config.js` måste vara kvar, eftersom webbversionen ligger i en undermapp och Mac-appen läser filerna lokalt.
- Bundle-id:t `se.criteroconsulting.toytorque` ska vara kvar så att Mac-appen uppdateras på plats.

## Publicering

- **GitHub:** `Criterio-inc/toytorque` (publikt). Commit-meddelanden skrivs på svenska.
- **Webben:** spelet ligger på `https://www.criteroconsulting.se/spel/toytorque/`. Det byggs från `origin/main` med `node verktyg/spel.mjs toytorque` i `~/Projects/criteroconsulting-webb` (kräver nätverk utanför sandlådan). Pusha till main först.
- **Mac-appen:** `./scripts/release.sh`. Certifikatet och notariseringsprofilen `critero-notary` ligger i nyckelringen; hemligheter får aldrig skrivas ut eller läggas i repot. Starta appen och kör ett lopp innan den lämnas över.

## Stil

- Kod, kommentarer och gränssnittstexter skrivs på svenska. Följ stilen i den kringliggande koden.
- Kommentarer förklarar varför, inte vad.
- Inga hemligheter, personuppgifter eller filer från `_ref/` får hamna i git.
