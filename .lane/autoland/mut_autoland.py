# Ways the autoland could be broken, each with the test that must see it. Run from anywhere:
#   python3 .lane/ring-air/mutate.py .lane/autoland/mut_autoland.py <a scratch folder>
# The runner works on copies; a mutation's old text must stand in its file exactly once.
A, P, K, F, R, S = 'core/autoland.cpp', 'core/deck_plan.cpp', 'core/deck.cpp', 'core/fd.cpp', 'core/ring_air.cpp', 'core/scene.cpp'
T, C = 'test_autoland ', 'test_scene '
MUTATIONS = [
 # refused, reserve
 ('refused, the craft taken from whoever flew it', A, 'if (no) { s.autoMode = was; return; }   // refused', 'if (no) { s.autoMode = OC_AUTO_OFF; return; }   // refused', T + 'refused_changes_nothing'),
 ('refused, but the crew\'s memory touched', A, '    k.refused = no;\n    if (no) { s.autoMode = was; return; }   // refused', '    k.refused = no;\n    s.deck.v1 += 1e-9;\n    if (no) { s.autoMode = was; return; }   // refused', T + 'refused_changes_nothing'),
 ('taken with the roof on', A, 'int no = ringOpen(s) ? landingBarred(s) : OC_AL_NO_ROOFED;', 'int no = landingBarred(s);', T + 'refused_changes_nothing'),
 ('the reserve not asked again with the plan made', A, 'if (got > 0 && s.prop - propFor(', 'if (got > 1 && s.prop - propFor(', T + 'keeps_the_reserve'),
 ('the descent left out of the reckoning', A, 'Left L{down, pull * down};', 'Left L{down, 0};', T + 'keeps_the_reserve'),
 # the path
 ('no Coriolis for the sink', A, 'psid * psid - 2 * SLOPE * u * psid) /', 'psid * psid) /', T + 'the_schedule_holds_the_lean'),
 ('the lean eased off in three seconds', A, 'AIRLINER{13 * D2R, 15 * D2R, 8,', 'AIRLINER{13 * D2R, 15 * D2R, 3,', T + 'the_schedule_holds_the_lean'),
 ('the path a tenth steeper than the header says', A, 'const double SLOPE = std::tan(GLIDE);', 'const double SLOPE = 1.1 * std::tan(GLIDE);', T + 'the_schedule_holds_the_lean'),
 # the plan
 ('the plan blind to where the turning frame goes', P, 'transitionRamped(A, dts[k], Phi, G0, G1);', 'transitionRamped(A, dts[k] * 1.0005, Phi, G0, G1);', T + 'the_ramped_plan_is_the_motion'),
 ('the plan\'s jerk half as much again', P, '(tn[k] >= sp.softFrom - 1e-9 ? sp.softJerk : sp.jerk) * dts[k]', '(tn[k] >= sp.softFrom - 1e-9 ? sp.softJerk : 1.5 * sp.jerk) * dts[k]', T + 'the_ramped_plan_is_the_motion'),
 ('the push turned as fast as it likes', A, 'sp.turn = M.turn;', 'sp.turn = 10 * M.turn;', T + 'the_ramped_plan_is_the_motion'),
 ('the plan\'s end 12 m high', A, 'sp.rN = fix.at;', 'sp.rN = fix.at + fix.up * 12;', T + 'tracks_the_path'),
 ('the spokes\' plane flown in', A, 'sp.side = k.side;', 'sp.side = 0;', T + 'from_all_over_the_wheel'),
 # the touch, the pad
 ('the legs met at half a metre a second', A, '50, 2.0, A_DESCENT, 0.25, 0.5, 1.4}', '50, 2.0, A_DESCENT, 0.5, 0.5, 1.4}', T + 'lands_on_each_pad'),
 ('the nearest pad, whatever was asked for', A, 'n.pad = k.chosen ? k.chosen - 1 : nearestPad(o);', 'n.pad = nearestPad(o);', T + 'lands_on_each_pad'),
 ('a change of pad too late to fly kept', A, '            else k = was;\n', '', T + 'a_pad_by_choice'),
 ('the pad\'s place among the stars forgotten', A, 'k.planEnd += (was.pad - pad) *', 'k.planEnd += 0 * (was.pad - pad) *', T + 'a_pad_by_choice'),
 # the air
 ('air five metres higher', R, 'const bool in = h < OC_AIR_TOP_M &&', 'const bool in = h < OC_AIR_TOP_M + 5 &&', T + 'the_air_comes_at_fifty_metres'),
 # comfort
 ('the feedback let jump', A, 'k.fb[i] += clampd(fbWant[i] - k.fb[i], -M.fbJerk[i] * OC_DT, jerk * OC_DT);', 'k.fb[i] = fbWant[i]; (void)jerk;', T + 'comfort'),
 ('the cabin turned at fifteen degrees a second', A, '24, 5 * D2R, 3 * D2R,', '24, 15 * D2R, 9 * D2R,', T + 'comfort'),
 ('the push ten degrees off the seats', A, 'const double SEAT = 2 * D2R;', 'const double SEAT = 10 * D2R;', T + 'comfort'),
 ('the wings leaned for a push the small thrusters could give', A, 'give(s, L, lessAir(s, all, rate), ahead * c', 'give(s, L, lessAir(s, all + f.y * 0.4, rate), ahead * c', T + 'comfort'),
 # state
 ('a memory kept outside the state', A, ': std::fmax(0.0, k.tau - OC_DT);', ': std::fmax(0.0, k.tau - OC_DT - 1e-9 * ([] { static long n = 0; return ++n % 7; })());', T + 'replays_bit_for_bit'),
 ('a field left out of the hash', A, 'k.planEnd, k.planNext, k.quiet,', 'k.planEnd, k.planNext, 0.0,', T + 'hash_covers_the_autoland'),
 # off the path
 ('blind to being off the line', A, 'std::fabs(e.side) > side ? OC_AL_WO_LINE', 'false ? OC_AL_WO_LINE', T + 'waves_off_and_lands'),
 ('the wave-off to a hover in the air', A, 'const double WAVE_H = 60; ', 'const double WAVE_H = 45; ', T + 'waves_off_and_lands'),
 ('comfort kept all the way to the floor', A, 'return need > 0.5 * EASE_PULL[1] ?', 'return need > 1e9 ?', T + 'waves_off_and_lands'),
 ('taken up as if it were on the path', A, 'k.off[i] = at[i] - w.at[i];', 'k.off[i] = 0;', T + 'joined_part_way'),
 # from anywhere
 ('planned from beside the port', A, 'if (planFromHere(o)) beginCapture(s, t);', 'beginCapture(s, t);', T + 'from_anywhere'),
 ('the push\'s changes for nothing', A, 'const double SMOOTH = 0.6; ', 'const double SMOOTH = 0.0; ', T + 'from_all_over_the_wheel'),
 ('less time to turn at each go', A, 'if (again >= 0) quiet = std::fmax(quiet, k.quiet);', '', T + 'from_all_over_the_wheel'),
 ('a push left at the coast\'s ends', P, 'tn[k] >= sp.coastFrom - 1e-9 && tn[k] <= sp.coastTo + 1e-9)', 'tn[k] > sp.coastFrom + 1e-9 && tn[k] < sp.coastTo - 1e-9)', T + 'from_all_over_the_wheel'),
 ('the spoke that is coming not looked for', A, 'planFromHere(o) ? swept(o) :', 'planFromHere(o) ? false :', T + 'from_all_over_the_wheel'),
 ('a plan not looked at before it is flown', A, 'const bool flyable = turnable(s, k.plan) && planClear(s, k.plan);', 'const bool flyable = turnable(s, k.plan);', T + 'looked_at_before_it_is_flown'),
 ('the way to the hold point not looked at', A, 'if (!roomAt(s, p, room)) return false;', '', T + 'looked_at_before_it_is_flown'),
 ('the crew blind to the wind', K, 'const V3 wind = ringWind(s, t, s.r);', 'const V3 wind{0, 0, 0};', T + 'lands_in_a_wind'),
 ('flown on with the roof put back', A, 'if (!ringOpen(s)) {   // the roof put back on', 'if (false) {   // the roof put back on', T + 'a_roof_put_back_ends_it'),
 # what it says, and a person flying by it
 ('five seconds more than it takes', A, 'L.time += settle;', 'L.time += settle + 5;', T + 'what_it_says_comes_true'),
 ('no sink in the cues', A, 'q->rate[1] = SLOPE * (so > 0 ? -p.u : 0) + over;', 'q->rate[1] = over;', T + 'flown_by_hand_on_the_cues'),
 ('the hold no faster down from high up', K, 'down = ringOpen(s) ?', 'down = false ?', T + 'flown_by_hand_on_the_cues'),
 ('the director\'s capture not flown on', F, 'from == OC_AUTO_AUTOLAND ? s.autoland : AutolandState{};', 'AutolandState{};', T + 'the_director_flies_the_capture_on'),
 # with everything wrong
 ('no feedback along the deck', A, 'fb[0] = K_HV_H * (K_HP_H * (w.at[0] - s) + (w.rate[0] - o.sd));', 'fb[0] = 0;', T + 'monte_carlo_development'),
 # the start point at the fix
 ('the start point at the fix with the roof on', S, '    g.ringAir.open = OC_WORLD_OPEN;\n', '', C + 'each_is_where_it_says'),
 ('at the fix, the hands holding the gear up', S, 'handsAt(0.5, 1, 0);\n    return autolandAtFix', 'handsAt(0.5, 0, 0);\n    return autolandAtFix', C + 'each_is_where_it_says'),
 ('at the fix with the cabin still', A, '    s.w = irot(s.q, f.y * o.psid);\n', '    s.w = {0, 0, 0};\n', C + 'starts_in_balance'),
]
# the way out, and the carrier's way in
MUTATIONS += [
 ('the way out with the mirror forgotten in its climb', A, 'w.rate[1] = -way * SLOPE * p.u;', 'w.rate[1] = -SLOPE * p.u;', T + 'departs_from_each_pad'),
 ('the way out\'s push let sag', A, 'sp.leastFrom = 0; sp.leastTo = OUT_KEEP;', 'sp.leastFrom = 0; sp.leastTo = -1;', T + 'departs_from_each_pad'),
 ('the drive lit at once under a craft on its legs', A, 'k.fb[1] = -OUT_SOFT; return;', 'k.fb[1] = 3; return;', T + 'departs_from_each_pad'),
 ('the deck taking a craft that is leaving for one that has landed', K, ' && !(s.autoMode == OC_AUTO_AUTOLAND && s.autoland.out)', '', T + 'departs_from_each_pad'),
 ('leaving with its nose the wrong way round', A, 'if (o.h > OUT_ALONG && std::fabs(left) < OUT_TRUE)', 'if (o.h > OUT_ALONG)', T + 'departs_however_it_stands'),
 ('leaving the roofed Ring', A, 'if (!ringOpen(s)) no = OC_AL_NO_ROOFED;\n    else if (s.dock.held == 1)', 'if (s.dock.held == 1)', T + 'refused_to_leave_changes_nothing'),
 ('leaving with too little to get home on', A, 'leftOf(n, t, o.h).dv) < OC_AL_HOME_KG)', 'leftOf(n, t, o.h).dv) < -1e9)', T + 'refused_to_leave_changes_nothing'),
 ('a memory of the way out kept outside the state', A, 'k.out ? std::fmin(pathTime(), k.tau + OC_DT)', 'k.out ? std::fmin(pathTime(), k.tau + OC_DT + 1e-10 * ([] { static long n = 0; return ++n % 5; })())', T + 'the_way_out_replays'),
 ('the way out with no feedback across', A, 'hold(w, o, arcTo(o, k.from), fb);', 'hold(w, o, arcTo(o, k.from), fb); fb[2] = 0;', T + 'departs_with_everything_wrong'),
 ('the carrier flown as the airliner', A, 'return which == OC_AL_CARRIER ? CARRIER : AIRLINER;', 'return which == OC_AL_CARRIER ? AIRLINER : AIRLINER;', T + 'onto_a_carrier'),
 ('the manner changed on the way', A, 'const bool flying = oc::g.autoMode == OC_AUTO_AUTOLAND && k.phase != OC_AL_PH_TRANSFER;', 'const bool flying = false;', T + 'onto_a_carrier'),
 ('a person given the carrier\'s cues', A, 'const int how = flying ? k.manner : (int)OC_AL_AIRLINER;', 'const int how = k.manner;', T + 'onto_a_carrier'),
 ('the carrier\'s feedback gone along the deck', A, 'fb[0] = K_HV_H * (K_HP_H * (w.at[0] - s) + (w.rate[0] - o.sd));', 'fb[0] = 0;', T + 'onto_a_carrier_with_everything_wrong'),
 # called in the middle of something
 ('called out of hand, and not steadied first', A, '    k.wild = wild(s, f, o);\n}', '    k.wild = 0;\n}', T + 'called_in_the_middle_of_something'),
 ('a landing joined without flying it ahead', A, '(int)OC_AL_NO_RESERVE : 0) : landsFrom(s, n);', '(int)OC_AL_NO_RESERVE : 0) : 0;', T + 'called_in_the_middle_of_something'),
 ('refused before the guard has brought the craft to order', A, 'const bool later = ringGuardHolds(s);', 'const bool later = false;', T + 'called_in_the_middle_of_something'),
 ('the drive let go while the craft is far over', A, 'if (dot(rot(s.q, {0, 0, -1}), rot(jet.attitude, {0, 0, -1})) < std::cos(OVER)', 'if (false && dot(rot(s.q, {0, 0, -1}), rot(jet.attitude, {0, 0, -1})) < std::cos(OVER)', T + 'called_in_the_middle_of_something'),
 ('the swivel set for a nose that is still to come round', A, 'nose = noseFor(s, fromRing(f, o.out * -1.0), ahead);', 'nose = ahead;', T + 'called_in_the_middle_of_something'),
 ('flown ahead, the reserve not asked for', A, 'c.prop < OC_AL_RESERVE_KG ? (int)OC_AL_NO_RESERVE : (int)OC_DECK_NO_NONE', '(int)OC_DECK_NO_NONE', T + 'keeps_the_reserve'),
 ('thrown in the hover, and flown as if it were not', A, '        k.wild = k.wild || thrown(k, o, so);\n', '', T + 'thrown_about_it_is_steadied'),
 ('the way to the hold point looked at only until it is out beside the wheel', A, 'if (norm(r - to) < 30 && norm(v - f.vc) < 1) return true;', 'if (std::fabs(p.y) > OC_RING_WIDTH_M / 2 + 100) return true;', T + 'looked_at_to_the_hold_point'),
 ('left from a hover while the craft turns', A, ' && level(s, f, o)', '', T + 'refused_to_leave_changes_nothing'),
 ('the time left from a hover up high reckoned as a descent from there', A, 'k.phase == OC_AL_PH_DESCEND ? h : k.level > 0', 'k.phase == OC_AL_PH_DESCEND || k.phase == OC_AL_PH_HOVER ? h : k.level > 0', T + 'what_it_says_comes_true'),
 ('the steadying left out of the hash', A, '(double)k.wild, ', '', T + 'hash_covers_the_autoland'),
]
