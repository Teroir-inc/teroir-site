// The guide list: the one place a guide is added, priced or removed. Every count the site shows comes from here
// (scripts/guide_counts.py rewrites the static pages and fails the deploy when a page disagrees).
// The order here is the order on the page. `file` is guides/<id>.pdf.enc (AES-256-GCM, key from GUIDE_KEY).
// `price` (cents, USD): an upgrade, sold on its own and never free. No price: a free pick, sold only inside the
// all-access pass, so no guide is both a paid PDF and a free one. A free guide is open to everyone on the site
// (no email, no cookie: api/g.js). `name`: the one or two words on the front of its card. `blurb`: its one line (the
// locked page, the old buy cards). Every guide has both.
// guides/<id>.html.enc is the same guide as a web page (gzip, then the same encryption): scripts/guides_web.py builds it.
const GUIDES = [
  { id: 'repeat-task', name: 'delegation', title: 'Hand AI your most repeated task',
    blurb: 'Find the boring part of your week, explain it to AI once, get the draft back.' },
  { id: 'run-while-out', name: 'autopilot', title: "Keep your business running while you're out",
    blurb: 'Hand off your week, get a weekly report drafted, turn calls into to-dos.' },
  { id: 'get-paid', name: 'side hustle', title: 'Get paid for AI: build and sell one small automation',
    blurb: 'Pick one local business, build one small AI helper for them, and sell it.' },
  { id: 'ai-starter-kit', name: 'starter kit', title: 'AI starter kit',
    blurb: 'Pick an app, set it up, and get five jobs done this week.' },
  { id: 'prompts-small-business', name: 'templates', title: '10 prompts for small business',
    blurb: 'Ten copy-paste templates you can use in any AI chat app today.' },
  { id: 'maintenance-intake', name: 'maintenance', title: 'AI maintenance-intake checklist for property managers',
    blurb: "Turn a tenant's text into a clean maintenance request, with a person in charge." },
  { id: 'prompting-101', name: 'prompting', title: 'Prompting 101: six parts of a prompt that works', price: 4900,
    blurb: 'Six parts and one master template for better answers in any AI chat app.' },
  { id: 'voice-and-brand', name: 'voice', title: 'Teach AI your voice: one page it reads first', price: 4900,
    blurb: 'Turn your real texts and emails into one page that makes AI sound like you.' },
  { id: 'learning-materials', name: 'learning', title: 'Learn anything with AI: build your own course', price: 4900,
    blurb: 'Turn any topic into a syllabus, flashcards, quizzes and projects you finish.' },
  { id: 'personal-newsline', name: 'newsline', title: 'Your own newsline: a short research brief, every morning', price: 4900,
    blurb: 'Set up a short daily brief on your topics, from sources you trust.' },
  { id: 'claude-artifacts', name: 'artifacts', title: 'Make Claude build it: a field guide to artifacts', price: 4900,
    blurb: 'Turn a chat into a chart, a tool, or a page you can share.' },
  { id: 'content-pipeline', name: 'content', title: 'Build a content pipeline: from idea to posted, on repeat', price: 9700,
    blurb: 'Move each video from idea to posted with written rules and a separate checker.' },
  { id: 'computer-use', name: 'computer use', title: 'Let AI do the clicking: hand off dull screen work at your job', price: 9700,
    blurb: 'Hand dull clicks at your job to an AI agent. You approve the steps that matter.' },
  { id: 'harness-engineering', name: 'harnesses', title: 'Build the harness: what your AI agents need from you', price: 9700,
    blurb: 'Write your rules once, enforce them in code, and keep them true.' },
  { id: 'agent-engineering', name: 'agent teams', title: 'Run AI agents like a team', price: 9700,
    blurb: 'Brief one agent, check its work, then run many without losing control.' },
  { id: 'remote-dev-setup', name: 'remote', title: 'Build from your phone: a remote AI workshop', price: 9700,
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
