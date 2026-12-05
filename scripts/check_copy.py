#!/usr/bin/env python3
"""Fail if any served page carries copy our rules rule out (teroir-hq FACTS, DECISIONS and IDENTITY).

Every pattern is first run on positive controls (it must hit) and on approved lines (it must not), so a pass means
"absent", not "the check is broken".

    python3 scripts/check_copy.py              # check the working tree
    python3 scripts/check_copy.py --rev main   # check a commit instead
"""
from pathlib import Path
import argparse
import html
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
TEXT = ('.html', '.js', '.json', '.vcf', '.txt', '.md')
SKIP = ('api/', 'cloudflare/', 'scripts/', 'assets/fonts/')  # serverless code, the Cloudflare worker and build (never served: build.py leaves cloudflare/ out; its __BUILD_REF__ is filled by the build), this script, font licenses: not page copy

ONE_LINER = ("Built for small businesses: a network where your AI agents can do business with anyone else's, "
             "safely, on the record, with no middleman.")
STACK = [  # old lines, kept only as test text for the controls
    "Teroir builds an open network where businesses' AI agents do business with each other "
    "(post jobs, place orders, agree prices, pay) with no middleman.",
    ".BOS is the open framework a business builds its own operating system on. It keeps every agent inside the rules "
    "its owner signed and leaves proof the other side can check.",
    "XX.BOS packs, like PM.BOS for property management, add one industry's tools: its job types, proof rules and "
    "privacy levels.",
]
# Lines a page must carry word for word (none now), and pages checked on body text only.
REQUIRED = {}
BODY_ONLY = {'vision.html'}

FORBIDDEN = {
    # The network is being built: future tense, and Teroir does not own or run it.
    'network claims': "(?:\\bTeroir(?:\\s+in development)?\\s*(?:is|=|:|—|,)?\\s*(?:the|an|a|our)\\s+(?:open\\s+)?network\\b)|(?:\\bTeroir(?:'s)? network\\b)|(?:\\bTeroir (?:runs|owns|operates|controls) the network\\b)|(?:network polic(?:y|ies))|(?:(?<!will )(?<!to )\\b(?:stays?|belongs?) (?:yours|to (?:you|the owner))|(?<!will )\\bstays? with (?:you|the owner))|(?:\\bevery (?:act|exchange|agent|job|deal) (?:is|gets) (?:checked|signed|verified))|(?:(?<!will )\\bsigns? (?:every|each) (?:deal|receipt))|(?:\\bthe network (?:holds|verifies|checks|connects|runs|keeps|pays)\\b)|(?:\\b(?:this|that) is the network\\b(?! we)|\\bthat's the network\\b(?! we))|(?:text[- ]link|one-time code)|(?:witnessed)",
    # Money: no holding, paying or fee claims, except the approved ads and fees lines.
    'money claims': "(?:paid invoice|invoices? (?:is |are |gets? )?paid|paid automatically|pays? (?:the )?invoices?)|(?:\\bpays? automatically|payments? (?:is|are) automatic\\b)|(?:outside (?:the|our) network)|(?:escrow|held by the network|\\bTeroir (?:holds|keeps)\\b|\\bholds? the payment|\\b(?:hold|keep)(?:s|ing)? (?:your |the |their )?(?:funds|money|payments)\\b)|(?:\\b(?:ads|advertis\\w*|sponsored)\\b(?!.{0,40}never change ranking, ratings or the gate's decisions))|(?:\\b(?:fees?|commissions?)\\b(?!.{0,40}never taken from funds in transit))",
    # Results go in past tense; nothing "runs today".
    'present-tense outcome': '(?:\\brunning a real|\\bruns a real|runs today|already runs?\\b(?! on\\b)|\\bis running\\b|\\b(?:PM\\.BOS|it) runs (?:the|its) (?:operations )?week\\b|\\bPM\\.BOS runs\\b|\\bruns a \\d)',
    # No second founder or partner names.
    'people': '(?:\\bRobert\\b)|(?:co-?found|silent partner)',
    # IDENTITY: no client city (except on the /coliving outreach pages), no growth or workload numbers. The one owner-backed blog line "grew from 11 houses to 29" passes.
    'city or numbers': '(?:(?<![/-])\\b(?:Houston|Dallas|Fort Worth|DFW)\\b(?!-))|(?:\\b11(?:&nbsp;|\\s)?(?:→|->|to)(?:&nbsp;|\\s)?29\\b|\\b11 (?!houses to 29)\\w+ to 29\\b|\\bto 29 (?:properties|houses|doors)\\b|eleven to twenty|\\b\\d+(?:\\.\\d+)? ?(?:[x×]|times) (?:the |growth|portfolio)|\\b3x\\b|\\btripled\\b|three times the|\\bgrew \\d+ ?%|\\b\\d{2,}[- ]rooms?\\b|\\b\\d+(?:\\.\\d+)? ?[x×](?![\\w-])|\\b\\d+\\.\\d+ times\\b|\\btripl\\w*|\\bgrew (?:by )?\\d+ ?(?:%|percent)|\\b\\d+ ?% (?:increase|growth)|(?<!\\d[-–])\\b11 ?[-–] ?(?:to[-–])?29\\b|\\b11-to-29\\b|from 11 to twenty|eleven (?:to|→) (?:29|twenty)|\\b29[- ](?:properties|houses|doors|homes)\\b)|(?:\\b\\d+(?:\\.\\d+)?\\s?[x\\u00d7]\\s*(?:the\\s+)?(?:weekly|member|tenant|messages?|chores?|workload|tickets?|photos?)|\\b\\d[\\d,]*\\+?\\s+(?:tickets?|photos?|messages?|chores?)\\s+(?:tracked|processed|analy[sz]ed|handled|sent|a week))|(?:hours? (?:saved|back)|\\bsaves? \\d+|\\d+\\s*[–-]\\s*\\d+\\s*h(?:ours)?\\b|minutes per room)',
    # Never "same team" or "no new hires", in any wording.
    'same team': "(?:(?<!18-properties-one-day-)same[- ](?:teams?|staff|crew|people)\\b(?!-?\\w)|no (?:new|extra|additional|added) (?:hires|staff|headcount)|without (?:(?:more|extra|new|adding) )?(?:office )?(?:staff|hiring|headcount)|w/o hiring|(?:with|using) (?:the|your) (?:current |existing )?(?:team|people|staff|crew)(?: (?:you|they)(?: already)? (?:have|\\'ve got))?\\b(?! (?:check|decide|say|approve|review))|people they already have|no (?:new |added |more )?(?:people|hires|employees)\\b|(?:no need|having) to hire|hire no one|w/o (?:hiring|adding)|without (?:having to |any )?(?:hire\\b|new hires|(?:more|extra|new) (?:people|employees)|adding to the team|expanding the team)|same (?:headcount|employees)\\b|with just your team)",
    # FACTS never-use lines.
    'FACTS never-use': '(?:490 of 901|\\b54%)|(?:repair tickets)|(?:every fine (?:from|by|via|with) (?:the )?photo)',
    # Never say it works with PadSplit or moves data out of it.
    'PadSplit claims': '(?:\\bworks? (?:with|on|in|for) PadSplit|(?:connects?|syncs?|integrates?|plugs? in(?:to)?) (?:with |to |into )?PadSplit|PadSplit (?:works|is supported|support is live|integration (?:is )?(?:live|ready))|\\bPadSplit (?:portfolio|client|operator we ran)|(?:compatible|integrated) with PadSplit(?! is in progress))|(?:\\b(?:mov|import|bring|bringing|transfer|migrat|export|pull)\\w*\\b[^.?!]{0,80}\\bfrom PadSplit|PadSplit[^.]{0,120}[.?!]?[^.?!]{0,120}\\b(?:mov|import|bring|transfer|migrat)\\w*\\b[^.?!]{0,60}\\b(?:to|into) (?:HouKee|PM\\.BOS)|\\b(?:mov|import|bring|transfer|migrat)\\w*\\b[^.?!]{0,60}\\b(?:to|into) (?:HouKee|PM\\.BOS)[^.?!]{0,80}PadSplit)',
    # No PM.BOS or .BOS in public copy.
    'product codenames': '(?:\\bPM\\.BOS\\b)|(?:(?<![\\w/])\\.BOS\\b)',
    # No revenue-status labels.
    'revenue label': '(?:pre-revenue|revenue status)',
    # No unfilled __PLACEHOLDERS__.
    'unfilled placeholder': '(?:__[A-Z][A-Z0-9_]*__)',
}
CITY = '(?<![/-])\\b(?:Houston|Dallas|Fort Worth|DFW)\\b(?!-)'
CITY_PAGES = ('coliving/',)   # target-market outreach pages (noindex) name their own cities
# served files allowed to carry a codename (none)
CODENAME_WAIVER = set()
# PadSplit as a listing channel or host role is fine in these exact spots.
MARKET_OPTIONS = ['Co-living or PadSplit host', 'value="PadSplit"', '<span>PadSplit</span>', 'PadSplit inbox']

# Positive controls: every string must hit its own pattern.
CONTROL = {
    'network claims': ['Teroir is the network.', 'Teroir in development An open network.', 'Teroir, the network for agents.', 'The Teroir network holds your funds.', 'Teroir runs the network.', 'The network policy.', 'Your record stays yours.', 'Identity belongs to the owner.', 'Your record stays with you.', 'Every act is checked against its rules.', 'Both sides sign every deal.', 'Both sides sign every receipt.', 'The network holds no money.', 'That is the network.', 'By text link.', 'With a one-time code.', 'Witnessed.'],
    'money claims': ['The invoice is paid automatically.', 'From posting to paid invoice.', 'Payment is automatic once both sign.', 'The owner pays automatically.', 'The owner will pay as usual, outside the network.', 'Payments are held in escrow by the network.', 'The network holds your funds.', 'Teroir holds the payment until both sign.', 'Teroir keeps the deposit.', 'Ads boost your ranking.', 'Advertising on the network.', 'Sponsored listings.', 'A small fee on each payment.', 'Fees come out of the payment.'],
    'present-tense outcome': ['Running a real portfolio since May 2026.', 'PM.BOS runs today.', 'It already runs the week.', 'It is running.', 'It runs the week for operators.', 'PM.BOS is live and runs a 218-room portfolio.'],
    'people': ['Robert Lin', 'Our co-founder.', 'A silent partner.', 'Co-founded with a partner.'],
    'city or numbers': ['Houston.', 'In Houston, Texas.', 'Dallas.', 'Fort Worth.', 'Houston and Dallas.', 'It ran 218 rooms in Houston and DFW.', 'One team in Houston and DFW, May to October 2026.', 'for the operator for Houston and DFW.', "The client's hosts in Houston and DFW.", 'Our client runs DFW houses.', '11 → 29 properties', 'One team grew from 11 to 29 properties.', '2.6x the portfolio', '2.6× the portfolio', 'It ran 218 rooms in Texas.', 'Grow 3x.', 'eleven to twenty-nine', 'from 11 doors to 29', '29 properties now: up to 29 properties', 'a 218-room portfolio', '2.6x growth', '2.6 times the portfolio', 'tripled the portfolio', 'three times the portfolio', '11&nbsp;→&nbsp;29', 'The portfolio grew 164%.', '2.6x', '2.6X', '2.6 times', '3 x', 'tripling', 'grew 164 percent', 'grew by 164%', 'a 164% increase', '163% growth', '11-to-29', '11–29', 'from 11 to twenty-nine', 'from eleven to 29', '29 houses', '29 doors', 'ran 29 houses', '2.8× the weekly workload.', '8x member messages a week', '2.8x weekly chores, same team', '900+ tickets tracked', '1,200 photos processed', '500 messages sent', 'Hours saved.', '10-20 h a week.'],
    'same team': ['Same-team growth.', 'No extra hires.', 'No new staff.', 'Without more office staff.', 'Same crew.', 'With your current team.', 'Grow w/o hiring.', 'Without adding headcount.', "With the team you've got.", 'get more done with the team they have.', 'More doors, same team.', '11 → 29 properties, no new hires.', 'Grow without hiring.', 'Run more doors with the team you have.', 'with the people they already have', 'no hires needed', 'no need to hire', 'no more hires', 'hire no one', 'without having to hire', 'without any new hires', 'without new employees', 'without more people', 'without extra people', 'without adding to the team', 'without expanding the team', 'no new people', 'no added staff', 'w/o adding staff', 'same headcount', 'same employees', 'same teams', 'with just your team'],
    'FACTS never-use': ['490 of 901.', '901 repair tickets.', 'Every fine from photo proof.'],
    'PadSplit claims': ['A PadSplit portfolio.', 'HouKee works with PadSplit.', 'It connects to PadSplit.', 'Syncs with PadSplit.', 'PadSplit is supported.', 'Compatible with PadSplit.', 'Our PadSplit client.', "We're working on bringing your properties, rooms and members from PadSplit into PM.BOS.", "Use PadSplit? We're working to move your houses, rooms and members to HouKee.", 'Import your rooms from PadSplit.', 'Transfer tenants from PadSplit in one click.', 'Move your houses to HouKee from PadSplit.'],
    'product codenames': ['Building PM.BOS.', 'Your week in PM.BOS', 'Request PM.BOS early access', 'It lands in your .BOS inbox.', '.BOS is our family of tools.', 'set up in .BOS with you', 'The .BOS family.'],
    'revenue label': ['Pre-revenue.'],
    'unfilled placeholder': ['<a href="__BOOKING_URL__?x=1">', 'Call __PHONE__'],
}
CLEAN_PUBLIC = 'Building HouKee. HouKee, housekeeping for co-living houses. Your inbox. Your rules.'
CLEAN = (
    f'{ONE_LINER} {" ".join(STACK)} The network — Teroir ¶ A network where agents meet. Your agent, meet theirs. '
    'PM.BOS has run a real portfolio since May 2026. The first pack has run a real business. Your identity, record and '
    'rating will stay yours when you switch. Both sides will sign each deal and keep the receipt. Every act will be '
    "checked against its owner's rules. The owner pays the way they already do. The network will hold no money. "
    'Ready to run as it is. Soon, connect the agent you already use with one sign-in. Agents will close most routine '
    "requests. You'll approve the risky ones. Before it runs your week. Who runs the week? How you work today. Hours a week on operations. "
    "Wyatt Horton, Founder & CEO. Play demo · 1:01. Receipt signed by both. Ticket from a member's text. Teroir's "
    'own agent will get no head start. The owner will pay as usual; the network will hold no money. Follow a repair '
    'from posting to receipt: who sees what, who signs, and what each side keeps. PM.BOS, our first pack, has been '
    'live since May 2026. It will wrap the software and agents you already use. From the photo records. Your record will '
    'stay with you. Both sides will sign each receipt. '
    'Coffee roaster. Chore completion 63% → 73%. Ads will never change ranking, ratings or '
    "the gate's decisions. Fees are never taken from funds in transit. Fines assessed from the photo records. "
    'Posted 2026-11-29. posts/2026-11-29-ask-what-if. 2026–11–29. '
    'coliving-houston-dfw /coliving/houston-dfw. One team in Texas. Grew from 11 houses to 29. HouKee is built for PadSplit hosts. Use PadSplit? HouKee is built for '
    "PadSplit hosts. Compatibility is in progress. HouKee for PadSplit users. Use AppFolio? We're working on HouKee "
    "compatibility with AppFolio. Software we're working on compatibility with: "
    'https://teroir.com/coliving/houston-dfw. PadSplit, Hostaway and more. Compatibility in progress. The software you already run on. Co-living or PadSplit host. "key": "X-Robots-Tag".'
)


def self_test():
    assert CONTROL.keys() == FORBIDDEN.keys(), 'every pattern needs a positive control'
    for label, pat in FORBIDDEN.items():
        for probe in CONTROL[label]:
            assert re.search(pat, probe, re.I), f'control failed for {label}: {probe!r}'
        clean = CLEAN_PUBLIC if label == 'product codenames' else CLEAN
        assert not re.search(pat, clean, re.I), f'false positive for {label}: {re.search(pat, clean, re.I).group(0)!r}'
    # The whole scan on a page with one bad line must fail, and on the same page without it must pass.
    good = f'<html><head><meta name="description" content="x"></head><body><p>{ONE_LINER}</p></body></html>'
    bad = good.replace('</body>', '<p>Both sides sign every deal.</p></body>')
    assert scan_text('control.html', bad) and not scan_text('control.html', good), 'page-level control failed'
    # On / the one-liner and the stack must be in the visible text: a changed hero fails even with the meta intact.
    home = (f'<html><head><meta name="description" content="{ONE_LINER}"></head><body><h1>Hi</h1><p>{ONE_LINER}</p>'
            + ''.join(f'<p>{s}</p>' for s in STACK) + '</body></html>')
    drifted = home.replace(f'<p>{ONE_LINER}</p>', f'<p>{ONE_LINER.replace("safely", "securely")}</p>')
    REQUIRED['control.html'] = [ONE_LINER, *STACK]; BODY_ONLY.add('control.html')   # test-only: the mechanism still works
    CODENAME_WAIVER.add('control.html')   # the old stack line quotes PM.BOS on purpose
    ok = not scan_text('control.html', home) and scan_text('control.html', drifted)
    del REQUIRED['control.html']; BODY_ONLY.discard('control.html'); CODENAME_WAIVER.discard('control.html')
    assert ok, 'body-text control failed'
    return len(FORBIDDEN), sum(map(len, CONTROL.values()))


def visible(name, text, attrs=True):
    """Visible text plus (unless attrs=False) the attribute text people see in previews, tooltips and screen readers."""
    if not name.endswith('.html'):
        return text
    # ¶ separates texts that are never read together (title, meta tags), so a pattern cannot run across them.
    meta = ' ¶ '.join(re.findall(r'\b(?:content|alt|aria-label|title|placeholder)="([^"]*)"', text))
    body = re.sub(r'<(script|style)\b.*?</\1>', ' ', text, flags=re.S | re.I)
    body = re.sub(r'<title>(.*?)</title>', r' ¶ \1 ¶ ', body, flags=re.S)
    # A status tag ("In development") beside a layer name is a label, not part of the sentence.
    body = re.sub(r'<span class="status[^"]*">(?:<span[^>]*></span>)?[^<]*</span>', ' ', body)
    body = re.sub(r'<[^>]+>', ' ', body)
    return re.sub(r'\s+', ' ', html.unescape(body + (' ¶ ' + meta if attrs else '')).replace('’', "'"))


def scan_text(name, text):
    raw = text
    for ok in MARKET_OPTIONS:
        raw = raw.replace(ok, '')
    seen = visible(name, raw)
    hits = []
    for label, pat in FORBIDDEN.items():
        if label == 'product codenames' and name in CODENAME_WAIVER:
            continue
        # PadSplit is checked in the source too, so a link or file name cannot carry it either; so is an unfilled
        # placeholder in a page (a dead __BOOKING_URL__ link would pass a visible-text check).
        in_source = label == 'PadSplit claims' or (label == 'unfilled placeholder' and name.endswith('.html'))
        for where in ([seen, raw] if in_source else [seen]):
            if label == 'city or numbers' and name.startswith(CITY_PAGES):
                where = re.sub(CITY, ' ', where, flags=re.I)
            m = re.search(pat, where, re.I)
            if m:
                hits.append(f'{label}: "{where[max(0, m.start() - 40):m.end() + 40].strip()}"')
                break
    flat = visible(name, text, attrs=name not in BODY_ONLY)
    for line in REQUIRED.get(name, []):
        if line not in flat:
            hits.append(f'missing word for word: "{line[:60]}..."')
    if visible(name, text).count(ONE_LINER[:28]) > visible(name, text).count(ONE_LINER):
        hits.append('one-liner altered')
    return hits


def files(rev):
    git = ['git', '-C', str(ROOT)]
    rules = subprocess.run(git + ['show', f'{rev}:.vercelignore'], capture_output=True, text=True).stdout if rev \
        else (ROOT / '.vercelignore').read_text()
    ignore = [l.strip().rstrip('/') for l in rules.splitlines() if l.strip()]
    names = subprocess.run(git + (['ls-tree', '-r', '--name-only', rev] if rev else ['ls-files', '-co', '--exclude-standard']),
                           capture_output=True, text=True, check=True).stdout.split()
    for n in sorted(names):
        if not n.endswith(TEXT) or n.startswith(SKIP) or any(n == i or n.startswith(i + '/') for i in ignore):
            continue
        if rev:
            yield n, subprocess.run(git + ['show', f'{rev}:{n}'], capture_output=True, text=True, check=True).stdout
        elif (ROOT / n).exists():
            yield n, (ROOT / n).read_text()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--rev', help='check this commit instead of the working tree')
    args = ap.parse_args()
    n, probes = self_test()
    print(f'controls: {n} patterns hit all {probes} positive controls, none hit the approved lines; '
          'page-level and body-text controls ok')
    failed = 0
    count = 0
    for name, text in files(args.rev):
        count += 1
        for hit in scan_text(name, text):
            print(f'FAIL {name}: {hit}')
            failed += 1
    print(f'{count} served files checked{" at " + args.rev if args.rev else ""}: {failed} problem(s)')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
