# Arma copias de los 4 planos con el elevador de prueba y los muebles movidos, por opción.
import json,sys,os,copy
B=sys.argv[1]; OUT=sys.argv[2]
FILES={'PB':'layout.json','1':'layout~agenda.json','HQ':'layout~mando.json','R':'layout~azotea.json'}
WALLROW={'PB':1,'1':1,'HQ':1,'R':4}
OPC={
 'A':{'col':1,'mov':{
   'PB':[('quitar','HOLOCRON_SHELF',1,0)],
   '1':[('mover','FARMACIA_BOTIQUIN',4,0,5,0),('mover','FARMACIA_CRUZ_GRANDE_ON',1,0,3,0),('mover','FARMACIA_VITRINA',1,2,14,2)],
   'HQ':[],
   'R':[('mover','JARDIN_GREENHOUSE',1,5,1,6)]}},
 'B':{'col':3,'mov':{
   'PB':[('quitar','HOLOCRON_SHELF',3,0),('mover','JEDI_GHOST_HOOD',3,2,2,2)],
   '1':[('mover','FARMACIA_BOTIQUIN',4,0,5,0),('mover','FARMACIA_ANAQUEL_LLENO',3,2,14,2)],
   'HQ':[('mover','PROYECTOS_KANBAN',3,0,5,0)],
   'R':[('mover','JARDIN_GREENHOUSE',1,5,1,6)]}},
}
for k,o in OPC.items():
  for piso,f in FILES.items():
    d=json.load(open(os.path.join(B,f),encoding='utf8'))
    for m in o['mov'][piso]:
      its=[i for i in d['furniture'] if i['type']==m[1] and i['col']==m[2] and i['row']==m[3]]
      assert len(its)==1,(k,piso,m,len(its))
      if m[0]=='quitar': d['furniture'].remove(its[0])
      else: its[0]['col'],its[0]['row']=m[4],m[5]
    d['furniture'].append({'uid':'elevador-prueba','type':'ELEVATOR_PRUEBA','col':o['col'],'row':WALLROW[piso]-2})
    os.makedirs(os.path.join(OUT,k),exist_ok=True)
    json.dump(d,open(os.path.join(OUT,k,f),'w',encoding='utf8'))
print('ok')
