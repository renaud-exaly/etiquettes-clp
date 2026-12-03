#!/bin/bash
# Installe (ou met à jour) « Étiquettes CLP » dans le dossier Applications.
# Usage : bash installation/installer.sh --hors-ligne [dossier de destination, /Applications par défaut]
# La version en ligne s'installe depuis Chrome (bouton « Installer l'app ») : c'est une vraie app Chrome.
# --raccourci crée seulement une icône qui ouvre la version en ligne dans une fenêtre Chrome (déconseillé).
# Avec --hors-ligne, l'app contient un petit serveur local et l'interface, et fonctionne sans GitHub.
# Les fiches, réglages et étiquettes validées restent dans Chrome (une bibliothèque par version).
set -euo pipefail

APP_URL="https://renaud-exaly.github.io/etiquettes-clp/"
MODE="en-ligne"
if [ "${1:-}" = "--hors-ligne" ]; then MODE="hors-ligne"; shift; fi
if [ "$MODE" = "en-ligne" ] && [ "${1:-}" != "--raccourci" ]; then
  echo "Pour la version en ligne, il n'y a rien à installer ici : ouvrez $APP_URL dans Chrome"
  echo "et cliquez sur « Installer l'app » (Chrome crée alors une vraie app, avec son icône et sa fenêtre)."
  echo "Version sans GitHub : bash installation/installer.sh --hors-ligne"
  exit 0
fi
[ "${1:-}" = "--raccourci" ] && shift

SRC="$(cd "$(dirname "$0")/.." && pwd)"
DEST_DIR="${1:-/Applications}"
NAME="Étiquettes CLP.app"
DEST="$DEST_DIR/$NAME"
BUNDLE_ID="be.bougiesdesdunes.etiquettes-clp"
VERSION="$(sed -n 's/^VERSION = "\(.*\)".*/\1/p' "$SRC/server.py")"
PB=/usr/libexec/PlistBuddy

if [ -e "$DEST" ]; then
  existing="$($PB -c 'Print :CFBundleIdentifier' "$DEST/Contents/Info.plist" 2>/dev/null || true)"
  if [ "$existing" != "$BUNDLE_ID" ]; then
    echo "« $DEST » existe déjà et n'est pas cette app : rien n'a été modifié." >&2
    exit 1
  fi
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
APP="$TMP/$NAME"
RES="$APP/Contents/Resources"

if [ "$MODE" = "en-ligne" ]; then
cat > "$TMP/lanceur.applescript" <<AS
-- Étiquettes CLP (Bougies des Dunes) : ouvre l'app en ligne dans sa propre fenêtre Google Chrome.
set appUrl to "$APP_URL"
try
  do shell script "open -na 'Google Chrome' --args --app=" & quoted form of appUrl
on error
  open location appUrl
end try
AS
else
cat > "$TMP/lanceur.applescript" <<'AS'
-- Étiquettes CLP (Bougies des Dunes) : lance le serveur local s'il ne tourne pas déjà,
-- puis ouvre la fenêtre de l'app dans Google Chrome.
set serverDir to (POSIX path of (path to me)) & "Contents/Resources/serveur"
set logDir to (POSIX path of (path to home folder)) & "Library/Application Support/Etiquettes CLP"
-- Seul python passe en arrière-plan, sans garder la sortie de « do shell script » ouverte :
-- sinon le lanceur attendrait la fin du serveur et resterait bloqué.
do shell script "mkdir -p " & quoted form of logDir & "; cd " & quoted form of serverDir & " || exit 1; nohup /usr/bin/python3 -B server.py >> " & quoted form of (logDir & "/serveur.log") & " 2>&1 < /dev/null &"
AS
fi
osacompile -o "$APP" "$TMP/lanceur.applescript"

if [ "$MODE" = "hors-ligne" ]; then
  # Serveur + interface
  mkdir -p "$RES/serveur"
  cp "$SRC/server.py" "$RES/serveur/"
  rsync -a --exclude '.DS_Store' --exclude '__pycache__' "$SRC/app" "$RES/serveur/"
fi

# Icône
osascript -l JavaScript "$SRC/installation/icone.js" "$TMP/icone.png" >/dev/null
mkdir "$TMP/icone.iconset"
for s in 16 32 128 256 512; do
  sips -z $s $s "$TMP/icone.png" --out "$TMP/icone.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s * 2)) $((s * 2)) "$TMP/icone.png" --out "$TMP/icone.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$TMP/icone.iconset" -o "$RES/applet.icns"
rm -f "$RES/Assets.car"

# Identité de l'app
PL="$APP/Contents/Info.plist"
$PB -c "Delete :CFBundleIconName" "$PL" 2>/dev/null || true
$PB -c "Set :CFBundleIdentifier $BUNDLE_ID" "$PL" 2>/dev/null || $PB -c "Add :CFBundleIdentifier string $BUNDLE_ID" "$PL"
$PB -c "Set :CFBundleShortVersionString $VERSION" "$PL" 2>/dev/null || $PB -c "Add :CFBundleShortVersionString string $VERSION" "$PL"
codesign --force --deep -s - "$APP"

rm -rf "$DEST"
ditto "$APP" "$DEST"
touch "$DEST"
echo "Installé : $DEST (version $VERSION, $MODE)"
