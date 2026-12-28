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
