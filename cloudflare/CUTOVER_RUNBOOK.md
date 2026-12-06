# teroir-site: Vercel -> Cloudflare Pages cutover (Fri 12-04)

Rollback: RETIRED 12-05 (see the last section). Until then: Vercel stayed deployed; rollback = point the DNS records back (saved in step P4).
Never inside Wed 12:00-16:00Z. Pick a low-traffic hour Fri (suggest 18:00Z, after the 17:00Z nurture run).

## Pre-flight (Thu)
P1. Resend: Wyatt stores the fresh sending-only key at org/teroir/resend (api_key). Set it on the PREVIEW, redeploy,
    run money_test.py: expect "pending_webhooks 0" (checkout -> test card -> webhook -> guide email to wyatt+qa-cf@).
P2. Build from the exact main commit: `python3 build.py origin/main`; parity.py vs local again (expect 0 differ).
P3. Production env on Pages (secrets, never printed): STRIPE_SECRET_KEY (live rk_, site-runtime), RESEND_API_KEY from
    org/teroir/resend api_key (NOT site-runtime: it has no Resend field since v7),
    GUIDE_KEY, BOOKING_READ_SECRET, CAL_WEBHOOK_SECRET (= org/teroir/booking), YARD_PASSCODE, FOOTER_POSTAL, GEMINI,
    CRON_SECRET (= the current site-95/cron_secret until C6 rotates it). STRIPE_WEBHOOK_SECRET is set during the cutover (C4).
P4. Save the current DNS records of teroir.com + wyattworldwide.com (apex + www) to site-95/cfport/dns_before.json.
P5. Deploy production to Pages (`wrangler pages deploy dist --branch main`); test on <hash>.teroir-site.pages.dev:
    pages 200, /api/booking read 200 with the real read secret, /api/waitlist GET 405. No live money calls.
P6. Scripts that call teroir.com (checked 11-30): ops booking_poll.py (UA teroir-ops/1) -> 200 on the CF preview; ops
    email_check (UA fixed in teroir-hq #133) never targets teroir.com; my nurture_tick.sh (curl) fine; funnel_export
    calls Stripe only. Re-test booking_poll style against the production Pages URL in P5.

## Cutover (Fri, about 20 minutes)
C1. Store: final copy. Re-run the reviewed export route (same code as #129, new single-use secret, s-h review of
    the re-add PR) right before C3; import to D1 after truncating it; same per-type proof; shred; removal PR after.
C2. Custom domains on the Pages project: teroir.com, www.teroir.com, wyattworldwide.com, www.wyattworldwide.com.
C3. DNS: point the four records at teroir-site.pages.dev (proxied). Cloudflare-proxied changes apply in seconds.
    Change ONLY the apex + www web records of the two zones. Never touch TXT (Google Workspace / Search Console
    verification, SPF, DKIM, DMARC, Resend), MX or any other record: compare dns_before.json with the zone after C3,
    and every non-web record must be byte-identical.
C4. Stripe live webhook: create a NEW endpoint for https://teroir.com/api/stripe-webhook (same 3 events), set its
    secret as STRIPE_WEBHOOK_SECRET on Pages production, redeploy, then DISABLE the old Vercel-era endpoint.
    Do C4 right after C3, never before (before C3, Vercel would reject new-signed events and Stripe would re-send them
    to Cloudflare later = double fulfilment). Gap risk: an event signed with the old secret that lands on Cloudflare in
    the 1-2 minutes between C3 and C4 is rejected; after C4, list checkout.session.completed events in that window
    via the Stripe API and hand any to ops to fulfil by hand (expected: none at a quiet hour).
C5. Cal.com webhook: unchanged URL (teroir.com/api/booking) and secret; nothing to do.
C6. Cron: NO cron Worker. Our server's hourly nurture_tick.sh (crontab :15, curl default UA, allowed by Cloudflare)
    already calls https://www.wyattworldwide.com/api/nurture; it keeps working after C3. Rotate the secret: write a
    fresh value to site-95/cron_secret (mode 600) AND Pages production CRON_SECRET in the same step, redeploy, run
    nurture_tick.sh once by hand (expect http=200 ok:true). NURTURE RUNS FROM EXACTLY ONE PLACE: the server tick. The
    Worker is NOT deployed (folder renamed cron.DO-NOT-DEPLOY); Vercel cron removed by #131 (898f3bc).
    VERCEL'S CRON MUST BE GONE BEFORE C3: it calls the old Vercel deployment directly (not via DNS), so after the switch
    it would run nurture on stale Upstash data with the still-valid old Resend key = duplicate emails. Merge a PR that
    removes "crons" from vercel.json on Thu (it changes nothing on Cloudflare; build.py ignores crons), and confirm in
    Vercel (project -> Settings -> Cron Jobs) that none is listed. The hourly server tick keeps nurture running meanwhile.
C7. Checks on the real hosts: parity.py against https://teroir.com + www.wyattworldwide.com (expect 0 differ),
    booking read 200, a QA free-guide claim on /free (email arrives), Stripe test checkout NOT possible in live mode:
    instead confirm the new live endpoint shows recent deliveries 2xx when the next real event comes.
C7b. Unsubscribe live check: QA address token -> GET 200 form, POST one-click 200, Stripe customer unsub=true (proven on preview 12-01).
C8. Report to orchestrator; ops-49 for the booking sync; PA for Wyatt (revoke the old Resend key).

## Tools and rollback (added 12-04; each step is a command in cloudflare/cutover.py, DNS in cloudflare/cutover_dns.py)
Order on the day: ttl60 (20 min before) -> secret-set -> merge the export PR, wait for the Vercel deploy -> snapshot before ->
domains-add -> store -> switch wyattworldwide.com (canary), www.teroir.com, teroir.com, www.wyattworldwide.com -> stripe ->
snapshot after + cutover_dns.py verify -> (after the :19 mark, clear of the :15 tick) cron -> secret-del + the removal PR.
- Known gap: a form or booking that lands on Vercel between `store` and the switch of its host (about 2 minutes) stays in the
  old store only. `store` runs right before the switches for that reason (domains-add first: a pending domain changes nothing).
  The team emails for those posts are still sent; after the cutover, check the inbox for any in that window and hand them to ops.
- `stripe` turns the old endpoint off only after the live host accepted a harmless event signed with the NEW secret (200) and
  refused a badly signed one (400). Until then the old endpoint stays on. A re-run removes its own half-made endpoint first.
- If `store` reports that the request died on the way, the single-use marker may be spent: stop, do not switch, tell the orchestrator.
- Rehearsed 12-04 on a throwaway hostname: with ONE re-check request after the DNS change the host serves in ~7 s; without
  it there are ~90 s of 522 errors; repeated re-checks leave the domain in an error status. `switch` does it the right way.
- The live Stripe endpoint is on www.wyattworldwide.com/api/stripe-webhook (not teroir.com): `stripe` reuses the old address.
  The handler re-reads every event from Stripe and delivers once per session, so a wrong-secret event is still handled.
- Cloudflare answers the default Python-urllib user agent with 403. Scripts that call the site must send a named one.
ROLLBACK (`python3 -I cloudflare/cutover.py rollback`, tested 12-04 with `cutover_dns.py selftest`): the four web records go
back exactly as saved in dns_before.json, the old Stripe endpoint is enabled and the new one disabled, the old cron secret
file is restored. Vercel is untouched until 12-11. Use it when a switched host does not serve within 2 minutes, a proof
check fails, or the Stripe step fails. Rows written to D1 after the switch are not in the old store: list them and hand
them to ops. One host only: `python3 -I cloudflare/cutover_dns.py rollback <host>`.

## Done (Fri 12-04, 18:25-18:36Z)
Cut over with no rollback. Store copy 18:25Z (11 keys, proof pass, dump shredded); hosts switched 18:25-18:30Z, canary first;
Stripe endpoint swapped 18:31Z after a signed proof (0 checkouts in the window); 205 URLs compared before/after; non-web DNS
records identical to the save; booking read, a QA guide claim and the unsubscribe flow proven on the real hosts; cron secret
rotated 18:35Z and the nurture tick answered http=200; export secret deleted, route removed the same day (#145).
- Each host took 20-100 s to move, with both platforms answering correctly meanwhile (public DNS caches expire one by one).
- Cloudflare hid email addresses on 15 pages (its "Email Address Obfuscation" zone setting). build.py now marks every
  address in the static pages and the worker does the same for pages a handler writes (src/email_off.js), so Cloudflare
  leaves them alone; the site token cannot read or change zone settings.
- Right after a redeploy the previous deployment can still answer for a few seconds (the old cron secret got one 200).
- Deploys: every push to main runs .github/workflows/deploy.yml. By hand from the server: build.py, then `wrangler pages deploy`.

## Post (until 12-11)
- Watch: Pages logs for 5xx, Stripe endpoint failures, Cal.com webhook failures, nurture cron log at 17:00Z.
- 12-05: Vercel retired (orchestrator). vercel.json sets `git.deploymentEnabled: false` and `github.silent: true`, so pushes
  and PRs no longer build or comment there. `cutover.py rollback` is no longer a path back: the Vercel copy is frozen at
  e1a2177 and Cloudflare rolls a bad deploy back by itself. The project stays dormant; deleting it, removing its Upstash
  integration and disconnecting the Vercel GitHub app are owner steps in Vercel settings, no rush.
- 12-06: the Vercel project, its Upstash store and the Upstash integration are DELETED (owner asked). A last export of the
  store matched D1 key for key; an encrypted copy is kept on the server (roles/site/HANDOVER.md, "Hosting"). There is no
  Vercel copy of the site any more, so `cutover.py rollback` and the Vercel steps above are history only.
