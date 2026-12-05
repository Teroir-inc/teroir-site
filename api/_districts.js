// wyattworldwide.com district passes. A pass is a signed link (no accounts): sign(`district:<id>`, email, days).
// Content lives here, server side, so a locked district's lessons and downloads never ship in the page.
// status: 'open' (live, sellable), 'soon' (shown as opening soon, never sold), 'link' (goes elsewhere).
// free: true (Free Street only): open to everyone, no pass and no email (owner 12-05: value before email). It holds no guides.
// Prices in cents, USD. The Studio opened 2026-12-05 with the content pipeline guide (brief 2026-12-05-six-guides).
const { passHolds, word, short, listed } = require('./_catalog');
const L = require('./_lessons.json');
// what a district's pass holds, counted from the lists: "sixteen AI lessons, plus two deep guides: A, and B."
const holds = (id, guides, kind = '') => { const n = (L[id] || []).length;
  return `${word(n)} ${kind}lesson${n === 1 ? '' : 's'}, plus ${word(guides.length)} deep guide${guides.length === 1 ? '' : 's'}: ${listed(guides.map(short))}.`; };
const LAB = ['prompting-101', 'claude-artifacts', 'harness-engineering'], STUDIO = ['content-pipeline', 'voice-and-brand', 'agent-engineering'];
const WW = 'https://www.wyattworldwide.com';
const DISTRICTS = [
  { id: 'free-street', key: 'free', name: 'Free Street', status: 'open', price: 0, kind: 'free', free: true,
    line: 'open to everyone, with a short start page that tells you what to do next.', guides: [], lessons: [] },
  { id: 'the-lab', key: 'lab', name: 'The Lab', status: 'open', price: 9700, kind: 'upgrade',
    line: holds('the-lab', LAB, 'AI '), guides: LAB, lessons: [] },
  { id: 'the-studio', key: 'studio', name: 'The Studio', status: 'open', price: 9700, kind: 'upgrade',
    line: holds('the-studio', STUDIO, 'content '), guides: STUDIO, lessons: [] },
  { id: 'rooftop-hq', key: 'hq', name: 'Rooftop HQ', status: 'open', price: 49900, kind: 'all-access pass',
    line: `${passHolds()}, and every open district.`, guides: 'all', lessons: [] },
  { id: 'vip', key: 'vip', name: 'VIP', status: 'link', price: 20000, kind: 'vip tour',
    line: '1:1 with wyatt, by appointment.', href: 'https://teroir.com/talk?for=coaching&src=wyattworldwide-vip', guides: [], lessons: [] },
];
const BY_DISTRICT = Object.fromEntries(DISTRICTS.map(d => [d.id, d]));
const OPEN = DISTRICTS.filter(d => d.status === 'open').map(d => d.id);

// Does a pass for `held` open district `want`? Rooftop opens every open district; any pass opens Free Street.
const opens = (held, want) => held === want || held === 'rooftop-hq' || (want === 'free-street' && !!BY_DISTRICT[held]);

module.exports = { WW, DISTRICTS, BY_DISTRICT, OPEN, opens, lessonCount: id => (L[id] || []).length };
