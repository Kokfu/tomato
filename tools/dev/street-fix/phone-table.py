# Street fix: the p95 table of one phone A/B (tools/dev/street-fix/phone-ab.sh), as Markdown for PROGRESS.md.
# Usage: python tools/dev/street-fix/phone-table.py <outDir of phone-ab.sh>
import json, sys

d = sys.argv[1].rstrip('/')
runs = {}
for tag in ['on-1', 'on-2', 'off-1', 'off-2']:
    runs[tag] = {r['name'].replace(' cold', ''): r for r in json.load(open('%s/%s-res1-1.json' % (d, tag), encoding='utf-8'))['results']}
print('| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |')
print('|---|---|---|---|---|---|')
for name in runs['on-1']:
    row = [name] + ['%.1f' % runs[t][name]['p95Ms'] for t in runs]
    row.append('%d / %d' % (max(runs['on-1'][name]['maxTrisK'], runs['on-2'][name]['maxTrisK']), max(runs['off-1'][name]['maxTrisK'], runs['off-2'][name]['maxTrisK'])))
    print('| ' + ' | '.join(row) + ' |')
print('median ms:', ', '.join('%s %s' % (t, '/'.join('%.1f' % r['medianMs'] for r in runs[t].values())) for t in runs))
