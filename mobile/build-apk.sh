#!/usr/bin/env bash
# Run in the repository root. Android API 35 / Linux build tools.
set -euo pipefail
umask 077
tools="${ANDROID_TOOLS:-${ANDROID_HOME:-}/build-tools/35.0.0}"
sdk="${ANDROID_PLATFORM:-${ANDROID_HOME:-}/platforms/android-35/android.jar}"
test -f "$sdk" && test -x "$tools/aapt2" || { echo "Set ANDROID_HOME to an API 35 SDK and install Build Tools 35.0.0."; exit 1; }
mkdir -p work/apk output
node mobile/bundle.mjs
build=$(mktemp -d "$PWD/work/apk/build-XXXXXX")
mkdir -p "$build"/{dex,classes,res}
for size in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
    mkdir -p "$build/res/mipmap-$size"
    cp android/app/src/main/res/mipmap-$size/{ic_launcher,ic_launcher_round}.png "$build/res/mipmap-$size/"
done
"$tools/aapt2" compile --dir "$build/res" -o "$build/resources.zip"
"$tools/aapt2" link -I "$sdk" --manifest mobile/android/AndroidManifest.xml -A work/apk/assets -o "$build/unsigned.apk" "$build/resources.zip"
if [[ -n "${ECJ_JAR:-}" ]]; then
    java -jar "$ECJ_JAR" -1.8 -proc:none -bootclasspath "$sdk:$tools/core-lambda-stubs.jar" -d "$build/classes" mobile/android/MainActivity.java
else
    javac -source 8 -target 8 -bootclasspath "$sdk:$tools/core-lambda-stubs.jar" -d "$build/classes" mobile/android/MainActivity.java
fi
"$tools/d8" --release --min-api 26 --lib "$sdk" --output "$build/dex" "$build/classes/app/quadmingle/student/"*.class
(cd "$build/dex" && zip -q -0 "$build/unsigned.apk" classes.dex)
"$tools/zipalign" -f -p 4 "$build/unsigned.apk" "$build/aligned.apk"
key="${QM_TEST_KEY:-$PWD/work/apk/pilot.p12}"
if [[ ! -f "$key" ]]; then
    openssl rand -hex 32 > "$key.pass"
    keytool -genkeypair -keystore "$key" -storepass:file "$key.pass" -alias pilot -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=QuadMingle Pilot"
fi
"$tools/apksigner" sign --v4-signing-enabled false --ks "$key" --ks-key-alias pilot --ks-pass "file:$key.pass" --out "$build/QuadMingle.apk" "$build/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$build/QuadMingle.apk"
"$tools/zipalign" -c -p 4 "$build/QuadMingle.apk"
"$tools/aapt" dump badging "$build/QuadMingle.apk" | grep -E '^(package|sdkVersion|targetSdkVersion|launchable-activity)'
cp "$build/QuadMingle.apk" output/QuadMingle.apk
sha256sum output/QuadMingle.apk
