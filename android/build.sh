#!/bin/sh
# Gradi android/kylogram.apk bez Gradlea. Argument "debug" uključuje pregled WebViewa (samo za testiranje).
set -e
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"; BT="$SDK/build-tools/36.0.0"; JAR="$SDK/platforms/android-36/android.jar"
[ -f "$JAR" ] || JAR="$(ls -d "$SDK"/platforms/android-3[4-9]*/android.jar | tail -1)"
JAVA_HOME="${JAVA_HOME:-/Applications/Android Studio.app/Contents/jbr/Contents/Home}"; export JAVA_HOME; PATH="$JAVA_HOME/bin:$PATH"
OUT="$(mktemp -d)"; trap 'rm -rf "$OUT"' EXIT
NAME=kylogram; FLAG=; [ "$1" = debug ] && { NAME=kylogram-debug; FLAG=--debug-mode; }
mkdir "$OUT/assets" "$OUT/classes"; cp ../index.html "$OUT/assets/"
"$BT/aapt2" compile --dir res -o "$OUT/res.zip"
# versionCode raste s vremenom, pa se nova verzija uvijek može instalirati preko stare bez gubitka podataka
"$BT/aapt2" link $FLAG -I "$JAR" --manifest AndroidManifest.xml -A "$OUT/assets" --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "$(($(date +%s) / 60))" --version-name "$(sed -n "s/.*VERSION='\([^']*\)'.*/\1/p" ../index.html)" -o "$OUT/a.apk" "$OUT/res.zip"
javac -nowarn -Xlint:-options -source 11 -target 11 -classpath "$JAR" -d "$OUT/classes" src/com/kylogram/app/*.java 2>&1 | grep -v '^Note:' || true
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$OUT" $(find "$OUT/classes" -name '*.class')
(cd "$OUT" && zip -q a.apk classes.dex)
"$BT/zipalign" -f 4 "$OUT/a.apk" "$OUT/b.apk"
# shortcut: potpisano debug ključem ovog računala; za Google Play treba vlastiti ključ
"$BT/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android --out "$NAME.apk" "$OUT/b.apk"
rm -f "$NAME.apk.idsig"; ls -l "$NAME.apk"
