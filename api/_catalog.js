// The guide list: the one place a guide is added, priced or removed. Every count the site shows comes from here
// (scripts/guide_counts.py rewrites the static pages and fails the deploy when a page disagrees).
// The order here is the order on the page. `file` is guides/<id>.pdf.enc (AES-256-GCM, key from GUIDE_KEY).
// `price` (cents, USD): an upgrade, sold on its own and never free. No price: a free pick, sold only inside the
// all-access pass, so no guide is both a paid PDF and a free one.
const GUIDES = [
  { id: 'repeat-task', title: 'Hand AI your most repeated task' },
  { id: 'run-while-out', title: "Keep your business running while you're out" },
  { id: 'get-paid', title: 'Get paid for AI: build and sell one small automation' },
  { id: 'ai-starter-kit', title: 'AI starter kit' },
  { id: 'prompts-small-business', title: '10 prompts for small business' },
  { id: 'maintenance-intake', title: 'AI maintenance-intake checklist for property managers' },
  { id: 'claude-artifacts', title: 'Make Claude build it: a field guide to artifacts', price: 4900 },
  { id: 'harness-engineering', title: 'Build the harness: what your AI agents need from you', price: 9700 },
  { id: 'agent-engineering', title: 'Run AI agents like a team', price: 9700 },
  { id: 'remote-dev-setup', title: 'Build from your phone: a remote AI workshop', price: 9700 },
];
GUIDES.forEach(g => { g.paidOnly = !!g.price; });
const UPGRADES = GUIDES.filter(g => g.paidOnly), FREE = GUIDES.filter(g => !g.paidOnly);
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const word = n => WORDS[n] || String(n);
// what the all-access pass holds, in words: "all four longer guides, all six free guides"
const passHolds = () => `all ${word(UPGRADES.length)} longer guides, all ${word(FREE.length)} free guides`;

module.exports = { GUIDES, UPGRADES, FREE, WORDS, word, passHolds };
