# FfiVibe measurements

Runtime | Kernel | Input bytes | Native MB/s | JS MB/s | JS time / native time | Tiny call ns
---|---|---:|---:|---:|---:|---:
Bun 1.4.5 | C grayscale | 4194304 | 2379.7 | 2188.9 | 1.09× | 249.4
Bun 1.4.5 | Zig LF scan | 16777216 | 56804.5 | 2146.4 | 26.46× | 197.4
Bun 1.4.5 | Rust RLE | 10485760 | 1447.1 | 1423.6 | 1.02× | 240.1
Bun 1.4.5 | Go mean 64 | 8388608 | 3706.9 | 3218.3 | 1.15× | 562.3
Node 26.15.1 | C grayscale | 4194304 | 2308.6 | 1231.4 | 1.87× | 1140.0
Node 26.15.1 | Zig LF scan | 16777216 | 37318.3 | 1194.8 | 31.23× | 439.9
Node 26.15.1 | Rust RLE | 10485760 | 1495.8 | 991.3 | 1.51× | 998.1
Node 26.15.1 | Go mean 64 | 8388608 | 3571.9 | 970.4 | 3.68× | 1287.1

Run `npm run bench -- --write` after building. This snapshot used linux x64 on AMD EPYC.

Each row reports median elapsed time over 11 alternating-order pairs after eight warm-up pairs. Throughput counts input bytes in decimal MB. The ratio is JS time divided by native time. Values below one favor JS. See [raw samples in nanoseconds](benchmarks.json).

Tiny calls time batches of 10,000 one-pixel, one-byte or one-double calls inside a granted fiber. They include loop, wrapper, authorization, argument conversion and minimal native work. No layer setup, first load, compilation or allocation of output buffers is timed.

Inputs use a fixed LCG seed of 12345. RLE uses eight-byte runs, the LF scanner sees uniform bytes, and the mean uses byte-valued doubles. Both implementations reuse output storage. C returns sum and extrema through a struct, JS returns an object. Full outputs are checked before and after timing. Shared CPU scheduling and runtime warm-up can move these numbers. No speed threshold gates CI.
