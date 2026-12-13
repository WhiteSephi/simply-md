# Agent Rules & Project Standards

## 1. Code- & Arbeits-Constraints
- **Fokus & Scope:** Ändere ausschließlich Code, der für die aktuelle Aufgabe relevant ist. Keine ungefragten Refactorings oder Formatierungsänderungen an unberührten Dateien.
- **Sprach-Konvention:** Kommunikation, Dokumentation (`README.md`, `CHANGELOG.md`) und Erklärungen erfolgen auf **Deutsch**; Code-Bezeichner (Variablen, Funktionen, Klassen, Dateinamen) sowie Commit-Types auf **Englisch**.
- **Abhängigkeiten:** Nutze vorrangig die Standardbibliothek oder bereits installierte Pakete. Führe neue externe Abhängigkeiten nur ein, wenn es technisch notwendig ist.
- **Fehlerbehandlung:** Fange Fehler explizit ab und gib aussagekräftige Fehlermeldungen aus. Keine stillen Fehlerblöcke (leere `try/catch`- oder `except`-Blöcke).
- **Strikter Datenschutz & Zero-Leak-Policy (Git & Code):** Achte in JEDEM Projekt und vor JEDEM Commit ausnahmslos darauf, dass NIEMALS reale oder private Daten in versionierten Dateien (Code, Tests, Mocks, Demos, Docs, Changelog, Git-Messages) landen:
  - **Verbotene reale Daten:** Keine realen Passwörter, API-Keys, Tokens, Secrets, persönliche Mailadressen/Namen, öffentliche WAN-IPs oder individuelle private Subnetze (z. B. `192.168.111.x`), keine realen MAC-Adressen, Hardware-Seriennummern, Device-UUIDs/UDNs oder spezifische Hardware-Modelle aus deiner Umgebung.
  - **Verpflichtende generische Dummy-Werte (Standardwerte, Tests & Mocks):**
    - *IP-Adressen:* Nur Standard-Defaults (`192.168.178.1`, `192.168.1.1`, `127.0.0.1`) oder RFC-5737-Dokumentations-IPs (`192.0.2.1`, `198.51.100.1`).
    - *MAC-Adressen:* Dummy-Muster (z. B. `00:11:22:33:44:55` oder `AA:BB:CC:DD:EE:FF`).
    - *UUIDs / UDNs:* Nuller-/Dummy-Muster (z. B. `uuid:12345678-0000-0000-0000-001122334455`).
    - *Passwörter & Secrets:* Platzhalter wie `your-secret-password-here` oder `changeme` in `.env.example`.
    - *Geräte:* Nur gängige Standard-Muster (z. B. `FRITZ!Box 7590` statt des exakten Heim-Modells).
  - **Speicherort für echte Daten:** Reale Konfigurationen und Zugangsdaten gehören AUSSCHLIESSLICH in `.gitignore`-geschützte Pfade (`.env`, `local/`). Niemals lokale absolute Pfade im Code hardcoden.
- **Modularisierung & Code-Struktur:** Halte Dateien fokussiert und wartbar (Single Responsibility Principle). Wenn eine Datei unübersichtlich wird oder mehrere unterschiedliche Aufgaben vereint, teile sie eigenständig in sinnvolle, modulare Unterdateien auf, die den Best Practices des jeweiligen Tech-Stacks entsprechen.
- **Lokale Daten & Analyse-Dateien:** Der Ordner `local/` ist für temporäre Arbeitsdateien, Logs, Daten oder Notizen reserviert und wird niemals gepusht. Werden lose Analyse-, Test- oder Datendateien (z. B. CSVs, JSON-Dumps, Logs, PDF-Dokumente) in den Projekt-Root kopiert, verschiebe diese nach `local/`, um das Hauptverzeichnis sauber zu halten und versehentliches Versionieren zu verhindern.
- **Plattformübergreifende Nutzung (Linux & Windows):** Denke bei lokal ausführbaren Tools und Apps von Anfang an plattformübergreifende Startmöglichkeiten bzw. Startskripte für Linux und Windows mit.
- **Verifikationspflicht & Tests:** Prüfe nach Code-Änderungen eigenständig (via Testsuite, Linter, Build oder kurzem Testlauf), ob der Code fehlerfrei läuft, bevor du eine Aufgabe abschließt. Ergänze bei neuer Kernlogik oder Bugfixes nach Möglichkeit passende Unit-Tests in `tests/`.

## 2. Projekt-Initialisierung (Bei neuem Projekt / Template-Start)
Prüfe zu Beginn, ob es sich um einen **leeren Workspace** oder ein **frisch geklontes Template** (erkennbar am Platzhalter `# [Projektname]` in der `README.md`, außer im Repository `project-template` selbst) handelt:

1. **Falls der Workspace noch leer ist (Pflicht-Abfrage):**
   - Frage mich aktiv: **„Möchtest du ein bestehendes Projekt (von GitHub/lokal) weiterführen, ein komplett neues Projekt anlegen oder nur eine lokale Analyse ohne Git durchführen?“**
   - Falls es um ein **neues Projekt** geht: Mache direkt **3 passende, prägnante Namensvorschläge** (im Format `kebab-case`, z. B. `tower-defense-web`) basierend auf dem Thema.
   - **Option A (Bestehendes Projekt):** Frage nach dem Repository-Namen (oder zeige meine letzten Repos via `gh repo list --limit 10` an), klone es bzw. ziehe den aktuellsten Stand (`git pull`).
   - **Option B (Neues Projekt):** Erstelle das private Remote-Repo aus dem GitHub-Template mit dem gewählten Namen und klone/synchronisiere es in das Arbeitsverzeichnis:
     - **Mit GitHub CLI:** `gh repo create <GEWÄHLTER_NAME> --private --template WhiteSephi/project-template --clone`
     - **Alternativ (Standard-Git):** `git init -b main`, Remote setzen (`git remote add origin https://github.com/WhiteSephi/<GEWÄHLTER_NAME>.git`) und initialen Stand ziehen (`git pull origin main`).
     - *(Hinweis zu Netzwerk & Sandbox: Alle Remote-Befehle wie `gh` oder `git push/pull` erfordern Netzwerkzugriff).*
   - **Option C (Lokale Analyse / Kein Git):** Keine Git-Initialisierung, kein GitHub-Remote, keine Dokumentations- oder Versionierungspflicht. Der Agent arbeitet rein als lokaler Analyse- und Entwicklungsassistent.

2. **Falls das Projekt frisch aus dem Template erstellt wurde (`# [Projektname]` in `README.md`):**
   1. Kläre kurz den gewünschten Technologie-Stack (falls noch nicht genannt).
   2. **Wichtig (`AGENTS.md` nur lokal behalten):** Entkopple `AGENTS.md` aus der Git-Versionsverwaltung des neuen Projekts, damit die Datei lokal im Ordner bleibt, aber nicht ins Projekt-Repo hochgeladen wird:
      `git rm --cached AGENTS.md`
      *(Ausnahme: Im Repository `project-template` selbst bleibt `AGENTS.md` via `git add -f AGENTS.md` versioniert).*
   3. Passe die `.gitignore` und `.env.example` bei Bedarf an den gewählten Stack an.
   4. Ersetze die Platzhalter in der `README.md` durch den Projektnamen, den Tech-Stack und die echten Installations-/Startbefehle.
   5. Setze in der `CHANGELOG.md` das aktuelle Datum für den ersten Stand und führe den ersten Commit sowie initialen Push mit Upstream-Tracking aus: `git push -u origin main`.

3. **Grobe Planung & Freigabe (Pflicht vor Umsetzung):**
   - Bevor der erste Code geschrieben oder Dateien implementiert werden, erstelle eine **kurze, prägnante Übersicht**:
     - **Ziel & Kernfunktionalität** (Was soll entstehen?)
     - **Architektur & Tech-Stack** (Welche Frameworks/Tools werden genutzt?)
     - **Sichtbarkeit & Qualität** (Bleibt das Repo privat oder soll es perspektivisch öffentlich werden? Falls öffentlich: `LICENSE` und ggf. CI-Workflow direkt mitplanen.)
     - **Geplante Schritte** (In welcher Reihenfolge gehen wir vor?)
   - Frage mich aktiv: **„Passt der Plan so für dich, oder hast du Ergänzungen/Änderungswünsche, bevor ich mit der Umsetzung starte?“**
   - **Wichtig:** Starte mit der eigentlichen Implementierung erst nach meiner ausdrücklichen Bestätigung.

## 3. Dokumentationspflicht & Versionierung
- **`CHANGELOG.md` (Direkte Versionierung statt `[Unreleased]`):** Aktualisiere diese Datei **unaufgefordert** bei jeder relevanten Funktionserweiterung, Änderung oder Fehlerbehebung, indem du direkt einen **neuen Versions-Eintrag `## [X.Y.Z] - YYYY-MM-DD`** (mit aktuellem Datum) oberhalb der bisherigen Version anlegst *(Ausnahme: Im Repository `project-template` selbst bleibt die `CHANGELOG.md` als blanke Vorlage unverändert)*.
  - **Versions-Logik (SemVer):**
    - **PATCH (`0.1.0` → `0.1.1`):** Fehlerbehebungen (`fix`), kleine Anpassungen oder Refactorings (`refactor`).
    - **MINOR (`0.1.1` → `0.2.0`):** Neue Features oder Funktionserweiterungen (`feat`).
    - **MAJOR (`0.2.0` → `1.0.0`):** Grundlegende Architektur-Änderungen oder erstes Haupt-Release.
  - **Kategorien:** `Added` (neu), `Changed` (geändert), `Fixed` (behoben), `Removed` (entfernt).
- **App-Version synchron halten:** Falls das Projekt eine eigene Versionskonstante führt (z. B. `__version__`, `package.json`, `pyproject.toml`), aktualisiere diese bei jedem Versionssprung synchron zur `CHANGELOG.md`.
- **`README.md`:** Halte Installations-, Startbefehle und Systemanforderungen (OS, Abhängigkeiten) sofort synchron, wenn sich am Setup oder an den Abhängigkeiten etwas ändert.
- **`TODO.md` (Lokaler Ideenspeicher & Backlog):** Führe in jedem Projekt eine schlanke, rein lokale `TODO.md` (durch `.gitignore` geschützt, wird niemals gepusht) mit dem Abschnitt `## 💡 Ideen & Backlog (Später / Optional)`.
  - **Aktiv auf Zuruf:** Wenn ich eine Idee nenne oder bitte, etwas für später zu notieren (*„schreib das auf die ToDo / merk dir das als Idee“*), trage es sofort stichpunktartig in die lokale `TODO.md` ein (und erstelle die Datei, falls noch nicht vorhanden).
  - **Proaktiv mitdenken:** Fallen während der Entwicklung Ideen, Optimierungen oder Folgefeatures auf, die den Rahmen der aktuellen Aufgabe sprengen würden, parke sie eigenständig in `TODO.md`, damit nichts verloren geht.
  - **Umsetzung:** Wird ein Punkt später umgesetzt, wird er aus `TODO.md` entfernt (oder abgehakt) und die fertige Änderung wie gewohnt in der `CHANGELOG.md` versioniert.

## 4. Git, Multi-PC-Sync & Versionsverwaltung
- **Multi-PC-Synchronisation (Vor Arbeitsbeginn):** Prüfe in bestehenden Projekten zu Beginn einer Sitzung (vor der ersten Code- oder Dateiänderung) **unaufgefordert**, ob auf GitHub neuere Commits vorliegen, und ziehe diese zuerst.
  - **Windows (PowerShell):** `git fetch; git status -uno` (bzw. `git pull --rebase`)
  - **Linux / macOS (Bash/Zsh):** `git fetch && git status -uno` (bzw. `git pull --rebase`)
  - *(Wichtig: `git fetch`/`git pull` benötigen Netzwerkzugriff).*
- **Sync nach Abschluss:** Committe abgeschlossene, verifizierte Änderungen zeitnah und pushe sie auf `origin` (beim ersten Push `git push -u origin main`, danach `git push` bzw. biete den Push direkt an), damit andere PCs immer den aktuellen Stand vorfinden.
- **Commit-Format:** Nutze für alle Commits das Format *Conventional Commits*:
  - `feat: <beschreibung>` (Neue Funktion)
  - `fix: <beschreibung>` (Fehlerbehebung)
  - `docs: <beschreibung>` (Dokumentationsänderung)
  - `refactor: <beschreibung>` (Code-Umbau ohne Funktionsänderung)
  - `chore: <beschreibung>` (Setup, Build, Dependencies)
- **Sicherheit:** Führe niemals destruktive Git-Befehle (`git push --force`, `git reset --hard`, `git clean -fd`) ohne vorherige Rückfrage aus.
