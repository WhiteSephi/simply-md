#!/usr/bin/env bash
set -euo pipefail

REPO="WhiteSephi/simply-md"
API_LATEST_URL="https://api.github.com/repos/${REPO}/releases/latest"
RAW_ICON_URL="https://raw.githubusercontent.com/${REPO}/main/src-tauri/icons/128x128.png"

BIN_DIR="$HOME/.local/bin"
BIN_PATH="$BIN_DIR/simply-md"
UPDATER_PATH="$BIN_DIR/simply-md-update"
APP_DIR="$HOME/.local/share/applications"
DESKTOP_PATH="$APP_DIR/simply-md.desktop"
ICON_DIR="$HOME/.local/share/icons/hicolor/128x128/apps"
ICON_PATH="$ICON_DIR/simply-md.png"
STATE_DIR="$HOME/.local/share/simply-md"
VERSION_FILE="$STATE_DIR/version"
SYSTEMD_USER_DIR="$HOME/.config/systemd/user"
SERVICE_PATH="$SYSTEMD_USER_DIR/simply-md-update.service"
TIMER_PATH="$SYSTEMD_USER_DIR/simply-md-update.timer"

MODE="release"
LOCAL_BIN=""
CHECK_ONLY=false
FORCE=false
SET_DEFAULT_MODE="auto"
UNINSTALL=false
NOTIFY=false
ENABLE_AUTO_UPDATE=false
DISABLE_AUTO_UPDATE=false

SCRIPT_SOURCE="${BASH_SOURCE[0]}"
SCRIPT_DIR="$(cd "$(dirname "$SCRIPT_SOURCE")" && pwd)"
SELF_PATH="$(realpath "$SCRIPT_SOURCE")"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." 2>/dev/null && pwd || true)"

TEMP_DIR=""

cleanup() {
    if [[ -n "$TEMP_DIR" && -d "$TEMP_DIR" ]]; then
        rm -rf "$TEMP_DIR"
    fi
}
trap cleanup EXIT

print_help() {
    cat <<'EOF'
Verwendung: simply-md-update [OPTIONEN]
       oder: ./scripts/install-linux.sh [OPTIONEN]

Installiert und aktualisiert simply-md im Benutzerverzeichnis (~/.local)
ohne sudo und ohne FUSE/AppImage.

Optionen:
  --release         Installiert/aktualisiert das neueste GitHub-Release (Standard)
  --local [PFAD]    Installiert eine lokal gebaute Binary
                    (Standard: src-tauri/target/release/simply-md)
  --check           Prüft nur, ob ein neues GitHub-Release verfügbar ist
                    (Exit-Code: 0 = aktuell, 10 = Update verfügbar)
  --force           Erzwingt die Neuinstallation auch bei gleicher Version
  --set-default          Setzt simply-md als Standard-App für .md-Dateien
  --no-default           Ändert die .md-Standardzuordnung nicht
  --notify               Zeigt bei installiertem Update eine Desktop-Benachrichtigung
  --enable-auto-update   Richtet einen täglichen systemd-Benutzer-Timer für Auto-Updates ein
  --disable-auto-update  Deaktiviert und entfernt den systemd-Benutzer-Timer
  --uninstall            Entfernt simply-md, Updater, Auto-Update-Timer, Desktop-Eintrag, Icon und Status
  -h, --help             Zeigt diese Hilfe an
EOF
}

parse_args() {
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --release)
                MODE="release"
                shift
                ;;
            --local)
                MODE="local"
                if [[ $# -ge 2 && "$2" != -* ]]; then
                    LOCAL_BIN="$2"
                    shift 2
                else
                    shift
                fi
                ;;
            --check)
                CHECK_ONLY=true
                shift
                ;;
            --force)
                FORCE=true
                shift
                ;;
            --set-default)
                SET_DEFAULT_MODE="yes"
                shift
                ;;
            --no-default)
                SET_DEFAULT_MODE="no"
                shift
                ;;
            --notify)
                NOTIFY=true
                shift
                ;;
            --enable-auto-update)
                ENABLE_AUTO_UPDATE=true
                shift
                ;;
            --disable-auto-update)
                DISABLE_AUTO_UPDATE=true
                shift
                ;;
            --uninstall)
                UNINSTALL=true
                shift
                ;;
            -h|--help)
                print_help
                exit 0
                ;;
            *)
                echo "Fehler: Unbekannte Option '$1'." >&2
                echo "Mit --help anzeigen, welche Optionen verfügbar sind." >&2
                exit 1
                ;;
        esac
    done
}

get_installed_version() {
    if [[ -f "$VERSION_FILE" ]]; then
        tr -d '[:space:]' < "$VERSION_FILE"
    else
        echo ""
    fi
}

refresh_desktop_caches() {
    if command -v update-desktop-database >/dev/null 2>&1; then
        update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
    fi
    if command -v kbuildsycoca6 >/dev/null 2>&1; then
        kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
    fi
}

remove_auto_update_timer() {
    if command -v systemctl >/dev/null 2>&1; then
        systemctl --user disable --now simply-md-update.timer >/dev/null 2>&1 || true
    fi
    rm -f "$SERVICE_PATH" "$TIMER_PATH"
    if command -v systemctl >/dev/null 2>&1; then
        systemctl --user daemon-reload >/dev/null 2>&1 || true
    fi
}

enable_auto_update_timer() {
    if ! command -v systemctl >/dev/null 2>&1; then
        echo "Fehler: 'systemctl' wurde nicht gefunden. Auto-Update-Timer konnte nicht eingerichtet werden." >&2
        exit 1
    fi

    mkdir -p "$SYSTEMD_USER_DIR"

    cat > "$SERVICE_PATH" <<EOF
[Unit]
Description=simply-md Update über GitHub Releases
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=%h/.local/bin/simply-md-update --notify
EOF

    cat > "$TIMER_PATH" <<EOF
[Unit]
Description=Tägliche Update-Prüfung für simply-md

[Timer]
OnBootSec=5min
OnUnitActiveSec=1d
Persistent=true

[Install]
WantedBy=timers.target
EOF

    systemctl --user daemon-reload
    systemctl --user enable --now simply-md-update.timer
    echo "Auto-Update-Timer aktiviert (prüft täglich sowie 5 Min. nach Systemstart)."
}

send_update_notification() {
    local target_version="$1"
    if [[ "$NOTIFY" == "true" ]] && command -v notify-send >/dev/null 2>&1; then
        notify-send -a "simply-md" -i simply-md "simply-md aktualisiert" "Version ${target_version} wurde installiert." >/dev/null 2>&1 || true
    fi
}

do_uninstall() {
    echo "Entferne simply-md aus dem Benutzerverzeichnis..."
    remove_auto_update_timer
    rm -f "$BIN_PATH" "$UPDATER_PATH" "$DESKTOP_PATH" "$ICON_PATH"
    rm -rf "$STATE_DIR"
    refresh_desktop_caches
    echo "Deinstallation abgeschlossen."
}

fetch_latest_release_info() {
    local json
    if ! command -v curl >/dev/null 2>&1; then
        echo "Fehler: 'curl' wird benötigt, ist aber nicht installiert." >&2
        exit 1
    fi

    if ! json="$(curl -fsSL "$API_LATEST_URL")"; then
        echo "Fehler: Konnte das neueste Release von GitHub (${API_LATEST_URL}) nicht abrufen." >&2
        exit 1
    fi

    if command -v jq >/dev/null 2>&1; then
        LATEST_TAG="$(printf '%s' "$json" | jq -r '.tag_name // empty')"
        DOWNLOAD_URL="$(printf '%s' "$json" | jq -r '.assets[]? | select(.name == "simply-md") | .browser_download_url' | head -n 1)"
    else
        LATEST_TAG="$(printf '%s' "$json" | grep -m 1 '"tag_name"' | sed -E 's/.*"tag_name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/')"
        DOWNLOAD_URL="$(printf '%s' "$json" | grep -m 1 '"browser_download_url".*/simply-md"' | sed -E 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/')"
    fi

    if [[ -z "$LATEST_TAG" ]]; then
        echo "Fehler: Release-Tag konnte nicht aus der GitHub-Antwort gelesen werden." >&2
        exit 1
    fi
}

verify_elf_binary() {
    local file_path="$1"
    if [[ ! -s "$file_path" ]]; then
        echo "Fehler: Die Datei '$file_path' ist leer oder existiert nicht." >&2
        exit 1
    fi

    local magic
    magic="$(od -An -tx1 -N4 "$file_path" | tr -d '[:space:]')"
    if [[ "$magic" != "7f454c46" ]]; then
        echo "Fehler: Die Datei '$file_path' ist keine gültige Linux-ELF-Binary." >&2
        exit 1
    fi
}

install_icon() {
    local repo_icon=""
    if [[ -n "$REPO_ROOT" && -f "$REPO_ROOT/src-tauri/icons/128x128.png" ]]; then
        repo_icon="$REPO_ROOT/src-tauri/icons/128x128.png"
    fi

    if [[ -n "$repo_icon" ]]; then
        install -Dm644 "$repo_icon" "$ICON_PATH"
    else
        mkdir -p "$ICON_DIR"
        if ! curl -fsSL "$RAW_ICON_URL" -o "$TEMP_DIR/simply-md.png"; then
            echo "Warnung: Icon konnte nicht von GitHub geladen werden (${RAW_ICON_URL})." >&2
            return 0
        fi
        install -Dm644 "$TEMP_DIR/simply-md.png" "$ICON_PATH"
    fi
}

write_desktop_entry() {
    mkdir -p "$APP_DIR"
    cat > "$DESKTOP_PATH" <<EOF
[Desktop Entry]
Type=Application
Name=simply-md
GenericName=Markdown Viewer & Editor
Comment=Schneller, minimalistischer Markdown-Viewer und -Editor
Exec=env GDK_BACKEND=x11,wayland WEBKIT_DISABLE_COMPOSITING_MODE=1 ${BIN_PATH} %F
Icon=simply-md
Terminal=false
Categories=Utility;TextEditor;Office;
MimeType=text/markdown;text/x-markdown;
StartupWMClass=simply-md
EOF
}

install_self_updater() {
    local target_real=""
    if [[ -e "$UPDATER_PATH" ]]; then
        target_real="$(realpath "$UPDATER_PATH")"
    fi
    if [[ "$SELF_PATH" != "$target_real" ]]; then
        install -Dm755 "$SELF_PATH" "$UPDATER_PATH"
    fi
}

configure_default_mime() {
    local is_fresh_install="$1"
    local should_set=false

    case "$SET_DEFAULT_MODE" in
        yes) should_set=true ;;
        no) should_set=false ;;
        auto)
            if [[ "$is_fresh_install" == "true" ]]; then
                should_set=true
            fi
            ;;
    esac

    if [[ "$should_set" == "true" ]]; then
        if command -v xdg-mime >/dev/null 2>&1; then
            xdg-mime default simply-md.desktop text/markdown text/x-markdown
            echo "Standard-App für .md-Dateien (text/markdown, text/x-markdown) gesetzt."
        else
            echo "Warnung: 'xdg-mime' wurde nicht gefunden. Standard-App konnte nicht gesetzt werden." >&2
        fi
    fi
}

check_path_hint() {
    case ":${PATH}:" in
        *":${BIN_DIR}:"*) ;;
        *)
            echo ""
            echo "Hinweis: '${BIN_DIR}' liegt aktuell nicht in deinem \$PATH."
            echo "Füge z. B. Folgendes zu deiner Shell-Konfiguration hinzu:"
            echo '  export PATH="$HOME/.local/bin:$PATH"'
            ;;
    esac
}

install_from_binary() {
    local source_bin="$1"
    local target_version="$2"
    local is_fresh_install="$3"

    verify_elf_binary "$source_bin"

    install -Dm755 "$source_bin" "$BIN_PATH"
    install_self_updater
    install_icon
    write_desktop_entry

    mkdir -p "$STATE_DIR"
    printf '%s\n' "$target_version" > "$VERSION_FILE"

    refresh_desktop_caches
    configure_default_mime "$is_fresh_install"
    send_update_notification "$target_version"

    echo "simply-md (${target_version}) erfolgreich installiert:"
    echo "  Binary:   ${BIN_PATH}"
    echo "  Updater:  ${UPDATER_PATH}"
    echo "  Desktop:  ${DESKTOP_PATH}"
    echo "  Icon:     ${ICON_PATH}"
    check_path_hint
}

main() {
    parse_args "$@"

    if [[ "$UNINSTALL" == "true" ]]; then
        do_uninstall
        exit 0
    fi

    if [[ "$DISABLE_AUTO_UPDATE" == "true" ]]; then
        remove_auto_update_timer
        echo "Auto-Update-Timer wurde deaktiviert und entfernt."
        exit 0
    fi

    TEMP_DIR="$(mktemp -d)"

    local installed_version
    installed_version="$(get_installed_version)"
    local is_fresh_install="false"
    if [[ ! -x "$BIN_PATH" ]]; then
        is_fresh_install="true"
    fi

    if [[ "$MODE" == "local" ]]; then
        if [[ -z "$LOCAL_BIN" ]]; then
            if [[ -z "$REPO_ROOT" ]]; then
                echo "Fehler: Bitte gib mit --local /pfad/zur/simply-md den Pfad zur Binary an." >&2
                exit 1
            fi
            LOCAL_BIN="${REPO_ROOT}/src-tauri/target/release/simply-md"
        fi
        if [[ ! -f "$LOCAL_BIN" ]]; then
            echo "Fehler: Lokale Binary nicht gefunden: ${LOCAL_BIN}" >&2
            echo "Baue sie zuerst mit 'npm run tauri build -- --no-bundle'." >&2
            exit 1
        fi
        install_from_binary "$LOCAL_BIN" "local" "$is_fresh_install"
        exit 0
    fi

    # Release mode
    fetch_latest_release_info

    if [[ "$CHECK_ONLY" == "true" ]]; then
        if [[ -n "$installed_version" && "$installed_version" == "$LATEST_TAG" && -x "$BIN_PATH" ]]; then
            echo "simply-md ist aktuell (${installed_version})."
            exit 0
        fi
        if [[ -n "$installed_version" ]]; then
            echo "Update verfügbar: ${installed_version} -> ${LATEST_TAG}"
        else
            echo "Nicht installiert. Neuestes Release: ${LATEST_TAG}"
        fi
        exit 10
    fi

    if [[ "$FORCE" == "false" && -n "$installed_version" && "$installed_version" == "$LATEST_TAG" && -x "$BIN_PATH" ]]; then
        install_self_updater
        write_desktop_entry
        refresh_desktop_caches
        echo "simply-md ist bereits aktuell (${installed_version}). Nutze --force zum Neuinstallieren."
        if [[ "$SET_DEFAULT_MODE" == "yes" ]]; then
            configure_default_mime "$is_fresh_install"
        fi
        if [[ "$ENABLE_AUTO_UPDATE" == "true" ]]; then
            enable_auto_update_timer
        fi
        exit 0
    fi

    if [[ -z "$DOWNLOAD_URL" ]]; then
        echo "Fehler: Das Release '${LATEST_TAG}' enthält keine Linux-Binary 'simply-md'." >&2
        exit 1
    fi

    echo "Lade simply-md ${LATEST_TAG} von GitHub herunter..."
    local downloaded_bin="${TEMP_DIR}/simply-md"
    curl -fsSL "$DOWNLOAD_URL" -o "$downloaded_bin"

    install_from_binary "$downloaded_bin" "$LATEST_TAG" "$is_fresh_install"
    if [[ "$ENABLE_AUTO_UPDATE" == "true" ]]; then
        enable_auto_update_timer
    fi
}

main "$@"
