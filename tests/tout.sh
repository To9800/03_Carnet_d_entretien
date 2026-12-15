#!/bin/sh
# Lance tous les tests de l'appli avec le faux serveur (jamais les vraies données).
# Usage, à la racine du dépôt :  sh tests/tout.sh
# Il faut Node et Playwright (Chromium) : `cd tests && npm install && npx playwright install chromium`
# (dans les conversations Claude dans le cloud, Playwright est déjà installé).
cd "$(dirname "$0")/.." || exit 1
PORT=${PORT:-8765}
if ! curl -s -o /dev/null "http://localhost:$PORT/"; then
  python3 -m http.server "$PORT" >/dev/null 2>&1 &
  SERVEUR=$!
  trap 'kill $SERVEUR 2>/dev/null' EXIT
  sleep 1
fi
verts=0; rouges=""
for t in tests/*.js; do
  case "$t" in tests/faux-serveur.js) continue ;; esac
  printf '%s … ' "$t"
  if node "$t" "http://localhost:$PORT/" > "/tmp/carnet-test-$(basename "$t" .js).log" 2>&1; then
    echo "vert"; verts=$((verts + 1))
  else
    echo "ROUGE (voir /tmp/carnet-test-$(basename "$t" .js).log)"; rouges="$rouges $t"
  fi
done
echo "→ $verts verts${rouges:+, rouges :$rouges}"
[ -z "$rouges" ]
