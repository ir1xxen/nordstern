#!/usr/bin/env bash
# signs the exe that github built and writes the files for a release into the release folder.
# it never publishes anything, and it asks for your key password itself
# usage: scripts/release.sh 0.5.1 path/to/nova-dynamics-terminal.exe [path/to/nova.key]
set -euo pipefail

version="${1:-}"
exe="${2:-}"
key="${3:-$HOME/.tauri/nova.key}"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "usage: $0 <version like 0.5.1> <exe> [key]"; exit 1; }
[[ -f "$exe" ]] || { echo "no exe at $exe"; exit 1; }
[[ -f "$key" ]] || { echo "no signing key at $key (pass its path as the third argument)"; exit 1; }

cd "$(dirname "$0")/.."

repo=$(node -p "require('./src-tauri/update.json').repo")
pub=$(node -p "require('./src-tauri/update.json').publicKey")
[[ -n "$repo" && -n "$pub" ]] || { echo "fill in repo and publicKey in src-tauri/update.json first"; exit 1; }

# the exe must be built from this version
for file in package.json src-tauri/tauri.conf.json; do
  [[ "$(node -p "require('./$file').version")" == "$version" ]] || { echo "$file doesn't say $version"; exit 1; }
done

# a windows exe starts with "MZ"
[[ "$(head -c 2 "$exe")" == "MZ" ]] || { echo "$exe isn't a windows exe"; exit 1; }

# the exe must not mention anyone's user folder
if grep -aqE '[A-Za-z]:\\Users\\(runneradmin|[A-Za-z0-9._-]+)\\' "$exe"; then
  echo "the exe still contains a user folder path, don't share it"; exit 1
fi

mkdir -p release
# copies from before the rename only accept an update signed under the old file name
name="nova-dynamics_$version.exe"
cp "$exe" "release/$name"
rm -f "release/$name.sig"

# asks for the key password
npx tauri signer sign -f "$key" "release/$name"

REPO="$repo" VERSION="$version" NAME="$name" node -e '
  const fs = require("fs");
  const { REPO, VERSION, NAME } = process.env;
  const signature = fs.readFileSync(`release/${NAME}.sig`, "utf8").trim();
  const url = `https://github.com/${REPO}/releases/download/v${VERSION}/${NAME}`;
  fs.writeFileSync("release/latest.json", JSON.stringify({ version: VERSION, url, signature }, null, 2) + "\n");
'
# the one people download gets the new name
cp "release/$name" "release/nordstern_$version.exe"

echo
echo "built release/$name. to publish it:"
echo "  gh release create v$version release/nordstern_$version.exe release/$name release/latest.json --repo $repo --title v$version --notes \"\""
