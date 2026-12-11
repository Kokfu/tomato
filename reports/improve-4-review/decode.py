import json,sys,os
K=r'C:/Users/kokfu/.codex/worktrees/improve-4/Kuching3D/docs/realism/improve-4/keys'
S=r'C:/Users/kokfu/AppData/Local/Temp/claude/s/776745505859/scratchpad/review4'
out={}
for disp in sys.argv[1:]:
    sc=json.load(open(os.path.join(S,f'scores-{disp}.json')))
    key=json.load(open(os.path.join(K,f'baseline-{disp}.json')))
    for sh,v in sc.items():
        k=key[sh]; hi='A' if k['A']=='on' else 'B'; lo='B' if hi=='A' else 'A'
        out.setdefault(k['view'],{})[disp]=(v[hi],v[lo],v.get('weakest',''))
for view in sorted(out):
    r=out[view]; cells=[]
    for d in sys.argv[1:]:
        h,l,w=r.get(d,('-','-',''))
        cells.append(f"{d} H {h} L {l}")
    print(view.ljust(26),' | '.join(cells),' |',' / '.join(r[d][2] for d in sys.argv[1:] if d in r))
