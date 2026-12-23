#!/usr/bin/env python3
# Breaks the core one way at a time and checks that the named test sees it. Four copies of the core work side by side;
# the repository itself is never touched.   mutate.py <file of mutations> [scratch folder]
# A mutation file is Python: MUTATIONS = [(name, file, old, new, "test_program test_name"), ...]; old must occur once.
# old and new may be tuples of as many texts each, for a break in more than one place of the file.
import os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from queue import Queue
here = os.path.dirname(os.path.abspath(__file__))
orbit = os.path.join(here, '..', '..', 'flight', 'orbit')
work = sys.argv[2] if len(sys.argv) > 2 else '/tmp/claude-0/s/259030065648/scratchpad/mut'
scope = {}
exec(open(sys.argv[1]).read(), scope)
muts = scope['MUTATIONS']
N = 4
def same(a, b):
    return os.path.exists(b) and open(a, 'rb').read() == open(b, 'rb').read()
def sync(d):   # only what differs is written, so that a build stays incremental
    want = {'CMakeLists.txt'}
    for sub in ('core', 'test', 'tools'):
        for root, _, names in os.walk(os.path.join(orbit, sub)):
            want |= {os.path.relpath(os.path.join(root, n), orbit) for n in names}
    for f in want:
        if not same(os.path.join(orbit, f), os.path.join(d, f)):
            os.makedirs(os.path.dirname(os.path.join(d, f)) or d, exist_ok=True)
            shutil.copyfile(os.path.join(orbit, f), os.path.join(d, f))
    if not os.path.exists(os.path.join(d, 'build', 'build.ninja')):
        subprocess.check_call(['cmake', '-S', d, '-B', os.path.join(d, 'build'), '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release'], stdout=subprocess.DEVNULL)
free = Queue()
for i in range(N):
    sync(os.path.join(work, str(i)))
    free.put(os.path.join(work, str(i)))
def build(d, target):
    return subprocess.run(['cmake', '--build', os.path.join(d, 'build'), '--target', target, '-j', '1'], capture_output=True, text=True)
def one(m):
    name, path, old, new, test = m
    d = free.get()
    try:
        f = os.path.join(d, path)
        src = open(f).read()
        pairs = list(zip(old, new)) if isinstance(old, tuple) else [(old, new)]
        broken = src
        for a, b in pairs:
            if broken.count(a) != 1:
                return (name, 'BAD', f'the text occurs {broken.count(a)} times')
            broken = broken.replace(a, b)
        open(f, 'w').write(broken)
        prog, _, t = test.partition(' ')
        b = build(d, prog)
        if b.returncode:
            out = (name, 'BAD', 'does not build: ' + (b.stdout + b.stderr)[-400:])
        else:
            r = subprocess.run([os.path.join(d, 'build', prog)] + ([t] if t else []), capture_output=True, text=True, timeout=600)
            fails = [l.strip() for l in r.stdout.splitlines() if 'FAIL' in l]
            out = (name, 'caught' if r.returncode else 'SURVIVED', (fails[0][:230] if fails else r.stdout[-200:]))
        open(f, 'w').write(src)
        return out
    finally:
        free.put(d)
with ThreadPoolExecutor(N) as ex:
    res = list(ex.map(one, muts))
for name, how, why in res:
    print(f'{how:9} {name}\n            {why}')
bad = [r for r in res if r[1] != 'caught']
print(f'{len(res) - len(bad)} of {len(res)} caught')
sys.exit(1 if bad else 0)
