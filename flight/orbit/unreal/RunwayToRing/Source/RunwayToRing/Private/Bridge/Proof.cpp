// Proof.cpp - see Bridge/Proof.h. MIT.

#include "Bridge/Proof.h"

#include "Bridge/Flight.h"
#include "Bridge/Words.h"

#include <chrono>
#include <cmath>
#include <cstdio>

#include "../Quiet.h"

namespace rtr {

namespace {

struct Flown {
    unsigned hash = 0;
    long long steps = 0;
    double seconds = 0;
    Snapshot end;
    std::string tape;
};

std::string hex(unsigned v) {
    char b[16];
    std::snprintf(b, sizeof b, "%08x", v);
    return b;
}

// From the runway until the crew is in orbit and 759 s have gone by, which is where orbit_run 10 760 stops.
Flown fly(Flight* f, int piece) {
    Flown o;
    Frame frame;
    Request q;
    q.add(command(Start{}));
    f->serve(q, &frame);
    const auto from = std::chrono::steady_clock::now();
    while (!(whole(frame.now.out[OC_PHASE]) == OC_PH_ORBIT && frame.now.out[OC_T] > 759) && frame.now.step < 60000 && frame.now.out[OC_CRASHED] == 0) {
        Request more;
        more.steps = whole(frame.now.out[OC_PHASE]) == OC_PH_ORBIT || frame.now.step > 37000 ? 1 : piece;   // one at a time to the end, to stop on the same step
        f->serve(more, &frame);
    }
    o.seconds = std::chrono::duration<double>(std::chrono::steady_clock::now() - from).count();
    o.hash = f->hash();
    o.steps = frame.now.step;
    o.end = frame.now;
    o.tape = f->text();
    return o;
}

}   // namespace

Proof prove() {
    Proof p;
    std::string why;
    const std::unique_ptr<Flight> f = Flight::claim(&why);
    if (!f) {
        p.words = "NOT PROVED. " + why;
        return p;
    }
    const Flown first = fly(f.get(), 50), second = fly(f.get(), 7);   // in other pieces: the frames are nothing to it

    // the tape of the first, to its end
    Tape tape;
    Frame frame;
    const bool read = fromText(first.tape, &tape, &why);
    if (read) {
        f->load(tape);
        Request q;
        q.replay = 1;
        f->serve(q, &frame);
        while (frame.playing == Playing::Replaying) {
            Request more;
            more.steps = 200;
            f->serve(more, &frame);
        }
    }

    p.hash = first.hash;
    p.steps = first.steps;
    p.seconds = std::fmax(first.seconds, second.seconds);
    p.apogee = first.end.out[OC_APO] / 1000;
    p.perigee = first.end.out[OC_PERI] / 1000;
    p.propellant = first.end.out[OC_PROP];
    const bool orbit = whole(first.end.out[OC_PHASE]) == OC_PH_ORBIT && std::fabs(p.perigee - 500.0) < 1 && std::fabs(p.apogee - 501.2) < 1 && std::fabs(p.propellant - 4388) < 10;
    const bool same = first.hash == second.hash && first.steps == second.steps;
    const bool again = read && frame.playing != Playing::Parted && tape.marks.size() >= 12;
    p.good = orbit && same && again;

    p.words = std::string(p.good ? "PROVED" : "NOT PROVED") + ": the crew flies to orbit in this build.";
    p.words += "\n  " + std::string(orbit ? "good" : "BAD ") + "  the orbit: " + num(p.perigee, 1) + " by " + num(p.apogee, 1) + " km, " + num(p.propellant, 0) + " kg left (500.0 by 501.2, 4388 in the README's build)";
    p.words += "\n  " + std::string(same ? "good" : "BAD ") + "  twice, in frames of 50 steps and of 7: " + hex(first.hash) + " and " + hex(second.hash) + " after " + std::to_string(first.steps) + " steps";
    p.words += "\n  " + std::string(again ? "good" : "BAD ") + "  its tape flown again: " + (read ? std::to_string(tape.marks.size()) + " marks" + (frame.playing == Playing::Parted ? ", parted at step " + std::to_string(frame.partedAt) : std::string(", every one the same")) : why);
    p.words += "\n        " + std::string(first.hash == REFERENCE_HASH ? "the hash is the README's own" : "the README's build ends with " + hex(REFERENCE_HASH) + ": another compiler or C library gives another");
    p.words += "\n        " + num(p.seconds, 2) + " s of this machine's time for the slower of the two";
    return p;
}

}   // namespace rtr
