import json,os,sys,glob
dirs=glob.glob('C:/dev/personal/pixel-agents-wt/elevador/features/*/assets/furniture')+['C:/dev/personal/pixel-agents-wt/elevador/webview-ui/public/assets/furniture','C:/dev/personal/pixel-agents/arte/privado/assets/furniture']
fp={}
for d in dirs:
  for m in glob.glob(d+'/*/manifest.json'):
    j=json.load(open(m,encoding='utf8'))
    def walk(x,base):
      if isinstance(x,dict):
        if 'id' in x and 'footprintW' in x: fp[x['id']]=(x['footprintW'],x['footprintH'],x.get('canPlaceOnWalls',base.get('canPlaceOnWalls',False)),x.get('backgroundTiles',base.get('backgroundTiles',0)))
        nb={**base,**{k:v for k,v in x.items() if k in('canPlaceOnWalls','backgroundTiles','footprintW','footprintH')}}
        for k,v in x.items():
          if isinstance(v,(dict,list)): walk(v,nb)
        # members without id but under group
      elif isinstance(x,list):
        for v in x: walk(v,base)
    walk(j,{})
    # group members: id may appear as "id" deeper; fallback
    if j.get('id') not in fp and 'footprintW' in j: fp[j['id']]=(j['footprintW'],j['footprintH'],j.get('canPlaceOnWalls',False),j.get('backgroundTiles',0))
f=sys.argv[1]; d=json.load(open(f,encoding='utf8'))
C,R=d['cols'],d['rows']; t=d['tiles']
g=[['#' if t[r*C+c]==0 else (' ' if t[r*C+c]==255 else '.') for c in range(C)] for r in range(R)]
miss=set()
for it in d['furniture']:
  ty=it['type']; w,h,wall,bg=fp.get(ty,(None,None,False,0))
  if w is None:
    # try prefix
    cand=[k for k in fp if ty.startswith(k)]
    if cand: w,h,wall,bg=fp[max(cand,key=len)]
    else: miss.add(ty); w,h,wall,bg=1,1,False,0
  ch='w' if wall else 'F'
  for r in range(it['row'],it['row']+h):
    for c in range(it['col'],it['col']+w):
      if 0<=r<R and 0<=c<C:
        g[r][c]= ch if g[r][c] in '.#' and (ch=='F' or g[r][c]=='#') else ('*' if g[r][c] not in ' ' else g[r][c])
print(f, C,'x',R)
print('    '+''.join(str(c//10) for c in range(C)))
print('    '+''.join(str(c%10) for c in range(C)))
for r in range(R): print('%3d '%r+''.join(g[r]))
if miss: print('sin manifiesto:',sorted(miss)[:20])
print('--- muebles en las 3 primeras filas de cuarto, cols 0-14')
top=min(r for r in range(R) if any(t[r*C+c]==0 for c in range(C)))
for it in sorted(d['furniture'],key=lambda i:(i['row'],i['col'])):
  if it['col']<=14 and it['row']<=top+3: print(' ',it['type'],'col',it['col'],'row',it['row'],fp.get(it['type']))
