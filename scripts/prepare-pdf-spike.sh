#!/usr/bin/env bash
set -euo pipefail
root="${1:?package extraction directory required}"
mkdir -p "$root"
# Baseline SRI recorded in PR #2 run 48711400911; reject unexpected bytes.
declare -A pinned=(
  [jszip]='sha512-xXDvecyTpGLrqFrvkrUSoxxfJI5AH7U8zxxtVclpsUtMCq4JQ290LY8AW5c7Ggnr/Y/oK+bQMbqK2qmtk3pN4g=='
  [pdfjs-dist]='sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA=='
  [pdf-lib]='sha512-V/mpyJAoTsN4cnP31vc0wfNA1+p20evqqnap0KLoRUN0Yk/p3wN52DOEsL4oBFcLdb76hlpKPtzJIgo67j/XLw=='
  [playwright-core]='sha512-aHu9F46Mx5ha9iiB+VLZMUUtex3PBw4am9MHptc0IXaJhz++6YXsH96eEyThwCwMkIUiB8TdZcwXqnb3xKDzmA=='
)
for spec in pdfjs-dist@6.5.438 pdf-lib@1.17.1 playwright-core@1.65.2 jszip@3.10.1; do
  name="${spec%@*}"
  version="${spec##*@}"
  npm pack "$spec" --ignore-scripts --json --pack-destination "$root" > "$root/$name.json"
  node -e 'const fs=require("fs"),crypto=require("crypto");const [root,name,version,pinned]=process.argv.slice(1);const m=JSON.parse(fs.readFileSync(root+"/"+name+".json"))[0];if(m.name!==name||m.version!==version||m.filename!==name+"-"+version+".tgz")throw Error("package mismatch");const h="sha512-"+crypto.createHash("sha512").update(fs.readFileSync(root+"/"+m.filename)).digest("base64");if(m.integrity!==h||pinned!==h)throw Error("pinned integrity mismatch");console.log(name,version,h)' "$root" "$name" "$version" "${pinned[$name]}"
  mkdir -p "$root/$name"
  tar -xzf "$root/$name-$version.tgz" -C "$root/$name" --strip-components=1
done
