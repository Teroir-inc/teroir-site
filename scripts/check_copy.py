#!/usr/bin/env python3
"""Fail if any served page carries copy the decisions rule out.

Sources: teroir-hq docs/ops/DECISIONS.md (2026-11-02 to 11-07) and FACTS.md (NEVER USE); the checked deck's copy check
(teroir-hq pitch-v3, docs/pitch/v3/build.py) for the network-tense patterns.

Every pattern is first run on a positive control (it must hit) and on clean, approved lines (it must not), so a pass
means "absent", not "the check is broken". The approved one-liner and the official stack description must also appear
word for word.

    python3 scripts/check_copy.py              # check the working tree
    python3 scripts/check_copy.py --rev main   # check a commit instead (the old site is a second positive control)
"""
from pathlib import Path
import argparse
import html
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
TEXT = ('.html', '.js', '.json', '.vcf', '.txt', '.md')
SKIP = ('api/', 'scripts/', 'assets/fonts/')  # serverless code, this script, font licenses: not page copy

ONE_LINER = ("Built for small businesses: a network where your AI agents can do business with anyone else's, "
             "safely, on the record, with no middleman.")
STACK = [  # DECISIONS 2026-11-07, split at the layer names as the checked deck does
    "Teroir builds an open network where businesses' AI agents do business with each other "
    "(post jobs, place orders, agree prices, pay) with no middleman.",
    ".BOS is the open framework a business builds its own operating system on. It keeps every agent inside the rules "
    "its owner signed and leaves proof the other side can check.",
    "XX.BOS packs, like PM.BOS for property management, add one industry's tools: its job types, proof rules and "
    "privacy levels.",
]
# On /vision the lines must be in the page's visible text, not only in its meta tags. The 2026-11-11 redesign
# (Wyatt: the home page stays plain, for non-technical readers) moved them from / to /vision.
# DECISIONS 2026-11-21 (teroir-hq PR #40): Wyatt's 11-20 north star supersedes the word-for-word one-liner and stack
# rules (11-06, 11-07, /vision part of 11-12). Nothing is required word for word on /vision any more.
REQUIRED = {}
BODY_ONLY = {'vision.html'}

FORBIDDEN = {
    # Home-page lines retired by the re-scope (PITCH_IMPROVEMENTS #10).
    'adversaries or hacks': r'securely transact|without worry|adversar|\bhacks?\b|hack-?proof',
    'network pays the invoice': r'paid invoice|invoices? (?:is |are |gets? )?paid|paid automatically|pays? (?:the )?invoices?',
    'automatic payment': r'\bpays? automatically|payments? (?:is|are) automatic\b',
    'old title': r'AI operating system for every business',
    # FACTS: outcomes in the past or present perfect.
    'present-tense outcome': r'\brunning a real|\bruns a real|runs today|already runs?\b(?! on\b)|\bis running\b|\b(?:PM\.BOS|it) runs (?:the|its) (?:operations )?week\b|\bPM\.BOS runs\b|\bruns a \d',
    # Teroir is the company, not the network; each owner signs its own rules.
    'Teroir is the network': r'\bTeroir(?:\s+in development)?\s*(?:is|=|:|—|,)?\s*(?:the|an|a|our)\s+(?:open\s+)?network\b',
    'Teroir network': r"\bTeroir(?:'s)? network\b",
    'Teroir runs the network': r'\bTeroir (?:runs|owns|operates|controls) the network\b',
    'network policy': r'network polic(?:y|ies)',
    # The network holds no money; only "will hold no money" may say so.
    # The stack line has agents pay on the network; only the money is not held there (CHECK2 FIX 4).
    'payment outside the network': r'outside (?:the|our) network',
    'network holds money': r'escrow|held by the network|\bTeroir (?:holds|keeps)\b|\bholds? the payment|\b(?:hold|keep)(?:s|ing)? (?:your |the |their )?(?:funds|money|payments)\b',
    # The network is in development: future tense.
    'record stays yours (present)': r'(?<!will )(?<!to )\b(?:stays?|belongs?) (?:yours|to (?:you|the owner))|(?<!will )\bstays? with (?:you|the owner)',
    'every act is checked (present)': r'\bevery (?:act|exchange|agent|job|deal) (?:is|gets) (?:checked|signed|verified)',
    'both sign every deal (present)': r'(?<!will )\bsigns? (?:every|each) (?:deal|receipt)',
    'the network holds (present)': r'\bthe network (?:holds|verifies|checks|connects|runs|keeps|pays)\b',
    'this is the network (present)': r"\b(?:this|that) is the network\b(?! we)|\bthat's the network\b(?! we)",
    # bos SPEC §2.8.5: a text-link confirmation is never "signed by both".
    'text-link path': r'text[- ]link|one-time code',
    'witnessed': r'witnessed',
    # People and scope (DECISIONS 2026-11-02, 11-07).
    'Robert': r'\bRobert\b',
    'second founder': r'co-?found|silent partner',
    'retired scope line': r'everything but collections|collections and handyman booking',
    'hours saved': r'hours? (?:saved|back)|\bsaves? \d+|\d+\s*[–-]\s*\d+\s*h(?:ours)?\b|minutes per room',
    # FACTS NEVER USE and the deck's list.
    '490 of 901': r'490 of 901|\b54%',
    'repair tickets': r'repair tickets',
    # FACTS: metro names only as "Houston and DFW" (never a city on its own, never the client's properties).
    # 11-29 (orchestrator-1a): the CLIENT's location is private. "Houston and DFW" passes only as a target-market page's
    # audience ("for Houston and DFW co-living operators", "hosts in Houston and DFW"); anywhere else it fails.
    # 11-29 review: only the two exact audience forms pass; bare "DFW" and "Houston-dfw" fail; the URL slug and src tag pass.
    'cities': (r'(?<!PadSplit hosts in )(?<!For )\bHouston and DFW\b|(?<=For )Houston and DFW\b(?! co-living operators)'
               r'|(?<![/-])\bHouston\b(?! and DFW)|(?<!Houston and )(?<![-])\bDFW\b|Dallas|Fort Worth'),
    # 11-29 (owner + review): no portfolio growth, no multipliers, no room counts on teroir.com
    # (the backed ww blog line "from 11 houses to 29" is worded differently on purpose and stays).
    # 11-29 (owner): "same team / no new hires" is NOT SUPPORTED, in any wording.
    # The live blog URL slug "18-properties-one-day-same-team" stays (orchestrator 11-29: the URL works, the text is fixed).
    'same team': (r'(?<!18-properties-one-day-)same[- ](?:teams?|staff|crew|people)\b(?!-?\w)|no (?:new|extra|additional|added) (?:hires|staff|headcount)|without (?:(?:more|extra|new|adding) )?(?:office )?(?:staff|hiring|headcount)'
                  r'|w/o hiring|(?:with|using) (?:the|your) (?:current |existing )?(?:team|people|staff|crew)(?: (?:you|they)(?: already)? (?:have|\'ve got))?\b(?! (?:check|decide|say|approve|review))'
                  r'|people they already have'
                  # round 3: more ways to say it
                  r'|no (?:new |added |more )?(?:people|hires|employees)\b|(?:no need|having) to hire|hire no one|w/o (?:hiring|adding)'
                  r'|without (?:having to |any )?(?:hire\b|new hires|(?:more|extra|new) (?:people|employees)|adding to the team|expanding the team)'
                  r'|same (?:headcount|employees)\b|with just your team'),
    # The one owner-backed blog line ("…grew from 11 houses to 29…") is exempt by its exact wording only.
    'growth claim': (r'\b11(?:&nbsp;|\s)?(?:→|->|to)(?:&nbsp;|\s)?29\b|\b11 (?!houses to 29)\w+ to 29\b|\bto 29 (?:properties|houses|doors)\b|eleven to twenty'
                     r'|\b\d+(?:\.\d+)? ?(?:[x×]|times) (?:the |growth|portfolio)|\b3x\b|\btripled\b|three times the|\bgrew \d+ ?%'
                     r'|\b\d{2,}[- ]rooms?\b'
                     # round 3: bare multipliers, percent growth, other spellings
                     r'|\b\d+(?:\.\d+)? ?[x×](?![\w-])|\b\d+\.\d+ times\b|\btripl\w*|\bgrew (?:by )?\d+ ?(?:%|percent)|\b\d+ ?% (?:increase|growth)'
                     r'|(?<!\d[-–])\b11 ?[-–] ?(?:to[-–])?29\b|\b11-to-29\b|from 11 to twenty|eleven (?:to|→) (?:29|twenty)|\b29[- ](?:properties|houses|doors|homes)\b'),
    'revenue label': r'pre-revenue|revenue status',
    '70-second demo': r'70[- ]?s(?:ec(?:ond)?)?\b',
    # FACTS 2026-11-19: "built for PadSplit hosts" and in-progress compatibility wording are fine; never "works with
    # PadSplit" or any claim that it works today, and never the first project as a PadSplit portfolio (client).
    'works with PadSplit': (r'\bworks? (?:with|on|in|for) PadSplit|(?:connects?|syncs?|integrates?|plugs? in(?:to)?) (?:with |to |into )?PadSplit'
                            r'|PadSplit (?:works|is supported|support is live|integration (?:is )?(?:live|ready))|\bPadSplit (?:portfolio|client|operator we ran)'
                            r'|(?:compatible|integrated) with PadSplit(?! is in progress)'),
    # copy review 11-20: taking data out of PadSplit (its terms bar it). "move/import/bring/transfer … from PadSplit",
    # or "move … to HouKee" within a sentence of a PadSplit mention.
    'data out of PadSplit': (r'\b(?:mov|import|bring|bringing|transfer|migrat|export|pull)\w*\b[^.?!]{0,80}\bfrom PadSplit'
                             r'|PadSplit[^.]{0,120}[.?!]?[^.?!]{0,120}\b(?:mov|import|bring|transfer|migrat)\w*\b[^.?!]{0,60}\b(?:to|into) (?:HouKee|PM\.BOS)'
                             r'|\b(?:mov|import|bring|transfer|migrat)\w*\b[^.?!]{0,60}\b(?:to|into) (?:HouKee|PM\.BOS)[^.?!]{0,80}PadSplit'),
    # DECISIONS 2026-11-07, relayed by the ops session 2026-11-11.
    'by small businesses': r'by small businesses',
    'federated': r'\bfederat',  # technical and investor material only, never the site
    'robotics claim': r'(?<!X-)\brobot(?:s|ic|ics)?\b',  # X-Robots-Tag (vercel.json headers) is not a claim  # future direction only, no customer or product claim
    'ads (unapproved wording)': r"\b(?:ads|advertis\w*|sponsored)\b(?!.{0,40}never change ranking, ratings or the gate's decisions)",
    'fees (unapproved wording)': r'\b(?:fees?|commissions?)\b(?!.{0,40}never taken from funds in transit)',
    'every fine from photo proof': r'every fine (?:from|by|via|with) (?:the )?photo',
    # FACTS 2026-11-20 / DECISIONS 2026-11-21: PM.BOS is the internal codename; public copy says HouKee or .BOS
    'internal codename PM.BOS': r'\bPM\.BOS\b',
    # owner 11-29: no .BOS in public copy at all (orchestrator-1a 11-30)
    '.BOS in public': r'(?<![\w/])\.BOS\b',
    'unfilled placeholder': r'__[A-Z][A-Z0-9_]*__',
    # Owner rule 2026-11-25 (sell a service): no workload counts. Outcomes like '11 -> 29 properties' are fine.
    'workload number': r'\b\d+(?:\.\d+)?\s?[x\u00d7]\s*(?:the\s+)?(?:weekly|member|tenant|messages?|chores?|workload|tickets?|photos?)'
                       r'|\b\d[\d,]*\+?\s+(?:tickets?|photos?|messages?|chores?)\s+(?:tracked|processed|analy[sz]ed|handled|sent|a week)',
}
# a served file that may still carry it until its replacement ships (empty: the new /vision, #82, has none)
CODENAME_WAIVER = set()
# PadSplit as a listing channel or host role (DECISIONS 2026-11-04) is fine; these exact spots are the only ones.
MARKET_OPTIONS = ['Co-living or PadSplit host', 'value="PadSplit"', '<span>PadSplit</span>', 'PadSplit inbox']

# Positive controls: every string must hit its own pattern, so each variant the check claims to catch is proven.
CONTROL = {
    'adversaries or hacks': ['The ecosystem where AI agents can securely transact without worry of adversaries or hacks.'],
    'network pays the invoice': ['The invoice is paid automatically.', 'From posting to paid invoice.'],
    'automatic payment': ['Payment is automatic once both sign.', 'The owner pays automatically.'],
    'old title': ['The AI operating system for every business.'],
    'present-tense outcome': ['Running a real portfolio since May 2026.', 'PM.BOS runs today.', 'It already runs the week.',
                              'It is running.', 'It runs the week for operators.',
                              'PM.BOS is live and runs a 218-room portfolio.'],
    'Teroir is the network': ['Teroir is the network.', 'Teroir in development An open network.',
                              'Teroir, the network for agents.'],
    'Teroir network': ['The Teroir network holds your funds.'],
    'Teroir runs the network': ['Teroir runs the network.'],
    'network policy': ['The network policy.'],
    'payment outside the network': ['The owner will pay as usual, outside the network.'],
    'network holds money': ['Payments are held in escrow by the network.', 'The network holds your funds.',
                            'Teroir holds the payment until both sign.', 'Teroir keeps the deposit.'],
    'record stays yours (present)': ['Your record stays yours.', 'Identity belongs to the owner.',
                                     'Your record stays with you.'],
    'every act is checked (present)': ['Every act is checked against its rules.'],
    'both sign every deal (present)': ['Both sides sign every deal.', 'Both sides sign every receipt.'],
    'the network holds (present)': ['The network holds no money.'],
    'this is the network (present)': ['That is the network.'],
    'text-link path': ['By text link.', 'With a one-time code.'],
    'witnessed': ['Witnessed.'],
    'Robert': ['Robert Lin'],
    'second founder': ['Our co-founder.', 'A silent partner.', 'Co-founded with a partner.'],
    'retired scope line': ['Everything but collections.', 'Collections and handyman booking.'],
    'hours saved': ['Hours saved.', '10-20 h a week.'],
    '490 of 901': ['490 of 901.'],
    'repair tickets': ['901 repair tickets.'],
    'cities': ['Houston.', 'In Houston, Texas.', 'Dallas.', 'Fort Worth.', 'Houston and Dallas.',
               'It ran 218 rooms in Houston and DFW.', 'One team in Houston and DFW, May to October 2026.',
               'for the operator for Houston and DFW.', "The client's hosts in Houston and DFW.", 'Our client runs DFW houses.',
               'The Houston-dfw metro.'],
    'same team': ['Same-team growth.', 'No extra hires.', 'No new staff.', 'Without more office staff.', 'Same crew.', 'With your current team.',
                  'Grow w/o hiring.', 'Without adding headcount.', "With the team you've got.", 'get more done with the team they have.', 'More doors, same team.', '11 → 29 properties, no new hires.', 'Grow without hiring.', 'Run more doors with the team you have.',
                  'with the people they already have', 'no hires needed', 'no need to hire', 'no more hires', 'hire no one',
                  'without having to hire', 'without any new hires', 'without new employees', 'without more people', 'without extra people',
                  'without adding to the team', 'without expanding the team', 'no new people', 'no added staff', 'w/o adding staff',
                  'same headcount', 'same employees', 'same teams', 'with just your team'],
    'growth claim': ['11 → 29 properties', 'One team grew from 11 to 29 properties.', '2.6x the portfolio', '2.6× the portfolio',
                     'It ran 218 rooms in Texas.', 'Grow 3x.', 'eleven to twenty-nine', 'from 11 doors to 29', '29 properties now: up to 29 properties',
                     'a 218-room portfolio', '2.6x growth', '2.6 times the portfolio', 'tripled the portfolio', 'three times the portfolio',
                     '11&nbsp;→&nbsp;29', 'The portfolio grew 164%.', '2.6x', '2.6X', '2.6 times', '3 x', 'tripling', 'grew 164 percent',
                     'grew by 164%', 'a 164% increase', '163% growth', '11-to-29', '11–29', 'from 11 to twenty-nine', 'from eleven to 29',
                     '29 houses', '29 doors', 'ran 29 houses'],
    'revenue label': ['Pre-revenue.'],
    '70-second demo': ['Watch the 70-second demo.'],
    'data out of PadSplit': ['We\'re working on bringing your properties, rooms and members from PadSplit into PM.BOS.',
                             "Use PadSplit? We're working to move your houses, rooms and members to HouKee.",
                             'Import your rooms from PadSplit.', 'Transfer tenants from PadSplit in one click.',
                             'Move your houses to HouKee from PadSplit.'],
    'works with PadSplit': ['A PadSplit portfolio.', 'HouKee works with PadSplit.', 'It connects to PadSplit.',
                            'Syncs with PadSplit.', 'PadSplit is supported.', 'Compatible with PadSplit.', 'Our PadSplit client.'],
    'by small businesses': ['Built by small businesses.'],
    'federated': ['A federated network.', 'Federation of agents.'],
    'robotics claim': ['Robots do the chores.', 'A robotics customer.'],
    'ads (unapproved wording)': ['Ads boost your ranking.', 'Advertising on the network.', 'Sponsored listings.'],
    'fees (unapproved wording)': ['A small fee on each payment.', 'Fees come out of the payment.'],
    'every fine from photo proof': ['Every fine from photo proof.'],
    'internal codename PM.BOS': ['Building PM.BOS.', 'Your week in PM.BOS', 'Request PM.BOS early access'],
    '.BOS in public': ['It lands in your .BOS inbox.', '.BOS is our family of tools.', 'set up in .BOS with you', 'The .BOS family.'],
    'unfilled placeholder': ['<a href="__BOOKING_URL__?x=1">', 'Call __PHONE__'],
    'workload number': ['2.8\u00d7 the weekly workload.', '8x member messages a week', '2.8x weekly chores, same team', '900+ tickets tracked', '1,200 photos processed', '500 messages sent'],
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
    'Posted 2026-11-29. posts/2026-11-29-ask-what-if. 2026–11–29. '  # dates are not 11→29 claims
    # FACTS 2026-11-19 approved forms
    'For Houston and DFW co-living operators. Co-living and PadSplit hosts in Houston and DFW. coliving-houston-dfw /coliving/houston-dfw. One team in Texas. Grew from 11 houses to 29. HouKee is built for PadSplit hosts. Use PadSplit? HouKee is built for '
    "PadSplit hosts. Compatibility is in progress. HouKee for PadSplit users. Use AppFolio? We're working on HouKee "
    "compatibility with AppFolio. Software we're working on compatibility with: "
    'https://teroir.com/coliving/houston-dfw. PadSplit, Hostaway and more. Compatibility in progress. The software you already run on. Co-living or PadSplit host. "key": "X-Robots-Tag".'
)


def self_test():
    assert CONTROL.keys() == FORBIDDEN.keys(), 'every pattern needs a positive control'
    for label, pat in FORBIDDEN.items():
        for probe in CONTROL[label]:
            assert re.search(pat, probe, re.I), f'control failed for {label}: {probe!r}'
        clean = CLEAN_PUBLIC if label in ('internal codename PM.BOS', '.BOS in public') else CLEAN   # CLEAN quotes the old PM.BOS lines on purpose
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
        if label in ('internal codename PM.BOS', '.BOS in public') and name in CODENAME_WAIVER:
            continue
        # PadSplit is checked in the source too, so a link or file name cannot carry it either; so is an unfilled
        # placeholder in a page (a dead __BOOKING_URL__ link would pass a visible-text check).
        in_source = label == 'works with PadSplit' or (label == 'unfilled placeholder' and name.endswith('.html'))
        for where in ([seen, raw] if in_source else [seen]):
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
