# simply-md

> Ein moderner, minimalistischer und extrem schneller Markdown-Viewer mit optionaler Bearbeitung (WYSIWYG & Split-View) für Windows und Linux – als portable Einzeldatei.

---

## ✨ Features

- **Blitzschneller Lese-Modus (Standard):** Zentrierte, augenfreundliche Typografie mit GitHub Flavored Markdown (Tabellen, Aufgabenlisten, Zitate, Code-Highlighting mit Copy-Button).
- **Nahtloses Bearbeiten:** Umschaltbar zwischen **Lese-Modus**, **WYSIWYG-Editor** und **Quelltext / Split-View**.
- **Inhaltsverzeichnis (Outline-Sidebar):** Ein-/ausblendbare Gliederung mit direkter Sprungnavigation.
- **Suche in der Datei (`Strg+F`):** Schnelle Live-Suche mit Treffer-Highlighting und Vor-/Zurück-Navigation.
- **Auto-Reload:** Erkennt externe Änderungen an der geöffneten `.md`-Datei automatisch, ohne ungespeicherte eigene Änderungen zu überschreiben.
- **Schnelles Öffnen:** Per Drag & Drop, Datei-Dialog (`Strg+O`) oder direkt über „Öffnen mit“ / CLI-Argument.
- **Design & Sprache:** Light-, Dark- und System-Theme sowie Deutsch & Englisch (automatisch nach Systemsprache, umschaltbar).

---

## 🛠️ Tech-Stack & Voraussetzungen

- **Desktop-Shell & Dateisystem:** Tauri v2 (Rust)
- **Frontend:** React, TypeScript, Vite
- **Markdown & Editoren:** `marked`, `highlight.js`, `DOMPurify`, TipTap v2 (`tiptap-markdown`), CodeMirror 6
- **System-Abhängigkeiten zum Entwickeln:** Node.js (20+), Rust (`cargo`/`rustc`) sowie plattformspezifische Build-Tools (Windows: Visual Studio C++ Build Tools; Linux: WebKitGTK-Entwicklungspakete)
- **Linux / CachyOS (Arch):** Für das Ausführen wird `webkit2gtk-4.1` benötigt (für `.AppImage` optional `fuse2`; alternativ steht die direkte Linux-Binary `simply-md` im Release bereit).

---

## 🚀 Installation & Setup

1. **Repository klonen:**
   ```bash
   git clone https://github.com/WhiteSephi/simply-md.git
   cd simply-md
   ```

2. **Abhängigkeiten installieren:**
   ```bash
   npm install
   ```

---

## 💻 Verwendung / Starten

- **Entwicklungsmodus (Desktop-App):**
  ```bash
  npm run tauri dev
  ```
- **Produktiven Build (portable Binary) erstellen:**
  ```bash
  npm run tauri build
  ```

---

## 📂 Projektstruktur

```text
.
├── .github/workflows/   # CI-Workflows für Windows & Linux Builds
├── src/                 # React/TypeScript-Frontend
├── src-tauri/           # Rust-Backend & Tauri-Konfiguration
├── LICENSE              # MIT-Lizenz
└── CHANGELOG.md         # Chronologische Änderungshistorie
```

---

## 🤖 KI-Hinweis / AI Disclosure

> Dieses Projekt wurde mit KI-Unterstützung (Google Antigravity) entwickelt. Feedback und Verbesserungsvorschläge sind willkommen!  
> *Developed with AI assistance. Feedback and contributions are welcome.*
