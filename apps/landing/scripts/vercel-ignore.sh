#!/bin/sh
# Vercel "Ignored Build Step" for the landing page. Exit 0 skips the build, exit 1 builds.
# Skips only when nothing under apps/landing changed since the last successful deployment.
#
# Vercel clones only the latest commits, so that deployment's commit is often missing from the
# clone ("fatal: bad object"). Fetch it first; if it still cannot be read, build rather than
# fail, because any other exit code marks the deployment as failed.

previous="$VERCEL_GIT_PREVIOUS_SHA"
[ -n "$previous" ] || exit 1

if ! git cat-file -e "$previous^{commit}" 2>/dev/null; then
  git fetch --quiet --depth=1 origin "$previous" 2>/dev/null || true
fi
git cat-file -e "$previous^{commit}" 2>/dev/null || exit 1

if git diff --quiet "$previous" HEAD -- .; then
  echo "No change in apps/landing since $previous: skipping the build."
  exit 0
fi
exit 1
