D, K, A, C = 'core/dock.cpp', 'core/deck.cpp', 'core/ring_air.cpp', 'core/orbit_core.cpp'
T = 'test_ring_air '
MUTATIONS = [
 ('the way first, the height after', K, 'heightFirst(s, o, forceFor(o, f, sdd, hdd, cdd, pull(s.r) - pull(f.c)), nose, up)', 'forceFor(o, f, sdd, hdd, cdd, pull(s.r) - pull(f.c))', T + 'the_hold_keeps_its_height_every_way'),
 ('the kept speed running on', K, 'if (far > HOLD_LEAD && ', 'if (false && ', T + 'the_hold_keeps_its_height_every_way'),
 ('the nose turned at once on lifting off', K, 'k.spot && k.phase == OC_DECK_PH_LIFT ? k.heading : ', '', T + 'off_from_beside_a_terrace'),
 ('the nose turned under the terraces\' tops', K, '(o.h > OC_TERRACES * OC_TERRACE_TALL_M + 1 || std::fabs(o.c) < OC_RING_LAND_M - 60)', 'true', T + 'off_from_beside_a_terrace'),
 ('no clamp on the spot across', K, 'k.spotC = clampd(o.c, -(OC_RING_LAND_M - 20), OC_RING_LAND_M - 20);', 'k.spotC = o.c;', T + 'off_from_beside_a_terrace'),
 ('no wall under the hold', K, 'if (c > wall - CONE_CLEAR && c < W2 + CONE_CLEAR && o.h > R - OC_RING_RIM_M) return R - OC_RING_RIM_M;', '', T + 'from_high_over_the_floor'),
 ('down at 2 m/s from a kilometre', K, 'const double down = ringOpen(s) ? clampd(K_DESCENT * (o.h - H_CONTACT) + V_TOUCH, V_TOUCH, V_CLIMB) : descentRate(o.h);', 'const double down = descentRate(o.h);', T + 'from_high_over_the_floor'),
 ('a floor out past the walls', K, '(ringOpen(s) && c < OC_RING_LAND_M)', '(ringOpen(s) && c < OC_RING_LAND_M + 100)', T + 'the_floor_ends_at_the_terraces'),
 ('the open contact awake outside the walls', K, '(ringOpen(s) && std::fabs(o.c) < W2)', 'ringOpen(s)', T + 'beside_the_walls_the_worlds_are_one'),
 ('the wall\'s top all the way out', K, 'if (c >= W2) return R - OC_RING_ROOF_M;', 'if (c >= W2) return R - OC_RING_RIM_M;', T + 'beside_the_walls_the_worlds_are_one'),
 ('thin walls all round', D, 'if (side < 0 && ay > OC_RING_LAND_M - r) {', 'if (false) {', T + 'the_open_band_stands_where_it_is_drawn'),
 ('a terrace low', D, 'top = k < OC_TERRACES ? OC_RING_FLOOR_M - (k + 1) * OC_TERRACE_TALL_M : OC_RING_RIM_M;', 'top = k < OC_TERRACES ? OC_RING_FLOOR_M - k * OC_TERRACE_TALL_M : OC_RING_RIM_M;', T + 'the_open_band_stands_where_it_is_drawn'),
 ('the thick walls through the deck\'s sector', D, 'const double open = in > 0 ? rho * std::sin(std::fmin(in, PI / 2)) : 0;', 'const double open = 0 * in;', T + 'the_open_band_stands_where_it_is_drawn'),
 ('no floor in the sweep', D, 'if (!what && plunging && ', 'if (false && ', T + 'nothing_flies_through_the_floor'),
 ('legs that throw it back at 7 km/s', K, 'if (ringOpen(s) && dot(vp, up) < -LEG_FOLDS) continue;', '', T + 'nothing_flies_through_the_floor'),
 ('a refusal without a reason', A, 'out[OC_RA_REFUSED] = s.ringAir.refused;', '', T + 'the_walls_stay_under_a_craft'),
 ('the law\'s inversion damping against the stars', C, 's.w - L.airTurn) : V3{0, 0, 0};', 's.w) : V3{0, 0, 0};', T + 'the_wings_ride_the_skin'),
 # this one shows only under the thrust-vectoring lane's aerodynamics (a craft tail first swaps its ends): run it once that is merged
 ('the hold faster than it can keep its attitude', K, 'if (asked > most) { ws =', 'if (false) { ws =', T + 'the_hold_keeps_its_height_every_way'),
 ('no boom in the Ring\'s air at all', 'core/boom.cpp', 'const double RHO_LEAST = 1e-7;', 'const double RHO_LEAST = 2;', T + 'the_skin_is_no_sound_barrier'),
 ('the hold leaning low down as it does high up', 'core/deck.cpp', '    y *= fits;\n    if (x < 0) x *= fits;\n', '', T + 'the_hold_low_down_keeps_its_tail_up'),
]
