# Ausgepackt · 3D Szene (Mmaah x Bibigo)

Geschenk landet, Schleife geht auf, Box klappt auf, vier echte Bibigo Cups steigen mit Dampf auf und landen im Bogen auf der aufgeklappten Box. Stand 04.12.2026, CodeMaster.

Das Bild entsteht nur aus `t` in Sekunden. Keine Uhr, kein requestAnimationFrame als Taktgeber, kein Zufall ohne Seed. Dasselbe `t` ergibt immer dasselbe Bild (geprüft per Pixelvergleich). Deshalb läuft dieselbe Szene auf der Website (Scroll setzt `t`) und in HyperFrames (Timeline setzt `t` je Bild).

## Dateien

| Datei | Zweck |
|---|---|
| `geschenk.js` | ES Modul mit der Szene |
| `demo.html` | Regler für t, Knopf Abspielen, Still Modus für Plakate |
| `vendor/` | Three.js r186.1 lokal (`three.module.js`, `three.core.js`, `RoomEnvironment.js`, Lizenz MIT) |
| `tex/` | Etiketten aus den echten Fotos, Vermessung `cups.json`, Schrift Untermenge `seonmul.ttf` (nur 선물), Logo, Bucket |
| `tex_bauen.py` | baut `tex/` neu aus `produktfotos/frei/` (`python3.14 -I site/v2/3d/tex_bauen.py`) |
| `check_render.py` | Prüfbilder nach `check/`, Determinismus, Bildzeit, Konsole |

## API

```js
import { erstellen, DAUER } from './3d/geschenk.js';   // DAUER = 5.0

const szene = await erstellen(canvas, {
  hintergrund: 'transparent', // oder Farbe, z. B. '#4F0423'
  schnee: false,              // leichte fallende Flocken, Bewegung nur aus t
  bucket: false,              // voller Mmaah Bucket steigt ab 3,3 s hinter den Cups auf
  pixelRatio: 2,              // Standard: min(devicePixelRatio, 2)
  toneMapping: 'neutral',     // 'neutral' (Standard) | 'aces' | 'agx'
  belichtung: 1.0,
  schattenAufloesung: 2048,
});
await szene.bereit;           // Etiketten, Schrift und Logo geladen
szene.groesse(1080, 1920);    // Zeichenfläche in CSS Pixeln (Pixel Ratio kommt dazu)
szene.renderAt(2.5);          // zeichnet genau das Bild bei t = 2,5 s
```

Weitere Felder: `setzeHintergrund(farbeOderTransparent)`, `setzeSchnee(an)`, `setzePixelRatio(pr)`, `renderer`, `scene`, `camera`, `dauer`.

- `t` unter 0 zählt als 0, über 5 als 5 (Endbild steht, auch Dampf und Schnee frieren ein).
- `preserveDrawingBuffer: true`, das Canvas lässt sich jederzeit per `toDataURL` abgreifen.
- Die Kamera passt den Abstand selbst an das Seitenverhältnis an (hochkant, quadratisch, quer), nichts wird seitlich abgeschnitten.
- Website per Scroll: `szene.renderAt(fortschritt * DAUER)` im Scroll Handler, Größe per ResizeObserver an `groesse()`.
- HyperFrames: im Seek bzw. onUpdate der Timeline `szene.renderAt(lokaleZeit)` aufrufen, Hintergrund transparent lassen.

## demo.html

- `site/v2/3d/demo.html` normal: Regler 0 bis 5, Abspielen (rAF liefert nur den Takt, gezeichnet wird mit `renderAt(zeit)`), Schnee und Hintergrund umschaltbar.
- Plakat Still: `demo.html?t=4.5&w=1600&h=2000&still=1` rendert genau ein Bild in der Größe (Pixel Ratio 1) und setzt danach `document.body.dataset.fertig = 1`. Extra Parameter: `bg=%234F0423`, `schnee=1`, `bucket=1`, `tm=aces`.
- `window.szene` ist gesetzt, z. B. für Playwright.

## Zeitplan (lokale Zeit t in Sekunden)

| t | Was passiert |
|---|---|
| 0,0 bis 0,42 | Geschenk fällt von oben ins Bild (Fall mit Beschleunigung, dreht sich leicht ein) |
| 0,42 bis 0,62 | Landung mit kurzem Stauchen |
| 0,6 bis 1,12 | Schleife geht auf: Schlaufen drehen nach außen weg und schrumpfen, Knoten und Enden verschwinden |
| 0,86 bis 1,2 | Bänder gleiten seitlich vom Karton und blenden aus |
| 1,2 bis 1,9 | Deckel fliegt nach oben hinten weg und dreht sich |
| 1,32 bis 2,15 | Vier Seitenwände klappen wie Blütenblätter nach außen (leicht versetzt, kleines Nachfedern) |
| 2,0 bis 3,0 | Cups steigen aus der Box und fächern sich im flachen Bogen auf (Kimchi, K-BBQ, Extra Spicy Kimchi, K-Chicken), Dampf setzt ab 2,15 ein |
| 3,0 bis 4,5 | Kamera fährt im ruhigen Bogen von 35 Grad seitlich und 28 Grad von oben auf frontal und 11 Grad, leichter Push in. Cups landen sanft auf der Bühne |
| 4,5 bis 5,0 | Endbild: Cups frontal lesbar im Bogen, aufgeklappte gelbe Box als Bühne, vordere Klappe mit Mmaah Logo |

## Aufbau

- Cups: Kegelstumpf, Verhältnis aus den Fotos gemessen (unten 0,77 von oben, Höhe 1,12 vom oberen Durchmesser). Die Vorderhälfte bekommt das echte Foto so gemappt, wie die Kamera es frontal sieht (`u = Mitte + halbe Breite * sin(Winkel)`, Fußkante mit der Wölbung aus dem Foto). Rückseite schlicht dunkelgrün, weißer Papierrand als Band plus Lippe, Deckel als dunkelgrüne Scheibe. Drehung höchstens 0,24 rad (14 Grad) am Ende, 0,31 rad (18 Grad) im Flug.
- Etikett: echtes Foto, nicht verschönert. Leichtes Eigenleuchten aus derselben Textur (0,22) hält die Farben lesbar.
- Geschenk: Aubergine Papier als CanvasTexture mit Fasern und Knitter (Seed), Innenseite Gelb, Band Orange mit 선물 in Aubergine (Black Han Sans, Gewicht 400).
- Licht: warmes Hauptlicht mit weichen Schatten (PCF, Radius 5), zwei orange Kantenlichter von hinten, Halbkugel Aufhellung, RoomEnvironment über PMREM. Boden ist ein ShadowMaterial, der Hintergrund bleibt transparent.
- Farben: SRGB Ausgabe. Tone Mapping Standard ist Khronos PBR Neutral, weil ACES die Etiketten sichtbar entsättigt und das Orange von K-BBQ blass macht (Vergleich am 04.12.2026). ACES oder AgX per Option.

## Prüfen

```
python3.14 -I site/v2/3d/check_render.py --deterministisch          # 6 Bilder 1600 x 2000 nach check/
python3.14 -I site/v2/3d/check_render.py 4.5 --w 1080 --h 1920 --bg '#4F0423' --schnee
```

Messung 04.12.2026 (Mac, Chrome über Playwright): renderAt mit GPU Sync 1,7 ms bei 1600 x 2000 und 1,4 ms bei 1920 x 1080, 156 Draw Calls, 33.320 Dreiecke, Konsole ohne Fehler und Warnungen, alle 6 Prüfbilder bitgleich beim zweiten Rendern.
