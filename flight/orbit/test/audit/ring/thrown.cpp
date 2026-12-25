// thrown — the guard on from the start, the craft at a start point over the open Ring (or its roofed deck) with 1.2 to 2.6 t in the tank, and
// hands that throw everything about from a seed until that runs low: is the craft ever wrecked?
//   thrown <first seed> <count> <seconds each> [-1] [a seed to print]        (before 2026-12-24: 3 of 64 from 100000, 200 s each)
#include "internal.h"
#include "orbit_guard.h"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
using oc::V3; using oc::Q; using oc::dot; using oc::cross; using oc::norm; using oc::unit;
struct Wheel { V3 c, cv, ax, ref; };
static Wheel wheelAt(double t) { return {oc::ringPos(t), oc::ringVel(t), oc::ring.axis, oc::ringRef(t)}; }
static void kdfw() { oc_reset(32.91569901, -97.02600098, 180.3); }
static void still() { oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0); }
struct Rng { unsigned long long s; explicit Rng(unsigned long long k) : s(k * 0x9E3779B97F4A7C15ull + 0x51ull) { for (int i = 0; i < 4; ++i) u(); }
  double u() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return (double)(s >> 11) / 9007199254740992.0; } double r(double a,double b){return a+(b-a)*u();} int i(int n){return (int)(u()*n);} };
int main(int argc,char**argv){ setvbuf(stdout,nullptr,_IOLBF,0);
  long first=atol(argv[1]),count=atol(argv[2]); double secs=atof(argv[3]); int only=argc>4?atoi(argv[4]):-1; long show=argc>5?atol(argv[5]):-1;
  int wreck=0,n=0,hopeless=0; int byKind[8]={0},ofKind[8]={0}; double held=0,time=0;
  for(long seed=first;seed<first+count;++seed){ Rng R(seed); int kind=only>=0?only:(seed%2?0:1); int world=R.u()<0.75;
    // kinds: 0 over the deck, 1 on the approach, 2 off the port, 3 from orbit at speed at the Ring, 4 inside the wheel anywhere, 5 keys of crews and modes thrown in
    kdfw(); still(); oc_world(world?OC_WORLD_OPEN:OC_WORLD_ROOFED); int sc= kind==0?OC_SCENE_HOVER: kind==1&&world?OC_SCENE_APPROACH: kind==3?OC_SCENE_ORBIT: kind==5?(world&&R.u()<0.5?OC_SCENE_APPROACH:OC_SCENE_HOVER):OC_SCENE_PORT;
    if(!oc_scene(sc)) continue; oc::State&g=oc::g; oc_auto(OC_AUTO_OFF); if(R.u()<0.8) oc_sas(OC_SAS_HOLD); if(R.u()<0.35) oc_tv(1); g.prop= R.r(1200,2600); if(world&&R.u()<0.3) oc_ring_wind((unsigned)seed,R.r(0,3));
    if(kind==3||kind==4){ Wheel W=wheelAt(oc::timeOf(g)); V3 z=cross(W.ref,W.ax); double th=R.r(0,2*3.14159265358979323846); V3 rad=W.ref*sin(th)+z*cos(th); V3 at,v; 
      if(kind==3){ V3 way=unit(rad*R.r(-1,1)+W.ax*R.r(-1,1)+cross(W.ax,rad)*R.r(-1,1)); at=way*R.r(9000,20000); V3 aim=rad*R.r(0,5000)+W.ax*R.r(-500,500); v=unit(aim-at)*R.r(5,600); }
      else { at=rad*R.r(300,4500)+W.ax*R.r(-800,800); v=V3{R.r(-1,1),R.r(-1,1),R.r(-1,1)}*R.r(0,60); if(oc::dockTouches(g,V3{dot(at,W.ref),dot(at,W.ax),dot(at,z)},40)) continue; }
      g.r=W.c+at; g.v=W.cv+v; g.q=oc::qunit(Q{R.r(-1,1),R.r(-1,1),R.r(-1,1),R.r(-1,1)}); g.w={R.r(-.5,.5),R.r(-.5,.5),R.r(-.5,.5)}; g.gear=0; g.holdValid=0; }
    oc_guard(1); const double*o=oc_out(); const double*G=oc_guard_out(); double p=0,r=0,y=0,t=R.u(),tx=0,ty=0,tz=0,next=0; int gear=R.u()<0.5; bool hl=false; int style=R.i(4); long steps=(long)(secs/OC_DT); bool dead=false; ++n; ++ofKind[kind];
    for(long k=0;k<steps;++k){ double T=k*OC_DT;
      if(T>=next){ auto key=[&](){return (double)(R.i(3)-1);}; if(style==3){p=R.r(-1,1);r=R.r(-1,1);y=R.r(-1,1);} else {p=key();r=key();y=R.u()<0.5?key():0;} t= R.u()<0.3?0: R.u()<0.5?1:R.u(); if(style==1){tx=key();ty=key();tz=key();} if(R.u()<0.1) gear=!gear; next=T+ (style==2?R.r(2,12):R.r(0.1,2.5));
        if(R.u()<0.05) oc_tv(R.i(2)); if(R.u()<0.08) oc_sas(R.i(6)); if(kind==5&&R.u()<0.15){ int m=R.i(9); oc_auto(m); } if(kind==5&&R.u()<0.3) oc_auto(OC_AUTO_OFF); }
      oc_controls(p,r,y,t,tx,ty,tz,gear,0); oc_step(1); time+=OC_DT; if(G[OC_GUARD_FLYING]>0.5) held+=OC_DT; if(G[OC_GUARD_HOPELESS]>0.5) hl=true;
      if(seed==show&&k%25==0) printf("  %.1f h %.1f c %.1f along %.1f up %.1f across %.1f range %.0f thr %.2f prop %.0f auto %.0f sas %.0f | fly %.0f do %.0f off %.0f low %.1f keep %.1f hopeless %.0f silent %.0f\n",T,oc_deck_out()[OC_DECK_HEIGHT],oc_deck_out()[OC_DECK_C],oc_deck_out()[OC_DECK_ALONG],oc_deck_out()[OC_DECK_VERTICAL],oc_deck_out()[OC_DECK_ACROSS],o[OC_RING_RANGE],o[OC_THROTTLE],o[OC_PROP],o[OC_AUTO],o[OC_SAS],G[1],G[2],G[15],G[4],G[5],G[14],G[3]);
      if(o[OC_CRASHED]>0.5||oc_dock_out()[OC_DOCK_HIT]>0){ dead=true; ++wreck; ++byKind[kind]; if(hl)++hopeless; if(wreck<=12) printf("WRECK seed %ld kind %d world %d style %d at %.1f s hit %.0f with %.0f; guard flying %.0f doing %.0f hopeless ever %d silent %.0f auto %.0f sas %.0f prop %.0f h %.1f speed %.1f\n",seed,kind,world,style,T,oc_dock_out()[OC_DOCK_HIT],oc_dock_out()[OC_DOCK_HIT_PART],G[1],G[2],hl,G[3],o[OC_AUTO],o[OC_SAS],o[OC_PROP],oc_deck_out()[OC_DECK_HEIGHT],norm(g.v-oc::ringVel(oc::timeOf(g)))); break; } }
    (void)dead; }
  printf("%d flights, wrecks %d (hopeless said in %d); by kind",n,wreck,hopeless); for(int i=0;i<6;i++) printf(" %d/%d",byKind[i],ofKind[i]); printf("; the guard had it %.0f %% of %.0f s\n",100*held/std::max(time,1.0),time);
}
