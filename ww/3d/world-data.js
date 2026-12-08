// The W world as data (owner 12-08: "assume we add more rooms on in-between floors later ... he may occupy his own suite in
// my building, or possibly his own building, or even his own exit sign to his own city"). One module every view reads:
// the tower's facade, the street's storefronts, the chips and the plain "all places" list are generated from it, so
// growing the world is adding a line. site-street owns this file; every other scene only reads it.
// Brief: /root/orchestration/briefs/2026-12-08-ww-world-tower.md ("Structure").
//
// Links never live here: a chip's tap goes through the page's own list (ww/index.html, li[data-spot=<spot>]), so prices,
// copy and checkout stay where they are. `spot` names that list item; a floor or slot without one is scenery.
// No real brand names, logos or third-party trademarks: invented names and Wyatt's own only. A tenant is listed only
// once Wyatt says so; until then a suite or slot carries `tenant: null` and no chip.

// THE TOWER, bottom to top. kind: 'anchor' (a tall glazed bay, its room visible through the glass, a chip),
// 'between' (an ordinary floor: its windows dark or softly lit, a tap lights them), 'suite' (an anchor that belongs
// to a tenant). Adding a room later = turning one 'between' into an 'anchor'.
// window.hero: the one thing that reads through that floor's glass: 'shelves' | 'vault' | 'helix' | 'screen' |
// 'hoop' | 'vivarium' | null.
export const TOWER = {
  name: 'the tower',
  floors: [
    { id: 'shop', level: 0, kind: 'anchor', name: 'the guide shop', spot: 'guides', room: 'shop-front', chip: 'guides',
      window: { glow: [255, 186, 120], hero: 'shelves' } },
    { id: 'mezz', level: 1, kind: 'between', name: '', window: { glow: [255, 200, 150], hero: null } },
    { id: 'den', level: 2, kind: 'anchor', name: 'the den', room: 'shop-den', chip: null,   // (reached through the shop; its gold window shows from the street)
      window: { glow: [255, 190, 90], hero: 'vault' } },
    { id: 'f3', level: 3, kind: 'between', name: '', window: { glow: [255, 210, 160], hero: null } },
    { id: 'f4', level: 4, kind: 'between', name: '', window: { glow: [200, 210, 255], hero: null } },
    { id: 'lab', level: 5, kind: 'anchor', name: 'the lab', spot: 'lab', room: 'lab', chip: 'the lab',
      window: { glow: [80, 255, 220], hero: 'helix' } },
    { id: 'f6', level: 6, kind: 'between', name: '', window: { glow: [255, 210, 160], hero: null } },
    { id: 'suite-1', level: 7, kind: 'suite', name: '', tenant: 'vermillioncityexotics', chip: null,   // rented, not moved in (12-08, orchestrator for Wyatt): an empty suite with the tenant's sign; no chip, no link, no door
      sign: ['vermillioncityexotics', 'new tenant coming 2027'],
      window: { glow: [255, 120, 80], hero: null } },
    { id: 'f8', level: 8, kind: 'between', name: '', window: { glow: [200, 210, 255], hero: null } },
    { id: 'f9', level: 9, kind: 'between', name: '', window: { glow: [255, 210, 160], hero: null } },
    { id: 'studio', level: 10, kind: 'anchor', name: 'the studio', spot: 'studio', room: 'studio', chip: 'the studio',
      window: { glow: [255, 150, 60], hero: 'screen' } },
    { id: 'f11', level: 11, kind: 'between', name: '', window: { glow: [255, 210, 160], hero: null } },
    { id: 'f12', level: 12, kind: 'between', name: '', window: { glow: [200, 210, 255], hero: null } },
    { id: 'f13', level: 13, kind: 'between', name: '', window: { glow: [255, 210, 160], hero: null } },
    { id: 'rooftop', level: 14, kind: 'anchor', name: 'the rooftop club', spot: 'rooftop', room: 'rooftop', chip: 'rooftop',
      window: { glow: [255, 80, 220], hero: 'hoop' } },
  ],
};

// FREE STREET: storefronts along the lane at the tower's foot. side: 'left' | 'right'; depth: metres from the viewer
// down the lane; kind: 'shop' | 'kiosk' | 'board' | 'empty' (a lit, shuttered front a tenant can take later).
export const STREET = {
  name: 'free.street',
  slots: [
    { id: 'guides', side: 'left', depth: 8, kind: 'shop', name: 'the guide shop', spot: 'guides', room: 'shop-front', sign: 'FREE' },
    { id: 'news', side: 'right', depth: 6, kind: 'kiosk', name: 'the kiosk', spot: 'news', sign: 'NEWS' },
    { id: 'socials', side: 'right', depth: 14, kind: 'board', name: 'socials', spot: 'socials', sign: '@wyatt' },
    { id: 'slot-1', side: 'left', depth: 18, kind: 'empty', name: '', tenant: null, sign: null },
    { id: 'slot-2', side: 'right', depth: 22, kind: 'empty', name: '', tenant: null, sign: null },
  ],
};

// EXITS: road signs to other cities. Teroir is the first, in the hub's own words ("AI for your business → teroir.com",
// ww/index.html). Its href is the page list's (li[data-spot=teroir]); a tenant's exit is added here when Wyatt says.
export const EXITS = [
  { id: 'teroir', name: 'teroir.com', line: 'AI for your business', spot: 'teroir', href: 'https://teroir.com/?src=wyattworldwide', colour: [70, 150, 110] },
];

// helpers every view can use
export const anchors = () => TOWER.floors.filter(f => f.kind === 'anchor' || f.kind === 'suite');
export const floor = id => TOWER.floors.find(f => f.id === id) || null;
