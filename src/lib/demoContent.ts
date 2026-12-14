import { Locale } from '../types';

export const DEMO_MARKDOWN_DE = `# Willkommen bei simply-md

Ein schneller, minimalistischer **Markdown-Viewer & Editor** für Windows und Linux.

## Warum simply-md?

- **Blitzschneller Lese-Modus:** Öffne \`.md\`-Dateien direkt per Doppelklick, Drag & Drop oder CLI.
- **Nahtloses Bearbeiten:** Wechsle jederzeit zwischen **Lesen**, **Edit** und **Split-View**.
- **Auto-Reload:** Externe Änderungen (z. B. durch einen Editor oder KI-Agenten) werden sofort erkannt.

### Aufgabenliste

- [x] Lese-Modus mit edler Typografie
- [x] Inhaltsverzeichnis & Suche (\`Strg+F\`)
- [ ] Eigene Markdown-Notizen ausprobieren

### Codebeispiel

\`\`\`typescript
function greet(name: string): string {
  return \`Hallo, \${name}!\`;
}
\`\`\`

### Tabelle

| Modus | Tastenkürzel | Beschreibung |
| :--- | :--- | :--- |
| Lesen | \`Strg+1\` | Fokussiertes Lesen |
| Edit | \`Strg+2\` | Visuelles Bearbeiten |
| Split | \`Strg+3\` | Quelltext & Live-Vorschau |
`;

export const DEMO_MARKDOWN_EN = `# Welcome to simply-md

A fast, minimalist **Markdown viewer & editor** for Windows and Linux.

## Why simply-md?

- **Instant Read Mode:** Open \`.md\` files via double-click, drag & drop, or CLI.
- **Seamless Editing:** Switch anytime between **Read**, **Edit**, and **Split View**.
- **Auto-Reload:** External changes are detected automatically without losing unsaved edits.

### Task List

- [x] Clean reading typography
- [x] Outline sidebar & in-file search (\`Ctrl+F\`)
- [ ] Try editing this document

### Code Example

\`\`\`typescript
function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
\`\`\`

### Table

| Mode | Shortcut | Description |
| :--- | :--- | :--- |
| Read | \`Ctrl+1\` | Distraction-free reading |
| Edit | \`Ctrl+2\` | Visual editing |
| Split | \`Ctrl+3\` | Source & live preview |
`;

export function getDemoMarkdown(locale: Locale): string {
  return locale === 'de' ? DEMO_MARKDOWN_DE : DEMO_MARKDOWN_EN;
}
