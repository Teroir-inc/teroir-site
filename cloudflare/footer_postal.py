"""Footer address apply job (no model). Owner 12-06: his home address is never shown; a mailbox address replaces it.
ops' mailbox trigger (teroir-hq #161) writes the new address to /var/lib/teroir-postal/site_footer_postal.txt when Wyatt
emails it in. This job puts it under every marketing email the site sends (the FOOTER_POSTAL runtime secret):

  python3 -I footer_postal.py tick        cron, every 15 min: if the queued file is newer than the last apply, apply it
  python3 -I footer_postal.py check       ask the live site which address it holds: prints only yes / no per host
  python3 -I footer_postal.py selftest    the rules and the order of the steps, with a pretend world (no network)
  python3 -I footer_postal.py rehearse    production, with the address it already holds: set, redeploy, smoke, prove
  tick --target preview --ref <commit> --queue <file> --state <file> --secret-file <file>: the same steps on a preview

What "apply" does, in order:
  1. reads the queued address and refuses anything that is not one plain postal line;
  2. waits (no change made) while the deploy pipeline is running (GitHub's own answer; if GitHub cannot be asked, the
     live build must be the head of main). It redeploys the build that is LIVE, so it never puts an older one back, and
     it checks again just before it deploys: if the pipeline started meanwhile, it leaves the deploy to the pipeline;
  3. sets FOOTER_POSTAL on the Pages project (production and preview) with the narrow org/teroir/cloudflare-site token,
     and checks no other variable or binding was lost;
  4. makes it live: Pages binds secrets when a deployment is made and will not re-run a direct upload, so it rebuilds the
     LIVE commit exactly as the pipeline does (build.py --tree, wrangler pages deploy --branch main) and smokes it;
     a failed smoke rolls production back to the deployment before, but only if this job's build is still the live
     one and the pipeline is idle (it never rolls back over a newer build);
  5. proves the live site holds the new address WITHOUT showing it: /api/footer answers an HMAC over a fresh nonce
     and the address, keyed with CRON_SECRET; the job works out the same HMAC and compares. All three hosts must agree;
  6. records the apply time (footer_postal.json) and tells server-hardening if the vault copy is now stale.
Nothing is changed before step 3. A problem before that is a WAIT (tried again next tick; one alert after an hour).
A problem from step 3 on is a FAILURE: server-alert p4 at once, three tries in all, then it stops deploying (it still
looks every run, and records the apply if a later pipeline deploy made the address live).
THE ADDRESS IS NEVER PRINTED, LOGGED OR PUT IN AN ALERT. It goes to Cloudflare's API in one HTTPS body and nowhere
else: no child process is given it (not in arguments, not in the environment), no reply body from Cloudflare is ever
repeated (codes only), and every line that leaves this job still goes through clean().
Installed copy: /root/.local/share/site-95/footer_postal.py (root crontab). Source: cloudflare/footer_postal.py."""
import fcntl, hashlib, hmac, json, os, re, secrets, shutil, subprocess, sys, time, urllib.error, urllib.request

DIR = '/root/.local/share/site-95'
QUEUE = '/var/lib/teroir-postal/site_footer_postal.txt'
STATE = DIR + '/footer_postal.json'
LOCK = DIR + '/footer_postal.lock'
WT = DIR + '/footer-run/wt'                      # a throwaway checkout of the live commit, removed after each run
REPO = '/root/teroir/teroir-site'
TOOLS = DIR + '/cfport/tools/node_modules/.bin'  # esbuild + wrangler 3.99.0, the versions the pipeline uses
WCFG = DIR + '/cfport/.wcfg'
PROJECT = 'teroir-site'
TRIES, WAIT_ALERT_AFTER = 3, 4
TARGETS = {
    'production': {'env': 'production', 'set': ('production', 'preview'), 'branch': 'main', 'base': 'https://teroir-site.pages.dev',
                   'also': ('https://teroir.com', 'https://www.wyattworldwide.com')},
    # the rehearsal target: same steps, but only the preview environment and a preview branch are touched
    'preview': {'env': 'preview', 'set': ('preview',), 'branch': 'footer-test', 'base': 'https://footer-test.teroir-site.pages.dev', 'also': ()},
}
ALLOWED = re.compile(r"^[A-Za-z0-9 .,#'&/\-]+$")   # the same letters ops' trigger lets through


class Wait(Exception): pass     # nothing was changed; try again next tick
class Fail(Exception): pass     # something was changed or cannot fix itself; alert now


def problem(addr):
    """Why this is not one plain postal line, or None. (ops' trigger already checked it is a mailbox; this is the last gate.)"""
    if not addr: return 'the queued file is empty'
    if '\n' in addr or '\r' in addr: return 'the queued file has more than one line'
    if not 12 <= len(addr) <= 160: return 'the queued line is too short or too long for an address'
    if not ALLOWED.match(addr): return 'the queued line has characters an address does not have'
    if not re.search(r'[0-9]', addr) or not re.search(r'[A-Za-z]{2}', addr): return 'the queued line has no number or no words'
    return None


def scrubber(addr):
    """clean(text): the address taken out of text, whatever happened to it on the way: other spacing or case, escaped
    punctuation, or cut off part-way (any three of its words in a row go)."""
    words = re.findall(r'[A-Za-z0-9]+', addr or '')
    if len(addr or '') < 8 or len(words) < 3: return str
    gap = r'(?:[^A-Za-z0-9]|\\u[0-9a-fA-F]{4}|%[0-9a-fA-F]{2}|&[a-z#0-9]+;){0,40}'
    runs = [gap.join(map(re.escape, words[i:i + 3])) for i in range(len(words) - 2)]
    whole = re.compile(gap.join(map(re.escape, words)), re.I)
    part = re.compile('(?:' + '|'.join(runs) + r')(?:' + gap + r'[A-Za-z0-9]+){0,' + str(len(words)) + '}', re.I)
    return lambda text: part.sub('[address]', whole.sub('[address]', str(text)))


def proof_of(secret, nonce, addr):
    """What /api/footer answers for this address (api/footer.js). test_footer.mjs and selftest pin the same vector."""
    return hmac.new(secret.encode(), f'{nonce}\n{addr}'.encode(), hashlib.sha256).hexdigest()


class World:
    """Everything the job touches outside itself. selftest swaps this for a pretend one."""
    def __init__(self, T, secret_file=DIR + '/cron_secret'):
        self.T, self.secret_file, self._tok, self._ids = T, secret_file, {}, None

    # -- small tools
    def now(self): return time.time()
    def sleep(self, s): time.sleep(s)
    def say(self, line): print(f"{time.strftime('%FT%TZ', time.gmtime())} footer: {line}", flush=True)
    def alert(self, pri, title, msg):
        if self.T['env'] != 'production': pri, title = 1, '[rehearsal, ignore] ' + title      # a rehearsal never rings anyone
        try: subprocess.run(['/usr/local/bin/server-alert', '-p', str(pri), '-t', 'site,footer-postal', title, msg], capture_output=True, timeout=30)
        except Exception: self.say('the alert could not be queued: ' + title)
    def run(self, cmd, cwd=None, env=None, timeout=900):
        r = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout)
        return r.returncode, (r.stdout + r.stderr)
    def vault(self, path, field):
        if (path, field) not in self._tok:
            try: r = subprocess.run(['bash', '-c', f'. /etc/profile.d/openbao.sh; exec bao kv get -mount=secret -field={field} {path}'], capture_output=True, text=True, timeout=60)
            except subprocess.TimeoutExpired: raise Wait(f'the vault did not answer for {path}')
            if r.returncode or not r.stdout.strip(): raise Wait(f'the vault did not give {path} (sealed?)')
            self._tok[(path, field)] = r.stdout.strip()
        return self._tok[(path, field)]
    def ids(self):
        if self._ids is None: self._ids = json.load(open(DIR + '/cf_ids.json'))
        return self._ids
    def secret(self):
        try: s = open(self.secret_file).read().strip()
        except OSError: s = ''
        if not s: raise Wait('the cron secret file is missing or empty')
        return s

    # -- the queue file and the state file
    def queued(self, path):
        try: st = os.stat(path)
        except FileNotFoundError: return None, None
        try: return st.st_mtime_ns, open(path, encoding='utf-8').read().strip()
        except (OSError, ValueError): return st.st_mtime_ns, None          # not readable text: tick refuses it
    def load(self, path):
        """The state, or {} when there is none. An unreadable one is moved aside (ValueError tells tick to say so):
        starting over is safe, because applying the same address twice changes nothing."""
        try: st = json.load(open(path))
        except FileNotFoundError: return {}
        except (OSError, ValueError): st = None
        if not isinstance(st, dict):
            try: os.replace(path, f'{path}.bad-{int(time.time())}')
            except OSError: pass
            raise ValueError('unreadable state')
        return st
    def save(self, path, st):
        try:
            fd = os.open(path + '.tmp', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, 'w') as f: json.dump(st, f, indent=1)
            os.replace(path + '.tmp', path)
        except OSError as e: self.say(f'the state file could not be written ({type(e).__name__}); the next run starts from the old one')

    # -- the web
    def http(self, url, headers=None, timeout=25):
        req = urllib.request.Request(url, headers={'User-Agent': 'teroir-footer/1', **(headers or {})})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r: return r.status, dict((k.lower(), v) for k, v in r.headers.items()), r.read()
        except urllib.error.HTTPError as e: return e.code, dict((k.lower(), v) for k, v in e.headers.items()), e.read()
        except Exception as e: return 0, {}, type(e).__name__.encode()
    def cf(self, method, path, body=None, token='org/teroir/cloudflare-site'):
        req = urllib.request.Request('https://api.cloudflare.com/client/v4/' + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                     headers={'Authorization': 'Bearer ' + self.vault(token, 'token'), 'Content-Type': 'application/json'})
        what = f'{method} {path.split("/pages/")[-1].split("?")[0]}'
        codes = lambda j: [e.get('code') for e in (j.get('errors') or []) if isinstance(e, dict) and isinstance(e.get('code'), int)]
        # Cloudflare's words are never repeated (a reply could quote the value we sent): the status and its error numbers only
        try: r = json.load(urllib.request.urlopen(req, timeout=40))
        except urllib.error.HTTPError as e:
            try: nums = codes(json.loads(e.read()))
            except Exception: nums = []
            raise Fail(f'Cloudflare said {e.code} to {what} (error numbers {nums})')
        except Exception as e: raise Fail(f'Cloudflare did not answer {what}: {type(e).__name__}')
        if not isinstance(r, dict) or not r.get('success'): raise Fail(f'Cloudflare refused {what} (error numbers {codes(r) if isinstance(r, dict) else []})')
        return r['result']
    def P(self): return f"accounts/{self.ids()['account']}/pages/projects/{PROJECT}"

    def holds(self, base, addr):
        """Does this host hold this address? True / False, or None when it gave no usable answer."""
        n, s = secrets.token_hex(16), self.secret()
        code, _, body = self.http(f'{base}/api/footer?n={n}', {'Authorization': 'Bearer ' + s})
        if code != 200: return None
        try: return hmac.compare_digest(str(json.loads(body).get('proof', '')), proof_of(s, n, addr))
        except ValueError: return None
    def live_ref(self, base):
        code, h, _ = self.http(base + '/')
        ref = h.get('x-teroir-build', '')
        return ref if code == 200 and re.fullmatch(r'[0-9a-f]{40}', ref) else ''
    def main_head(self):
        c, out = self.run(['git', '-C', REPO, 'fetch', '-q', 'origin', 'main'], timeout=120)
        if c: raise Wait('git could not fetch main')
        c, out = self.run(['git', '-C', REPO, 'rev-parse', 'origin/main'])
        return out.strip()
    def pipeline_busy(self):
        """Is the deploy pipeline running or about to? True / False, or None when GitHub could not be asked."""
        try:
            c, out = self.run(['/usr/local/bin/teroir-gh', 'run', 'list', '--repo', 'Teroir-inc/' + PROJECT, '--workflow', 'deploy', '--limit', '3', '--json', 'status'], timeout=60)
            return any(r['status'] != 'completed' for r in json.loads(out)) if c == 0 else None
        except Exception: return None

    # -- the Pages project
    def shape(self, env):
        """What must survive the change: every variable's name and kind, and every other setting of the environment."""
        c = self.cf('GET', self.P())['deployment_configs'][env]
        return ({k: (v or {}).get('type') for k, v in (c.get('env_vars') or {}).items()}, json.dumps({k: v for k, v in c.items() if k not in ('env_vars', 'wrangler_config_hash')}, sort_keys=True))
        # wrangler_config_hash: set by each wrangler deploy, cleared by any API change, set again by the deploy that follows
    def set_secret(self, envs, addr):
        before = {e: self.shape(e) for e in envs}
        self.cf('PATCH', self.P(), {'deployment_configs': {e: {'env_vars': {'FOOTER_POSTAL': {'type': 'secret_text', 'value': addr}}} for e in envs}})
        for e in envs:
            names, rest = self.shape(e)
            if not ({**before[e][0], 'FOOTER_POSTAL': 'secret_text'} == names and rest == before[e][1]):
                raise Fail(f'setting the address changed the Pages {e} settings (variables lost or changed: {sorted(k for k in before[e][0] if names.get(k) != before[e][0][k])}; other settings {"same" if rest == before[e][1] else "CHANGED"}). Not redeployed.')
    def current_deploy(self):
        r = self.cf('GET', self.P() + f"/deployments?env={self.T['env']}&per_page=1")
        return r[0]['id'] if r else ''
    def rollback(self, dep):
        self.cf('POST', self.P() + f'/deployments/{dep}/rollback', token='org/teroir/cloudflare-deploy')

    # -- build the live commit and deploy it, the pipeline's way
    def drop_checkout(self):
        if os.path.exists(WT):
            self.run(['git', '-C', REPO, 'worktree', 'remove', '--force', WT])
            shutil.rmtree(WT, ignore_errors=True)
    def checkout(self, ref):
        self.drop_checkout()
        os.makedirs(os.path.dirname(WT), exist_ok=True)
        c, out = self.run(['git', '-C', REPO, 'worktree', 'add', '-f', '-q', '--detach', WT, ref])
        if c: raise Wait('git could not check out the live commit: ' + out[-200:])
    def build(self):
        for tool in ('esbuild', 'wrangler'):
            if not os.path.exists(f'{TOOLS}/{tool}'): raise Wait(f'{tool} is missing from the tools folder')
        c, out = self.run(['/usr/local/bin/heavy-run', '--', sys.executable, 'cloudflare/build.py', '--tree'], cwd=WT, env={**os.environ, 'ESBUILD': f'{TOOLS}/esbuild'})
        if c: raise Wait('the build failed: ' + out[-300:])
    def deploy(self, ref):
        env = {**os.environ, 'CLOUDFLARE_API_TOKEN': self.vault('org/teroir/cloudflare-deploy', 'token'), 'CLOUDFLARE_ACCOUNT_ID': self.ids()['account'],
               'XDG_CONFIG_HOME': WCFG, 'WRANGLER_SEND_METRICS': 'false'}
        try: c, out = self.run(['/usr/local/bin/heavy-run', '--', f'{TOOLS}/wrangler', 'pages', 'deploy', '.work/dist', '--project-name', PROJECT, '--branch', self.T['branch'],
                                '--commit-hash', ref, '--commit-dirty=true'], cwd=WT + '/cloudflare', env=env)
        except subprocess.TimeoutExpired: self.say('the deploy command timed out; the smoke decides what is live'); return
        if c or 'Deployment complete' not in out: raise Fail('the deploy failed: ' + out[-300:])
    def smoke(self, ref):
        try: c, out = self.run([sys.executable, '-I', WT + '/cloudflare/smoke.py', self.T['base'], '--ref', ref], timeout=1500)
        except subprocess.TimeoutExpired: return False, 'the smoke timed out'
        return c == 0, out.strip().splitlines()[-1][:200] if out.strip() else 'no output'
    def vault_copy_matches(self, addr):
        try: return hmac.compare_digest(self.vault('org/teroir/site-runtime', 'FOOTER_POSTAL'), addr)
        except Wait: return None


def apply(W, addr, ref=None, force=False):
    """Steps 2-5. Returns the build it is live on. Raises Wait (the live site is unchanged; try again next tick) or Fail.
    force: redeploy even when the live site already holds this address (the rehearsal)."""
    T, prod = W.T, W.T['env'] == 'production'
    W.secret(); W.vault('org/teroir/cloudflare-site', 'token'); W.vault('org/teroir/cloudflare-deploy', 'token')
    head = None
    def pipeline_took_over():
        """Has the deploy pipeline started, or main moved, since this run began? (Then production is the pipeline's.)"""
        busy = W.pipeline_busy()
        return prod and (busy is True or W.main_head() != head)
    if prod:
        ref = W.live_ref(T['base'])
        if not ref: raise Wait('production did not say which build it is')
        busy, head = W.pipeline_busy(), W.main_head()
        if busy is True: raise Wait('the deploy pipeline is running; not touching production')
        if busy is None and head != ref: raise Wait('GitHub could not be asked and main is ahead of production (a deploy may be running); not touching it')
        if W.holds(T['base'], addr) is None: raise Wait('production does not answer the proof question (/api/footer)')
    elif not ref: raise Wait('the rehearsal needs --ref')

    W.set_secret(T['set'], addr)                                   # step 3: from here on a problem is a failure
    if force or W.holds(T['base'], addr) is not True:              # step 4: only when the live site does not already hold it
        before = W.current_deploy()
        try:
            try: W.checkout(ref); W.build()
            except Wait as e: raise Fail(str(e))                   # the secret is already set: a person should know
            # the pipeline started while we built: its own deploy carries the new address; the next run checks it
            if pipeline_took_over(): raise Wait('the deploy pipeline started while building; it deploys the new address itself')
            W.deploy(ref)
            ok, why = W.smoke(ref)
            if not ok:
                # Roll back unless production is verifiably the pipeline's now. "The site does not answer" is NOT that:
                # a dead deployment is exactly what the rollback is for.
                now = W.live_ref(T['base'])
                if prod and now and now != ref: raise Wait('a newer build went live during the smoke; the next run checks it')
                try: took = pipeline_took_over()
                except Wait: took = False                          # cannot tell: the site's health comes first
                if prod and took:
                    raise Fail(f'the new deployment failed its smoke ({why}) while the deploy pipeline is running; NOT rolled back, the pipeline\'s deploy replaces it. Check production')
                if prod and before:
                    try: W.rollback(before)
                    except Exception as e: raise Fail(f'the new deployment failed its smoke ({why}) AND the rollback failed ({e if isinstance(e, Fail) else type(e).__name__}). PRODUCTION MAY BE DOWN: roll back by hand in the Cloudflare dashboard (Pages, teroir-site, Deployments)')
                    raise Fail(f'the new deployment failed its smoke ({why}); production was rolled back to the one before, which holds the OLD address')
                raise Fail(f'the new deployment failed its smoke ({why})')
        finally: W.drop_checkout()
    for host in (T['base'],) + tuple(T['also']):                   # step 5: every host must hold the new address
        for _ in range(20):
            got = W.holds(host, addr)
            if got: break
            W.sleep(6)
        if not got: raise Fail(f'{host.split("//")[1]} does not hold the new address after the deploy ({"no answer" if got is None else "it holds another one"})')
    # The address is live and proven. Last look: did main move while we deployed? Then the pipeline deploys too; wait for
    # it, and say so if production does not end on the head of main (our deploy may have landed after the pipeline's).
    warn = ''
    if prod:
        try:
            if pipeline_took_over():
                for _ in range(90):
                    if W.pipeline_busy() is not True: break
                    W.sleep(10)
                live, top = W.live_ref(T['base']), W.main_head()
                if live != top: warn = f'main moved while the address was being deployed, and production is on build {live[:7] or "?"}, not the head of main {top[:7]}. Check the last deploy run; a re-run or the next merge fixes it'
                if W.holds(T['base'], addr) is not True: raise Fail('after the pipeline\'s own deploy production no longer holds the new address')
        except Wait: warn = 'could not check whether main moved during the deploy (git or GitHub did not answer). Check that production is on the head of main'
    return (W.live_ref(T['base']) or ref), warn


def held_everywhere(W, addr):
    return all(W.holds(h, addr) is True for h in (W.T['base'],) + tuple(W.T['also']))


def tick(W, queue=QUEUE, state=STATE, ref=None):
    """One cron run. Returns a word for what happened (selftest reads it)."""
    mtime, addr = W.queued(queue)
    if mtime is None: return 'nothing queued'
    env = W.T['env']
    try: st = W.load(state)
    except ValueError:
        st = {}; W.say('the state file was unreadable; moved aside, starting over (applying twice changes nothing)')
        W.alert(3, 'footer address job: state file reset (site)', 'footer_postal.json was unreadable and was moved aside (.bad-<time>). The job starts over; applying the same address twice changes nothing.')
    if st.get('target') != env: st = {}                            # a rehearsal's record never counts for production
    if st.get('applied_mtime') == mtime: return 'already applied'
    if st.get('for_mtime') != mtime: st = {'target': env, 'for_mtime': mtime, 'tries': 0, 'waits': 0}
    clean = scrubber(addr)
    def done(live, warn=''):
        recovered = st.get('tries') or st.get('waits', 0) >= WAIT_ALERT_AFTER
        if warn: W.say(clean(warn)); W.alert(4, 'footer address applied, but check the live build (site)', clean(f'The new footer address is live. {warn}. Log: {DIR}/footer_postal.log'))
        W.save(state, {'target': env, 'applied_mtime': mtime, 'applied_at': time.strftime('%FT%TZ', time.gmtime(W.now())), 'build': live})
        W.say(f'applied: {1 + len(W.T["also"])} host(s) hold the new address, build {live[:7]}')
        if recovered: W.alert(1, 'footer address applied (site)', 'The new footer address is live after earlier trouble.')
        if env == 'production' and W.vault_copy_matches(addr) is False:
            W.alert(3, 'vault copy of the footer address is stale (site)', 'The site now uses the new footer address, but org/teroir/site-runtime FOOTER_POSTAL still holds the old one. '
                    'server-hardening: set it from /var/lib/teroir-postal/site_footer_postal.txt and destroy the old versions. Do not print it.')
        return 'applied'
    try:
        if st.get('gave_up_mtime') == mtime:                       # stopped deploying; a later pipeline deploy may have made it live
            return done(W.live_ref(W.T['base'])) if not problem(addr) and held_everywhere(W, addr) else 'gave up'
        bad = 'the queued file is not readable text' if addr is None else problem(addr)
        if bad:
            st['tries'] = TRIES - 1; raise Fail(bad + ' (it will not be applied; ops\' trigger must write it again)')
        return done(*apply(W, addr, ref))
    except Wait as e:
        st['waits'] = st.get('waits', 0) + 1; W.save(state, st); W.say(clean(f'waiting ({st["waits"]}): {e}'))
        if st['waits'] == WAIT_ALERT_AFTER: W.alert(4, 'footer address not applied yet (site)', clean(f'A new footer address has been waiting for {WAIT_ALERT_AFTER} runs: {e}. It keeps trying every 15 min. Log: {DIR}/footer_postal.log'))
        return 'wait'
    except Exception as e:
        why = str(e) if isinstance(e, Fail) else f'unexpected {type(e).__name__}'
        st['tries'] = st.get('tries', 0) + 1; last = st['tries'] >= TRIES
        if last: st['gave_up_mtime'] = mtime
        W.save(state, st); W.say(clean(f'FAILED (try {st["tries"]} of {TRIES}): {why}'))
        W.alert(4, 'footer address apply FAILED (site)', clean(f'{why}. ' + ('It has stopped trying to deploy. The next pipeline deploy carries the new address if the setting was saved; this job records it when it sees it. To retry now: delete "gave_up_mtime" from footer_postal.json.' if last else 'It tries again in 15 min.') + f' Log: {DIR}/footer_postal.log'))
        return 'gave up' if last else 'fail'


# ---------------------------------------------------------------- selftest: a pretend world, no network
class Pretend(World):
    def __init__(self, T, addr_live='1 Old Home Rd, Hometown, UT 84000', **odd):
        super().__init__(T); self.odd, self.did, self.said, self.alerts = odd, [], [], []
        self.live, self.cfg, self.head, self.ref, self.state, self.queue = addr_live, addr_live, 'a' * 40, 'a' * 40, {}, None
    def now(self): return 1.8e9
    def say(self, line): self.said.append(line)
    def alert(self, pri, title, msg): self.alerts.append((pri, title, msg))
    def secret(self): return 's3'
    def vault(self, path, field):
        if self.odd.get('sealed'): raise Wait(f'the vault did not give {path} (sealed?)')
        return self.odd.get('vault_addr', 'old') if field == 'FOOTER_POSTAL' else 'tok'
    def queued(self, path): return self.queue or (None, None)
    def load(self, path):
        if self.odd.get('bad_state'): raise ValueError('x')
        return dict(self.state)
    def save(self, path, st): self.state = dict(st)
    def holds(self, base, addr):
        if self.odd.get('no_endpoint'): return None
        if self.odd.get('custom_stale') and 'pages.dev' not in base: return False
        return self.live == addr
    def live_ref(self, base): return self.ref
    def main_head(self): self.did.append('fetch'); return self.head
    def pipeline_busy(self): return self.odd.get('busy', False)
    def set_secret(self, envs, addr):
        self.did.append('set:' + ','.join(envs))
        if self.odd.get('patch_loses'): raise Fail('setting the address changed the Pages production settings (variables lost: [\'GUIDE_KEY\']). Not redeployed.')
        if self.odd.get('echo'): raise Fail(f'Cloudflare said 400: bad value {addr.upper()}')
        self.cfg = addr
    def current_deploy(self): return 'dep-before'
    def rollback(self, dep):
        if self.odd.get('rollback_breaks'): raise Fail('Cloudflare said 500 to POST deployments/x/rollback (error numbers [])')
        self.did.append('rollback:' + dep); self.live = '1 Old Home Rd, Hometown, UT 84000'; self.ref = 'a' * 40
    def drop_checkout(self): self.did.append('drop')
    def checkout(self, ref): self.did.append('checkout:' + ref[:4])
    def build(self):
        self.did.append('build')
        if self.odd.get('main_moves'): self.head = 'b' * 40
        if self.odd.get('build_breaks'): raise Wait('the build failed: boom')
    def deploy(self, ref):
        self.did.append('deploy:' + self.T['branch']); self.live = self.cfg
        if self.odd.get('push_at_deploy'): self.head = 'f' * 40; self.odd['busy'] = bool(self.odd.get('pipeline_follows'))   # a merge landed as we deployed
    def sleep(self, s):
        self.did.append('sleep')
        if self.odd.get('pipeline_follows'): self.ref = self.head; self.odd['busy'] = False                        # the pipeline's own deploy lands
    def smoke(self, ref):
        self.did.append('smoke')
        if self.odd.get('dies'): self.ref = ''; return False, 'no answer'                                          # the new deployment answers nothing at all
        if self.odd.get('pipeline_lands'): self.ref = self.head = 'e' * 40; return False, 'build aaaaaaa: FAIL'   # a newer build went live under the smoke
        return (not self.odd.get('smoke_fails')), 'build aaaaaaa: FAIL' if self.odd.get('smoke_fails') else 'pass'
    def vault_copy_matches(self, addr): return self.odd.get('vault_addr', 'old') == addr


def selftest():
    n = [0, 0]
    def ok(cond, what):
        n[0] += 1
        if not cond: n[1] += 1; print('FAIL', what)
    NEW, P = '500 Main St Ste 210, Anytown, UT 84000', TARGETS['production']
    leak = lambda w: any(NEW.lower() in str(x).lower() or 'old home' in str(x).lower() for x in w.said + w.alerts + w.did + [json.dumps(w.state)])
    # the proof: one pinned vector, the same one cloudflare/test_footer.mjs pins for api/footer.js
    a = proof_of('s3', '0' * 32, NEW)
    ok(len({a, proof_of('s3', '1' * 32, NEW), proof_of('s4', '0' * 32, NEW), proof_of('s3', '0' * 32, NEW + ' ')}) == 4, 'the proof depends on the secret, the nonce and the address')
    ok(proof_of('s3', '0' * 32, NEW) == PINNED, f'the proof matches the pinned vector ({proof_of("s3", "0" * 32, NEW)})')
    # the last gate on the file
    for bad in ('', 'x', 'two\nlines of address 12345', 'a' * 161, '500 Main St <b>Ste 2</b>, UT 84000', 'https://example.com/500 Main St 84000 x', 'no numbers here at all, sorry', '1234567890 12345 6789'):
        ok(problem(bad) is not None, f'a bad line is refused ({bad[:20]!r})')
    ok(problem(NEW) is None and problem("P.O. Box 12, O'Neil & Sons, Anytown, UT 84000-1234") is None, 'a real mailbox line passes')

    def world(**odd):
        w = Pretend(P, **odd); w.queue = (111, odd.get('queued', NEW)); return w
    # the plain run: set first, then checkout, build, deploy, smoke, drop; every host checked; state saved; nothing leaks
    w = world(); r = tick(w)
    ok(r == 'applied' and [d.split(':')[0] for d in w.did if d not in ('fetch', 'sleep')] == ['set', 'checkout', 'build', 'deploy', 'smoke', 'drop'], f'the steps run in order ({w.did})')
    ok(w.did.index('set:production,preview') < w.did.index('deploy:main'), 'both environments get the address, before the deploy to main')
    ok(w.state.get('applied_mtime') == 111 and w.state.get('build') == 'a' * 40 and 'applied_at' in w.state, 'the apply time and build are recorded')
    ok(not leak(w), 'the address is in no log line, alert or state')
    ok([a[0] for a in w.alerts] == [3] and 'server-hardening' in w.alerts[0][2], 'a stale vault copy is flagged to server-hardening, once')
    w.did.clear(); w.alerts.clear(); ok(tick(w) == 'already applied' and not w.did and not w.alerts, 'the same file is never applied twice')
    w.queue = (222, NEW); w.live = 'x'; ok(tick(w) == 'applied' and w.state['applied_mtime'] == 222, 'a newer file is applied again')
    ok(tick(world(vault_addr=NEW)) == 'applied', 'no vault note when the vault already holds it')
    w = world(); w.queue = None; ok(tick(w) == 'nothing queued' and not w.did and not w.said, 'no file: nothing happens, nothing is said')
    # already live (state lost): the secret is still set, but nothing is redeployed
    w = world(); w.live = NEW; ok(tick(w) == 'applied' and 'set:production,preview' in w.did and not any(d.startswith('deploy') for d in w.did), 'already live: set the secret, skip the deploy')
    # waits: nothing changed, alert once after an hour
    for odd, word in (({'sealed': 1}, 'vault'), ({'no_endpoint': 1}, 'proof question')):
        w = world(**odd); rs = [tick(w) for _ in range(6)]
        ok(rs == ['wait'] * 6 and not any(d.startswith(('set', 'deploy')) for d in w.did) and len(w.alerts) == 1 and w.alerts[0][0] == 4 and word in w.alerts[0][2], f'{word}: waits, changes nothing, one alert ({w.alerts})')
    w = world(busy=True); ok(tick(w) == 'wait' and not any(d.startswith('set') for d in w.did) and 'pipeline is running' in w.said[0], 'the pipeline is running: wait, touch nothing')
    w = world(busy=None); w.head = 'c' * 40; ok(tick(w) == 'wait' and not any(d.startswith('set') for d in w.did) and 'main is ahead' in w.said[0], 'GitHub silent and main ahead of production: wait, touch nothing')
    w = world(busy=None); ok(tick(w) == 'applied', 'GitHub silent but production is on the head of main: go on')
    w = world(); w.head = 'c' * 40; ok(tick(w) == 'applied' and 'checkout:aaaa' in w.did and w.state['build'] == 'a' * 40, 'pipeline idle, main ahead (a failed run): the LIVE build is redeployed, never an older or a newer one')
    w = world(); w.ref = ''; ok(tick(w) == 'wait', 'production does not name its build: wait')
    # failures: alert at once, three tries, then stop until the file changes
    w = world(smoke_fails=1); rs = [tick(w) for _ in range(5)]
    ok(rs == ['fail', 'fail', 'gave up', 'gave up', 'gave up'] and len(w.alerts) == 3 and all(a[0] == 4 for a in w.alerts), f'a failure alerts each try and stops after {TRIES} ({rs})')
    ok(w.did.count('rollback:dep-before') == 3 and 'rolled back' in w.alerts[0][2] and 'stopped trying' in w.alerts[2][2] and w.did.count('drop') == 3, 'a failed smoke rolls production back and says so; the checkout is always removed')
    w.queue = (333, NEW); w.odd.clear(); ok(tick(w) == 'applied' and w.state['applied_mtime'] == 333, 'a new file starts over')
    w = world(smoke_fails=1); tick(w); w.odd.clear(); r = tick(w)
    ok(r == 'applied' and [a[0] for a in w.alerts] == [4, 1, 3], f'the next try can succeed, and success after trouble is noted ({[a[:2] for a in w.alerts]})')
    w = world(main_moves=1); r = tick(w)
    ok(r == 'wait' and not any(d.startswith('deploy') for d in w.did) and 'drop' in w.did and not w.alerts and 'started while building' in w.said[0], 'main moved while building: no deploy (the pipeline does it), checked again next run')
    w.odd.clear(); w.ref = w.head; w.live = NEW; w.did.clear(); ok(tick(w) == 'applied' and not any(d.startswith('deploy') for d in w.did), 'and the next run finds the pipeline made it live')
    w = world(pipeline_lands=1); r = tick(w)
    ok(r == 'wait' and not any(d.startswith('rollback') for d in w.did) and not w.alerts and 'newer build went live' in w.said[0], f'a newer build goes live during the smoke: NO rollback over it ({w.did})')
    w = world(dies=1); r = tick(w)
    ok(r == 'fail' and w.did.count('rollback:dep-before') == 1 and 'rolled back' in w.alerts[0][2] and w.ref == 'a' * 40, f'a deployment that answers nothing IS rolled back ({w.did})')
    w = world(dies=1, rollback_breaks=1); r = tick(w)
    ok(r == 'fail' and 'PRODUCTION MAY BE DOWN' in w.alerts[0][2] and 'failed its smoke' in w.alerts[0][2] and w.alerts[0][0] == 4, 'the rollback itself fails: the alert says production may be down')
    w = world(smoke_fails=1); calls = []; w.pipeline_busy = lambda: (calls.append(1), len(calls) > 2)[1]; r = tick(w)
    ok(r == 'fail' and not any(d.startswith('rollback') for d in w.did) and 'NOT rolled back' in w.alerts[0][2] and w.alerts[0][0] == 4, 'smoke fails while the pipeline is running: no rollback, but an alert at once')
    w = world(smoke_fails=1); n_fetch = []; real_head = w.main_head
    def flaky():
        n_fetch.append(1)
        if len(n_fetch) > 2: raise Wait('git could not fetch main')
        return real_head()
    w.main_head = flaky; r = tick(w)
    ok(r == 'fail' and w.did.count('rollback:dep-before') == 1, 'smoke fails and git cannot say whether main moved: the site comes first, rolled back')
    w = world(push_at_deploy=1, vault_addr=NEW); r = tick(w)
    ok(r == 'applied' and [a[0] for a in w.alerts] == [4] and 'not the head of main' in w.alerts[0][2] and w.state.get('applied_mtime') == 111, f'main moved as we deployed and production is not on it: applied, and said at once ({w.alerts})')
    w = world(push_at_deploy=1, pipeline_follows=1, vault_addr=NEW)
    r = tick(w); ok(r == 'applied' and not w.alerts and w.ref == 'f' * 40, f'main moved as we deployed and the pipeline\'s deploy followed: waited for it, applied, nothing to say ({w.alerts}, {w.did[-6:]})')
    w = world(smoke_fails=1, busy_later=1); orig = w.pipeline_busy; calls = []; w.pipeline_busy = lambda: (calls.append(1), len(calls) > 1)[1]
    ok(tick(w) == 'wait' and not any(d.startswith(('rollback', 'deploy')) for d in w.did), 'the pipeline starts after the first look: no deploy, no rollback')
    # stopped deploying, then a pipeline deploy makes it live: recorded on the next look, with the notes
    w = world(smoke_fails=1); [tick(w) for _ in range(3)]; n0 = len(w.alerts); w.did.clear(); w.live = NEW
    ok(tick(w) == 'applied' and w.state.get('applied_mtime') == 111 and not any(d.startswith(('set', 'deploy')) for d in w.did) and [a[0] for a in w.alerts[n0:]] == [1, 3], 'gave up, then a pipeline deploy made it live: recorded, and said')
    # a rehearsal's record never counts for production
    w = world(); w.state = {'target': 'preview', 'applied_mtime': 111}; ok(tick(w) == 'applied' and w.state['target'] == 'production', 'a preview record does not stop the production apply')
    # the scrub: whole, re-spaced, re-cased, escaped, cut off
    cl = scrubber("500 Main St Ste 210, O'Neil & Sons, Anytown, UT 84000")
    for dirty in ("500 Main St Ste 210, O'Neil & Sons, Anytown, UT 84000", '500  MAIN ST  STE 210,O\u0027Neil \\u0026 Sons,Anytown,UT 84000', '500+Main+St+Ste+210%2C+O%27Neil+%26+Sons', 'bad value 500 Main St Ste 210, O', 'Ste 210, O&#39;Neil &amp; Sons, Anytown', 'Sons, Anytown, UT 84000 is bad'):
        out = cl('Cloudflare said: ' + dirty + ' end')
        ok('[address]' in out and not re.search(r'main|ste 210|neil|sons|anytown|84000', out, re.I), f'the scrub removes {dirty[:28]!r} -> {out!r}')
    ok(cl('the build failed: exit 1, build 1a1bccb on https://teroir-site.pages.dev: FAIL') == 'the build failed: exit 1, build 1a1bccb on https://teroir-site.pages.dev: FAIL', 'the scrub leaves ordinary lines alone')
    for odd, word in (({'patch_loses': 1}, 'variables lost'), ({'build_breaks': 1}, 'build failed'), ({'custom_stale': 1}, 'does not hold')):
        w = world(**odd); r = tick(w)
        ok(r == 'fail' and len(w.alerts) == 1 and word in w.alerts[0][2] and not leak(w), f'{word}: a failure with an alert ({w.alerts})')
        ok(not any(d.startswith('deploy') for d in w.did) or odd.get('custom_stale'), f'{word}: nothing is deployed')
    w = world(echo=1); tick(w); ok(not leak(w) and '[address]' in w.alerts[0][2], 'an error that repeats the address is scrubbed before it is logged or sent')
    w = world(queued='two\nlines 12345 of it'); ok(tick(w) == 'gave up' and not w.did and len(w.alerts) == 1 and 'more than one line' in w.alerts[0][2], 'a bad file is refused once, with an alert, and nothing is touched')
    w = world(bad_state=1, vault_addr=NEW); ok(tick(w) == 'applied' and [a[0] for a in w.alerts] == [3] and 'moved aside' in w.alerts[0][2], 'an unreadable state file is moved aside, said once, and the job starts over')
    w = world(); w.queue = (111, None); ok(tick(w) == 'gave up' and not w.did and 'not readable text' in w.alerts[0][2], 'a queue file that is not text is refused')
    # the rehearsal target touches only preview
    w = Pretend(TARGETS['preview']); w.queue = (1, NEW); r = tick(w, ref='d' * 40)
    ok(r == 'applied' and 'set:preview' in w.did and 'deploy:footer-test' in w.did and 'checkout:dddd' in w.did and not any('production' in d or d == 'deploy:main' or d.startswith('rollback') for d in w.did) and not w.alerts, f'the rehearsal touches only preview ({w.did})')
    print(f'{n[1]} of {n[0]} footer checks FAILED' if n[1] else f'footer_postal selftest: {n[0]} checks pass')
    return 1 if n[1] else 0


PINNED = '657cdf2fd31496b785747af9aa9463163ecbd955eee060ff4a1365918954e2ba'   # secret "s3", nonce 32 zeros, the selftest's made-up address


def main(argv):
    arg = lambda name, d=None: argv[argv.index(name) + 1] if name in argv else d
    cmd = argv[0] if argv else ''
    if cmd == 'selftest': return selftest()
    T = TARGETS[arg('--target', 'production')]
    W = World(T, arg('--secret-file', DIR + '/cron_secret'))
    if cmd == 'check':
        _, addr = W.queued(arg('--queue', QUEUE))
        for host in (T['base'],) + tuple(T['also']):
            code, _, _ = W.http(f'{host}/api/footer?n={"0" * 32}', {'Authorization': 'Bearer ' + W.secret()})
            print(f'{host.split("//")[1]}: answers the proof question: {"yes" if code == 200 else f"no (http {code})"}' +
                  (f'; holds the queued address: {"yes" if W.holds(host, addr) else "no"}' if addr and code == 200 else ''))
        return 0
    if cmd not in ('tick', 'rehearse'): print(__doc__); return 2
    lock = open(LOCK, 'w')                                          # one run at a time, rehearsals included
    try: fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        if cmd == 'rehearse': print('rehearse: another run holds the lock; nothing done'); return 1
        return 0
    if cmd == 'rehearse':   # production, the address it ALREADY holds (read from the vault, never shown): set, redeploy, smoke, prove
        try: addr = W.vault('org/teroir/site-runtime', 'FOOTER_POSTAL')
        except Wait as e: print('rehearse: Wait', e); return 1
        if T['env'] != 'production' or W.holds(T['base'], addr) is not True:
            print('rehearse: production does not hold the vault\'s address (or does not answer); nothing done'); return 1
        try: ref, warn = apply(W, addr, force=True)
        except (Wait, Fail) as e: print('rehearse:', type(e).__name__, scrubber(addr)(e)); return 1
        print(f'rehearse: production redeployed with the same address and proved on {1 + len(T["also"])} hosts, build {ref[:7]}' + (f'. NOTE: {warn}' if warn else '')); return 0
    r = tick(W, arg('--queue', QUEUE), arg('--state', STATE), arg('--ref'))
    return 1 if r == 'fail' else 0



if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
