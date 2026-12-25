# inv.py <lane>: settles INVARIANTS.md in a merge under way. Ours stays; each row or gap the lane changed or added since we last
# had it takes the place of ours of the same words (its number ours), or goes in behind the lane's nearest, under a free number.
import re, subprocess, sys
from difflib import SequenceMatcher
lane = sys.argv[1]; F = 'flight/orbit/INVARIANTS.md'
git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True).stdout
base, theirs, ours = git('show', git('merge-base', 'HEAD', f'origin/lane/{lane}').strip() + ':' + F), git('show', f'origin/lane/{lane}:' + F), git('show', 'HEAD:' + F)
ROW, GAP = re.compile(r'^\| ([A-Z]+\d+[a-z]?) \| '), re.compile(r'^- \*\*([A-Z]+\d+[a-z]?)\.\*\* ')
def items(t):
    out, cur = [], None
    for l in t.splitlines(True):
        m = ROW.match(l) or GAP.match(l)
        if m: cur = [m.group(1), l]; out.append(cur); row = bool(ROW.match(l)); cur.append(row)
        elif cur and not cur[2] and l.startswith('  ') and l.strip(): cur[1] += l
        else: cur = None; out.append([None, l, False])
    return out
def words(i):
    t = i[1]; m = re.search(r'\*\*(.*?)\*\*', t[len(i[0]) + 4:] if i[2] else ''); return (m.group(1) if m else re.sub(r'\s+', ' ', t[len(i[0]) + 8:]))[:110]
B, T, O = ([i for i in items(x)] for x in (base, theirs, ours))
like = lambda a, b: SequenceMatcher(None, words(a), words(b), autojunk=False).ratio()
named = lambda L: [i for i in L if i[0]]
# what ours ever said, in any commit: a lane that last merged an hour ago still carries the others' older words
bt = {i[1] for i in named(B)}; ot = {i[1] for i in named(O)}
for c in git('log', '--format=%H', 'HEAD', '--', F).split(): bt |= {i[1] for i in named(items(git('show', c + ':' + F)))}
def twin(i, L):
    c = [(like(i, k) + (0.15 if k[0] == i[0] else 0), k) for k in named(L) if k[2] == i[2] and not (k[0] != i[0] and any(t[0] == k[0] and t[2] == k[2] and like(t, k) > 0.8 for t in named(T)))]
    s, k = max(c, key=lambda x: x[0], default=(0, None)); return k if s > 0.62 else None
num, todo, last = {}, [], None
for i in named(T):   # which of ours each of the lane's is
    k = twin(i, O)
    if k: num[i[0], i[2]] = k[0]
taken = {i[0] for i in named(O)}
def free(p):
    n = 34 if p == 'O' else 1
    while f'{p}{n}' in taken: n += 1
    taken.add(f'{p}{n}'); return f'{p}{n}'
prev = None
for i in named(T):
    k = twin(i, O)
    if i[1] in bt or i[1] in ot: prev = k or prev; continue     # as we last had it
    if k: todo.append(('for', k, i)); prev = k
    else:
        n = i[0] if i[0] not in taken else free(re.match('[A-Z]+', i[0]).group()); taken.add(n); num[i[0], i[2]] = n; todo.append(('new after', prev, i)); 
ids = {a: b for (a, _), b in num.items() if a != b}
def renumber(t): return re.sub(r'\b([A-Z]+\d+[a-z]?)\b', lambda m: ids.get(m.group(1), m.group(1)), t)
for how, k, i in todo:
    new = [num[i[0], i[2]], renumber(i[1]), i[2]]
    if how == 'for': at = next(j for j, x in enumerate(O) if x is k); O[at] = new; print(f'  {i[0]} -> {new[0]}: {words(new)[:90]}')
    else: at = next((j for j, x in enumerate(O) if x is k), len(O) - 1); O.insert(at + 1, new); print(f'  new {i[0]} as {new[0]}, after {k and k[0]}: {words(new)[:90]}')
    for j in range(len(todo)):
        if todo[j][1] is k: todo[j] = (todo[j][0], new, todo[j][2])
for i in named(B):   # what the lane took out
    if not twin(i, T) and (k := twin(i, O)) and k[1] == i[1]: O.remove(k); print(f'  out: {k[0]}: {words(k)[:90]}')
text = lambda L: [i[1] for i in L if not i[0] and i[1].strip()]
for l in [l for l in text(T) if l not in text(B) and l not in text(O)]: print('  ! words of the lane\'s outside a row or gap, not taken:', l.strip()[:140])
open(F, 'w').write(''.join(i[1] for i in O))
n = [i[0] for i in named(O)]; d = {x for x in n if n.count(x) > 1}
print('  numbers used twice:', sorted(d)) if d else None
