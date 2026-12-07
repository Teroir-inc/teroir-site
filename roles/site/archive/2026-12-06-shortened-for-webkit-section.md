# Notes shortened in HANDOVER.md on 2026-12-06 (to make room for the WebKit walks section): the full text

- Vercel is GONE (12-06, owner asked; brief 2026-12-06-vercel-delete). Deleted through the Vercel API: the Upstash store
  (upstash-kv-indigo-kite) and its integration, then the project (was prj_OHxdyV2puoTqfbKUmwfIenIBdu41). teroir.vercel.app
  answers 404 DEPLOYMENT_NOT_FOUND. Before the delete the whole store was exported once more: 14 keys (13 + this run's
  marker; 6 bookings, 1 share sign-up, the founding counter, a yard counter, 2 old export markers), every data key identical
  in D1, nothing to copy. An encrypted copy (team sops keys, mode 600, never in git) is on the server with the project's
  env var NAMES; its place is in CHECKPOINT. It holds booking emails and D1 has the same rows: delete it once nobody needs it.
  vercel.json STAYS: the Cloudflare worker reads its redirects, headers and rewrites (its `git` and `github` keys do nothing now).
  Left for the owner: uninstall the Vercel GitHub app from the Teroir-inc org (our GitHub token cannot see app installs).
  The vault's teroir/vercel token is retired (revoked through the API 12-06).

## Footer address job (12-06; owner: home address never shown, a mailbox address replaces it; brief 2026-12-06-site-footer-postal)
- ops' mailbox trigger queues the new address on the server; `cloudflare/footer_postal.py` (installed copy
  site-95/footer_postal.py, root crontab every 15 min, no model) sets the FOOTER_POSTAL secret on the Pages project,
  redeploys the LIVE build (Pages binds secrets at deploy time), smokes it, and proves all three hosts hold it through
  `/api/footer` (an HMAC keyed with the cron secret; the address is never shown, printed or logged).
- It waits while the deploy pipeline runs and never rolls back over a newer build. Failure = server-alert p4; three tries.
- Check by hand: `python3 -I /root/.local/share/site-95/footer_postal.py check` (yes/no per host). Details: CHECKPOINT
  ("FOOTER ADDRESS JOB"), LIMP-STATE section B. After changing the source, install the copy again.
- The job does not write the vault; after an apply server-hardening updates org/teroir/site-runtime FOOTER_POSTAL.


- THE LOOP (teroir.com/world), PR #104, branch loop-world, worktree /root/scratch-site/loop/wt. HELD for merge.
  Wyatt's notes (11-29): "scrolling through the monitor of the PC is not immersive enough and the internal matrix zone
  puts the camera way too close to the action". Fixing now:
  - monitor dive fills the frame; network leg high and wide; story: tenant leak -> house -> door (rules) -> owner's
    person approves -> plumber's agent -> signed receipt; cleaner/insurer dimmed as "coming".
  - Optional first-node tag: ?node=<partner tag> (strict ^[A-Z]{2,4}\.BOS$; only in the link; approved 11-29).
  - Then: independent review, recordings to the orchestrator, merge after Wyatt's OK; then a /vision link to /world.

- Loop: source world-src/ (vercelignored), build to world/ (committed):
  `cd world-src && heavy-run -- node node_modules/vite/bin/vite.js build`. Stills/recordings: scripts in
  /root/scratch-site/loop (headless WebGL: unset DISPLAY, --use-angle=swiftshader --enable-unsafe-swiftshader,
  PLAYWRIGHT_BROWSERS_PATH=/opt/browser/ms-playwright, flock /run/lock/headless-browser.lock, heavy-run -m 2G).
  ?o=<offset> renders one frame; ?capture drives recordings.
