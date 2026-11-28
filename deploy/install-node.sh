#!/usr/bin/env bash
set -euo pipefail

VER=$(curl -fsSL https://nodejs.org/dist/index.json | python3 -c 'import json,sys
d = json.load(sys.stdin)
print(next(x["version"] for x in d if x["lts"]))')

echo "Installiere Node $VER"
curl -fsSL "https://nodejs.org/dist/$VER/node-$VER-linux-x64.tar.xz" -o /tmp/node.tar.xz
tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
rm -f /tmp/node.tar.xz
echo -n "node: "; node -v
echo -n "npm:  "; npm -v
