# Dorf der Gewohnheiten

Gemütliches 3D-Browserspiel (Vite + TypeScript + Three.js), das gleichzeitig ein Habit Tracker ist.

```bash
npm install
npm run dev      # Dev-Server (auch im LAN erreichbar → am Handy testen)
npm run build    # Produktions-Build nach dist/
```

## Struktur

```
src/
  core/      Game-Loop, Geräte-/Qualitätserkennung
  scene/     Alles Sichtbare: Renderer (Bloom), Welt, Himmel, Kamera, Toon-Materialien, Requisiten
    characters/  CharacterModel-Interface + PrimitiveBoy (später gegen GLB austauschbar)
  input/     Tastatur + Zusammenführung mit Touch-Joystick
  game/      Spiellogik (Spielersteuerung; später Gewohnheiten, Serien, XP)
  data/      Speicherung (localStorage) – ab Meilenstein 3
  ui/        HUD, Joystick, Dialoge
```

## Steuerung
- Handy: Joystick links (erscheint, wo der Daumen aufsetzt), ✦-Button rechts
- Desktop: WASD / Pfeiltasten, E (oder Leertaste) zum Interagieren

## Meilensteine
1. ✅ Projekt-Setup, Szene, Toon-Look, Charakter läuft mit Joystick
2. Dorf mit den 4 Orten
3. Abhaken-Logik, localStorage, Tagesreset, Serien
4. Weltveränderung durch Fortschritt
5. Gebetszeiten und Tag-Nacht-Zyklus
6. Belohnungen, Sounds, Partikel, PWA, Feinschliff
