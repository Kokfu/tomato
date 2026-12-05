# Street fix: record the street photographs a place was rebuilt from in public/reference/manifest.json (`consulted`:
# not shipped). Usage, from the repository root:
#   python tools/dev/street-fix/manifest-consulted.py <research.md> "<used for>" <id> [<id> ...]
# <id> is a photo id of the research file's table (mainbazaar-07), or a range mainbazaar-01..19.
import json, re, sys

research, what, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
want = []
for i in ids:
    r = re.match(r'(.+-)(\d+)\.\.(\d+)$', i)
    if r:
        want += ['%s%0*d' % (r.group(1), len(r.group(2)), k) for k in range(int(r.group(2)), int(r.group(3)) + 1)]
    else:
        want.append(i)
rows = {}
for line in open(research, encoding='utf-8'):
    c = [x.strip() for x in line.split('|')]
    if len(c) < 7:
        continue
    # (file 02 numbers its rows E1, E2 ...: there the photo id is the file name's stem)
    stem = re.match(r'`(?:img/)?([a-z0-9-]+-\d+)\.jpg`$', c[2])  # (file 05 writes `img/south-...jpg`)
    if stem:
        c[1] = stem.group(1)
    if not re.match(r'[a-z0-9-]+-\d+$', c[1]):
        continue
    link = re.search(r'\[([^\]]+)\]\(([^)]+)\)', line)
    if link:
        # id | file | source | author | licence | date   (or, in the short tables: id | source | author date | note)
        rows[c[1]] = {'title': link.group(1), 'source': link.group(2), 'author': c[4], 'license': c[5], 'date': c[6]}
p = 'public/reference/manifest.json'
raw = open(p, 'rb').read()
m = json.loads(raw.decode('utf-8'))
n = 0
for k in want:
    if k not in rows:
        print('not in the table:', k); sys.exit(1)
    r = rows[k]
    if any(c.get('source') == r['source'] for c in m['consulted']):
        continue
    m['consulted'].append({'title': '%s (street-photos %s)' % (r['title'], k), 'author': r['author'], 'license': r['license'], 'date': r['date'], 'source': r['source'], 'used_for': what})
    n += 1
out = json.dumps(m, indent=2, ensure_ascii=False) + '\n'
if b'\r\n' in raw:
    out = out.replace('\n', '\r\n')
open(p, 'wb').write(out.encode('utf-8'))
print('added', n, 'of', len(want))
