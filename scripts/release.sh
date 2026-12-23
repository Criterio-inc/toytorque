#!/bin/bash
# Bygger, signerar och notariserar ToyTorque som Mac-app. Resultatet är en
# skivavbild som startar utan Gatekeeper-varning på Intel och Apple Silicon.
#   1. Developer ID Application-certifikat i nyckelringen (väljs med hash,
#      eftersom «Á» i namnet ger «no identity found» i codesign)
#   2. Notariseringsprofilen critero-notary i nyckelringen, samma som de andra
#      Critero-apparna använder. notarytool läser den själv, så lösenordet
#      passerar aldrig skriptet, ett skalfönster eller en loggfil.
#
# Användning: ./scripts/release.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
PROFILE="${NOTARY_PROFILE:-critero-notary}"
fail() { echo "FEL: $1" >&2; exit 1; }

cert_line="$(security find-identity -v -p codesigning | grep "Developer ID Application" | head -1 || true)"
signing_id="${APPLE_SIGNING_IDENTITY:-$(awk '{print $2}' <<< "$cert_line" || true)}"
[[ -n "$signing_id" ]] || fail "Hittar inget Developer ID Application-certifikat i nyckelringen."
# Kontrolleras före bygget: en ogiltig inloggning syntes förut först efter flera minuter
xcrun notarytool history --keychain-profile "$PROFILE" > /dev/null 2>&1 ||
    fail "Notariseringsprofilen $PROFILE saknas eller godtas inte. Skapa den med: xcrun notarytool store-credentials $PROFILE"

# notarytool kan avsluta med kod 0 även när Apple underkänner, därför läses svaret
notarize() {
    local out
    out="$(xcrun notarytool submit "$1" --keychain-profile "$PROFILE" --wait 2>&1)" || { echo "$out" >&2; fail "Notariseringen av $1 gick inte igenom."; }
    grep -q "status: Accepted" <<< "$out" || { echo "$out" >&2; fail "Apple godkände inte $1."; }
    echo "  godkänd av Apple: $(basename "$1")"
}

# Utan APPLE_ID och APPLE_PASSWORD signerar Tauri appen men notariserar den inte; det görs nedan
export APPLE_SIGNING_IDENTITY="$signing_id"
unset APPLE_ID APPLE_PASSWORD APPLE_TEAM_ID APPLE_API_KEY APPLE_API_ISSUER
npx tauri build --target universal-apple-darwin --bundles app

app="src-tauri/target/universal-apple-darwin/release/bundle/macos/ToyTorque.app"
[[ -d "$app" ]] || fail "Hittar ingen byggd app i $app"
codesign --verify --deep --strict "$app" || fail "Appens signatur är inte giltig."

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo; echo "Notariserar appen..."
ditto -c -k --keepParent "$app" "$work/ToyTorque.zip"
notarize "$work/ToyTorque.zip"
xcrun stapler staple "$app"

# Skivavbilden byggs av den häftade appen, så att den startar även utan nät.
# Den är en egen fil som Gatekeeper kontrollerar först, och notariseras därför också.
echo; echo "Bygger och notariserar skivavbilden..."
mkdir "$work/rot"
ditto "$app" "$work/rot/ToyTorque.app"
ln -s /Applications "$work/rot/Applications"
dmg="$work/ToyTorque.dmg"
hdiutil create -quiet -volname ToyTorque -srcfolder "$work/rot" -format UDZO "$dmg"
codesign --force --timestamp --sign "$signing_id" "$dmg"
notarize "$dmg"
xcrun stapler staple "$dmg"

dest="$HOME/Desktop/ToyTorque-$(date +%Y-%m-%d).dmg"
cp "$dmg" "$dest"

# Det avgörande provet: sätt karantänflaggan som en nedladdning får och fråga
# Gatekeeper precis som mottagarens Mac gör vid dubbelklick.
probe="$work/prov.dmg"
cp "$dest" "$probe"
xattr -w com.apple.quarantine "0083;$(printf '%x' "$(date +%s)");Safari;" "$probe"
echo; echo "=== Kontroll ==="
lipo -archs "$app/Contents/MacOS/toytorque"
spctl -a -vv -t open --context context:primary-signature "$probe" 2>&1 | sed 's/^/  /'
xcrun stapler validate "$dest" 2>&1 | sed 's/^/  /'
echo; echo "Klar: $dest"
