// CoreSource.h - what must hold for the flight core to be compiled inside this module, read before each of its files.
//
// The core is plain C++17 that includes nothing but the standard library, and it stays that way here: no engine header
// comes before it (RunwayToRing.Build.cs asks for no precompiled header), so none of the engine's macros reach it. MIT.
#pragma once

// The same flight from the same inputs needs arithmetic done as it is written. A build that may reorder it gives a
// flight that depends on what the compiler made of each line that day; the engine's Development builds are such builds
// unless a module says otherwise, and this one does (FPSemantics in RunwayToRing.Build.cs).
#if defined(_M_FP_FAST) || defined(__FAST_MATH__)
#error "The flight core needs precise floating point: FPSemantics = FPSemanticsMode.Precise in RunwayToRing.Build.cs has been lost."
#endif

// The core is checked with its own warnings in its own build (flight/orbit/CMakeLists.txt). The engine's build turns some
// more into errors, of which the core has one: a local name that is also a name further out.
#if defined(__clang__)
#pragma STDC FP_CONTRACT OFF
#pragma clang diagnostic ignored "-Wshadow"
#pragma clang diagnostic ignored "-Wdeprecated-enum-float-conversion"
#elif defined(__GNUC__)
#pragma GCC diagnostic ignored "-Wshadow"
#if __cplusplus > 201703L
#pragma GCC diagnostic ignored "-Wdeprecated-enum-float-conversion"
#endif
#elif defined(_MSC_VER)
#pragma fp_contract(off)
#pragma warning(disable : 4456 4457 4458 4459)   // hides a local, a parameter, a member, a global
#pragma warning(disable : 4244 4267)             // a double or a size_t made an int, where the core rounds and counts
#pragma warning(disable : 5054 5055)             // an enumeration reckoned with as the number it is, which C++20 frowns on
#endif
