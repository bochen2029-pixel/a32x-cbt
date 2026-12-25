// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include <cstddef>
#include <cstdint>

using int8 = std::int8_t;
using int16 = std::int16_t;
using int32 = std::int32_t;
using int64 = std::int64_t;
using uint8 = std::uint8_t;
using uint16 = std::uint16_t;
using uint32 = std::uint32_t;
using uint64 = std::uint64_t;
using ANSICHAR = char;
using TCHAR = wchar_t;   // as it is on Windows, so that narrow text where wide is wanted is an error here too
using SIZE_T = std::size_t;

#define TEXT(Literal) L##Literal
#define FORCEINLINE inline
#define UE_DEPRECATED(Version, Message)

// names the engine's headers define as macros, which the plugin's files must live with
#define PI 3.1415926535897932
#define SMALL_NUMBER 1.e-8
#define KINDA_SMALL_NUMBER 1.e-4
#define INDEX_NONE -1
#define check(Expression) ((Expression) ? (void)0 : MockFail(#Expression, __FILE__, __LINE__))
#define checkf(Expression, ...) ((Expression) ? (void)0 : MockFail(#Expression, __FILE__, __LINE__))
#define verify(Expression) ((Expression) ? (void)0 : MockFail(#Expression, __FILE__, __LINE__))
#define ensure(Expression) (Expression)

[[noreturn]] void MockFail(const char* What, const char* File, int Line);
