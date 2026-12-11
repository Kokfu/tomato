import json,os
S=r'C:/Users/kokfu/AppData/Local/Temp/claude/s/776745505859/scratchpad/review4b'
K=r'C:/Users/kokfu/.codex/worktrees/improve-4/Kuching3D/docs/realism/improve-4/keys-2'
sc=json.load(open(f'{S}/scores.json',encoding='utf-8'))
for name,v in sorted(sc.items()):
    disp,sheet=name.split('/')
    key={e['sheet']:e for e in json.load(open(f'{K}/{disp}.json'))}[sheet+'.jpg']
    a,b=key['A']['arm'],key['B']['arm']
    p=v['prefer']; win={'A':a,'B':b}.get(p,'tie')
    print(f"{name}: {a} {v['A']} vs {b} {v['B']} -> prefers {win} | still: {v.get('stillBroken','')}")
