#include <jni.h>
#include <fbjni/fbjni.h>
#include "nitrovitalsOnLoad.hpp"

// Runs when nitrovitalsOnLoad.initializeNative() loads this library.
// Registers every HybridObject listed under "autolinking" in nitro.json.
//
// If your Nitro version generates the older entry point, replace the body
// with:  return margelo::nitro::nitrovitals::initialize(vm);
JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM *vm, void *)
{
  return facebook::jni::initialize(vm, []()
                                   { margelo::nitro::nitrovitals::registerAllNatives(); });
}
