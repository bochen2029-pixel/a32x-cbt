G = 'core/ring_guard.cpp'
T = 'test_ring_guard '
FIVE = T + 'a_reviewers_five'
# Twelve of these are caught. Two survive, 'the swing still to come' and 'the port's own rules': rules no flight here has needed, kept all the same.
MUTATIONS = [
 ('every step of the hands let stand', G, 'if (!waits && findWay(then, true, bareOf(was), false, TRIES, &r.looked, &w, &l) && !dry(then, o)) {', 'if (!waits && (findWay(then, true, bareOf(was), false, TRIES, &r.looked, &w, &l), true)) {', T + 'off_the_floor_and_back'),
 ('the tank not looked at over the floor', G, ('bool dry(const State& s, const Over& o) { return overBand(s, o) &&', 'return s.prop > 0.8 * toLand(s, o);\n}'), ('bool dry(const State& s, const Over& o) { return false && overBand(s, o) &&', 'return true;\n}'), T + 'it_lands_before_the_tank_is_dry'),
 ('no brakes', G, ('if (s.deck.onDeck && s.gear && norm(o.u) < 15) w[n++] = brakes;', 'if (s.deck.onDeck && s.gear && norm(o.u) >= 15) w[n++] = brakes;'), ('(void)brakes;', ''), FIVE),
 ('the hands let ever nearer to a wall', G, '(fresh ? 0.3 : 0.01)', '0.01', FIVE),
 ('a coast clear for 25 s enough with a dry tank', G, '> 1.2 * speed + 60 ? COAST_S : FAR_S;', '> -1 ? COAST_S : FAR_S;', FIVE),
 ('the dying push counted whole though the tank is empty', G, '(norm(s.w) > 0.15 || runsOut)', '(norm(s.w) > 0.15 || (runsOut && false))', FIVE),
 ('a crew handed the craft at once', G, 'const bool waits = called && !ends && k.minds == 1 && !orderly(s);', 'const bool waits = false;', FIVE),
 ('the swing still to come not counted', G, 'askew + on > 0.3 ||', 'askew + 0 * on > 0.3 ||', T + 'random_hands_off_the_deck'),
 ('a hover taken for one that can stop at any speed', G, 'if (!holdsLane(s, o)) return false;', '', T + 'aimed_at_the_floor_and_the_walls'),
 ('the port\'s own rules not asked at its edge', G, 'if (l.room <= 0 && o.p.y < 0 && o.rho < OC_HUB_RADIUS_M + ROOM && o.p.y', 'if (false && o.p.y', FIVE),
 ('standing off the Ring by half the room it needs', G, 'const double ROOM = 25; ', 'const double ROOM = 9;  ', T + 'aimed_at_the_spokes_and_the_hub'),
 ('taken too soon: ten metres kept over the floor', G, 'WALL_M = 1.0, FLOOR_M = 0.5;', 'WALL_M = 1.0, FLOOR_M = 10;', T + 'a_good_pilot_docks_and_lands'),
 ('a wall called the floor', G, 'if (overBand(s, e) && wall < 15 && wall < floor) r.off = OC_DOCK_HIT_RIM;', '(void)wall; (void)floor;', T + 'says_what_it_does'),
 ('a memory kept in a static', G, 'int leftAlone(const State& s, const Over& o, const Way& w, const Look& l) {', 'int leftAlone(const State& s, const Over& o, const Way& w, const Look& l) {\n    static int odd = 0;\n    if (++odd % 5 == 0) return 5;', T + 'the_same_twice_and_resumed'),
]
