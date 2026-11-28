# The Loop: plan and look test (site-10, 11-28)

Brief: /root/orchestration/briefs/2026-11-28-teroir-loop-experience.md. References reviewed: the owner prompt plus 3 recordings (Samana, Ascenta, hamzahbuilds).

## Look test (for review before the full build)
Still frames rendered with the real scene code on branch `loop-world`, at phone 390x844 and desktop 1440x900:
- /root/scratch-site/loop/stills/miami-{phone,desktop}.png: beat 1, Blueprint Miami at golden hour.
- /root/scratch-site/loop/stills/bedroom-{phone,desktop}.png: beats 2–3, the blueprint bedroom. The monitor shows the LIVE network scene through a render target, so the push into the screen is one continuous move.
- /root/scratch-site/loop/stills/network-{phone,desktop}.png: beat 4, the network. Its parts:
  - neon businesses with glyphs: house = property manager, wrench = plumber, broom = cleaner, shield = insurer;
  - a request pulse going out and a receipt pulse coming back;
  - the gate ring;
  - a red rogue boxed in by amber sentinels;
  - the door on the horizon.

Rough on purpose in the stills:
- The headline font is a fallback (Archivo Black is not installed on the server).
- The phone framing is not tuned yet. The build will widen the FOV for portrait.
- Edges are 1 px.

## Stack
- React + react-three-fiber + drei (ScrollControls with `infinite`) + postprocessing (bloom), built with Vite. Versions are pinned: three 0.170.0, R3F 8.17.10, drei 9.117.3.
- Source lives in `world-src/`, which is added to .vercelignore so it is never served. The build writes static files to `world/` and those are committed. teroir.com stays a no-build static site, so vercel.json and the build settings are untouched.
- Geometry is procedural only: no downloaded models and no textures beyond canvas-generated ones.
- Isolation: a static route only. It touches no API, the door or the edge, and adds no tracking.

## Performance budget
| Item | Budget | Now |
| --- | --- | --- |
| JS, gzipped | ≤ 450 KB (the brief's cap is 1.5 MB in total) | 293 KB |
| Poster + reduced-motion stills | ≤ 500 KB, stills loaded only in reduced-motion mode | n/a |
| Font: Archivo Black, self-hosted, Latin subset (OFL) | ~20 KB | n/a |
| Phone frame rate (DPR capped at 1.5, bloom at half resolution) | 30 fps | not measured yet |
| Desktop frame rate | 60 fps | not measured yet |
| Draw calls / triangles | < 150 / < 60k | n/a |

- Only the active world renders. Outside and inside are swapped by scroll range.
- The monitor's render target runs only during beats 2–3 and 6.
- Measured here with a CPU-throttled headless run. The server has no GPU, so real-phone numbers need one tap from Wyatt on a preview link (to the PA's nag list as one line plus a link).

## Scene and camera
- One CatmullRom camera path through keyframes. The scroll offset maps to the path position, and ScrollControls `infinite` wraps 100% back to 0%.
- **Into the screen:** the monitor shows the network from a camera that mirrors the room camera. When the screen fills the frame, rendering switches to the network scene with the same view, so there is no visible cut.
- **Out through the door:** the same trick in reverse. The door's light fills the frame, and the camera comes out of the neighbour's monitor, pulls back through their room, out the window, across the street and up into the beat 1 pose, which is the wrap point.
- Captions are DOM text over the canvas: crisp, readable by screen readers, and never part of the WebGL frame.

## Beats (% of the scroll)
1. 0–12: bird's-eye shot. "Every business is a house."
2. 12–25: glide down to the upstairs window, then into the bedroom.
3. 25–35: push into the monitor.
4. 35–70: the network, with the brief's captions: "A request leaves." / "Checked against your rules." / "A person approves." / "A signed receipt returns." / "Bad actors stopped at the edge."
5. 70–78: the door.
6. 78–90: through the door, out of the neighbour's PC, their bedroom, the window, the street.
7. 90–100: settle on the beat 1 frame, and the loop is seamless.

After the first full loop, a small card slides in with the two calls to action (see decision 2).

## Accessibility
- An `<ol>` text alternative of the 7 beats is always in the DOM.
- Reduced motion shows 7 stills, each with its caption and the call to action.
- Keyboard scrolling works (ScrollControls handles arrow and page keys).
- No flashing more than 3 times a second: the rogue's glitch is capped at 2 Hz.
- Sound: an optional synth bed made with WebAudio (no audio file), off by default, behind a speaker toggle.

## Decisions for you (my recommendation first)
1. **Word budget.** The brief caps on-screen text at 40 words, but its own lines come to about 49. Recommended cuts:
   - the label becomes "Where we're headed";
   - the end card becomes "See how the door works →" and "Talk to Wyatt →";
   - drop my "Look closer." (it's only in the stills).
   That gives 30 caption words + 3 label + 7 card = 40.
2. **Honesty: "Try the door today".** The door is invite-only and OFF since 11-25, and teroir.com/connect returns 404 (the real page is agent.teroir.com/connect). Recommended: "See how the door works →" linking to https://agent.teroir.com/connect.
3. **Honesty: "One door for every agent."** lead-dev ruled on 11-24 that "every agent" isn't literally true. Recommended: "One door between agents." (4 words). The vision label still covers the rest.
4. **Booking link.** "Talk to Wyatt →" goes to https://cal.com/wyatt-teroir/30min?utm_source=world.

## Next, after your OK on the look
- PR 1: the full camera path, the beats and captions, the poster, reduced motion, the text alternative and the perf pass.
- Then an independent review and screen recordings (phone + desktop) for Wyatt before go-live.
- Pacing: one PR at a time, inside the weekly limit.
