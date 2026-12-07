#!/usr/bin/env bash
# Self-test of the walks' guard (scripts/ww_engine.py): every walk runs in the heavy-job pool and holds the browser lock.
# No browser: a stand-in walk that imports ww_engine. Its own lock file (WW_BROWSER_LOCK_PATH), so it never waits for a real
# walk and never holds the server's lock. Needs heavy-run (this server). Prints PASS or FAIL per case; exit 1 on any FAIL.
set -u
cd "$(dirname "$0")/.."
PY=${WW_PYTHON:-/opt/browser/venv/bin/python}
T=$(mktemp -d); trap 'rm -rf -- "$T"' EXIT
export WW_BROWSER_LOCK_PATH=$T/lock
cat > "$T/walk.py" <<EOF
import sys, time, os
sys.path.insert(0, '$PWD/scripts')
import ww_engine
print('START', time.time(), 'pooled' if '/agents' in open('/proc/self/cgroup').read() else 'NOT-POOLED', 'DISPLAY' in os.environ, ww_engine.ENGINE, sys.argv[1:], flush=True)
time.sleep(float(os.environ.get('HOLD', '0'))); print('END', time.time(), flush=True); sys.exit(int(os.environ.get('CODE', '0')))
EOF
fail=0; ok() { if eval "$1"; then echo "PASS  $2"; else echo "FAIL  $2"; fail=1; fi; }

# 1. started plainly: it joins the pool with no display, keeps its arguments, and its exit code comes back
out=$(DISPLAY=:9 CODE=3 "$PY" "$T/walk.py" --engine webkit x 2>&1); code=$?
ok '[[ $out == *"pooled False webkit"* && $out == *"x"* && $code == 3 ]]' "a walk started plainly runs in the pool, no display, its arguments and exit code kept ($code: ${out//$'\n'/ | })"
# 2. the server's line: the lock its parent took is handed down, so it does not wait for itself
s=$SECONDS; out=$(timeout 30 flock "$WW_BROWSER_LOCK_PATH" heavy-run -m 300M -- "$PY" "$T/walk.py" 2>&1); code=$?   # a walk that waited for its own parent would hang: 30 s and it fails
ok '[[ $code == 0 && $out == *START* && $out != *"waits its turn"* && $((SECONDS - s)) -lt 30 ]]' "under flock <lock> heavy-run -- <walk> it runs at once ($((SECONDS - s)) s)"
# 3. two walks started at once: the second waits until the first has ended
HOLD=4 "$PY" "$T/walk.py" > "$T/a" 2>&1 & sleep 1.5
HOLD=0 "$PY" "$T/walk.py" > "$T/b" 2>&1; wait
aend=$(awk '/^END/{print $2}' "$T/a"); bstart=$(awk '/^START/{print $2}' "$T/b")
ok '[[ -n $aend && -n $bstart ]] && grep -q "waits its turn" "$T/b" && "$PY" -c "import sys; sys.exit(0 if float(sys.argv[2]) >= float(sys.argv[1]) else 1)" "$aend" "$bstart"' "two walks at once: the second waits its turn and starts after the first ends"
# 4. a walk read from stdin cannot start itself again: it says so and fails, never a silent pass
out=$("$PY" - < "$T/walk.py" 2>&1); code=$?
ok '[[ $code != 0 && $out == *"read from stdin"* ]]' "a walk read from stdin fails loudly (exit $code)"
# 5. -c with interpreter flags: started again with the same flags
out=$("$PY" -I -c "import sys; sys.path.insert(0, '$PWD/scripts'); import ww_engine; print('RAN', sys.flags.isolated, '/agents' in open('/proc/self/cgroup').read())" 2>&1)
ok '[[ $out == *"RAN 1 True"* ]]' "-c with -I runs again in the pool with its flags (${out//$'\n'/ | })"
[ $fail -eq 0 ] && echo "ww_lock_selftest: PASS" || echo "ww_lock_selftest: FAIL"
exit $fail
