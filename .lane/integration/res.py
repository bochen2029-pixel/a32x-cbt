# res.py <file> <order per conflict, e.g. BA,AB>: keep both sides of each conflict, A ours and B theirs, in the order given; or A or B alone
import sys,re
p,orders=sys.argv[1],sys.argv[2].split(',')
s=open(p).read(); i=0
def f(m):
    global i
    a,b=m.group(1),m.group(2); o=orders[min(i,len(orders)-1)]; i+=1
    return ''.join({'A':a,'B':b}[c] for c in o)
s=re.sub(r"<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n",f,s,flags=re.S)
assert '<<<<<<<' not in s and '>>>>>>>' not in s
open(p,'w').write(s); print(p,i,'conflicts')
