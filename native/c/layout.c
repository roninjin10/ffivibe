#include "abi.h"

uint32_t layout_at(uint32_t i) {
    static const uint32_t values[] = {
        sizeof(ImageHeader), _Alignof(ImageHeader),
        offsetof(ImageHeader, width), offsetof(ImageHeader, height),
        offsetof(ImageHeader, channels), offsetof(ImageHeader, flags),
        sizeof(ImageStats), _Alignof(ImageStats),
        offsetof(ImageStats, sum), offsetof(ImageStats, min), offsetof(ImageStats, max)
    };
    return i < sizeof values / sizeof *values ? values[i] : UINT32_MAX;
}
