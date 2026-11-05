#!/usr/bin/env bash
set -euo pipefail
python3 - "${1:-$(dirname "$0")/pom.xml}" <<'PY'
import sys, xml.etree.ElementTree as ET
v = ET.parse(sys.argv[1]).getroot().find("{http://maven.apache.org/POM/4.0.0}version")
if v is None or not (v.text or "").strip():
    sys.exit("pom.xml has no <version>")
print(v.text.strip())
PY
