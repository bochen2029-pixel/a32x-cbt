# The orbit sketch: a spaceplane, a round Earth and a ring in orbit. Standalone: it links nothing from
# A32NX or JSBSim and builds without their clones. MIT (LICENSE), unlike the rest of flight/.
#
#   cmake -S flight/orbit -B flight/orbit/build
#   cmake --build flight/orbit/build
#   ctest --test-dir flight/orbit/build --output-on-failure

cmake_minimum_required(VERSION 3.25)
project(orbit_sketch LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release)
endif()

# A WebAssembly program's stack is 64 KB unless it asks for more, and one that runs over writes on into what lies beside it
# and says nothing. The core's state is 17 KB, and is copied on the stack by a crew that looks ahead and by a start point that
# may have to be put back: on 2026-12-23 what the page flies went 52 KB deep, measured, and two tests' own copies went over.
if(EMSCRIPTEN)
  add_link_options(-sSTACK_SIZE=1048576 -sSTACK_OVERFLOW_CHECK=1)   # and it says so, should a megabyte ever not do
  add_link_options(-sINITIAL_MEMORY=67108864)   # the Range's heights and the pieces of its ground kept near by are 17 MB (core/range.cpp), one over what a program has unless it asks
endif()

# The core is every core/*.cpp, for the library and the page's two modules alike: a part is its source there, its header
# and state beside it, its exports in core/exports/ and its tests in test/test_<part>.cpp. Nothing here names it.
file(GLOB ORBIT_CORE_SOURCES CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/core/*.cpp)

add_library(orbit_core STATIC ${ORBIT_CORE_SOURCES})
target_include_directories(orbit_core PUBLIC core)
if(MSVC)
  target_compile_options(orbit_core PRIVATE /W4)
else()
  target_compile_options(orbit_core PRIVATE -Wall -Wextra)
endif()

add_executable(orbit_run tools/orbit_run.cpp)
target_link_libraries(orbit_run PRIVATE orbit_core)
add_executable(orbit_fingerprint tools/orbit_fingerprint.cpp)
target_link_libraries(orbit_fingerprint PRIVATE orbit_core)

# One test program for each part of the core; each names its tests in lines of its own that read
# "// TEST: <name>", and is registered here from them, so a part's tests change with its file.
enable_testing()
file(GLOB ORBIT_TESTS CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/test/test_*.cpp)
foreach(src ${ORBIT_TESTS})
  string(REGEX REPLACE ".*/test_(.*)\\.cpp$" "\\1" part ${src})
  add_executable(test_${part} ${src})
  target_link_libraries(test_${part} PRIVATE orbit_core)
  set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${src})
  file(STRINGS ${src} lines REGEX "^// TEST: [a-z0-9_]+$")
  foreach(line ${lines})
    string(REGEX REPLACE "^// TEST: " "" t "${line}")
    add_test(NAME ${part}.${t} COMMAND test_${part} ${t})
  endforeach()
endforeach()

add_subdirectory(unreal)   # the Unreal plugin's bridge and its tests; -DORBIT_UNREAL=OFF leaves them out

# The page's module: the core as WebAssembly inside one JavaScript file (SINGLE_FILE), so the page opens
# from file:// and fetches nothing. Built with Emscripten (docs/provenance.md, 2b):
#
#   emcmake cmake -S flight/orbit -B flight/orbit/build-wasm
#   cmake --build flight/orbit/build-wasm
#   ctest --test-dir flight/orbit/build-wasm --output-on-failure    (the same tests, under node)
if(EMSCRIPTEN)
  # What the page may call: core/exports/*.txt, one function a line, a file for each part of the core,
  # so a part's exports change with it.
  file(GLOB ORBIT_EXPORT_FILES ${CMAKE_CURRENT_SOURCE_DIR}/core/exports/*.txt)
  set(ORBIT_EXPORTS "_malloc,_free")
  foreach(f ${ORBIT_EXPORT_FILES})
    file(STRINGS ${f} names REGEX "^oc_")
    foreach(n ${names})
      string(APPEND ORBIT_EXPORTS ",_${n}")
    endforeach()
  endforeach()
  add_executable(orbit_core_js ${ORBIT_CORE_SOURCES})
  set_target_properties(orbit_core_js PROPERTIES OUTPUT_NAME orbit_core SUFFIX .js)
  target_link_options(orbit_core_js PRIVATE --no-entry -sMODULARIZE=1 -sEXPORT_NAME=createOrbitCore
    -sENVIRONMENT=web,node -sSINGLE_FILE=1 -sFILESYSTEM=0
    "SHELL:-sEXPORTED_FUNCTIONS=${ORBIT_EXPORTS}"
    "SHELL:-sEXPORTED_RUNTIME_METHODS=HEAPF64")
  # The same core as plain JavaScript, for a host that refuses WebAssembly; the page falls back to it.
  add_executable(orbit_core_plainjs ${ORBIT_CORE_SOURCES})
  set_target_properties(orbit_core_plainjs PROPERTIES OUTPUT_NAME orbit_core_plain SUFFIX .js)
  target_link_options(orbit_core_plainjs PRIVATE --no-entry -sMODULARIZE=1 -sEXPORT_NAME=createOrbitCoreJs -sWASM=0
    -sENVIRONMENT=web,node -sFILESYSTEM=0
    "SHELL:-sEXPORTED_FUNCTIONS=${ORBIT_EXPORTS}"
    "SHELL:-sEXPORTED_RUNTIME_METHODS=HEAPF64")
endif()
