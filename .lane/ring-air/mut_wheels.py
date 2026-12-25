C, K = 'core/orbit_core.cpp', 'core/deck.cpp'
T = 'test_ring_air '
MUTATIONS = [
 ('the plain hold still held among the stars on the floor', C, 'L.wheels = L.inRing && s.deck.onDeck ? 1 : 0;', 'L.wheels = 0;', T + 'on_its_wheels'),
 ('a weathercock on the wheels', C, '(wheels ? 0 : 1.0 * L.beta)', '(s.onGround ? 0 : 1.0 * L.beta)', T + 'on_its_wheels'),
 ('a bank kept on the wheels', C, 's.phiT = wheels ? 0 : clampd(', 's.phiT = s.onGround ? 0 : clampd(', T + 'on_its_wheels'),
 ('a nose wheel that does not turn', K, 'ringOpen(s) && s.autoMode == OC_AUTO_OFF ? rotateAbout(fwd, up, -s.steer) : fwd;', 'false ? rotateAbout(fwd, up, -s.steer) : fwd;', T + 'on_its_wheels'),
 ('a nose wheel turning the wrong way', K, 'rotateAbout(fwd, up, -s.steer) : fwd;', 'rotateAbout(fwd, up, s.steer) : fwd;', T + 'on_its_wheels'),
 ('a roll in judged a drift', K, 'if (!ringOpen(s)) return std::hypot(o.us, o.u.y);', 'return std::hypot(o.us, o.u.y);', T + 'once_round_on_the_wings'),
 ('a drift across the wheels not judged', K, 'return n > 1e-6 ? std::fabs(dot(o.u, cross(o.out, flat * (1 / n)))) : std::hypot(o.us, o.u.y);', 'return 0 * n;', T + 'what_a_touchdown_takes'),
 ('a roll in the roofed Ring', K, 'if (!ringOpen(s)) return std::hypot(o.us, o.u.y);', '', T + 'what_a_touchdown_takes'),
 ('nose up judged a tilt', K, 'if (ringOpen(s) && std::hypot(o.us, o.u.y) > ROLL_IN) tilt = ', 'if (false) tilt = ', T + 'once_round_on_the_wings'),
 ('a bank not judged', K, 'tilt = std::fabs(std::asin(clampd(dot(fromRing(f, o.out), rot(s.q, {0, 1, 0})), -1, 1)));', 'tilt = 0;', T + 'what_a_touchdown_takes'),
]
