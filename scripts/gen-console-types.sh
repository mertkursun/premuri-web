#!/usr/bin/env bash
# Generates the Supabase types for the enterprise console (ENTERPRISE-PLAN E28).
# Run only after the enterprise migrations are live; until then src/console/types/org.ts holds hand-written types.
# Needs `npx supabase login` (or SUPABASE_ACCESS_TOKEN) with access to the project.
set -euo pipefail
cd "$(dirname "$0")/.."
PROJECT_ID="${SUPABASE_PROJECT_ID:-usodennqvqbxtjrtwocb}"
OUT="src/console/types/database.ts"
npx supabase gen types typescript --project-id "$PROJECT_ID" --schema public > "$OUT.tmp"
mv "$OUT.tmp" "$OUT"
echo "Wrote $OUT"
