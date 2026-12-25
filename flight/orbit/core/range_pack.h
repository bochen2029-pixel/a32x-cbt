// range_pack.h — the Range's heights packed small, and unpacked again: a square of whole numbers told coarse to fine, each new place as what it
// is over or under a smooth curve through its known neighbours, in steps that grow toward the finest; and those few small numbers by how often each
// comes, the more so the rougher the land about it is (asymmetric numeral systems, Duda 2009). Whole numbers throughout, so every build unpacks the
// same land. The packing is the tool's (tools/range_make.cpp), the unpacking the core's. MIT.
#pragma once

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>

namespace oc {

const int RANGE_UNITS = 8;                            // heights are in eighths of a metre
const int RANGE_COARSE = 64;                          // places between the first ones told
const int RANGE_STEP[7] = {40, 28, 20, 16, 8, 8, 8};    // a step of what is told, in those units, for places 1, 2, 4, 8, 16, 32 apart: never off by more than half of it; and
// for the first three so many times that as each block of RANGE_COARSE places has it: once where one flies, more far from there
const int RANGE_KINDS = 12, RANGE_FAR = 14, RANGE_SIGNS = 2 * RANGE_FAR + 2;   // how rough it is about a place; the furthest told in a sign; and the signs, the last for more than that
const int RANGE_TABLES = 4 * RANGE_KINDS;
const uint32_t RANS_LOW = 1u << 23, RANS_BITS = 12;

inline int rangeKind(int v) {
    static const int UP_TO[RANGE_KINDS - 1] = {0, 1, 2, 3, 5, 7, 10, 14, 20, 29, 44};
    int k = 0;
    while (k < RANGE_KINDS - 1 && v > UP_TO[k]) ++k;
    return k;
}

// Every place but the first ones, in the order they are told, with what the smooth curve through its neighbours says and how rough it is there.
template <class Told>
void rangeWalk(int16_t* h, uint8_t* rough, const uint8_t* loose, int n, Told told) {
    const auto step = [&](int i, int j, int level) { return RANGE_STEP[level] * (level < 3 ? loose[(j / RANGE_COARSE) * (n / RANGE_COARSE) + i / RANGE_COARSE] : 1); };
    const auto H = [&](int i, int j) { return i < 0 || j < 0 || i >= n || j >= n ? 0 : (int)h[(size_t)j * n + i]; };
    const auto M = [&](int i, int j) { return i < 0 || j < 0 || i >= n || j >= n ? 0 : (int)rough[(size_t)j * n + i]; };
    for (int s = RANGE_COARSE / 2, level = 5; s > 0; s /= 2, --level) {
        const int group = level > 3 ? 3 : level;
        for (int j = 0; j < n; j += 2 * s)
            for (int i = s; i < n; i += 2 * s) {
                const int guess = (9 * (H(i - s, j) + H(i + s, j)) - H(i - 3 * s, j) - H(i + 3 * s, j) + 8) >> 4;
                const int kind = rangeKind(2 * M(i - 2 * s, j) + 2 * M(i, j - 2 * s) + M(i - s, j) + M(i + s, j));
                told(i, j, guess, step(i, j, level), group * RANGE_KINDS + kind);
            }
        for (int j = s; j < n; j += 2 * s)
            for (int i = 0; i < n; i += s) {
                const int guess = (9 * (H(i, j - s) + H(i, j + s)) - H(i, j - 3 * s) - H(i, j + 3 * s) + 8) >> 4;
                const int kind = rangeKind(2 * M(i - s, j) + M(i, j - 2 * s) + M(i, j - s) + M(i, j + s) + M(i + s, j - s));
                told(i, j, guess, step(i, j, level), group * RANGE_KINDS + kind);
            }
    }
}

inline int rangeSign(int k) { return k > RANGE_FAR || k < -RANGE_FAR ? RANGE_SIGNS - 1 : k > 0 ? 2 * k : -2 * k - (k < 0 ? 1 : 0); }
inline int rangeSaid(int sign) { return sign & 1 ? -(sign + 1) / 2 : sign / 2; }

// ---- unpacked ------------------------------------------------------------------------------------------------------

inline bool rangeUnpack(const uint8_t* p, int bytes, int16_t* h, int n) {
    const int first = (n / RANGE_COARSE) * (n / RANGE_COARSE), head = 3 * first + 2 * RANGE_TABLES * RANGE_SIGNS + 4;
    if (bytes < head) return false;
    std::memset(h, 0, sizeof(int16_t) * (size_t)n * n);
    for (int j = 0, k = 0; j < n; j += RANGE_COARSE) for (int i = 0; i < n; i += RANGE_COARSE, ++k) h[(size_t)j * n + i] = (int16_t)(p[2 * k] | p[2 * k + 1] << 8);
    const uint8_t *const loose = p + 2 * first, *q = p + 3 * first;
    static uint16_t from[RANGE_TABLES][RANGE_SIGNS + 1];
    for (int t = 0; t < RANGE_TABLES; ++t) {
        from[t][0] = 0;
        for (int s = 0; s < RANGE_SIGNS; ++s, q += 2) from[t][s + 1] = (uint16_t)(from[t][s] + (q[0] | q[1] << 8));
    }
    uint32_t x = q[0] | (uint32_t)q[1] << 8 | (uint32_t)q[2] << 16 | (uint32_t)q[3] << 24;
    q += 4;
    const uint8_t* const end = p + bytes;
    bool whole = true;
    const auto on = [&](uint32_t start, uint32_t freq) {
        x = freq * (x >> RANS_BITS) + (x & ((1u << RANS_BITS) - 1)) - start;
        while (x < RANS_LOW) { if (q >= end) { whole = false; x = RANS_LOW; return; } x = x << 8 | *q++; }
    };
    std::vector<uint8_t> rough((size_t)n * n, 0);
    rangeWalk(h, rough.data(), loose, n, [&](int i, int j, int guess, int step, int table) {
        const uint32_t v = x & ((1u << RANS_BITS) - 1);
        const uint16_t* f = from[table];
        int s = 0;
        while (s < RANGE_SIGNS - 1 && f[s + 1] <= v) ++s;
        on(f[s], (uint32_t)(f[s + 1] - f[s]));
        int k = rangeSaid(s);
        if (s == RANGE_SIGNS - 1) {
            uint32_t w = 0;
            for (int b = 0; b < 2; ++b) { const uint32_t u = (x & ((1u << RANS_BITS) - 1)) >> 4; on(u << 4, 16); w |= u << (8 * b); }
            k = (int16_t)w;
        }
        const size_t c = (size_t)j * n + i;
        const int to = guess + k * step;
        h[c] = (int16_t)(to < 0 ? 0 : to);
        rough[c] = (uint8_t)(k < 0 ? (k < -200 ? 200 : -k) : k > 200 ? 200 : k);
    });
    return whole;
}

// The land as text in the program, six bits a letter, in pieces that every compiler takes.
inline int rangeSix(char c) { return c >= 'A' && c <= 'Z' ? c - 'A' : c >= 'a' && c <= 'z' ? c - 'a' + 26 : c >= '0' && c <= '9' ? c - '0' + 52 : c == '+' ? 62 : 63; }

// ---- packed --------------------------------------------------------------------------------------------------------

inline std::vector<uint8_t> rangePack(const int16_t* h, const std::vector<uint8_t>& loose, int n) {
    std::vector<int16_t> had((size_t)n * n, 0);   // what whoever unpacks it will have, so that errors do not add up
    std::vector<uint8_t> rough((size_t)n * n, 0), out;
    for (int j = 0; j < n; j += RANGE_COARSE) for (int i = 0; i < n; i += RANGE_COARSE) {
        const int16_t v = h[(size_t)j * n + i];
        had[(size_t)j * n + i] = v;
        out.push_back((uint8_t)v);
        out.push_back((uint8_t)(v >> 8));
    }
    out.insert(out.end(), loose.begin(), loose.end());
    struct Sign { uint8_t table; int16_t k; };
    std::vector<Sign> all;
    all.reserve((size_t)n * n);
    std::vector<uint32_t> count((size_t)RANGE_TABLES * RANGE_SIGNS, 0);
    rangeWalk(had.data(), rough.data(), loose.data(), n, [&](int i, int j, int guess, int step, int table) {
        const size_t c = (size_t)j * n + i;
        const int off = h[c] - guess, k = off < 0 ? -((-2 * off + step) / (2 * step)) : (2 * off + step) / (2 * step);
        const int to = guess + k * step;
        had[c] = (int16_t)(to < 0 ? 0 : to);
        rough[c] = (uint8_t)(std::abs(k) > 200 ? 200 : std::abs(k));
        all.push_back({(uint8_t)table, (int16_t)k});
        ++count[(size_t)table * RANGE_SIGNS + rangeSign(k)];
    });
    const uint32_t SUM = 1u << RANS_BITS;
    std::vector<uint32_t> freq(count.size()), from(count.size());
    for (int t = 0; t < RANGE_TABLES; ++t) {
        uint64_t sum = 0;
        for (int s = 0; s < RANGE_SIGNS; ++s) sum += count[(size_t)t * RANGE_SIGNS + s];
        uint32_t given = 0;
        int most = 0;
        for (int s = 0; s < RANGE_SIGNS; ++s) {
            const uint32_t c = count[(size_t)t * RANGE_SIGNS + s];
            uint32_t f = sum ? (uint32_t)((uint64_t)c * SUM / sum) : 0;
            if (c && !f) f = 1;
            freq[(size_t)t * RANGE_SIGNS + s] = f;
            given += f;
            if (f > freq[(size_t)t * RANGE_SIGNS + most]) most = s;
        }
        freq[(size_t)t * RANGE_SIGNS + most] += SUM - given;   // the most frequent makes up the sum
        uint32_t at = 0;
        for (int s = 0; s < RANGE_SIGNS; ++s) { from[(size_t)t * RANGE_SIGNS + s] = at; at += freq[(size_t)t * RANGE_SIGNS + s]; }
        for (int s = 0; s < RANGE_SIGNS; ++s) { const uint32_t f = freq[(size_t)t * RANGE_SIGNS + s]; out.push_back((uint8_t)f); out.push_back((uint8_t)(f >> 8)); }
    }
    std::vector<uint8_t> back;   // written from the last to the first, to be read the other way
    uint32_t x = RANS_LOW;
    const auto put = [&](uint32_t start, uint32_t f) {
        const uint32_t most = ((RANS_LOW >> RANS_BITS) << 8) * f;
        while (x >= most) { back.push_back((uint8_t)x); x >>= 8; }
        x = ((x / f) << RANS_BITS) + x % f + start;
    };
    for (size_t i = all.size(); i-- > 0;) {
        const int s = rangeSign(all[i].k);
        if (s == RANGE_SIGNS - 1) { const uint16_t w = (uint16_t)all[i].k; put((uint32_t)(w >> 8) << 4, 16); put((uint32_t)(w & 255) << 4, 16); }
        const size_t c = (size_t)all[i].table * RANGE_SIGNS + s;
        put(from[c], freq[c]);
    }
    for (int b = 0; b < 4; ++b) out.push_back((uint8_t)(x >> (8 * b)));
    out.insert(out.end(), back.rbegin(), back.rend());
    return out;
}

inline void rangeWrite(std::FILE* f, const std::vector<uint8_t>& data) {
    static const char SIX[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-";
    std::fprintf(f, "const int RANGE_BYTES = %d;\nconst char* const RANGE_TEXT[] = {", (int)data.size());
    for (size_t i = 0; i < data.size(); i += 3) {
        if (i % 6000 == 0) std::fprintf(f, "%s\n\"", i ? "\"," : "");
        const uint32_t v = data[i] | (uint32_t)(i + 1 < data.size() ? data[i + 1] : 0) << 8 | (uint32_t)(i + 2 < data.size() ? data[i + 2] : 0) << 16;
        for (int k = 0; k < 4; ++k) std::fputc(SIX[(v >> (6 * k)) & 63], f);
    }
    std::fprintf(f, "\"};\n");
}

}   // namespace oc
