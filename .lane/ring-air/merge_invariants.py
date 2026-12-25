# After `git merge` leaves INVARIANTS.md in conflict over the open Ring's rows: keep this lane's text of O20 to O23 and
# G24 to G28, and everyone else's of the rest. Usage: python3 merge_invariants.py path/to/INVARIANTS.md
import re, sys
p = sys.argv[1]
s = open(p).read()
key = lambda l: (re.match(r'\| (O\d+) ', l) or re.match(r'- \*\*(G\d+)\.', l))
MINE = {f'O{n}' for n in range(20, 24)} | {f'G{n}' for n in range(24, 29)}
def one(m):
    ours, theirs = m.group(1).splitlines(True), m.group(2).splitlines(True)
    mine = {key(l).group(1): l for l in ours if key(l)}
    have = {key(l).group(1) for l in theirs if key(l)}
    out = [mine[key(l).group(1)] if key(l) and key(l).group(1) in MINE and key(l).group(1) in mine else l for l in theirs]
    lost = [k for k in mine if k not in have]
    if lost: print('only on this side, put back at the end of the block:', lost)
    return ''.join(out + [mine[k] for k in lost])
s = re.sub(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n', one, s, flags=re.S)
open(p, 'w').write(s)
rows = re.findall(r'^\| (O\d+) ', s, re.M) + re.findall(r'^- \*\*(G\d+)\.', s, re.M)
print(len(rows), 'rows,', 'twice:' if len(rows) != len(set(rows)) else 'none twice', [r for r in set(rows) if rows.count(r) > 1])
