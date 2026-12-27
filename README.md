# simply-md

> Ein moderner, minimalistischer und extrem schneller Markdown-Viewer mit optionaler Bearbeitung (**Edit** & **Split-View**) für **Windows** und **Linux** – kompakt (~10 MB), 100 % lokal und ohne Telemetrie.

[![Downloads](https://img.shields.io/github/downloads/WhiteSephi/simply-md/total?style=flat-square)](https://github.com/WhiteSephi/simply-md/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

---

## ✨ Features

- **Blitzschneller Lese-Modus (Standard):** Zentrierte, augenfreundliche Typografie mit GitHub Flavored Markdown (Tabellen, Aufgabenlisten, Zitate, Syntax-Highlighting mit Copy-Button).
- **Nahtloses Bearbeiten:** Jederzeit umschaltbar zwischen **Lesen**, **Edit** (visueller Editor) und **Split** (gerenderte Vorschau links, Markdown-Code rechts).
- **Synchroner Split-Modus:** Zeilensynchrones Scrollen in beide Richtungen sowie bidirektionaler Klick- & Cursor-Fokus-Sync.
- **Single-Instance mit Tabs:** Weitere `.md`-Dateien öffnen sich per Doppelklick, „Öffnen mit“ oder Drag & Drop direkt als neuer Tab im selben Fenster.
- **Inhaltsverzeichnis & Suche:** Ein-/ausblendbare Outline-Sidebar mit direkter Sprungnavigation und Live-Suche (`Strg+F`).
- **Auto-Reload:** Erkennt externe Änderungen (z. B. durch andere Editoren oder KI-Agenten) automatisch, ohne ungespeicherte eigene Änderungen zu überschreiben.
- **Design & Sprache:** Light-, Dark- und System-Theme sowie automatische Sprach-Erkennung (Deutsch / Englisch).

---

## 📥 Installation (Windows & Linux)

Die fertigen Dateien findest du auf der [**GitHub-Releases-Seite**](https://github.com/WhiteSephi/simply-md/releases).

### 🪟 Windows
- **Setup-Installer (empfohlen):** `simply-md_*_x64-setup.exe` herunterladen und ausführen. Installiert sauber ins Benutzerverzeichnis (`%LOCALAPPDATA%\simply-md`, keine Admin-Rechte nötig, Updates einfach drüberinstallieren).
- **Portabel (ohne Installation):** `simply-md.exe` herunterladen und an einem beliebigen Ort ablegen.
- **Als Standard für `.md` festlegen:** Rechtsklick auf eine `.md`-Datei → **Öffnen mit** → **Andere App auswählen** → `simply-md` → **Immer**.

### 🐧 Linux
- **Arch Linux / CachyOS (empfohlen – ohne `sudo` & ohne FUSE):**
  - Voraussetzung: `webkit2gtk-4.1` (`sudo pacman -S webkit2gtk-4.1`)
  - **Schnellinstallation inkl. `.md`-Verknüpfung & 1-Befehl-Updater:**
    ```bash
    ./scripts/install-linux.sh --set-default
    ```
    Installiert `simply-md` nach `~/.local/bin/simply-md`, legt Desktop-Eintrag & Icon im Benutzerverzeichnis an, setzt `simply-md` als Standard-App für `.md`-Dateien und richtet `simply-md-update` ein.
  - **Einfache Updates & Verwaltung:**
    ```bash
    simply-md-update                        # Aktualisiert auf das neueste GitHub-Release
    simply-md-update --check                # Prüft nur, ob ein Update verfügbar ist
    simply-md-update --enable-auto-update   # Aktiviert tägliche Hintergrund-Updates (systemd-User-Timer)
    simply-md-update --disable-auto-update  # Deaktiviert den Auto-Update-Timer
    simply-md-update --local                # Installiert einen lokalen Build (src-tauri/target/release/simply-md)
    simply-md-update --uninstall            # Entfernt App, Updater, Timer, Icon und Desktop-Eintrag
    ```
  - **Manuell (direkte Binary):** `simply-md` herunterladen, ausführbar machen (`chmod +x simply-md`) und starten (`./simply-md`).
  - **AppImage:** `simply-md_*.AppImage` herunterladen (benötigt ggf. `fuse2`: `sudo pacman -S fuse2`), `chmod +x simply-md_*.AppImage && ./simply-md_*.AppImage`.
- **Debian / Ubuntu:**
  ```bash
  sudo apt install ./simply-md_*_amd64.deb
  ```
- **Universell (AppImage):**
  ```bash
  chmod +x simply-md_*.AppImage
  ./simply-md_*.AppImage
  ```

---

## ⌨️ Tastenkürzel

| Kürzel | Aktion |
| :--- | :--- |
| `Strg+O` | Datei öffnen |
| `Strg+N` | Neuen Tab erstellen |
| `Strg+S` | Speichern |
| `Strg+W` | Aktiven Tab schließen |
| `Strg+Tab` / `Strg+Shift+Tab` | Zwischen Tabs wechseln |
| `Strg+F` | Im Dokument suchen |
| `Strg+B` | Inhaltsverzeichnis ein-/ausblenden |
| `Strg+1` / `Strg+2` / `Strg+3` | Modus wechseln (**Lesen** / **Edit** / **Split**) |

---

## 🛠️ Entwicklung & Tests

**Voraussetzungen:** Node.js (20+), Rust (`cargo`/`rustc`) sowie plattformspezifische Build-Tools (Windows: Visual Studio C++ Build Tools; Linux: `libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`).

```bash
# Repository klonen & Abhängigkeiten installieren
git clone https://github.com/WhiteSephi/simply-md.git
cd simply-md
npm install

# Entwicklungsmodus starten
npm run tauri dev

# Tests & Coverage ausführen
npm test
npm run test:coverage
cargo test --manifest-path src-tauri/Cargo.toml

# Produktiven Build erzeugen
npm run tauri build
```

---

## 📄 Lizenz & KI-Hinweis

- **Lizenz:** [MIT](LICENSE)
- **KI-Hinweis / AI Disclosure:** Dieses Projekt wurde mit KI-Unterstützung (Google Antigravity) entwickelt. Feedback und Verbesserungsvorschläge sind willkommen!  
  *Developed with AI assistance. Feedback and contributions are welcome.*
