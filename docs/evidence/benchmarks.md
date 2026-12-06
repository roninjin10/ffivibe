# FfiVibe measurements

Runtime | Kernel | Input bytes | Native MB/s | JS MB/s | JS time / native time | Tiny call ns
---|---|---:|---:|---:|---:|---:
Bun 1.4.4 | C grayscale | 4194304 | 3052.6 | 2511.8 | 1.22× | 250.0
Bun 1.4.4 | Zig LF scan | 16777216 | 34258.8 | 2544.6 | 13.46× | 245.8
Bun 1.4.4 | Rust RLE | 10485760 | 1901.2 | 1969.3 | 0.97× | 217.4
Bun 1.4.4 | Go mean 64 | 8388608 | 5530.1 | 5730.3 | 0.97× | 485.5
Node 26.5.0 | C grayscale | 4194304 | 2868.7 | 1541.0 | 1.86× | 865.9
Node 26.5.0 | Zig LF scan | 16777216 | 34841.5 | 1852.6 | 18.81× | 223.4
Node 26.5.0 | Rust RLE | 10485760 | 1993.3 | 1282.0 | 1.55× | 657.3
Node 26.5.0 | Go mean 64 | 8388608 | 5567.0 | 5204.6 | 1.07× | 941.6

Run `npm run bench -- --write` after building. This snapshot used linux x64 on AMD EPYC.

Each row reports median elapsed time over 11 alternating-order pairs after eight warm-up pairs. Throughput counts input bytes in decimal MB. The ratio is JS time divided by native time. Values below one favor JS. See [raw samples in nanoseconds](benchmarks.json).

Tiny calls time batches of 10,000 one-pixel, one-byte or one-double calls inside a granted fiber. They include loop, wrapper, authorization, argument conversion and minimal native work. No layer setup, first load, compilation or allocation of output buffers is timed.

Inputs use a fixed LCG seed of 12345. RLE uses eight-byte runs, the LF scanner sees uniform bytes, and the mean uses byte-valued doubles. Both implementations reuse output storage. C returns sum and extrema through a struct, JS returns an object. Full outputs are checked before and after timing. Shared CPU scheduling and runtime warm-up can move these numbers. No speed threshold gates CI.
