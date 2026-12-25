// Readouts.cpp - see Bridge/Readouts.h. MIT.

#include "Bridge/Readouts.h"

#include <algorithm>
#include <cstring>

#include "../Quiet.h"

namespace rtr {

void read(Snapshot* s) {
    std::memcpy(s->out, oc_out(), sizeof s->out);
    std::memcpy(s->dock, oc_dock_out(), sizeof s->dock);
    std::memcpy(s->deck, oc_deck_out(), sizeof s->deck);
    std::memcpy(s->ret, oc_return_out(), sizeof s->ret);
    std::memcpy(s->sky, oc_sky_out(), sizeof s->sky);
    std::memcpy(s->wind, oc_wind_out(), sizeof s->wind);
    std::memcpy(s->sea, oc_sea_out(), sizeof s->sea);
    std::memcpy(s->rig, oc_rig_out(), sizeof s->rig);
    std::memcpy(s->ringAir, oc_ring_air_out(), sizeof s->ringAir);
    std::memcpy(s->autoland, oc_autoland_out(), sizeof s->autoland);
    std::memcpy(s->tv, oc_tv_out(), sizeof s->tv);
    std::memcpy(s->show, oc_show_out(), sizeof s->show);
    std::memcpy(s->guard, oc_guard_out(), sizeof s->guard);
    s->towers = std::min(TOWERS_MOST, oc_towers(&s->tower[0][0], TOWERS_MOST));
    std::memcpy(s->boom, oc_boom_out(), sizeof s->boom);
    std::memcpy(s->ears, oc_boom_ears_out(), sizeof s->ears);
    std::memcpy(s->parts, oc_craft_out(), sizeof s->parts);
    std::memcpy(s->walk, oc_walk_out(), sizeof s->walk);
    s->walkRefusal = oc_walk_refusal(OC_WALK_AT_CRAFT);
    oc_eci(s->r, s->v);
}

bool blocksAgree(std::string* why) {
    struct Block { const char* name; int has, wants; };
    const Block blocks[] = {
        {"oc_out", oc_out_len(), OC_COUNT},
        {"oc_dock_out", oc_dock_out_len(), OC_DOCK_COUNT},
        {"oc_deck_out", oc_deck_out_len(), OC_DECK_COUNT},
        {"oc_return_out", oc_return_out_len(), OC_RET_COUNT},
        {"oc_sky_out", oc_sky_out_len(), OC_SKY_COUNT},
        {"oc_wind_out", oc_wind_out_len(), OC_WIND_COUNT},
        {"oc_sea_out", oc_sea_out_len(), OC_SEA_COUNT},
        {"oc_rig_out", oc_rig_out_len(), OC_RIG_COUNT},
        {"oc_ring_air_out", oc_ring_air_out_len(), OC_RA_COUNT},
        {"oc_autoland_out", oc_autoland_out_len(), OC_AL_COUNT},
        {"oc_tv_out", oc_tv_out_len(), OC_TV_COUNT},
        {"oc_show_out", oc_show_out_len(), OC_SHOW_COUNT},
        {"oc_guard_out", oc_guard_out_len(), OC_GUARD_COUNT},
        {"oc_boom_out", oc_boom_out_len(), OC_BOOM_COUNT},
        {"oc_boom_ears_out", oc_boom_ears_out_len(), OC_BOOM_EARS * OC_BOOM_EAR_COUNT},
        {"oc_craft_out", oc_craft_out_len(), OC_CRAFT_COUNT},
        {"oc_walk_out", oc_walk_out_len(), OC_WALK_COUNT},
    };
    for (const Block& b : blocks) {
        if (b.has == b.wants) continue;
        if (why) *why = std::string(b.name) + " has " + std::to_string(b.has) + " readouts and the plugin was compiled for " + std::to_string(b.wants) + ": build both from one checkout";
        return false;
    }
    return true;
}

}   // namespace rtr
