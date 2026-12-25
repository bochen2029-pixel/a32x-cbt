// Tape.cpp - see Bridge/Tape.h. MIT.

#include "Bridge/Tape.h"

#include <cstdint>
#include <cstring>

#include "../Quiet.h"

namespace rtr {

namespace {

const char MAGIC[] = "runway-to-ring tape 1";

void hex(std::string* s, unsigned long long v, int digits) {
    for (int i = digits - 1; i >= 0; --i) s->push_back("0123456789abcdef"[(v >> (4 * i)) & 15]);
}

bool unhex(const std::string& w, int digits, unsigned long long* v) {
    if ((int)w.size() != digits) return false;
    *v = 0;
    for (char c : w) {
        int d;
        if (c >= '0' && c <= '9') d = c - '0';
        else if (c >= 'a' && c <= 'f') d = c - 'a' + 10;
        else return false;
        *v = *v << 4 | (unsigned)d;
    }
    return true;
}

bool count(const std::string& w, long long* v) {
    if (w.empty() || w.size() > 15) return false;
    *v = 0;
    for (char c : w) {
        if (c < '0' || c > '9') return false;
        *v = *v * 10 + (c - '0');
    }
    return true;
}

std::vector<std::string> wordsOf(const std::string& line) {
    std::vector<std::string> out;
    size_t i = 0;
    while (i < line.size()) {
        while (i < line.size() && (line[i] == ' ' || line[i] == '\t' || line[i] == '\r')) ++i;
        size_t j = i;
        while (j < line.size() && line[j] != ' ' && line[j] != '\t' && line[j] != '\r') ++j;
        if (j > i) out.push_back(line.substr(i, j - i));
        i = j;
    }
    return out;
}

bool spoilt(std::string* why, int line, const char* what) {
    if (why) *why = "line " + std::to_string(line) + ": " + what;
    return false;
}

}   // namespace

void Tape::cut(long long at, size_t rowsGiven) {
    if (rows.size() > rowsGiven) rows.resize(rowsGiven);
    while (!marks.empty() && marks.back().at > at) marks.pop_back();
    end = at;
}

std::string toText(const Tape& t) {
    std::string s;
    s.reserve(200 + t.rows.size() * 170 + t.marks.size() * 40);
    s += MAGIC;
    s += "\n# what was asked of the core and after how many steps of 0.02 s; numbers are the bits of their doubles\nbuild ";
    hex(&s, t.build, 8);
    s += "\n";
    size_t m = 0;
    auto marksTo = [&](long long at) {
        for (; m < t.marks.size() && t.marks[m].at <= at; ++m) {
            s += std::to_string(t.marks[m].at) + " = ";
            hex(&s, t.marks[m].hash, 8);
            s += " ";
            hex(&s, t.marks[m].walk, 8);
            s += "\n";
        }
    };
    for (const TapeRow& r : t.rows) {
        marksTo(r.at);
        s += std::to_string(r.at) + " " + nameOf(r.what.call);
        for (int i = 0; i < argumentsOf(r.what.call); ++i) {
            std::uint64_t bits;
            std::memcpy(&bits, &r.what.a[i], sizeof bits);
            s += " ";
            hex(&s, bits, 16);
        }
        s += "\n";
    }
    marksTo(t.end);
    s += std::to_string(t.end) + " end\n";
    return s;
}

bool fromText(const std::string& text, Tape* t, std::string* why) {
    *t = Tape{};
    int line = 0;
    bool magic = false, built = false, ended = false;
    long long at = 0;
    size_t i = 0;
    while (i < text.size()) {
        size_t j = text.find('\n', i);
        if (j == std::string::npos) j = text.size();
        std::string row = text.substr(i, j - i);
        i = j + 1;
        ++line;
        while (!row.empty() && (row.back() == '\r' || row.back() == ' ')) row.pop_back();   // a tape carried through a Windows editor
        if (!magic) {
            if (row != MAGIC) return spoilt(why, line, "not a tape of this game's");
            magic = true;
            continue;
        }
        if (row.empty() || row[0] == '#') continue;
        if (ended) return spoilt(why, line, "something after the end");
        const std::vector<std::string> w = wordsOf(row);
        unsigned long long v = 0;
        if (!built) {
            if (w.size() != 2 || w[0] != "build" || !unhex(w[1], 8, &v)) return spoilt(why, line, "the build that wrote it is missing");
            t->build = (unsigned)v;
            built = true;
            continue;
        }
        long long n = 0;
        if (w.size() < 2 || !count(w[0], &n)) return spoilt(why, line, "not a step and a call");
        if (n < at) return spoilt(why, line, "an earlier step after a later one");
        at = n;
        if (w[1] == "end") {
            if (w.size() != 2) return spoilt(why, line, "more than an end");
            t->end = n;
            ended = true;
            continue;
        }
        if (w[1] == "=") {
            unsigned long long h = 0, k = 0;
            if (w.size() != 4 || !unhex(w[2], 8, &h) || !unhex(w[3], 8, &k)) return spoilt(why, line, "a mark without its two hashes");
            t->marks.push_back({n, (unsigned)h, (unsigned)k});
            continue;
        }
        TapeRow r;
        r.at = n;
        if (!callNamed(w[1].c_str(), &r.what.call)) return spoilt(why, line, "a call this build does not know");
        if ((int)w.size() != 2 + argumentsOf(r.what.call)) return spoilt(why, line, "a call with too few numbers, or too many");
        for (int k = 0; k < argumentsOf(r.what.call); ++k) {
            if (!unhex(w[2 + (size_t)k], 16, &v)) return spoilt(why, line, "a number that is not sixteen digits of a double");
            const std::uint64_t bits = v;
            std::memcpy(&r.what.a[k], &bits, sizeof bits);
        }
        if (t->rows.empty() && (r.what.call != Call::Start || n != 0)) return spoilt(why, line, "a flight that does not begin with a start");
        t->rows.push_back(r);
    }
    if (!ended) return spoilt(why, line, "no end: the file is cut short");
    if (t->rows.empty()) return spoilt(why, line, "nothing in it");
    return true;
}

}   // namespace rtr
