#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

OWNER="FischerRobson"
REPO="deutsch-caderno"
ENVIRONMENT="production"
CDK_VERSION="2.1147.0"
: "${OWNER_EMAIL:?set OWNER_EMAIL to the email of the only user}"

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGION="${AWS_REGION:-us-east-1}"
export CDK_DEFAULT_ACCOUNT="$ACCOUNT" CDK_DEFAULT_REGION="$REGION"

if ! gh repo view "$OWNER/$REPO" >/dev/null 2>&1; then
  echo "Creating private repository $OWNER/$REPO ..."
  gh repo create "$OWNER/$REPO" --private --source . --remote origin --description "Personal German study site built from my notebook"
fi
git remote get-url origin >/dev/null 2>&1 || git remote add origin "git@github.com:$OWNER/$REPO.git"
git push -u origin master

PREFIX=$(gh api "repos/$OWNER/$REPO/actions/oidc/customization/sub" --jq '.sub_claim_prefix // empty' || true)
if [[ -z "$PREFIX" ]]; then
  PREFIX="repo:$OWNER/$REPO"
fi
SUBJECT="$PREFIX:environment:$ENVIRONMENT"
echo "GitHub OIDC subject: $SUBJECT"

gh api -X PUT "repos/$OWNER/$REPO/environments/$ENVIRONMENT" >/dev/null

if ! aws cloudformation describe-stacks --stack-name CDKToolkit --region "$REGION" >/dev/null 2>&1; then
  echo "Bootstrapping CDK in $ACCOUNT/$REGION ..."
  (cd infra && npx -y "aws-cdk@$CDK_VERSION" bootstrap "aws://$ACCOUNT/$REGION")
fi

./mvnw -B -q -pl infra -am install -DskipTests
[[ -f backend/target/function.zip ]] || ./mvnw -B -q -pl backend -am package -Plambda -DskipTests
[[ -f frontend/dist/index.html ]] || (cd frontend && npm ci --no-audit --no-fund && npm run build)

echo "Deploying the GitHub deploy role ..."
(cd infra && npx -y "aws-cdk@$CDK_VERSION" deploy deutsch-github --require-approval never \
  --context "githubSubject=$SUBJECT" --outputs-file cdk.out/github-outputs.json)
ROLE_ARN=$(python3 -c "import json; print(json.load(open('infra/cdk.out/github-outputs.json'))['deutsch-github']['DeployRoleArn'])")

gh variable set AWS_DEPLOY_ROLE_ARN --env "$ENVIRONMENT" --body "$ROLE_ARN"
gh variable set OWNER_EMAIL --env "$ENVIRONMENT" --body "$OWNER_EMAIL"

echo "Done. Deploy role: $ROLE_ARN"
echo "First deploy: gh workflow run deploy.yml --ref master (or OWNER_EMAIL=... ./deploy.sh from this machine)"
