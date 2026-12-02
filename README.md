# Dorf der Gewohnheiten

Gemütliches 3D-Browserspiel (Vite + TypeScript + Three.js), das gleichzeitig ein Habit Tracker ist.

```bash
npm install
npm run dev      # Dev-Server (auch im LAN erreichbar → am Handy testen)
npm run build    # Produktions-Build nach dist/
npm test         # Tests der Spiellogik (Serien, Tageswechsel, XP)
```

## Struktur

```
src/
  core/      Game-Loop, Geräte-/Qualitätserkennung
  scene/     Alles Sichtbare: Renderer (Bloom), Welt, Dorf, Himmel, Kamera, Toon-Materialien, Requisiten
    characters/  CharacterModel-Interface + PrimitiveBoy (später gegen GLB austauschbar)
    locations/   Die Orte: Mosque, Library, Gym, Oasis (Basisklasse Location)
    bake.ts      fasst statische Geometrie zusammen (wenige Draw-Calls fürs Handy)
  input/     Tastatur + Zusammenführung mit Touch-Joystick
  game/      Spiellogik: HabitTracker (Abhaken, Serien, XP, Tagesreset), Level, Spielersteuerung,
             Kollision, Interaktionspunkte
  data/      habits.ts = Liste der Gewohnheiten, dates.ts (lokale Kalendertage),
             SaveData/Store = Spielstand in localStorage
  ui/        HUD, Joystick, Dialoge
```

## Steuerung
- Handy: Joystick links (erscheint, wo der Daumen aufsetzt), ✦-Button rechts
- Desktop: WASD / Pfeiltasten, E (oder Leertaste) zum Interagieren

## Meilensteine
1. ✅ Projekt-Setup, Szene, Toon-Look, Charakter läuft mit Joystick
2. ✅ Dorf mit den 4 Orten
3. ✅ Abhaken-Logik, localStorage, Tagesreset, Serien
4. ✅ Weltveränderung durch Fortschritt
5. ✅ Gebetszeiten und Tag-Nacht-Zyklus
6. ✅ Belohnungen, Sounds, Partikel, PWA, Feinschliff

## Regeln
- Gebete, Quran, Training: ein Tipp hakt ab; nochmal tippen → Karte mit Serie und „Rückgängig“
- Oase: Serie = Tage seit dem letzten Neubeginn (Nicht-Reinschauen bricht sie nicht); „Heute geschafft“ gibt XP
- XP: Gebet 10, Quran/Training/Oase 15, + Serienbonus (max. +10), + 25 Bonus für alle 5 Gebete
- Tageswechsel um Mitternacht lokaler Zeit; der Rekord jeder Gewohnheit bleibt immer erhalten

## Wie sich die Welt verändert (`src/game/WorldProgress.ts`)
- Laternen leuchten für erledigte Gebete; verpasste Gebete machen sie staubig-grau
- Alle 5 Gebete: goldener Kuppelring, Lichthof und aufsteigende Lichtfunken
- Lichtturm: heller mit der Quran-Serie (Lichthof ab mittlerer Serie), dimmt bei Pausen
- Oase: blüht mit der Serie auf; lange nicht gepflegt → Blumen hängen; nach Neubeginn bleibt ein Rest
- Charakter: kräftiger mit jeder Trainingseinheit (Pausen nehmen nur wenig weg)
- Denkmal der Rekorde: ein Stein pro Gewohnheit wächst mit dem Rekord; Verzierungen ab 7/30/100 Tagen

## Gebetszeiten & Tag-Nacht
- Gebetszeiten per [adhan](https://github.com/batoulapps/adhan-js), Ort per GPS (auf ~1 km gerundet, bleibt lokal) oder Stadtauswahl
- Berechnungsmethode, Hanafi-Asr und „Gebete erst ab ihrer Zeit abhaken“ in den Einstellungen (⚙)
- Stimmung folgt den echten Zeiten: Nacht → Fajr-Dämmerung → Sonnenaufgang → Mittag → Asr → goldene Stunde
  → Maghrib-Sonnenuntergang → Abenddämmerung → Isha-Nacht (Sterne, Mond, leuchtende Fenster, Glühwürmchen)
- Zum Ausprobieren: `?zeit=21:30` (feste Uhrzeit) oder `?zeitraffer=2` (ein Tag in 2 Minuten) an die URL hängen

## Belohnungen (`src/game/Rewards.ts`)
Rekorde von 7 / 30 / 100 Tagen schalten dauerhaft frei:
- Gebete (Tage mit allen 5): Katze · Laternenkette · Goldene Kuppel
- Quran: Vögel am Lichtturm · Goldene Weste · Leseteppich
- Training: Stirnband · Umhang · Goldene Trophäe
- Oase: Schmetterlinge · Enten · Granatapfelbaum

## Audio (`src/audio/`)
Lofi-Musik, Vögel (Tag), Grillen (Nacht), Brunnen (lauter in Wassernähe) und Effekte.
Dateien in `public/audio/` (Namen siehe `public/audio/README.md`) werden automatisch genutzt;
fehlen sie, erzeugt das Spiel eigene Klänge per WebAudio. 🔊 oben rechts schaltet alles stumm.

## Installieren (PWA)
Nach `npm run build` den Ordner `dist/` per HTTPS ausliefern (z.B. GitHub Pages, Netlify).
Am Handy im Browser „Zum Startbildschirm hinzufügen“ – danach läuft das Dorf auch offline.

## Einstellungen
Ort & Gebetszeiten, Musik/Geräusche, optionale PIN-Sperre (nur Sichtschutz, Daten bleiben unverschlüsselt im Browser),
Sichern/Wiederherstellen als JSON, alles zurücksetzen.

## Neue Gewohnheit / neuen Ort hinzufügen
1. Eintrag in `src/data/habits.ts`
2. Ort in `src/scene/locations/` von `Location` ableiten (lokal bauen, Front zeigt nach +Z),
   mit `addInteractable(habitId, label, x, z)` einen Abhak-Punkt setzen
3. In `src/scene/Village.ts` instanziieren
