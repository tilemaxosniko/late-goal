#!/usr/bin/env bash
# Data branch of the robot (bot-data): every network step has a time limit and is tried again.
# Written after 2026-12-29: GitHub was hard to reach, one download took 5 minutes and one push stopped the whole run, so the robot was blind for 5 and 11 minutes.
#   bash bot/git.sh get    download bot-data; fails when it can't (the robot must never start with an empty memory)
#   bash bot/git.sh save   commit and push; when GitHub does not answer the commit stays here and goes out with the next save
#   bash bot/git.sh last   save at the end of a run, more tries
T=${GIT_WAIT:-15}
case "$1" in
get)
  for k in 1 2 3 4 5 6 7 8; do
    timeout $((T*4)) git fetch --depth 1 origin bot-data && { git worktree prune; git worktree add bot-data origin/bot-data && exit 0; }
    echo "bot-data download failed, try $k"; sleep "$k"
  done
  exit 1;;
save|last)
  cd bot-data || exit 0
  # a git command that was cut by the time limit can leave its lock or a half rebase behind
  rm -f "$(git rev-parse --git-path index.lock)"; git rebase --abort 2>/dev/null
  git add -A; git diff --cached --quiet || git commit -q -m "bot run $(date -u +%FT%TZ)"
  [ -z "$(git rev-list -n 1 origin/bot-data..HEAD)" ] && exit 0
  n=2; [ "$1" = last ] && n=8
  for k in $(seq "$n"); do
    timeout "$T" git push -q origin HEAD:bot-data && exit 0
    # guard.yml also pushes guard.json: rebase on it, else every later push is rejected
    timeout "$T" git pull -q --rebase origin bot-data || git rebase --abort 2>/dev/null
    [ "$1" = last ] && sleep "$k"
  done
  echo "save failed, kept for the next round"; exit 0;;
esac
