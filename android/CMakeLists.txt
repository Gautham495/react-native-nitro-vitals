project(nitrovitals)
cmake_minimum_required(VERSION 3.9.0)

set(PACKAGE_NAME nitrovitals)
set(CMAKE_VERBOSE_MAKEFILE ON)
set(CMAKE_CXX_STANDARD 20)

# The library name must equal android.androidCxxLibName in nitro.json.
add_library(${PACKAGE_NAME} SHARED
  src/main/cpp/cpp-adapter.cpp
)

# Adds the generated C++ sources and links react-native-nitro-modules.
include(${CMAKE_SOURCE_DIR}/../nitrogen/generated/android/nitrovitals+autolinking.cmake)

include_directories("src/main/cpp")

find_library(LOG_LIB log)

target_link_libraries(
  ${PACKAGE_NAME}
  ${LOG_LIB}
  android
)
