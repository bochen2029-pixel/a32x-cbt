# m <lane> <words>: merge a lane into the branch checked out, the build's list found and not merged
m() { git merge --no-edit -m "Merge lane/$1: $2

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01E4nrb6dFnatXPkspSD5nCm" origin/lane/$1 >/tmp/claude-0/s/508311917994/scratchpad/m.log 2>&1 && echo "$1 merged ($(git log -1 --format=%h origin/lane/$1))" || { u=$(git diff --name-only --diff-filter=U | tr '\n' ' '); if [ "$u" = "flight/orbit/CMakeLists.txt " ]; then git checkout -q --ours flight/orbit/CMakeLists.txt && git add flight/orbit/CMakeLists.txt && git commit -q --no-edit && echo "$1 merged (sources found, not listed)"; elif [ -z "$u" ]; then echo "$1: $(tail -1 /tmp/claude-0/s/508311917994/scratchpad/m.log)"; else echo "$1 CONFLICT: $u"; git merge --abort; fi; }; }
