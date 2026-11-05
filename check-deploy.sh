#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

EXPECTED="${1:-$(./version.sh)}"
URL=$(aws cloudformation describe-stacks --stack-name deutsch-caderno \
  --query "Stacks[0].Outputs[?OutputKey=='SiteUrl'].OutputValue" --output text)
API=$(aws cloudformation describe-stacks --stack-name deutsch-caderno \
  --query "Stacks[0].Outputs[?OutputKey=='ApiEndpoint'].OutputValue" --output text)

live=""
for _ in $(seq 1 12); do
  live=$(curl -s "${URL}api/version" | python3 -c "import sys,json; print(json.load(sys.stdin).get('version',''))" 2>/dev/null || true)
  [[ "$live" == "$EXPECTED" ]] && break
  sleep 10
done

code() { curl -s -o /dev/null -w "%{http_code}" "$@"; }
site=$(code "$URL")
route=$(code "${URL}lessons/1/uebungen")
private=$(code "${URL}api/attempts")
direct=$(code "${API}/api/attempts")
forged=$(code -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0." "${URL}api/attempts")
auth=$(curl -s "${URL}auth.json" | python3 -c "import sys,json; print(json.load(sys.stdin).get('clientId',''))" 2>/dev/null || true)

echo "site: $site (200) · React route: $route (200) · API without login: $private (401) · API direct: $direct (401)"
echo "forged token: $forged (401) · login config: ${auth:-missing} · live version: ${live:-none} ($EXPECTED)"
[[ "$site" == 200 && "$route" == 200 && "$private" == 401 && "$direct" == 401 && "$forged" == 401 && -n "$auth" && "$live" == "$EXPECTED" ]]
echo "All checks passed: $URL"
