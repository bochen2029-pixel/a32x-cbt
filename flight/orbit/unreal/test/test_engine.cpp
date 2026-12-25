// The plugin's engine side, compiled against this project's stand-ins for the engine's headers and played: a world, a
// player, keys, a screen. It shows that the code runs, that what the bridge says is what the actors are given, and that
// what can go wrong on a first day is said instead of crashing. It does not show that Unreal will take it (mock/README.md).
// MIT.
//
// TEST: play_begins_on_the_runway
// TEST: the_wheels_are_drawn_on_the_ground
// TEST: the_keys_reach_the_flight
// TEST: the_crew_goes_to_the_ring
// TEST: a_tape_is_kept_and_flies_again
// TEST: a_second_world_is_told_why_not
// TEST: what_is_missing_is_done_without
// TEST: another_controller_flies_all_the_same
// TEST: the_first_picture_is_lit
// TEST: effects_are_told_the_numbers
// TEST: the_engines_own_tests_pass
// TEST: a_blueprint_can_ask
//
// and, where flight/web's three.js is installed, for CMakeLists.txt to run once the page's shapes have been exported:
// the_pages_own_shapes_are_drawn

#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/SkyLightComponent.h"
#include "Components/AudioComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Engine/Canvas.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/PlayerInput.h"
#include "GameFramework/WorldSettings.h"
#include "HAL/IConsoleManager.h"
#include "HAL/RunnableThread.h"
#include "Misc/AutomationTest.h"
#include "Mock.h"
#include "NiagaraComponent.h"
#include "NiagaraSystem.h"
#include "ProceduralMeshComponent.h"
#include "Sound/SoundBase.h"

#include "Bridge/Desk.h"
#include "Bridge/Flight.h"
#include "RtrConvert.h"
#include "RtrCraft.h"
#include "RtrEarth.h"
#include "RtrEffects.h"
#include "RtrFlyCommandlet.h"
#include "RtrGameMode.h"
#include "RtrHud.h"
#include "RtrPlayerController.h"
#include "RtrRing.h"
#include "RtrSim.h"

#undef check   // the engine's; this is the tests' own
#include "check.h"

#include <chrono>
#include <cstdlib>
#include <filesystem>
#include <thread>

namespace {

constexpr float DT = 1.0f / 60;
bool alone = false;   // one test was asked for by its name

template <class T>
T* find(const FMockPlay& p) {
    for (AActor* a : p.World->Actors) if (T* t = Cast<T>(a)) return t;
    return nullptr;
}

struct Play : FMockPlay {
    explicit Play(EWorldType::Type type = EWorldType::PIE) : FMockPlay(ARtrGameMode::StaticClass(), URtrSim::StaticClass(), type) {
        sim = World->GetSubsystem<URtrSim>();
        craft = find<ARtrCraft>(*this);
        ring = find<ARtrRing>(*this);
        earth = find<ARtrEarth>(*this);
    }
    ~Play() { End(); }
    const rtr::Picture& pic() const { return sim->GetDesk()->picture(); }
    const rtr::Snapshot& now() const { return sim->GetDesk()->last().now; }
    void run(int frames) { int n = 0; until([&] { return n++ >= frames; }, frames + 1); }
    // Frames until `f`, each waited for until the core has flown it: frames here follow one another as fast as the
    // machine makes them, not sixty to the second, and a busy machine may give the core's thread no turn between two.
    // (What a late core looks like is for test_desk.cpp and test_link.cpp.)
    template <class F>
    bool until(F f, int frames = 200000) {
        for (int i = 0; i < frames; ++i) {
            if (f()) return true;
            Frame(DT);
            for (int wait = 0; sim->GetDesk() && pic().late > 0 && wait < 100000; ++wait) {
                std::this_thread::sleep_for(std::chrono::microseconds(50));
                Frame(0);   // no time goes by: only what the core has done since is taken
            }
        }
        return f();
    }
    URtrSim* sim;
    ARtrCraft* craft;
    ARtrRing* ring;
    ARtrEarth* earth;
};

double apart(FVector a, rtr::Vec3 b) { return (a - rtr::ToUnreal(b)).Size(); }
double turned(FQuat a, rtr::Quat b) { return 1 - std::fabs(a.X * b.x + a.Y * b.y + a.Z * b.z + a.W * b.w); }
int errors() { int n = 0; for (const Mock::FLine& l : Mock::Log()) n += l.Verbosity <= ELogVerbosity::Error; return n; }
bool logged(const char* part) { for (const Mock::FLine& l : Mock::Log()) if (l.Text.find(part) != std::string::npos) return true; return false; }

// Everything stands where the Picture says, to a thousandth of a centimetre, however it hangs together.
void placed(const Play& p, const char* when) {
    const rtr::Picture& pic = p.pic();
    const auto is = [&](const USceneComponent* c, const rtr::Pose& at, const char* what) {
        const FTransform t = c->GetComponentTransform();
        CHECK(apart(t.Translation, at.at) < 1e-3 && turned(t.Rotation, at.turn) < 1e-9, "%s: %s is %.4f cm from its place, turned %.2g", when, what, apart(t.Translation, at.at), turned(t.Rotation, at.turn));
    };
    is(p.craft->Body, pic.craft, "the craft");
    is(p.craft->Camera, pic.camera, "the eye");
    // and the eye to the bit: it hangs from the craft but not by it, so its place has not been worked out from the craft's and back
    const FTransform eye = p.craft->Camera->GetComponentTransform();
    const FVector meant = rtr::ToUnreal(pic.camera.at);
    CHECK(eye.Translation.X == meant.X && eye.Translation.Y == meant.Y && eye.Translation.Z == meant.Z && eye.Rotation.W == pic.camera.turn.w && eye.Rotation.Z == pic.camera.turn.z, "%s: the eye is rounded off by %.2g cm", when, (eye.Translation - meant).Size());
    is(p.ring->Wheel, pic.ring, "the Ring");
    is(p.ring->Mast, pic.mast, "the mast");
    is(p.earth->Ground, pic.ground, "the ground");
    is(p.earth->Moon, pic.moon, "the Moon");
    CHECK(apart(p.earth->Air->GetComponentTransform().Translation, pic.earthCentre) < 1e-3, "%s: the air is not round the Earth", when);
    const FVector light = p.earth->Sun->GetComponentTransform().Rotation.RotateVector(FVector(1, 0, 0));
    CHECK((light + rtr::ToUnreal(pic.sun)).Size() < 1e-9, "%s: the light does not come from the Sun", when);
    for (int k = 0; k < OC_ARRAYS; ++k) {   // the arrays' faces to the Sun
        const FVector face = p.ring->Arrays[k]->GetComponentTransform().Rotation.RotateVector(FVector(0, 1, 0));
        CHECK((face - rtr::ToUnreal(pic.sun)).Size() < 1e-9, "%s: a pair of solar arrays looks elsewhere", when);
    }
}

void playBeginsOnTheRunway() {
    Play p;
    CHECK(p.sim && p.craft && p.ring && p.earth && Cast<ARtrHud>(p.Hud) && Cast<ARtrPlayerController>(p.Player), "something is not there");
    CHECK(p.until([&] { return p.sim->GetPicture() != nullptr; }, 2000), "no picture");
    p.run(30);
    CHECK(errors() == 0, "%d errors in the log", errors());
    CHECK(p.World->Settings->bEnableWorldBoundsChecks == 0, "the engine will do away with what goes far");
    placed(p, "on the runway");
    CHECK(p.now().out[OC_ON_GROUND] > 0.5, "not on the runway");
    CHECK(p.Says("km") || p.Says("m/s"), "no readouts on the screen");
    CHECK(p.Says(p.pic().status.line.c_str()), "the status line is not on the screen: %s", p.pic().status.line.c_str());
    CHECK(p.World->DebugLines > 200, "%d lines", p.World->DebugLines);
    std::printf("  %zu texts and %d lines on the screen, %d lines in the world; the status: %s\n", p.Canvas->Said.size(), p.Canvas->Lines, p.World->DebugLines, p.pic().status.line.c_str());
    // the shapes are made, each with its paint
    CHECK(p.craft->Hull->Sections.size() >= 4 && p.craft->Gear->Sections.size() == 2 && p.craft->Hull->Materials.Num() == (int)p.craft->Hull->Sections.size(), "the craft is not made");
    CHECK(p.ring->Band->Sections.size() >= 4 && p.earth->Ground->Sections.size() == 1 && p.earth->Field->Sections.size() >= 2, "the Ring or the ground is not made");
    // 9: the lines away, the shapes stay
    p.Tap(EKeys::Nine, DT);
    CHECK(p.World->DebugLines == 0 && p.craft->Hull->IsVisible(), "%d lines, put away", p.World->DebugLines);
    p.run(60);
    // V: into the cockpit, and the craft's outside goes with a cut
    const int cuts = p.Player->PlayerCameraManager->Cuts;
    p.Tap(EKeys::V, DT);
    CHECK(!p.craft->Hull->IsVisible() && !p.craft->Gear->IsVisible(), "the craft is in the way of its own cockpit");
    CHECK(p.Player->PlayerCameraManager->Cuts == cuts + 1, "%d cuts for one jump of the view", p.Player->PlayerCameraManager->Cuts - cuts);
    placed(p, "in the cockpit");
    // the editor's own worlds get none
    CHECK(!Cast<UWorldSubsystem>(URtrSim::StaticClass()->GetDefaultObject())->MockSupports(EWorldType::Editor), "a flight for every level that is opened");
}

void theWheelsAreDrawnOnTheGround() {
    Play p;
    p.until([&] { return p.sim->GetPicture() && p.now().out[OC_T] > 5; }, 5000);
    // the lowest corner of the gear as the engine has it, against the ground's mesh as the engine has it
    const FTransform gear = p.craft->Gear->GetComponentTransform(), ground = p.earth->Ground->GetComponentTransform();
    double low = 1e9;
    for (const auto& s : p.craft->Gear->Sections) for (const FVector& v : s.Vertices) low = std::fmin(low, gear.TransformPosition(v).Z);
    double under = -1e9;
    for (const FVector& v : p.earth->Ground->Sections[0].Vertices) { const FVector w = ground.TransformPosition(v); if (std::hypot(w.X, w.Y) < 5e5) under = std::fmax(under, w.Z); }
    std::printf("  the wheels' lowest point is %.1f cm over the highest of the ground near by\n", low - under);
    CHECK(low - under > -15 && low - under < 1, "the craft stands %.1f cm over the ground", low - under);
    const FVector nose = p.craft->Body->GetComponentTransform().Rotation.RotateVector(FVector(1, 0, 0));
    CHECK(nose.Y > 0.99, "on 17C the nose points (%.2f, %.2f): not south, which is +Y", nose.X, nose.Y);
}

void theKeysReachTheFlight() {
    Play p;
    p.until([&] { return p.sim->GetPicture() != nullptr; }, 2000);
    auto& held = p.Player->PlayerInput->Held;
    p.Tap(EKeys::SpaceBar, DT);
    p.run(5);
    CHECK(rtr::whole(p.now().out[OC_AUTO]) == OC_AUTO_OFF && p.Says("Your controls"), "Space does not take the controls: %s", p.pic().say.c_str());
    held[EKeys::Equals] = 1;
    p.run(60);
    CHECK(std::fabs(p.sim->GetDesk()->hands().throttle - 0.6) < 0.02, "the throttle after a second of = is %.3f", p.sim->GetDesk()->hands().throttle);
    held[EKeys::Hyphen] = 1;   // both at once: neither
    p.run(30);
    CHECK(std::fabs(p.sim->GetDesk()->hands().throttle - 0.6) < 0.02, "= and - together move it to %.3f", p.sim->GetDesk()->hands().throttle);
    held.clear();
    // the stick: up is nose down, and its dead middle says nothing
    held[EKeys::Gamepad_LeftY] = 0.1f;
    p.Frame(DT);
    CHECK(p.sim->GetDesk()->hands().pitch == 0, "a stick that is not quite at rest pitches it by %.3f", p.sim->GetDesk()->hands().pitch);
    held[EKeys::Gamepad_LeftY] = 1;
    p.Frame(DT);
    CHECK(p.sim->GetDesk()->hands().pitch == -1, "the stick full forward: %.3f", p.sim->GetDesk()->hands().pitch);
    held.clear();
    held[EKeys::S] = 1;
    held[EKeys::D] = 1;
    p.Frame(DT);
    CHECK(p.sim->GetDesk()->hands().pitch == 1 && p.sim->GetDesk()->hands().roll == 1, "S and D");
    held.clear();
    // the mouse turns the view, and Shift makes C another key
    const double az = p.sim->GetDesk()->look().az;
    held[EKeys::MouseX] = 2;
    p.Frame(DT);
    held.clear();
    CHECK(std::fabs(p.sim->GetDesk()->look().az - az - 0.1) < 1e-6, "the mouse turned the view by %.4f", p.sim->GetDesk()->look().az - az);
    p.Tap(EKeys::C, DT);
    p.run(3);
    const std::string c = p.pic().say;
    held[EKeys::LeftShift] = 1;
    p.Tap(EKeys::C, DT);
    held.clear();
    p.run(3);
    CHECK(c.find("deck landing") != std::string::npos && p.pic().say.find("The autoland starts") != std::string::npos, "C: \"%s\"; Shift-C: \"%s\"", c.c_str(), p.pic().say.c_str());
    // held, a key asks once
    held[EKeys::V] = 1;
    p.run(10);
    held.clear();
    CHECK(p.pic().view == rtr::View::Cockpit, "V held for ten frames went past the cockpit");
    p.Tap(EKeys::H, DT);
    CHECK(p.Says("Backspace"), "no help on the screen");
    CHECK(errors() == 0, "%d errors", errors());
}

void theCrewGoesToTheRing() {
    for (int still = 0; still < 2; ++still) {
        MockConsole()[L"rtr.Still"](still);
        Play p;
        p.until([&] { return p.sim->GetPicture() != nullptr; }, 2000);
        p.Tap(EKeys::O, DT);
        CHECK(p.until([&] { return rtr::whole(p.now().out[OC_PHASE]) >= OC_PH_ORBIT && !p.sim->GetDesk()->seat().skipping; }), "never in orbit");
        p.run(30);
        placed(p, "in orbit");
        const rtr::Picture& pic = p.pic();
        const double apartKm = (p.ring->Wheel->GetComponentTransform().Translation - p.craft->Body->GetComponentTransform().Translation).Size() / 1e5;
        std::printf("  rtr.Still %d: in orbit %.0f km up, the Ring %.1f km from the craft and %.0f km from the engine's origin\n", still, pic.height / 1000, apartKm, p.ring->Wheel->GetComponentTransform().Translation.Size() / 1e5);
        CHECK(std::fabs(apartKm - p.now().out[OC_RING_RANGE] / 1000) < 0.2, "drawn %.2f km from the Ring, the core says %.2f", apartKm, p.now().out[OC_RING_RANGE] / 1000);
        CHECK(still ? p.ring->Wheel->GetComponentTransform().Translation.Size() < 1 : p.ring->Wheel->GetComponentTransform().Translation.Size() > 1e8, "what stands still is not what was asked for");
        CHECK(!p.craft->Gear->IsVisible(), "in orbit with its gear drawn");
        CHECK(p.Says("RING"), "the Ring is not marked, 25 km ahead");
        // it is open, as the page's is; a roof over it, by its key, and off again: the band is made anew each time, and stays the band
        CHECK(p.pic().open, "the flight does not begin in the open world");
        const size_t open = p.ring->Band->Sections.size();
        p.Tap(EKeys::F7, DT);
        p.run(10);
        CHECK(!p.pic().open && p.ring->Band->Sections.size() != 0, "the roofed Ring is not made (%zu sections, %zu before)", p.ring->Band->Sections.size(), open);
        p.Tap(EKeys::F7, DT);
        p.run(10);
        CHECK(p.pic().open && p.ring->Band->Sections.size() == open, "the open Ring is not made again (%zu sections, %zu before)", p.ring->Band->Sections.size(), open);
        CHECK(errors() == 0, "%d errors", errors());
    }
    MockConsole()[L"rtr.Still"](1);
}

void aTapeIsKeptAndFliesAgain() {
    const std::filesystem::path saved = std::filesystem::temp_directory_path() / ("rtr-saved-" + std::to_string(std::chrono::steady_clock::now().time_since_epoch().count()));
    Mock::Saved = saved.string();
    std::string file;
    {
        Play p;
        p.until([&] { return p.sim->GetPicture() != nullptr; }, 2000);
        p.Tap(EKeys::SpaceBar, DT);
        p.Player->PlayerInput->Held[EKeys::Equals] = 1;
        CHECK(p.until([&] { return p.now().out[OC_T] > 130; }, 20000), "it does not go on");
        p.Player->PlayerInput->Held.clear();
        p.Tap(EKeys::F6, DT);
        CHECK(p.until([&] { return p.pic().say.find("Saved/Tapes") != std::string::npos; }, 500), "no word of the tape: %s", p.pic().say.c_str());
        for (const auto& e : std::filesystem::directory_iterator(saved / "Tapes")) file = e.path().string();
        CHECK(!file.empty() && std::filesystem::file_size(file) > 500, "no tape in Saved/Tapes");
        p.Player->PlayerInput->Held[EKeys::LeftShift] = 1;
        p.Tap(EKeys::F6, DT);
        p.Player->PlayerInput->Held.clear();
        CHECK(p.until([&] { return p.pic().playing == rtr::Playing::Replaying; }, 200), "Shift-F6 does not fly it: %s", p.pic().say.c_str());
        p.sim->SetTimeScale(100);
        p.until([&] { return p.pic().playing != rtr::Playing::Replaying; }, 5000);
        const rtr::Frame& f = p.sim->GetDesk()->last();
        CHECK(f.playing == rtr::Playing::Live, "%s at step %lld, %lld of the tape's %lld flown: \"%s\"", f.playing == rtr::Playing::Parted ? "it parted" : "it still flies", f.partedAt, f.tapeAt, f.tapeEnd, p.pic().say.c_str());
        CHECK(errors() == 0, "%d errors", errors());
    }
    // and by the commandlet; a spoilt one is refused, and says so
    URtrFlyCommandlet fly;
    CHECK(fly.Main(FString::Printf(TEXT("-tape=%s"), *rtr::ToText(file))) == 0, "the commandlet does not fly the tape");
    CHECK(fly.Main(TEXT("-tape=nowhere.tape")) == 1 && logged("There is no file"), "a tape that is not there");
    CHECK(fly.Main(TEXT("")) == 0 && logged("PROVED"), "the commandlet proves nothing");
    std::filesystem::remove_all(saved);
}

void aSecondWorldIsToldWhyNot() {
    Play a;
    a.until([&] { return a.sim->GetPicture() != nullptr; }, 2000);
    {
        Play b;
        b.run(20);
        CHECK(b.sim && !b.sim->GetDesk() && !b.sim->GetPicture(), "two flights in one process");
        CHECK(logged("There is no flight") && b.Says("in use already"), "nobody is told why");
        b.Tap(EKeys::SpaceBar, DT);
        CHECK(!b.sim->PressByName(TEXT("Nonsense")) && b.sim->GetReadouts().Num() == 0 && !b.sim->GetStatusLine().IsEmpty(), "asked, it says something else");
    }
    const long long step = a.now().step;
    a.run(60);
    CHECK(a.now().step > step, "the first flight has stopped");
    a.End();
    Play c;
    CHECK(c.until([&] { return c.sim->GetPicture() != nullptr; }, 2000), "Play again, and there is no flight");
}

void whatIsMissingIsDoneWithout() {
    // no thread to be had
    FRunnableThread::bMockNone = true;
    {
        Play p;
        CHECK(p.until([&] { return p.sim->GetPicture() && p.now().out[OC_T] > 1; }, 200), "without a thread it does not fly");
        CHECK(logged("No thread to be had"), "and does not say so");
    }
    FRunnableThread::bMockNone = false;
    // asked for none
    MockConsole()[L"rtr.Thread"](0);
    {
        Play p;
        CHECK(p.until([&] { return p.sim->GetPicture() && p.now().out[OC_T] > 1; }, 200) && logged("on the game's thread"), "rtr.Thread 0");
    }
    MockConsole()[L"rtr.Thread"](1);
    // turned inside out
    MockConsole()[L"rtr.Flip"](1);
    {
        Play p;
        p.run(10);
        const auto& s = p.earth->Ground->Sections[0];
        const FVector a = s.Vertices[s.Triangles[0]], u = s.Vertices[s.Triangles[1]] - a, v = s.Vertices[s.Triangles[2]] - a;
        CHECK(u.X * v.Y - u.Y * v.X > 0, "rtr.Flip changes nothing");
    }
    MockConsole()[L"rtr.Flip"](0);
}

// What a reader of the engine's pages found would have spoiled the first picture: every face turned away, the ground in the
// shadow of the sky's own planet, and a sky's light that saw no sky.
void theFirstPictureIsLit() {
    Play p;
    p.until([&] { return p.sim->GetPicture() != nullptr; }, 2000);
    // the engine's fronts: the cross product of a triangle's corners goes against its normals
    long long fronts = 0, backs = 0;
    std::vector<const UProceduralMeshComponent*> all = {p.earth->Ground, p.earth->Field, p.earth->Moon, p.ring->Band, p.ring->Mast, p.craft->Hull, p.craft->Gear, p.craft->LeftPlume};
    for (const auto& a : p.ring->Arrays) all.push_back(a);
    for (const UProceduralMeshComponent* m : all) for (const auto& s : m->Sections) for (int32 i = 0; i + 2 < s.Triangles.Num(); i += 3) {
        const FVector a = s.Vertices[s.Triangles[i]], u = s.Vertices[s.Triangles[i + 1]] - a, v = s.Vertices[s.Triangles[i + 2]] - a, n = s.Normals[s.Triangles[i]] + s.Normals[s.Triangles[i + 1]] + s.Normals[s.Triangles[i + 2]];
        ((u.Y * v.Z - u.Z * v.Y) * n.X + (u.Z * v.X - u.X * v.Z) * n.Y + (u.X * v.Y - u.Y * v.X) * n.Z < 0 ? fronts : backs)++;
    }
    std::printf("  %lld triangles with their fronts out, %lld with their backs\n", fronts, backs);
    CHECK(fronts > 60000 && backs == 0, "%lld triangles show the engine their backs", backs);
    // the sky's planet lies under the drawn ground, as far as orbit sees
    double least = 1e9;
    for (const auto& s : p.earth->Ground->Sections) for (int32 i = 0; i + 2 < s.Triangles.Num(); i += 3) {
        const FVector m = (s.Vertices[s.Triangles[i]] + s.Vertices[s.Triangles[i + 1]] + s.Vertices[s.Triangles[i + 2]]) * (1.0 / 3) - FVector(0, 0, -rtr::EARTH_M * rtr::CM);
        if (std::acos(rtr::clamp(m.Z / m.Size(), -1, 1)) * rtr::EARTH_M < 2.9e6) least = std::fmin(least, m.Size() / rtr::CM / 1000 - (double)p.earth->Air->BottomRadius);
    }
    std::printf("  the drawn ground clears the sky's planet by %.0f m at least, out to 2,900 km\n", 1000 * least);
    CHECK(least > 0.1 && least < 5, "the ground is %.0f m over the sky's planet", 1000 * least);
    const double down = rtr::EARTH_M / 1000 - (double)p.earth->Air->BottomRadius;
    CHECK(std::fabs(p.earth->Air->MieScatteringScale * std::exp(-down / 1.2) - 0.004) < 1e-5 && std::fabs(p.earth->Air->RayleighScatteringScale * std::exp(-down / 8) - 0.0331) < 1e-5, "over the ground the air is not what it was");
    CHECK(p.earth->Air->BottomRadius + p.earth->Air->AtmosphereHeight > 6470, "the air reaches %.0f km", p.earth->Air->BottomRadius + p.earth->Air->AtmosphereHeight);
    // and the sky is looked at from where the eye is, and again as it goes
    int looks = 0;
    double off = 0;
    p.until([&] {
        off = std::fmax(off, (p.earth->Sky->GetComponentTransform().Translation - rtr::ToUnreal(p.pic().camera.at)).Size());
        looks = p.earth->Sky->Dirtied;
        return p.now().out[OC_T] > 150;
    }, 20000);
    CHECK(off < 5.1e5, "the sky is looked at from %.1f km off", off / 1e5);
    CHECK(looks >= 3 && looks < 200, "in the climb it was looked at %d times", looks);
    CHECK(!p.earth->Sky->bLowerHemisphereIsBlack, "half the sky is left black");
}

void anotherControllerFliesAllTheSame() {
    for (int first = 0; first < 2; ++first) {
        Play p;
        p.bControllerTicks = false;
        p.bSubsystemsFirst = first;
        CHECK(p.until([&] { return p.sim->GetPicture() && p.now().out[OC_T] > 1; }, 500), "with another controller nothing moves");
        placed(p, "driven by the subsystem");
    }
    // driven by ours, a frame is flown once, whichever is ticked first
    for (int first = 0; first < 2; ++first) {
        Play p;
        p.bSubsystemsFirst = first;
        p.until([&] { return p.sim->GetPicture() != nullptr; }, 2000);
        const double t = p.pic().t;
        p.run(300);
        CHECK(std::fabs(p.pic().t - t - 5) < 0.2, "five seconds of frames are %.2f s of flight", p.pic().t - t);
    }
}

void effectsAreToldTheNumbers() {
    Play p;
    p.craft->Effects->PlumeSystem = new UNiagaraSystem;
    p.craft->Effects->Voice = new USoundBase;
    CHECK(p.until([&] { return p.sim->GetPicture() && p.now().out[OC_T] > 30; }, 5000), "no flight");
    // a component for each, made on the actor when there was something for it to play, and told all thirty numbers
    const UNiagaraComponent* plume = p.craft->FindComponentByClass<UNiagaraComponent>();
    const UAudioComponent* voice = p.craft->FindComponentByClass<UAudioComponent>();
    CHECK(plume && plume->bActive && plume->Asset && voice && voice->bPlaying, "no particles, or no voice");
    if (!plume || !voice) return;
    CHECK(plume->Floats.size() == rtr::EFFECTS && voice->Floats.size() == rtr::EFFECTS, "%zu and %zu numbers", plume->Floats.size(), voice->Floats.size());
    for (int i = 0; i < rtr::EFFECTS; ++i) {
        const FName name(rtr::effectNames()[i]);
        CHECK(plume->Floats.count(name) && plume->Floats.at(name) == p.pic().effects[i] && voice->Floats.at(name) == p.pic().effects[i], "%s is not what the bridge has", rtr::effectNames()[i]);
    }
    // where it starts and the way it blows: from the bells, aft
    const FTransform jet = plume->GetComponentTransform();
    const FVector from = p.craft->Body->GetComponentTransform().Rotation.Inverse().RotateVector(jet.Translation - p.craft->Body->GetComponentTransform().Translation);
    CHECK(from.X < -1500 && std::fabs(from.Y) < 1, "the particles start at (%.0f, %.0f, %.0f) cm in the craft", from.X, from.Y, from.Z);
    CHECK(p.sim->GetEffect(TEXT("PlumeThrottle")) > 0.5f && p.sim->GetEffect(TEXT("SoundRoar")) > 0.1f && p.sim->GetEffect(TEXT("Nonsense")) == 0, "ten seconds into the roll, the drive says %.2f", p.sim->GetEffect(TEXT("PlumeThrottle")));
    CHECK(p.craft->LeftPlume->IsVisible() && p.craft->RightPlume->IsVisible(), "the drive is lit and has no plume");
    const auto across = [&](const UProceduralMeshComponent* c) { const FTransform body = p.craft->Body->GetComponentTransform(); return body.Rotation.Inverse().RotateVector(c->GetComponentTransform().Translation - body.Translation).Y; };
    CHECK(across(p.craft->LeftPlume) < -100 && across(p.craft->RightPlume) > 100, "the left plume is %.0f cm to the right, and the right one %.0f", across(p.craft->LeftPlume), across(p.craft->RightPlume));
    const FTransform cone = p.craft->LeftPlume->GetComponentTransform();
    const FVector blows = cone.TransformPosition(FVector(-100, 0, 0)) - cone.TransformPosition(FVector(0, 0, 0)), nose = p.craft->Body->GetComponentTransform().Rotation.RotateVector(FVector(1, 0, 0));
    CHECK(blows.X * nose.X + blows.Y * nose.Y + blows.Z * nose.Z < -0.99 * blows.Size() && std::fabs(blows.Size() / 100 - p.pic().plume.length) < 0.01, "the plume blows forward, or is %.1f m long", blows.Size() / 100);
    CHECK(errors() == 0, "%d errors", errors());
}

void theEnginesOwnTestsPass() {
    CHECK(FAutomationTestBase::All().size() == 3, "%zu automation tests", FAutomationTestBase::All().size());
    for (FAutomationTestBase* t : FAutomationTestBase::All()) {
        const bool ran = t->RunTest(TEXT(""));
        std::printf("  %s: %zu errors\n", t->Name.c_str(), t->Errors.size());
        CHECK(ran && t->Errors.empty(), "%s fails", t->Name.c_str());
    }
}

void aBlueprintCanAsk() {
    Play p;
    p.until([&] { return p.sim->GetPicture() != nullptr; }, 2000);
    CHECK(p.sim->PressByName(TEXT("Crew")), "no such name");
    p.run(5);
    CHECK(rtr::whole(p.now().out[OC_AUTO]) == OC_AUTO_OFF, "PressByName presses nothing");
    CHECK(p.sim->GetReadouts().Num() > 3 && !p.sim->GetStatusLine().IsEmpty(), "%d readouts", p.sim->GetReadouts().Num());
    p.sim->StartAt(OC_SCENE_ORBIT);
    CHECK(p.until([&] { return p.now().out[OC_ALT] > 4e5; }, 2000), "StartAt goes nowhere");
    TArray<FString> args;
    args.Add(TEXT("0"));
    MockCommands()[L"rtr.Scene"](args, p.World);
    CHECK(p.until([&] { return p.now().out[OC_ON_GROUND] > 0.5; }, 2000), "rtr.Scene goes nowhere");
    for (const auto& [name, f] : MockCommands()) { f(TArray<FString>(), p.World); f(TArray<FString>(), nullptr); }   // without arguments, without a world
    p.run(5);
    CHECK(logged("rtr.Press wants a name"), "rtr.Press alone says nothing");
}

// Exported (RTR_SHAPES: a folder with a Shapes folder in it), the page's craft and Ring are drawn and the plain ones are not;
// its wheels still stand on the ground, and its glass is left out.
void thePagesOwnShapesAreDrawn() {
    const char* at = std::getenv("RTR_SHAPES");
    if (!at) { std::printf("  not run: RTR_SHAPES is not set\n"); CHECK(!alone, "asked for by name, it was not run"); return; }
    Mock::PluginDir = at;
    MockConsole()[L"rtr.Open"](0);
    Play p;
    p.until([&] { return p.sim->GetPicture() && p.now().out[OC_T] > 5; }, 5000);
    CHECK(errors() == 0, "%d errors", errors());
    int moving = 0;
    for (const auto& part : p.craft->Parts) moving += !part->Sections.empty();
    CHECK(p.craft->Hull->Sections.empty() && p.craft->Gear->Sections.empty() && moving == rtr::BONES && p.ring->Band->Sections.size() > 12, "%d moving parts and %zu of the Ring: the plain shapes?", moving, p.ring->Band->Sections.size());
    size_t corners = 0;
    const auto lowest = [&] {   // of the whole craft, each part where the engine has it, in the craft's own axes, cm
        double z = 1e9;
        const FTransform body = p.craft->Body->GetComponentTransform();
        for (const auto& part : p.craft->Parts) { const FTransform stands = part->GetComponentTransform(); for (const auto& s : part->Sections) for (const FVector& v : s.Vertices) z = std::fmin(z, body.Rotation.Inverse().RotateVector(stands.TransformPosition(v) - body.Translation).Z); }
        return z;
    };
    const double low = p.craft->Body->GetComponentTransform().Translation.Z + lowest();
    for (const auto& s : p.ring->Band->Sections) corners += (size_t)s.Triangles.Num();
    std::printf("  its wheels %.1f cm into the ground; the Ring of %zu parts and %zu triangles\n", -low, p.ring->Band->Sections.size(), corners / 3);
    CHECK(low > -3 && low < 1, "its wheels are at %.1f cm", low);   // pressed in as the floor presses them, the page's legs reach just to it
    p.until([&] { return p.now().out[OC_T] > 65; }, 6000);
    CHECK(p.now().out[OC_GEAR] < 0.5 && lowest() > -135, "climbing, with its gear up, it reaches %.1f cm down", lowest());
    CHECK(logged("glass"), "nobody says that the glass is left out");
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"play_begins_on_the_runway", playBeginsOnTheRunway},
        {"the_wheels_are_drawn_on_the_ground", theWheelsAreDrawnOnTheGround},
        {"the_keys_reach_the_flight", theKeysReachTheFlight},
        {"the_crew_goes_to_the_ring", theCrewGoesToTheRing},
        {"a_tape_is_kept_and_flies_again", aTapeIsKeptAndFliesAgain},
        {"a_second_world_is_told_why_not", aSecondWorldIsToldWhyNot},
        {"what_is_missing_is_done_without", whatIsMissingIsDoneWithout},
        {"another_controller_flies_all_the_same", anotherControllerFliesAllTheSame},
        {"the_first_picture_is_lit", theFirstPictureIsLit},
        {"effects_are_told_the_numbers", effectsAreToldTheNumbers},
        {"the_engines_own_tests_pass", theEnginesOwnTestsPass},
        {"a_blueprint_can_ask", aBlueprintCanAsk},
        {"the_pages_own_shapes_are_drawn", thePagesOwnShapesAreDrawn},
    };
    Mock::PluginDir = "no plugin's folder";   // so that these do not depend on whether somebody has exported the shapes
    alone = argc > 1;
    return check::main(TESTS, argc, argv);
}
