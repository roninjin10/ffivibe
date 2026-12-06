#include <stddef.h>
#include <stdint.h>

typedef struct {
    uint32_t width, height;
    uint8_t channels, flags;
} ImageHeader;

typedef struct {
    uint64_t sum;
    uint8_t min, max;
} ImageStats;

typedef struct {
    int32_t code;
    const uint8_t *msg_ptr;
    size_t msg_len;
} VibeError;
