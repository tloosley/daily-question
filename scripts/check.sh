#!/bin/sh
# Runs every check at once and prints each result. Usage: npm run check
cd "$(dirname "$0")/.." || exit 1
npm run -s questions || exit 1
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
run() { name=$1; shift; { "$@" >"$logs/$name" 2>&1; echo $? >"$logs/$name.code"; } & }
run typecheck npx tsc --noEmit
run lint npx eslint . --max-warnings 0
run test npx vitest run
run build npx vite build
[ "$1" = "--rules" ] && run rules npm run -s test:rules
wait
failed=0
for code in "$logs"/*.code; do
  name=$(basename "$code" .code)
  if [ "$(cat "$code")" = 0 ]; then
    echo "ok    $name"; grep -E 'Tests |gzip|precache' "$logs/$name" | sed 's/^/        /'
  else
    failed=1; echo "FAIL  $name"; cat "$logs/$name"
  fi
done
exit $failed
