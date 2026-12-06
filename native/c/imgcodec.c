#include "abi.h"
#include <string.h>

#define FAIL(n, text) do { *err = (VibeError){n, (const uint8_t *)(text), sizeof(text)-1}; return; } while (0)

static uint32_t be32(const uint8_t *p) {
    return (uint32_t)p[0]<<24 | (uint32_t)p[1]<<16 | (uint32_t)p[2]<<8 | p[3];
}

// QOI's 14-byte wire header uses big-endian dimensions and no padding.
void parse_qoi(const uint8_t *p, size_t len, ImageHeader *out, VibeError *err) {
    if (len < 14) FAIL(1, "truncated QOI header");
    if (memcmp(p, "qoif", 4)) FAIL(2, "invalid QOI magic");
    ImageHeader h = {be32(p+4), be32(p+8), p[12], p[13]};
    if (!h.width || !h.height || (h.channels != 3 && h.channels != 4) || h.flags > 1)
        FAIL(3, "invalid QOI fields");
    *out = h;
}

uint64_t pixel_count(const ImageHeader *h) {
    return (uint64_t)h->width * h->height;
}

uint32_t grayscale(const uint8_t *src, size_t n, uint8_t *out, size_t cap, ImageStats *stats) {
    if (!n || n % 4 || cap < n/4) return 0;
    ImageStats s = {0, 255, 0};
    for (size_t i = 0; i < n; i += 4) {
        uint8_t y = (77*src[i] + 150*src[i+1] + 29*src[i+2] + 128) >> 8;
        out[i/4] = y;
        s.sum += y;
        if (y < s.min) s.min = y;
        if (y > s.max) s.max = y;
    }
    *stats = s;
    return 1;
}
