# Elevador provisional por código, 32x48 (2x3 cuadros), solo para la propuesta de lugar.
from PIL import Image
import json,sys,os
W,H=32,48
im=Image.new('RGBA',(W,H),(0,0,0,0)); p=im.load()
def rect(x0,y0,x1,y1,c):
    for y in range(y0,y1+1):
        for x in range(x0,x1+1): p[x,y]=c
OUT=(30,32,44,255); FR=(120,126,148,255); FRL=(170,176,196,255); FRD=(78,82,100,255)
DOOR=(150,158,178,255); DOORL=(190,196,212,255); DOORD=(104,110,130,255)
DISP=(20,18,22,255); LED=(255,170,40,255)
rect(0,0,W-1,H-1,OUT)
rect(1,1,W-2,H-1,FR)
rect(1,1,W-2,1,FRL); rect(1,1,1,H-1,FRL); rect(W-2,1,W-2,H-1,FRD)
# indicador digital
rect(9,3,22,9,OUT); rect(10,4,21,8,DISP)
# "PB" en 3x5
font={'P':["111","101","111","100","100"],'B':["110","101","110","101","110"]}
x=12
for ch in "PB":
    for j,row in enumerate(font[ch]):
        for i,v in enumerate(row):
            if v=='1': p[x+i,4+j]=LED
    x+=4
# hueco de puertas
rect(4,12,27,H-1,OUT)
for x0,x1 in ((5,15),(16,26)):
    rect(x0,13,x1,H-1,DOOR)
    rect(x0,13,x0,H-1,DOORL); rect(x1,13,x1,H-1,DOORD)
rect(15,13,16,H-1,OUT)
# botón de llamada
rect(28,26,30,30,OUT); p[29,28]=LED
im.save(sys.argv[1]+'/ELEVATOR_PRUEBA.png')
im.resize((W*10,H*10),Image.NEAREST).save(sys.argv[2])
json.dump({"id":"ELEVATOR_PRUEBA","name":"Elevador (prueba)","category":"wall","type":"asset","canPlaceOnWalls":True,"canPlaceOnSurfaces":False,"backgroundTiles":0,"width":32,"height":48,"footprintW":2,"footprintH":3},open(sys.argv[1]+'/manifest.json','w'))
