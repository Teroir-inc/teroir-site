#!/bin/bash
# three_vendor.sh: builds ww/3d/vendor/three.min.js, the one copy of three.js the W world's 3D engine and scenes use.
# Pinned: three 0.187.0 from the npm registry, its sha512 checked; the whole library as one minified ES module (esbuild).
#   ESBUILD=<path to esbuild> scripts/three_vendor.sh
set -euo pipefail
V=0.187.0; SUM='sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA=='
ROOT=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
curl -sSfo "$T/three.tgz" "https://registry.npmjs.org/three/-/three-$V.tgz"
python3 -c "import hashlib,base64,sys; d=open(sys.argv[1],'rb').read(); s='sha512-'+base64.b64encode(hashlib.sha512(d).digest()).decode(); sys.exit(0 if s==sys.argv[2] else 'three.tgz: checksum mismatch')" "$T/three.tgz" "$SUM"
tar -xzf "$T/three.tgz" -C "$T"
printf "export * from './build/three.module.js';\n" > "$T/package/entry.mjs"
"${ESBUILD:-esbuild}" "$T/package/entry.mjs" --bundle --minify --format=esm --legal-comments=none --target=es2020 --log-level=warning --outfile="$T/three.min.js"
{ printf '/* three.js %s, https://threejs.org, MIT License, Copyright 2010-2026 three.js authors (full text: ww/3d/vendor/LICENSE-three.txt) */\n' "$V"; cat "$T/three.min.js"; } > "$ROOT/ww/3d/vendor/three.min.js"
# GLTFLoader (three's own add-on), bundled against the copy above: the scenes' modelled props (.glb, ww/3d/models/)
"${ESBUILD:-esbuild}" "$T/package/examples/jsm/loaders/GLTFLoader.js" --bundle --minify --format=esm --legal-comments=none --target=es2020 --log-level=warning --external:three --outfile="$T/gltf.min.js"
grep -q 'from"three"' "$T/gltf.min.js" || { echo 'gltf.min.js: expected an import of three'; exit 1; }
{ printf '/* three.js %s GLTFLoader, MIT License (see LICENSE-three.txt) */\n' "$V"; sed 's#from"three"#from"./three.min.js"#g' "$T/gltf.min.js"; } > "$ROOT/ww/3d/vendor/gltf.min.js"
cp "$T/package/LICENSE" "$ROOT/ww/3d/vendor/LICENSE-three.txt"
echo "ww/3d/vendor/three.min.js: three $V, $(wc -c < "$ROOT/ww/3d/vendor/three.min.js") bytes"
