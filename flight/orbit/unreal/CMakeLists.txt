# The Unreal plugin's engine-free half, compiled and tested here, and its thin half checked as far as a machine without
# the engine can: flight/orbit/unreal/README.md says what each check shows and what it cannot. Brought in by
# flight/orbit/CMakeLists.txt; -DORBIT_UNREAL=OFF leaves it out. MIT.

option(ORBIT_UNREAL "Build and test the Unreal plugin's bridge" ON)
if(NOT ORBIT_UNREAL OR EMSCRIPTEN)   # it is a native program's: the page has a bridge of its own
  return()
endif()

set(RTR ${CMAKE_CURRENT_SOURCE_DIR}/RunwayToRing/Source/RunwayToRing)
find_package(Threads REQUIRED)

# The bridge as Unreal's build tool will compile it: no exceptions, no run-time types, every warning on.
file(GLOB RTR_BRIDGE CONFIGURE_DEPENDS ${RTR}/Private/Bridge/*.cpp)
add_library(rtr_bridge STATIC ${RTR_BRIDGE})
target_include_directories(rtr_bridge PUBLIC ${RTR}/Public)
target_link_libraries(rtr_bridge PUBLIC orbit_core Threads::Threads)
if(MSVC)
  target_compile_options(rtr_bridge PRIVATE /W4)
else()
  # -pedantic-errors: what only this compiler takes, Microsoft's will not, and it is not here to say so
  target_compile_options(rtr_bridge PRIVATE -Wall -Wextra -Wshadow -pedantic-errors -Wvla -fno-exceptions -fno-rtti)
endif()

# One test program for each part, its tests named in lines that read "// TEST: <name>", as the core's are.
foreach(part frames clock tape link desk effects shapes proof)
  set(src ${CMAKE_CURRENT_SOURCE_DIR}/test/test_${part}.cpp)
  if(NOT EXISTS ${src})
    continue()
  endif()
  add_executable(rtr_test_${part} ${src})
  target_link_libraries(rtr_test_${part} PRIVATE rtr_bridge)
  set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${src})
  file(STRINGS ${src} lines REGEX "^// TEST: [a-z0-9_]+$")
  foreach(line ${lines})
    string(REGEX REPLACE "^// TEST: " "" t "${line}")
    add_test(NAME unreal.${part}.${t} COMMAND rtr_test_${part} ${t})
  endforeach()
endforeach()

# What the plugin's reader makes of a .glb file, for test/export.test.mjs.
add_executable(rtr_glb_info test/glb_info.cpp)
target_link_libraries(rtr_glb_info PRIVATE rtr_bridge)

# The picture as the plugin gives it to an engine, drawn without one: tools/preview.cpp. For looking at.
add_executable(rtr_preview tools/preview.cpp)
target_link_libraries(rtr_preview PRIVATE rtr_bridge)

# What the bridge says, over whole flights, for test/words.test.mjs to put the page's words beside.
add_executable(rtr_words_dump test/words_dump.cpp)
target_link_libraries(rtr_words_dump PRIVATE rtr_bridge)

# The craft's moving parts, over flights that use them, for test/rig.test.mjs to put the page's beside.
add_executable(rtr_rig_dump test/rig_dump.cpp)
target_link_libraries(rtr_rig_dump PRIVATE rtr_bridge)

# The core's files are brought into the plugin's module one by one (Private/Core); a new part of the core wants a new one.
add_test(NAME unreal.wrappers COMMAND ${CMAKE_COMMAND} -DCHECK=ON -P ${CMAKE_CURRENT_SOURCE_DIR}/tools/wrap-core.cmake)

# The whole module as Unreal's build tool would compile it, engine side and all, against this project's own stand-ins for
# the engine's headers (mock/README.md): it finds what a compiler finds, and test/test_engine.cpp plays the result. It is
# no proof that the engine will take it. Node reads the classes' marks, as Unreal's own tool does.
find_program(RTR_NODE node)
if(MSVC OR NOT RTR_NODE)
  message(STATUS "Unreal plugin: its engine side is not checked here (that wants node, and g++ or clang++)")
  return()
endif()
set(GEN ${CMAKE_CURRENT_BINARY_DIR}/generated)
file(GLOB_RECURSE RTR_SOURCES CONFIGURE_DEPENDS ${RTR}/Private/*.cpp)
file(GLOB_RECURSE RTR_HEADERS CONFIGURE_DEPENDS ${RTR}/*.h)
file(GLOB_RECURSE RTR_MOCKS CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/mock/*.h)
execute_process(COMMAND ${RTR_NODE} ${CMAKE_CURRENT_SOURCE_DIR}/mock/uht.mjs ${RTR} ${GEN} OUTPUT_QUIET ERROR_VARIABLE RTR_WRONG RESULT_VARIABLE RTR_BAD)
if(RTR_BAD)   # the headers are there to be written again when they are right; what is wrong with them is a test's to say
  message(STATUS "Unreal plugin: ${RTR_WRONG}")
endif()
add_custom_command(OUTPUT ${GEN}/all.gen.cpp.done
  COMMAND ${RTR_NODE} ${CMAKE_CURRENT_SOURCE_DIR}/mock/uht.mjs ${RTR} ${GEN}
  COMMAND ${CMAKE_COMMAND} -E touch ${GEN}/all.gen.cpp.done
  DEPENDS ${RTR_HEADERS} ${CMAKE_CURRENT_SOURCE_DIR}/mock/uht.mjs)
add_custom_target(rtr_headers DEPENDS ${GEN}/all.gen.cpp.done)

add_executable(rtr_test_engine test/test_engine.cpp mock/Engine.cpp ${GEN}/all.gen.cpp ${RTR_SOURCES} ${RTR_MOCKS})
set_source_files_properties(${GEN}/all.gen.cpp PROPERTIES GENERATED TRUE)
add_dependencies(rtr_test_engine rtr_headers)
target_include_directories(rtr_test_engine PRIVATE mock mock/Engine ${GEN} ${RTR}/Public ${RTR}/Private ${CMAKE_CURRENT_SOURCE_DIR}/../core)
target_compile_definitions(rtr_test_engine PRIVATE RUNWAYTORING_API= RTR_ENGINE_TESTS=1)
target_compile_features(rtr_test_engine PRIVATE cxx_std_20)
# shadowing is an error to the engine's build, so it is one here
target_compile_options(rtr_test_engine PRIVATE -Wall -Wextra -Wshadow -Werror=shadow -Wno-unused-parameter -fno-exceptions -fno-rtti)
target_link_libraries(rtr_test_engine PRIVATE Threads::Threads)
file(STRINGS test/test_engine.cpp lines REGEX "^// TEST: [a-z0-9_]+$")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/test/test_engine.cpp)
foreach(line ${lines})
  string(REGEX REPLACE "^// TEST: " "" t "${line}")
  add_test(NAME unreal.engine.${t} COMMAND rtr_test_engine ${t})
endforeach()

# The checks that want something more than a C++ compiler: node (here already), PowerShell, the .NET SDK. One that is not
# on a machine is said, not passed over in silence.
add_test(NAME unreal.readouts COMMAND ${RTR_NODE} --test ${CMAKE_CURRENT_SOURCE_DIR}/test/readouts.test.mjs)
add_test(NAME unreal.headers COMMAND ${RTR_NODE} --test ${CMAKE_CURRENT_SOURCE_DIR}/test/uht.test.mjs)
find_program(RTR_POWERSHELL NAMES pwsh powershell)
if(RTR_POWERSHELL)
  add_test(NAME unreal.install_scripts COMMAND ${RTR_NODE} --test ${CMAKE_CURRENT_SOURCE_DIR}/test/install.test.mjs)
else()
  message(STATUS "Unreal plugin: the PC's scripts are not tested here (no PowerShell)")
endif()
find_program(RTR_DOTNET dotnet)
if(RTR_DOTNET)
  set(RULES ${CMAKE_CURRENT_BINARY_DIR}/rules)
  add_test(NAME unreal.build_rules COMMAND ${CMAKE_COMMAND} -E env DOTNET_NOLOGO=1 DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_GENERATE_ASPNET_CERTIFICATE=false
    ${CMAKE_COMMAND} -DDOTNET=${RTR_DOTNET} -DPROJECT=${CMAKE_CURRENT_SOURCE_DIR}/test/rules/rules.csproj -DOUT=${RULES} -DORBIT=${CMAKE_CURRENT_SOURCE_DIR}/.. -P ${CMAKE_CURRENT_SOURCE_DIR}/test/rules/run.cmake)
else()
  message(STATUS "Unreal plugin: its build rules are not tested here (no .NET SDK)")
endif()
# The page's own shapes, exported and drawn, where the page's three.js is installed (npm ci in flight/web).
if(EXISTS ${CMAKE_CURRENT_SOURCE_DIR}/../../web/node_modules/three)
  add_test(NAME unreal.export_for_play COMMAND ${RTR_NODE} ${CMAKE_CURRENT_SOURCE_DIR}/tools/export-shapes.mjs --tier low --out ${CMAKE_CURRENT_BINARY_DIR}/plugin/Shapes)
  add_test(NAME unreal.engine.the_pages_own_shapes_are_drawn COMMAND ${CMAKE_COMMAND} -E env RTR_SHAPES=${CMAKE_CURRENT_BINARY_DIR}/plugin $<TARGET_FILE:rtr_test_engine> the_pages_own_shapes_are_drawn)
  set_tests_properties(unreal.export_for_play PROPERTIES FIXTURES_SETUP rtr_shapes)
  set_tests_properties(unreal.engine.the_pages_own_shapes_are_drawn PROPERTIES FIXTURES_REQUIRED rtr_shapes)
endif()
add_test(NAME unreal.export COMMAND ${CMAKE_COMMAND} -E env RTR_GLB_INFO=$<TARGET_FILE:rtr_glb_info> ${RTR_NODE} --test ${CMAKE_CURRENT_SOURCE_DIR}/test/export.test.mjs)
set_tests_properties(unreal.export PROPERTIES SKIP_REGULAR_EXPRESSION "SKIP three.js is not installed")
add_test(NAME unreal.open_ring COMMAND ${CMAKE_COMMAND} -E env RTR_GLB_INFO=$<TARGET_FILE:rtr_glb_info> ${RTR_NODE} --test ${CMAKE_CURRENT_SOURCE_DIR}/test/open-ring.test.mjs)
set_tests_properties(unreal.open_ring PROPERTIES SKIP_REGULAR_EXPRESSION "SKIP three.js is not installed")
add_test(NAME unreal.words COMMAND ${CMAKE_COMMAND} -E env RTR_WORDS_DUMP=$<TARGET_FILE:rtr_words_dump> ${RTR_NODE} --test ${CMAKE_CURRENT_SOURCE_DIR}/test/words.test.mjs)
add_test(NAME unreal.rig COMMAND ${CMAKE_COMMAND} -E env RTR_RIG_DUMP=$<TARGET_FILE:rtr_rig_dump> ${RTR_NODE} --test ${CMAKE_CURRENT_SOURCE_DIR}/test/rig.test.mjs)
