#!/bin/sh

# Installs the Node modules, the pre-commit hook, and the gh-pages checkout in dist/ (once the branch exists).

scriptsFolder=$(cd "$(dirname "$0")"; pwd)
cd "$scriptsFolder/.."

hash git 2>&- || { echo >&2 "I require git."; exit 1; }
hash npm 2>&- || { echo >&2 "I require node and npm."; exit 1; }

echo "
Installing Node modules from 'package.json' if necessary...
"
npm install

if [ ! -d dist/.git ]
then
  if git ls-remote --exit-code --heads git@github.com:healthdatasafe/hds-reader-trainer.git gh-pages >/dev/null 2>&1
  then
    echo "
Setting up 'dist' folder for publishing to GitHub pages...
"
    rm -rf dist
    git clone -b gh-pages git@github.com:healthdatasafe/hds-reader-trainer.git dist
  else
    echo "
No gh-pages branch yet: run scripts/init-gh-pages.sh once, then 'npm run setup' again.
"
  fi
fi

sh ./scripts/setup-dev-env.sh

echo "
If no errors were listed above, the setup is complete.
"
