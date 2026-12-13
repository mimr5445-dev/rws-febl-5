#!/usr/bin/env bash
# Standalone reproducible Android build. No WebView, no remote runtime, no npm service.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
: "${ANDROID_JAR:?Set ANDROID_JAR to platforms/android-35/android.jar}"
: "${ANDROID_TOOLS:?Set ANDROID_TOOLS to build-tools/35.0.0}"
for req in public/icon-192.png public/sound/wind.wav public/frames; do
  [[ -e "$req" ]] || { echo "Missing required asset: $req" >&2; exit 1; }
done
ls public/frames/*.webp >/dev/null 2>&1 || { echo "Missing stage frames in public/frames/*.webp" >&2; exit 1; }
D="$(mktemp -d)"; trap 'rm -rf "$D"' EXIT
mkdir -p "$D"/{classes,dex,assets/frames,assets/sound,res/drawable,java} public/releases
for f in public/frames/*.webp; do case "$f" in *-poster.webp|*-thumb.webp) ;; *) cp "$f" "$D/assets/frames/";; esac; done;cp public/sound/*.wav "$D/assets/sound/";cp public/icon-192.png "$D/res/drawable/app_icon.png";cp android/demo.json "$D/assets/demo.json";cp public/director-v2.md "$D/assets/director.md"
"$ANDROID_TOOLS/aapt2" compile --dir "$D/res" -o "$D/resources.zip"
"$ANDROID_TOOLS/aapt2" link -I "$ANDROID_JAR" --manifest android/AndroidManifest.xml --java "$D/java" -A "$D/assets" -R "$D/resources.zip" -0 wav --min-sdk-version 26 --target-sdk-version 35 -o "$D/base.apk"
find android/src "$D/java" -name '*.java' -print0 | xargs -0 javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$ANDROID_JAR:$ANDROID_TOOLS/core-lambda-stubs.jar" -d "$D/classes"
jar cf "$D/classes.jar" -C "$D/classes" .
"$ANDROID_TOOLS/d8" --min-api 26 --lib "$ANDROID_JAR" --output "$D/dex" "$D/classes.jar"
(cd "$D/dex" && zip -q -j "$D/base.apk" classes.dex)
"$ANDROID_TOOLS/zipalign" -p -f 4 "$D/base.apk" "$D/aligned.apk"
if [[ -n "${RAKAN_RELEASE_STORE:-}" ]]; then
 : "${RAKAN_STORE_PASSWORD:?Missing release password}"; : "${RAKAN_KEY_ALIAS:?Missing alias}"
 KS="$RAKAN_RELEASE_STORE"; ALIAS="$RAKAN_KEY_ALIAS"; OUT=RakanWS-3.0.0-release.apk
else
 KS="${RAKAN_PREVIEW_STORE:-$HOME/.android/rakanws-preview.p12}";ALIAS=rakan-preview;mkdir -p "$(dirname "$KS")";export RAKAN_STORE_PASSWORD="${RAKAN_PREVIEW_PASSWORD:-android}";OUT=RakanWS-3.0.0-preview.apk
 if [[ ! -f "$KS" ]];then keytool -genkeypair -keystore "$KS" -storetype PKCS12 -storepass:env RAKAN_STORE_PASSWORD -keypass:env RAKAN_STORE_PASSWORD -alias "$ALIAS" -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=Rakan WS Preview, O=Rakan WS";fi
fi
"$ANDROID_TOOLS/apksigner" sign --v4-signing-enabled false --ks "$KS" --ks-key-alias "$ALIAS" --ks-pass env:RAKAN_STORE_PASSWORD --out "public/releases/$OUT" "$D/aligned.apk"
"$ANDROID_TOOLS/apksigner" verify --verbose --print-certs "public/releases/$OUT"
(cd public/releases && sha256sum "$OUT" > "$OUT.sha256")
echo "Built $OUT. Preview signing is not a Play Store publication key."
