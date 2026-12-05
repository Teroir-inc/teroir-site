// The guide list: the one place a guide is added, priced or removed. Every count the site shows comes from here
// (scripts/guide_counts.py rewrites the static pages and fails the deploy when a page disagrees).
// The order here is the order on the page. `file` is guides/<id>.pdf.enc (AES-256-GCM, key from GUIDE_KEY).
// `price` (cents, USD): an upgrade, sold on its own and never free. No price: a free pick, sold only inside the
// all-access pass, so no guide is both a paid PDF and a free one. `blurb`: the one line on an upgrade's buy card.
const GUIDES = [
  { id: 'repeat-task', title: 'Hand AI your most repeated task' },
  { id: 'run-while-out', title: "Keep your business running while you're out" },
  { id: 'get-paid', title: 'Get paid for AI: build and sell one small automation' },
  { id: 'ai-starter-kit', title: 'AI starter kit' },
  { id: 'prompts-small-business', title: '10 prompts for small business' },
  { id: 'maintenance-intake', title: 'AI maintenance-intake checklist for property managers' },
  { id: 'prompting-101', title: 'Prompting 101: six parts of a prompt that works', price: 4900,
    blurb: 'Six parts and one master template for better answers in any AI chat app.' },
  { id: 'voice-and-brand', title: 'Teach AI your voice: one page it reads first', price: 4900,
    blurb: 'Turn your real texts and emails into one page that makes AI sound like you.' },
  { id: 'learning-materials', title: 'Learn anything with AI: build your own course', price: 4900,
    blurb: 'Turn any topic into a syllabus, flashcards, quizzes and projects you finish.' },
  { id: 'personal-newsline', title: 'Your own newsline: a short research brief, every morning', price: 4900,
    blurb: 'Get a short daily brief on your topics, from sources you trust, every morning.' },
  { id: 'claude-artifacts', title: 'Make Claude build it: a field guide to artifacts', price: 4900,
    blurb: 'Turn a chat into a chart, a tool, or a page you can share.' },
  { id: 'content-pipeline', title: 'Build a content pipeline: from idea to posted, on repeat', price: 9700,
    blurb: 'Take every video from idea to posted with written rules and a separate checker.' },
  { id: 'computer-use', title: 'Let AI do the clicking: hand off dull screen work at your job', price: 9700,
    blurb: 'Hand dull clicks at your job to an AI agent. You approve the steps that matter.' },
  { id: 'harness-engineering', title: 'Build the harness: what your AI agents need from you', price: 9700,
    blurb: 'Write your rules once, enforce them in code, and keep them true.' },
  { id: 'agent-engineering', title: 'Run AI agents like a team', price: 9700,
    blurb: 'Brief one agent, check its work, then run many without losing control.' },
  { id: 'remote-dev-setup', title: 'Build from your phone: a remote AI workshop', price: 9700,
    blurb: 'Set up a private server your AI agents work on, run from your phone.' },
];
GUIDES.forEach(g => { g.paidOnly = !!g.price; });
const UPGRADES = GUIDES.filter(g => g.paidOnly), FREE = GUIDES.filter(g => !g.paidOnly);
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const word = n => WORDS[n] || String(n);
// what the all-access pass holds, in words: "all four longer guides, all six free guides"
const passHolds = () => `all ${word(UPGRADES.length)} longer guides, all ${word(FREE.length)} free guides`;
// a guide's short name: the title up to its colon ("Make Claude build it")
const short = id => String((GUIDES.find(g => g.id === id) || {}).title || '').split(':')[0];
// "A", "A, and B", "A, B, and C"
const listed = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')}, and ${a[a.length - 1]}`);

module.exports = { GUIDES, UPGRADES, FREE, WORDS, word, passHolds, short, listed };
