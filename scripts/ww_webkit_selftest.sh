#!/usr/bin/env bash
# Self-test of scripts/ww_webkit.sh's own bookkeeping, with no browser: stub flock, heavy-run and walk, a scratch folder.
#   bash scripts/ww_webkit_selftest.sh        prints PASS or the first miss; exit 1 on a miss
# Checks (12-07, worker A: runs of other sessions lost their folders mid-run): a run still going is never cleared (even the
# oldest), a stale marker (over 12 h, a crashed run) does not protect it, 6 finished runs are kept, other folders are left
# alone, and a log cleared under a running walk is reported as lost with the walk's real exit code.
set -u
cd "$(dirname "$0")/.."
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/out" "$T/pw/webkit-0"; touch "$T/pw/webkit-0/pw_run.sh"   # no real browser needed
printf '#!/bin/bash\nshift 5; exec "$@"\n' > "$T/bin/flock"
printf '#!/bin/bash\nwhile [ "$1" != "--" ]; do shift; done; shift; exec "$@"\n' > "$T/bin/heavy-run"
cat > "$T/py" <<'STUB'
#!/bin/bash
out=""; while [ $# -gt 0 ]; do [ "$1" = --shots ] && out=$2; shift; done
echo "ok   stub check ${TAG:-}"; sleep "${NAP:-0}"; [ -n "${LOSE:-}" ] && rm -f "$out"/*.log; exit ${CODE:-0}
STUB
chmod +x "$T/bin/flock" "$T/bin/heavy-run" "$T/py"
for i in 1 2 3 4 5 6 7 8; do mkdir -p "$T/out/2026010$i-000000-webkit"; done
touch "$T/out/20260101-000000-webkit/.running"; touch -d '13 hours ago' "$T/out/20260102-000000-webkit/.running"; mkdir "$T/out/not-a-run"
R() { PATH="$T/bin:$PATH" WW_PYTHON="$T/py" WW_OUT="$T/out" PLAYWRIGHT_BROWSERS_PATH="$T/pw" bash scripts/ww_webkit.sh https://example.invalid/ww --only hub; }
miss() { echo "ww_webkit_selftest: FAIL $*"; exit 1; }
o=$(R) || miss "a good stub walk failed: $o"
[ -d "$T/out/20260101-000000-webkit" ] || miss "a run still going was cleared"
[ ! -d "$T/out/20260102-000000-webkit" ] || miss "a stale marker (13 h) kept a run"
[ ! -d "$T/out/20260103-000000-webkit" ] || miss "more than 6 finished runs were kept"
[ -d "$T/out/20260108-000000-webkit" ] && [ -d "$T/out/not-a-run" ] || miss "a recent run or a foreign folder was cleared"
[ ! -e "$(ls -d "$T"/out/2*-webkit | sort | tail -1)/.running" ] || miss "a finished run left its marker"
o=$(LOSE=1 R) || miss "a lost log made a good walk fail: $o"; echo "$o" | grep -q 'log was lost' || miss "a lost log was not said: $o"
o=$(LOSE=1 CODE=1 R) && miss "a lost log hid a failed walk: $o"; echo "$o" | grep -q 'FAIL  hub  (exit 1; its log was lost' || miss "wrong words for a lost failed walk: $o"
# two runs started in the same second get a folder each
TAG=one NAP=2 R >/dev/null & TAG=two NAP=2 R >/dev/null; wait
a=$(grep -l 'stub check one' "$T"/out/2*-webkit/hub.log 2>/dev/null); b=$(grep -l 'stub check two' "$T"/out/2*-webkit/hub.log 2>/dev/null)
[ -n "$a" ] && [ -n "$b" ] && [ "$a" != "$b" ] || miss "two runs at once shared one folder ($a / $b)"
# --changed (12-07): only the walks a branch's files touch, in a scratch repo with this runner and the picker
G="$T/repo"; mkdir -p "$G/scripts" "$G/ww" "$G/api" && cp scripts/ww_webkit.sh scripts/ww_pick.py "$G/scripts/" && echo a > "$G/ww/free.js" && echo a > "$G/index.html"
( cd "$G" && git init -q -b main && git -c user.name=t -c user.email=t@t add -A && git -c user.name=t -c user.email=t@t commit -qm base ) || miss "could not make the scratch repo"
C() { ( cd "$G" && PATH="$T/bin:$PATH" WW_PYTHON="$T/py" WW_OUT="$T/out" PLAYWRIGHT_BROWSERS_PATH="$T/pw" bash scripts/ww_webkit.sh https://example.invalid/ww --changed main 2>&1 ); }
echo b > "$G/ww/free.js"; o=$(C) || miss "--changed with a shop file failed: $o"
echo "$o" | grep -q -- '-> hub,shop,trip' && echo "$o" | grep -q '^PASS  shop' && echo "$o" | grep -q '^PASS  trip' && ! echo "$o" | grep -q '^PASS  rooms' || miss "a shop file did not walk just the hub, the shop and the trip: $o"
( cd "$G" && git checkout -q ww/free.js ) && echo b > "$G/index.html"; o=$(C) || miss "--changed with nothing to walk failed: $o"
echo "$o" | grep -q 'WALK: NOTHING TO WALK' && echo "$o" | grep -q 'index.html' && ! echo "$o" | grep -q '^PASS' || miss "a teroir.com page alone ran a walk, or was not named: $o"
echo b > "$G/ww/new-thing.js"; o=$(C); echo "$o" | grep -q -- '-> hub,finger,shop,rooms,read,trip' || miss "an unknown ww/ file did not take every walk: $o"
o=$( cd "$G" && bash scripts/ww_webkit.sh https://example.invalid/ww --changed no-such-ref 2>&1 ); [ $? -eq 2 ] && echo "$o" | grep -q 'picker failed' || miss "a bad base did not fail loudly: $o"
o=$( cd "$G" && bash scripts/ww_webkit.sh https://example.invalid/ww --only hub --changed 2>&1 ); [ $? -eq 2 ] && echo "$o" | grep -q 'not both' || miss "--only with --changed was not refused: $o"
echo "ww_webkit_selftest: PASS"
