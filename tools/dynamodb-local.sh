#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIR="$ROOT/.dynamodb"
DATA="$DIR/data"
PORT="${DYNAMODB_PORT:-8771}"
URL="https://d1ni2b6xgvw0s0.cloudfront.net/v2.x/dynamodb_local_latest.tar.gz"

install() {
  if [[ -f "$DIR/DynamoDBLocal.jar" ]]; then
    return
  fi
  echo "Downloading DynamoDB Local to $DIR ..."
  mkdir -p "$DIR"
  curl -fsSL "$URL" -o "$DIR/dynamodb_local.tar.gz"
  tar -xzf "$DIR/dynamodb_local.tar.gz" -C "$DIR"
  rm "$DIR/dynamodb_local.tar.gz"
}

case "${1:-start}" in
  install)
    install
    ;;
  start)
    install
    mkdir -p "$DATA"
    echo "DynamoDB Local on http://localhost:$PORT (data in $DATA)"
    exec java -Djava.library.path="$DIR/DynamoDBLocal_lib" -jar "$DIR/DynamoDBLocal.jar" -sharedDb -dbPath "$DATA" -port "$PORT"
    ;;
  reset)
    rm -rf "$DATA"
    echo "Local data deleted."
    ;;
  *)
    echo "Usage: tools/dynamodb-local.sh [install|start|reset]"
    exit 1
    ;;
esac
