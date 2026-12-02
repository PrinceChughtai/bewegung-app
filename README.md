# Bewegung

Einfache Web-App (PWA). Sie misst Beweglichkeit per Handy-Video. Ganzer Körper im Bild, die App erkennt Gelenke in 3D und zeigt Winkel.

**Gratis.** Kein Konto. Kein Server.

## Datenschutz
- Die Körpererkennung läuft lokal im Browser (MediaPipe, WebAssembly).
- Videos, Werte und Namen bleiben auf dem Gerät (IndexedDB). Nichts wird hochgeladen.
- Backup: Export als Datei in der App.
- Die Winkel sind Richtwerte (±5–10°). Keine medizinische Messung.

## Benutzen
1. Seite öffnen. Kamera erlauben.
2. „Zum Startbildschirm“ (iOS: Teilen-Menü, Android: Menü „App installieren“).
3. Neue Messung, Test wählen, „Video aufnehmen“. Oder Video aus der Galerie wählen.

## Technik
- `index.html` (App) und `figur.js` (3D-Vorführ-Figur), kein Build.
- cm-Werte: Maßstab aus der Körpergröße (Arm- und Beinlängen). Kein LiDAR nötig.
- `mp/`: MediaPipe Tasks Vision (Bundle, WASM) und Modell `pose_landmarker_full.task`.
- `sw.js`: Service Worker, cached alles für Offline-Nutzung.

## Lizenz
Figur: „Superhero Male“ aus den Universal Base Characters von Quaternius, CC0. https://quaternius.com

MediaPipe (Bundle, WASM, Modell Pose Landmarker) steht unter der Apache License 2.0, © Google LLC. https://github.com/google-ai-edge/mediapipe
