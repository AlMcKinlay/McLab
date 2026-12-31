#!/bin/sh
# Netlify skips on exit 0. Keep required PR previews and manual rebuilds.
[ "$CONTEXT" = production ] || exit 1
[ -n "$CACHED_COMMIT_REF" ] && [ -n "$COMMIT_REF" ] || exit 1
[ "$CACHED_COMMIT_REF" != "$COMMIT_REF" ] || exit 1

# Compare the full deploy range. Any unrecognized path or Git error builds.
git diff --quiet --no-renames "$CACHED_COMMIT_REF" "$COMMIT_REF" -- . \
  ':!steam-news/' ':!telegram-bot/' ':!yir/' ':!skills/' \
  ':!.github/' ':!.husky/' ':!renovate.json' \
  ':(exclude,glob)*.md' ':!bingo/README.md' ':!game-draft/README.md' \
  ':!pokemon-dex-sort/README.md' ':!pokemon-list/README.md' ':!switch/README.md' || exit 1
