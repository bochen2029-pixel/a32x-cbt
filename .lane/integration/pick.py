# pick.py <run> <out> name name ...: before beside after, big, for the chosen moments
import sys
from PIL import Image
S='/tmp/claude-0/s/508311917994/scratchpad/looks/'+sys.argv[1]+'/'
B='/home/user/a32x-cbt/flight/orbit/build/moments/baseline/'
names=sys.argv[3:]
W,H=800,450
im=Image.new('RGB',(2*W+8,len(names)*(H+8)),(11,14,19))
for i,n in enumerate(names):
    im.paste(Image.open(B+n+'.png').convert('RGB'),(0,i*(H+8)))
    im.paste(Image.open(S+n+'.png').convert('RGB'),(W+8,i*(H+8)))
im.save(S+sys.argv[2])
