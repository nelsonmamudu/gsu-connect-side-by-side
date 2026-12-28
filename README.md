# GSU Connect side by side

One static page that puts phone screens side by side: six apps, GSU Connect, and the
Door Book design. No build step. Open `site/index.html` through any static file server.

## Layout

```
site/
  index.html        page shell: header, topic drawer, controls, viewer dialog
  app.css           all styles
  app.js            renders columns, filters, viewer and the PDF links
  data.json         the whole comparison: chapters, topics, steps, screens, PDFs
  i/l/<app>/<id>.webp   big screens (780 x 1690)
  i/s/<app>/<id>.webp   small screens (400 x 867)
  pdf/              PDF documents linked from the drawer
  pictures.sha256   manifest: sha256 of every file in i/
README.md           this file
```

Run it locally: `cd site && python3 -m http.server 8000`, then open
<http://localhost:8000/>.

App codes: `w` WhatsApp, `t` Telegram, `h` Threads, `i` Instagram, `x` X, `f` Facebook,
`g` GSU Connect, `d` The Door Book design.

Columns, left to right: WhatsApp, Telegram, Threads, Instagram, X, Facebook, GSU Connect
(pinned), The Door Book design (pinned). The first six and The Door Book design are
reference columns and never change on their own. GSU Connect is the moving column: its
screens are the `g/` files, named in `names`, and updated as the redesign lands.

The Door Book design screens come from "GSU Connect - Design Atlas v4"
(nelsonmamudu/Temp, `finalize-social-media-uiux.zip`): the app's own export (svg-free
canvas capture of the 414 x 868 device frame) rendered with headless Chromium at 828 x
1736, then converted to the two WebP sizes. Screen ids are the Door Book slugs
(`docs/door-book` in nelsonmamudu/GSU-Connect, branch `arena/4b90f860-gsu-connect`).
The tag on each group says what the current GSU Connect has: `Y` exact or shared old
screen, `P` close old screen or an extension, `N` not in the app yet. Screens are placed
under the chapter, topic and step they match by title and description.

## How the data works

`data.json` has:

- `cols`: the column list, in display order. Each entry is `{code, name, mine?, pin?}`.
  `mine: true` marks the one moving app column (GSU Connect, code `G`), whose screens come
  from `chapters[].topics[].g` and `data.names`. All other columns are reference columns.
  `pin: true` keeps a column stuck to the right edge while the other columns scroll; pinned
  columns must come last in the list. The drawer has one tick per reference column; the
  choice is saved in localStorage under `apps7`.
- `chapters[].topics[]`: a topic has `r` (reference groups), `g` (GSU Connect screen ids)
  and `w` (steps).
  - `r[CODE]`: list of `{t, s, g}` groups. `t` is the group title, `s` is screen ids, `g`
    is the tag against GSU Connect: `Y` has it, `P` has part, `O` built but switched off,
    `N` does not have it.
  - `w[]`: a step has `t` (title), `n` (note) and `c`. `c[CODE]` is the ordered list of
    screen ids for that column; `c.G` lists GSU Connect screen ids. The first item is
    `null` when the column has nothing for that step.
- `names`: GSU Connect screen id to screen name.
- `pdfs`: list of `{t, n, f}`: title, short note, file path under `pdf/`.

## Add an app column

1. Add the code and name to `cols` in `data.json`, in the place where it should appear
   (put it before `G` to scroll, or after `G` with `"pin": true` to keep it on the right).
   Example: `{"code":"Y","name":"YouTube"}`.
2. Add screens under `site/i/l/y/` and `site/i/s/y/`.
3. Add a `"Y"` entry to `r` and `c` for the topics and steps where it has screens.
4. Add the new files to `pictures.sha256` (see below). Nothing in `app.js` or `app.css`
   names the column: the code is all it needs.

To remove a column, remove its `cols` entry and its `r`/`c` entries.

## Add or change a screen

1. Put the two WebP files at `i/l/<code>/<id>.webp` (780 x 1690) and
   `i/s/<code>/<id>.webp` (400 x 867).
2. Use the id in `r[CODE]` (with a tag) and in the step lists `c[CODE]`.
3. Update `pictures.sha256` from `site/`:
   `find i -type f -name '*.webp' | LC_ALL=C sort | xargs sha256sum > pictures.sha256`

For GSU Connect, also add the id to `names` and to the topic's `g` list.

## Add a PDF

Put the file in `site/pdf/` and add an entry to `pdfs` in `data.json`:

```json
{"t":"Title shown in the drawer","n":"One short line","f":"pdf/File name.pdf"}
```

It appears in the drawer under PDF documents and opens in the browser's PDF viewer.
