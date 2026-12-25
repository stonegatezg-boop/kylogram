#!/bin/sh
# Gradi Android aplikaciju bez Gradlea.
#   ./build.sh         kylogram.apk za vlastiti mobitel (debug ključ)
#   ./build.sh debug   isto, uz pregled WebViewa (samo za testiranje)
#   ./build.sh play    kylogram.aab za Google Play; KEYSTORE je putanja do ključa za slanje (alias upload), lozinku traži jarsigner
set -e
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"; BT="$SDK/build-tools/36.0.0"; JAR="$SDK/platforms/android-36/android.jar"
for f in "$JAR" "$BT/aapt2"; do [ -e "$f" ] || { echo "Nedostaje $f. U Android Studiju (SDK Manager) instaliraj Android 16 (API 36) i Build-Tools 36.0.0."; exit 1; }; done
[ -d "$JAVA_HOME" ] || JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"; export JAVA_HOME; PATH="$JAVA_HOME/bin:$PATH"
OUT="$(mktemp -d)"; trap 'rm -rf "$OUT"' EXIT
NAME=kylogram; FLAG=
case "$1" in
  debug) NAME=kylogram-debug; FLAG=--debug-mode ;;
  play) [ -f "$KEYSTORE" ] || { echo "Pokreni: KEYSTORE=/putanja/do/kljuca.jks ./build.sh play"; exit 1; }; FLAG=--proto-format ;;
esac
mkdir "$OUT/assets" "$OUT/classes"; cp ../index.html "$OUT/assets/"
"$BT/aapt2" compile --dir res -o "$OUT/res.zip"
# versionCode raste s vremenom, pa se nova verzija uvijek može instalirati preko stare bez gubitka podataka
"$BT/aapt2" link $FLAG -I "$JAR" --manifest AndroidManifest.xml -A "$OUT/assets" --min-sdk-version 26 --target-sdk-version 36 \
  --version-code "$(($(date +%s) / 60))" --version-name "$(sed -n "s/.*VERSION='\([^']*\)'.*/\1/p" ../index.html)" -o "$OUT/a.apk" "$OUT/res.zip"
javac -Xlint:-options -Xlint:-deprecation -source 11 -target 11 -classpath "$JAR" -d "$OUT/classes" src/com/kylogram/app/*.java
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$OUT" $(find "$OUT/classes" -name '*.class')

if [ "$1" = play ]; then
  V=1.18.1; TOOL="$HOME/.cache/bundletool-$V.jar"
  [ -f "$TOOL" ] || { mkdir -p "$HOME/.cache"; curl -fL -o "$TOOL.part" "https://github.com/google/bundletool/releases/download/$V/bundletool-all-$V.jar"; mv "$TOOL.part" "$TOOL"; }
  mkdir -p "$OUT/base/manifest" "$OUT/base/dex"
  (cd "$OUT/base" && unzip -q ../a.apk && mv AndroidManifest.xml manifest/ && cp ../classes.dex dex/ && zip -qr ../base.zip .)
  rm -f "$NAME.aab"
  java -jar "$TOOL" build-bundle --modules="$OUT/base.zip" --output="$OUT/b.aab"
  java -jar "$TOOL" validate --bundle="$OUT/b.aab" >/dev/null
  # KEYPASS služi samo automatskoj provjeri na GitHubu; bez njega lozinku upisuješ sam
  jarsigner ${KEYPASS:+-storepass:env KEYPASS} -keystore "$KEYSTORE" "$OUT/b.aab" upload
  mv "$OUT/b.aab" "$NAME.aab"; ls -l "$NAME.aab"
  exit
fi
(cd "$OUT" && zip -q a.apk classes.dex)
"$BT/zipalign" -f 4 "$OUT/a.apk" "$OUT/b.apk"
"$BT/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android --out "$NAME.apk" "$OUT/b.apk"
rm -f "$NAME.apk.idsig"; ls -l "$NAME.apk"
