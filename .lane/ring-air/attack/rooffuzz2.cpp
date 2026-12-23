// The roofed world against febed09, gentle: from rest on or low over the deck (any place on the sector), the hold, take-offs, landings, crews handed back and forth, disturbances
#define main main_unused
#include "rooffuzz.cpp"
#undef main
int main(int argc, char** argv) {
    const int n = argc > 1 ? std::atoi(argv[1]) : 60;
    oc_reset(32.91569901, -97.02600098, 180.3);
    const oc::State fresh = oc::g; const oc::Controls h0 = oc::hands;
    long crashed = 0, onDeck = 0, off = 0;
    for (int k = 0; k < n; ++k) {
        Rng u{0x7654321ULL * (k + 1)};
        oc::g = fresh; oc::hands = h0; oc::g.n = (long long)(u(0, 6000) / OC_DT);
        oc_auto(OC_AUTO_OFF); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
        oc::g.prop = u(400, 6000); oc::g.gear = 1;
        const bool down = u(0, 1) < 0.6;
        place(30 + u(-8.4, 8.4), u(-480, 480), down ? 2.95 : u(5, 90), 0, 0, 0, u(-3.1, 3.1), 0, 0, oc::NOZZLE_MAX, down ? 0 : (oc::M_DRY + oc::g.prop) * WW * WW * (RR - 20) / oc::T_MAX);
        oc_sas(OC_SAS_DECK);
        if (!down) oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
        if (u(0, 1) < 0.4) oc_deck_disturb(u(-0.03, 0.03), u(-0.03, 0.03), u(0, 0.3), 0.3, 0.05, k);
        oc_step(100);
        for (int j = 0; j < 14; ++j) {
            const double what = u(0, 1);
            if (what < 0.35) oc_auto(OC_AUTO_TAKEOFF);
            else if (what < 0.5) oc_auto(OC_AUTO_DECK);
            else if (what < 0.6) { oc_auto(OC_AUTO_OFF); oc_sas(OC_SAS_DECK); oc_controls(u(-0.8, 0.8), u(-0.8, 0.8), u(-1, 1), u(0, 1), 0, 0, 0, 1, 0); }
            else if (what < 0.65) oc_auto(OC_AUTO_APPROACH);
            oc_step(50 + (int)u(0, 1200));
            double r[3], vv[3]; oc_eci(r, vv);
            std::printf("%d.%d t=%.2f h=%08x f=%08x o=%08x r=%08x d=%08x k=%08x e=%08x%08x auto %.0f phase %.0f deck %.0f crash %.0f\n", k, j, oc_out()[OC_T], oc_hash(), oc_flight_hash(), dig(oc_out(), oc_out_len()), dig(oc_return_out(), oc_return_out_len()),
                        dig(oc_dock_out(), oc_dock_out_len()), dig(oc_deck_out(), oc_deck_out_len()), dig(r, 3), dig(vv, 3), oc_out()[OC_AUTO], oc_deck_out()[OC_DECK_PHASE], oc_deck_out()[OC_DECK_ON_DECK], oc_out()[OC_CRASHED]);
        }
        crashed += oc::g.crashed; onDeck += oc::g.deck.onDeck; off += oc_deck_out()[OC_DECK_HEIGHT] > 1000;
    }
    std::fprintf(stderr, "%d starts, %ld end crashed, %ld on the deck, %ld away\n", n, crashed, onDeck, off);
}
