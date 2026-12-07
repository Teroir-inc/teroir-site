#!/usr/bin/env bash
# Self-test of the walks' guard (scripts/ww_engine.py): every walk runs in the heavy-job pool and holds the browser lock.
# No browser: a stand-in walk that imports ww_engine. Its own lock file (WW_BROWSER_LOCK_PATH), so it never waits for a real
# walk and never holds the server's lock. Needs heavy-run (this server); run it from a plain shell, not under heavy-run.
# Every case has a time limit, so a walk that waits for itself fails the case instead of hanging. Exit 1 on any FAIL.
set -u
cd "$(dirname "$0")/.."
PY=${WW_PYTHON:-/opt/browser/venv/bin/python}
T=$(mktemp -d); trap 'rm -rf -- "$T"' EXIT
export WW_BROWSER_LOCK_PATH=$T/lock
L=$WW_BROWSER_LOCK_PATH
cat > "$T/walk.py" <<EOF
import sys, time, os
sys.path.insert(0, '$PWD/scripts')
import ww_engine
print('START', time.time(), 'pooled' if '/agents' in open('/proc/self/cgroup').read() else 'NOT-POOLED', 'display' if 'DISPLAY' in os.environ else 'nodisplay', ww_engine.ENGINE, 'args=' + ','.join(sys.argv[1:]), flush=True)
time.sleep(float(os.environ.get('HOLD', '0'))); print('END', time.time(), flush=True); sys.exit(int(os.environ.get('CODE', '0')))
EOF
fail=0; ok() { if eval "$1"; then echo "PASS  $2"; else echo "FAIL  $2"; fail=1; fi; }
waitfor() { for _ in $(seq 100); do grep -q "^$1" "$2" 2>/dev/null && return 0; sleep 0.2; done; return 1; }   # up to 20 s
[[ $(cat /proc/self/cgroup) == */agents* ]] && echo "note: this shell is already in the pool, so case 1 does not test the start in the pool"

# 1. started plainly: it joins the pool with no display, keeps its arguments, and its exit code comes back
out=$(DISPLAY=:9 CODE=3 timeout 30 "$PY" "$T/walk.py" --engine webkit x y 2>&1); code=$?
ok '[[ $out == *"pooled nodisplay webkit args=x,y"* && $code == 3 ]]' "a walk started plainly runs in the pool, no display, its arguments and exit code kept (exit $code: ${out//$'\n'/ | })"
# 2. the server's line: its parent holds the lock, so it runs at once
out=$(timeout 30 flock "$L" heavy-run -m 300M -- "$PY" "$T/walk.py" 2>&1); code=$?
ok '[[ $code == 0 && $out == *START* && $out != *"waits its turn"* ]]' "under  flock <lock> heavy-run -- <walk>  it runs at once (exit $code)"
# 3. a grandparent holds it (the runner started under the server's line): still at once
out=$(timeout 30 flock "$L" bash -c '"$0" "$1"; true' "$PY" "$T/walk.py" 2>&1); code=$?
ok '[[ $out == *START* && $out != *"waits its turn"* ]]' "under  flock <lock> <runner> -> <walk>  (a grandparent holds it) it runs at once"
# 4. the same with flock -o (the lock is not handed down as an open file): still at once
out=$(timeout 30 flock -o "$L" "$PY" "$T/walk.py" 2>&1); code=$?
ok '[[ $out == *START* && $out != *"waits its turn"* ]]' "under  flock -o <lock> <walk>  it runs at once"
# 4b. a shell that locked the file through a helper (exec 9>lock; flock 9; walk): /proc/locks names the gone helper; still at once
out=$(timeout 30 bash -c 'exec 9>>"$0"; flock 9; "$1" "$2"' "$L" "$PY" "$T/walk.py" 2>&1)
ok '[[ $out == *START* && $out != *"waits its turn"* ]]' "under  exec 9>lock; flock 9; <walk>  it runs at once"
# 5. two walks started at once: the second waits until the first has ended
HOLD=4 timeout 60 "$PY" "$T/walk.py" > "$T/a" 2>&1 & waitfor START "$T/a"
HOLD=0 timeout 60 "$PY" "$T/walk.py" > "$T/b" 2>&1; wait
aend=$(awk '/^END/{print $2}' "$T/a"); bstart=$(awk '/^START/{print $2}' "$T/b")
ok '[[ -n $aend && -n $bstart ]] && grep -q "waits its turn" "$T/b" && "$PY" -c "import sys; sys.exit(0 if float(sys.argv[2]) >= float(sys.argv[1]) else 1)" "$aend" "$bstart"' "two walks at once: the second waits its turn and starts after the first ends"
# 6. a stranger holds the lock file open but has not locked it: the walk locks it on its own file, and the stranger is kept out
exec 9<>"$L"
HOLD=4 timeout 60 "$PY" "$T/walk.py" > "$T/c" 2>&1 & waitfor START "$T/c"
flock -n 9 && got=yes || got=no; wait; exec 9>&-
ok '[[ $got == no ]] && grep -q START "$T/c"' "a lock file open but not locked elsewhere: the walk holds it and the other holder cannot lock it while the walk runs"
# 6b. a stranger holds the lock while the walk was handed an unlocked file on it: the walk must still wait
flock "$L" sleep 3 & sleep 0.5
out=$(timeout 30 bash -c 'exec 9>>"$0"; "$1" "$2"' "$L" "$PY" "$T/walk.py" 2>&1); wait
ok '[[ $out == *"waits its turn"* && $out == *START* ]]' "a stranger holds it and the walk carries an unlocked file on it: the walk waits its turn"
# 7. a walk read from stdin cannot start itself again: it says so and fails, never a silent pass
out=$(timeout 30 "$PY" - < "$T/walk.py" 2>&1); code=$?
ok '[[ $code != 0 && $out == *"read from stdin"* ]]' "a walk read from stdin fails loudly (exit $code)"
# 8. -c with interpreter flags: started again with the same flags
out=$(timeout 30 "$PY" -I -c "import sys; sys.path.insert(0, '$PWD/scripts'); import ww_engine; print('RAN', sys.flags.isolated, '/agents' in open('/proc/self/cgroup').read())" 2>&1)
ok '[[ $out == *"RAN 1 True"* ]]' "-c with -I runs again in the pool with its flags (${out//$'\n'/ | })"
# 9. never a third start: if the pool did not take, it stops loudly
out=$(WW_POOL_TRIED=1 timeout 30 "$PY" "$T/walk.py" 2>&1); code=$?
ok '[[ $code != 0 && $out == *"not trying a third time"* ]]' "started again but still outside the pool: it stops loudly (exit $code)"
[ $fail -eq 0 ] && echo "ww_lock_selftest: PASS" || echo "ww_lock_selftest: FAIL"
exit $fail
