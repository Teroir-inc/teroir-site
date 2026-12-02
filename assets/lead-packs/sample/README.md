# Lead pack: Restaurants and retail

ZIP 84101 · Salt Lake City, UT · 150 stops in 6 walks · built 2026-12-02

**This is a free sample.** It is a complete pack for one ZIP, so you can judge the real thing.

Built 2026-12-02 by Teroir · teroir.com. Questions or a custom territory: wyatt@teroir.com

**Use for B2B outreach: businesses and their published business contacts only.**

## What is in this folder

| File | What it is |
|---|---|
| `route.pdf` | Print it or open it on a phone. A cover map, one sheet per walk (map, stops in walking order, who to ask for, one line on how to open), then a contact list. Phones and emails are tappable. |
| `pack.csv` | The same stops as a spreadsheet, one row per business, with every detail and where it came from. Opens in Excel, Google Sheets or a CRM import. |
| `README.md` | This page. |

## The numbers

| | |
|---|---|
| Stops | 150 |
| Not flagged as a chain | 125 |
| With a street address | 150 |
| With a phone number | 145 |
| With a website or social page | 149 |
| With opening hours | 137 |
| With a published email | 54 |
| With a named decision-maker | 6 |
| With a job opening on their own careers page | 5 |

This pack holds the 150 best-documented stops of 395 on the map in this area. Ask us about the other 245.

Details come from the map or from the business's own site, and every one names its source. A blank cell means "not
published", not "we guessed". Two things are our suggestions, not published facts: the role in `ask_for` when no
person is named, and the `angle` line, which says "Tip:" when it is general advice for that kind of business.

## The walks

| Walk | Stops | Count | Distance (point to point) | Starts at |
|---|---|---|---|---|
| 1 | 1-25 | 25 | 2.1 mi | 1260 South 500 West |
| 2 | 26-50 | 25 | 2.6 mi | 660 South Main Street |
| 3 | 51-75 | 25 | 2.2 mi | 500 South Main Street |
| 4 | 76-100 | 25 | 1.2 mi | 12 West 300 South |
| 5 | 101-125 | 25 | 0.7 mi | 69 West 100 South |
| 6 | 126-150 | 25 | 1.5 mi | 241 West 200 South |

Stops are numbered in visiting order. Distances are straight lines between stops, so real walking is a little more.

## Columns in pack.csv

- `stop`, `walk`: the stop's number on the route and the walk (sheet) it is on.
- `name`, `category`: the business and what it is.
- `address`, `address_quality`: `osm` = the address on the business's own map entry; `building` = the address of the
  building it sits in; `near` = the closest mapped address (within 30 m), so check the door number; `street` = only the
  street is known.
- `city`, `state`, `zip`, `lat`, `lon`. The city is the address's own, or the ZIP's main city when the map has none.
- `phone`, `phone_source`; `website`, `has_website`; `hours`, `hours_source` (hours use the map's short form, for
  example `Mo-Fr 11:00-21:00`).
- `ask_for`: the named person if the business publishes one, otherwise the role that usually decides (our suggestion).
- `contact_name`, `contact_role`, `contact_source`: the named person and the page that names them.
- `email`, `email_source`: a published business email and where it is published.
- `angle`: one line on how to open: the strongest public signal in the row (hiring, just opened, several locations,
  a named person, no website), or, with no signal, a general tip marked "Tip:".
- `chain`, `locations_in_state`, `size_hint`: size signals (how many places on the map carry this name in the state).
- `hiring`, `hiring_source`: a job title read from the business's own careers page or job board on the build date.
  It is read by rules, so open the source link before you mention it.
- `reviews_count`, `rating`, `reviews_source`: only when the business shows them in its own site's data.
- `opened`: an opening date when the map or the site publishes one.
- `osm_id`, `osm_last_edited`: the map entry and when a mapper last touched it (old = check it is still there).
- `site_read`: the date we read the business's own site, or why we did not.

## Where it comes from

- Businesses, addresses, phones, hours and the street map: OpenStreetMap, Utah extract of
  2026-12-02 (Geofabrik).
- ZIP outline: US Census Bureau ZIP Code Tabulation Area. It follows the ZIP closely but is not the Postal Service's
  own delivery map, so a business that tags its own ZIP is placed by that tag.
- Contacts, emails, hiring and reviews: each business's own public website, read on 2026-12-02. We follow each
  site's robots.txt and read a few pages only. No logins, no paid lists, no LinkedIn, no search-engine or map-app
  scraping, no consumer data.

## What it does not have

- Businesses that are not on OpenStreetMap, and details the business does not publish.
- New-business filing dates are not in this pack yet, so `opened` is filled only where the map or the site gives a
  date.
- A promise that every door is still open. Places close; `osm_last_edited` tells you how fresh each entry is.

## Licence and fair use

- Use for B2B outreach: businesses and their published business contacts only. Follow the law that applies to you when you call, text or email (for example CAN-SPAM for email and
  do-not-call rules for phones).
- The map-derived data (name, category, address, coordinates, the maps, and every cell whose source says
  OpenStreetMap) is © OpenStreetMap contributors and is available under the Open Database License 1.0
  (https://www.openstreetmap.org/copyright). You may share that part under the same licence with the same credit.
- If a business asks to be left out, tell us at wyatt@teroir.com and we will remove it from future packs.
