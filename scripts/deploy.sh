#!/usr/bin/env bash
# Deploy to gh-pages (https://demo-reader-trainer.datasafe.dev). Same checks as doctor-dashboard's deploy.
set -euo pipefail

scriptsFolder=$(cd "$(dirname "$0")"; pwd)
cd "$scriptsFolder/.."

REPO="healthdatasafe/hds-reader-trainer"
DOMAIN="demo-reader-trainer.datasafe.dev"
MAIN_BRANCH="main"
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [ "$BRANCH" != "$MAIN_BRANCH" ]; then
  echo "ERROR: Deploy only allowed from '$MAIN_BRANCH' (current: $BRANCH)."
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "ERROR: Working tree is not clean."
  git status --short
  exit 1
fi

# Refuse a HEAD behind origin/main: a stale checkout would roll the deploy back (B-2026-11-06-2).
git fetch -q origin main
read -r AHEAD BEHIND <<< "$(git rev-list --left-right --count HEAD...origin/main)"
if [ "$BEHIND" != "0" ]; then
  echo "ERROR: HEAD is $BEHIND commit(s) behind origin/main. Run: git pull --ff-only origin main"
  exit 1
fi
if [ "$AHEAD" != "0" ]; then
  echo "WARNING: HEAD is $AHEAD commit(s) ahead of origin/main (not pushed)."
fi

if [ ! -d dist/.git ]; then
  echo "ERROR: dist/ is not a gh-pages checkout. Run 'npm run setup' first (scripts/init-gh-pages.sh once if gh-pages does not exist)."
  exit 1
fi

COMMIT_SHORT="$(git rev-parse --short HEAD)"
COMMIT_FULL="$(git rev-parse HEAD)"
echo "Deploying commit $COMMIT_SHORT ..."

# Refuse to build against a node_modules that does not match package-lock.json (direct dependencies only).
(node -e '
const fs = require("fs");
let want, have;
try { want = JSON.parse(fs.readFileSync("package-lock.json", "utf8")).packages || {}; } catch (e) { process.exit(0); }
try { have = JSON.parse(fs.readFileSync("node_modules/.package-lock.json", "utf8")).packages || {}; }
catch (e) { console.error("ERROR: node_modules/ is missing or was not installed by npm."); console.error("Run: npm install"); process.exit(1); }
const drift = [], linked = [];
for (const [p, meta] of Object.entries(want)) {
  if (!p || (p.match(/node_modules\//g) || []).length !== 1) continue;
  const got = have[p];
  if (!got) continue;
  const name = p.replace(/^node_modules\//, "");
  if (got.link && !meta.link) { linked.push(name + " -> " + got.resolved); continue; }
  if (meta.version && got.version && meta.version !== got.version) drift.push(name + ": installed " + got.version + ", lockfile wants " + meta.version);
}
if (linked.length) {
  console.error("ERROR: npm-linked dependencies present - the build would not match the lockfile.");
  linked.forEach(function (l) { console.error("  " + l); });
  console.error("Unlink before deploying: npm install");
}
if (drift.length) {
  console.error("ERROR: node_modules is out of sync with package-lock.json - refusing to build a stale bundle.");
  drift.slice(0, 10).forEach(function (d) { console.error("  " + d); });
  if (drift.length > 10) console.error("  ... and " + (drift.length - 10) + " more");
  console.error("Run: npm install");
}
if (linked.length || drift.length) process.exit(1);
')

# Refuse any symlink under node_modules, at any depth (B-2026-11-27-42).
LINK_GUARD="$scriptsFolder/../../../_local/scripts/deploy/check-no-linked-modules.js"
if [ ! -f "$LINK_GUARD" ]; then
  echo "ERROR: $LINK_GUARD not found - deploy from an HDS _macroX workspace checkout."
  exit 1
fi
node "$LINK_GUARD" .

# Reset dist/ to remote gh-pages HEAD so the deploy is idempotent; never merge or rebase there.
echo "Resetting dist/ to origin/gh-pages..."
git -C dist fetch origin gh-pages
git -C dist reset --hard origin/gh-pages
git -C dist clean -fdx -e .git

echo "Building..."
npm run build
echo "Build OK."

if [ ! -s dist/index.html ]; then
  echo "ERROR: dist/index.html is missing or empty after build — refusing to deploy."
  exit 1
fi
if ! ls dist/assets/*.js >/dev/null 2>&1; then
  echo "ERROR: no JS bundle in dist/assets/ after build — refusing to deploy."
  exit 1
fi
if [ "$(cat dist/CNAME 2>/dev/null)" != "$DOMAIN" ]; then
  echo "ERROR: dist/CNAME is not '$DOMAIN' (public/CNAME ships it) — refusing to deploy."
  exit 1
fi

touch dist/.nojekyll

cat > dist/version.json << VEOF
{
  "commit": "$COMMIT_FULL",
  "commitShort": "$COMMIT_SHORT",
  "branch": "$MAIN_BRANCH",
  "buildDate": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
VEOF
git -C dist add -A
if git -C dist diff --cached --quiet; then
  echo "No changes in dist/ — nothing to deploy."
  exit 0
fi
git -C dist commit -m "deploy $COMMIT_SHORT ($COMMIT_FULL)"
git -C dist push

# A push is not a deploy: wait until the site serves it (B-2026-11-06-12).
"$scriptsFolder/verify-pages.sh" "$REPO" "$DOMAIN" "$(git -C dist rev-parse HEAD)" "$COMMIT_FULL"

echo "Deployed $COMMIT_SHORT to gh-pages."
