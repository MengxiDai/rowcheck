from PIL import Image,ImageDraw
im=Image.new('RGBA',(256,256))
d=ImageDraw.Draw(im)
d.rounded_rectangle((0,0,255,255),76,'#0b907b')
for y,x in [(75,173),(120,113),(165,83)]:d.line([(53,y),(x,y)],fill='white',width=20)
d.line([(113,158),(143,188),(211,90)],fill='#c1f67b',width=22,joint='curve')
im.save('assets/rowcheck.ico',sizes=[(n,n) for n in (16,24,32,48,64,128,256)])
