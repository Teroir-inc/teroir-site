#!/usr/bin/env python3
"""Before against after, back to back, so a busy server hurts both the same.
  /opt/browser/venv/bin/python compare.py OLD_BASE NEW_BASE [--rate 4] [--rounds 2] [--pages hub,street,free,lab] [--out f.json]
Runs perf.py on the old build, then the new one, `rounds` times over (old, new, old, new ...), and prints the median of
each number per page and pass, with the load average seen at the start of every run. Run it under the browser lock."""
import json, os, statistics, subprocess, sys
args = sys.argv[1:]
def opt(name, default):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
RATE, ROUNDS, OUT = opt('--rate', '4'), int(opt('--rounds', '2')), opt('--out', '')
PAGES = opt('--pages', '')   # passed on to perf.py (hub,street,free,lab,rooftop)
OLD, NEW = args[0], args[1]
HERE = os.path.dirname(os.path.abspath(__file__))
runs = {'old': [], 'new': []}; loads = []
for r in range(ROUNDS):
    for which, base in (('old', OLD), ('new', NEW)):
        loads.append(open('/proc/loadavg').read().split()[0])
        out = subprocess.run([sys.executable, os.path.join(HERE, 'perf.py'), base, '--rate', RATE] + (['--pages', PAGES] if PAGES else []), capture_output=True, text=True).stdout
        page = {}
        for line in out.splitlines():
            name, _, js = line.partition(' ')
            if js.startswith('{'): page[name] = json.loads(js)
        if not page: sys.exit(f'perf.py gave nothing for {base}: {out[-300:]}')
        runs[which].append(page)
res = {'rate': RATE, 'rounds': ROUNDS, 'load': loads, 'median': {}}
print(f'CPU throttle {RATE}x, {ROUNDS} round(s) each, load average at each start: {" ".join(loads)}')
print(f'{"page":8}{"pass":8}{"fps old":>9}{"fps new":>9}{"worst old":>11}{"worst new":>11}{"busy old":>10}{"busy new":>10}')
for page in runs['new'][0]:
    for ps in ('idle', 'scroll', 'swipe'):
        row = {}
        for which in ('old', 'new'):
            got = [r[page][ps] for r in runs[which] if page in r and ps in r[page] and r[page][ps].get('frames')]
            row[which] = {k: round(statistics.median(g[k] for g in got), 3) for k in ('fps', 'worst', 'task')} if got else None
        res['median'][f'{page}.{ps}'] = row
        f = lambda w, k: f"{row[w][k]}" if row[w] else '-'
        print(f'{page:8}{ps:8}{f("old", "fps"):>9}{f("new", "fps"):>9}{f("old", "worst"):>11}{f("new", "worst"):>11}{f("old", "task"):>10}{f("new", "task"):>10}')
if OUT: json.dump({**res, 'runs': runs}, open(OUT, 'w'), indent=1)
