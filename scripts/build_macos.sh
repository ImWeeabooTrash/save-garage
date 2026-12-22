#!/bin/bash
# Builds build_out/dist/SaveGarage.app and build_out/dist/SaveGarage-macos.zip for the CPU of the Mac that runs it.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
PY="${PYTHON:-python3}"
[ -x .venv/bin/python ] || "$PY" -m venv .venv
.venv/bin/pip install -q -r requirements.txt pyinstaller

# Universal2 (Intel and Apple Silicon): PyInstaller only makes a universal2 app when every bundled binary extension is
# universal2. cryptography ships a universal2 wheel, but cffi and psutil ship per-arch wheels, so rebuild just those
# two from source as universal2 (ARCHFLAGS makes clang emit both slices). The venv uses the system's universal2 Python.
CFFI_V=$(.venv/bin/pip show cffi 2>/dev/null | awk '/^Version/{print $2}')
PSUTIL_V=$(.venv/bin/pip show psutil 2>/dev/null | awk '/^Version/{print $2}')
ARCHFLAGS="-arch arm64 -arch x86_64" .venv/bin/pip install -q --force-reinstall --no-deps --no-binary :all: \
  "cffi==$CFFI_V" "psutil==$PSUTIL_V"

.venv/bin/python -m PyInstaller "$ROOT/engine/main.py" --name SaveGarage --windowed --onedir --noconfirm --clean --target-arch universal2 \
  --icon "$ROOT/assets/icon.icns" --osx-bundle-identifier io.github.nothgm.savegarage \
  --distpath build_out/dist --workpath build_out/work --specpath build_out \
  --paths "$ROOT/engine" \
  --add-data "$ROOT/vendor:vendor" --add-data "$ROOT/ui:ui" --add-data "$ROOT/engine/workers:engine/workers" --add-data "$ROOT/engine/bodysliders.json:." --add-data "$ROOT/engine/npcclothes.json:." \
  --add-data "$ROOT/LICENSE:." --add-data "$ROOT/CREDITS.md:." --add-data "$ROOT/README.md:." \
  --hidden-import app --hidden-import money --hidden-import garlic --hidden-import savedit --hidden-import statnames \
  --hidden-import sqlite3 --hidden-import ipaddress --hidden-import select --hidden-import uuid --hidden-import hashlib \
  --hidden-import tempfile --hidden-import argparse --hidden-import contextlib --hidden-import stat --hidden-import zipfile \
  --hidden-import runpy --hidden-import urllib.parse \
  --collect-all cryptography --collect-all psutil

APP=build_out/dist/SaveGarage.app
PLIST="$APP/Contents/Info.plist"
# The UI lives in the browser, so no Dock icon; macOS asks before the app reaches the PS5 on the local network.
plutil -replace LSUIElement -bool true "$PLIST"
plutil -replace NSLocalNetworkUsageDescription -string "Finds your PS5 and moves your save over your home network." "$PLIST"
codesign --force --deep --sign - "$APP"
rm -f build_out/dist/SaveGarage-macos.zip
ditto -c -k --keepParent "$APP" build_out/dist/SaveGarage-macos.zip
echo "Built $APP"
