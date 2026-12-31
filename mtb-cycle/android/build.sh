#!/bin/bash
# Builds MTB-Cycle-Game.apk (phones and Android TV) with the plain SDK tools, no Gradle.
set -euo pipefail
cd "$(dirname "$0")/.."
SDK=${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}; BT=$SDK/build-tools/36.0.0; JAR=$SDK/platforms/android-36/android.jar
export JAVA_HOME=${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}; export PATH=$JAVA_HOME/bin:$PATH
CODE=${1:?Give the version number, for example: android/build.sh 4}; VER=1.$CODE; APK=MTB-Cycle-Game-v$VER.apk; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
VITE_API_BASE=${VITE_API_BASE:-https://mtb-cycle.vercel.app} VITE_APP_VERSION=$VER node ../hub/build.mjs "$W/assets" >/dev/null
mkdir -p "$W/classes"
"$BT/aapt2" compile --dir android/res -o "$W/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml -A "$W/assets" --min-sdk-version 23 --target-sdk-version 35 --version-code "$CODE" --version-name "$VER" -o "$W/a.apk" "$W/res.zip"
javac -nowarn -source 11 -target 11 -cp "$JAR" -d "$W/classes" $(find android/src -name '*.java')
"$BT/d8" --min-api 23 --lib "$JAR" --output "$W" $(find "$W/classes" -name '*.class')
(cd "$W" && zip -q a.apk classes.dex)
"$BT/zipalign" -f 4 "$W/a.apk" "$W/b.apk"
"$BT/apksigner" sign --ks ~/.android/debug.keystore --ks-pass pass:android --out "$APK" "$W/b.apk"
rm -f "$APK.idsig"; ls -lh "$APK" | awk '{print $5, $9}'
# RELEASE=1: this app becomes the one the website offers as an update, once ../release is pushed
if [ -n "${RELEASE:-}" ]; then rm -rf ../release; mkdir ../release; cp "$APK" ../release/; echo "{ \"version\": $CODE, \"file\": \"$APK\" }" > ../release/latest.json; fi
