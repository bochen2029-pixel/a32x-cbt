# mm <lane> <words>: start a merge and leave its conflicts in the tree; mc: finish it
mm() { git merge --no-commit --no-ff origin/lane/$1 >/tmp/claude-0/s/508311917994/scratchpad/m.log 2>&1; echo "Merge lane/$1: $2

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01E4nrb6dFnatXPkspSD5nCm" > /tmp/claude-0/s/508311917994/scratchpad/mm.msg; echo "$1 at $(git log -1 --format='%h %s' origin/lane/$1 | cut -c1-100)"; for f in $(git diff --name-only --diff-filter=U); do echo "== $f: $(grep -c '^<<<<<<<' $f) conflicts"; done; }
mc() { git diff --name-only --diff-filter=U | grep . && { echo "still unmerged"; return 1; }; grep -rlE '^(<<<<<<<|>>>>>>>) ' $(git diff --cached --name-only --diff-filter=AM) 2>/dev/null | grep . && { echo "markers left"; return 1; }; git commit -q -F /tmp/claude-0/s/508311917994/scratchpad/mm.msg && git log --oneline -1 | cat; }
