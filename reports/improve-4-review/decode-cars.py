import json
S=r'C:/Users/kokfu/AppData/Local/Temp/claude/s/776745505859/scratchpad/review4c'
K=r'C:/New Project Kuching/.round4-cars/docs/realism/improve-4/keys-3'
tally={'on':0,'off':0,'tie':0}; rows=[]
for d in ['desktop','phone']:
    sc=json.load(open(f'{S}/scores-{d}.json',encoding='utf-8'))
    for name,v in sorted(sc.items()):
        disp,sheet=name.split('/')
        k={e['sheet']:e for e in json.load(open(f'{K}/{disp}.json'))}[sheet+'.jpg']
        on='A' if k['A']['carfix']==1 else 'B'; off='B' if on=='A' else 'A'
        p=v['prefer']; w='on' if p==on else ('off' if p==off else 'tie'); tally[w]+=1
        rows.append((k['camera'],disp,v[on],v[off],w,v.get('difference','')))
for r in sorted(rows): print(f"{r[0]:22} {r[1]:13} new {r[2]} old {r[3]} -> {r[4]:4} | {r[5][:110]}")
print(tally)
