#!/usr/bin/env bash
# One-time bootstrap: create an orphan gh-pages branch on origin with a placeholder
# index.html + CNAME so subsequent `scripts/deploy.sh` runs can fetch/reset it.
#
# Run this AFTER:
#   1. The healthdatasafe/hds-reader-trainer GitHub repo exists
#   2. main has been pushed at least once
# Then configure GitHub Pages (Source: gh-pages branch, root; custom domain below).
set -euo pipefail

scriptsFolder=$(cd "$(dirname "$0")"; pwd)
cd "$scriptsFolder/.."

DOMAIN="demo-reader-trainer.datasafe.dev"

ORIGIN_URL="$(git remote get-url origin 2>/dev/null || true)"
case "$ORIGIN_URL" in
  *healthdatasafe/hds-reader-trainer*) ;;
  *)
    echo "ERROR: origin is '$ORIGIN_URL' — expected healthdatasafe/hds-reader-trainer."
    exit 1
    ;;
esac

if git ls-remote --exit-code --heads origin gh-pages >/dev/null 2>&1; then
  echo "gh-pages branch already exists on origin — nothing to do."
  exit 0
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

git clone --depth 1 "$ORIGIN_URL" "$TMP/repo"
cd "$TMP/repo"

git checkout --orphan gh-pages
git rm -rf . >/dev/null 2>&1 || true

cat > index.html <<'EOF'
<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>HDS Reader trainer</title></head>
<body><p>HDS Reader trainer — pending first deploy.</p></body></html>
EOF
echo "$DOMAIN" > CNAME
touch .nojekyll

git add -A
git -c user.name="hds-reader-trainer bootstrap" -c user.email="bootstrap@datasafe.dev" \
  commit -m "init gh-pages (placeholder)"
git push origin gh-pages

echo "
gh-pages branch created on origin with placeholder.
Now configure GitHub Pages in repo settings:
  Source: Deploy from a branch
  Branch: gh-pages  /  Folder: / (root)
  Custom domain: $DOMAIN
"
