#!/usr/bin/env python3
"""Rebuild site/data.json's outline from the Door Book mapping.

  python3 docs/flows/build-outline.py --site site --src docs/flows [--write]

Reads
  outline-source.txt   the master flows (six iOS apps) and the Door Book mapping:
                       group -> flow -> screen ids, every one of the 667 screens placed once
  screen-titles.json   Door Book id -> {no, title, flow, desc} for all 667 design screens
  paired-sources.json   the 2026-12-28 PDF's paired rows: design id -> the app-screen image the row
                       shows (light 375 phone, dark 375 phone when there is one). The GSU column is
                       exactly these ids; their WebPs live in site/i/[d/]{l,s}/g/<id>.webp
  the current data.json  the six apps' 4,035 screens with their flow names and their GSU tags,
                       the GSU screen names, the column list, the PDF list and the dark lists

Writes site/data.json: chapters = the mapping's groups, topics = the mapping's flows in mapping
order, one numbered step per Door Book screen in the design's own page order, the GSU Connect
capture of that screen in the same step when the PDF pairs one, and the six apps' screens carried
into the step of the design screen they were shown beside. A screen or a step that fits no flow
lands in a final group at the end (there are none today; the code supports it).

Written the way the file is stored: one line, no spaces after separators, real characters.
"""
import argparse, collections, json, os, sys

APPS = ('W', 'T', 'H', 'I', 'X', 'F')
TAG_TITLE = {'Y': '', 'P': ' · partly', 'O': ' · switched off', 'N': ' · not in GSU Connect'}
ORPHANS = 'Screens with no flow'
# The drawer's one-line note about each PDF. The rebuild adds screens to it, so the count moves.
PDF_NOTE = {'Design against the app': '311 pages \u00b7 GSU Connect design against the app (28 December 2026)'}
MORE = 'More of this'


def read_outline(path):
    """(master, mapping): master group -> [(depth, name)]; mapping group -> [(flow, [ids])]."""
    lines = open(path, encoding='utf-8').read().split('\n')
    cut = lines.index('# DOOR BOOK SCREENS BY FLOW')
    master, mg = collections.OrderedDict(), None
    for l in lines[:cut]:
        if l.startswith('GROUP '):
            mg = l[6:].strip(); master.setdefault(mg, [])
        elif l.startswith('- '):
            master[mg].append((0, l[2:].strip()))
        elif l.startswith('  - '):
            master[mg].append((1, l[4:].strip()))
    mapping, cur = collections.OrderedDict(), None
    for l in lines[cut + 1:]:
        if l.startswith('GROUP '):
            cur = l[6:].strip(); mapping.setdefault(cur, [])
        elif l.startswith('FLOW '):
            g, f = l[5:].split(' > ', 1); mapping.setdefault(g.strip(), []).append([f.strip(), []])
        elif l.startswith('  ') and l.strip():
            mapping[cur][-1][1].append(l.strip())
    return master, mapping


def home_of(flow_of, ids, fallbacks):
    """The flow that holds most of these design screens; a flow already chosen if there is none."""
    votes = collections.Counter(flow_of[i] for i in ids if i in flow_of)
    if votes:
        return votes.most_common(1)[0][1]
    return next((f for f in fallbacks if f is not None), None)


def index_old(old):
    """Per (column, id): the tag and the flow name its old reference group carried."""
    tag, gname = {}, {}
    for c in old['chapters']:
        for t in c['topics']:
            for a, gs in t['r'].items():
                for grp in gs:
                    for s in grp['s']:
                        tag.setdefault((a, s), grp['g']); gname.setdefault((a, s), grp['t'])
    return tag, gname


def old_steps(old, flow_of):
    """Every old step, with the flow its screens now belong to."""
    out = []
    for ci, c in enumerate(old['chapters']):
        chapD = [s for t in c['topics'] for grp in t['r'].get('D', []) for s in grp['s']]
        chap_home = home_of(flow_of, chapD, [None])
        for ti, t in enumerate(c['topics']):
            topicD = [s for grp in t['r'].get('D', []) for s in grp['s']]
            topic_home = home_of(flow_of, topicD, [chap_home])
            for w in t['w']:
                cc = w.get('c') or {}
                D = [s for s in cc.get('D') or [] if s]
                home = flow_of.get(D[0]) if D else None
                if home is None:
                    home = home_of(flow_of, [s for a in APPS for s in cc.get(a) or [] if s in flow_of],
                                   [topic_home, chap_home])
                apps = collections.OrderedDict((a, [s for s in cc.get(a) or [] if s]) for a in APPS)
                if any(apps.values()) or D:
                    out.append({'home': home, 't': w.get('t'), 'n': w.get('n'), 'D': D, 'c': apps})
    return out


def runs(items, tag, gname, code, flow_title):
    """Consecutive same (flow name, tag) groups, the shape app.js indexes screens by."""
    out = []
    for s in items:
        tg = tag.get((code, s), 'N'); nm = gname.get((code, s), flow_title)
        if out and out[-1][0] == nm and out[-1][1] == tg:
            out[-1][2].append(s)
        else:
            out.append([nm, tg, [s]])
    return [{'t': nm + (TAG_TITLE[tg] if code == 'D' else ''), 's': ss, 'g': tg} for nm, tg, ss in out]


def screen_step(i, titles, light, note=None):
    c = {'D': [i]}
    if i in light:
        c['G'] = [i]
    st = {'t': titles[i]['title'], 'c': c}
    if note:
        st['n'] = note
    return st


def build(site, src, before=None):
    titles = json.load(open(f'{src}/screen-titles.json', encoding='utf-8'))
    # The six apps' screens, their flow names and their GSU tags come from the outline this one
    # replaces. That file is kept, so the rebuild is a repeatable step rather than a one-way trip:
    # running this on its own output would read the new outline as if it were the old one.
    old = json.load(open(before or f'{src}/data-before.json', encoding='utf-8'))
    master, mapping = read_outline(f'{src}/outline-source.txt')
    mnames = {n for g in master for _, n in master[g]}
    tag, gname = index_old(old)

    # The mapping's flows, in mapping order, screens in the design's page order.
    flows = []
    for g, fs in mapping.items():
        for f, ids in fs:
            ids = sorted(dict.fromkeys(ids), key=lambda i: titles[i]['no'])
            flows.append({'group': g, 't': f, 'ids': ids})
    placed = {i for fl in flows for i in fl['ids']}
    flow_of = {i: fi for fi, fl in enumerate(flows) for i in fl['ids']}

    paired = json.load(open(f'{src}/paired-sources.json', encoding='utf-8'))
    light = set(paired)
    dark = {i for i, v in paired.items() if v.get('dark')}

    # Each flow's steps: one per design screen, then the app steps that had no design screen.
    dstep = {fi: {i: screen_step(i, titles, light) for i in fl['ids']}
             for fi, fl in enumerate(flows)}
    extra = collections.defaultdict(list)
    lost = []
    used = set()
    for st in old_steps(old, flow_of):
        if st['home'] is None:
            lost.append(st); continue
        merged = None
        for i in st['D']:                 # app screens ride with the step's first design screen
            fi = flow_of.get(i)
            if fi is None:
                continue
            for a, ids in st['c'].items():
                lst = dstep[fi][i]['c'].setdefault(a, [])
                for s in ids:
                    if s not in lst and (a, s) not in used:
                        lst.append(s); used.add((a, s))
            merged = (fi, i)
            break
        if merged and st['n'] and any(st['c'].values()):
            dstep[merged[0]][merged[1]].setdefault('n', st['n'])
        if not merged:
            c = collections.OrderedDict((a, [s for s in ids if (a, s) not in used and not used.add((a, s))])
                                        for a, ids in st['c'].items())
            if any(c.values()):
                extra[st['home']].append({'home': st['home'], 't': st['t'], 'n': st['n'], 'D': [], 'c': c})

    chapters = collections.OrderedDict()
    for fi, fl in enumerate(flows):
        g, f = fl['group'], fl['t']
        r = {'D': runs(fl['ids'], tag, gname, 'D', f)}
        steps = [dstep[fi][i] for i in fl['ids']]
        for st in extra.get(fi, []):
            c = collections.OrderedDict((a, v) for a, v in st['c'].items() if v)
            if not c:
                continue
            step = {'c': c}
            if st['t']:
                step['t'] = st['t']
            if st['n']:
                step['n'] = st['n']
            steps.append(step)
        for a in APPS:
            ids = [s for st in steps for s in st['c'].get(a) or []]
            if ids:
                r[a] = runs(ids, tag, gname, a, f)
        chapters.setdefault(g, []).append({'t': f if f in mnames else f, 'r': r, 'g': [i for i in fl['ids'] if i in light], 'w': steps})

    if placed != set(titles) or lost:
        ids = sorted([i for i in titles if i not in placed], key=lambda i: titles[i]['no']) + \
              [s for st in lost for s in st['D']]
        r = {'D': runs(ids, tag, gname, 'D', ORPHANS)} if ids else {}
        steps = [screen_step(i, titles, light) for i in ids]
        for st in lost:
            c = collections.OrderedDict((a, v) for a, v in st['c'].items() if v)
            if c:
                steps.append({'t': st['t'] or MORE, 'c': c, **({'n': st['n']} if st['n'] else {})})
        for a in APPS:
            ids2 = [s for w in steps for s in w['c'].get(a) or []]
            if ids2:
                r[a] = runs(ids2, tag, gname, a, ORPHANS)
        if ids or any(r.get(a) for a in APPS):
            chapters.setdefault(ORPHANS, []).append({'t': ORPHANS, 'r': r, 'g': [i for i in ids if i in light], 'w': steps})

    out = [{'t': g, 'topics': ts} for g, ts in chapters.items()]

    names = {k: v for k, v in old['names'].items() if k in light}
    for i in sorted(light):
        if i not in names:
            t = titles[i]['title']
            names[i] = t if len(t.split()) > 2 else f"{titles[i]['flow'].capitalize()} · {t}"
    dk = old['dark']
    dk['swap'] = {k: v for k, v in dk['swap'].items() if k != 'G'}
    dk['swap']['G'] = sorted(dark, key=lambda i: titles[i]['no'])
    pdfs = [dict(p, n=PDF_NOTE[p['t']]) if p['t'] in PDF_NOTE else p for p in old['pdfs']]
    data = {'cols': old['cols'], 'chapters': out, 'names': names, 'pdfs': pdfs, 'dark': dk}

    # ---- audit -------------------------------------------------------------
    seenD = collections.Counter(s for c in out for t in c['topics'] for grp in t['r']['D'] for s in grp['s'])
    seenA = collections.Counter((a, s) for c in out for t in c['topics'] for a, gs in t['r'].items()
                                if a in APPS for grp in gs for s in grp['s'])
    gids = [s for c in out for t in c['topics'] for w in t['w'] for s in (w['c'].get('G') or [])]
    rkeys = {(a, s) for c in out for t in c['topics'] for a, gs in t['r'].items() for grp in gs for s in grp['s']}
    bad = [(a, s) for c in out for t in c['topics'] for w in t['w'] for a, l in w['c'].items()
           for s in l if a != 'G' and (a, s) not in rkeys]
    nocap = [i for i in set(gids) if not (os.path.exists(f'{site}/i/l/g/{i}.webp') and os.path.exists(f'{site}/i/s/g/{i}.webp'))]
    nodark = [i for i in dk['swap']['G'] if not (os.path.exists(f'{site}/i/d/l/g/{i}.webp') and os.path.exists(f'{site}/i/d/s/g/{i}.webp'))]
    oldA = collections.Counter((a, s) for (a, s) in tag if a in APPS)
    print(f'groups      {len(out)}  ' + ', '.join(f"{c['t']}:{len(c['topics'])}" for c in out))
    print(f'flows       {sum(len(c["topics"]) for c in out)}   (mapping says {len(flows)})')
    print(f'steps       {sum(len(t["w"]) for c in out for t in c["topics"])}   (old outline had {sum(len(t["w"]) for c in old["chapters"] for t in c["topics"])})')
    print(f'design ids  {len(seenD)} distinct, {sum(seenD.values())} placed, repeats {sum(v - 1 for v in seenD.values() if v > 1)} (atlas has {len(titles)})')
    print(f'app ids     {len(seenA)} distinct, {sum(seenA.values())} placed (old {len(oldA)})  lost {len(set(oldA) - set(seenA))}')
    print(f'gsu ids     {len(set(gids))} distinct, {len(gids)} placed, {len(dk["swap"]["G"])} with dark, names {len(names)}')
    print(f'orphan group {"yes" if ORPHANS in chapters else "no (nothing to place)"}; unplaced old steps: {len(lost)}')
    print(f'step ids missing from r: {len(bad)} {bad[:4]}')
    print(f'captures with no file: {nocap[:4]} {len(nocap)} | dark ids with no file: {nodark[:4]} {len(nodark)}')
    assert not bad and not nocap and not nodark and len(seenA) == len(oldA) and sum(seenD.values()) == len(titles)
    return data


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--site', default='site')
    ap.add_argument('--src', default='docs/flows')
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--before', default=None, help='the outline this replaces (default docs/flows/data-before.json)')
    a = ap.parse_args()
    data = build(a.site, a.src, a.before)
    if a.write:
        with open(f'{a.site}/data.json', 'w', encoding='utf-8') as fh:
            fh.write(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
        print('written', f'{a.site}/data.json', os.path.getsize(f'{a.site}/data.json'), 'bytes')
