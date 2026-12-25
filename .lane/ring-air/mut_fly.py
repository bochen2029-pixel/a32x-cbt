"""Breaks the page's flying-by-hand part (web/src/ring-fly.js) a dozen ways and says whether its tests notice. Works on a copy
of web/src and web/test, never on the tree, and gives each run a minute: a mutant may make a test run for ever.
Usage: python3 mut_fly.py path/to/flight/orbit"""
import os, shutil, subprocess, sys, tempfile
orbit=os.path.abspath(sys.argv[1]); T=tempfile.mkdtemp(); W=T+'/web/'
shutil.copytree(orbit+'/web/src', W+'src'); shutil.copytree(orbit+'/web/test', W+'test'); shutil.copytree(orbit+'/web/data', W+'data') if os.path.isdir(orbit+'/web/data') else None
env=dict(os.environ, ORBIT_CORE=orbit+'/build-wasm/orbit_core.js')
M=[('the eye by the spin, not the nose','src/ring-fly.js',"const f = floorOf(s, P), ahead = add(scale(f.spin, Math.cos(heading)), scale(f.axis, Math.sin(heading)));","const f = floorOf(s, P), ahead = f.spin;"),
('the eye ahead of the nose','src/ring-fly.js',"scale(dir, -dist * Math.cos(look.el))","scale(dir, dist * Math.cos(look.el))"),
('the eye through the wall','src/ring-fly.js',"side > most) eye =","side > 1e9) eye ="),
('the eye through a terrace','src/ring-fly.js',"if (e.h < step + EYE.floor) eye","if (e.h < EYE.floor) eye"),
('the eye through the floor','src/ring-fly.js',"if (e.h < step + EYE.floor) eye","if (false) eye"),
('the lever left up','src/ring-fly.js',"h.throttle = Math.abs(off) <= SPRING * dt ? MIDDLE : h.throttle + Math.sign(off) * SPRING * dt;",""),
('a real lever pulled back','src/ring-fly.js'," || input.throttleBy === 'lever') return false;",") return false;\n  if (input.throttleBy === 'lever') input.throttleBy = 'keys';"),
('the approach\'s sink undone','src/ring-fly.js',"off === 0 || approach || ","off === 0 || "),
('off the hold at half the drive','src/ring-fly.js',"  hands.throttle = s.throttle;\n","  hands.throttle = 0.5;\n"),
('a crew\'s flight taken for a person\'s','src/ring-fly.js',"if (Math.round(s.auto) !== AUTO.off || s.crashed > 0 || held) return false;","if (s.crashed > 0 || held) return false;"),
('the heading forgotten with the nose up','src/ring-fly.js',"? Math.atan2(b, a) : last;","? Math.atan2(b, a) : 0;"),
('the spin the other way','src/ring-fly.js',"spin: unit(cross(up, axis))","spin: unit(cross(axis, up))"),
]
def run():
    try: r=subprocess.run(['node','--test','test/ring-fly.test.mjs'],cwd=W,capture_output=True,text=True,timeout=60,env=env)
    except subprocess.TimeoutExpired: return ['not ok - ran for ever']
    return [l for l in r.stdout.splitlines() if l.startswith('not ok')]
print('as it is:', run() or 'green')
for name,f,a,b in M:
    s=open(W+f).read(); assert s.count(a)==1,(name,s.count(a))
    open(W+f,'w').write(s.replace(a,b)); bad=run(); open(W+f,'w').write(s)
    print('caught' if bad else 'MISSED', '|', name, '|', '; '.join(x[7:80] for x in bad[:2]), flush=True)
shutil.rmtree(T)
