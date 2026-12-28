# Changelog

Alle relevanten Änderungen an diesem Projekt werden in dieser Datei dokumentiert.
Das Format basiert auf [Keep a Changelog](https://keepachangelog.com/de/1.0.0/),
und dieses Projekt folgt [Semantic Versioning](https://semver.org/lang/de/).

## [0.13.1] - 2026-12-28
### Added
- Zoom per `Strg + Mausrad` zum stufenweisen Vergrößern und Verkleinern der Schriftgröße (unterbindet den Standard-WebView-Zoom).

## [0.13.0] - 2026-12-28
### Added
- **Lokale Bilder rendern:** Relative und lokale Bildpfade (`![Alt](ordner/bild.png)`) werden in der Lese- und Split-Vorschau über das Tauri-Asset-Protokoll (`assetProtocol`) direkt angezeigt.
- **Interaktive Checkboxen:** Aufgabenlisten (`- [ ]` / `- [x]`) lassen sich jetzt direkt in der Lese- und Split-Vorschau per Klick umschalten.
- **GitHub Alerts / Callouts:** `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]` und `> [!CAUTION]` werden farblich hervorgehoben dargestellt.
- **Zoom / Schriftgröße:** `Strg++`, `Strg+-` und `Strg+0` skalieren die Leseschrift proportional (75 %–175 %) und werden dauerhaft gespeichert.
- **Tab-Komfort & dateiübergreifende Anker:** Rechtsklick-Kontextmenü auf Tabs (*Im Explorer anzeigen*, *Pfad kopieren*, *Andere Tabs schließen*, *Tab schließen*) über den neuen Rust-Command `reveal_in_file_manager` sowie direkter Sprung zu `#anker` beim Öffnen verlinkter Markdown-Dateien.
- **YAML-Frontmatter-Karte:** Führende `---`-Metadatenblöcke werden als kompakte, einklappbare Karte oberhalb des Dokuments angezeigt (mit erhaltenem Zeilen-Sync für Split-View).
- **Statusleiste:** Dezente Leiste am unteren Rand mit kopierbarem Dateipfad, Ordner-Button, optionaler Zoom-Anzeige sowie Wort-, Zeichen- und Lesezeit-Angabe.

## [0.12.0] - 2026-12-28
### Added
- Klickbare relative und lokale Markdown-Links (`.md`, `.markdown`, `.mdx`, `.txt`) in der Lese- und Split-Vorschau öffnen die Zieldatei direkt in einem neuen Tab (oder wechseln zum bereits geöffneten Tab).
- Lokale Links auf andere Dateitypen (z. B. Bilder, HTML, PDF) werden über die Standard-App des Systems geöffnet (`open_local_file`); interne `#`-Anker scrollen sanft zur jeweiligen Überschrift und `https://`-Links öffnen im Systembrowser.

### Fixed
- Klicks auf Links in der Vorschau lösen keine WebView-Navigation bzw. kein ungewolltes Zurückscrollen nach oben mehr aus; Windows-`\\?\`-Pfade werden bei der Tab-Deduplizierung und Link-Auflösung konsistent normalisiert.

## [0.11.1] - 2026-12-28
### Added
- Manueller Reload-Shortcut (`F5` / `Strg+R`) zum direkten Neu-Einlesen der aktiven Datei (mit Bestätigungsabfrage bei ungespeicherten Änderungen).
- Automatischer Datei-Abgleich beim Fensterfokus (`focus` / `visibilitychange`) sowie beim Wechseln zwischen Tabs, um auch Änderungen an Hintergrund-Tabs oder verpasste Watcher-Events zuverlässig zu erkennen.

### Fixed
- Rust-Dateisystem-Watcher auf echtes Trailing-Edge-Debouncing (`180 ms`) umgestellt, damit mehrstufige Schreibvorgänge externer Editoren, Git oder CLI-Tools nicht mehr verschluckt werden.
- Case-insensitiver Dateinamenvergleich im Windows-Watcher ergänzt (`file_names_match`) sowie Pfadnormalisierung im Frontend-Listener eingesetzt.
- Race-Condition beim schnellen Tab-Wechsel in `useFileWatcher` behoben (`subscribeFileChanged` wird nun vor `watchFile` registriert und bei frühem Cleanup sofort bereinigt).
- Unveränderte Datei-Metadaten-Events lösen keinen unnötigen „Datei aktualisiert“-Hinweis mehr aus; der Notice-Timer wird sauber zurückgesetzt.

## [0.11.0] - 2026-12-27
### Changed
- Unter Linux wird nun die native KWin/GTK3-Fensterdekoration deaktiviert (`set_decorations(false)`) und durch eine schlanke, in die `TopBar` integrierte Titelleiste (Ziehen, Doppelklick-Maximieren sowie Minimieren/Maximieren/Schließen) ersetzt.

### Fixed
- Titelleisten-Flackern unter KDE Plasma (Wayland/XWayland) dauerhaft an der Ursache behoben.

## [0.10.1] - 2026-12-27
### Fixed
- `WEBKIT_DISABLE_COMPOSITING_MODE=1` im Linux-Desktop-Eintrag (`scripts/install-linux.sh`) ergänzt, um verbleibendes WebKitGTK/XWayland-Compositor-Flackern unter KDE Plasma zu vermeiden.

## [0.10.0] - 2026-12-27
### Added
- **In-App-Updateprüfung im „Über simply-md“-Dialog:** Prüft per Klick auf „Nach Updates suchen“ direkt die GitHub-Releases-API (`src/lib/updateCheck.ts`) und zeigt den Status unmittelbar im Dialog an (grüne Meldung „ist auf dem neuesten Stand“ bzw. Hinweis bei neuer Version).
- Bei verfügbarer neuer Version wird unter Linux (wenn `simply-md-update` installiert ist) direkt ein Button **„Jetzt aktualisieren“** angeboten, der das Update über den neuen Rust-Command `run_self_update` ausführt; zusätzlich steht **„Release öffnen“** bereit.
- Unit-Tests für `normalizeVersion`, `compareSemver` und `checkForUpdates` in `tests/updateCheck.test.ts` ergänzt.

## [0.9.1] - 2026-12-27
### Fixed
- Linux-Desktop-Eintrag (`scripts/install-linux.sh`) startet `simply-md` nun direkt mit `env GDK_BACKEND=x11,wayland`, damit das Backend zuverlässig vor der GTK/GDK-Initialisierung greift und das Titelleisten-Flackern unter KDE Wayland auch beim Öffnen aus Dolphin/Startmenü verschwindet.
- Ein erneuter Aufruf von `scripts/install-linux.sh` bzw. `simply-md-update` aktualisiert nun auch bei bereits aktueller Version den `.desktop`-Eintrag.

## [0.9.0] - 2026-12-27
### Added
- Automatischer Hintergrund-Updater für Linux via `systemd --user`-Timer (`--enable-auto-update`, `--disable-auto-update`) in `scripts/install-linux.sh`: prüft täglich sowie 5 Minuten nach Systemstart auf neue GitHub-Releases, aktualisiert automatisch und informiert optional per Desktop-Benachrichtigung (`--notify` via `notify-send`).
- `Swatinem/rust-cache@v2` in `.github/workflows/build.yml` integriert, um kompilierte Rust-Abhängigkeiten zwischen CI-Läufen zu cachen.

### Changed
- `.github/workflows/build.yml` in schnellen `test`-Job (bei jedem Push auf `main`) und `build`-Job (nur bei `v*`-Tags oder manuellem `workflow_dispatch`) aufgeteilt, um Buildzeiten und doppelte Release-Läufe zu reduzieren.

## [0.8.1] - 2026-12-27
### Fixed
- Titelleisten-Flackern unter Linux/KDE Wayland behoben, indem `GDK_BACKEND=x11` automatisch bevorzugt wird, sobald XWayland (`DISPLAY`) verfügbar ist und kein explizites `GDK_BACKEND` gesetzt wurde.
- Unzuverlässiges Öffnen unter Wayland behoben (`showMainWindow()` wird nun auch bei gedrosseltem `requestAnimationFrame` über einen kurzen Fallback-Timer zuverlässig ausgelöst).
- `file://`-URIs (inkl. URL-kodierter Leerzeichen wie `%20`) werden beim Öffnen über Dateimanager oder Launcher nun zuverlässig aufgelöst.

## [0.8.0] - 2026-12-27
### Added
- Linux-Installations- und Update-Skript (`scripts/install-linux.sh`) für Arch/CachyOS & andere Distributionen ohne `sudo` und ohne FUSE/AppImage:
  - Lädt und prüft automatisch das neueste GitHub-Release (`simply-md` ELF-Binary) und installiert nach `~/.local/bin/simply-md` samt Icon und `.desktop`-Eintrag.
  - Setzt auf Wunsch (`--set-default`, bei Erstinstallation automatisch) die `.md`-Dateizuordnung (`text/markdown`, `text/x-markdown`) über `xdg-mime`.
  - Richtet `simply-md-update` für schnelle 1-Befehl-Updates ein (inkl. `--check`, `--force`, `--local [PFAD]`, `--no-default` und `--uninstall`).

## [0.7.2] - 2026-12-23
### Fixed
- Schwarze und weiße Bildschirm-Aussetzer beim Scrollen unter Windows behoben, indem GPU-Compositing und DirectComposition für WebView2 deaktiviert werden (`--disable-gpu-compositing --disable-direct-composition`).

## [0.7.1] - 2026-12-14
### Changed
- `src/App.tsx` durch Auslagerung von `useDocumentTabs` (`src/hooks/useDocumentTabs.ts`) und `demoContent` (`src/lib/demoContent.ts`) verschlankt.
- `src/styles/global.css` in modulare Stylesheets (`layout.css`, `tabs-and-outline.css`, `welcome.css`, `modal.css`) aufgeteilt.
- Ungenutztes Template-Überbleibsel `src/.gitkeep` entfernt.

## [0.7.0] - 2026-12-14
### Added
- **Aktive Abschnittsmarkierung (Scroll-Spy) im Inhaltsverzeichnis:** Zeigt in allen drei Modi (**Lesen**, **Edit**, **Split**) optisch mit Akzent-Linie und Hintergrund an, in welchem Abschnitt des Dokuments man sich gerade befindet, und scrollt lange Inhaltsverzeichnisse automatisch mit.

## [0.6.3] - 2026-12-13
### Changed
- `README.md` überarbeitet: kompakte Projektbeschreibung, Tastenkürzel, Entwicklungs-/Testbefehle sowie Installationsanleitungen für Windows und Linux (inkl. CachyOS/Arch & Debian/Ubuntu).
- Windows-NSIS-Installer in `src-tauri/tauri.conf.json` auf `currentUser`-Modus und automatische deutsche/englische Systemsprache (`displayLanguageSelector: false`) vereinfacht.

## [0.6.2] - 2026-12-13
### Added
- Erweiterte Frontend-Tests für `ReaderView`, `TopBar`, `WelcomeScreen`, `ExternalChangeBanner`, `useTheme`, `useKeyboardShortcuts`, `useFileWatcher` und `pathUtils`.
- Rohe Linux-Binary (`simply-md`) wird bei Tag-Releases zusätzlich zum `.AppImage` und `.deb` direkt angehängt (ideal für CachyOS/Arch ohne FUSE).

### Fixed
- Case-sensitive Pfadnormalisierung für Linux/POSIX-Dateisysteme (`src/lib/pathUtils.ts`), während Windows-Pfade weiterhin case-insensitive verglichen werden.
- `WEBKIT_DISABLE_DMABUF_RENDERER=1` unter Linux gesetzt, um Wayland/WebKitGTK-Renderprobleme unter CachyOS/Arch zu vermeiden.

## [0.6.1] - 2026-12-13
### Added
- Automatisierte Frontend-Testsuite (`tests/`) mit **Vitest** und Coverage-Reporting (`npm run test`, `npm run test:coverage`) für Markdown-Rendering, Übersetzungen und UI-Komponenten.
- Rust-Unit-Tests (`cargo test`) in `src-tauri/src/lib.rs` für CLI-Pfadauflösung, File-Watcher-Filter, URL-Validierung und App-Metadaten.
- Automatische Testausführung in `.github/workflows/build.yml` integriert.

## [0.6.0] - 2026-12-13
### Added
- **Bidirektionaler Klick- & Cursor-Fokus-Sync im Split-Modus:**
  - Klicken oder Navigieren im Code rechts hebt den zugehörigen gerenderten Block links mit Akzent-Linie & Schimmer hervor und scrollt ihn bei Bedarf ins Sichtfeld.
  - Klicken auf einen Absatz, eine Überschrift oder Tabelle links setzt den Cursor rechts direkt in die passende Markdown-Zeile und hebt diese samt Zeilennummer hervor.

## [0.5.0] - 2026-12-13
### Added
- Bidirektionales, zeilensynchrones Scrollen im **Split-Modus** über Quellzeilen-Anker (`data-source-line`).

### Changed
- Im **Split-Modus** wird die gerenderte Vorschau nun links und der Markdown-Quelltext rechts angezeigt.

## [0.4.1] - 2026-12-13
### Changed
- Checkboxen „Run simply-md“ und „Create desktop shortcut“ über einen NSIS-Hook aus der Abschlussseite des Windows-Installers entfernt.

## [0.4.0] - 2026-12-13
### Added
- **Single-Instance-Modus mit Tabs:** Weitere per Doppelklick, „Öffnen mit“ oder Drag & Drop geöffnete Markdown-Dateien öffnen sich direkt als neuer Tab in derselben laufenden Instanz.
- Neue Tab-Leiste unterhalb der TopBar mit `+`-Button, Schließen per `×` / Mittelklick / `Strg+W` sowie Tab-Wechsel per `Strg+Tab` / `Strg+Shift+Tab`.

## [0.3.0] - 2026-12-13
### Added
- Neuer **„Über simply-md“**-Dialog (über das Info-Symbol in der TopBar) mit App-Details, Links zu GitHub / Releases / Fehler melden, direktem Öffnen des App-Ordners sowie System-Diagnose & Lizenzhinweis.

### Changed
- Das Inhaltsverzeichnis (Outline-Sidebar) ist beim Start nun standardmäßig geöffnet und merkt sich den Ein-/Aus-Zustand.

### Fixed
- Zuverlässiges, sanftes Scrollen beim Klick auf Überschriften im Inhaltsverzeichnis für alle drei Modi (Lesen, Edit, Split).
- Schwarzes Fenster beim Verschieben auf Windows-HDR-Monitore durch WebView2-Farbprofil- & Occlusion-Flags behoben.

## [0.2.4] - 2026-12-13
### Fixed
- Start-Flackern beim direkten Öffnen von Markdown-Dateien und weißen WebView-Blitz im Dark Mode behoben, indem das Fenster erst nach geladener Datei und gesetztem Theme eingeblendet wird.

## [0.2.3] - 2026-12-13
### Changed
- Sprach-Umschalter aus der TopBar entfernt; die Sprache (Deutsch/Englisch) wird automatisch anhand der Systemsprache gewählt.

## [0.2.2] - 2026-12-13
### Changed
- Beschriftung des visuellen Bearbeitungsmodus in der Oberfläche von `WYSIWYG` auf `Edit` umbenannt.

## [0.2.1] - 2026-12-13
### Fixed
- Schlankes, theme-angepasstes Scrollbar-Design (`color-scheme` + dezente Custom-Scrollbars) für Light- und Dark-Mode ergänzt.
- Horizontales Scrollen am Hauptfenster verhindert: Überbreite Tabellen scrollen nun sauber in ihrem eigenen Container, und langer Inline-Code bricht um.

## [0.2.0] - 2026-12-13
### Added
- Tauri-v2-Desktop-App (`simply-md`) mit Rust-Backend für Dateisystemzugriff, CLI-Argument-Öffnung („Öffnen mit“) und nativem Drag & Drop.
- Minimalistischer Lese-Modus mit GitHub Flavored Markdown (Tabellen, Aufgabenlisten, Zitate, Syntax-Highlighting mit Copy-Button).
- Nahtlos umschaltbare Bearbeitungsmodi: **WYSIWYG-Editor** (TipTap) und **Split-View** (CodeMirror 6 + Live-Vorschau).
- Ein-/ausblendbares Inhaltsverzeichnis (`Strg+B`), Live-Suche im Dokument (`Strg+F`) und Auto-Reload bei externen Dateiänderungen (inkl. Konflikt-Banner bei ungespeicherten Änderungen).
- Light-, Dark- und System-Theme sowie automatische Sprach-Erkennung & Umschaltung (Deutsch / Englisch).
- GitHub-Actions-Workflow (`.github/workflows/build.yml`) für automatische Windows- und Linux-Builds.

## [0.1.0] - 2026-12-13
### Added
- Initiales Projekt-Setup für `simply-md` aus dem Basis-Template erstellt.
- MIT-Lizenz (`LICENSE`), aktualisierte `README.md` und Tauri-v2-`.gitignore` ergänzt.
