#!/bin/sh
set -e

# Installs the git pre-commit hook (lint of the changed files); not in CI.

SCRIPT_FOLDER=$(cd "$(dirname "$0")"; pwd)
cd "$SCRIPT_FOLDER/.."

PRE_COMMIT="scripts/pre-commit"
if [ -d .git ] && [ "$CI" != "true" ]; then
  cp "$PRE_COMMIT" .git/hooks/
  echo "Git pre-commit hook setup from '$PRE_COMMIT'"
fi
