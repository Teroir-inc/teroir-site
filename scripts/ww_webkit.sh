#!/usr/bin/env bash
# ONE COMMAND: the WebKit walk of wyattworldwide.com. No Claude session needed.
#   scripts/ww_webkit.sh                         every walk on WebKit (as an iPhone) against production
#   scripts/ww_webkit.sh https://<branch>.teroir-site.pages.dev/ww      the same against a preview
#   scripts/ww_webkit.sh --only hub,shop         some of: hub finger shop rooms read trip (and a11y: the accessibility
#                                                audit, axe-core; on demand only, not in the default run)
#   scripts/ww_webkit.sh --engine chromium       the same walks on Chromium (to tell an engine difference from a site fault)
#   scripts/ww_webkit.sh --changed [<base>]      only the walks this branch's files touch (scripts/ww_pick.py: changed since
#                                                <base>, default origin/main, plus uncommitted files); shared parts take them all
#   WW_PASS=<all-access pass token> scripts/ww_webkit.sh    also walks the open rooms (lessons in the sheet)
# Prints one PASS/FAIL line per walk and "WEBKIT WALK: PASS" or "WEBKIT WALK: FAIL" at the end; exit 1 on any miss.
# Logs, pictures and the trip's recording: /mnt/data/ww-webkit/<time>-<engine>/ (the last 6 finished runs are kept;
# a run still going, even one queued for the lock by another session, is never cleared).
# What it is: Playwright's WebKit build, headless, as an iPhone (390x844, real finger touches, mobile Safari's name).
# What it is not: iOS Safari on a real phone (scripts/ww_engine.py says what that leaves untested).
# About 30 minutes. One browser job at a time on this server (the lock), inside the heavy-job memory pool (WebKit with
# software WebGL holds 600 to 900 MB of it: do not start it beside another heavy job).
set -u
cd "$(dirname "$0")/.."
BASE=https://www.wyattworldwide.com; ENGINE=webkit; ALL=hub,finger,shop,rooms,read,trip; ONLY=$ALL; CHANGED=; GAVE_ONLY=
while [ $# -gt 0 ]; do
  case "$1" in
    --only) ONLY=$2; GAVE_ONLY=1; shift 2;;
    --engine) ENGINE=$2; shift 2;;
    --changed) CHANGED=origin/main; shift; case "${1:-}" in ''|-*|*://*) ;; *) CHANGED=$1; shift;; esac;;
    -h|--help) sed -n 2,16p "$0"; exit 0;;
    http*) BASE=${1%/}; shift;;
    *) echo "ww_webkit: what is '$1'? (see --help)"; exit 2;;
  esac
done
if [ -n "$CHANGED" ] && [ -n "$GAVE_ONLY" ]; then echo "ww_webkit: --changed picks the walks itself; give it or --only, not both"; exit 2; fi
if [ -n "$CHANGED" ]; then   # the walk picker (12-07): a branch that touches one room walks that room, not the whole world
  ONLY=$(python3 -I scripts/ww_pick.py "$CHANGED") || { echo "ww_webkit: --changed: the walk picker failed (above); nothing was run"; exit 2; }
  [ -n "$ONLY" ] || { echo "ww_webkit: --changed: no walk covers what changed since $CHANGED (above); nothing to run"; echo "${ENGINE^^} WALK: NOTHING TO WALK  (--changed since $CHANGED)"; exit 0; }
  echo "ww_webkit: --changed since $CHANGED -> $ONLY"
fi
for w in ${ONLY//,/ }; do case ",$ALL,a11y," in *",$w,"*) ;; *) echo "ww_webkit: no walk is called '$w' (${ALL//,/ } a11y)"; exit 2;; esac; done
case "$ENGINE" in webkit|chromium) ;; *) echo "ww_webkit: --engine is webkit or chromium"; exit 2;; esac
PY=${WW_PYTHON:-/opt/browser/venv/bin/python}
ROOT=${WW_OUT:-/mnt/data/ww-webkit}
mkdir -p "$ROOT" || { echo "ww_webkit: cannot write $ROOT"; exit 2; }
for try in 1 2 3 4 5; do   # a folder of its own: two runs started in the same second must not share one (review 12-07)
  OUT=$ROOT/$(date -u +%Y%m%d-%H%M%S)-$ENGINE; mkdir "$OUT" 2>/dev/null && break; OUT=""; sleep 1
done
[ -n "$OUT" ] || { echo "ww_webkit: cannot make a run folder in $ROOT"; exit 2; }
touch "$OUT/.running"   # 12-07: while this is here (and under 12 hours old) no other run clears this folder; removed at the end
export PLAYWRIGHT_BROWSERS_PATH=${PLAYWRIGHT_BROWSERS_PATH:-/mnt/data/pw-browsers}
if [ "$ENGINE" = webkit ] && ! ls "$PLAYWRIGHT_BROWSERS_PATH"/webkit-*/pw_run.sh >/dev/null 2>&1; then
  echo "ww_webkit: no WebKit build in $PLAYWRIGHT_BROWSERS_PATH. Install: PLAYWRIGHT_BROWSERS_PATH=$PLAYWRIGHT_BROWSERS_PATH $PY -m playwright install --no-shell webkit"; exit 2
fi
RUN=()   # each walk takes the browser lock itself and waits its turn (scripts/ww_engine.py), also when this runner was started under the lock
 command -v heavy-run >/dev/null && RUN+=(env -u DISPLAY -u WAYLAND_DISPLAY heavy-run -m 1500M --)   # the server's one line for a browser job (DIRECTORY, 12-07): the heavy-job pool is 3 GB for every session together; a walk past 1.5 GB stops itself, not a neighbour
fail=0; ran=0
walk() {   # name, then the command
  local name=$1; shift
  case ",$ONLY," in *",$name,"*) ;; *) return;; esac
  ran=$((ran + 1)); local log=$OUT/$name.log t0=$SECONDS
  touch "$OUT/.running" 2>/dev/null
  "${RUN[@]}" "$@" > "$log" 2>&1; local code=$?
  local oks; oks=$(grep -c '^ok' "$log" 2>/dev/null); oks=${oks:-0}
  if [ ! -f "$log" ]; then   # the folder was cleared under this run (an older copy of this script in another session): say so, keep the real exit
    if [ $code -eq 0 ]; then echo "PASS  $name  (its log was lost: cleared by another run; the walk itself ended well, $((SECONDS - t0)) s)"
    else fail=$((fail + 1)); echo "FAIL  $name  (exit $code; its log was lost: cleared by another run, so the misses cannot be shown)"; fi
  elif [ $code -eq 0 ] && [ "$oks" -gt 0 ]; then echo "PASS  $name  ($oks checks, $((SECONDS - t0)) s)"
  elif [ $code -eq 75 ]; then fail=$((fail + 1)); echo "FAIL  $name  (never ran: another browser job held the lock for an hour)"
  else fail=$((fail + 1)); echo "FAIL  $name  (exit $code, $oks checks passed, $((SECONDS - t0)) s)  log: $log"; grep -E '^FAIL|Error|miss' "$log" | cut -c1-300 | head -12 | sed 's/^/      /'; fi
}
echo "WebKit walk of $BASE on $ENGINE  ->  $OUT"
walk hub   "$PY" -u scripts/world_e2e.py "$BASE" --engine "$ENGINE" --shots "$OUT"
walk finger "$PY" -u scripts/gesture_e2e.py "$BASE" --engine "$ENGINE"
walk shop  "$PY" -u scripts/shop_e2e.py  "$BASE" --engine "$ENGINE" --shots "$OUT"
if [ -n "${WW_PASS:-}" ]; then walk rooms "$PY" -u scripts/rooms_e2e.py "$BASE" --engine "$ENGINE" --shots "$OUT" --pass "$WW_PASS"
else walk rooms "$PY" -u scripts/rooms_e2e.py "$BASE" --engine "$ENGINE" --shots "$OUT"; fi
walk read  "$PY" -u scripts/read_e2e.py  "$BASE" --engine "$ENGINE" --shots "$OUT"
walk trip  "$PY" -u scripts/ww_journey.py "$BASE" "$OUT" --engine "$ENGINE"
walk a11y  "$PY" -u scripts/a11y_e2e.py  "$BASE" --engine "$ENGINE"
rm -f "$OUT/.running"
# keep the last 6 runs: only folders this script names (<8 digits>-<6 digits>-<engine>), nothing else that may live there, and
# never a run that is still going (12-07: several sessions share this folder; a run marks itself with .running)
find "$ROOT" -mindepth 1 -maxdepth 1 -type d \( -name '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]-webkit' -o -name '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]-chromium' \) 2>/dev/null | sort | head -n -6 | while read -r old; do [ -n "$(find "$old" -maxdepth 1 -name .running -mmin -720 2>/dev/null)" ] || rm -rf -- "$old"; done
if [ $fail -eq 0 ]; then echo "${ENGINE^^} WALK: PASS  ($ran walks, $BASE)"; else echo "${ENGINE^^} WALK: FAIL  ($fail of $ran walks, $BASE)"; fi
exit $((fail > 0))
