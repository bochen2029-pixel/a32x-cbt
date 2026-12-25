W, A, C, K = 'core/ring_wind.cpp', 'core/ring_air.cpp', 'core/orbit_core.cpp', 'core/deck.cpp'
T, I = 'test_ring_air ', 'test_invariants '
MUTATIONS = [
 ('an eddy that makes air', W, 'm.eh = e.z;', 'm.eh = 1.3 * e.z;', T + 'the_wind_is_a_flow'),
 ('the breeze not a stream function', W, 'across -= b.a * cc * std::cos(p);', 'across -= 1.2 * b.a * cc * std::cos(p);', T + 'the_wind_is_a_flow'),
 ('the round floor laid flat', W, 'const double round = R / (R - h);', 'const double round = 1;', T + 'the_wind_is_a_flow'),
 ('a wind through the walls', W, 'const double y = m.kc * (c + WIDE / 2)', 'const double y = m.kc * (c + WIDE / 2) + 0.1', T + 'the_wind_is_a_flow'),
 ('a seam once round', W, 'const double p = m.n * th - ', 'const double p = (m.n + 0.01) * th - ', T + 'the_wind_is_a_flow'),
 ('twice the breeze', W, 'day.breeze = d.sign() * d.in(2.0, 3.5);', 'day.breeze = d.sign() * d.in(4.0, 7.0);', T + 'the_wind_is_gentle'),
 ('always the same way round', W, 'day.breeze = d.sign() * d.in(2.0, 3.5);', 'day.breeze = d.in(2.0, 3.5);', T + 'the_wind_is_gentle'),
 ('gusts twice as strong', W, 'const double GUST = 0.5', 'const double GUST = 1.0', T + 'the_wind_is_gentle'),
 ('no less near the floor', W, 'grow = std::log(h / ROUGH + 1) / std::log(H10 / ROUGH + 1)', 'grow = 1', T + 'the_wind_is_gentle'),
 ('a wind too strong clamped, not refused', W, 'if (!(strength >= 0 && strength <= OC_RING_WIND_MAX)) return;', 'if (!(strength >= 0)) return; strength = std::fmin(strength, OC_RING_WIND_MAX);', T + 'hash_covers_the_ring_air'),
 ('the strength not in the hash', A, 's.ringAir.suckOff, s.ringAir.wind, (double)', 's.ringAir.suckOff, 0, (double)', T + 'hash_covers_the_ring_air'),
 ('the seed not in the hash', A, '(double)s.ringAir.windSeed};', '0};', T + 'hash_covers_the_ring_air'),
 ('the wind kept through a reset', C, ('const int world = g.ringAir.open;', '    ringAirReset(g);'), ('const int world = g.ringAir.open; const RingAirState kept = g.ringAir;', '    g.ringAir = kept;'), T + 'hash_covers_the_ring_air'),
 ('the wind the wrong way round', A, 'return cross(ring.axis, out) * w.x + ring.axis * w.y - out * w.z;', 'return cross(ring.axis, out) * -w.x + ring.axis * w.y - out * w.z;', T + 'the_wind_pushes_by_the_speed_through_it'),
 ('the wind a step late', A, 'std::atan2(dot(out, x), dot(out, cross(x, ring.axis))), p.y, p.h, t);\n    return', 'std::atan2(dot(out, x), dot(out, cross(x, ring.axis))), p.y, p.h, t - OC_DT);\n    return', T + 'the_wind_pushes_by_the_speed_through_it'),
 ('the readout of the wind from another place', A, 'dot(lat, cross(x, ring.axis))), p.y, p.h, t);\n        out[', 'dot(lat, cross(x, ring.axis))), -p.y, p.h, t);\n        out[', T + 'the_wind_pushes_by_the_speed_through_it'),
 ('a wind of no strength felt', A, 'if (s.ringAir.wind > 0) *vAir = *vAir + ringWind(s, t, r);', '*vAir = *vAir + ring.axis * (1e-9 * s.ringAir.windSeed);', T + 'no_wind_over_the_floor_changes_nothing'),
 ('the crew blind to the wind', K, 'const V3 wind = ringWind(s, t, s.r);', 'const V3 wind{0, 0, 0};', T + 'the_crew_and_the_hold_in_the_wind'),
 ('the ledger\'s wind another\'s', C, 'if (!ringAirAt(s, t, r, a, &moves)) return false;', 'if (!ringAirAt(s, t, r, a, &moves)) return false; if (s.ringAir.wind > 0) moves = moves + ring.axis * 0.01;', I + 'open_ring_ledger'),
]
