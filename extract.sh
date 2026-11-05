#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
./mvnw -q -pl tools/content-extract -am install -DskipTests
./mvnw -q -f tools/content-extract exec:java
git --no-pager diff --stat -- content/source/pages || true
