# wrap-core.cmake - keeps the plugin's Private/Core/ in step with the core's sources.
#
#     cmake -P flight/orbit/unreal/tools/wrap-core.cmake            write the files that are missing or stale
#     cmake -DCHECK=ON -P flight/orbit/unreal/tools/wrap-core.cmake   say which are, and fail if any is
#
# Unreal's build tool compiles the .cpp files it finds under a module's folder, and the core is not under it: one copy of
# the core is all there is (flight/orbit/core), and a second would be a second truth. So for each of the core's files the
# module has a file of two includes, which brings it in from where it stands (RunwayToRing.Build.cs finds the place). A
# new part of the core needs a new one: the test unreal.wrappers fails until this has been run. MIT.

cmake_minimum_required(VERSION 3.20)
get_filename_component(ORBIT ${CMAKE_CURRENT_LIST_DIR}/../.. ABSOLUTE)
set(INTO ${ORBIT}/unreal/RunwayToRing/Source/RunwayToRing/Private/Core)

file(GLOB parts RELATIVE ${ORBIT}/core ${ORBIT}/core/*.cpp)
file(GLOB there RELATIVE ${INTO} ${INTO}/Core_*.cpp)
if(NOT parts)
  message(FATAL_ERROR "no .cpp files in ${ORBIT}/core")
endif()

set(wrong "")
foreach(part ${parts})
  string(CONCAT text
    "// Core_${part} - the flight core's ${part}, compiled into this module from flight/orbit/core, where it stands.\n"
    "// Made by flight/orbit/unreal/tools/wrap-core.cmake; not for editing. MIT.\n"
    "#include \"CoreSource.h\"\n"
    "#include \"${part}\"\n")
  set(file ${INTO}/Core_${part})
  set(old "")
  if(EXISTS ${file})
    file(READ ${file} old)
  endif()
  if(NOT old STREQUAL text)
    list(APPEND wrong "Core_${part}")
    if(NOT CHECK)
      file(WRITE ${file} "${text}")
    endif()
  endif()
  list(REMOVE_ITEM there Core_${part})
endforeach()
foreach(file ${there})   # its source has gone from the core
  list(APPEND wrong ${file})
  if(NOT CHECK)
    file(REMOVE ${INTO}/${file})
  endif()
endforeach()

list(LENGTH parts n)
if(NOT wrong)
  message(STATUS "Private/Core has a file for each of the core's ${n}")
elseif(CHECK)
  message(FATAL_ERROR "Private/Core is out of step with core/: ${wrong}. Run: cmake -P flight/orbit/unreal/tools/wrap-core.cmake")
else()
  message(STATUS "Private/Core written for the core's ${n}: ${wrong}")
endif()
