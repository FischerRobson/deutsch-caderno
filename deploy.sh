#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

CDK_VERSION="2.1147.0"
STACK="deutsch-caderno"
: "${OWNER_EMAIL:?set OWNER_EMAIL to the email of the only user}"

export CDK_DEFAULT_ACCOUNT="${CDK_DEFAULT_ACCOUNT:-$(aws sts get-caller-identity --query Account --output text)}"
export CDK_DEFAULT_REGION="${CDK_DEFAULT_REGION:-${AWS_REGION:-us-east-1}}"

echo "Building the site ..."
(cd frontend && npm ci --no-audit --no-fund && npm run build)

echo "Building the Lambda package ..."
./mvnw -B -q -pl backend -am package -Plambda -DskipTests
./mvnw -B -q -pl infra -am install -DskipTests

echo "Deploying $STACK to $CDK_DEFAULT_ACCOUNT/$CDK_DEFAULT_REGION ..."
(cd infra && npx -y "aws-cdk@$CDK_VERSION" deploy "$STACK" \
  --require-approval never \
  --context "ownerEmail=$OWNER_EMAIL" \
  --outputs-file cdk.out/outputs.json)

python3 - <<'PY'
import json
outputs = json.load(open("infra/cdk.out/outputs.json"))["deutsch-caderno"]
for key in ("SiteUrl", "LoginDomain", "UserPoolId"):
    print(f"{key}: {outputs[key]}")
PY
