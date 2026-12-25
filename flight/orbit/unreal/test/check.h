// check.h - the bridge's tests' small harness, in the manner of the core's: a program for each part, its tests named in
// lines that read "// TEST: <name>" and in a table, run all together or one by name. MIT.
#pragma once

#include <cstdio>
#include <cstring>

namespace check {

inline int failures = 0;

struct Test {
    const char* name;
    void (*run)();
};

template <int N>
int main(const Test (&tests)[N], int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        if (argc > 1 && std::strcmp(argv[1], t.name) != 0) continue;
        std::printf("%s\n", t.name);
        t.run();
        ++ran;
    }
    if (!ran) { std::printf("no such test: %s\n", argc > 1 ? argv[1] : ""); return 2; }   // a test that did not run has not passed
    std::printf(failures ? "%d FAILED\n" : "ok\n", failures);
    return failures ? 1 : 0;
}

}   // namespace check

#define CHECK(cond, ...)                                                   \
    do {                                                                   \
        if (!(cond)) {                                                     \
            std::printf("  FAIL %s:%d: %s: ", __FILE__, __LINE__, #cond);  \
            std::printf(__VA_ARGS__);                                      \
            std::printf("\n");                                             \
            ++check::failures;                                             \
        }                                                                  \
    } while (0)
