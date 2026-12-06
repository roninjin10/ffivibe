package main

// #include <stdint.h>
import "C"
import "unsafe"

// moving_mean uses shorter prefixes until the first window fills.
// No Go references to either caller-owned array survive the call.
//
//export moving_mean
func moving_mean(src *C.double, n C.size_t, dst *C.double, cap C.size_t, width C.uint32_t) C.size_t {
	if width == 0 || n == 0 || cap < n {
		return 0
	}
	x := unsafe.Slice(src, int(n))
	y := unsafe.Slice(dst, int(n))
	w := int(width)
	var sum C.double
	for i, v := range x {
		sum += v
		if i >= w {
			sum -= x[i-w]
		}
		y[i] = sum / C.double(min(i+1, w))
	}
	return n
}

func main() {}
