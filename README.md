# GSU Connect side by side

One static page that puts phone screens side by side: six apps, GSU Connect, and the
Door Book design, in light and dark. No build step. Open `site/index.html` through any
static file server.

## Layout

```
site/
  index.html        page shell: header, topic drawer, controls, viewer dialog
  app.css           all styles (light and dark)
  app.js            renders the chapters, columns, filters, theme, viewer and PDF links
  data.json         the whole comparison: chapters, topics, steps, screens, PDFs
  i/l/<app>/<id>.webp     big light screens (780 x 1690)
  i/s/<app>/<id>.webp     small light screens (400 x 866)
  i/d/l/<app>/<id>.webp   big dark screens (same sizes, same ids)
  i/d/s/<app>/<id>.webp   small dark screens
  pdf/              PDF documents linked from the drawer
  pictures.sha256   manifest: sha256 of every file in i/
README.md           this file
```

Run it locally: `cd site && python3 -m http.server 8000`, then open
<http://localhost:8000/>.

App codes: `w` WhatsApp, `t` Telegram, `h` Threads, `i` Instagram, `x` X, `f` Facebook,
`g` GSU Connect, `d` The Door Book design.

## The page

Each chapter is a group of the Door Book mapping; each topic is a flow of that group, in the
mapping's order; each step is one Door Book screen, in the design's own page order. A step shows
one tile per column that has a screen for that step, so empty cells are simply not shown. The
GSU Connect tile of a step is the app screen that step's design screen, so the capture and the
design always sit side by side.
The six apps and The Door Book design are reference columns and never change on their
own. GSU Connect is the moving column, updated as the redesign lands.

- Tick boxes: one per reference column, saved in localStorage under `apps7`.
- What GSU Connect has: filter by tag (`Y` has it, `P` has part, `O` built but switched
  off, `N` does not have it).
- Size buttons (− and +): change the thumbnail width, saved under `width7`.
- Dark switch: saved under `theme8`; light is the default. In dark, a column shows a
  screen's own dark picture when one exists (`data.dark.swap`), otherwise the light
  picture. For the six apps the dark screens are separate captures in the zip files, so a
  step shows its dark captures when it has any (`data.dark.subset`) and its light screens
  otherwise.
- Tap a screen: full-size viewer with the columns of that topic one tap away.
- PDFs: both files open in the browser's own viewer.
- `site/pdf/Design against the app.pdf` is the PDF the drawer links. When the comparison PDF in
  nelsonmamudu/GSU-Connect is rebuilt, copy it over this file: the outline counts in
  `data.json` are taken from that build (311 pages, 28 December 2026).

Sources:

- GSU Connect (`g`): real app captures from "Design against the app.pdf" (28 December
  2026), pages of nelsonmamudu/GSU-Connect. From "design in light and dark, then the real
  build at 375 and 320, light and dark" plates only the 375 light and 375 dark app phones
  are used; from single-capture pages the single phone. Design sheets that show several
  states on one card are never used as a screen. Screen ids are Door Book slugs, so each
  capture sits in the same topic and step as its design screen. 215 screens, 101 with dark. 214 of them are the rows of that PDF that pair a design
screen with an app screen, and the 215th is the p.626 deal page, captured as the second plate of
the p.89 row. Each one was re-sourced from its own row: `paired-sources.json` in docs/flows names
the file behind every capture, because the ids in the previous set were filled in file order and
only six of them showed the screen their id claims.
- The Door Book design (`d`): "GSU Connect - Design Atlas v4" (nelsonmamudu/Temp,
  `finalize-social-media-uiux.zip`), rendered with headless Chromium from the atlas
  exporter at 828 x 1736 in its light theme and in its dark theme, then cut to the two
  WebP sizes. Screen ids are Door Book slugs.
- Six apps: screens from the phone zips in the "Design inspo" Drive folder. All 4,029
  images in those zips are on the site (WhatsApp 603, Telegram 302, Threads 345, Instagram
  1,243 + 6 frames, X 972, Facebook 564). The zips also hold 10 videos (5 different
  clips); only the Instagram walkthrough shows an app from the six and its 6 screens are
  already on the site as `i/v1` to `i/v6`.

## How the data works

`data.json` has:

- `cols`: the column list, in display order. Each entry is `{code, name, mine?, pin?}`.
  `mine: true` marks the one moving app column (GSU Connect, code `G`), whose screen names
  come from `names`. All other columns are reference columns. `pin: true` marks a
  reference column (shown with a "reference" label). The drawer has one tick per reference
  column.
- `chapters[].topics[]`: a topic has `r` (reference groups), `g` (GSU Connect screen ids)
  and `w` (steps).
  - `r[CODE]`: list of `{t, s, g}` groups. `t` is the group title, `s` is screen ids, `g`
    is the tag against GSU Connect: `Y` has it, `P` has part, `O` built but switched off,
    `N` does not have it.
  - `w[]`: a step has `t` (title), `n` (note) and `c`. `c[CODE]` is the ordered list of
    screen ids for that column. A missing entry or an empty list means the column has no
    screen for that step; it is not shown.
- `names`: GSU Connect screen id to screen name.
- `dark`: `subset[CODE]` lists the six-app screens that are dark-mode captures;
  `swap[CODE]` lists the ids that have a dark picture file under `i/d/`.
- `pdfs`: list of `{t, n, f}`: title, short note, file path under `pdf/`.

## Add an app column

1. Add the code and name to `cols` in `data.json`, in the place where it should appear.
   Example: `{"code":"Y","name":"YouTube"}`.
2. Add screens under `site/i/l/y/` and `site/i/s/y/`.
3. Add a `"Y"` entry to `r` and `c` for the topics and steps where it has screens.
4. Add dark pictures under `site/i/d/l/y/` and `site/i/d/s/y/` if they exist, and list
   their ids in `dark.swap.Y`.
5. Update `pictures.sha256` (see below). Nothing in `app.js` or `app.css` names the
   column: the code is all it needs.

To remove a column, remove its `cols` entry and its `r`/`c` entries.

## Add or change a screen

1. Put the two WebP files at `i/l/<code>/<id>.webp` (780 x 1690) and
   `i/s/<code>/<id>.webp` (400 x 866). Dark pictures go at `i/d/l/<code>/<id>.webp` and
   `i/d/s/<code>/<id>.webp` and their ids in `dark.swap[CODE]`.
2. Use the id in `r[CODE]` (with a tag) and in the step lists `c[CODE]`.
3. Update `pictures.sha256` from the repository root:
   `find site/i -type f -name '*.webp' | LC_ALL=C sort | xargs sha256sum > site/pictures.sha256`

For GSU Connect, also add the id to `names` and to the topic's `g` list.

## Add a PDF

Put the file in `site/pdf/` and add an entry to `pdfs` in `data.json`:

```json
{"t":"Title shown in the drawer","n":"One short line","f":"pdf/File name.pdf"}
```

It appears in the drawer under PDF documents and opens in the browser's PDF viewer.

## Rebuilding the outline

`docs/flows/` holds the outline's source: the master flow list of the six apps, the Door Book
mapping of all 667 screens into 25 groups and 198 flows, and the capture provenance. The whole
`data.json` outline is rebuilt from them:

```
python3 docs/flows/build-outline.py --site site --src docs/flows --write
```

It prints what it placed — screens, flows, steps, captures — and refuses to write if a screen it
shows has no image file or no reference group to carry its tag. `docs/flows/data-before.json` is
the outline it replaced: the six apps' 4,035 screens, their flow names and their GSU tags come
from there, and each step's app screens stay with the design screen they were shown beside.
