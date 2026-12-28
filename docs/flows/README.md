# Site outline data (README)

The file docs/flows/outline-source.txt is stored gzipped in six parts: outline.b64.part00 .. outline.b64.part05. Each part is raw binary; concatenate in order and gunzip:

```
cat docs/flows/outline.b64.part0* > /tmp/outline.gz
gunzip -c /tmp/outline.gz > /tmp/outline-source.txt
```

Format of the text:

- First section `# MASTER FLOWS (six iOS apps)`: `GROUP <name>` lines, then `- Flow` (two spaces indent = sub-flow). 24 groups, 774 entries, merged from Mobbin iOS flow lists for Instagram, X, WhatsApp, Facebook, Telegram, Threads.
- Second section `# DOOR BOOK SCREENS BY FLOW`: `GROUP <name>`, then `FLOW <group> > <flow>` followed by two-space indented Door Book screen ids. 25 groups, 199 flows, 667 screens, every screen once.

Screens with no flow belong in a final group, none today.

## Rebuilding the site outline from this file

`build-outline.py` turns the two sections above into `site/data.json`'s outline: chapters are the
mapping's 25 groups, topics are its 198 flows in mapping order, and each step is one Door Book
screen in the page order of `screen-titles.json` (667 screens, each exactly once). A screen that
fits no flow is placed in a final group called "Screens with no flow" — there are none today, and
the script says so in its audit.

    python3 docs/flows/build-outline.py --site site --src docs/flows --write

What else lives here:

- `screen-titles.json` — all 667 screens: page number, title, chapter and description. Used for the
  step titles, the GSU screen names and the page order inside a flow.
- `paired-sources.json` — the 215 GSU Connect captures: design screen id, the file in
  nelsonmamudu/GSU-Connect that the 2026-12-28 PDF shows on that screen's row, whether that row has
  a dark phone, and how the row was paired (checked by eye, or matched by app screen name).
  `site/i/{l,s}/g/<id>.webp` is that file at the site's two sizes. 116 rows were checked by eye,
  99 were matched by app screen name.
- `data-before.json` — the outline this replaces (15 chapters, 291 steps). The six apps' 4,035
  screens, their master-list flow names and their GSU tags are read from it, because the mapping
  only places Door Book screens. Keeping it makes the rebuild repeatable.

Not in here: the PDF itself. `site/pdf/Design against the app.pdf` must be replaced by hand with
the current 311-page build from GSU-Connect, whose page counts `data.json` states.
